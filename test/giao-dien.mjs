/* Chạy admin.html THẬT trong Chromium (Playwright), gọi vào Worker chạy trên máy (D1 giả) — không đụng
   hệ thống thật. Kiểm: Kanban (admin), khung Trao đổi gửi chữ + ảnh, số tin trên thẻ, giao diện điện
   thoại của quản lý chi nhánh, không có lỗi JavaScript. Ảnh chụp lưu ở test/anh-chup/ (đã .gitignore).
   Cần Playwright: cài ở thư mục bất kỳ rồi chỉ tới đó, vd
     PLAYWRIGHT_DIR=/duong/dan/co/node_modules node test/giao-dien.mjs
   Chromium dùng bản có sẵn trong máy (PLAYWRIGHT_CHROMIUM, mặc định /opt/pw-browsers/chromium). */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { taoMoiTruong, kb, dung, bang, chayTatCa } from './moi-truong.mjs';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..');
const ANH_CHUP = join(GOC, 'test', 'anh-chup');
mkdirSync(ANH_CHUP, { recursive: true });

let playwright;
try { playwright = await import('playwright'); }
catch (e) { playwright = createRequire(join(process.env.PLAYWRIGHT_DIR || process.cwd(), 'x.js'))('playwright'); }
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM || '/opt/pw-browsers/chromium';

const API = readFileSync(join(GOC, 'admin.html'), 'utf-8').match(/API:\s*'(https:\/\/[^']+workers\.dev)'/)[1];
const LOAI_FILE = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript' };

/** Ảnh JPEG thật (vẽ bằng canvas trong trình duyệt) để chọn từ "Thư viện". */
async function taoAnhThu(trang) {
  const b64 = await trang.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480;
    const g = c.getContext('2d'); g.fillStyle = '#4B1272'; g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#FFD21A'; g.font = 'bold 60px sans-serif'; g.fillText('Dây mic', 150, 260);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1];
  });
  return { name: 'day-mic.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
}

async function moTrinhDuyet(m, kichThuoc, ngonNgu = 'vi-VN') {
  const trinh = await playwright.chromium.launch({ executablePath: CHROMIUM, headless: true });
  const ctx = await trinh.newContext({ viewport: kichThuoc || { width: 1360, height: 900 }, deviceScaleFactor: 1, locale: ngonNgu, timezoneId: 'Asia/Ho_Chi_Minh' });
  const loiJS = [];
  // QUET_NGAY=1: soi chữ + ô nhập đang hiện, có ngày kiểu máy yyyy-mm-dd thì in ra (app chỉ được hiện dd/mm/yyyy)
  if (process.env.QUET_NGAY) await ctx.addInitScript(() => { const thay = new Set(); setInterval(() => { if (!document.body) return;
    const w = document.createTreeWalker(document.body, 4); let n; const ds = [];
    while ((n = w.nextNode())) if (n.parentElement.offsetParent && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) ds.push(n.data);
    document.querySelectorAll('input:not([aria-hidden]),textarea').forEach(i => i.offsetParent && ds.push(i.value || i.placeholder));
    for (const t of ds) if (/\b20\d\d-\d\d-\d\d/.test(t) && !thay.has(t)) { thay.add(t); console.log('NGAY_MAY ' + location.hash + ' · ' + t.trim().slice(0, 140)); } }, 350); });
  await ctx.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === 'https://bmb.test') {
      const f = join(GOC, decodeURIComponent(url.pathname));
      if (!existsSync(f)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ status: 200, contentType: LOAI_FILE[extname(f)] || 'application/octet-stream', body: readFileSync(f) });
    }
    if (req.url().startsWith(API)) {        // → Worker chạy trên máy
      const res = await m.worker.fetch(new Request(req.url(), {
        method: req.method(), headers: req.headers(), body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postData()
      }), m.env, { waitUntil: () => {} });
      return route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
    }
    if (url.host === 'unpkg.com' && url.pathname.includes('xlsx-js-style') && process.env.XLSX_BUNDLE && existsSync(process.env.XLSX_BUNDLE))   // thư viện Excel: nạp từ máy (cùng bản, cùng mã SRI)
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: readFileSync(process.env.XLSX_BUNDLE) });
    return route.abort();                    // font/CDN bên ngoài: không cần cho kiểm thử
  });
  const trang = await ctx.newPage();
  trang.on('pageerror', e => loiJS.push(String(e.message || e)));
  if (process.env.QUET_NGAY) trang.on('console', c => { if (c.text().startsWith('NGAY_MAY')) console.log(c.text()); });
  return { trinh, trang, loiJS };
}

async function dangNhapUI(trang, user) {
  await trang.goto('https://bmb.test/admin.html');
  // Trang tự xoá ô mật khẩu 400ms sau khi mở (chống trình duyệt điền sẵn); test gõ nhanh hơn người nên có lúc bị xoá mất → gõ lại
  const vao = trang.locator('#app .main');
  for (let lan = 0; lan < 3; lan++) {
    await trang.fill('#uUser', user);
    await trang.fill('#uPass', '1234');
    await trang.click('#loginBtn');
    await trang.waitForFunction(() => { const a = document.querySelector('#app .main'); return (a && a.offsetParent !== null) || (!document.querySelector('#uPass').value && !document.querySelector('#loginBtn').disabled); }, null, { timeout: 15000 });
    if (await vao.isVisible()) break;
  }
  await vao.waitFor({ state: 'visible', timeout: 15000 });
  // #statsSuCo nằm trong module Bảo trì (24/11/2026) — tài khoản không thấy Bảo trì thì không có phần tử này
  await trang.waitForFunction(() => !(document.querySelector('#statsSuCo') || { innerHTML: '' }).innerHTML.includes('—') || true);
  await trang.waitForTimeout(800);
}
/** Admin vào trang Sự cố: máy tính bấm thanh bên, điện thoại bấm tab dưới. */
async function moSuCo(trang) {
  const ben = await trang.$('#sideNav .nav-i[data-go="baotri"]');
  if (ben && await ben.isVisible()) await ben.click();
  else await trang.click('.tab[data-t="baotri"]');
  await trang.waitForSelector('#toolbarSuCo', { state: 'visible' });
}

/** Dữ liệu: 4 sự cố ở 4 khâu khác nhau, 1 sự cố đã có 1 tin trao đổi. */
async function duLieu() {
  const m = await taoMoiTruong();
  const tk = {};
  for (const u of ['admin', 'ql01', 'kt1']) tk[u] = await m.dangNhap(u);
  const tao = async (moTa, phong) => (await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa, phong }, tk.ql01)).maSuCo;
  const moi = await tao('Loa phòng 2 mất tiếng', 'P2');
  const tn = await tao('Tivi phòng 3 sọc màn hình', 'P3');
  await m.goi('suco_tiepnhan', { maSuCo: tn }, tk.admin);
  const xl = await tao('Mic tay phải phòng 5 rè', 'P5');
  await m.goi('suco_tiepnhan', { maSuCo: xl }, tk.admin);
  await m.goi('suco_dieuphoi', { maSuCo: xl, kyThuat: 'kt1' }, tk.admin);
  await m.goi('suco_nhanviec', { maSuCo: xl }, tk.kt1);
  await m.goi('suco_batdau', { maSuCo: xl }, tk.kt1);
  await m.goi('suco_traodoi', { maSuCo: xl, noiDung: 'Anh tới khoảng 15 phút nữa nhé' }, tk.kt1);
  const cx = await tao('Máy lạnh phòng 7 chảy nước', 'P7');
  await m.goi('suco_tiepnhan', { maSuCo: cx }, tk.admin);
  await m.goi('suco_dieuphoi', { maSuCo: cx, kyThuat: 'kt1' }, tk.admin);
  await m.goi('suco_nhanviec', { maSuCo: cx }, tk.kt1);
  await m.goi('suco_baoxong', { maSuCo: cx, ghiChu: 'Thông ống thoát nước' }, tk.kt1);
  return { m, ma: { moi, tn, xl, cx } };
}

kb('Admin: Kanban chia đúng 6 cột, đếm đúng, thẻ có nút hành động', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await moSuCo(trang);
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#viewSuCoKanban .kb-cot');
    const cot = await trang.$$eval('.kb-cot', ds => ds.map(c => ({ ma: c.dataset.cot, n: c.querySelectorAll('.kb-the').length })));
    bang(cot.length, 6, 'số cột');
    const n = Object.fromEntries(cot.map(c => [c.ma, c.n]));
    bang(n.moi, 1, 'Mới báo'); bang(n.tiepnhan, 1, 'Đã tiếp nhận'); bang(n.xuly, 1, 'Đang xử lý'); bang(n.xacnhan, 1, 'Chờ xác nhận');
    dung(await trang.$('#kb-' + ma.moi + ' button:has-text("Tiếp nhận")'), 'thẻ Mới có nút Tiếp nhận');
    dung(await trang.$('#kb-' + ma.tn + ' button:has-text("Điều phối")'), 'thẻ Đã tiếp nhận có nút Điều phối');
    bang((await trang.textContent('#kb-' + ma.xl + ' .td-dem')).trim(), '1', 'thẻ hiện 1 tin trao đổi');
    // lọc bằng ô tìm kiếm chung
    await trang.fill('#qSuCo', 'may lanh');
    await trang.waitForTimeout(200);
    bang(await trang.$$eval('.kb-the', d => d.length), 1, 'tìm "may lanh" (không dấu) còn 1 thẻ');
    await trang.fill('#qSuCo', '');
    await trang.waitForTimeout(200);
    // bấm Tiếp nhận ngay trên thẻ → thẻ chuyển cột
    trang.once('dialog', d => d.accept('2'));     // hộp hỏi xác nhận mức độ (prompt sẵn có của app)
    await trang.click('#kb-' + ma.moi + ' button:has-text("Tiếp nhận")');
    await trang.waitForFunction(id => document.querySelector('.kb-cot[data-cot="tiepnhan"] #kb-' + id), ma.moi, { timeout: 8000 });
    await trang.screenshot({ path: join(ANH_CHUP, '1-admin-kanban.png'), fullPage: false });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Admin: Kanban ghim chi nhánh — huy hiệu 🔗 +N, tô sáng mọi cột (không ẩn), tự bỏ ghim khi hết phiếu', async () => {
  const m = await taoMoiTruong();
  const tk = {};
  for (const u of ['admin', 'ql01', 'ql02']) tk[u] = await m.dangNhap(u);
  const tao = async (u, moTa, phong) => (await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa, phong }, tk[u])).maSuCo;
  const a1 = await tao('ql01', 'Loa phòng 2 mất tiếng', 'P2');
  const a2 = await tao('ql01', 'Tivi phòng 3 sọc', 'P3');
  await m.goi('suco_tiepnhan', { maSuCo: a2 }, tk.admin);
  const b1 = await tao('ql02', 'Mic phòng 1 rè', 'P1');
  m.sql('UPDATE su_co SET tao_luc=tao_luc+120000 WHERE ma_su_co=?', b1);   // b1 mới nhất → nằm trên a1 ở cột Mới báo
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await moSuCo(trang);
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#viewSuCoKanban .kb-cot');
    bang((await trang.textContent('#kb-' + a1 + ' .kb-lk')).trim(), '🔗 +1', 'phiếu A1 có huy hiệu +1');
    bang((await trang.textContent('#kb-' + a2 + ' .kb-lk')).trim(), '🔗 +1', 'phiếu A2 có huy hiệu +1');
    bang(await trang.$('#kb-' + b1 + ' .kb-lk'), null, 'chi nhánh chỉ có 1 phiếu thì không có huy hiệu');
    dung((await trang.getAttribute('#kb-' + a1 + ' .kb-lk', 'title')).includes('Mới báo ×1'), 'rê chuột hiện phân bố theo cột');
    const thuTuCu = await trang.$$eval('.kb-cot[data-cot="moi"] .kb-the', d => d.map(e => e.id));
    dung(thuTuCu[0] !== 'kb-' + a1, 'trước khi ghim a1 chưa nằm đầu cột (' + thuTuCu + ')');
    // bấm huy hiệu: ghim, KHÔNG mở Lịch sử
    await trang.click('#kb-' + a1 + ' .kb-lk');
    bang(await trang.$$eval('.kb-the.cung', d => d.length), 2, '2 phiếu cùng chi nhánh được tô sáng');
    bang(await trang.$$eval('.kb-the', d => d.length), 3, 'không phiếu nào bị ẩn');
    dung(await trang.$eval('#kanbanCot', e => e.classList.contains('ghim')), 'khung Kanban vào chế độ ghim');
    // 08/12/2026: ghim còn ĐƯA phiếu chi nhánh lên đầu cột (b1 mới hơn nên nằm trên a1 lúc chưa ghim)
    const dauCot = () => trang.$eval('.kb-cot[data-cot="moi"] .kb-the', e => e.id);
    bang(await dauCot(), 'kb-' + a1, 'ghim: phiếu của chi nhánh được ghim lên đầu cột Mới báo');
    await trang.waitForTimeout(350);   // chờ hết hiệu ứng chuyển mờ
    dung(await trang.$eval('#kb-' + b1, e => Number(getComputedStyle(e).opacity) < 0.6), 'phiếu chi nhánh khác bị mờ đi');
    bang(await trang.$eval('#modalOverlay', e => getComputedStyle(e).display), 'none', 'bấm huy hiệu không mở Lịch sử');
    const bar = await trang.textContent('#kbGhimBar');
    dung(bar.includes('2 phiếu') && bar.includes('Mới báo ×1') && bar.includes('Đã tiếp nhận ×1'), 'thanh ghim tóm tắt: ' + bar);
    await trang.click('#kbGhimBar .kb-gc >> nth=1');           // nhảy tới phiếu ở cột Đã tiếp nhận (không lỗi)
    // vẽ lại (như lần tự cập nhật mỗi phút) vẫn giữ ghim
    await trang.evaluate(() => drawSuCoKanban()); await trang.waitForTimeout(150);
    bang(await trang.$$eval('.kb-the.cung', d => d.length), 2, 'ghim còn nguyên sau khi vẽ lại');
    // bấm tên chi nhánh trên thẻ cũng bỏ ghim (bấm lần nữa)
    await trang.click('#kb-' + a2 + ' .kb-cn-b');
    bang(await trang.$$eval('.kb-the.cung', d => d.length), 0, 'bấm lại tên chi nhánh = bỏ ghim');
    bang(JSON.stringify(await trang.$$eval('.kb-cot[data-cot="moi"] .kb-the', d => d.map(e => e.id))), JSON.stringify(thuTuCu), 'bỏ ghim: trả về thứ tự cũ');
    dung(!(await trang.$eval('#kanbanCot', e => e.classList.contains('ghim'))), 'khung hết chế độ ghim');
    // ghim lại, rồi nút "Bỏ ghim"
    await trang.click('#kb-' + a2 + ' .kb-lk');
    await trang.click('#kbGhimBar .kb-bo');
    bang(await trang.$$eval('.kb-the.cung', d => d.length), 0, 'nút Bỏ ghim hoạt động');
    // ghim rồi tìm chữ không khớp phiếu nào của chi nhánh → tự bỏ ghim
    await trang.click('#kb-' + a1 + ' .kb-lk');
    await trang.fill('#qSuCo', b1); await trang.waitForTimeout(250);
    dung(!(await trang.$eval('#kanbanCot', e => e.classList.contains('ghim'))), 'chi nhánh không còn phiếu hiện → tự bỏ ghim');
    await trang.fill('#qSuCo', ''); await trang.waitForTimeout(200);
    // bấm vào thân thẻ vẫn mở Lịch sử như cũ
    await trang.click('#kb-' + a1 + ' .kb-phu');
    await trang.waitForFunction(() => getComputedStyle(document.getElementById('modalOverlay')).display !== 'none', null, { timeout: 5000 });
    await trang.click('#modalOverlay button:has-text("✕")');
    // ảnh chụp để xem bằng mắt
    await trang.click('#kb-' + a1 + ' .kb-lk');
    await trang.screenshot({ path: join(ANH_CHUP, '1b-admin-kanban-ghim.png'), fullPage: false });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Admin: mở 💬 trên thẻ Kanban, gửi chữ + ảnh từ thư viện → lịch sử có bong bóng + ảnh, D1 có dòng', async () => {
  const { m, ma } = await duLieu();
  m.noiTG('kt1', 900);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await moSuCo(trang);
    await trang.click('#btnBtKanbanView');
    await trang.click('#kb-' + ma.xl + ' button:has-text("💬")');
    await trang.waitForSelector('#tdKhung textarea');
    dung((await trang.textContent('#tdKhung .td-mo')).includes('Kỹ thuật Một'), 'ghi rõ người nhận');
    await trang.fill('#tdNoiDung', 'Nhớ mang dây mic dự phòng\nvà pin AA');
    await trang.setInputFiles('#tdAnhLib', await taoAnhThu(trang));
    await trang.waitForSelector('#tdPhotoBox .th img');
    m.xoaTin();
    await trang.click('#tdGui');
    await trang.waitForFunction(() => document.querySelectorAll('#lsBody .ls-item.td').length === 2, null, { timeout: 8000 });
    const bong = await trang.$$eval('#lsBody .ls-item.td .td-bong', d => d.map(x => x.textContent));
    dung(bong[1].includes('Nhớ mang dây mic dự phòng'), 'bong bóng tin mới');
    bang(await trang.$$eval('#lsBody .ls-item.td:last-child .td-bong img', d => d.length), 1, '1 ảnh trong bong bóng');
    bang(await trang.$eval('#tdNoiDung', e => e.value), '', 'ô nhập đã xoá sau khi gửi');
    bang(await trang.$$eval('#tdPhotoBox .th', d => d.length), 0, 'ảnh chờ đã xoá');
    const dong = m.sql("SELECT ghi_chu, anh FROM lich_su_xu_ly WHERE ma_su_co=? AND hanh_dong='TRAO_DOI' ORDER BY id DESC", ma.xl)[0];
    bang(dong.ghi_chu, 'Nhớ mang dây mic dự phòng\nvà pin AA', 'D1 lưu nguyên văn');
    bang(JSON.parse(dong.anh).length, 1, 'D1 lưu 1 ảnh');
    const kh = JSON.parse(dong.anh)[0];
    dung(m.ANH._kho.get(kh).body.length < 400 * 1024, 'ảnh đã nén nhỏ (' + m.ANH._kho.get(kh).body.length + ' byte)');
    bang(m.tin(900).length, 1, 'kỹ thuật nhận Telegram');
    // bấm ảnh → mở khung xem ảnh trong app (không mở tab mới)
    await trang.click('#lsBody .ls-item.td:last-child .td-bong img');
    await trang.waitForSelector('#anhXemModal.show');
    await trang.keyboard.press('Escape');
    await trang.screenshot({ path: join(ANH_CHUP, '2-admin-trao-doi.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Quản lý chi nhánh (điện thoại 390px): nút 💬 có số tin, khung nhắn ghi đúng người nhận, không có Kanban', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'ql01');
    bang(await trang.$eval('#btnBtKanbanView', b => getComputedStyle(b).display), 'none', 'quản lý không thấy nút Kanban');
    const nut = await trang.waitForSelector('#sc-' + ma.xl + ' button:has-text("Trao đổi")');
    bang((await nut.textContent()).replace(/\s+/g, ' ').trim(), '💬 Trao đổi 1', 'nút có số tin');
    await nut.click();
    await trang.waitForSelector('#tdKhung');
    dung((await trang.textContent('#tdKhung .td-mo')).includes('kỹ thuật đang phụ trách'), 'người nhận là kỹ thuật');
    const rong = await trang.evaluate(() => document.documentElement.scrollWidth);
    dung(rong <= 390, 'không tràn ngang trên điện thoại (' + rong + 'px)');
    await trang.fill('#tdNoiDung', 'Khách đổi sang phòng 6 rồi, anh cứ sửa');
    await trang.click('#tdGui');
    await trang.waitForFunction(() => document.querySelectorAll('#lsBody .ls-item.td').length === 2, null, { timeout: 8000 });
    await trang.screenshot({ path: join(ANH_CHUP, '3-quanly-dien-thoai.png') });
    // ticket đã đóng/chưa giao: sự cố "Mới" chưa có kỹ thuật → người nhận là admin
    await trang.click('#modalOverlay button:has-text("✕")');
    await trang.click('#sc-' + ma.moi + ' button:has-text("Trao đổi")');
    await trang.waitForSelector('#tdKhung');
    dung((await trang.textContent('#tdKhung .td-mo')).includes('admin'), 'chưa giao → người nhận là admin');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Kỹ thuật: chỉ thấy 💬 trên việc được giao; bấm nút trên tin Telegram (?ticket=…&traodoi=1) mở thẳng khung nhắn', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 412, height: 900 });
  try {
    await dangNhapUI(trang, 'kt1');
    await trang.click('#btnBtListView');
    await trang.waitForSelector('#sc-' + ma.xl + ' button:has-text("Trao đổi")');
    await trang.goto('https://bmb.test/admin.html?ticket=' + ma.xl + '&traodoi=1');
    await trang.waitForSelector('#tdKhung', { timeout: 15000 });
    dung((await trang.textContent('#tdKhung .td-mo')).includes('Tây Hòa'), 'người nhận: quản lý chi nhánh Tây Hòa');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Giao diện: chọn Bạc Hà + Tối trong Tài khoản → tải lại vẫn giữ, màn đăng nhập cũng theo; nút đổi nhanh xoay vòng', async () => {
  const { m } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'kt1');
    bang(await trang.evaluate(() => document.documentElement.dataset.themeMode), 'auto', 'mặc định theo máy');
    bang(await trang.evaluate(() => document.documentElement.dataset.palette), 'lq', 'mặc định Liquid (từ 30/12/2026)');
    await trang.click('.tab[data-t="caidat"]');
    await trang.click('#gdBoMau .pal-opt:has-text("Bạc Hà")');
    await trang.click('#gdCheDoNut button[data-m="dark"]');
    bang(await trang.evaluate(() => [document.documentElement.dataset.palette, document.documentElement.dataset.theme].join('/')), 'bacha/dark', 'áp dụng ngay');
    bang(await trang.$eval('#metaTheme', e => e.content), '#0B3B37', 'màu thanh trạng thái điện thoại');
    await trang.evaluate(() => logout());
    await trang.waitForSelector('#login', { state: 'visible' });
    bang(await trang.evaluate(() => [document.documentElement.dataset.palette, document.documentElement.dataset.theme].join('/')), 'bacha/dark', 'màn đăng nhập giữ lựa chọn');
    const nen = await trang.$eval('.loginbox', e => getComputedStyle(e).backgroundColor);
    bang(nen, 'rgb(18, 48, 44)', 'hộp đăng nhập màu Bạc Hà tối');
    await trang.click('#btnThemeLogin');              // Tối → Theo máy
    bang(await trang.evaluate(() => document.documentElement.dataset.themeMode), 'auto', 'xoay vòng sang Theo máy');
    await trang.click('#btnThemeLogin');              // Theo máy → Sáng
    bang(await trang.evaluate(() => document.documentElement.dataset.theme), 'light', 'xoay vòng sang Sáng');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Admin Tổng quan: mở đầu ở Tổng quan, số đúng, "Cần làm ngay" có Tiếp nhận / Điều phối; thanh bên mở đúng mục Cài đặt', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await trang.waitForSelector('#tongquan', { state: 'visible' });
    const so = await trang.$$eval('#tqKpi .stat', d => d.map(x => x.querySelector('.k').textContent + '=' + x.querySelector('.v').textContent));
    dung(so.includes('Chờ tiếp nhận=1') && so.includes('Chờ điều phối=1') && so.includes('Kỹ thuật đang xử lý=1') && so.includes('Chờ xác nhận / đóng=1'), 'KPI: ' + so.join(', '));
    bang(await trang.$$eval('#tqCanLam .q-row', d => d.length), 2, '2 việc chờ admin');
    dung(await trang.$('#tqCanLam .q-row:has-text("Chờ tiếp nhận") button:has-text("Tiếp nhận")'), 'dòng tiếp nhận');
    dung((await trang.textContent('#tqKyThuat')).includes(ma.xl), 'kỹ thuật đang xử lý đúng phiếu');
    await trang.screenshot({ path: join(ANH_CHUP, '4-admin-tong-quan.png') });
    await trang.click('#tqCanLam .q-row:has-text("Chờ điều phối") button');
    await trang.waitForSelector('#formDieuPhoi', { state: 'visible' });
    dung((await trang.textContent('#dpTicketInfo')).includes(ma.tn), 'form điều phối đúng phiếu');
    // thanh bên → Danh mục / Chi nhánh: chỉ hiện thẻ Quản lý chi nhánh
    await trang.click('#sideNav .nav-i[data-go="cd:chinhanh"]');
    const the = await trang.$$eval('#caidat [data-nhom]', d => d.filter(x => x.offsetParent !== null).map(x => x.querySelector('h3').textContent.trim()));
    bang(the.join('|'), 'Quản lý chi nhánh', 'chỉ thẻ Chi nhánh');
    bang((await trang.textContent('#hPage')).trim(), 'Chi nhánh', 'tiêu đề trang');
    await trang.click('#sideNav .nav-i[data-go="cd:canhan"]');
    const the2 = await trang.$$eval('#caidat [data-nhom]', d => d.filter(x => x.offsetParent !== null).length);
    bang(the2, 3, 'Tài khoản của tôi: Giao diện + Thông báo + Đổi mật khẩu');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Kỹ thuật (điện thoại): Việc của tôi chia nhóm, việc đang xử lý có nút to "Báo xong", thanh dưới 2–3 tab', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'kt1');
    await trang.click('#btnBtListView');     // mặc định của kỹ thuật là Bảng → chuyển sang Danh sách
    const nhom = await trang.$$eval('#listSuCoChuaXuLy .nhom-h', d => d.map(x => x.firstChild.textContent.trim()));
    bang(nhom[0], 'Đang làm', 'nhóm đầu là Đang làm (' + nhom.join(', ') + ')');
    dung(await trang.$('#sc-' + ma.xl + ' .sc-chinh button.btn-lg:has-text("Báo xong")'), 'nút to Báo xong');
    bang(await trang.$$eval('#sc-' + ma.xl + ' .sc-buoc .steps i.on', d => d.length), 2, 'thanh tiến độ ở bước 2');
    const tab = await trang.$$eval('.tabs .tab', d => d.filter(x => getComputedStyle(x).display !== 'none').map(x => x.textContent.trim()));
    dung(tab[0].startsWith('Việc của tôi') && tab[tab.length - 1] === 'Tài khoản', 'tab dưới: ' + tab.join(' · '));
    const vt = await trang.$eval('.tabs', e => { const r = e.getBoundingClientRect(); return [getComputedStyle(e).position, Math.round(r.bottom)]; });
    bang(vt.join(','), 'fixed,834', 'thanh tab nổi, cách đáy 10px (thanh dạng viên từ 30/12/2026)');
    const rong = await trang.evaluate(() => document.documentElement.scrollWidth);
    dung(rong <= 390, 'không tràn ngang (' + rong + 'px)');
    await trang.screenshot({ path: join(ANH_CHUP, '5-kythuat-viec-cua-toi.png') });
    await trang.click('#sc-' + ma.xl + ' .sc-chinh button');
    await trang.waitForSelector('#formBaoXong', { state: 'visible' });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Quản lý (điện thoại): nút to Báo sự cố mới, nhóm "Cần anh/chị xác nhận" đứng đầu, bấm Đã xong → phiếu sang Chờ đóng', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'ql01');
    dung(await trang.isVisible('#ctaBaoSuCo'), 'có nút to Báo sự cố mới');
    const nhom = await trang.$$eval('#listSuCoChuaXuLy .nhom-h', d => d.map(x => x.firstChild.textContent.trim()));
    bang(nhom[0], 'Cần anh/chị xác nhận', 'nhóm đầu (' + nhom.join(', ') + ')');
    await trang.screenshot({ path: join(ANH_CHUP, '6-quanly-su-co.png') });
    await trang.click('#sc-' + ma.cx + ' .sc-chinh button:has-text("Đã xong")');
    await trang.waitForFunction(() => [...document.querySelectorAll('#listSuCoChuaXuLy .nhom-h')].some(x => x.textContent.includes('Chờ đóng')), null, { timeout: 8000 });
    bang(m.sql('SELECT trang_thai FROM su_co WHERE ma_su_co=?', ma.cx)[0].trang_thai, 'cho_dong', 'D1: chờ đóng');
    await trang.click('#ctaBaoSuCo');
    await trang.waitForSelector('#formTaoSuCo', { state: 'visible' });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Kiểu xem Sự cố: admin mặc định Kanban, kỹ thuật mặc định Bảng; kỹ thuật có đủ 4 kiểu và làm việc được ngay trên Bảng/Kanban; đổi mặc định trong Giao diện thì tải lại vẫn giữ', async () => {
  const { m, ma } = await duLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    // ── admin
    await dangNhapUI(trang, 'admin');
    await moSuCo(trang);
    dung(await trang.isVisible('#viewSuCoKanban'), 'admin mở Sự cố → Kanban');
    dung(await trang.isVisible('#btnBtTableView') && await trang.isVisible('#btnBtListView'), 'admin có đủ nút kiểu xem');
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));   // đăng xuất kiểu nhẹ, tránh va với location.reload() của logout()
    // ── kỹ thuật
    await dangNhapUI(trang, 'kt1');
    dung(await trang.isVisible('#viewSuCoTable'), 'kỹ thuật mở → Bảng');
    for (const id of ['#btnBtTableView', '#btnBtKanbanView', '#btnBtMapView', '#btnBtListView'])
      dung(await trang.isVisible(id), 'kỹ thuật thấy nút ' + id);
    dung(!(await trang.isVisible('button:has-text("Đã xoá")')), 'kỹ thuật không thấy "Đã xoá"');
    // Bảng: nút Báo xong trên phiếu đang xử lý
    const dong = trang.locator('#bangSuCoBody tr', { hasText: 'Mic tay phải' });
    dung(await dong.locator('button:has-text("Báo xong")').count() === 1, 'Bảng có nút Báo xong');
    dung(await trang.locator('#bangSuCoBody button:has-text("Tiếp nhận")').count() === 0, 'Bảng không có nút của admin');
    await trang.screenshot({ path: join(ANH_CHUP, '7-kythuat-bang.png') });
    // Kanban: 4 cột, nút Báo xong trong thẻ
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#kanbanCot .kb-cot');
    bang(await trang.$$eval('.kb-cot', d => d.length), 4, 'Kanban của kỹ thuật có 4 cột');
    dung(await trang.$('.kb-cot[data-cot="xuly"] .kb-the button:has-text("Báo xong")'), 'thẻ Đang xử lý có nút Báo xong');
    await trang.screenshot({ path: join(ANH_CHUP, '8-kythuat-kanban.png') });
    // Bản đồ mở được (không lỗi JS)
    await trang.click('#btnBtMapView');
    await trang.waitForSelector('#mapBaoTri', { state: 'visible' });
    // bấm Báo xong ngay trên Bảng
    await trang.click('#btnBtTableView');
    await trang.locator('#bangSuCoBody tr', { hasText: 'Mic tay phải' }).locator('button:has-text("Báo xong")').click();
    await trang.waitForSelector('#formBaoXong', { state: 'visible' });
    // đổi mặc định sang Danh sách trong Cài đặt → tải lại vẫn giữ
    await trang.click('.tab[data-t="caidat"]');
    await trang.click('#gdXemSuCoNut button:has-text("Danh sách")');
    await trang.reload();
    await trang.waitForSelector('#app .main', { state: 'visible', timeout: 15000 });
    await trang.waitForSelector('#viewSuCoList', { state: 'visible' });
    bang(await trang.isVisible('#viewSuCoTable'), false, 'tải lại: không còn Bảng');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Điện thoại 360px, tên chi nhánh/phòng/loại dài như thật: không màn nào của 3 vai trò bị tràn ngang', async () => {
  const m = await taoMoiTruong();
  const tk = {}; for (const u of ['admin', 'ql01', 'kt1']) tk[u] = await m.dangNhap(u);
  m.sql("update chi_nhanh set ten='Boom Music Box – Chi nhánh Nguyễn Thị Minh Khai (Quận 1)', ten_ngan='Tây Hòa Phước Long B'");
  m.sql("update loai_su_co set ten='Âm thanh / micro / loa / dàn máy karaoke' where ma='am_thanh'");
  for (let i = 0; i < 9; i++) {
    const r = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa subwoofer phòng VIP bị rè, mất tiếng bass khi mở nhạc lớn, khách phản ánh nhiều lần #' + i, phong: 'Phòng VIP số ' + (100 + i) + ' (tầng 3, khu B)' }, tk.ql01);
    if (i % 3 === 0) await m.goi('suco_tiepnhan', { maSuCo: r.maSuCo }, tk.admin);
    if (i % 3 === 1) { await m.goi('suco_tiepnhan', { maSuCo: r.maSuCo }, tk.admin); await m.goi('suco_dieuphoi', { maSuCo: r.maSuCo, kyThuat: 'kt1' }, tk.admin); }
  }
  m.sql('update su_co set tao_luc = tao_luc - 3*86400000, cap_nhat_luc = cap_nhat_luc - 3*86400000');
  const MAN = [["diToi('tongquan')", 'admin'], ["diToi('baotri','list')"], ["diToi('baotri','table')"], ["diToi('baotri','kanban')"], ["diToi('dat-phong')"], ["diToi('caidat')"]];
  for (const u of ['admin', 'ql01', 'kt1']) {
    const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 360, height: 780 });
    try {
      await dangNhapUI(trang, u);
      for (const [js, chiVai] of MAN) {
        if (chiVai && chiVai !== u) continue;
        await trang.evaluate(js); await trang.waitForTimeout(300);
        const kq = await trang.evaluate(() => ({ W: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }));
        dung(kq.sw <= kq.W + 1, `${u} ${js}: trang rộng ${kq.sw}px trên màn ${kq.W}px`);
      }
      bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
    } finally { await trinh.close(); }
  }
});

kb('Quên mật khẩu Admin (màn đăng nhập): gửi mã → nhập mã + mật khẩu mới → đăng nhập được; báo lỗi rõ khi sai mã / chưa khai kênh; thẻ cứu hộ trong Cài đặt', async () => {
  const m = await taoMoiTruong({ caiDat: { khoiphuc_tg_chat_id: '777001' } });
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await trang.goto('https://bmb.test/admin.html');
    dung(!(await trang.isVisible('#qmLinkBox')), 'MẶC ĐỊNH ẨN: không có link "Quên mật khẩu Admin?"');
    // 29/12/2026: dòng "Liên hệ Admin…" thay bằng link Quên mật khẩu qua mail (khung mở ra vẫn ghi liên hệ Admin khi chưa gắn mail)
    dung(await trang.isVisible('#qmMailLink') && /liên hệ Phòng HRM hoặc Admin/.test(await trang.textContent('#qmMailPanel')), 'có link lấy lại mật khẩu qua mail');
    await trang.evaluate(() => { KHOIPHUC_HIEN = true; apDungKhoiPhuc(); });   // bật lại tính năng (đang tạm ẩn)
    await trang.fill('#uUser', 'admin');
    await trang.click('text=Quên mật khẩu Admin?');
    dung(await trang.isVisible('#qmPanel'), 'mở khung quên mật khẩu');
    bang(await trang.inputValue('#qmUser'), 'admin', 'điền sẵn tài khoản đã gõ');
    dung(!(await trang.isVisible('#qmBuoc2')), 'chưa gửi mã thì chưa hiện ô mã');
    m.xoaTin();
    await trang.click('#qmGuiBtn');
    await trang.waitForSelector('#qmBuoc2', { state: 'visible' });
    const ma = ((m.tin('777001').pop() || {}).text || '').match(/<code>(\d{8})<\/code>/)[1];
    await trang.fill('#qmMa', '00000000'); await trang.fill('#qmMk', 'MoiMoi123'); await trang.fill('#qmMk2', 'MoiMoi123');
    await trang.click('#qmDoiBtn');
    await trang.waitForFunction(() => /Mã sai/.test(document.querySelector('#qmMsgTxt').textContent));
    await trang.fill('#qmMa', ma); await trang.fill('#qmMk2', 'khac');
    await trang.click('#qmDoiBtn');
    await trang.waitForFunction(() => /chưa giống/.test(document.querySelector('#qmMsgTxt').textContent));
    await trang.fill('#qmMk2', 'MoiMoi123');
    await trang.click('#qmDoiBtn');
    await trang.waitForFunction(() => /Đã đặt lại/.test(document.querySelector('#loginMsgTxt').textContent));
    dung(!(await trang.isVisible('#qmPanel')), 'đóng khung sau khi xong');
    await trang.waitForFunction(() => performance.now() > 1500);   // trang tự xoá ô mật khẩu 400ms sau khi mở (chống tự điền): máy thử gõ nhanh hơn thì bị xoá mất
    await trang.fill('#uPass', 'MoiMoi123'); await trang.click('#loginBtn');
    await trang.waitForSelector('#app .main', { state: 'visible', timeout: 15000 });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
  // chưa khai kênh → thông báo rõ
  const m0 = await taoMoiTruong();
  const b = await moTrinhDuyet(m0, { width: 390, height: 844 });
  try {
    await b.trang.goto('https://bmb.test/admin.html');
    await b.trang.evaluate(() => { KHOIPHUC_HIEN = true; apDungKhoiPhuc(); });
    await b.trang.click('text=Quên mật khẩu Admin?');
    await b.trang.fill('#qmUser', 'admin'); await b.trang.click('#qmGuiBtn');
    await b.trang.waitForFunction(() => /chưa khai kênh/.test(document.querySelector('#qmMsgTxt').textContent));
    await b.trang.close();
  } finally { await b.trinh.close(); }
  // thẻ trạng thái cho admin
  for (const [caiDat, mong] of [[{ khoiphuc_tg_chat_id: '777001' }, /Đã khai kênh cứu hộ \(chat …001\)/], [{}, /Chưa khai/]]) {
    const mm = await taoMoiTruong({ caiDat });
    const c = await moTrinhDuyet(mm);
    try {
      await dangNhapUI(c.trang, 'admin');
      await c.trang.evaluate(() => { KHOIPHUC_HIEN = true; return taiKhoiPhucTrangThai(); });
      await c.trang.waitForFunction(() => !/Đang kiểm tra/.test(document.querySelector('#khoiPhucTrangThai').textContent));
      dung(mong.test(await c.trang.textContent('#khoiPhucTrangThai')), 'trạng thái: ' + await c.trang.textContent('#khoiPhucTrangThai'));
    } finally { await c.trinh.close(); }
  }
});

kb('Quên mật khẩu qua Telegram TẠM ẨN: thẻ 🛟 trong Cài đặt không hiện; admin vẫn kết nối Telegram riêng bình thường', async () => {
  const m = await taoMoiTruong();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => { diToi('cd:ketnoi'); const c = [...document.querySelectorAll('.form-card')].find(f => f.textContent.includes('Cấu hình Telegram (chung')); c.classList.add('open'); return loadTelegramInfo(); });
    await trang.waitForTimeout(500);
    dung(!(await trang.isVisible('#khoiPhucCard')), 'thẻ cứu hộ ẩn');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});
kb('Thẻ Cấu hình Telegram (điện thoại 360px): đường link getUpdates dài tự xuống dòng, không tràn ngang', async () => {
  const m = await taoMoiTruong();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 360, height: 800 });
  try {
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => diToi('cd:ketnoi'));
    await trang.waitForTimeout(300);
    await trang.evaluate(() => { const c = [...document.querySelectorAll('.form-card')].find(f => f.textContent.includes('Cấu hình Telegram (chung')); c.classList.add('open'); c.scrollIntoView(); });
    await trang.waitForTimeout(400);
    const r = await trang.evaluate(() => {
      const code = [...document.querySelectorAll('.ff-body code')].find(c => c.textContent.includes('getUpdates'));
      const card = code.closest('.form-card').getBoundingClientRect(), cr = code.getBoundingClientRect();
      if (!cr.width) return { an: true };
      return { phai: Math.round(cr.right), theRight: Math.round(card.right), docW: document.documentElement.scrollWidth, vw: innerWidth };
    });
    dung(!r.an, 'thẻ Telegram phải đang hiển thị khi đo');
    dung(r.phai <= r.theRight + 1, 'link không vượt mép thẻ: ' + JSON.stringify(r));
    bang(r.docW, r.vw, 'trang không tràn ngang');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Admin tự kết nối Telegram riêng (Tài khoản của tôi): có nút Kết nối + mô tả tin admin nhận; kết nối rồi thì hiện trạng thái; không tràn ngang 360px', async () => {
  const m = await taoMoiTruong();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 360, height: 800 });
  try {
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => diToi('cd:canhan'));
    await trang.waitForSelector('#tbKhoiTelegram', { state: 'visible' });
    await trang.waitForSelector('#tgKetNoiBtn', { timeout: 8000 });
    dung(/Sẽ nhận riêng: sự cố mới/.test(await trang.textContent('#tbTgMoTa')), 'mô tả tin admin nhận');
    dung(await trang.isVisible('#tbKhoiAdminNhom'), 'ghi chú: nhóm chung vẫn nhận');
    bang(await trang.evaluate(() => document.documentElement.scrollWidth), 360, 'không tràn ngang');
    await m.noiTG('admin', 5001);
    await trang.evaluate(() => capNhatUITelegramId());
    await trang.waitForFunction(() => /Đã kết nối/.test(document.querySelector('#tbTgTrangThai').textContent));
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Kỹ thuật lọc theo chi nhánh: một ô dùng chung cho Bảng/Kanban/Danh sách/Bản đồ, có số việc, có "Bỏ lọc"; admin/quản lý không thấy', async () => {
  const { m, ma } = await duLieu();
  const tkQl2 = await m.dangNhap('ql02'), tkAd = await m.dangNhap('admin');
  const maCN2 = (await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa sân khấu chi nhánh hai rè', phong: 'P9' }, tkQl2)).maSuCo;
  await m.goi('suco_tiepnhan', { maSuCo: maCN2 }, tkAd);
  await m.goi('suco_dieuphoi', { maSuCo: maCN2, kyThuat: 'kt1' }, tkAd);     // kỹ thuật chỉ thấy phiếu được giao cho mình
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'kt1');
    await moSuCo(trang);
    await trang.waitForSelector('#locCNKT', { state: 'visible' });
    const opts = await trang.$$eval('#fCNKT option', d => d.map(o => ({ v: o.value, t: o.textContent.trim() })));
    dung(opts.length === 3 && opts[0].v === '', 'có "Tất cả" + 2 chi nhánh: ' + opts.map(o => o.t).join(' | '));
    dung(opts.some(o => /Tây Hòa|Tay Hoa/i.test(o.t) && /\d+ việc/.test(o.t)), 'mỗi chi nhánh kèm số việc đang mở');
    const idCN2 = opts.find(o => o.v && o.t.includes('Nguyễn Văn Tăng') || (o.v && !/Tây Hòa/.test(o.t))).v;
    const idCN1 = opts.find(o => o.v && o.v !== idCN2).v;
    const soBang = () => trang.$$eval('#bangSuCoBody tr', d => d.filter(r => r.children.length > 3).length);
    const tong = await soBang();
    bang(tong, 3, 'Bảng chưa lọc có đủ việc của cả hai chi nhánh (' + tong + ')');
    // lọc ở Bảng
    await trang.selectOption('#fCNKT', idCN2);
    bang(await soBang(), 1, 'Bảng: chỉ còn việc của chi nhánh đã chọn');
    dung((await trang.textContent('#bangSuCoBody')).includes('Loa sân khấu'), 'Bảng: đúng phiếu');
    dung(await trang.isVisible('#locCNKTBo'), 'hiện nút Bỏ lọc');
    dung((await trang.textContent('#locCNKTInfo')).includes('Đang lọc'), 'hiện dòng "Đang lọc…": ' + await trang.textContent('#locCNKTInfo'));
    const rong = await trang.evaluate(() => document.documentElement.scrollWidth);
    dung(rong <= 390, 'không tràn ngang (' + rong + 'px)');
    await trang.screenshot({ path: join(ANH_CHUP, '9-kythuat-loc-chi-nhanh.png') });
    // chuyển sang Kanban: bộ lọc giữ nguyên
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#kanbanCot .kb-cot');
    bang(await trang.$$eval('.kb-the', d => d.length), 1, 'Kanban: lọc giữ nguyên, 1 thẻ');
    bang(await trang.$eval('#fCNKT', e => e.value), idCN2, 'ô lọc vẫn đang chọn chi nhánh đó');
    // Danh sách
    await trang.click('#btnBtListView');
    dung((await trang.textContent('#listSuCoChuaXuLy')).includes('Loa sân khấu'), 'Danh sách có phiếu chi nhánh đã chọn');
    dung(!(await trang.textContent('#listSuCoChuaXuLy')).includes('Mic tay phải'), 'Danh sách: không lẫn việc chi nhánh khác');
    // Bỏ lọc
    await trang.click('#locCNKTBo');
    bang(await trang.$eval('#fCNKT', e => e.value), '', 'Bỏ lọc → Tất cả');
    dung((await trang.textContent('#listSuCoChuaXuLy')).includes('Mic tay phải') && (await trang.textContent('#listSuCoChuaXuLy')).includes('Loa sân khấu'), 'Danh sách đủ lại cả hai chi nhánh');
    dung(!(await trang.isVisible('#locCNKTBo')), 'ẩn nút Bỏ lọc');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
  // quản lý chi nhánh và admin không có ô này
  for (const u of ['ql01', 'admin']) {
    const t2 = await moTrinhDuyet(m, { width: 1360, height: 900 });
    try {
      await dangNhapUI(t2.trang, u);
      await moSuCo(t2.trang);
      dung(!(await t2.trang.isVisible('#locCNKT')), u + ' không thấy ô lọc chi nhánh của kỹ thuật');
    } finally { await t2.trinh.close(); }
  }
});

kb('Kỹ thuật thấy mô tả + ảnh ngay trên Bảng/Kanban của phiếu chờ tự nhận, và mở được lịch sử (không báo "Không tải được lịch sử")', async () => {
  const { m } = await duLieu();
  const tkQl2 = await m.dangNhap('ql02'), tkAd = await m.dangNhap('admin');
  for (const k of ['kythuat_xem_bando', 'kythuat_tu_nhan_viec']) m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES (?, 'Y')`, k);
  const anh = 'data:image/jpeg;base64,' + Buffer.from('anh-test-' + 'x'.repeat(300)).toString('base64');
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Camera sân khấu mất hình từ tối qua', phong: 'P9', anh: [anh, anh, anh, anh] }, tkQl2);
  dung(t.ok, 'tạo phiếu có ảnh: ' + t.error);
  await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo }, tkAd);                    // chưa giao ai → kỹ thuật tự nhận được
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'kt1');
    await moSuCo(trang);
    const dong = trang.locator('#bangSuCoBody tr', { hasText: 'Camera sân khấu' });
    bang(await dong.count(), 1, 'Bảng có đúng 1 dòng phiếu camera chờ tự nhận');
    dung(await dong.locator('button:has-text("Tự nhận")').count() === 1, 'dòng có nút Tự nhận');
    dung(await dong.locator('.ct-mt').isVisible(), 'Bảng (điện thoại): hiện mô tả của phiếu');
    dung((await dong.locator('.ct-mt').textContent()).includes('Camera sân khấu mất hình'), 'mô tả đúng');
    bang(await dong.locator('.ct-anh img').count(), 3, 'tối đa 3 ảnh nhỏ');
    bang((await dong.locator('.ct-them').textContent()).trim(), '+1', 'ảnh dư hiện +1');
    await trang.screenshot({ path: join(ANH_CHUP, '10-kythuat-bang-mo-ta-anh.png') });
    // bấm 🕘 → lịch sử mở được, có mô tả + ảnh
    await dong.locator('button[title^="Lịch sử"]').click();
    await trang.waitForSelector('#lsBody .sc-note', { timeout: 8000 });
    dung(!(await trang.textContent('#lsBody')).includes('Không tải được'), 'lịch sử tải được');
    dung((await trang.textContent('#lsBody')).includes('Camera sân khấu mất hình'), 'lịch sử có mô tả');
    bang(await trang.$$eval('#lsBody .sc-photos img', d => d.length), 4, 'lịch sử có đủ 4 ảnh báo lỗi');
    dung(!(await trang.$('#tdKhung')), 'chưa nhận việc thì không có khung nhắn tin');
    await trang.screenshot({ path: join(ANH_CHUP, '11-kythuat-lich-su-phieu-cho-nhan.png') });
    await trang.keyboard.press('Escape');
    await trang.evaluate(() => { const o = document.getElementById('modalOverlay'); if (o) o.style.display = 'none'; });
    // Kanban
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#kanbanCot .kb-the');
    const the = trang.locator('.kb-the', { hasText: 'Camera sân khấu' });
    bang(await the.count(), 1, 'Kanban có thẻ phiếu chờ nhận');
    bang(await the.locator('.ct-anh img').count(), 3, 'Kanban: 3 ảnh nhỏ');
    await trang.screenshot({ path: join(ANH_CHUP, '12-kythuat-kanban-mo-ta-anh.png') });
    const rong = await trang.evaluate(() => document.documentElement.scrollWidth);
    dung(rong <= 390, 'không tràn ngang (' + rong + 'px)');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

/* ───────── Bảo trì / Đặt phòng theo QUYỀN (24/11/2026) ───────── */
async function themTKUI(m, u, vaiTro, cn = null) {
  const { createHash } = await import('node:crypto');
  const sha = x => createHash('sha256').update(x).digest('hex');
  m.sql(`INSERT INTO tai_khoan (username, mat_khau_hash, ho_ten, vai_tro, chi_nhanh_id, sieu_admin, tao_luc) VALUES (?,?,?,?,?,0,?)`,
    u, 'legacy_sha256$' + sha(sha(u + '::1234::boom') + 'legacy-test'), 'TK ' + u, vaiTro, cn, Date.now());
}
async function capUI(m, taikhoan, quyen, phamVi) {
  const tkAdmin = await m.dangNhap('admin');
  const r = await m.goi('quyen_cap', { taikhoan, quyen, phamVi }, tkAdmin);
  dung(r.ok, 'cấp ' + quyen + ': ' + r.error);
}

kb('Quản lý được cấp Tiếp nhận + Điều phối chi nhánh mình: có giao diện điều phối (Kanban, nút Tiếp nhận/Điều phối); vẫn không có nút Đóng', async () => {
  const { m, ma } = await duLieu();
  await capUI(m, 'ql01', 'BAOTRI.TIEPNHAN', 'CN01');
  await capUI(m, 'ql01', 'BAOTRI.DIEUPHOI', 'CN01');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.waitForFunction(() => document.querySelector('#viewSuCoKanban') && getComputedStyle(document.querySelector('#viewSuCoKanban')).display !== 'none', null, { timeout: 8000 });
    dung(await trang.$('#kb-' + ma.moi + ' button:has-text("Tiếp nhận")'), 'thẻ Mới có nút Tiếp nhận');
    dung(await trang.$('#kb-' + ma.tn + ' button:has-text("Điều phối")'), 'thẻ Đã tiếp nhận có nút Điều phối');
    bang(await trang.$$eval('.kb-the button', d => d.filter(b => /Đóng/.test(b.textContent)).length), 0, 'không có nút Đóng');
    dung(!(await trang.isVisible('#ctaBaoSuCo')) && await trang.isVisible('#btnTaoSuCo'), 'giao diện điều phối: nút nhỏ Báo sự cố, không có nút to');
    dung(!(await trang.isVisible('#fKbCNNut')), 'chỉ 1 chi nhánh → không có ô lọc chi nhánh');
    trang.once('dialog', d => d.accept('2'));
    await trang.click('#kb-' + ma.moi + ' button:has-text("Tiếp nhận")');
    await trang.waitForFunction(id => document.querySelector('.kb-cot[data-cot="tiepnhan"] #kb-' + id), ma.moi, { timeout: 8000 });
    bang(m.sql('SELECT trang_thai FROM su_co WHERE ma_su_co=?', ma.moi)[0].trang_thai, 'da_tiep_nhan', 'D1: đã tiếp nhận');
    await trang.screenshot({ path: join(ANH_CHUP, '20-quanly-duoc-dieu-phoi.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Giám sát được cấp BAOTRI.XEM toàn chuỗi: hiện tab Sự cố (chỉ xem, có lọc chi nhánh), không có nút Báo/Tiếp nhận/Xác nhận; chưa cấp thì không có tab', async () => {
  const { m, ma } = await duLieu();
  await themTKUI(m, 'gs1', 'giamsat');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'gs1');
    dung(!(await trang.isVisible('.tab[data-t="baotri"]')), 'chưa cấp: không có tab Sự cố');
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await capUI(m, 'gs1', 'BAOTRI.XEM', 'TATCA');
    await dangNhapUI(trang, 'gs1');
    dung(await trang.isVisible('.tab[data-t="baotri"]'), 'đã cấp: có tab Sự cố');
    await trang.click('.tab[data-t="baotri"]');
    await trang.waitForSelector('#toolbarSuCo', { state: 'visible' });
    await trang.click('#btnBtListView').catch(() => {});
    await trang.waitForSelector('#sc-' + ma.cx, { timeout: 8000 });
    dung(!(await trang.isVisible('#ctaBaoSuCo')) && !(await trang.isVisible('#btnTaoSuCo')), 'không có nút báo sự cố');
    bang(await trang.$$eval('#listSuCoChuaXuLy button', d => d.filter(b => /Tiếp nhận|Điều phối|Đã xong|Chưa xong|Đóng/.test(b.textContent)).length), 0, 'không có nút thao tác');
    bang(await trang.$$eval('#listSuCoChuaXuLy button', d => d.filter(b => /Trao đổi/.test(b.textContent)).length), 0, 'không có nút Trao đổi (chỉ xem)');
    dung(await trang.isVisible('#fMoiCNNut'), 'toàn chuỗi → có ô lọc chi nhánh');
    await trang.screenshot({ path: join(ANH_CHUP, '21-giamsat-xem-su-co.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Đặt phòng theo quyền: quản lý được cấp xem thêm chi nhánh khác → thấy đơn 2 chi nhánh, có ô lọc chi nhánh, chỉ duyệt được đơn chi nhánh mình', async () => {
  const m = await taoMoiTruong();
  const ngay = new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10);
  await m.goi('book', { branchId: 'CN01', date: ngay, startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách Một', phone: '0912345678' });
  await m.goi('book', { branchId: 'CN02', date: ngay, startTime: '20:00', endTime: '22:00', duration: 2, name: 'Khách Hai', phone: '0912345679' });
  m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES ('dat_phong_bat','Y')`);
  await capUI(m, 'ql01', 'DATPHONG.XEM', 'CN02');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.waitForSelector('.tab[data-t="dat-phong"]', { state: 'visible', timeout: 8000 });
    await trang.click('.tab[data-t="dat-phong"]');
    await trang.waitForSelector('#mdpList .bk', { timeout: 8000 });
    bang(await trang.$$eval('#mdpList .bk', d => d.length), 2, 'thấy đơn 2 chi nhánh');
    dung(await trang.isVisible('#mdpCNNut'), 'có ô lọc chi nhánh');
    const nut = await trang.$$eval('#mdpList .bk', d => d.map(x => ({ ten: x.querySelector('.bk-name').textContent, duyet: [...x.querySelectorAll('button')].some(b => /Duyệt/.test(b.textContent)) })));
    dung(nut.find(x => /Khách Một/.test(x.ten)).duyet, 'đơn chi nhánh mình: có nút Duyệt');
    dung(!nut.find(x => /Khách Hai/.test(x.ten)).duyet, 'đơn chi nhánh được cấp xem: không có nút Duyệt');
    await trang.screenshot({ path: join(ANH_CHUP, '22-quanly-don-2-chi-nhanh.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Module Đặt phòng (mod/datphong.js): tải lười 1 lần; lọc, báo cáo, duyệt / từ chối (D1 đổi, số chờ duyệt trên tab giảm), xuất CSV; đơn mới tự hiện khi đang mở tab; quản lý 1 chi nhánh không có ô lọc chi nhánh', async () => {
  const m = await taoMoiTruong();
  const ngay = new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10);
  const dat = (cn, gio, ten, sdt) => m.goi('book', { branchId: cn, date: ngay, startTime: gio, endTime: '23:00', duration: 2, name: ten, phone: sdt });
  await dat('CN01', '19:00', 'Khách Một', '0912345601');
  await dat('CN01', '20:00', 'Khách Hai', '0912345602');
  await dat('CN02', '21:00', 'Khách Ba', '0912345603');
  m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES ('dat_phong_bat','Y')`);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  const napMod = [];
  trang.on('request', r => { if (/mod\/datphong\.js/.test(r.url())) napMod.push(r.url()); });
  try {
    await dangNhapUI(trang, 'admin');
    bang(napMod.length, 0, 'chưa mở tab → chưa tải module');
    bang((await trang.textContent('#nPending')).trim(), '3', 'số chờ duyệt trên tab (vỏ giữ dữ liệu)');
    await trang.evaluate(() => diToi('dat-phong'));
    await trang.waitForSelector('#mdpList .bk', { timeout: 8000 });
    bang(await trang.$$eval('#mdpList .bk', d => d.length), 3, '3 đơn');
    dung(await trang.isVisible('#mdpCNNut'), 'admin: có ô lọc chi nhánh');
    await trang.fill('#mdpTim', 'khach hai');
    bang(await trang.$$eval('#mdpList .bk', d => d.length), 1, 'tìm không dấu');
    await trang.fill('#mdpTim', '');
    await trang.evaluate(() => datGiaTriLoc('mdpCN', [[...document.querySelectorAll('#mdpCN option')].find(o => o.textContent.includes('Nguyễn Văn Tăng')).value], true));
    bang(await trang.$$eval('#mdpList .bk', d => d.length), 1, 'lọc chi nhánh');
    await trang.evaluate(() => datGiaTriLoc('mdpCN', [], true));
    // duyệt
    const ma1 = m.sql(`SELECT ma FROM don_phong WHERE ten_khach='Khách Một'`)[0].ma;
    await trang.click('#mdp-' + ma1 + ' button:has-text("Duyệt")');
    await trang.waitForFunction(id => document.querySelector('#mdp-' + id) && document.querySelector('#mdp-' + id).dataset.s === 'approved', ma1);
    await trang.waitForFunction(() => document.querySelector('#nPending').textContent.trim() === '2');
    await trang.waitForTimeout(300);
    bang(m.sql('SELECT trang_thai FROM don_phong WHERE ma=?', ma1)[0].trang_thai, 'approved', 'D1: đã duyệt');
    // từ chối (hộp hỏi lý do sẵn của trình duyệt)
    const ma2 = m.sql(`SELECT ma FROM don_phong WHERE ten_khach='Khách Hai'`)[0].ma;
    trang.once('dialog', d => d.accept('Hết phòng giờ đó'));
    await trang.click('#mdp-' + ma2 + ' button:has-text("Từ chối")');
    await trang.waitForFunction(id => document.querySelector('#mdp-' + id).dataset.s === 'rejected', ma2);
    await trang.waitForTimeout(300);
    bang(m.sql('SELECT ly_do FROM don_phong WHERE ma=?', ma2)[0].ly_do, 'Hết phòng giờ đó', 'D1: lý do từ chối');
    // báo cáo
    await trang.click('#mdpXemBc');
    dung(await trang.isVisible('#mdpReport table'), 'báo cáo có bảng xếp hạng');
    bang(await trang.isVisible('#mdpList'), false, 'báo cáo: ẩn danh sách');
    await trang.click('#mdpXemDs');
    // xuất CSV
    const [tai] = await Promise.all([trang.waitForEvent('download'), trang.click('button:has-text("Xuất Excel")')]);
    dung(/boom-donphong-\d{4}-\d\d-\d\d_\d\dh\d\dm\d\d\.csv$/.test(tai.suggestedFilename()), 'tên file CSV có giờ phút giây');
    const csvDon = readFileSync(await tai.path(), 'utf8'); dung(/\d\d\/\d\d\/20\d\d/.test(csvDon) && !/\b20\d\d-\d\d-\d\d/.test(csvDon), 'ngày trong CSV là dd/mm/yyyy');
    // đơn mới khi đang mở tab → tự hiện (vỏ tải định kỳ → module vẽ lại)
    await dat('CN02', '22:00', 'Khách Bốn', '0912345604');
    await trang.evaluate(() => loadBookings(false, true));
    await trang.waitForFunction(() => [...document.querySelectorAll('#mdpList .bk-name')].some(x => /Khách Bốn/.test(x.textContent)), null, { timeout: 8000 });
    // qua tab khác rồi quay lại: không tải lại file module, bộ lọc giữ nguyên
    await trang.evaluate(() => datGiaTriLoc('mdpTT', ['pending'], true));
    await trang.evaluate(() => diToi('baotri'));
    await trang.evaluate(() => diToi('dat-phong'));
    bang(JSON.stringify(await trang.evaluate(() => giaTriLoc('mdpTT'))), '["pending"]', 'giữ bộ lọc');
    bang(napMod.length, 1, 'module chỉ tải 1 lần');
    await trang.screenshot({ path: join(ANH_CHUP, '23-module-dat-phong.png') });
    // quản lý 1 chi nhánh: không có ô lọc chi nhánh, chỉ đơn chi nhánh mình
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'ql02');
    await trang.evaluate(() => diToi('dat-phong'));
    await trang.waitForSelector('#mdpList .bk', { timeout: 8000 });
    dung(!(await trang.isVisible('#mdpCNNut')), 'quản lý: không có ô lọc chi nhánh');
    bang(await trang.$$eval('#mdpList .bk', d => d.length), 2, 'quản lý CN02 thấy 2 đơn của mình');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Module Bảo trì (mod/baotri.js): tải đúng 1 lần trước khi vẽ cho người thấy Bảo trì; giám sát không quyền không tải; nút Back đóng hộp Lịch sử trước', async () => {
  const { m, ma } = await duLieu();
  await themTKUI(m, 'gs1', 'giamsat');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const nap = [], canhBao = [];
  trang.on('request', r => { if (/mod\/baotri\.js/.test(r.url())) nap.push(r.url()); });
  trang.on('console', c => { if (/không thành công/i.test(c.text())) canhBao.push(c.text()); });
  try {
    await dangNhapUI(trang, 'gs1');
    bang(nap.length, 0, 'giám sát chưa có quyền: không tải module Bảo trì');
    await trang.waitForTimeout(800);
    bang(canhBao.length, 0, 'khởi động không lỗi khi không có module Bảo trì: ' + canhBao.join(' | '));
    dung(!(await trang.evaluate(() => document.getElementById('offlineMsg').classList.contains('show'))), 'không hiện báo lỗi tải');
    dung(!(await trang.$('#statsSuCo')), 'không có giao diện Sự cố');
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'ql01');
    bang(nap.length, 1, 'quản lý: tải module 1 lần');
    dung(await trang.isVisible('#ctaBaoSuCo'), 'trang Sự cố hiện ngay sau đăng nhập');
    await trang.evaluate(() => { diToi('caidat'); diToi('baotri'); });
    bang(nap.length, 1, 'qua lại tab không tải lại');
    // Back điện thoại: mở Lịch sử rồi lùi → hộp đóng, vẫn ở app
    await trang.click('#sc-' + ma.xl + ' button:has-text("Lịch sử")');
    await trang.waitForSelector('#modalOverlay', { state: 'visible' });
    await trang.goBack();
    await trang.waitForSelector('#modalOverlay', { state: 'hidden' });
    dung(await trang.isVisible('#ctaBaoSuCo'), 'vẫn ở trang Sự cố sau khi lùi');
    dung(await trang.evaluate(() => !!document.getElementById('modBaoTriCss')), 'CSS của module đã gắn');
    // Số phiên bản: module tải kèm đúng số của trang (xoá bộ đệm), Tài khoản của tôi ghi cả 2 số
    dung(nap[0].includes('v=' + await trang.evaluate(() => PHIEN_BAN_GD)), 'module tải kèm ?v=<số phiên bản trang>');
    await trang.evaluate(() => diToi('cd:canhan'));
    dung(/Phiên bản giao diện \d{4}\.\d{2}\.\d{2}-\d+ · máy chủ \d{4}\.\d{2}\.\d{2}-\d+/.test(await trang.textContent('#phienBanTxt')), 'hiện 2 số phiên bản: ' + await trang.textContent('#phienBanTxt'));
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Lưu lượng truy cập: điện thoại 360px không tràn ngang, thanh menu dưới đứng yên, biểu đồ + xếp hạng nằm trong thẻ; máy tính 2 cột', async () => {
  const m = await taoMoiTruong();
  // 30 ngày × nhiều lượt, đủ giờ trong ngày, 14 tài khoản tên dài/ngắn lẫn lộn, nhiều nguồn
  const bay = Date.now();
  for (let n = 0; n < 30; n++) for (let k = 0; k < 3 + (n % 7); k++) {
    const luc = bay - n * 864e5 - k * 3600e3 * (1 + (n % 5));
    m.sql("INSERT INTO luu_luong_truy_cap (luc, username, vai_tro, chi_nhanh_id, ung_dung) VALUES (?,?,?,?,?)", luc, 'tai_khoan_rat_dai_' + ((n + k) % 14), 'manager', 'CN01', 'quanly');
    m.sql("INSERT INTO luu_luong_trang_chu (luc, chi_nhanh_id, nguon, thiet_bi) VALUES (?,?,?,?)", luc, k % 2 ? 'CN01' : '', ['google', 'truc_tiep', 'facebook', 'khac', 'tiktok', 'zalo'][(n + k) % 6], k % 3 ? 'mobile' : 'desktop');
  }
  for (const [kt, mo] of [[{ width: 360, height: 780 }, true], [{ width: 1360, height: 900 }, false]]) {
    const { trinh, trang, loiJS } = await moTrinhDuyet(m, kt);
    try {
      await dangNhapUI(trang, 'admin');
      for (const nguon of ['dangnhap', 'trangchu']) {
        await trang.evaluate(() => diToi('cd:luuluong'));
        await trang.waitForSelector('#ttNguonDuLieu', { state: 'visible' });
        await trang.selectOption('#ttNguonDuLieu', nguon);
        await trang.waitForSelector('#ttThan .tt-gio-in', { timeout: 8000 });
        await trang.waitForTimeout(300);
        const r = await trang.evaluate(() => {
          const the = document.querySelector('#ttThan').closest('.form-card').getBoundingClientRect();
          const ra = [...document.querySelectorAll('#ttThan .tt-hop, #ttThan .tt-xh, #ttThan .stat')].filter(e => e.getBoundingClientRect().width)
            .filter(e => e.getBoundingClientRect().right > the.right + 1).length;
          const gio = document.querySelector('.tt-gio-in'), cotGio = [...gio.children].map(c => c.getBoundingClientRect());
          const luoi = getComputedStyle(document.querySelector('.tt-luoi')).gridTemplateColumns.split(' ').length;
          const nav = document.querySelector('.bottom-nav, #bottomNav, nav.tabs-bottom');
          return { docW: document.documentElement.scrollWidth, vw: innerWidth, ra, gioPhai: Math.round(gio.getBoundingClientRect().right), gioSoCot: cotGio.length, gioCotRong: Math.round(cotGio[0].width), luoi,
                   dayCot: cotGio.every(c => Math.abs(c.bottom - cotGio[0].bottom) < 1), ngayCuon: document.querySelector('.tt-ngay').scrollLeft > 0 || !(document.querySelector('.tt-ngay').scrollWidth > document.querySelector('.tt-ngay').clientWidth) };
        });
        const ten = (mo ? 'đt ' : 'pc ') + nguon + ' ' + JSON.stringify(r);
        bang(r.docW, r.vw, 'trang không tràn ngang: ' + ten);
        bang(r.ra, 0, 'khối vượt mép thẻ: ' + ten);
        bang(r.gioSoCot, 24, '24 cột giờ');
        dung(r.dayCot, 'đáy các cột giờ thẳng hàng: ' + ten);
        dung(r.ngayCuon, 'biểu đồ ngày cuộn sẵn tới ngày mới nhất: ' + ten);
        bang(r.luoi, mo ? 1 : 2, 'số cột bảng xếp hạng: ' + ten);
        await trang.locator('#ttThan').screenshot({ path: join(ANH_CHUP, 'luuluong-' + (mo ? 'dt' : 'pc') + '-' + nguon + '.png') });
        if (mo) await trang.screenshot({ path: join(ANH_CHUP, 'luuluong-dt-toanman-' + nguon + '.png') });
      }
      bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
    } finally { await trinh.close(); }
  }
});

kb('Báo sự cố theo NHÓM LỖI (10/12/2026): nhóm + mức độ bắt buộc, chưa chọn sẵn; loại chỉ hiện loại của nhóm, không tự điền mức; admin lọc theo nhóm, thấy "Nhóm · Loại", đổi mức phải có lý do', async () => {
  const m = await taoMoiTruong();
  for (const [ma, ten, md, kt] of [['dieuhoa_nhieu', 'Hỏng điều hoà nhiều phòng', 2, 'chung'], ['mic_phong', 'Hỏng mic 1 phòng', 3, 'chung'], ['mang_1duong', 'Mất 1 trong 2 đường mạng', 2, 'mang']])
    m.sql('INSERT OR REPLACE INTO loai_su_co (ma, ten, muc_do, loai_kt, hoat_dong) VALUES (?,?,?,?,1)', ma, ten, md, kt);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const thongBao = async () => (await trang.textContent('#toast').catch(() => '')) || '';
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.click('#ctaBaoSuCo');
    await trang.waitForSelector('#formTaoSuCo', { state: 'visible' });
    bang(await trang.inputValue('#scNhom'), '', 'nhóm chưa chọn sẵn');
    dung(await trang.$eval('#scLoai', e => e.disabled), 'loại khoá khi chưa chọn nhóm');
    bang(await trang.$$eval('#scMucDoPick .pri-btn', d => d.length), 4, 'luôn có đủ 4 mức');
    bang(await trang.$$eval('#scMucDoPick .pri-btn.on', d => d.length), 0, 'không mức nào chọn sẵn');
    await trang.fill('#scMoTa', 'Phòng 7 điều hoà chảy nước, không lạnh');
    await trang.click('#scSubmit');
    dung((await thongBao()).includes('nhóm lỗi'), 'thiếu nhóm → nhắc chọn nhóm');
    await trang.selectOption('#scNhom', 'dieuhoa');
    const loai = await trang.$$eval('#scLoai option', d => d.map(o => o.value).filter(Boolean));
    dung(loai.includes('dieuhoa_phong') && loai.includes('dieuhoa_nhieu') && !loai.includes('mic_phong'), 'chỉ loại của nhóm Điều hoà (có loại mới): ' + loai);
    await trang.selectOption('#scLoai', 'dieuhoa_phong');
    dung((await trang.textContent('#scMucGoiY')).includes('Cao'), 'gợi ý mức của loại');
    bang(await trang.$$eval('#scMucDoPick .pri-btn.on', d => d.length), 0, 'chọn loại KHÔNG tự điền mức');
    await trang.click('#scSubmit');
    dung((await thongBao()).includes('mức độ'), 'thiếu mức → nhắc chọn mức');
    dung(await trang.$eval('#scMucHuongDan', e => !e.hidden), 'tự mở bảng cách chọn mức độ');
    await trang.screenshot({ path: join(ANH_CHUP, 'bao-nhom-loi-390.png'), fullPage: true });
    await trang.click('#scMucDoPick .pri-btn-2');
    trang.once('dialog', d => d.accept());   // chưa có ảnh → hỏi xác nhận
    await trang.click('#scSubmit');
    await trang.waitForSelector('#formTaoSuCo', { state: 'hidden', timeout: 8000 });
    const r = m.sql(`SELECT ma_su_co, nhom_loi, nhom_nguon, muc_do, muc_do_bao, loai_loi FROM su_co ORDER BY tao_luc DESC LIMIT 1`)[0];
    bang(r.nhom_loi, 'dieuhoa'); bang(r.nhom_nguon, 'chon'); bang(r.muc_do_bao, 2); bang(r.loai_loi, 'dieuhoa_phong');
    // ticket thứ 2: không chọn loại
    await trang.click('#ctaBaoSuCo');
    await trang.selectOption('#scNhom', 'mang'); await trang.click('#scMucDoPick .pri-btn-3');
    await trang.fill('#scMoTa', 'Wifi phòng 2 chập chờn');
    trang.once('dialog', d => d.accept());
    await trang.click('#scSubmit');
    await trang.waitForSelector('#formTaoSuCo', { state: 'hidden', timeout: 8000 });
    await trang.screenshot({ path: join(ANH_CHUP, 'bao-nhom-loi-ds-390.png'), fullPage: true });
    dung((await trang.textContent('#listSuCoChuaXuLy')).includes('Điều hoà (HVAC) · Hỏng điều hoà 1 phòng'), 'danh sách hiện Nhóm · Loại');
    dung(loiJS.length === 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }

  // Admin: lọc theo nhóm, tiếp nhận đổi mức phải có lý do
  const b = await moTrinhDuyet(m);
  try {
    await dangNhapUI(b.trang, 'admin');
    await moSuCo(b.trang);
    await b.trang.evaluate(() => toggleBaoTriView('list'));
    await b.trang.waitForSelector('#fMoiNhomNut', { state: 'visible' });
    bang(JSON.stringify(await b.trang.evaluate(() => giaTriLoc('fMoiNhom'))), '[]', 'admin mặc định Mọi nhóm');
    bang(await b.trang.$$eval('#listSuCoChuaXuLy .sc', d => d.length), 2);
    await b.trang.evaluate(() => datGiaTriLoc('fMoiNhom', ['mang'], true));
    bang(await b.trang.$$eval('#listSuCoChuaXuLy .sc', d => d.length), 1, 'lọc nhóm Mạng còn 1');
    dung((await b.trang.textContent('#listSuCoChuaXuLy')).includes('Mạng'), 'thẻ nhóm Mạng');
    await b.trang.screenshot({ path: join(ANH_CHUP, 'admin-loc-nhom.png'), fullPage: false });
    await b.trang.evaluate(() => datGiaTriLoc('fMoiNhom', ['dieuhoa'], true));
    const ma = m.sql(`SELECT ma_su_co FROM su_co WHERE nhom_loi='dieuhoa'`)[0].ma_su_co;
    const hoi = [];
    b.trang.on('dialog', d => { hoi.push(d.message()); d.accept(hoi.length === 1 ? '3' : 'Còn phòng khác bán được'); });
    await b.trang.click('#listSuCoChuaXuLy .sc .btn-ok');
    await b.trang.waitForFunction(m2 => true, null);
    await b.trang.waitForTimeout(800);
    dung(hoi[0].includes('Chi nhánh chọn: 🟠 Cao'), 'hỏi xác nhận có mức chi nhánh chọn');
    dung(hoi[1] && hoi[1].includes('lý do'), 'đổi mức hỏi lý do');
    const ls = m.sql(`SELECT ghi_chu FROM lich_su_xu_ly WHERE ma_su_co=? AND hanh_dong='TIEP_NHAN'`, ma)[0].ghi_chu;
    dung(ls.includes('Còn phòng khác bán được'), 'lý do vào lịch sử: ' + ls);
    bang(m.sql('SELECT muc_do FROM su_co WHERE ma_su_co=?', ma)[0].muc_do, 3);
    dung(b.loiJS.length === 0, 'lỗi JS: ' + b.loiJS.join(' | '));
  } finally { await b.trinh.close(); }
});

kb('Báo cáo sự cố (08/12/2026): tab hiện theo quyền, dashboard đúng số, lọc ngày, xuất Excel dashboard 3 sheet; kỹ thuật không thấy', async () => {
  const m = await taoMoiTruong({ caiDat: { sla_m1_xuly_phut: 1440, sla_m2_xuly_phut: 2880, sla_m3_xuly_phut: 21600, sla_m4_xuly_phut: 43200 } });
  const tk = {};
  for (const u of ['admin', 'ql01', 'ql02']) tk[u] = await m.dangNhap(u);
  for (const [ma, ten, md] of [['mic_phong', 'Hỏng mic 1 phòng', 3], ['den_khuvuc', 'Hỏng đèn 1 khu vực', 3], ['khoa_chinh', 'Hỏng khoá cửa chính', 1], ['mang_1duong', 'Mất 1 trong 2 đường mạng', 2]])
    m.sql('INSERT OR REPLACE INTO loai_su_co (ma, ten, muc_do, loai_kt, hoat_dong) VALUES (?,?,?,?,1)', ma, ten, md, 'chung');
  const tao = async (u, loai, moTa, phong) => (await m.goi('suco_tao', { loaiLoi: loai, moTa, phong }, tk[u])).maSuCo;
  const a = await tao('ql01', 'mic_phong', 'Mic phòng 5 rè, nghe lẹt xẹt', 'P5');
  await tao('ql01', 'den_khuvuc', 'Đèn sảnh tắt', 'Sảnh');
  const c = await tao('ql01', 'khoa_chinh', 'Khoá cửa chính kẹt', 'Cửa chính');
  await tao('ql02', 'mang_1duong', 'Mạng chập chờn', 'Quầy');
  m.sql('UPDATE su_co SET trang_thai=?, xong_luc=tao_luc+3600000, dong_luc=tao_luc+7200000 WHERE ma_su_co IN (?,?)', 'dong', a, c);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    dung(await trang.$eval('#tabBaoCao', e => getComputedStyle(e).display !== 'none') || await trang.$eval('#sideBaoCao', e => getComputedStyle(e).display !== 'none'), 'admin thấy mục Báo cáo');
    const ben = await trang.$('#sideNav .nav-i[data-go="baocao"]');
    if (ben && await ben.isVisible()) await ben.click(); else await trang.click('.tab[data-t="baocao"]');
    await trang.waitForSelector('.mbc-the', { timeout: 10000 });
    const kpi = (await trang.evaluate(() => [...[...document.querySelectorAll('.mbc-kpi')].pop().querySelectorAll('.mbc-the b')].map(e => e.textContent.trim())));
    bang(kpi[0], '4', 'tổng ticket'); bang(kpi[1], '2', 'đã đóng'); bang(kpi[2], '2', 'tồn đọng');
    dung((await trang.textContent('.mbc-vong i')).includes('50%'), '% hoàn thành 50%');
    dung((await trang.textContent('#mbcNoiDung')).includes('Âm thanh') && (await trang.textContent('#mbcNoiDung')).includes('Top 3'), 'có nhóm lỗi + Top 3');
    bang(await trang.$$eval('.mbc-cn', d => d.length), 2, '2 chi nhánh');
    await trang.screenshot({ path: join(ANH_CHUP, 'baocao-pc.png'), fullPage: true });
    // ô lọc thả xuống không bị khung tiêu đề cắt hay thẻ số liệu bên dưới đè (lỗi anh Hưng báo 10/12/2026)
    await trang.click('#mbcCNNut');
    const che = await trang.evaluate(() => { const p = document.querySelector('.ln-pop'), r = p.getBoundingClientRect(), h = document.querySelector('.mbc-hero').getBoundingClientRect();
      const y = Math.min(r.bottom - 12, innerHeight - 4); const e = document.elementFromPoint(r.left + r.width / 2, y);
      return { ngoaiKhung: r.bottom > h.bottom, tren: p.contains(e), nut: document.querySelector('#mbcCNNut .ln-chu').textContent, mauChu: getComputedStyle(document.querySelector('.ln-pop .ln-dong')).flexDirection }; });
    dung(che.ngoaiKhung && che.tren, 'ô thả xuống nằm trên cùng, không bị cắt/đè: ' + JSON.stringify(che));
    bang(che.nut, 'Tất cả chi nhánh', 'nút hiện chữ'); bang(che.mauChu, 'row', 'dòng chọn nằm ngang');
    await trang.click('.ln-pop label:has-text("Tây Hòa") input');
    await trang.waitForTimeout(300);
    await trang.screenshot({ path: join(ANH_CHUP, 'baocao-loc-mo.png') });
    await trang.click('.ln-pop [data-xong]');
    // lọc ngày: khoảng quá khứ → trống
    await trang.fill('#mbcTu', '2020-01-01'); await trang.fill('#mbcDen', '2020-01-31');
    await trang.dispatchEvent('#mbcDen', 'change');
    await trang.waitForFunction(() => document.querySelector('#mbcNoiDung').textContent.includes('Không có ticket'), null, { timeout: 8000 });
    await trang.click('#mbcNhanh button[data-k="tatca"]');
    await trang.waitForSelector('.mbc-the');
    // xuất Excel (cần thư viện: XLSX_BUNDLE)
    if (process.env.XLSX_BUNDLE) {
      const [tai] = await Promise.all([trang.waitForEvent('download', { timeout: 20000 }), trang.click('#mbcXuat')]);
      const f = join(ANH_CHUP, 'baocao-dashboard.xlsx'); await tai.saveAs(f);
      dung(existsSync(f), 'có file Excel');
      dung(/_xuat-\d{4}-\d\d-\d\d_\d\dh\d\dm\d\d\.xlsx$/.test(tai.suggestedFilename()), 'tên file có giờ phút giây: ' + tai.suggestedFilename());
    }
    // phản hồi điện thoại: không tràn ngang
    await trang.setViewportSize({ width: 360, height: 800 }); await trang.waitForTimeout(400);
    const rong = await trang.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    dung(rong.sw <= rong.iw + 1, 'điện thoại 360px không tràn ngang: ' + JSON.stringify(rong));
    await trang.click('#mbcNhomNut'); await trang.waitForTimeout(200);
    await trang.screenshot({ path: join(ANH_CHUP, 'baocao-dt-loc.png') });
    await trang.click('.ln-pop [data-xong]');
    await trang.screenshot({ path: join(ANH_CHUP, 'baocao-dt.png'), fullPage: true });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
  // quản lý chi nhánh 1 thấy mục Báo cáo nhưng chỉ số của mình; kỹ thuật không thấy
  const t2 = await moTrinhDuyet(m);
  try {
    await dangNhapUI(t2.trang, 'ql01');
    await t2.trang.click('.tab[data-t="baocao"]');
    await t2.trang.waitForSelector('.mbc-the', { timeout: 10000 });
    bang((await t2.trang.$$eval('.mbc-the b', d => d.map(e => e.textContent.trim())))[0], '3', 'ql01 chỉ thấy 3 ticket của chi nhánh mình');
    bang(await t2.trang.$('#mbcCN'), null, 'quản lý 1 chi nhánh không có ô chọn chi nhánh');
  } finally { await t2.trinh.close(); }
  const t3 = await moTrinhDuyet(m);
  try {
    await dangNhapUI(t3.trang, 'kt1');
    dung(!(await t3.trang.$eval('#tabBaoCao', e => getComputedStyle(e).display !== 'none')), 'kỹ thuật không thấy tab Báo cáo');
  } finally { await t3.trinh.close(); }
});

kb('Lọc nhiều mục (ô thả xuống có tick) + Kanban chọn nhiều thẻ: Tiếp nhận / Giao kỹ thuật / Đóng hàng loạt', async () => {
  const { m, ma } = await duLieu();
  const ql = await m.dangNhap('ql01');
  const d1 = (await m.goi('suco_tao', { nhom: 'dien', mucDo: 1, moTa: 'Mất điện phòng 8', phong: 'P8' }, ql)).maSuCo;
  const d2 = (await m.goi('suco_tao', { nhom: 'nuoc', mucDo: 2, moTa: 'Nghẹt bồn cầu phòng 9', phong: 'P9' }, ql)).maSuCo;
  await m.goi('suco_xacnhan', { maSuCo: ma.cx, xong: true }, ql);
  const tt = x => m.sql('SELECT trang_thai, muc_do FROM su_co WHERE ma_su_co=?', x)[0];
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await moSuCo(trang);
    await trang.click('#btnBtKanbanView');
    await trang.waitForSelector('#kb-' + d1);
    const soThe = () => trang.$$eval('#kanbanCot .kb-the', d => d.length);
    bang(await soThe(), 6, '6 phiếu đang mở');
    // ô lọc nhóm: tick 2 nhóm
    await trang.click('#fKbNhomNut');
    await trang.click('.ln-pop label:has-text("Điện") input');
    await trang.click('.ln-pop label:has-text("Cấp thoát nước") input');
    bang(await soThe(), 2, 'lọc 2 nhóm còn 2 phiếu');
    dung((await trang.textContent('#fKbNhomNut')).includes('+1'), 'nút ghi "Điện… +1"');
    await trang.evaluate(() => { const k = document.querySelector('.ln-pop'); k.scrollTop = 0; window.scrollTo(0, 0); });
    await trang.screenshot({ path: join(ANH_CHUP, 'loc-nhieu-nhom.png'), clip: { x: 256, y: 0, width: 1104, height: 560 } });
    await trang.click('.ln-pop [data-bo]');
    bang(await soThe(), 6, 'Bỏ lọc → đủ 6');
    await trang.click('.ln-pop [data-xong]');
    bang(await trang.$('.ln-pop'), null, 'Xong → đóng ô');
    // chọn 2 thẻ Mới → Tiếp nhận hàng loạt (giữ mức chi nhánh chọn)
    await trang.check('#kb-' + d1 + ' .kb-tick input'); await trang.check('#kb-' + d2 + ' .kb-tick input');
    dung(await trang.isVisible('#kbHangLoat'), 'hiện thanh hàng loạt');
    dung((await trang.textContent('#kbHangLoat')).includes('Tiếp nhận (2)'), 'Tiếp nhận (2)');
    await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, 'kanban-hang-loat.png') });
    trang.once('dialog', d => d.accept());
    await trang.click('#kbHangLoat button:has-text("Tiếp nhận")');
    await trang.waitForFunction(id => document.querySelector('.kb-cot[data-cot="tiepnhan"] #kb-' + id), d2, { timeout: 8000 });
    bang(tt(d1).trang_thai, 'da_tiep_nhan'); bang(tt(d2).trang_thai, 'da_tiep_nhan');
    bang(tt(d1).muc_do, 1, 'giữ mức Khẩn'); bang(tt(d2).muc_do, 2, 'giữ mức Cao');
    bang(await trang.isVisible('#kbHangLoat'), false, 'xong thì thanh tự ẩn');
    // giao kỹ thuật hàng loạt: chọn cả cột Đã tiếp nhận (3 phiếu)
    await trang.click('.kb-cot[data-cot="tiepnhan"] .kb-tatca');
    dung((await trang.textContent('#kbHangLoat')).includes('Giao kỹ thuật (3)'), 'Giao kỹ thuật (3)');
    await trang.click('#kbHangLoat button:has-text("Giao kỹ thuật")');
    await trang.waitForSelector('#formDieuPhoi', { state: 'visible' });
    dung((await trang.textContent('#dpTicketInfo')).includes('3 phiếu'), 'form ghi giao 3 phiếu');
    await trang.selectOption('#dpKyThuat', 'kt1');
    await trang.click('#dpSubmit');
    await trang.waitForFunction(() => !document.querySelector('.kb-cot[data-cot="tiepnhan"] .kb-the'), null, { timeout: 8000 });
    for (const x of [d1, d2, ma.tn]) bang(tt(x).trang_thai, 'da_dieu_phoi', 'D1: ' + x + ' đã giao');
    // đóng hàng loạt
    await trang.check('#kb-' + ma.cx + ' .kb-tick input');
    trang.once('dialog', d => d.accept());
    await trang.click('#kbHangLoat button:has-text("Đóng")');
    await trang.waitForFunction(id => !document.querySelector('#kb-' + id), ma.cx, { timeout: 8000 });
    bang(tt(ma.cx).trang_thai, 'dong', 'D1: đã đóng');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});


/* ───────── THANH TOÁN NỘI BỘ (mod/thanhtoan.js, 14/12/2026) ───────── */
const TT_VAI = {
  vh1: [['THANHTOAN.NHU_CAU', 'CN01']], ktkho: [['THANHTOAN.KT_KHO', 'TATCA']], ktthuchi: [['THANHTOAN.KT_THUCHI', 'TATCA']],
  ktt: [['THANHTOAN.DUYET', 'TATCA'], ['THANHTOAN.DANHMUC', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']], ktchi: [['THANHTOAN.CHI', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']],
  muahang: [['THANHTOAN.TAO_MUA', 'TATCA']],
  ktth: [['THANHTOAN.LAP_LENH', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']], tpkt: [['THANHTOAN.PHAN_QUYEN', 'TATCA']]
};
async function ttDuLieu() {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  for (const [u, ds] of Object.entries(TT_VAI)) {
    dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Kế toán ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok, 'tạo ' + u);
    for (const [q, pv] of ds) dung((await m.goi('quyen_cap', { taikhoan: u, quyen: q, phamVi: pv }, admin)).ok);
  }
  dung((await m.goi('quyen_cap', { taikhoan: 'ql01', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, admin)).ok);
  m.phieuTT = ma => m.sql('SELECT * FROM tt_yeu_cau WHERE ma=?', ma)[0];
  m.buocTT = ma => { const p = m.phieuTT(ma); return p.trang_thai === 'cho_duyet' ? JSON.parse(p.lo_trinh)[p.buoc] : p.trang_thai; };
  /** Lập + gửi nhanh qua API (cho kịch bản không cần đi lại màn lập phiếu). */
  m.ttNhanh = async () => {
    const ql = await m.dangNhap('ql01');
    const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql);
    dung((await m.goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', noiDung: 'Sửa máy lạnh P5 + bóng đèn', nhanTen: 'QL TAY HOA', nhanNganHang: 'ACB', nhanStk: '00012345678',
      dong: [{ noiDung: 'Mua 2 bóng đèn LED', luong: 'kho', soTien: 199000, soTienChungTu: 199200, loaiChungTu: 'ban_le', soPhieuNhap: 'PN-001' },
        { noiDung: 'Công thợ sửa máy lạnh phòng 5 (thay tụ, nạp gas)', luong: 'dichvu', soTien: 1500000, loaiChungTu: 'bien_nhan_tay' }] }, ql)).ok);
    const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('hoa-don-' + t.ma)]).toString('base64');
    dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'hoadon.jpg', data: jpg }, ql)).ok);
    dung((await m.goi('tt_gui', { ma: t.ma }, ql)).ok);
    return t.ma;
  };
  return m;
}
const tranNgang = trang => trang.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

kb('Thanh toán · quản lý lập phiếu 2 dòng (kho + dịch vụ) + chứng từ trên giao diện → gửi; lộ trình hiện đúng; admin không thấy tab', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await trang.waitForTimeout(600);
    dung(!(await trang.isVisible('#sideThanhToan')), 'admin (IT) không có mục Thanh toán');
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'ql01');
    await trang.waitForSelector('.tab[data-t="thanhtoan"]', { state: 'visible', timeout: 8000 });
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.fill('[data-f="noiDung"]', 'Chi phí tuần 2 tháng 12');
    await trang.fill('[data-f="nhanTen"]', 'NGUYEN VAN A'); await trang.fill('[data-nh="sua"]', 'ACB'); await trang.fill('[data-f="nhanStk"]', '00012345678');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="noiDung"]', 'Mua 2 bóng đèn LED');
    await trang.click('.mtt-sd[data-i="0"] [data-luong="kho"]');
    await trang.waitForSelector('.mtt-sd[data-i="0"] [data-luong="kho"].on');
    dung(!(await trang.$('[data-k="soPhieuNhap"]')), 'người lập không phải ghi số phiếu nhập (kế toán kho ghi — BMB 15/12)');
    dung(!(await trang.$('[data-k="noiNhan"]')), 'phiếu chi nhánh không có ô nơi nhận');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="soTien"]', '199000');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="soTienChungTu"]', '199200');
    await trang.click('[data-act="themDong"]');
    await trang.fill('.mtt-sd[data-i="1"] [data-k="noiDung"]', 'Công sửa máy lạnh phòng 5');
    await trang.fill('.mtt-sd[data-i="1"] [data-k="soTien"]', '1500000');
    await trang.click('.mtt-sd[data-i="1"] [data-luong="dichvu"]');
    await trang.selectOption('.mtt-sd[data-i="1"] [data-k="loaiChungTu"]', 'bien_nhan_tay');
    bang((await trang.textContent('#mttTong')).replace(/\s/g, ''), '1.699.000đ', 'tổng tự cộng');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="suaThemFile"]')]);
    await fc.setFiles(await taoAnhThu(trang));
    await trang.waitForSelector('.mtt-lop[data-ten="sua"] .mtt-cho-anh .th img');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '30-tt-lap-phieu.png'), fullPage: false });
    await trang.click('[data-act="luuGui"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] .mtt-buoc .nay', { timeout: 10000 });
    const ma = m.sql('SELECT ma FROM tt_yeu_cau')[0].ma;
    bang(m.phieuTT(ma).trang_thai, 'cho_duyet'); bang(m.phieuTT(ma).tong_tien, 1699000);
    bang(m.sql('SELECT COUNT(*) n FROM tt_dong WHERE ma_yc=?', ma)[0].n, 2);
    bang(m.sql('SELECT COUNT(*) n FROM tt_chung_tu WHERE ma_yc=?', ma)[0].n, 1, 'ảnh chứng từ đã lên');
    dung((await trang.textContent('.mtt-buoc .nay')).includes('Kế toán kho kiểm'), 'bước hiện tại: kế toán kho kiểm trước nhu cầu');
    dung(!(await trang.$('[data-act="duyet"]')), 'người lập không có nút Duyệt');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '31-tt-chi-tiet-nguoi-lap.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · tài khoản Nghiệp vụ (điện thoại 390px) vào thẳng tab Thanh toán; duyệt nhu cầu; kế toán kiểm theo dòng; KTT trả về có lý do; nút Back đóng phiếu trước', async () => {
  const m = await ttDuLieu();
  const ma = await m.ttNhanh();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const vao = async u => {
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')).catch(() => {}); await dangNhapUI(trang, u);
    if (u === 'ql01') await trang.click('.tab[data-t="thanhtoan"]');   // quản lý chi nhánh mở đầu ở Sự cố; tài khoản Nghiệp vụ vào thẳng Thanh toán
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 }); await trang.click('#mttTabs [data-tab="cho"]');
  };
  try {
    // kế toán kho: chỉ có nút kiểm ở dòng kho
    await vao('ktkho');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="kiemDat"]');
    bang(await trang.$$eval('.mtt-lop [data-act="kiemDat"]', d => d.length), 1, 'KT kho chỉ kiểm 1 dòng kho');
    bang(await tranNgang(trang), 0, 'chi tiết không tràn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '33-tt-ke-toan-kho-kiem.png') });
    await trang.fill('[data-spn]', 'PN-MIS-88');
    await trang.click('[data-act="kiemDat"]');   // chưa đính phiếu nhập → bị chặn, báo rõ
    await trang.waitForFunction(() => /đính file phiếu nhập/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.buocTT(ma), 'KIEM_KHO');
    const [fcPn] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('.mtt-lop [data-act="themFile"][data-loai="phieu_nhap"]')]);
    await fcPn.setFiles({ name: 'phieu-nhap-PN-MIS-88.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% phieu nhap\n') });
    await trang.waitForFunction(() => /Phiếu nhập kho/.test(document.querySelector('.mtt-lop[data-ten="ct"] .mtt-file').textContent), null, { timeout: 8000 });
    await trang.fill('[data-spn]', 'PN-MIS-88');
    await trang.click('[data-act="kiemDat"]');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop [data-act="kiemDat"]'), null, { timeout: 8000 });
    bang(m.sql(`SELECT so_phieu_nhap s FROM tt_dong WHERE ma_yc=? AND luong='kho'`, ma)[0].s, 'PN-MIS-88');
    bang(m.buocTT(ma), 'NC_VH', 'kho kiểm xong mới tới trưởng Vận hành');
    await vao('vh1');
    await trang.waitForSelector('.mtt-the[data-mo="' + ma + '"] .mtt-toi', { timeout: 8000 });
    bang(await tranNgang(trang), 0, 'danh sách không tràn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '32-tt-truong-vh-cho-duyet.png') });
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="duyet"]');
    await trang.goBack();   // Back của điện thoại: đóng phiếu, vẫn ở tab Thanh toán
    await trang.waitForSelector('.mtt-lop', { state: 'detached' });
    dung(await trang.isVisible('.mtt-hero'), 'vẫn ở tab Thanh toán');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="duyet"]');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop[data-ten="ct"] [data-act="duyet"]'), null, { timeout: 8000 });
    bang(m.buocTT(ma), 'KIEM');
    await vao('ktthuchi');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    const dk = m.sql(`SELECT id FROM tt_dong WHERE ma_yc=? AND luong='kho'`, ma)[0].id;
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="kiemDat"][data-id="' + dk + '"]');   // đối chiếu phiếu nhập
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="kiemDat"][data-id="' + dk + '"]', { state: 'detached' });
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="kiemDat"]');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop [data-act="kiemDat"]'), null, { timeout: 8000 });
    bang(m.buocTT(ma), 'KTT');
    await vao('ktt');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="traVe"]');
    await trang.waitForSelector('#mttHoi');
    await trang.click('#mttHoiOk');   // chưa nhập lý do → không đi
    dung(await trang.isVisible('#mttHoi'), 'bắt nhập lý do');
    await trang.fill('#mttHoi', 'Thiếu chữ ký người nhận trên biên nhận');
    await trang.click('#mttHoiOk');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] .mtt-canh', { timeout: 8000 });
    bang(m.phieuTT(ma).trang_thai, 'can_bo_sung');
    await vao('ql01');
    await trang.click('.mtt-tabs [data-tab="cua"]');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="gui"]');
    dung((await trang.textContent('.mtt-lop .mtt-canh')).includes('Thiếu chữ ký'), 'người lập thấy lý do');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '34-tt-nguoi-lap-bi-tra-ve.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · kế toán thanh toán: mở từ nút Telegram (?tt=), xuất Excel UNC 11 cột (mã là chữ), đính UNC (PDF) rồi xác nhận chi → đóng phiếu', async () => {
  const m = await ttDuLieu();
  const ma = await m.ttNhanh();
  const tk = {}; for (const u of ['vh1', 'ktkho', 'ktthuchi', 'ktt']) tk[u] = await m.dangNhap(u);
  dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% pn\n').toString('base64') }, tk.ktkho)).ok);
  for (const d of m.sql('SELECT id, luong FROM tt_dong WHERE ma_yc=? AND luong=\'kho\'', ma)) dung((await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk.ktkho)).ok);
  dung((await m.goi('tt_duyet', { ma }, tk.vh1)).ok);
  for (const d of m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', ma)) dung((await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk.ktthuchi)).ok);
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok);
  dung((await m.goi('tt_anh_xa', { luu: true, loai: 'chi_nhanh', ds: [{ maNoiBo: 'CN01', maKeToan: '0042' }] }, tk.ktt)).ok);
  bang(m.buocTT(ma), 'CHI');
  m.sql("UPDATE tt_yeu_cau SET lenh_luc=?, lenh_boi='ktchi' WHERE ma=? RETURNING ma", Date.now(), ma);   // đã xuất file chuyển khoản
  for (const [loai, v] of [['tien_mat', '1111118'], ['kho', 'KHO-TH001']]) dung((await m.goi('tt_anh_xa', { luu: true, loai, ds: [{ maNoiBo: 'CN01', maKeToan: v }] }, tk.ktt)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await trang.goto('https://bmb.test/admin.html?tt=' + ma);
    await trang.fill('#uUser', 'ktchi'); await trang.fill('#uPass', '1234'); await trang.click('#loginBtn');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] #mttSoUnc', { timeout: 10000 });
    dung(/đính file UNC, nhập số UNC, bấm Xác nhận đã chi/.test(await trang.textContent('.mtt-lop .mtt-nhac-chi')), 'trong phiếu nhắc cách đóng');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '34-tt-nhac-chi-phieu.png') });
    await trang.click('.mtt-lop [data-act="dong"]');
    dung(/Chuyển tiền xong thì mở phiếu/.test(await trang.textContent('.mtt-the[data-mo="' + ma + '"] .mtt-nhac-chi')), 'thẻ nhắc cách đóng');
    await trang.$eval('.mtt-the[data-mo="' + ma + '"]', e => e.scrollIntoView({ block: 'center' }));
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '34-tt-nhac-chi-the.png') });
    // Đợt chi (BMB câu 8): thẻ có chip đợt; lọc theo đợt → nút chọn mọi phiếu chờ chi của đợt để xuất UNC
    const dot = m.phieuTT(ma).dot_chi;
    dung(/^\d{4}-\d{2}-\d{2}$/.test(dot), 'phiếu có đợt chi');
    dung(await trang.isVisible('.mtt-the[data-mo="' + ma + '"] .mtt-dot'), 'thẻ có chip đợt chi');
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('#mttView [data-v="ds"]');
    await trang.selectOption('#mttDot', dot);
    await trang.waitForSelector('[data-act="chonDot"]');
    await trang.click('[data-act="chonDot"]');
    dung(await trang.isChecked('[data-chon="' + ma + '"]'), 'chọn cả đợt → phiếu được tick');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '38-tt-dot-chi.png') });
    if (process.env.XLSX_BUNDLE) {
      const [dl] = await Promise.all([trang.waitForEvent('download'), trang.click('[data-act="xuatUnc"]')]);
      const f = join(ANH_CHUP, 'tt-unc.xlsx'); await dl.saveAs(f);
      const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
      const ws = XL.readFile(f).Sheets.UNC;
      bang(ws.A1.v, 'Số chứng từ'); bang(ws.K1.v, 'Phí');
      bang(ws.J2.t, 's', 'Bộ phận là chữ'); bang(ws.J2.v, '0042', 'giữ số 0 đầu');
      bang(ws.I2.t, 'n', 'Tiền là số'); bang(ws.F2.v, '331111');
      const [dlc] = await Promise.all([trang.waitForEvent('download'), trang.click('[data-act="xuatChi"]')]);
      dung(dlc.suggestedFilename().startsWith('BMB-Phieu-chi-MIS_'), dlc.suggestedFilename());
      const fc2 = join(ANH_CHUP, 'tt-phieu-chi.xlsx'); await dlc.saveAs(fc2);
      const wc = XL.readFile(fc2).Sheets['phieu chi'];
      bang(wc.A2.v, ma); bang(wc.E2.v, '1111118', 'Tk có = quỹ tiền mặt chi nhánh'); bang(wc.K1.v, 'Phí'); bang(wc.I2.t, 'n');
      await trang.click('.mtt-the[data-mo="' + ma + '"]');
      await trang.waitForSelector('.mtt-lop [data-act="xuatNk"]');
      await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '51-tt-nut-phieu-nhap-kho.png') });
      const [dln] = await Promise.all([trang.waitForEvent('download'), trang.click('.mtt-lop [data-act="xuatNk"]')]);
      const fn = join(ANH_CHUP, 'tt-phieu-nhap-kho.xlsx'); await dln.saveAs(fn);
      const wn = XL.readFile(fn).Sheets.Sheet1;
      bang(wn.A1.v, 'Số chứng từ'); bang(wn.K1.v, 'Mã bộ phận'); bang(wn.A2.v, 'PN-001'); bang(wn.G2.v, 'KHO-TH001'); bang(wn.J2.t, 'n', 'Tiền là số'); bang(wn.J2.v, 199000);
      bang(wn.K2.v, '0042');
      await trang.click('.mtt-lop [data-act="dong"]');
    } else console.log('     (bỏ qua phần Excel: chưa đặt XLSX_BUNDLE)');
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('#mttSoUnc');
    await trang.fill('#mttSoUnc', 'UNC-2026-15');
    await trang.click('[data-act="chi"]');
    await trang.waitForTimeout(500);
    bang(m.phieuTT(ma).trang_thai, 'cho_duyet', 'chưa có file UNC thì chưa chi');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="themFile"][data-loai="unc"]')]);
    await fc.setFiles({ name: 'unc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% unc\n') });
    await trang.waitForFunction(() => /Uỷ nhiệm chi/.test(document.querySelector('.mtt-lop .mtt-file').textContent), null, { timeout: 8000 });
    await trang.fill('#mttSoUnc', 'UNC-2026-15');
    await trang.click('[data-act="chi"]');
    await trang.waitForFunction(() => /Đã chi/.test((document.querySelector('.mtt-lop .mtt-dau') || {}).textContent || ''), null, { timeout: 8000 });
    bang(m.phieuTT(ma).trang_thai, 'da_dong'); bang(m.phieuTT(ma).so_unc, 'UNC-2026-15');
    await trang.waitForFunction(() => !document.querySelector('.mtt-nhac-chi'), null, { timeout: 8000 });   // chi xong thì hết nhắc (cả thẻ phía sau)
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '35-tt-da-chi.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

/** Phiếu nhập mua giống mẫu MIS xuất thẳng (có sẵn chữ). chiAnh = bản "scan lại": chỉ có hình, không đọc được. */
async function taoPhieuMisThu(trinh, so, kho, tong, chiAnh) {
  const ctx = await trinh.newContext(), p = await ctx.newPage(), f = join(tmpdir(), 'bmb-pn-' + so.replace('/', '-') + (chiAnh ? '-scan' : '') + '.pdf');
  const tien = tong.toLocaleString('vi-VN');
  await p.setContent(chiAnh ? '<div style="width:500px;height:300px;background:#999"></div>' : `<style>td{padding:2px 8px;font:13px sans-serif}</style><h2 style="text-align:center">PHIẾU NHẬP MUA</h2>
    <table width="100%"><tr><td>NGÀY 21 THÁNG 12 NĂM 2026</td><td>Số phiếu: ${so}</td></tr><tr><td>Đơn vị</td><td>NCC10-0009 - KHAC-BIA-9</td></tr></table>
    <table width="100%"><tr><td>${kho}</td><td>HH99-0001 - BIA THỬ</td><td>Lon</td><td>120,0000</td><td>${tien}</td></tr></table>
    <table width="100%"><tr><td align="right">TỔNG CỘNG TIỀN HÀNG</td><td align="right">${tien}</td></tr><tr><td align="right">TỔNG CỘNG TIỀN THUẾ</td><td align="right">0</td></tr><tr><td align="right">TỔNG CỘNG</td><td align="right">${tien}</td></tr></table>`);
  await p.pdf({ path: f, format: 'A4', printBackground: true }); await ctx.close();
  return f;
}
for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 64], ['điện thoại 360px', { width: 360, height: 780 }, 74]])
kb('Thanh toán · phiếu nhập MIS chờ kẹp (' + ten + '): tải PDF tự đọc chi nhánh và tiền; kẹp đúng dòng; sai mã kho thì chặn, lệch tiền thì hỏi "Vẫn chọn / Chọn lại"', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  await m.goi('tt_list', {}, ql);
  m.sql("UPDATE chi_nhanh SET ten='Boom Music Box Hùng Vương', ten_ngan='Hùng Vương' WHERE id='CN02' RETURNING id");
  for (const [cn, ma] of [['CN01', 'KHO-TH001'], ['CN02', 'KHO-HV001']]) m.sql("INSERT INTO tt_anh_xa (loai, ma_noi_bo, ma_ke_toan, cap_nhat_luc, cap_nhat_boi) VALUES ('kho',?,?,0,'x') RETURNING loai", cn, ma);
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql);
  dung((await m.goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', noiDung: 'Mua hàng tuần', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678',
    dong: [{ noiDung: 'Mua bia 21/12', luong: 'kho', soTien: 2400000, loaiChungTu: 'khong' }, { noiDung: 'Nước suối', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }] }, ql)).ok);
  dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'hoadon.jpg', data: 'data:image/jpeg;base64,' + Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]).toString('base64') }, ql)).ok);
  dung((await m.goi('tt_gui', { ma: t.ma }, ql)).ok);
  const ma = t.ma;
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  const chup = async n => { await trang.waitForTimeout(500); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-pn.png') }); };
  const khongTran = async t2 => { bang(await tranNgang(trang), 0, t2); bang(await trang.$$eval('.mtt-tam', d => d.length ? Math.max(...d.map(e => e.scrollWidth - e.clientWidth)) : 0), 0, t2 + ' (khung)'); };
  try {
    const files = [await taoPhieuMisThu(trinh, 'NH9901/417', 'KHO-HV001', 2400000),
      await taoPhieuMisThu(trinh, 'NH9901/102', 'KHO-TH001', 60000), await taoPhieuMisThu(trinh, 'NH9901/103', 'KHO-TH001', 2000000),
      await taoPhieuMisThu(trinh, 'NH9901/900', 'KHO-TH001', 1000, true)];
    await dangNhapUI(trang, 'ktkho');
    await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="pn"]');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="pnTai"]')]);
    await fc.setFiles(files);
    await trang.waitForSelector('.mtt-lop[data-ten="pnloi"]', { timeout: 30000 });
    dung(/Không đọc được số phiếu/.test(await trang.textContent('.mtt-lop[data-ten="pnloi"]')), 'bản scan lại bị từ chối');
    await trang.click('.mtt-lop[data-ten="pnloi"] [data-act="dong"]');
    await trang.waitForSelector('.mtt-lop', { state: 'detached' });
    const so417 = m.sql("SELECT chi_nhanh_id, tong, ngay, ncc_ma_kt FROM tt_pn_cho WHERE so_phieu='NH9901/417'")[0];
    bang(JSON.stringify(so417), JSON.stringify({ chi_nhanh_id: 'CN02', tong: 2400000, ngay: '2026-12-21', ncc_ma_kt: 'NCC10-0009' }), 'đọc đúng phiếu');
    // gom theo chi nhánh: mỗi chi nhánh một thư mục, bấm mới mở
    bang((await trang.$$eval('#mttPnDs .mtt-kv-dau b', d => d.map(x => x.textContent))).join('|'), 'Hùng Vương|' + m.sql("SELECT ten_ngan FROM chi_nhanh WHERE id='CN01'")[0].ten_ngan, 'thư mục mang tên chi nhánh');
    bang(await trang.$$eval('#mttPnDs .mtt-pn', d => d.length), 0, 'thư mục đang đóng');
    for (const cn of ['CN01', 'CN02']) await trang.click('#mttPnDs [data-act="pnKv"][data-k="' + cn + '"]');
    bang(await trang.$$eval('#mttPnDs .mtt-pn', d => d.length), files.length - 1);
    await trang.waitForFunction(n => document.querySelectorAll('#mttPnDs .th img[src^="data:"]').length === n, files.length - 1);
    await khongTran('danh sách phiếu chờ'); await trang.$eval('#mttPnDs', e => e.scrollIntoView({ block: 'center' })); await chup(0);
    await trang.fill('#mttPnQ', '9901/417'); bang(await trang.$$eval('#mttPnDs .mtt-pn', d => d.length), 1); await trang.fill('#mttPnQ', '');
    // Vào đề nghị, chọn phiếu cho từng dòng
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('[data-mo="' + ma + '"]');
    const ct = i => '.mtt-lop[data-ten="ct"] .mtt-dong:nth-of-type(' + i + ') ', kep = '.mtt-lop[data-ten="kep"] ';
    const id = s => m.sql('SELECT id FROM tt_pn_cho WHERE so_phieu=?', s)[0].id, tick = s => kep + '[data-act="pnTick"][data-id="' + id(s) + '"]';
    const spn = () => m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(x => x.s).join(' | ');
    await trang.click(ct(2) + '[data-act="kepPN"]'); await trang.waitForSelector(kep + '.mtt-pn.sm');
    bang(await trang.$eval(kep + '.mtt-pn.sm', e => e.dataset.pn), String(id('NH9901/102')), 'đúng chi nhánh, đúng tiền xếp đầu');
    await trang.click(tick('NH9901/102')); await trang.click(kep + '[data-act="kepXong"]');
    await trang.waitForSelector('.mtt-lop[data-ten="kep"]', { state: 'detached' });
    await trang.waitForSelector(ct(2) + '.mtt-tr-d.pn');
    bang(spn(), ' | NH9901/102'); bang(await trang.inputValue(ct(2) + '[data-spn]'), 'NH9901/102', 'số phiếu tự điền');
    await trang.click(ct(1) + '[data-act="kepPN"]'); await trang.waitForSelector(tick('NH9901/103'));
    // phiếu kho chi nhánh khác nằm trong thư mục đóng; mở ra bấm chọn thì bị chặn, báo rõ sai mã kho
    await trang.click(kep + '[data-act="pnKv"][data-k="CN02"]'); await trang.click(tick('NH9901/417'));
    await trang.waitForSelector('.mtt-lop[data-ten="saikho"]');
    dung(/NH9901\/417 là kho KHO-HV001 \(Hùng Vương\)/.test(await trang.textContent('.mtt-lop[data-ten="saikho"]')), 'báo đúng mã kho sai');
    await khongTran('sai mã kho'); await chup(1);
    await trang.click('.mtt-lop[data-ten="saikho"] [data-act="dong"] >> nth=0'); await trang.waitForSelector('.mtt-lop[data-ten="saikho"]', { state: 'detached' });
    bang(await trang.$$eval(kep + '.mtt-pn.sm.on', d => d.length), 0, 'phiếu sai kho không được chọn');
    await trang.click(tick('NH9901/103'));
    await trang.click(kep + '[data-act="kepXong"]'); await trang.waitForSelector('#mttChonLai');
    dung((await trang.textContent('.mtt-lop[data-ten="lech"]')).includes('lệch với số tiền của dòng'));
    await khongTran('hỏi lại'); await chup(2);
    await trang.click('#mttChonLai'); await trang.waitForSelector('.mtt-lop[data-ten="lech"]', { state: 'detached' });
    await trang.waitForTimeout(500);
    bang(await trang.$$eval(kep + '.mtt-pn.sm.on', d => d.length), 1, 'chọn lại: bảng chọn còn nguyên'); bang(spn(), ' | NH9901/102', 'chưa đổi gì');
    await trang.click(kep + '[data-act="kepXong"]'); await trang.waitForSelector('#mttVanChon'); await trang.click('#mttVanChon');
    await trang.waitForSelector('.mtt-lop[data-ten="kep"]', { state: 'detached' });
    await trang.waitForSelector(ct(1) + '.mtt-tr-d.pn');
    bang(spn(), 'NH9901/103 | NH9901/102');
    bang(await trang.$$eval('.mtt-lop[data-ten="ct"] [data-act="xuatNk"]', d => d.length), 0, 'đã có phiếu MIS thì không xuất Excel nhập kho nữa');
    await trang.$eval(ct(1), e => e.scrollIntoView({ block: 'start' })); await khongTran('chi tiết'); await chup(3);
    await trang.click(ct(1) + '[data-act="kiemDat"]'); await trang.waitForSelector(ct(1) + '[data-act="kiemDat"]', { state: 'detached' });
    await trang.click(ct(2) + '[data-act="kiemDat"]');
    await trang.waitForFunction(() => /Vận hành/.test((document.querySelector('.mtt-lop[data-ten="ct"] .mtt-buoc .nay') || {}).textContent || ''), null, { timeout: 8000 });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 80], ['điện thoại 360px', { width: 360, height: 780 }, 90]])
kb('Thanh toán · đọc bill nhỏ giữa trang A4 (' + ten + '): tự lấy bản nét từ PDF gốc, phóng to bằng nút / lăn chuột / chụm; gỡ được file mình vừa kẹp', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  await m.goi('tt_list', {}, ql);
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql);
  dung((await m.goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', noiDung: 'Mua lẻ', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678',
    dong: [{ noiDung: 'Mua nước', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }] }, ql)).ok);
  const d1 = m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', t.ma)[0].id;
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  try {
    // Trang A4, bill chỉ chiếm 1/3 bề ngang ở giữa phía trên (đúng kiểu bản scan kế toán báo đọc không được)
    const ctx = await trinh.newContext(), p = await ctx.newPage(), f = join(tmpdir(), 'bmb-bill-nho.pdf');
    await p.setContent('<div style="width:230px;margin:80px auto;border:1px solid #999;padding:6px;font:7px monospace">' + Array.from({ length: 30 }, (_, i) => `<div>${i + 1}. NUOC SUOI 500ML 8934822201371 x 5.000 = 60.000</div>`).join('') + '</div>');
    await p.pdf({ path: f, format: 'A4' }); await ctx.close();
    // Phiếu tải từ trước: trang đã tách được lưu ở cỡ nhỏ
    const anhNho = await trang.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 424; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 424); g.fillStyle = '#000'; g.fillRect(100, 30, 100, 120); return c.toDataURL('image/jpeg', 0.8); });
    const goc = await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'bill.pdf', soTrang: 1, data: 'data:application/pdf;base64,' + readFileSync(f).toString('base64') }, ql);
    dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'bill · trang 1', gocId: goc.id, trang: 1, soTrang: 1, data: anhNho, nho: anhNho, dongId: d1 }, ql)).ok);
    dung((await m.goi('tt_gui', { ma: t.ma }, ql)).ok);

    await dangNhapUI(trang, 'ktkho');
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('[data-mo="' + t.ma + '"]');
    const ct = '.mtt-lop[data-ten="ct"] .mtt-dong ';
    bang(await trang.$$eval(ct + '[data-act="goCT"]', x => x.length), 0, 'chỗ người lập kẹp: không có nút gỡ cho kế toán');
    await trang.click(ct + '.mtt-tr');
    const w = () => trang.$eval('#anhXemImg', i => i.naturalWidth), tl = () => trang.$eval('#anhXemImg', i => new DOMMatrix(getComputedStyle(i).transform).a);
    const anhXong = () => trang.waitForFunction(() => { const i = document.getElementById('anhXemImg'); return i.complete && i.naturalWidth > 600 && !document.querySelector('#anhXemNet.co'); }, null, { timeout: 30000 });
    await anhXong();
    const net = await trang.$eval('#anhXemImg', i => [i.naturalWidth, i.naturalHeight]);
    dung(net[0] > 700 && net[0] < 1600, 'đã cắt viền trắng và vẽ nét: ' + net);
    const chup = async n => { await trang.waitForTimeout(350); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-phong.png') }); };
    await chup(0);
    await trang.click('#anhXemZoom button[aria-label="Phóng to"]'); await trang.click('#anhXemZoom button[aria-label="Phóng to"]');
    dung(Math.abs(await tl() - 1.96) < 0.02, 'nút +: ' + await tl()); await chup(1);
    await trang.click('#anhXemZoom button[aria-label="Thu nhỏ"]'); dung(Math.abs(await tl() - 1.4) < 0.02, 'nút −');
    await trang.click('#anhXemZoom .vua'); bang(await tl(), 1);
    await trang.mouse.move(man.width / 2, man.height / 2); await trang.mouse.wheel(0, -600);
    dung(await tl() > 2.5, 'lăn chuột phóng to: ' + await tl());
    const vt = () => trang.$eval('#anhXemImg', i => new DOMMatrix(getComputedStyle(i).transform).f);
    const truoc = await vt(); await trang.mouse.down(); await trang.mouse.move(man.width / 2, man.height / 2 + 80, { steps: 4 }); await trang.mouse.up();
    dung(await vt() !== truoc, 'kéo xem chỗ khác'); dung(await trang.isVisible('#anhXemModal.show'), 'kéo xong không tự đóng');
    await trang.mouse.wheel(0, 5000); bang(await tl(), 1, 'thu hết cỡ thì về vừa màn hình');
    // Chụm hai ngón
    await trang.$eval('#anhXemImg', i => {
      const r = i.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const e = (t2, id, cx) => i.dispatchEvent(new PointerEvent(t2, { pointerId: id, clientX: cx, clientY: y, bubbles: true }));
      e('pointerdown', 11, x - 30); e('pointerdown', 12, x + 30); e('pointermove', 11, x - 90); e('pointermove', 12, x + 90); e('pointerup', 11, x - 90); e('pointerup', 12, x + 90);
    });
    dung(await tl() > 2.3, 'chụm ngón phóng to: ' + await tl());
    bang(await tranNgang(trang), 0);
    await trang.click('#anhXemDong'); await trang.waitForSelector('#anhXemModal.show', { state: 'detached' }).catch(() => {});
    dung(!await trang.isVisible('#anhXemModal.show'));
    // Kế toán kẹp thêm một ảnh từ máy → có nút ✕ → gỡ
    await trang.click(ct + '[data-act="kepCT"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"]');
    const anh = join(tmpdir(), 'bmb-kem.png');
    writeFileSync(anh, Buffer.from((await trang.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 3000; const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 900, 3000); return c.toDataURL('image/png'); })).split(',')[1], 'base64'));
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="kepThemTep"]')]);
    await fc.setFiles(anh);
    await trang.waitForFunction(() => /Kẹp 2 trang/.test((document.querySelector('[data-act="kepXong"]') || {}).textContent || ''), null, { timeout: 15000 });
    await trang.click('[data-act="kepXong"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"]', { state: 'detached' });
    await trang.waitForSelector(ct + '[data-act="goCT"]');
    bang(await trang.$$eval(ct + '[data-act="goCT"]', x => x.length), 1);
    await trang.$eval(ct, e => e.scrollIntoView({ block: 'center' })); await chup(2);
    await trang.click(ct + '[data-act="goCT"]'); await trang.click('#mttDongY');
    await trang.waitForSelector(ct + '[data-act="goCT"]', { state: 'detached' });
    bang(m.sql("SELECT COUNT(*) n FROM tt_chung_tu WHERE ma_yc=? AND ten_file='bmb-kem.jpg' AND an_luc IS NOT NULL", t.ma)[0].n, 1, 'file mình tải lên được bỏ khỏi đề nghị');
    bang(m.sql('SELECT COUNT(*) n FROM tt_ct_dong WHERE dong_id=?', d1)[0].n, 1, 'chứng từ của người lập vẫn còn');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 84], ['điện thoại 360px', { width: 360, height: 780 }, 94]])
kb('Thanh toán · kẹp nhầm phiếu nhập (' + ten + '): kế toán kho bấm ✕ gỡ rồi kẹp lại; qua bước rồi thì kế toán trưởng trả lại đúng kế toán kho', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql), ma = t.ma;
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'Mua lẻ', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Mua bia', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }] }, ql)).ok);
  const d1 = m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', ma)[0].id;
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'hd.jpg', data: 'data:image/jpeg;base64,' + Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]).toString('base64') }, ql)).ok);
  dung((await m.goi('tt_gui', { ma }, ql)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man), ct = '.mtt-lop[data-ten="ct"] ';
  const chup = async n => { await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-tra-lai.png') }); };
  const mo = async u => { await dangNhapUI(trang, u); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('[data-mo="' + ma + '"]'); await trang.waitForSelector(ct + '.mtt-dong'); };
  const ra = async () => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); await trang.reload(); };
  const kepPn = async ten2 => {
    const f = join(tmpdir(), ten2); writeFileSync(f, '%PDF-1.4\n% ' + ten2 + '\n');
    await trang.click(ct + '[data-act="kepPN"]'); await trang.waitForSelector('[data-act="kepThemTep"]');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="kepThemTep"]')]); await fc.setFiles(f);
    await trang.waitForFunction(() => /Kẹp 1 trang/.test((document.querySelector('[data-act="kepXong"]') || {}).textContent || ''), null, { timeout: 15000 });
    await trang.click('[data-act="kepXong"]'); await trang.waitForSelector(ct + '[data-act="goCT"]');
  };
  try {
    await mo('ktkho'); await kepPn('nham.pdf');
    await trang.click(ct + '[data-act="goCT"]'); await trang.click('#mttDongY'); await trang.waitForSelector(ct + '[data-act="goCT"]', { state: 'detached' });
    bang(m.sql("SELECT COUNT(*) n FROM tt_chung_tu WHERE ma_yc=? AND loai='phieu_nhap' AND an_luc IS NULL", ma)[0].n, 0, 'phiếu nhầm đã bỏ');
    await kepPn('dung.pdf');
    await trang.fill(ct + '[data-spn]', 'NH1'); await trang.click(ct + '[data-act="kiemDat"]');
    await trang.waitForSelector(ct + '[data-act="kiemDat"]', { state: 'detached' });
    bang(await trang.$$eval(ct + '[data-act="goCT"]', x => x.length), 0, 'sang người sau thì hết nút ✕');
    dung((await m.goi('tt_duyet', { ma }, await m.dangNhap('vh1'))).ok);
    dung((await m.goi('tt_kiem', { ma, dong: [{ id: d1, dat: true }] }, await m.dangNhap('ktthuchi'))).quaBuoc);
    await ra(); await mo('ktt');
    await trang.click(ct + '[data-act="traVe"]'); await trang.waitForSelector('.mtt-ve');
    bang(await trang.$$eval('.mtt-ve input', x => x.map(i => i.value).join()), ',KIEM_KHO,KIEM');
    await trang.click('.mtt-ve label:has([value="KIEM_KHO"])'); await trang.fill('#mttHoi', 'Kẹp nhầm phiếu'); bang(await tranNgang(trang), 0); await chup(0);
    await trang.click('#mttHoiOk'); await trang.waitForFunction(() => /trả lại để sửa/.test(document.querySelector('.mtt-lop[data-ten="ct"]').textContent));
    await ra(); await mo('ktkho');
    await trang.waitForSelector(ct + '[data-act="goCT"]'); dung(/trả lại để sửa:.*Kẹp nhầm phiếu/.test(await trang.textContent(ct))); await chup(1);
    await trang.click(ct + '[data-act="kiemDat"]'); await trang.waitForSelector(ct + '[data-act="kiemDat"]', { state: 'detached' });
    bang(m.sql('SELECT lo_trinh l, buoc b FROM tt_yeu_cau WHERE ma=?', ma).map(p => JSON.parse(p.l)[p.b])[0], 'KIEM', 'không duyệt lại nhu cầu, qua kế toán thu chi đối chiếu phiếu mới');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 104], ['điện thoại 360px', { width: 360, height: 780 }, 110]])
kb('Thanh toán · duyệt song song (' + ten + '): thẻ hiện ai chờ ai, trưởng Vận hành duyệt trong lúc kế toán kho chưa xong, kế toán thu chi đối chiếu phiếu nhập', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  const ma = (await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql)).ma;
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'Mua bia và nước', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Mua bia', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }, { noiDung: 'Nước cho thợ', luong: 'dichvu', soTien: 20000, loaiChungTu: 'khong' }] }, ql)).ok);
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'hd.jpg', data: 'data:image/jpeg;base64,' + Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]).toString('base64') }, ql)).ok);
  dung((await m.goi('tt_gui', { ma }, ql)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man), ct = '.mtt-lop[data-ten="ct"] ', chu = q => trang.textContent(q);
  const chup = async n => { bang(await tranNgang(trang), 0, 'tràn ngang'); await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-song-song.png') }); };
  const mo = async u => { await dangNhapUI(trang, u); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]'); };
  const ra = async () => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); await trang.reload(); };
  try {
    // Kế toán thu chi: chưa tới lượt, thấy đang chờ cả hai người
    await mo('ktthuchi'); await trang.waitForSelector('.mtt-kbt .mtt-sap');
    dung(/Đang chờ kế toán kho và trưởng Vận hành, xong sẽ tới bạn kiểm chứng từ/.test(await chu('.mtt-kbt .mtt-sap')), await chu('.mtt-kbt .mtt-sap'));
    await ra(); await mo('vh1'); await trang.waitForSelector('.mtt-kbt .mtt-ss');
    dung(/Kế toán kho: chờ.*Vận hành: chờ/.test(await chu('.mtt-kbt .mtt-ss'))); await chup(0);
    await trang.click('.mtt-kbt[data-mo="' + ma + '"]'); await trang.waitForSelector(ct + '[data-act="duyet"]');
    dung(/Duyệt nhu cầu/.test(await chu(ct + '[data-act="duyet"]')));
    bang(await trang.$$eval(ct + '.mtt-buoc em', x => x.length), 1); await chup(1);
    await trang.click(ct + '[data-act="duyet"]');
    await trang.waitForFunction(() => /Phiếu còn chờ kế toán kho/.test(document.querySelector('#toast').textContent));
    await trang.waitForSelector(ct + '[data-act="duyet"]', { state: 'detached' });
    dung(/Kế toán kho: chờ.*Vận hành: đã duyệt/.test(await chu(ct + '.mtt-ss')), await chu(ct + '.mtt-ss')); await chup(2);
    bang(m.sql('SELECT lo_trinh l, buoc b FROM tt_yeu_cau WHERE ma=?', ma).map(p => JSON.parse(p.l)[p.b])[0], 'KIEM_KHO');
    // Kế toán kho kiểm xong → sang thẳng kế toán thu chi, đối chiếu phiếu nhập
    const kho = await m.dangNhap('ktkho'), d1 = m.sql("SELECT id FROM tt_dong WHERE ma_yc=? AND luong='kho'", ma)[0].id;
    dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n%x').toString('base64'), dongId: d1 }, kho)).ok);
    dung((await m.goi('tt_kiem', { ma, dong: [{ id: d1, dat: true, soPhieuNhap: 'NH1' }] }, kho)).quaBuoc);
    await ra(); await mo('ktthuchi'); await trang.click('[data-mo="' + ma + '"]'); await trang.waitForSelector(ct + '[data-kho]');
    dung(/Chờ đối chiếu phiếu nhập/.test(await chu(ct))); await trang.locator(ct + '[data-kho]').scrollIntoViewIfNeeded(); await chup(3);
    await trang.click(ct + '[data-act="kiemDat"][data-id="' + d1 + '"]');
    await trang.waitForSelector(ct + '[data-kho]', { state: 'detached' });
    await trang.click(ct + '[data-act="kiemDat"]');
    await trang.waitForSelector(ct + '[data-act="kiemDat"]', { state: 'detached' });
    bang(m.sql('SELECT lo_trinh l, buoc b FROM tt_yeu_cau WHERE ma=?', ma).map(p => JSON.parse(p.l)[p.b])[0], 'KTT');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 114], ['điện thoại 360px', { width: 360, height: 780 }, 118]])
kb('Thanh toán · kiểu mua khi lập phiếu (' + ten + '): chi nhánh chọn 1 trong 3, Mua hàng chỉ có 2 và không thấy phiếu mua lẻ', async () => {
  const m = await ttDuLieu();
  dung((await m.goi('tt_ncc_luu', { ten: 'Bia Minh Anh', nganHang: 'VCB', soTk: '0123456789', chuTk: 'MINH ANH' }, await m.dangNhap('ktt'))).ok);
  const le = await m.ttNhanh();   // phiếu hoàn tiền kiểu cũ = mua lẻ
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man), sua = '.mtt-lop[data-ten="sua"] ';
  const chup = async n => { bang(await tranNgang(trang), 0, 'tràn ngang'); await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-kieu-mua.png') }); };
  const kieu = () => trang.$$eval(sua + '[data-kieumua]', x => x.map(b => b.dataset.kieumua + (b.classList.contains('on') ? '*' : '')).join());
  try {
    await dangNhapUI(trang, 'ql01'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '[data-kieumua]');
    bang(await kieu(), 'le*,tra,no,ung'); dung(!(await trang.$(sua + '.mtt-ai-lap'))); await chup(0);
    await trang.click(sua + '[data-kieumua="tra"]'); bang(await kieu(), 'le,tra*,no,ung');
    dung(await trang.isVisible(sua + '[data-f="nhanStk"]'), 'vẫn cần tài khoản nhận tiền hoàn'); dung(/Nhà cung cấp \*/.test(await trang.textContent(sua + '.mtt-sd'))); await chup(1);
    await trang.fill(sua + '[data-f="nhanTen"]', 'QL'); await trang.fill(sua + '[data-f="nhanStk"]', '00012345678');
    await trang.fill(sua + '[data-k="noiDung"]', 'Bia tuần này'); await trang.fill(sua + '[data-k="soTien"]', '60000'); await trang.click(sua + '[data-luong="kho"]');
    await trang.click(sua + '[data-act="luuNhap"]');
    await trang.waitForFunction(() => /phải chọn nhà cung cấp/.test(document.querySelector('#toast').textContent));
    await trang.fill(sua + '[data-k="nccTim"]', 'Bia Minh Anh'); await trang.dispatchEvent(sua + '[data-k="nccTim"]', 'change');
    await trang.click(sua + '[data-act="luuNhap"]'); await trang.waitForSelector(sua, { state: 'detached' });
    const p = m.sql('SELECT ma, loai, mua_ncc FROM tt_yeu_cau ORDER BY ma DESC LIMIT 1')[0]; bang(p.loai + p.mua_ncc, 'hoan_tien1');
    dung(/Mua từ nhà cung cấp, hoàn tiền/.test(await trang.textContent('.mtt-lop[data-ten="ct"]')));
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="sua"]'); await trang.waitForSelector(sua + '[data-kieumua]'); bang(await kieu(), 'le,tra*,no,ung', 'mở lại giữ đúng kiểu');
    m.sql("UPDATE tt_yeu_cau SET trang_thai='cho_duyet', lo_trinh='[\"KIEM_KHO\",\"NC_VH\",\"KIEM\",\"KTT\",\"CHI\"]' WHERE ma=?", p.ma);
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); await trang.reload();
    await dangNhapUI(trang, 'muahang'); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]');
    await trang.waitForSelector('.mtt-kbt[data-mo="' + p.ma + '"]'); dung(!(await trang.$('[data-mo="' + le + '"]')), 'không thấy phiếu mua lẻ'); await chup(2);
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '[data-kieumua]'); bang(await kieu(), 'tra,no*,ung'); await chup(3);
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

/** PDF 4 trang như quản lý scan cả xấp phiếu (BMB_PDF_THAT=<file> để thử với bản scan thật). */
for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 66], ['điện thoại 360px', { width: 360, height: 780 }, 76]])
kb('Thanh toán · tải phiếu MIS từ máy ngay trong bảng chọn (' + ten + '): đọc số phiếu rồi kẹp luôn; sai mã kho thì chặn và báo rõ; thẻ ghi tên chi nhánh', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  await m.goi('tt_list', {}, ql);
  m.sql("UPDATE chi_nhanh SET ten_ngan='Hùng Vương' WHERE id='CN02' RETURNING id");
  for (const [cn, ma] of [['CN01', 'KHO-TH001'], ['CN02', 'KHO-HV001'], ['VP', 'KHO-VP001']]) m.sql("INSERT INTO tt_anh_xa (loai, ma_noi_bo, ma_ke_toan, cap_nhat_luc, cap_nhat_boi) VALUES ('kho',?,?,0,'x') RETURNING loai", cn, ma);
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql), ma = t.ma;
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'Mua hàng', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Nước suối', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }] }, ql)).ok);
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'hd.jpg', data: 'data:image/jpeg;base64,' + Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3]).toString('base64') }, ql)).ok);
  dung((await m.goi('tt_gui', { ma }, ql)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  const chup = async n => { await trang.waitForTimeout(500); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-pn-tu-may.png') }); };
  const ct = '.mtt-lop[data-ten="ct"] ', kep = '.mtt-lop[data-ten="kep"] ';
  const tai = async f => { const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="kepThemTep"]')]); await fc.setFiles(f); };
  const spn = () => m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE ma_yc=?', ma)[0].s;
  try {
    const sai = await taoPhieuMisThu(trinh, 'NH9902/200', 'KHO-HV001', 60000), dungCN = await taoPhieuMisThu(trinh, 'NH9902/100', 'KHO-TH001', 60000), vp = await taoPhieuMisThu(trinh, 'NH9902/300', 'KHO-VP001', 5000);
    const la = await taoPhieuMisThu(trinh, 'NH9902/400', 'KHO-ZZ999', 60000), khung = '.mtt-lop[data-ten="saikho"]';
    const dongSaiKho = async () => { const t = await trang.textContent(khung); await trang.click(khung + ' [data-act="dong"] >> nth=0'); await trang.waitForSelector(khung, { state: 'detached' }); return t; };
    await dangNhapUI(trang, 'ktkho'); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('[data-mo="' + ma + '"]');
    // "Đính phiếu nhập kho" ngoài màn chi tiết cũng chặn theo mã kho trên phiếu
    const [fc0] = await Promise.all([trang.waitForEvent('filechooser'), trang.click(ct + '[data-act="themFile"][data-loai="phieu_nhap"]')]);
    await fc0.setFiles(sai); await trang.waitForSelector(khung, { timeout: 30000 });
    dung(/Sai mã kho: phiếu NH9902\/200 là kho KHO-HV001 \(Hùng Vương\).*KHO-TH001/.test(await dongSaiKho()), 'đính thẳng file sai kho bị chặn');
    bang(m.sql("SELECT COUNT(*) n FROM tt_chung_tu WHERE ma_yc=? AND loai='phieu_nhap'", ma)[0].n, 0);
    await trang.click(ct + '[data-act="kepPN"]'); await trang.waitForSelector(kep + '[data-act="kepThemTep"]');
    await tai(la); await trang.waitForSelector(khung, { timeout: 30000 });   // mã kho chưa khai → không nhận
    dung(/ghi kho KHO-ZZ999, mã này chưa có trong app/.test(await dongSaiKho()));
    bang(m.sql('SELECT COUNT(*) n FROM tt_pn_cho')[0].n, 0);
    await tai(sai); await trang.waitForSelector(khung, { timeout: 30000 });   // kho chi nhánh khác → không kẹp được
    dung(/còn dòng này nhập về .*Không kẹp được/.test(await dongSaiKho()));
    await trang.waitForSelector(kep + '.mtt-pn.sm.sai');
    bang(spn(), '', 'chưa ghi số phiếu'); bang(await trang.$$eval(kep + '.mtt-pn.sm.on', d => d.length), 0);
    dung((await trang.textContent(kep + '.mtt-pn.sm')).includes('Sai mã kho: KHO-HV001 (Hùng Vương)'), 'thẻ ghi mã kho và tên chi nhánh');
    await chup(0); bang(await tranNgang(trang), 0, 'bảng chọn không tràn');
    await tai(dungCN);
    await trang.waitForSelector('.mtt-lop[data-ten="kep"]', { state: 'detached', timeout: 30000 });
    await trang.waitForSelector(ct + '.mtt-tr-d.pn');
    bang(spn(), 'NH9902/100'); bang(await trang.inputValue(ct + '[data-spn]'), 'NH9902/100', 'số phiếu tự điền');
    await chup(1);
    // kho văn phòng: thẻ vẫn có tên, không bỏ trống
    const kk = await m.dangNhap('ktkho');
    dung((await m.goi('tt_pn_tai', { ten: 'vp.pdf', data: 'data:application/pdf;base64,' + readFileSync(vp).toString('base64'), soPhieu: 'NH9902/300', kho: 'KHO-VP001', tong: 5000 }, kk)).ok);
    bang((await m.goi('tt_pn_list', {}, kk)).data.find(x => x.soPhieu === 'NH9902/300').chiNhanhTen, 'Văn phòng');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · phiếu còn nợ (điện thoại 390px): Mua hàng điền tài khoản cho nhà cung cấp chưa có số ngay trên phiếu', async () => {
  const m = await ttDuLieu();
  const ncc = (await m.goi('tt_ncc_luu', { ten: 'Công ty Bánh Thử' }, await m.dangNhap('ktt'))).ma;
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const sua = '.mtt-lop[data-ten="sua"] ', o = sua + '[data-ntk="' + ncc + '"] ';
  try {
    await dangNhapUI(trang, 'muahang'); await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '[data-kieumua="no"]');
    await trang.click(sua + '[data-kieumua="no"]');
    dung((await trang.textContent('#mttTkNcc')).includes('Chọn nhà cung cấp ở dòng bên dưới'));
    await trang.fill('.mtt-sd[data-i="0"] [data-k="noiDung"]', 'Bánh 10 thùng');
    await trang.click('.mtt-sd[data-i="0"] [data-luong="kho"]');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="soTien"]', '500000');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Công ty Bánh Thử');
    await trang.dispatchEvent('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'change');
    await trang.waitForSelector(o + '[data-o="soTk"]');
    await trang.fill(o + '[data-nh]', 'Vietcombank'); await trang.dispatchEvent(o + '[data-nh]', 'change');
    await trang.fill(o + '[data-o="soTk"]', '000123456789'); await trang.fill(o + '[data-o="chuTk"]', 'CONG TY BANH THU');
    await trang.click(sua + '[data-act="themDong"]');   // vẽ lại cả màn: số đang gõ còn nguyên
    bang(await trang.inputValue(o + '[data-o="soTk"]'), '000123456789'); bang(await trang.inputValue(o + '[data-nh]'), 'Vietcombank');
    await trang.click(sua + '[data-act="xoaDong"] >> nth=1');
    await trang.$eval('#mttTkNcc', e => e.scrollIntoView({ block: 'center' })); await trang.waitForTimeout(500);
    bang(await tranNgang(trang), 0, 'form không tràn ngang'); await trang.screenshot({ path: join(ANH_CHUP, '78-tt-tk-ncc.png') });
    await trang.click(sua + '[data-act="luuNhap"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
    const n = m.sql('SELECT ngan_hang h, so_tk s, chu_tk c FROM tt_ncc WHERE ma=?', ncc)[0];
    bang([n.h, n.s, n.c].join(' | '), 'Vietcombank | 000123456789 | CONG TY BANH THU');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="sua"]'); await trang.waitForSelector('#mttTkNcc');
    const chu = await trang.textContent('#mttTkNcc');
    dung(/Vietcombank · ••••6789/.test(chu) && !chu.includes('000123456789'), 'đã có số thì hiện che: ' + chu);
    dung(!(await trang.$(o + '[data-o="soTk"]')), 'không cho gõ đè');
    // Mua hàng sửa số đã có (28/12): bấm Sửa → nhập số mới → người duyệt thấy dòng báo đổi số
    await trang.click(sua + '[data-act="suaNtk"]'); await trang.waitForSelector(o + '[data-o="soTk"]');
    await trang.click(sua + '[data-act="boNtk"]');
    await trang.waitForSelector(sua + '[data-act="suaNtk"]');
    await trang.click(sua + '[data-act="suaNtk"]'); await trang.fill(o + '[data-o="soTk"]', '000555554321');
    await trang.$eval('#mttTkNcc', e => e.scrollIntoView({ block: 'center' })); await trang.waitForTimeout(500);
    bang(await tranNgang(trang), 0, 'ô sửa số không tràn ngang'); await trang.screenshot({ path: join(ANH_CHUP, '85-tt-sua-tk-ncc.png') });
    await trang.click(sua + '[data-act="luuNhap"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
    bang(m.sql('SELECT so_tk s FROM tt_ncc WHERE ma=?', ncc)[0].s, '000555554321');
    await trang.waitForFunction(() => /vừa đổi lúc/.test((document.querySelector('.mtt-lop[data-ten="ct"]') || {}).textContent || ''), null, { timeout: 8000 });
    await trang.screenshot({ path: join(ANH_CHUP, '86-tt-bao-doi-tk.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · xoá chứng từ kẹp nhầm (điện thoại 390px): người lập xoá file / trang đã tải lên khi sửa phiếu và ở phần chứng từ chung', async () => {
  const m = await ttDuLieu(), ql = await m.dangNhap('ql01');
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN01' }, ql), ma = t.ma;
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'Mua lẻ', nhanTen: 'QL', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Mua bia', luong: 'kho', soTien: 60000, loaiChungTu: 'khong' }] }, ql)).ok);
  const jpg = n => 'data:image/jpeg;base64,' + Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, n, 2, 3]).toString('base64'), pdfx = n => 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% ' + n + '\n').toString('base64');
  const them = async o => { const j = await m.goi('tt_ct_them', Object.assign({ ma, loai: 'chung_tu' }, o), ql); dung(j.ok, j.error); return j.id; };
  const goc1 = await them({ ten: 'mot-trang.pdf', data: pdfx(1), soTrang: 1 });
  const tr1 = await them({ ten: 'mot-trang · trang 1', data: jpg(1), gocId: goc1, trang: 1 });
  const goc2 = await them({ ten: 'hai-trang.pdf', data: pdfx(2), soTrang: 2 });
  const tr21 = await them({ ten: 'hai-trang · trang 1', data: jpg(2), gocId: goc2, trang: 1 });
  await them({ ten: 'hai-trang · trang 2', data: jpg(3), gocId: goc2, trang: 2 });
  const anh = await them({ ten: 'anh.jpg', data: jpg(4) });
  const con = () => m.sql('SELECT id FROM tt_chung_tu WHERE ma_yc=? AND an_luc IS NULL ORDER BY id', ma).map(x => x.id);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const ct = '.mtt-lop[data-ten="ct"] ', sua = '.mtt-lop[data-ten="sua"] ';
  const xoa = async (sel, con1) => { await trang.click(sel); await trang.click('#mttDongY'); await trang.waitForSelector(sel, { state: 'detached' }); await trang.waitForTimeout(300); };
  const nutTrang = id => '[data-act="xoaCt"][data-k="s' + id + '"]';
  try {
    await dangNhapUI(trang, 'ql01'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-tab="cua"]'); await trang.click('[data-mo="' + ma + '"]');
    await trang.click(ct + '[data-act="sua"]'); await trang.waitForSelector(sua + nutTrang(tr1));
    await trang.$eval(sua + nutTrang(tr1), e => e.scrollIntoView({ block: 'center' }));
    await trang.waitForTimeout(500); await trang.screenshot({ path: join(ANH_CHUP, '79-tt-xoa-ct.png') });
    bang(await tranNgang(trang), 0, 'màn sửa không tràn');
    await xoa(sua + nutTrang(tr1));
    dung(!con().includes(tr1) && !con().includes(goc1), 'trang duy nhất → bỏ cả file PDF');
    await xoa(sua + nutTrang(anh));
    dung(!con().includes(anh), 'ảnh đã xoá');
    await trang.click(sua + '[data-act="dong"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached' });
    const nut = ct + '[data-act="xoaTrang"][data-id="' + tr21 + '"]';
    await trang.waitForSelector(nut); await xoa(nut);
    dung(!con().includes(tr21) && con().includes(goc2), 'xoá 1 trong 2 trang, file gốc còn');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

async function taoPdfThu(trinh) {
  if (process.env.BMB_PDF_THAT) return process.env.BMB_PDF_THAT;
  const ctx = await trinh.newContext(), p = await ctx.newPage(), f = join(tmpdir(), 'bmb-scan-tong.pdf');
  await p.setContent([1, 2, 3, 4].map(i => `<div style="page-break-after:${i < 4 ? 'always' : 'auto'};font:40px sans-serif"><h1>PHIEU SO ${i}</h1><div style="width:300px;height:300px;background:hsl(${i * 80},80%,45%)"></div></div>`).join(''));
  await p.pdf({ path: f, format: 'A4', printBackground: true }); await ctx.close();
  return f;
}
for (const [ten, man, so] of [['máy tính', { width: 1360, height: 900 }, 60], ['điện thoại 360px', { width: 360, height: 780 }, 70]])
kb('Thanh toán · kẹp chứng từ theo dòng (' + ten + '): PDF tổng tự tách trang, chọn trang cho từng dòng, bắt chọn luồng; kế toán kho đổi luồng + chọn trang làm phiếu nhập', async () => {
  const m = await ttDuLieu(), admin = await m.dangNhap('admin');
  dung((await m.goi('tt_ncc_luu', { ten: 'KHAC-BIA-9', diaChi: 'TÂY HÒA', maKeToan: 'NCC10-0009' }, await m.dangNhap('ktt'))).ok);
  dung((await m.goi('tt_ncc_luu', { ten: 'A KHÁC', diaChi: 'HÙNG VƯƠNG', maKeToan: 'NCC10-0004' }, await m.dangNhap('ktt'))).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  const chup = async n => { await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-kep.png') }); };
  const khongTran = async t => { bang(await tranNgang(trang), 0, t); bang(await trang.$$eval('.mtt-tam', d => Math.max(...d.map(e => e.scrollWidth - e.clientWidth))), 0, t + ' (khung)'); };
  try {
    const pdf = await taoPdfThu(trinh);
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.fill('[data-f="nhanTen"]', 'NGUYEN VAN A'); await trang.fill('[data-nh="sua"]', 'ACB'); await trang.fill('[data-f="nhanStk"]', '00012345678');
    const dong = i => '.mtt-sd[data-i="' + i + '"] ';
    await trang.fill(dong(0) + '[data-k="noiDung"]', 'Mua bia 21/12'); await trang.fill(dong(0) + '[data-k="soTien"]', '1450000');
    await trang.click('[data-act="themDong"]');
    await trang.fill(dong(1) + '[data-k="noiDung"]', 'Bill nước cho thợ 19/12'); await trang.fill(dong(1) + '[data-k="soTien"]', '60000');
    // Gợi ý nhà cung cấp riêng của chi nhánh
    bang(await trang.$$eval(dong(0) + '[data-act="nccGoi"]', d => d.map(x => x.textContent).join('|')), 'KHAC-BIA-9 · NCC10-0009', 'chỉ gợi ý mã của chi nhánh mình');
    await trang.click(dong(0) + '[data-act="nccGoi"]');
    bang(await trang.inputValue(dong(0) + '[data-k="nccTim"]'), 'KHAC-BIA-9 · NCC10-0009');
    // PDF tổng → tự tách
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="suaThemFile"]')]);
    await fc.setFiles(pdf);
    await trang.waitForSelector('.mtt-lop[data-ten="sua"] .mtt-tr img', { timeout: 30000 });
    const soTrang = await trang.$$eval('.mtt-lop[data-ten="sua"] .mtt-tr', d => d.length);
    dung(soTrang >= 4, 'tách được các trang: ' + soTrang);
    await khongTran('màn lập phiếu có trang'); await chup(0);
    // Chọn 2 trang cho dòng 1, 1 trang cho dòng 2
    await trang.click(dong(0) + '[data-act="kepMo"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"] .mtt-o');
    const o = n => '.mtt-lop[data-ten="kep"] .mtt-o:nth-child(' + n + ') [data-act="kepTick"]';
    await trang.click(o(1)); await trang.click(o(2)); await trang.click(o(3)); await trang.click(o(3));
    dung(/Kẹp 2 trang/.test(await trang.textContent('[data-act="kepXong"]')));
    await khongTran('bảng chọn trang'); await chup(1);
    // Xem lớn rồi đóng: bảng chọn còn nguyên
    await trang.click('.mtt-lop[data-ten="kep"] .mtt-o:nth-child(2) .o-xem'); await trang.waitForSelector('#anhXemModal.show');
    dung(await trang.$eval('#anhXemImg', i => i.src.length > 5000), 'ảnh lớn');
    await trang.goBack(); await trang.waitForSelector('#anhXemModal.show', { state: 'hidden' });
    await trang.click('[data-act="kepXong"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"]', { state: 'detached' });
    await trang.click(dong(1) + '[data-act="kepMo"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"] .mtt-o'); await trang.click(o(3)); await trang.click('[data-act="kepXong"]');
    await trang.waitForSelector(dong(1) + '.mtt-kep .mtt-tr');
    bang(await trang.$$eval(dong(0) + '.mtt-kep .mtt-tr', d => d.length), 2);
    await trang.$eval(dong(0) + '.mtt-kep', e => e.scrollIntoView({ block: 'center' })); await khongTran('dòng đã kẹp'); await chup(2);
    // Chưa chọn luồng thì không gửi được
    await trang.click('[data-act="luuGui"]');
    await trang.waitForFunction(() => /Dòng 1: chọn Dịch vụ hay Hàng nhập kho/.test(document.querySelector('#toast').textContent));
    bang(m.sql('SELECT COUNT(*) n FROM tt_yeu_cau')[0].n, 0, 'chưa lưu gì');
    await trang.click(dong(0) + '[data-luong="dichvu"]'); await trang.click(dong(1) + '[data-luong="dichvu"]');   // cố ý chọn nhầm dòng bia như phiếu thật
    await trang.click('[data-act="luuGui"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] .mtt-kep .mtt-tr img', { timeout: 20000 });
    const ma = m.sql('SELECT ma FROM tt_yeu_cau')[0].ma;
    bang(m.buocTT(ma), 'NC_VH'); bang(m.sql('SELECT COUNT(*) n FROM tt_chung_tu WHERE goc_id IS NOT NULL')[0].n, soTrang, 'đủ trang trên máy chủ');
    bang(m.sql('SELECT d.stt || ":" || c.trang k FROM tt_ct_dong t JOIN tt_dong d ON d.id=t.dong_id JOIN tt_chung_tu c ON c.id=t.ct_id ORDER BY 1'.replaceAll('"', "'")).map(x => x.k).join(' '), '1:1 1:2 2:3');
    // Phiếu toàn dịch vụ thì kế toán kho không thấy → kế toán thu chi phát hiện dòng bia chọn nhầm, đổi luồng, phiếu mới tới kế toán kho
    const vao = async u => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); await dangNhapUI(trang, u); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]'); };
    dung(!(await m.goi('tt_list', { loc: 'tat_ca' }, await m.dangNhap('ktkho'))).data.length, 'kế toán kho chưa thấy phiếu');
    await vao('ktthuchi'); await trang.waitForSelector('[data-mo="' + ma + '"]'); await trang.click('[data-mo="' + ma + '"]');
    const ct = '.mtt-lop[data-ten="ct"] .mtt-dong:nth-of-type(1) ';
    await trang.waitForFunction(() => document.querySelectorAll('.mtt-lop[data-ten="ct"] .mtt-dong .mtt-tr img[src^="data:"]').length === 3, null, { timeout: 8000 });
    await trang.click(ct + '[data-act="doiLuong"]'); await trang.waitForSelector('#mttHoi'); await trang.fill('#mttHoi', 'Bia đã nhập kho'); await trang.click('#mttHoiOk');
    await trang.waitForSelector('#mttHoi', { state: 'detached' }); await trang.waitForFunction(() => /Hàng nhập kho/.test(document.querySelector('.mtt-lop[data-ten="ct"] .mtt-dong').textContent)); bang(m.buocTT(ma), 'KIEM_KHO');
    // Kế toán kho: chọn trang làm phiếu nhập, đạt
    await vao('ktkho'); await trang.waitForSelector('[data-mo="' + ma + '"]'); await trang.click('[data-mo="' + ma + '"]');
    await trang.waitForSelector(ct + '[data-act="kepPN"]');
    await trang.click(ct + '[data-act="kepPN"]'); await trang.waitForSelector('.mtt-lop[data-ten="kep"] .mtt-o'); await trang.click(o(2)); await trang.click('[data-act="kepXong"]');
    await trang.waitForSelector(ct + '.mtt-tr-d.pn');
    await trang.fill(ct + '[data-spn]', 'NH2612/417');
    await trang.$eval(ct, e => e.scrollIntoView({ block: 'center' })); await khongTran('chi tiết'); await chup(3);
    await trang.click(ct + '[data-act="kiemDat"]');
    await trang.waitForFunction(() => /Vận hành/.test((document.querySelector('.mtt-lop[data-ten="ct"] .mtt-buoc .nay') || {}).textContent || ''), null, { timeout: 8000 });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · mạng rớt giữa lúc tải chứng từ: phiếu ở lại bản nháp, bấm gửi lại thì tải nốt, không sinh dòng / trang trùng; sửa lại phiếu còn nguyên trang đã kẹp; PDF cũ tách sau được', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 1200, height: 900 });
  try {
    const pdf = await taoPdfThu(trinh);
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.fill('[data-f="nhanTen"]', 'NGUYEN VAN A'); await trang.fill('[data-nh="sua"]', 'ACB'); await trang.fill('[data-f="nhanStk"]', '00012345678');
    await trang.fill('[data-k="noiDung"]', 'Sửa loa'); await trang.fill('[data-k="soTien"]', '60000'); await trang.click('[data-luong="dichvu"]');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="kepAnh"]')]);
    await fc.setFiles(pdf);
    await trang.waitForSelector('.mtt-lop[data-ten="kep"] .mtt-o', { timeout: 30000 });   // lấy PDF từ dòng → mở luôn bảng chọn trang
    const n = await trang.$$eval('.mtt-lop[data-ten="kep"] .mtt-o', d => d.length);
    await trang.click('.mtt-lop[data-ten="kep"] .mtt-o:nth-child(2) [data-act="kepTick"]'); await trang.click('[data-act="kepXong"]');
    await trang.evaluate(() => { const g = window.fetch; let dem = 0; window.fetch = (u, o) => o && /"trang":[23]\b/.test(String(o.body || '')) && dem++ < 2 ? Promise.reject(new TypeError('rớt mạng')) : g(u, o); });
    await trang.click('[data-act="luuGui"]');
    await trang.waitForFunction(() => /file chưa tải lên được/.test(document.querySelector('#toast').textContent), null, { timeout: 15000 });
    const p = m.sql('SELECT ma, trang_thai FROM tt_yeu_cau'); bang(p.length, 1); bang(p[0].trang_thai, 'nhap', 'thiếu chứng từ thì không gửi');
    await trang.click('[data-act="luuGui"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] .mtt-kep .mtt-tr', { timeout: 15000 });
    bang(m.sql('SELECT COUNT(*) n FROM tt_dong')[0].n, 1); bang(m.sql('SELECT COUNT(*) n FROM tt_chung_tu')[0].n, n + 1, 'PDF gốc + mỗi trang một bản');
    bang(m.sql('SELECT c.trang FROM tt_ct_dong t JOIN tt_chung_tu c ON c.id=t.ct_id').map(x => x.trang).join(), '2');
    // Bị trả về → mở sửa: trang đã kẹp còn nguyên, gỡ được
    dung((await m.goi('tt_tra_ve', { ma: p[0].ma, lyDo: 'sai trang' }, await m.dangNhap('vh1'))).ok);
    await trang.click('.mtt-lop [data-act="dong"]'); await trang.click('#mttTabs [data-tab="cua"]'); await trang.click('[data-mo="' + p[0].ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="sua"]'); await trang.click('.mtt-lop[data-ten="ct"] [data-act="sua"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"] .mtt-kep .mtt-tr img[src^="data:"]');
    await trang.click('.mtt-lop[data-ten="sua"] .mtt-kep [data-act="boKep"]');
    await trang.click('.mtt-lop[data-ten="sua"] [data-act="kepMo"]'); await trang.click('.mtt-lop[data-ten="kep"] .mtt-o:nth-child(4) [data-act="kepTick"]'); await trang.click('[data-act="kepXong"]');
    await trang.click('[data-act="luuNhap"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached' });
    bang(m.sql('SELECT c.trang FROM tt_ct_dong t JOIN tt_chung_tu c ON c.id=t.ct_id').map(x => x.trang).join(), '4');
    // PDF tải lên từ trước khi có chức năng tách
    m.sql('DELETE FROM tt_ct_dong'); m.sql('DELETE FROM tt_chung_tu WHERE goc_id IS NOT NULL'); m.sql('UPDATE tt_chung_tu SET so_trang=NULL');
    await trang.click('.mtt-lop [data-act="dong"]'); await trang.waitForSelector('.mtt-lop', { state: 'detached' }); await trang.click('[data-mo="' + p[0].ma + '"]');
    await trang.waitForSelector('[data-act="tachCT"]'); await trang.click('[data-act="tachCT"]');
    await trang.waitForFunction(k => document.querySelectorAll('.mtt-lop[data-ten="ct"] .mtt-tr').length === k, n, { timeout: 20000 });
    dung(!(await trang.$('[data-act="tachCT"]')), 'tách xong thì hết nút');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · điện thoại 360px: màn lập phiếu, danh mục, cài đặt không tràn ngang; tạo tài khoản Nghiệp vụ không bắt chọn chi nhánh', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 360, height: 780 });
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.click('[data-act="themDong"]');
    bang(await tranNgang(trang), 0, 'màn lập phiếu');
    const rong = await trang.$eval('.mtt-tam', el => el.scrollWidth - el.clientWidth);
    bang(rong, 0, 'khung lập phiếu không cuộn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '36-tt-lap-phieu-360.png') });
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'ktt');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-tab="dm"]');
    await trang.waitForSelector('[data-act="luuAx"]');
    bang(await tranNgang(trang), 0, 'danh mục');
    await trang.fill('[data-ax="CN01"][data-loai="kho"]', ' KHO-TH001 ');
    await trang.fill('[data-ax="VP"][data-loai="chi_nhanh"]', 'HCM-VP011');
    await trang.screenshot({ path: join(ANH_CHUP, '52-tt-ma-mis-360.png'), fullPage: false });
    await trang.click('[data-act="luuAx"]');
    await trang.waitForFunction(() => /Đã lưu mã MIS/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.sql(`SELECT loai || ':' || ma_noi_bo || '=' || ma_ke_toan v FROM tt_anh_xa WHERE ma_ke_toan<>'' ORDER BY 1`).map(x => x.v).join(), 'chi_nhanh:VP=HCM-VP011,kho:CN01=KHO-TH001', 'mỗi cột lưu đúng loại');
    await trang.waitForFunction(() => { const e = document.querySelector('.mtt-ax'); if (e) e.scrollIntoView({ block: 'center' }); return !!e; });   // bảng được vẽ lại ngay sau khi lưu
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '52-tt-ma-mis-360.png') });
    await trang.click('.mtt-tabs [data-tab="cd"]');
    await trang.waitForSelector('[data-act="luuCd"]');
    bang(await tranNgang(trang), 0, 'cài đặt');
    bang(await trang.locator('[data-cd="tt_nguong_tgd"],[data-cd^="tt_nc_"]').count(), 0, 'ngưỡng tiền không có ô sửa');
    dung(/Trên 20 triệu: thêm Tổng Giám đốc/.test(await trang.textContent('.mtt-co-dinh')));
    bang(await trang.locator('[data-khoa]').count(), 2, 'hai công tắc khoá'); bang(await trang.locator('[data-cd="tt_nhu_cau_bat"],[data-cd="tt_tach_nhiem_vu"]').count(), 0);
    await trang.locator('.mtt-co-dinh').scrollIntoViewIfNeeded(); await trang.screenshot({ path: join(ANH_CHUP, '141-tt-khoa-cong-tac-360.png') });
    await trang.fill('[data-cd="tt_lam_tron"]', '400');
    await trang.click('[data-act="luuCd"]');
    await trang.waitForFunction(() => /Đã lưu cài đặt/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.sql(`SELECT gia_tri g FROM cai_dat WHERE khoa='tt_lam_tron'`)[0].g, '400');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '37-tt-cai-dat-360.png') });
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => { diToi('cd:taikhoan'); openThemTaiKhoan(); });
    // mở form là chọn sẵn tài khoản cá nhân, không mời tạo vai Giám sát
    bang(await trang.textContent('#tkVaiTroPick .btn-y'), 'Tài khoản cá nhân (văn phòng, quản lý)', 'vai chọn sẵn');
    dung(!(await trang.isVisible('#tkChiNhanhWrap')), 'nghiệp vụ: ẩn ô chi nhánh');
    const nutVai = () => trang.$$eval('#tkVaiTroPick button', ds => ds.map(x => x.textContent).join('|'));
    dung(!(await nutVai()).includes('Giám sát'), 'form thêm không có Giám sát');
    await trang.click('#tkVaiTroPick button:has-text("Tài khoản chi nhánh")');
    dung(await trang.isVisible('#tkChiNhanhWrap'), 'tài khoản chi nhánh: hiện ô chi nhánh');
    // tài khoản đang là Giám sát thì form sửa vẫn giữ nút, kể cả sau khi bấm thử vai khác
    m.sql(`INSERT INTO tai_khoan (username, mat_khau_hash, ho_ten, vai_tro, sieu_admin, tao_luc) VALUES ('gscu','x','TK gscu','giamsat',0,0)`);
    await trang.evaluate(async () => { await loadTaiKhoanList(); openSuaTaiKhoan('gscu'); });
    bang(await trang.textContent('#tkVaiTroPick .btn-y'), 'Giám sát chất lượng', 'giữ đúng vai cũ');
    await trang.click('#tkVaiTroPick button:has-text("Tài khoản cá nhân")');
    dung((await nutVai()).includes('Giám sát'), 'vẫn quay lại được vai cũ');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · NCC mới trong phiếu: có ô mã NCC bên MIS điền tay; lưu đúng, cắt khoảng trắng; trùng mã thì báo, không tạo', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.click('[data-act="themDong"]');
    await trang.click('[data-act="nccNhanh"]');
    await trang.waitForSelector('#mttNMa');
    await trang.fill('#mttNTen', 'Cửa hàng Mã MIS');
    await trang.fill('#mttNMa', ' KH-0099 ');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '50-tt-ncc-moi-ma-mis.png') });
    await trang.click('#mttNOk');
    await trang.waitForFunction(() => /Đã thêm nhà cung cấp/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.sql(`SELECT ma_ke_toan m FROM tt_ncc WHERE ten='Cửa hàng Mã MIS'`)[0].m, 'KH-0099');
    await trang.click('[data-act="nccNhanh"]');
    await trang.waitForSelector('#mttNMa');
    await trang.fill('#mttNTen', 'Cửa hàng Khác'); await trang.fill('#mttNMa', 'kh-0099');
    await trang.click('#mttNOk');
    await trang.waitForFunction(() => /Mã MIS này đã gán cho nhà cung cấp/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.sql(`SELECT COUNT(*) n FROM tt_ncc WHERE ten='Cửa hàng Khác'`)[0].n, 0, 'trùng mã thì không tạo');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

console.log('Ảnh chụp: ' + ANH_CHUP);

kb('Thanh toán · Kế toán trưởng nhập danh mục từ file Excel MIS (xem trước + ghép chi nhánh); người lập tìm nhà cung cấp bằng cách gõ và chọn', async () => {
  if (!process.env.XLSX_BUNDLE) return console.log('     (bỏ qua: chưa đặt XLSX_BUNDLE)');
  const m = await ttDuLieu();
  const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
  const wb = XL.utils.book_new();
  const them = (ten, hang, dong) => XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([[], ['HỘ KINH DOANH BOOM MUSIC BOX'], [], [ten], [], hang, ...dong]), ten.toLowerCase().slice(0, 20));
  const hdNcc = ['Mã khách/ncc', 'Tên khách hàng/ncc', 'Địa chỉ', 'Mã số thuế', 'Khách hàng', 'Nhà cung cấp', 'Nhân viên', 'Sử dụng'];
  const dongNcc = [['NCC01-0020', 'Công ty TNHH Thương Mại Ngọc Lễ', '01 Ngô Pasteur', '', 0, 1, 0, 1], ['DALANH-010', 'Đá lạnh CN Thạch Lam', '', '', 0, 1, 0, 1],
    ['NV001-0001', 'Nhân viên mẫu', '', '', 0, 1, 1, 1], ['KH-0001', 'Khách mẫu', '', '', 1, 0, 0, 1], ['NCC-ND', 'Đã ngừng dùng', '', '', 0, 1, 0, 0]];
  const dienKho = Array.from({ length: 70 }, (_, i) => ['BIA-' + String(i + 1).padStart(3, '0'), 'Bia lẻ nhà phân phối số ' + (i + 1), '', '', 0, 1, 0, 1]);
  them('nha cung cap', hdNcc, [...dongNcc, ...dienKho]);
  them('ma phi', ['Mã phí', 'Tên phí', 'Nhóm 1', 'Nhóm 2', 'Nhóm 3', 'Sử dụng'], [['0716', 'Chi phí sửa chữa máy móc, thiết bị', '', '', '', 1], ['0705', 'Chi phí tiền điện', '', '', '', 1]]);
  them('bo phan', ['Mã bộ phận', 'Tên bộ phận', 'Sử dụng'], [['HCM-TH008', 'Boom Music Box - Tây Hoà', 1], ['HCM-VP011', 'Boom Music Box - Văn Phòng', 1]]);
  const f = join(ANH_CHUP, 'mis-thu.xlsx'); XL.writeFile(wb, f);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'ktt');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-tab="dm"]');
    await trang.waitForSelector('[data-act="nhapMis"]');
    await trang.setInputFiles('#mttMisFile', f);
    await trang.waitForSelector('.mtt-lop[data-ten="mis"] #mttMisOk', { timeout: 10000 });
    const tx = (await trang.textContent('.mtt-lop[data-ten="mis"]')).replace(/\s+/g, ' ');
    dung(tx.includes('Nhà cung cấp: 72 mới'), 'xem trước: 2 NCC + 70 dòng bia, bỏ nhân viên/khách/ngừng dùng — ' + tx.slice(0, 220));
    dung(tx.includes('Hạng mục (mã phí): 2 mới'), 'hạng mục'); dung(tx.includes('HCM-TH008') && tx.includes('Tây Hòa'), 'ghép Tây Hòa ↔ HCM-TH008');
    dung(tx.includes('Chưa ghép được') && tx.includes('Nguyễn Văn Tăng'), 'chi nhánh chưa ghép được thì báo');
    bang(m.sql('SELECT COUNT(*) n FROM tt_ncc')[0].n, 0, 'xem trước không ghi');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '39-tt-nhap-mis.png') });
    await trang.click('#mttMisOk');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop[data-ten="mis"]'), null, { timeout: 10000 });
    bang(m.sql('SELECT COUNT(*) n FROM tt_ncc')[0].n, 72); bang(m.sql('SELECT COUNT(*) n FROM tt_hang_muc')[0].n, 2);
    bang(m.sql(`SELECT ma_noi_bo || '=' || ma_ke_toan v FROM tt_anh_xa WHERE loai='chi_nhanh' ORDER BY ma_noi_bo`).map(x => x.v).join(), 'CN01=HCM-TH008,VP=HCM-VP011', 'Văn phòng (phiếu mua tập trung) ghép mã bộ phận Văn Phòng');
    // danh mục dài: cuộn trong khung, ô tìm lọc ngay (không dấu cũng ra)
    await trang.waitForFunction(() => document.querySelectorAll('#mttNoi .mtt-khung tbody tr[data-tim]').length >= 74, null, { timeout: 8000 });
    const khung = await trang.$eval('#mttDmQ + .mtt-khung', e => ({ cao: e.clientHeight, noiDung: e.scrollHeight }));
    dung(khung.cao <= 442 && khung.noiDung > khung.cao * 2, 'nhà cung cấp cuộn trong khung: ' + JSON.stringify(khung));
    const hien = sel => trang.$$eval(sel, ds => ds.filter(x => !x.hidden).map(x => x.textContent));
    bang((await hien('#mttDmQ + .mtt-khung tbody tr')).length, 72);
    await trang.click('#mttDmQ'); await trang.keyboard.type('thach lam');
    const loc = await hien('#mttDmQ + .mtt-khung tbody tr');
    bang(loc.length, 1, 'gõ không dấu vẫn ra'); dung(loc[0].includes('Đá lạnh CN Thạch Lam'));
    await trang.fill('#mttHmQ', 'tien dien');
    bang((await hien('#mttHmQ + .mtt-khung tbody tr')).length, 1, 'hạng mục cũng lọc được');
    await trang.fill('#mttAxQ', 'vp011');
    const sang = await trang.$$eval('.mtt-ax tr.mtt-sang td:first-child', ds => ds.map(x => x.textContent));
    bang(sang.join(), 'Văn phòng (mua tập trung)', 'gõ mã → chi nhánh đó sáng lên');
    await trang.fill('#mttAxQ', 'tay hoa');
    bang(await trang.$$eval('.mtt-ax tr.mtt-sang td:first-child', ds => ds.map(x => x.textContent).join()), 'Tây Hòa', 'gõ tên không dấu');
    dung((await trang.textContent('#mttAxKq')).includes('Tây Hòa'));
    bang((await hien('.mtt-ax tbody tr')).length, 3, 'bảng mã không ẩn dòng nào');
    await trang.waitForFunction(() => { const e = document.querySelector('.mtt-ax'); if (e) e.scrollIntoView({ block: 'center' }); return !!e; });   // bảng được vẽ lại ngay sau khi lưu
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '53-tt-danh-muc-tim.png'), fullPage: true });
    // khung nhập mở rộng trên máy tính
    await trang.click('[data-act="nccMoi"]');
    await trang.waitForSelector('.mtt-lop .mtt-tam'); await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '54-tt-modal-rong.png') });
    const rongTam = await trang.$eval('.mtt-lop .mtt-tam', e => [e.getBoundingClientRect().width, window.innerWidth]);
    dung(rongTam[0] >= Math.min(1100, rongTam[1] * 0.94) - 2, 'khung nhập rộng: ' + rongTam.join('/'));
    await trang.click('.mtt-lop [data-act="dong"]');
    // người lập: trả NCC, gõ tên rồi chọn
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    await trang.click('[data-kieumua="no"]');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="noiDung"]', 'Đá lạnh tuần này');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="soTien"]', '150000'); await trang.click('.mtt-sd[data-i="0"] [data-luong="dichvu"]');   // từ 23/12 phải tự chọn luồng
    const nhan = await trang.$$eval('#mttNccDl option', o => o.map(x => x.value));
    bang(nhan.length, 72, 'danh sách gợi ý có đủ NCC'); dung(nhan.includes('Đá lạnh CN Thạch Lam · DALANH-010'), 'nhãn = tên · mã MIS');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Gõ bậy chưa đủ');
    await trang.press('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Tab');
    bang(await trang.inputValue('.mtt-sd[data-i="0"] [data-k="nccTim"]'), '', 'gõ không khớp thì xoá, kèm nhắc chọn trong gợi ý');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Đá lạnh CN Thạch Lam · DALANH-010');
    await trang.press('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Tab');
    await trang.selectOption('.mtt-sd[data-i="0"] [data-k="loaiChungTu"]', 'bien_nhan_tay');
    await trang.click('[data-act="luuNhap"]');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop[data-ten="sua"]') || document.querySelector('.mtt-lop[data-ten="ct"]'), null, { timeout: 8000 });
    const d = m.sql(`SELECT d.ncc_ma, n.ma_ke_toan FROM tt_dong d LEFT JOIN tt_ncc n ON n.ma=d.ncc_ma`)[0];
    bang(d.ma_ke_toan, 'DALANH-010', 'dòng đã gắn đúng NCC theo mã MIS');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · Mua hàng (điện thoại 390px) lập phiếu mua tập trung có nơi nhận + chi gấp; thẻ có nhãn GẤP; kế toán kho đẩy lại phiếu nhập, sửa số sau bước của mình', async () => {
  const m = await ttDuLieu();
  dung((await m.goi('tt_ncc_luu', { ten: 'Bim bim Minh Anh', nganHang: 'VCB', soTk: '0123456789', chuTk: 'MINH ANH' }, await m.dangNhap('ktt'))).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'muahang');
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    dung((await trang.textContent('.mtt-lop[data-ten="sua"]')).includes('Văn phòng (mua tập trung)'), 'phiếu văn phòng, không chọn chi nhánh');
    dung(!(await trang.$('[data-f="chiNhanhId"]')) && !(await trang.$('select[data-f="boPhan"]')), 'chỉ có quyền mua → bộ phận cố định Mua hàng');
    dung(!(await trang.$('[data-f="lyDoGap"]')), 'chưa tick gấp thì chưa hỏi lý do');
    await trang.check('[data-f="gap"]');
    await trang.waitForSelector('[data-f="lyDoGap"]');
    await trang.fill('[data-f="lyDoGap"]', 'Hết bim bim cả chuỗi trước cuối tuần');
    await trang.fill('[data-f="noiDung"]', 'Đợt giao 15/12 Minh Anh');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="noiDung"]', 'Bim bim 20 thùng');
    await trang.click('.mtt-sd[data-i="0"] [data-luong="kho"]');
    await trang.waitForSelector('.mtt-sd[data-i="0"] [data-k="noiNhan"]');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="noiNhan"]', 'Kho tổng');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="soTien"]', '2400000');
    await trang.fill('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'Bim bim Minh Anh');
    await trang.dispatchEvent('.mtt-sd[data-i="0"] [data-k="nccTim"]', 'change');
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click('[data-act="suaThemFile"]')]);
    await fc.setFiles(await taoAnhThu(trang));
    await trang.waitForSelector('.mtt-lop[data-ten="sua"] .mtt-cho-anh .th img');
    bang(await tranNgang(trang), 0, 'form không tràn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '40-tt-mua-tap-trung-gap.png') });
    await trang.click('[data-act="luuGui"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
    const p = m.sql('SELECT * FROM tt_yeu_cau ORDER BY tao_luc DESC LIMIT 1')[0];
    bang(p.chi_nhanh_id, 'VP'); bang(p.bo_phan, 'mua_hang'); bang(p.gap, 1); bang(p.dot_chi, '');
    bang(JSON.parse(p.lo_trinh).join(), 'KIEM_KHO,KIEM,KTT,TGD,CHI');
    bang(m.sql('SELECT noi_nhan FROM tt_dong WHERE ma_yc=?', p.ma)[0].noi_nhan, 'Kho tổng');
    await trang.waitForSelector('.mtt-the[data-mo="' + p.ma + '"] .mtt-gap', { timeout: 8000 });   // đang ở tab Phiếu của tôi
    // Kế toán kho: kiểm (đính phiếu nhập qua API cho nhanh), rồi sau bước vẫn đẩy lại + sửa số được
    const kho = await m.dangNhap('ktkho');
    dung((await m.goi('tt_ct_them', { ma: p.ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% pn1\n').toString('base64') }, kho)).ok);
    const dk = m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', p.ma)[0].id;
    dung((await m.goi('tt_kiem', { ma: p.ma, dong: [{ id: dk, dat: true, soPhieuNhap: 'NK-01' }] }, kho)).ok);
    bang(m.buocTT(p.ma), 'KIEM');
    dung((await m.goi('tt_kiem', { ma: p.ma, dong: [{ id: dk, dat: true }] }, await m.dangNhap('ktthuchi'))).ok);
    bang(m.buocTT(p.ma), 'KTT');
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')).catch(() => {});
    await dangNhapUI(trang, 'ktkho');
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 }); await trang.click('#mttTabs [data-tab="cho"]');
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('#mttView [data-v="ds"]');
    await trang.click('.mtt-the[data-mo="' + p.ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] .mtt-gap-bao');
    dung((await trang.textContent('.mtt-lop[data-ten="ct"]')).includes('Nhận tại Kho tổng'), 'chi tiết có nơi nhận');
    await trang.waitForSelector('.mtt-lop [data-act="themFile"][data-loai="phieu_nhap"]');
    trang.once('dialog', d => d.accept('NK-02'));
    await trang.click('.mtt-lop [data-act="suaPn"]');
    await trang.waitForFunction(() => /Đã sửa số phiếu nhập/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
    bang(m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', dk)[0].s, 'NK-02');
    bang(await tranNgang(trang), 0, 'chi tiết không tràn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '41-tt-kho-day-lai.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · Kanban (tab Tất cả): cột theo bước, tổng tiền mỗi cột, bấm thẻ mở chi tiết, đổi sang Danh sách và nhớ lựa chọn; không tràn ngang 390px', async () => {
  const m = await ttDuLieu();
  const ma = await m.ttNhanh();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')).catch(() => {}); await dangNhapUI(trang, 'ktt');
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    dung(await trang.$eval('#mttTabs [data-tab="tat"]', el => el.classList.contains('on')), 'KT trưởng đăng nhập là vào thẳng tab Tất cả (Kanban)');
    await trang.waitForSelector('.mtt-kb .mtt-kbt[data-mo="' + ma + '"]', { timeout: 8000 });
    dung((await trang.$$('.mtt-kbc')).length >= 3, 'có nhiều cột theo bước');
    const cot = await trang.$eval('.mtt-kbt[data-mo="' + ma + '"]', el => el.closest('.mtt-kbc').querySelector('summary').textContent);
    dung(/\d/.test(cot) && /đ/.test(cot), 'đầu cột có số phiếu và tổng tiền: ' + cot);
    dung(await trang.isVisible('#mttView'), 'có nút đổi Kanban / Danh sách ở tab Tất cả');
    bang(await tranNgang(trang), 0, 'Kanban không tràn ngang 390px');
    await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '46-tt-kanban-390.png') });
    await trang.click('.mtt-kbt[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"]');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="dong"]');
    await trang.click('#mttView [data-v="ds"]');
    await trang.waitForSelector('.mtt-the[data-mo="' + ma + '"]');
    dung(!(await trang.$('.mtt-kb')), 'chế độ Danh sách không còn cột');
    dung((await trang.evaluate(() => localStorage.getItem('bmb_tt_view'))) === 'ds', 'nhớ lựa chọn');
    await trang.click('#mttView [data-v="kb"]');
    await trang.waitForSelector('.mtt-kb');
    await trang.setViewportSize({ width: 1280, height: 800 });
    await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '47-tt-kanban-1280.png') });
    dung(await trang.evaluate(() => { const k = document.querySelector('.mtt-kb'); return k.scrollWidth >= k.clientWidth && getComputedStyle(k).overflowX === 'auto'; }), 'màn rộng: cột cuộn ngang trong khung');
    dung(!loiJS.length, 'không lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · nút "Tạo QR kiểm tra" tài khoản ngân hàng: QR giải ra đúng chuẩn VietQR (ngân hàng + số tài khoản giữ số 0 đầu + CRC); ngân hàng chưa hỗ trợ / thiếu số thì báo rõ; có ở form NCC', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.waitForSelector('.tab[data-t="thanhtoan"]', { state: 'visible', timeout: 8000 });
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    const crc = str => { let c = 0xFFFF; for (const ch of str) { c ^= ch.charCodeAt(0) << 8; for (let k = 0; k < 8; k++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); };
    const tlv = str => { const o = {}; for (let i = 0; i < str.length;) { const id = str.slice(i, i + 2), n = +str.slice(i + 2, i + 4); o[id] = str.slice(i + 4, i + 4 + n); i += 4 + n; } return o; };
    const QR = process.env.QR_NODE ? createRequire(import.meta.url)(process.env.QR_NODE + '/jsqr') : null, PNG = process.env.QR_NODE ? createRequire(import.meta.url)(process.env.QR_NODE + '/pngjs').PNG : null;
    const giai = async () => {
      const buf = await trang.locator('.mtt-lop[data-ten="qr"] .mtt-qr img').screenshot();
      const png = PNG.sync.read(buf), r = QR(new Uint8ClampedArray(png.data), png.width, png.height);
      dung(r && r.data, 'giải được mã QR'); return r.data;
    };
    const mo = async (nh, stk, ten) => {
      await trang.fill('[data-f="nhanTen"]', ten || ''); await trang.fill('[data-nh="sua"]', nh); await trang.fill('[data-f="nhanStk"]', stk);
      await trang.click('[data-act="qrForm"]');
      await trang.waitForSelector('.mtt-lop[data-ten="qr"]');
    };
    const dongQR = () => trang.click('.mtt-lop[data-ten="qr"] [data-act="dong"]');
    // 1) VCB: giải mã QR thật
    await mo('NH NGOAI THUONG (VCB)', '0071000111222', 'Nguyễn Thị Quản Lý');
    await trang.waitForSelector('.mtt-lop[data-ten="qr"] .mtt-qr img');
    dung(/Nguyễn Thị Quản Lý/.test(await trang.textContent('.mtt-lop[data-ten="qr"]')), 'hiện tên chủ tài khoản đã điền để đối chiếu');
    bang(await tranNgang(trang), 0, 'QR không tràn ngang 390px');
    await trang.waitForTimeout(300); await trang.screenshot({ path: join(ANH_CHUP, '48-tt-qr-kiem-tra.png') });
    if (QR) {
      const t = await giai(), o = tlv(t);
      bang(t.slice(-4), crc(t.slice(0, -4)), 'CRC đúng');
      bang(o['00'], '01'); bang(o['01'], '11'); bang(o['53'], '704'); bang(o['58'], 'VN');
      const nd = tlv(o['38']), tk = tlv(nd['01']);
      bang(nd['00'], 'A000000727'); bang(nd['02'], 'QRIBFTTA'); bang(tk['00'], '970436', 'BIN Vietcombank'); bang(tk['01'], '0071000111222', 'số tài khoản đúng, giữ số 0');
    } else console.log('     (bỏ qua giải mã QR: chưa đặt QR_NODE)');
    await dongQR();
    // 2) vài ngân hàng khác ra đúng BIN, ACB giữ số 0 đầu
    if (QR) for (const [nh, bin, stk] of [['ACB', '970416', '00012345678'], ['NH TMCP QUAN DOI (MB)', '970422', '0123456789'], ['NH CONG THUONG (VIETINBANK)', '970415', '107869999999'], ['NH TMCP KY THUONG (TECHCOMBANK)', '970407', '19036666666'], ['NH TMCP SAI GON (SCB)', '970429', '1234567890'], ['NH TMCP SAI GON CONG THUONG (SAIGON BANK)', '970400', '0987654321']]) {
      await mo(nh, stk, 'A'); const o = tlv(tlv(tlv(await giai())['38'])['01']);
      bang(o['00'], bin, 'BIN ' + nh); bang(o['01'], stk); await dongQR();
    }
    // 3) mọi ngân hàng trong danh mục ACB: nhóm nào hỗ trợ QR
    const ds = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'mod', 'ngan-hang.json'), 'utf8')).nh.map(n => n[0]);
    const khong = [];
    for (const nh of [...new Set(ds)]) { await mo(nh, '123456789', 'A'); if (/chưa hỗ trợ/.test(await trang.textContent('.mtt-lop[data-ten="qr"]'))) khong.push(nh); await dongQR(); }
    for (const nh of ['NH TMCP A CHAU (ACB)', 'NH CONG THUONG (VIETINBANK)', 'NH DAU TU VA PHAT TRIEN (BIDV)', 'NH NGOAI THUONG (VCB)', 'NH NONG NGHIEP VA PHAT TRIEN NONG THON (AGRIBANK)', 'NH TMCP KY THUONG (TECHCOMBANK)', 'NH TMCP SAI GON THUONG TIN (SACOMBANK)', 'NH TMCP QUAN DOI (MB)', 'NH TMCP VIET NAM THINH VUONG (VPBANK)', 'NH TMCP TIEN PHONG', 'NH TMCP PHAT TRIEN TP.HCM (HDBANK)', 'NH TMCP QUOC TE (VIB BANK)', 'NH TMCP SAI GON - HA NOI (SHB)', 'NH TMCP PHUONG DONG (OCB)', 'NH TMCP HANG HAI (MSB)', 'NH TMCP XUAT NHAP KHAU (EXIMBANK)', 'NH TMCP LOC PHAT VIET NAM', 'NH TMCP DONG NAM A (SEA BANK)', 'NH TMCP VIET A', 'NH TMCP AN BINH (ABBANK)', 'NH TMCP BAC A', 'NH TMCP NAM A', 'NH TMCP THINH VUONG VA PHAT TRIEN (PG BANK)', 'NH TMCP VIET NAM THUONG TIN (VIETBANK)', 'NH TMCP KIEN LONG', 'NH TMCP BAN VIET (VIET CAPITAL BANK)', 'NH TMCP BAO VIET', 'NH TMCP QUOC DAN', 'NH TMCP SAI GON (SCB)']) dung(!khong.includes(nh), 'ngân hàng phổ biến phải có QR: ' + nh);
    console.log('     ngân hàng trong danh mục chưa có QR (' + khong.length + '/' + new Set(ds).size + '): ' + khong.join(' | '));
    // 4) báo rõ khi thiếu / ẩn / chưa hỗ trợ
    await mo('NH TMCP A CHAU (ACB)', '', 'A');
    dung(/Chưa có số tài khoản hợp lệ/.test(await trang.textContent('.mtt-lop[data-ten="qr"]')), 'thiếu số tài khoản → báo rõ'); await dongQR();
    await mo('NH TMCP A CHAU (ACB)', '••5678', 'A');
    dung(/đang bị ẩn/.test(await trang.textContent('.mtt-lop[data-ten="qr"]')), 'số đang ẩn → báo nhập lại'); await dongQR();
    await mo('Ngân hàng Xyz lạ', '123456789', 'A');
    dung(/chưa hỗ trợ QR/.test(await trang.textContent('.mtt-lop[data-ten="qr"]')), 'ngân hàng lạ → báo chưa hỗ trợ'); await dongQR();
    // 5) form nhà cung cấp mới cũng có nút
    await trang.click('.mtt-lop[data-ten="sua"] [data-act="dong"]');
    dung(!loiJS.length, 'không lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · Kế toán tổng hợp (390px) lập lệnh: 2 file ACB / khác NH đúng mẫu, hỏi lại khi lập lần 2; KTT đưa phiếu vào đợt tuần này; trưởng phòng KT uỷ quyền có hạn; ô chọn ngân hàng ra mã', async () => {
  const m = await ttDuLieu();
  const tk = {}; for (const u of ['vh1', 'ktkho', 'ktthuchi', 'ktt']) tk[u] = await m.dangNhap(u);
  const PDFx = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% pn\n').toString('base64');
  const toiChi = async ma => {
    for (let i = 0; i < 6; i++) {
      const b = m.buocTT(ma);
      if (b === 'KIEM_KHO') { dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: PDFx }, tk.ktkho)).ok); for (const d of m.sql(`SELECT id FROM tt_dong WHERE ma_yc=? AND luong='kho'`, ma)) dung((await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk.ktkho)).ok); }
      else if (b === 'NC_VH') dung((await m.goi('tt_duyet', { ma }, tk.vh1)).ok);
      else if (b === 'KIEM') { for (const d of m.sql(`SELECT id FROM tt_dong WHERE ma_yc=?`, ma)) dung((await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk.ktthuchi)).ok); }
      else if (b === 'KTT') { const n = (await m.goi('tt_chi_tiet', { ma }, tk.ktt)).data.nhan; for (const g of n ? n.ds : []) dung((await m.goi('tt_doi_chieu_tk', { ma, nccMa: g.ncc.map(x => x.ma), soTk: g.soTk }, tk.ktt)).ok);
        dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); }
    }
    bang(m.buocTT(ma), 'CHI');
  };
  const ma = await m.ttNhanh(); await toiChi(ma);
  // Phiếu trả NCC ngân hàng khác (VCB, có mã chi nhánh NH)
  const ql = await m.dangNhap('ql01');
  const ncc = (await m.goi('tt_ncc_luu', { ten: 'Điện lạnh Phú Hưng', nganHang: 'NH NGOAI THUONG (VCB)', maNh: '211', soTk: '0071000999888', chuTk: 'Trần Phú Hưng' }, tk.ktt)).ma;
  const t2 = await m.goi('tt_tao', { loai: 'tra_ncc', chiNhanhId: 'CN01' }, ql);
  dung((await m.goi('tt_sua', { ma: t2.ma, loai: 'tra_ncc', noiDung: 'Thay block máy lạnh P2', dong: [{ noiDung: 'Block máy lạnh', luong: 'dichvu', soTien: 3200000, loaiChungTu: 'phieu_dv', nccMa: ncc }] }, ql)).ok);
  dung((await m.goi('tt_ct_them', { ma: t2.ma, loai: 'chung_tu', ten: 'hd.pdf', data: PDFx }, ql)).ok);
  dung((await m.goi('tt_gui', { ma: t2.ma }, ql)).ok); await toiChi(t2.ma);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    const dangXuat = async () => {};
    const dangNhap = async u => {
      await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')).catch(() => {}); await dangNhapUI(trang, u);
      if (u === 'ql01') await trang.click('.tab[data-t="thanhtoan"]');
      await trang.waitForSelector('.mtt-hero', { timeout: 8000 }); await trang.click('#mttTabs [data-tab="cho"]');
    };
    await dangNhap('ktth');
    await trang.waitForSelector('.mtt-the[data-mo="' + ma + '"] .mtt-toi', { timeout: 8000 });
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"] [data-act="xuatCk1"]');
    dung(!(await trang.$('.mtt-lop #mttSoUnc')), 'KT tổng hợp không có ô xác nhận chi');
    dung(await trang.isVisible('.mtt-lop [data-act="traVe"]'), 'KT tổng hợp trả về được');
    await trang.click('.mtt-lop [data-act="dong"]');
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('#mttView [data-v="ds"]');
    await trang.selectOption('#mttDot', m.phieuTT(ma).dot_chi);
    await trang.click('[data-act="chonDot"]');
    dung(await trang.isChecked('[data-chon="' + t2.ma + '"]'));
    const tai = [];
    trang.on('download', d => tai.push(d));
    await trang.click('[data-act="xuatCk"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ck"] .mtt-ck-tom', { timeout: 10000 });
    await trang.waitForTimeout(600);
    bang(tai.length, 2, 'tải 2 file (ACB + khác ngân hàng)');
    await trang.screenshot({ path: join(ANH_CHUP, '42-tt-lap-lenh.png') });
    bang(await tranNgang(trang), 0, 'không tràn ngang 390px');
    if (process.env.XLSX_BUNDLE) {
      const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
      for (const d of tai) {
        const f = join(ANH_CHUP, d.suggestedFilename()); await d.saveAs(f);
        dung(/\.xls$/.test(f), 'đuôi .xls như mẫu ACB');
        const wb = XL.readFile(f), ws = wb.Sheets[wb.SheetNames[0]];
        dung(/^BOOM THANH TOAN \d\d\/\d\d\/\d{4}$/.test(ws.A1.v), 'dòng tiêu đề');
        if (/ACB_/.test(f)) {
          bang(ws.B2.v, 'Tên NV'); bang(ws.B3.v, 'QL TAY HOA'); bang(ws.C3.t, 's', 'STK là chữ'); bang(ws.C3.v, '00012345678', 'giữ số 0 đầu');
          bang(ws.D3.t, 'n'); bang(ws.D3.v, 1699000); dung(String(ws.E3.v).startsWith('BOOM TAY HOA TT ' + ma), 'nội dung: ' + ws.E3.v);
        } else {
          bang(ws.F2.v, 'Mã ngân hàng'); bang(ws.F3.v, 211); bang(ws.G3.v, '0071000999888'); bang(ws.B3.v, 'TRAN PHU HUNG'); bang(ws.E3.v, 3200000);
        }
      }
    } else console.log('     (bỏ qua phần đọc file: chưa đặt XLSX_BUNDLE)');
    dung(m.phieuTT(ma).lenh_luc && m.phieuTT(t2.ma).lenh_luc, 'đã đánh dấu lập lệnh');
    await trang.click('.mtt-lop[data-ten="ck"] [data-act="dong"]');
    // lập lại → hỏi
    await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector('.mtt-lop .mtt-lenh');
    dung(/Đã lập lệnh/.test(await trang.textContent('.mtt-lop .mtt-lenh')), 'chi tiết ghi đã lập lệnh');
    dung(/Phiếu chỉ đóng khi kế toán có quyền chi/.test(await trang.textContent('.mtt-lop .mtt-nhac-chi')), 'người chỉ lập lệnh: nhắc ai đóng phiếu');
    await trang.click('.mtt-lop [data-act="xuatCk1"]');
    await trang.waitForSelector('.mtt-lop[data-ten="hoi"]');
    dung(/2 LẦN/.test(await trang.textContent('.mtt-lop[data-ten="hoi"]')), 'cảnh báo chuyển 2 lần');
    await trang.click('.mtt-lop[data-ten="hoi"] [data-act="dong"]');
    bang(tai.length, 2, 'huỷ thì không tải thêm');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="dong"]');
    bang(loiJS.length, 0, 'lỗi JS (KTTH): ' + loiJS.join(' | '));
    // KTT: đưa phiếu nộp muộn vào đợt tuần này
    const ma3 = await m.ttNhanh();
    m.sql('UPDATE tt_yeu_cau SET dot_chi=? WHERE ma=?', '2027-01-07', ma3);
    await dangXuat(); await dangNhap('ktt');
    await trang.click('#mttTabs [data-tab="tat"]'); await trang.click('#mttView [data-v="ds"]');
    await trang.click('.mtt-the[data-mo="' + ma3 + '"]');
    await trang.waitForSelector('.mtt-lop [data-act="doiDot"]');
    await trang.waitForTimeout(500); await trang.screenshot({ path: join(ANH_CHUP, '43-tt-dua-vao-dot.png') });
    await trang.click('.mtt-lop [data-act="doiDot"]');
    await trang.waitForFunction(() => !document.querySelector('.mtt-lop [data-act="doiDot"]'), null, { timeout: 8000 });
    dung(m.phieuTT(ma3).dot_chi < '2027-01-07', 'đã đưa về đợt tuần này: ' + m.phieuTT(ma3).dot_chi);
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="dong"]');
    // Trưởng phòng KT uỷ quyền
    await dangXuat(); await dangNhap('tpkt');
    await trang.click('#mttTabs [data-tab="uq"]');
    await trang.waitForSelector('#mttUqTkDs');
    // Anh 25/12: kế toán trưởng chỉ phân quyền nghiệp vụ kế toán; trưởng Vận hành, trưởng QC, cấp duyệt do admin quản → chỉ xem
    dung(await trang.isDisabled('[data-uqtk="vh1"]') && await trang.isDisabled('[data-uqtk="ktt"]') && await trang.isEnabled('[data-uqtk="ktkho"]'), 'người admin quản không chọn được, nhân viên kế toán chọn được');
    bang(await trang.locator(['TAO', 'NHU_CAU', 'NHU_CAU_QC', 'DUYET', 'DUYET_CAO', 'PHAN_QUYEN'].map(x => `[data-uqq="THANHTOAN.${x}"]`).join()).count(), 0, 'không có ô tick quyền do admin quản');
    bang(await trang.locator('[data-uqq]').count(), 9, 'đúng 9 quyền kế toán');
    await trang.fill('#mttUqLQ', 'vh1');
    dung(/Trưởng Vận hành/.test(await trang.textContent('#mttUqDsList')) && /Admin quản/.test(await trang.textContent('#mttUqDsList')), 'vẫn thấy ai là trưởng Vận hành');
    bang(await trang.locator('#mttUqDsList button').count(), 0, 'thẻ trưởng Vận hành: không nút bỏ, sửa, thu hồi');
    await trang.fill('#mttUqLQ', 'ktkho');
    bang(await trang.locator('#mttUqDsList [data-act="uqThuHet"]').count(), 1, 'nhân viên kế toán vẫn có nút');
    await trang.fill('#mttUqLQ', '');
    await trang.click('[data-act="uqChonHet"][data-k="tk"]');
    dung(!(await trang.isChecked('[data-uqtk="vh1"]')) && await trang.isChecked('[data-uqtk="ktkho"]'), 'Chọn hết bỏ qua người admin quản');
    await trang.click('[data-act="uqBoHet"][data-k="tk"]');
    { const vp = trang.viewportSize(); await trang.setViewportSize({ width: 1000, height: 900 });
      await trang.click('[data-act="uqLXem"]'); await trang.waitForTimeout(600);
      await trang.locator('#mttUqDsBox').screenshot({ path: join(ANH_CHUP, '48-tt-admin-quan.png') });
      await trang.click('[data-act="uqLGon"]'); await trang.setViewportSize(vp); await trang.waitForTimeout(200); }
    await trang.check('[data-uqtk="ktthuchi"]'); await trang.check('[data-uqpv="TATCA"]');
    dung(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]'), 'chọn người → ô quyền đang có đã tick sẵn');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.DANHMUC"]')), 'quyền chưa có thì không tick');
    await trang.check('[data-uqq="THANHTOAN.DANHMUC"]');
    dung(/cấp /.test(await trang.textContent('#mttUqDoi')), 'dòng tóm tắt "sẽ lưu" hiện cấp thêm');
    await trang.uncheck('[data-uqq="THANHTOAN.DANHMUC"]'); await trang.click('[data-act="uqXem"]');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.DANHMUC"]')) && /Chưa có thay đổi/.test(await trang.textContent('#mttUqDoi')), 'nút Xem quyền hiện tại đưa về đúng quyền đang có');
    await trang.check('[data-uqq="THANHTOAN.DANHMUC"]');
    dung(await trang.isHidden('#mttUqDenO'), 'mặc định Cố định: ẩn ô ngày');
    await trang.selectOption('#mttUqKieu', 'co_han');
    dung(await trang.isVisible('#mttUqDen'), 'chọn Có hạn → hiện ô ngày');
    await trang.fill('#mttUqLy', 'Chị Xuân nghỉ phép');
    await trang.click('[data-act="uqCap"]');
    await trang.waitForFunction(() => /Đã lưu 1 cặp/.test(document.body.textContent), null, { timeout: 8000 });
    const q = m.sql(`SELECT * FROM quyen_cap WHERE username='ktthuchi' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0];
    dung(q && q.den_luc && q.nguoi_cap === 'tpkt', 'đã uỷ quyền có hạn');
    await trang.uncheck('[data-uqtk="ktthuchi"]'); await trang.check('[data-uqtk="ktthuchi"]');
    dung(await trang.isChecked('[data-uqq="THANHTOAN.DANHMUC"]'), 'sau khi lưu chọn lại → quyền mới đã tick');
    await trang.click('[data-act="uqLs"]');
    await trang.waitForFunction(() => /Lịch sử thay đổi quyền/.test(document.querySelector('#mttUqLsBox').textContent), null, { timeout: 8000 });
    dung(/➕ Cấp/.test(await trang.textContent('#mttUqLsBox')), 'lịch sử có dòng Cấp');
    await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '44-tt-uy-quyen.png') });
    bang(await tranNgang(trang), 0, 'uỷ quyền không tràn 390px');
    await trang.fill('#mttUqLQ', 'ktthuchi');   // danh sách chỉ hiện 5 người đầu: lọc ra người cần thu hồi
    await trang.click(`[data-act="uqThu"][data-id="${q.id}"]`);
    await trang.click('.mtt-lop[data-ten="hoi"] #mttHoiOk');
    await trang.waitForTimeout(700);
    dung(m.sql('SELECT thu_hoi_luc FROM quyen_cap WHERE id=?', q.id)[0].thu_hoi_luc, 'đã thu hồi');
    await trang.fill('#mttUqLQ', '');
    // Tìm kiếm + chọn nhiều + ô tick tính lại theo lựa chọn (chỉ xem trước, không lưu)
    await trang.fill('#mttUqTkTim', 'ktt');
    dung(await trang.isVisible('[data-uqtk="ktthuchi"]'), 'gõ "ktt" → hiện người khớp');
    const ngoaiKhop = await trang.evaluate(() => [...document.querySelectorAll('[data-uqtk]')].filter(x => x.closest('label').style.display !== 'none').length);
    dung(ngoaiKhop < (await trang.evaluate(() => document.querySelectorAll('[data-uqtk]').length)), 'gõ "ktt" → ẩn bớt người không khớp');
    await trang.fill('#mttUqTkTim', '');
    const dsPv = await trang.evaluate(() => [...document.querySelectorAll('[data-uqpv]')].map(x => x.dataset.uqpv).filter(v => v !== 'TATCA').slice(0, 2));
    // Lỗi anh Hưng gặp: bỏ chọn người rồi chọn người khác mà ô quyền vẫn giữ tick cũ
    await trang.check('[data-uqtk="ktthuchi"]'); await trang.check('[data-uqpv="TATCA"]');
    dung(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]'), 'chọn người + phạm vi → hiện quyền đang có');
    await trang.uncheck('[data-uqtk="ktthuchi"]');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]')), 'bỏ người đó → ô quyền KHÔNG còn giữ tick cũ');
    await trang.check('[data-uqtk="ktkho"]');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]')) && await trang.isChecked('[data-uqq="THANHTOAN.KT_KHO"]'), 'đổi sang người khác → hiện đúng quyền của người đó');
    await trang.check('[data-uqtk="ktthuchi"]');
    dung(/đã chọn 2/.test(await trang.textContent('#mttUqTkDem')), 'chọn 2 người → đếm 2');
    dung(await trang.evaluate(() => document.querySelector('[data-uqq="THANHTOAN.KT_THUCHI"]').indeterminate), '1 người có, 1 người chưa → ô ở trạng thái "một số có"');
    dung(/đang có 1\/2/.test(await trang.textContent('[data-dem="THANHTOAN.KT_THUCHI"]')), 'hiện đang có 1/2');
    dung(await trang.locator('.mtt-uq-chip').count() === 3, 'có chip cho 2 người + 1 phạm vi');
    await trang.click('[data-uqq="THANHTOAN.KT_THUCHI"]');
    dung(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]') && /cấp Kế toán thu chi/.test(await trang.textContent('#mttUqDoi')), 'bấm ô "một số" → cấp cho tất cả (xem trước, chưa lưu)');
    await trang.click('[data-uqq="THANHTOAN.KT_THUCHI"]');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]')) && /thu hồi Kế toán thu chi/.test(await trang.textContent('#mttUqDoi')), 'bấm lần 2 → thu hồi của tất cả');
    await trang.click('[data-uqq="THANHTOAN.KT_THUCHI"]');
    dung(/Chưa có thay đổi/.test(await trang.textContent('#mttUqDoi')), 'bấm lần 3 → để nguyên');
    if (dsPv.length) await trang.check(`[data-uqpv="${dsPv[0]}"]`);
    dung(await trang.textContent('#mttUqPvDem') !== '', 'chọn nhiều phạm vi → đếm');
    await trang.check('[data-uqq="THANHTOAN.DANHMUC"]');
    dung(/cặp người × phạm vi/.test(await trang.textContent('#mttUqDoi')) && /Chưa lưu/.test(await trang.textContent('#mttUqDoi')), 'xem trước nhiều cặp, ghi rõ chưa lưu');
    await trang.evaluate(() => document.querySelector('#mttUqTkTim').scrollIntoView({ block: 'start' })); await trang.waitForTimeout(300);
    await trang.screenshot({ path: join(ANH_CHUP, '45-tt-chon-nhieu.png') });
    bang(await tranNgang(trang), 0, 'chọn nhiều người / phạm vi không tràn 390px');
    { const vp = trang.viewportSize(); await trang.setViewportSize({ width: 1280, height: 1000 }); await trang.waitForTimeout(300);
      await trang.evaluate(() => document.querySelector('#mttUqTkTim').closest('.mtt-box').scrollIntoView({ block: 'start' })); await trang.waitForTimeout(300);
      await trang.screenshot({ path: join(ANH_CHUP, '46-tt-phan-quyen-may-tinh.png') });
      bang(await tranNgang(trang), 0, 'phân quyền không tràn ngang 1280px'); await trang.setViewportSize(vp); await trang.waitForTimeout(200); }
    // Bỏ chọn hết để không lưu gì trong kịch bản này
    await trang.click('[data-act="uqBoHet"][data-k="tk"]'); await trang.click('[data-act="uqBoHet"][data-k="pv"]');
    dung(!(await trang.isChecked('[data-uqq="THANHTOAN.DANHMUC"]')) && /Chọn ít nhất/.test(await trang.textContent('#mttUqDoi')), 'bỏ chọn hết → ô quyền trống, nhắc chọn người');
    // Danh sách "Đang có quyền": 5 người đầu + Xem thêm, lọc, Sửa quyền, Thu hồi hết, Khôi phục, Excel
    const tong = +(/(\d+) người/.exec(await trang.textContent('#mttUqDsDem')) || [])[1];
    bang(await trang.locator('#mttUqDsList .mtt-uq-the').count(), Math.min(5, tong), 'danh sách chỉ hiện tối đa 5 người đầu');
    if (tong > 5) {
      await trang.click('[data-act="uqLXem"]');
      dung(await trang.locator('#mttUqDsList .mtt-uq-the').count() > 5, 'Xem thêm hiện tiếp');
      await trang.click('[data-act="uqLGon"]');
      bang(await trang.locator('#mttUqDsList .mtt-uq-the').count(), 5, 'Thu gọn về 5 người');
    }
    await trang.fill('#mttUqLQ', 'KTTHUCHI');
    bang(await trang.locator('#mttUqDsList .mtt-uq-the').count(), 1, 'gõ tài khoản (không phân biệt hoa thường) ra đúng 1 người');
    await trang.fill('#mttUqLQ', '');
    await trang.selectOption('#mttUqLQuyen', 'NHAY');
    dung(await trang.locator('#mttUqDsList .mtt-uq-the').count() >= 1 && await trang.evaluate(() => [...document.querySelectorAll('#mttUqDsList .mtt-uq-the')].every(x => x.textContent.includes('⚠️'))), 'lọc quyền nhạy cảm: người nào hiện ra cũng có quyền nhạy cảm');
    await trang.selectOption('#mttUqLQuyen', '');
    await trang.selectOption('#mttUqLHan', 'co_han');
    dung(/khớp bộ lọc|người/.test(await trang.textContent('#mttUqDsDem')), 'lọc theo thời hạn chạy được');
    await trang.selectOption('#mttUqLHan', '');
    await trang.fill('#mttUqLPv', 'Toàn chuỗi');
    dung(await trang.locator('#mttUqDsList .mtt-uq-the').count() >= 1, 'lọc theo phạm vi "Toàn chuỗi"');
    await trang.fill('#mttUqLPv', '');
    { const vp = trang.viewportSize(); await trang.setViewportSize({ width: 1280, height: 1000 }); await trang.waitForTimeout(300);
      await trang.evaluate(() => document.querySelector('#mttUqDsBox').scrollIntoView({ block: 'start' })); await trang.waitForTimeout(400);
      await trang.screenshot({ path: join(ANH_CHUP, '48-tt-danh-sach-quyen.png') });
      bang(await tranNgang(trang), 0, 'danh sách quyền không tràn ngang 1280px'); await trang.setViewportSize(vp); await trang.waitForTimeout(200); }
    await trang.fill('#mttUqLQ', 'ktthuchi');
    await trang.click('[data-act="uqSua"][data-u="ktthuchi"]');
    dung(/đã chọn 1/.test(await trang.textContent('#mttUqTkDem')) && await trang.isChecked('[data-uqtk="ktthuchi"]') && await trang.isChecked('[data-uqq="THANHTOAN.KT_THUCHI"]'), 'Sửa quyền: chọn sẵn người + phạm vi, ô tick hiện quyền đang có');
    // Khôi phục về mốc "lúc mở tab": cấp DUYET cho ktthuchi rồi khôi phục → DUYET bị thu lại
    await trang.check('[data-uqq="THANHTOAN.DANHMUC"]'); await trang.click('[data-act="uqCap"]');
    await trang.waitForFunction(() => /Đã lưu/.test(document.body.textContent), null, { timeout: 8000 }).catch(() => {});
    await trang.waitForTimeout(700);
    dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='ktthuchi' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].n === 1, 'đã cấp DUYET để thử khôi phục');
    await trang.click('[data-act="uqKp"]');
    await trang.waitForSelector('#mttUqKpMoc');
    dung(/Lúc mở tab/.test(await trang.textContent('#mttUqKpMoc')), 'có mốc "lúc mở tab"');
    await trang.selectOption('#mttUqKpMoc', { index: 0 });
    await trang.click('[data-act="uqKpXem"]');
    await trang.waitForSelector('[data-act="uqKpAp"]');
    dung(/➖ Thu hồi/.test(await trang.textContent('#mttUqKpKq')) && /xem trước/.test(await trang.textContent('#mttUqKpKq')), 'xem trước hiện dòng sẽ thu hồi');
    await trang.evaluate(() => document.querySelector('#mttUqKpBox').scrollIntoView({ block: 'start' })); await trang.waitForTimeout(300);
    await trang.screenshot({ path: join(ANH_CHUP, '49-tt-khoi-phuc-xem-truoc.png') });
    dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='ktthuchi' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].n === 1, 'xem trước chưa đổi dữ liệu');
    await trang.click('[data-act="uqKpAp"]');
    await trang.click('.mtt-lop[data-ten="hoi"] #mttHoiOk');
    await trang.waitForTimeout(900);
    dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='ktthuchi' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].n === 0, 'áp dụng khôi phục: DUYET bị thu lại');
    dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='QUYEN_KHOIPHUC'`)[0].n === 1, 'có nhật ký khôi phục');
    await trang.screenshot({ path: join(ANH_CHUP, '47-tt-khoi-phuc.png') });
    bang(await tranNgang(trang), 0, 'khôi phục không tràn ngang 390px');
    // Thu hồi hết
    await trang.fill('#mttUqLQ', 'ktthuchi');
    await trang.click('[data-act="uqThuHet"][data-u="ktthuchi"]');
    await trang.click('.mtt-lop[data-ten="hoi"] #mttHoiOk');
    await trang.waitForTimeout(900);
    bang(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='ktthuchi' AND quyen LIKE 'THANHTOAN.%' AND thu_hoi_luc IS NULL`)[0].n, 0, 'Thu hồi hết: không còn quyền nào');
    await trang.fill('#mttUqLQ', '');
    // Tải Excel danh sách quyền
    if (process.env.XLSX_BUNDLE) {
      const [dlq] = await Promise.all([trang.waitForEvent('download', { timeout: 20000 }), trang.click('[data-act="uqXls"]')]);
      dung(/^BMB-Quyen-Thanh-toan_.*\.xlsx$/.test(dlq.suggestedFilename()), 'tải Excel danh sách quyền: ' + dlq.suggestedFilename());
    } else console.log('     (bỏ qua tải Excel quyền: chưa đặt XLSX_BUNDLE)');
    // Người lập: ô chọn ngân hàng ra mã ngân hàng
    await dangXuat(); await dangNhap('ql01');
    await trang.click('[data-act="lap"]');
    await trang.waitForSelector('.mtt-lop [data-nh="sua"]');
    await trang.waitForFunction(() => document.querySelectorAll('#mttNhDl option').length > 50, null, { timeout: 8000 });
    await trang.fill('.mtt-lop [data-f="nhanTen"]', 'Nguyễn Thị Quản Lý');
    await trang.fill('.mtt-lop [data-nh="sua"]', 'NH NGOAI THUONG (VCB)'); await trang.dispatchEvent('.mtt-lop [data-nh="sua"]', 'change');
    dung(!(await trang.isDisabled('.mtt-lop [data-nhcn="sua"]')), 'chọn NH xong thì mở ô chi nhánh');
    const opt = await trang.evaluate(() => document.querySelector('#mttNhCnDl_sua option').value);
    await trang.fill('.mtt-lop [data-nhcn="sua"]', opt); await trang.dispatchEvent('.mtt-lop [data-nhcn="sua"]', 'change');
    dung(/^\d+$/.test(await trang.inputValue('.mtt-lop [data-manh="sua"]')), 'ra mã ngân hàng');
    await trang.fill('.mtt-lop [data-f="nhanStk"]', '0071000111222');
    await trang.fill('.mtt-lop [data-k="noiDung"]', 'Mua nước rửa kính'); await trang.fill('.mtt-lop [data-k="soTien"]', '50000'); await trang.click('.mtt-lop [data-luong="kho"]');
    await trang.screenshot({ path: join(ANH_CHUP, '45-tt-chon-ngan-hang.png') });
    await trang.click('.mtt-lop [data-act="luuNhap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="ct"]', { timeout: 8000 });
    const p = m.sql(`SELECT nhan_ngan_hang, nhan_ma_nh FROM tt_yeu_cau WHERE nguoi_tao='ql01' ORDER BY tao_luc DESC LIMIT 1`)[0];
    bang(p.nhan_ngan_hang, 'NH NGOAI THUONG (VCB)'); dung(/^\d+$/.test(p.nhan_ma_nh), 'lưu mã ngân hàng');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

/* ───────── Nhân sự & phân công quản lý chi nhánh (19/12/2026) ───────── */
kb('Nhân sự: admin giao quản lý theo người trên giao diện (1 chi nhánh 1 quản lý, đổi = hỏi thay thế), đặt vắng; quản lý theo người vào thẳng Bảo trì, chọn chi nhánh khi báo; tài khoản chi nhánh không thấy tab', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  for (const u of ['maiph', 'hoavt']) dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  dung((await m.goi('ns_nv_luu', { hoTen: 'Hoà Văn Tâm', username: 'hoavt' }, admin)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    dung(await trang.isVisible('#sideNhanSu'), 'admin có mục Nhân sự ở thanh bên');
    await trang.click('#sideNhanSu');
    await trang.waitForSelector('.mns-the', { timeout: 8000 });
    dung(/Dùng tài khoản chi nhánh/.test(await trang.textContent('#mnsNoi')), 'chưa giao: chi nhánh dùng tài khoản chi nhánh');
    dung(/Chưa chi nhánh nào giao quản lý/.test(await trang.textContent('#mnsNoi')), 'có hướng dẫn làm lần lượt');
    // Thêm nhân viên trên giao diện, gắn tài khoản maiph
    await trang.click('#mnsTabs [data-tab="nv"]');
    await trang.click('[data-act="nvMoi"]');
    await trang.fill('#mnsHoTen', 'Mai Phương');
    await trang.selectOption('#mnsTk', 'maiph');
    await trang.fill('#mnsMis', '00123');
    await trang.click('#mnsLuuNV');
    await trang.waitForFunction(() => /NS0002/.test(document.querySelector('#mnsNoi').textContent), null, { timeout: 8000 });
    bang(m.sql(`SELECT ma_mis FROM nhan_vien WHERE username='maiph'`)[0].ma_mis, '00123', 'mã MIS giữ số 0 đầu (chữ)');
    // Giao CN01 cho Mai Phương
    await trang.click('#mnsTabs [data-tab="cn"]');
    await trang.click('.mns-the:has-text("Tây Hòa") [data-act="giao"]');
    await trang.fill('.mns-lop [data-loc="mnsDsGiao"]', 'mai phuong');
    dung(!(await trang.isVisible('.mns-lop #mnsDsGiao label:has-text("Hoà Văn Tâm")')), 'ô tìm không dấu lọc được');
    await trang.check('.mns-lop input[name="mnsNv"][value="NS0002"]');
    await trang.click('#mnsLuuGiao');
    await trang.waitForFunction(() => /Mai Phương/.test(document.querySelector('.mns-the').textContent), null, { timeout: 8000 });
    // Đổi sang Hoà → hỏi thay thế → đồng ý
    await trang.click('.mns-the:has-text("Tây Hòa") [data-act="giao"]');
    await trang.check('.mns-lop input[name="mnsNv"][value="NS0001"]');
    let hoi = '';
    trang.once('dialog', d => { hoi = d.message(); d.accept(); });
    await trang.click('#mnsLuuGiao');
    await trang.waitForFunction(() => /Hoà Văn Tâm/.test(document.querySelector('.mns-the').textContent), null, { timeout: 8000 });
    dung(/Thay Mai Phương bằng Hoà Văn Tâm/.test(hoi), 'hỏi thay thế: ' + hoi);
    bang(m.sql(`SELECT COUNT(*) n FROM phan_cong_dv WHERE don_vi='CN01' AND vai='quan_ly' AND ket_thuc_luc IS NULL`)[0].n, 1, 'D1 đúng 1 quản lý');
    // Đặt vắng không ai trực
    await trang.click('.mns-the:has-text("Tây Hòa") [data-act="vang"]');
    await trang.check('.mns-lop input[name="mnsKieu"][value="vh"]');
    await trang.click('#mnsLuuVang');
    await trang.waitForSelector('.mns-the:has-text("Tây Hòa") .mns-chip.cam:has-text("Vắng")', { timeout: 8000 });
    dung(/admin/.test(await trang.textContent('.mns-the:has-text("Tây Hòa")')), 'chưa có vùng → ghi rõ admin lo: ' + await trang.textContent('.mns-the:has-text("Tây Hòa")'));
    await trang.waitForTimeout(700);   // chờ hiệu ứng hiện thẻ xong rồi mới chụp
    await trang.screenshot({ path: join(ANH_CHUP, '50-nhan-su-chi-nhanh.png') });
    await trang.click('#mnsTabs [data-tab="ls"]');
    await trang.waitForSelector('.mns-ls', { timeout: 8000 });
    dung(/Bàn giao cho Hoà Văn Tâm/.test(await trang.textContent('.mns-ls')), 'lịch sử ghi bàn giao');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
    // Điện thoại 360px không tràn
    await trang.setViewportSize({ width: 360, height: 780 }); await trang.click('#mnsTabs [data-tab="cn"]'); await trang.waitForTimeout(300);
    bang(await tranNgang(trang), 0, 'Nhân sự không tràn ngang 360px');
    await trang.screenshot({ path: join(ANH_CHUP, '51-nhan-su-dien-thoai.png') });
  } finally { await trinh.close(); }
  // Mai Phương quản 2 chi nhánh (CN02 giao qua máy chủ) → vào thẳng Bảo trì, form báo có ô chọn chi nhánh
  const nv = m.sql(`SELECT ma FROM nhan_vien WHERE username='maiph'`)[0].ma;
  dung((await m.goi('ns_giao_ql', { chiNhanhId: 'CN02', maNv: nv }, admin)).ok);
  dung((await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: '2099-01-01', den: '2099-01-02', maNvTruc: nv }, admin)).ok || true);
  const b = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    dung((await m.goi('ns_giao_ql', { chiNhanhId: 'CN01', maNv: nv, thayThe: true }, admin)).ok, 'giao lại CN01');
    await dangNhapUI(b.trang, 'maiph');
    await b.trang.waitForFunction(() => document.querySelector('.tab[data-t="baotri"]').getAttribute('aria-selected') === 'true', null, { timeout: 8000 });
    dung(!(await b.trang.isVisible('.tab[data-t="nhansu"]')), 'quản lý không có tab Nhân sự');
    await b.trang.waitForSelector('#ctaBaoSuCo', { state: 'visible', timeout: 8000 });
    await b.trang.click('#ctaBaoSuCo');
    await b.trang.waitForSelector('#fldChiNhanhSuCo', { state: 'visible', timeout: 8000 });
    const cn = await b.trang.$$eval('#scChiNhanh option', o => o.map(x => x.value).filter(Boolean).sort());
    bang(cn.join(','), 'CN01,CN02', 'chọn được đúng 2 chi nhánh đang quản');
    await b.trang.screenshot({ path: join(ANH_CHUP, '52-quan-ly-theo-nguoi-bao-su-co.png') });
    bang(b.loiJS.length, 0, 'lỗi JS: ' + b.loiJS.join(' | '));
    await b.trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(b.trang, 'ql01');
    dung(!(await b.trang.isVisible('.tab[data-t="nhansu"]')), 'tài khoản chi nhánh không có tab Nhân sự');
    dung(await b.trang.isVisible('.tab[data-t="baotri"]'), 'tài khoản chi nhánh vẫn có Bảo trì');
  } finally { await b.trinh.close(); }
});

kb('Nhân sự: nhập danh sách từ Excel trên giao diện (sheet ẩn và SĐT không gửi đi, xem trước, chọn chỗ chưa rõ, lưu); thêm phó; tab Vùng & phòng ban; chi nhánh Sleepbox vẫn còn trong app sau khi lưu; 360px không tràn', async () => {
  if (!process.env.XLSX_BUNDLE) return console.log('     (bỏ qua: chưa đặt XLSX_BUNDLE)');
  const { createRequire } = await import('node:module');
  const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
  const m = await taoMoiTruong();
  const nau = { v: 'Mới Nâu', t: 's', s: { fill: { patternType: 'solid', fgColor: { rgb: 'E6B8AF' } } } };
  const ws = XL.utils.aoa_to_sheet([['THÔNG TIN LIÊN HỆ'], ['STT', 'Chi nhánh', 'Nhân viên', 'Bộ phận', 'Chức vụ', 'Người quản lý', 'SĐT'],
    [1, 'Boom - Văn Phòng', 'Sếp Tổng', 'BOD', 'CEO', '', '0911111111'], [2, 'Boom - Văn Phòng', 'Vùng Một', 'Vận hành', 'Quản lý vùng', 'Sếp Tổng', '0911111111'],
    [3, 'Boom Music Box - Tây Hoà', 'Mai Phương', 'Cửa hàng', 'Quản lý cửa hàng', 'Vùng Một', '0911111111'],
    [4, 'Boom Music Box - Đường Lạ', 'Cũ Trắng', 'Cửa hàng', 'Quản lý cửa hàng', 'Vùng Một', '0911111111'], [5, '', nau, 'Cửa hàng', 'Quản lý cửa hàng', 'Vùng Một', '0911111111']]);
  ws['!merges'] = [{ s: { r: 5, c: 1 }, e: { r: 6, c: 1 } }];
  const wb = XL.utils.book_new();
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Chi nhánh', 'Nhân viên', 'Năm sinh'], ['Tây Hòa', 'SHEET ẨN', '1990']]), 'An');
  XL.utils.book_append_sheet(wb, ws, 'Liên hệ');
  wb.Workbook = { Sheets: [{ Hidden: 1 }, { Hidden: 0 }] };
  const file = { name: 'nhan-su.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(XL.write(wb, { type: 'buffer', bookType: 'xlsx' })) };
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  const guiDi = []; trang.on('request', r => { const p = r.postData() || ''; if (p.includes('ns_nhap')) guiDi.push(p); });
  try {
    await dangNhapUI(trang, 'admin');
    await trang.click('#sideNhanSu');
    await trang.waitForSelector('.mns-the', { timeout: 8000 });
    await trang.click('[data-act="nhap"]');
    await trang.setInputFiles('#mnsFile', file);
    await trang.waitForSelector('.mns-canchon', { timeout: 15000 });
    dung(await trang.isDisabled('#mnsLuuNhap'), 'chưa chọn đủ thì chưa lưu được');
    await trang.fill('.mns-canchon [data-locsel]', 'nguyen van tang');
    bang(await trang.$$eval('.mns-canchon select option', o => o.map(x => x.value).join()), ',CN02', 'ô tìm lọc không dấu');
    await trang.selectOption('.mns-canchon select', 'CN02');
    await trang.click('#mnsApDung');
    await trang.waitForSelector('.mns-canchon select[data-loai="vai"]', { timeout: 8000 });
    bang(await trang.$$eval('.mns-canchon select[data-loai="vai"]', o => o.map(x => x.value).join()), 'bo,quan_ly', 'tô màu = quản lý mới (gợi ý sẵn)');
    await trang.setViewportSize({ width: 360, height: 780 }); await trang.waitForTimeout(400);
    bang(await tranNgang(trang), 0, 'màn nhập không tràn ngang 360px');
    bang(await trang.evaluate(() => { const t = document.querySelector('.mns-tam'); return t.scrollWidth - t.clientWidth; }), 0, 'hộp nhập không cuộn ngang');
    await trang.screenshot({ path: join(ANH_CHUP, '53-nhap-nhan-su-dien-thoai.png') });
    await trang.setViewportSize({ width: 1280, height: 900 }); await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '54-nhap-nhan-su.png') });
    await trang.click('#mnsApDung');
    await trang.waitForFunction(() => { const n = document.querySelector('#mnsLuuNhap'); return n && !n.disabled; }, null, { timeout: 8000 });
    bang(m.sql('SELECT COUNT(*) n FROM nhan_vien')[0].n, 0, 'chưa bấm Lưu thì chưa ghi');
    await trang.click('#mnsLuuNhap');
    await trang.waitForFunction(() => /Mới Nâu/.test(document.querySelector('#mnsNoi').textContent), null, { timeout: 8000 });
    bang(m.sql('SELECT COUNT(*) n FROM nhan_vien')[0].n, 4);
    dung(guiDi.length >= 3 && !guiDi.some(p => /0911111111|SHEET ẨN|1990/.test(p)), 'SĐT và sheet ẩn không rời máy');
    // Thêm phó
    await trang.click('.mns-the:has-text("Tây Hòa") [data-act="pho"]');
    await trang.check('.mns-lop label:has-text("Mới Nâu") input');
    await trang.click('#mnsLuuPho');
    await trang.waitForSelector('.mns-the:has-text("Tây Hòa") .mns-dong:has-text("Phó") >> text=Mới Nâu', { timeout: 8000 });
    await trang.click('#mnsTabs [data-tab="vung"]');
    dung(/Vùng 1/.test(await trang.textContent('#mnsNoi')) && /Phòng ban/.test(await trang.textContent('#mnsNoi')), 'có vùng + phòng ban');
    await trang.waitForTimeout(600); await trang.screenshot({ path: join(ANH_CHUP, '55-vung-phong-ban.png') });
    await trang.click('#mnsTabs [data-tab="nv"]'); await trang.waitForTimeout(500);
    await trang.screenshot({ path: join(ANH_CHUP, '56-nhan-vien.png') });
    // Sleepbox: lưu trên form Chi nhánh → danh sách chọn trong app vẫn đủ
    await trang.evaluate(async () => { openThemChiNhanh(); $('cnName').value = 'Ngủ Thử'; $('cnAddress').value = '1 Đường A'; $('cnMoHinh').value = 'sleepbox'; await submitChiNhanh(); });
    dung(await trang.evaluate(() => BRANCHES.some(b => b.name === 'Ngủ Thử' && b.moHinh === 'sleepbox')), 'app vẫn có Sleepbox sau khi lưu');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

/* ─── Marketing (23/12/2026): chỉ MÃ GIẢ ─── */
kb('Marketing · trưởng phòng: tạo chương trình mẫu 9 ô, nhập kho từ file (cột Mã ô), bật chạy, báo cáo + xuất Excel, đối soát file iPOS, banner trang chủ, cấp quyền trong phòng; Back đóng lớp phủ; 390px không tràn; quản lý chỉ thấy Báo cáo/Kho mã', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  for (const u of ['mkttp', 'mktnv']) dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: u === 'mkttp' ? 'Trưởng phòng MKT' : 'Nhân viên MKT', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok, 'tạo ' + u);
  for (const q of ['PHAN_QUYEN', 'XEM', 'SOAN', 'BAT_TAT', 'KHO_MA', 'DOISOAT', 'BAOCAO', 'XUAT'])
    dung((await m.goi('quyen_cap', { taikhoan: 'mkttp', quyen: 'MARKETING.' + q, phamVi: 'TATCA' }, admin)).ok, 'cấp ' + q);
  const cong = async (action, body, ip) => (await m.worker.fetch(new Request('https://bmb-test.local/', { method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8', 'CF-Connecting-IP': ip || '10.9.9.9' }, body: JSON.stringify({ action, ...body }) }), m.env, { waitUntil: () => {} })).json();
  const ngay = c => new Date(Date.now() + 7 * 3600e3 + c * 864e5).toISOString().slice(0, 10);
  const csv = (ten, dong) => ({ name: ten, mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + dong.map(r => r.join(',')).join('\n'), 'utf-8') });
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'mkttp');
    await trang.waitForSelector('#mod_marketing .mmk-hero', { state: 'visible', timeout: 10000 });
    dung(await trang.isVisible('#sideMarketing') || await trang.isVisible('.tab[data-t="marketing"]'), 'có lối vào Marketing (thanh bên hoặc tab)');
    const tabs = await trang.$$eval('.mmk-tabs [data-tab]', d => d.map(x => x.dataset.tab).join(','));
    bang(tabs, 'ct,menu,kho,bc,ds,tc,pq,ls', 'trưởng phòng đủ thẻ');
    // Chưa có chương trình: Kho mã hướng dẫn + nút sang tạo chương trình
    await trang.click('.mmk-tabs [data-tab="kho"]');
    await trang.waitForSelector('[data-sang-ct]', { timeout: 5000 });
    dung(/Bước 1: tạo chương trình/.test(await trang.textContent('#mmkNoi')), 'Kho mã trống có hướng dẫn');
    await trang.click('[data-sang-ct]');
    await trang.waitForSelector('.mmk-lop #mmkO .mmk-o-dong', { timeout: 5000 });
    dung(await trang.isVisible('.mmk-tabs [data-tab="ct"].on'), 'nút đưa sang thẻ Chương trình');
    await trang.click('.mmk-lop .mmk-dau button'); await trang.waitForSelector('.mmk-lop', { state: 'detached', timeout: 3000 });
    // Tạo chương trình từ mẫu
    await trang.click('#mmkTao');
    await trang.waitForSelector('.mmk-lop #mmkO .mmk-o-dong');
    bang(await trang.$$eval('.mmk-lop .mmk-o-dong', d => d.length), 9, 'mẫu 9 ô');
    // Back của điện thoại đóng lớp phủ trước, vẫn ở Marketing
    await trang.goBack(); await trang.waitForSelector('.mmk-lop', { state: 'detached', timeout: 5000 });
    dung(await trang.isVisible('#mod_marketing'), 'Back chỉ đóng lớp phủ');
    await trang.click('#mmkTao');
    await trang.waitForSelector('.mmk-lop #mmkLuu');
    await trang.fill('#mmkTheLe', 'Thể lệ thử');
    await trang.click('#mmkLuu');
    await trang.waitForSelector('.mmk-the:has-text("Xoay lộc đón Tết 2027")', { timeout: 8000 });
    const ct = m.sql(`SELECT ma, slug FROM mk_chuong_trinh`)[0];
    bang(m.sql(`SELECT COUNT(*) n FROM mk_quyen_loi WHERE ct_ma='${ct.ma}'`)[0].n, 9, 'D1 9 ô');
    // Kho mã: nhập cả file theo cột "Mã ô" (mã giả), có 1 dòng lỗi + 1 dòng trùng
    await trang.click('.mmk-tabs [data-tab="kho"]');
    await trang.waitForSelector('#mmkNhapCaFile', { timeout: 8000 });
    await trang.click('#mmkNhapCaFile');
    await trang.setInputFiles('#mmkNhapFile', csv('kho-ma-gia.csv', [['Mã ô', 'Mã khuyến mãi', 'Ngày bắt đầu', 'Ngày kết thúc'],
      ...['GIA10A01', 'GIA10A02', 'GIA10A03'].map(x => ['O04', x, ngay(-1), ngay(30)]), ['O04', 'GIA10A03', ngay(-1), ngay(30)],
      ...['GIA40B01', 'GIA40B02', 'GIA40B03'].map(x => ['O05', x, ngay(-1), ngay(30)]), ['O05', 'A!', ngay(-1), ngay(30)]]));
    await trang.click('#mmkNhapKiem');
    await trang.waitForFunction(() => /Nhập 6 mã/.test(document.querySelector('#mmkNhapGhi').textContent), null, { timeout: 8000 });
    dung(/Trùng trong file/.test(await trang.textContent('#mmkNhapKq')) || /lỗi <b>1/.test(await trang.innerHTML('#mmkNhapKq')), 'xem trước báo dòng trùng/lỗi');
    bang(m.sql(`SELECT COUNT(*) n FROM mk_ma`)[0].n, 0, 'Kiểm tra chưa ghi gì');
    trang.once('dialog', d => d.accept());
    await trang.click('#mmkNhapGhi');
    await trang.waitForFunction(() => /Đã nhập/.test(document.querySelector('#mmkNhapGhi') ? document.querySelector('#mmkNhapGhi').textContent : 'Đã nhập'), null, { timeout: 8000 });
    bang(m.sql(`SELECT COUNT(*) n FROM mk_ma WHERE trang_thai='chua_cap'`)[0].n, 6, 'D1 có 6 mã giả');
    await trang.click('.mmk-lop .mmk-dau button');
    // File mẫu Excel: tải ở hộp "Nhập mã" của ô O06, điền 2 mã (có số 0 đầu), nhập lại → đúng 2 mã, sheet Hướng dẫn bị bỏ qua
    if (process.env.XLSX_BUNDLE) {
      await trang.waitForSelector('[data-nhap="O06"]', { timeout: 8000 });
      await trang.click('[data-nhap="O06"]');
      const [dlm] = await Promise.all([trang.waitForEvent('download', { timeout: 15000 }), trang.click('#mmkNhapMau')]);
      dung(/^Mau_nhap_ma_O06_/.test(dlm.suggestedFilename()), 'tên file mẫu: ' + dlm.suggestedFilename());
      const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
      const wbm = XL.read(readFileSync(await dlm.path()), { cellStyles: true });
      bang(wbm.SheetNames.join('|'), 'Mã voucher|Hướng dẫn|Danh sách ô', 'sheet file mẫu kho');
      const wsm = wbm.Sheets['Mã voucher'];
      bang(XL.utils.sheet_to_json(wsm, { header: 1 })[0].join('|'), 'Mã ô|Mã khuyến mãi|Ngày bắt đầu|Ngày kết thúc|Mã chương trình|Tên chương trình', 'cột file mẫu kho');
      bang(wsm.B2 && wsm.B2.z, '@', 'cột mã để dạng chữ');
      dung(XL.utils.sheet_to_json(wbm.Sheets['Danh sách ô'], { header: 1 }).some(r => r[0] === 'O06'), 'danh sách ô có O06');
      XL.utils.sheet_add_aoa(wsm, [['', '0012345', ngay(-1), ngay(30)], ['', 'GIA20C02', ngay(-1), ngay(30)]], { origin: 'A2' });
      const buf = XL.write(wbm, { type: 'buffer', bookType: 'xlsx' });
      await trang.setInputFiles('#mmkNhapFile', { name: 'mau-da-dien.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: buf });
      await trang.click('#mmkNhapKiem');
      await trang.waitForFunction(() => /Nhập 2 mã/.test(document.querySelector('#mmkNhapGhi').textContent), null, { timeout: 8000 });
      dung(/lỗi <b>0<\/b>/.test(await trang.innerHTML('#mmkNhapKq')), 'file mẫu không sinh dòng lỗi (sheet Hướng dẫn được bỏ qua)');
      trang.once('dialog', d => d.accept());
      await trang.click('#mmkNhapGhi');
      await trang.waitForFunction(() => !document.querySelector('#mmkNhapGhi') || /Đã nhập/.test(document.querySelector('#mmkNhapGhi').textContent), null, { timeout: 8000 });
      bang(m.sql(`SELECT ma FROM mk_ma WHERE ma='0012345'`).length, 1, 'mã có số 0 đầu giữ nguyên');
      bang(m.sql(`SELECT COUNT(*) n FROM mk_ma`)[0].n, 8, 'D1 thêm đúng 2 mã từ file mẫu');
      await trang.click('.mmk-lop .mmk-dau button');
    } else console.log('     (bỏ qua file mẫu: chưa đặt XLSX_BUNDLE)');
    // Bật chạy
    await trang.click('.mmk-tabs [data-tab="ct"]');
    trang.once('dialog', d => d.accept());
    await trang.click('[data-tt="dang_chay"]');
    await trang.waitForSelector('.mmk-nhan:has-text("Đang chạy")', { timeout: 8000 });
    // Khách quay (trang công khai) 5 lượt ở 2 chi nhánh
    for (let i = 0; i < 5; i++) { const r = await cong('mk_quay', { ct: ct.slug, chiNhanhId: i < 3 ? 'CN01' : 'CN02', thietBi: 'may-thu-' + i }, '10.1.1.' + i); dung(r.ok, 'quay: ' + r.error); }
    // Quay thử (mô phỏng)
    await trang.click('[data-thu]'); await trang.waitForSelector('.mmk-lop .mmk-o-kq', { timeout: 8000 });
    bang(await trang.$$eval('.mmk-lop .mmk-o-kq', d => d.length), 9, 'quay thử 9 dòng');
    await trang.screenshot({ path: join(ANH_CHUP, '60-marketing-quay-thu.png') });
    await trang.click('.mmk-lop .mmk-dau button');
    await trang.screenshot({ path: join(ANH_CHUP, '61-marketing-chuong-trinh.png') });
    // Báo cáo
    await trang.click('.mmk-tabs [data-tab="bc"]');
    await trang.waitForSelector('.mmk-tile', { timeout: 8000 });
    dung(/5\s*lượt tham gia/.test((await trang.textContent('.mmk-tile')).replace(/\s+/g, ' ')), 'báo cáo 5 lượt: ' + await trang.textContent('.mmk-tile'));
    await trang.waitForTimeout(700);
    await trang.screenshot({ path: join(ANH_CHUP, '62-marketing-bao-cao.png'), fullPage: true });
    if (process.env.XLSX_BUNDLE) {
      const [tai] = await Promise.all([trang.waitForEvent('download', { timeout: 15000 }), trang.click('#mmkBcXuat')]);
      const XL = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
      const wb = XL.read(readFileSync(await tai.path()));
      bang(wb.SheetNames.join('|'), 'Tổng hợp|Theo ngày|Theo chi nhánh|Theo ô|Chi tiết lượt', 'sheet Excel');
      bang(XL.utils.sheet_to_json(wb.Sheets['Chi tiết lượt']).length, 5, '5 dòng chi tiết');
    } else console.log('     (bỏ qua xuất Excel: chưa đặt XLSX_BUNDLE)');
    // Đối soát: 1 mã đã cấp + 1 mã lạ
    const daCap = m.sql(`SELECT ma FROM mk_ma WHERE trang_thai='da_cap' LIMIT 1`);
    if (process.env.XLSX_BUNDLE && daCap.length) {
      await trang.click('.mmk-tabs [data-tab="ds"]');
      await trang.waitForSelector('#mmkDsMau', { timeout: 8000 });
      const [dld] = await Promise.all([trang.waitForEvent('download', { timeout: 15000 }), trang.click('#mmkDsMau')]);
      const XL2 = createRequire(import.meta.url)(process.env.XLSX_BUNDLE.replace(/xlsx\.bundle\.js$/, '../'));
      const wbd = XL2.read(readFileSync(await dld.path()));
      bang(wbd.SheetNames.join('|'), 'Mã đã dùng|Hướng dẫn|Danh sách chi nhánh', 'sheet file mẫu đối soát');
      bang(XL2.utils.sheet_to_json(wbd.Sheets['Mã đã dùng'], { header: 1 })[0].join('|'), 'Mã voucher|Ngày sử dụng|Chi nhánh|Số hóa đơn', 'cột file mẫu đối soát');
      dung(XL2.utils.sheet_to_json(wbd.Sheets['Danh sách chi nhánh'], { header: 1 }).length > 1, 'có danh sách chi nhánh');
      await trang.setInputFiles('#mmkDsFile', csv('ipos-da-dung.csv', [['Mã voucher', 'Ngày sử dụng', 'Cửa hàng', 'Số hóa đơn'], [daCap[0].ma, ngay(0), 'Tây Hòa', 'HD001'], ['KHONGCO99', ngay(0), 'Tây Hòa', 'HD002']]));
      await trang.waitForSelector('#mmkDsKiem', { timeout: 8000 });
      await trang.click('#mmkDsKiem');
      await trang.waitForSelector('#mmkDsKq .mmk-tile', { timeout: 8000 });
      trang.once('dialog', d => d.accept());
      await trang.click('#mmkDsGhi');
      await trang.waitForSelector('#mmkDsLs .mmk-ls', { timeout: 8000 });
      bang(m.sql(`SELECT COUNT(*) n FROM mk_ma WHERE trang_thai='da_dung'`)[0].n, 1, 'D1 1 mã đã dùng');
      await trang.waitForTimeout(700);
      await trang.screenshot({ path: join(ANH_CHUP, '63-marketing-doi-soat.png'), fullPage: true });
    }
    // Banner trang chủ
    await trang.click('.mmk-tabs [data-tab="tc"]');
    await trang.check('#mmkBnBat');
    await trang.click('#mmkBnLuu');
    await trang.waitForFunction(() => document.querySelector('.mmk-tabs [data-tab="tc"]') && !document.querySelector('#mmkBnXem .mmk-canh'), null, { timeout: 8000 });
    bang(m.sql(`SELECT gia_tri FROM cai_dat WHERE khoa='mk_bn_bat'`)[0].gia_tri, 'Y', 'D1 bật banner');
    // Phân quyền trong phòng
    await trang.click('.mmk-tabs [data-tab="pq"]');
    await trang.waitForSelector('[data-oc="mmkPqTk"] .mmk-oc-nut', { timeout: 8000 });
    await trang.click('[data-oc="mmkPqTk"] .mmk-oc-nut');
    await trang.fill('[data-oc="mmkPqTk"] input[type=search]', 'nhan vien mkt');   // ô chọn tài khoản có tìm, không dấu
    bang(await trang.$$eval('[data-oc="mmkPqTk"] .mmk-oc-ds button', d => d.length), 1, 'tìm ra đúng 1 tài khoản');
    await trang.press('[data-oc="mmkPqTk"] input[type=search]', 'Enter');
    bang(await trang.$eval('#mmkPqTk', e => e.value), 'mktnv', 'chọn đúng tài khoản');
    await trang.selectOption('#mmkPqBo', 'nhan_vien');
    await trang.click('#mmkPqCap');
    await trang.waitForSelector('.mmk-the:has-text("Nhân viên MKT")', { timeout: 8000 });
    bang(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='mktnv' AND quyen LIKE 'MARKETING.%' AND thu_hoi_luc IS NULL`)[0].n, 3, 'D1 cấp 3 quyền');
    await trang.click('.mmk-tabs [data-tab="ls"]');
    await trang.waitForSelector('.mmk-ls', { timeout: 8000 });
    dung(/Nhập 3 mã vào ô O04/.test(await trang.textContent('.mmk-ls')), 'lịch sử có nhập kho');
    dung(await trang.$eval('.mmk-ls.mmk-cuon-dai', e => getComputedStyle(e).overflowY === 'auto'), 'lịch sử cuộn trong khung, không kéo dài trang');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
    // 390px: mọi thẻ không tràn
    await trang.setViewportSize({ width: 390, height: 844 });
    for (const t of ['ct', 'kho', 'bc', 'tc', 'pq', 'ls']) {
      await trang.click('.mmk-tabs [data-tab="' + t + '"]'); await trang.waitForTimeout(500);
      bang(await tranNgang(trang), 0, 'thẻ ' + t + ' không tràn ngang 390px');
    }
    await trang.click('.mmk-tabs [data-tab="ct"]'); await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '64-marketing-dien-thoai.png') });
    await trang.click('[data-sua]'); await trang.waitForSelector('.mmk-lop .mmk-o-dong'); await trang.waitForTimeout(400);
    bang(await tranNgang(trang), 0, 'màn sửa không tràn 390px');
    await trang.click('#mmkTu_vn'); await trang.keyboard.type('5/1/2027 08:30'); await trang.press('#mmkTu_vn', 'Tab');
    bang(await trang.inputValue('#mmkTu'), '2027-01-05T08:30', 'ngày giờ gõ kiểu Việt Nam'); bang(await trang.inputValue('#mmkTu_vn'), '05/01/2027 08:30');
    await trang.fill('#mmkDen', '2027-02-10T23:59'); bang(await trang.inputValue('#mmkDen_vn'), '10/02/2027 23:59');
    await trang.screenshot({ path: join(ANH_CHUP, '65-marketing-sua-dien-thoai.png') });
  } finally { await trinh.close(); }
  // Quản lý chi nhánh: chỉ Kho mã (tra) + Báo cáo chi nhánh mình; kỹ thuật không có Marketing
  const b = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(b.trang, 'ql01');
    dung(await b.trang.isVisible('.tab[data-t="marketing"]'), 'quản lý thấy tab Marketing');
    await b.trang.click('.tab[data-t="marketing"]');
    await b.trang.waitForSelector('#mod_marketing .mmk-tabs [data-tab]', { timeout: 10000 });
    bang(await b.trang.$$eval('.mmk-tabs [data-tab]', d => d.map(x => x.dataset.tab).join(',')), 'kho,bc', 'quản lý chỉ Kho mã + Báo cáo');
    await b.trang.click('.mmk-tabs [data-tab="bc"]');
    await b.trang.waitForSelector('.mmk-tile', { timeout: 8000 });
    dung(/3\s*lượt tham gia/.test((await b.trang.textContent('.mmk-tile')).replace(/\s+/g, ' ')), 'quản lý CN01 thấy 3 lượt');
    bang(b.loiJS.length, 0, 'lỗi JS: ' + b.loiJS.join(' | '));
    await b.trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(b.trang, 'kt1');
    dung(!(await b.trang.isVisible('.tab[data-t="marketing"]')), 'kỹ thuật không có Marketing');
  } finally { await b.trinh.close(); }
});

kb('Marketing · trang khách game/: chọn chi nhánh, quay → bánh xe dừng đúng ô máy chủ chọn, thẻ voucher hiện đúng mã giả đã cấp; hết lượt chỉ còn Xem lại thẻ lộc (cả khi tải lại); tạm dừng thì báo; 390px không tràn', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  dung((await m.goi('taikhoan_them', { taikhoan: 'mkttp', hoten: 'Trưởng phòng MKT', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  for (const q of ['XEM', 'SOAN', 'BAT_TAT', 'KHO_MA']) dung((await m.goi('quyen_cap', { taikhoan: 'mkttp', quyen: 'MARKETING.' + q, phamVi: 'TATCA' }, admin)).ok);
  const tp = await m.dangNhap('mkttp');
  const ten = ['Lộc về may mắn', 'Lộc về đúng nhịp', 'Tặng 2 xu gắp gấu', 'Giảm 10K', 'Giảm 40K', 'Giảm 20K', 'Tặng 1 nước ngọt', 'Tặng 10 xu gắp gấu', 'Giảm 10%'];
  const o = ten.map((t, i) => ({ maO: 'O0' + (i + 1), ten: t, tenDayDu: t, dieuKien: i === 4 ? 'Hóa đơn từ 180.000đ' : '', loai: i < 2 ? 'loi_chuc' : 'voucher', tyLe: i === 4 ? 1 : 0 }));
  const r = await m.goi('mk_ct_luu', { ten: 'Xoay lộc đón Tết 2027', slug: 'xoay-loc-tet-2027', luotSo: 1, luotChuKy: 'ngay', hanNgay: 7, phamVi: 'TATCA', luotIpGio: 1000, o, theLe: 'Mỗi máy 1 lượt/ngày.' }, tp);
  dung(r.ok, 'tạo chương trình: ' + r.error);
  const den = new Date(Date.now() + 7 * 3600e3 + 30 * 864e5).toISOString().slice(0, 10);
  dung((await m.goi('mk_kho_nhap', { ct: r.ma, maO: 'O05', tenFile: 'gia.csv', rows: ['GIA40X01', 'GIA40X02'].map(ma => ({ ma, den })), xacNhan: true }, tp)).ok, 'nhập mã giả');
  dung((await m.goi('mk_ct_trang_thai', { ma: r.ma, trangThai: 'dang_chay' }, tp)).ok, 'bật');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await trang.goto('https://bmb.test/game/index.html?ct=xoay-loc-tet-2027');
    await trang.waitForSelector('#quay', { timeout: 10000 });
    bang(await trang.$$eval('#banh path', d => d.length), 9, 'bánh xe 9 ô');
    await trang.click('#quay', { force: true });   // nút có nhịp đập liên tục → không bao giờ 'đứng yên'
    dung(/chọn chi nhánh/i.test(await trang.textContent('#loi')), 'chưa chọn chi nhánh thì nhắc');
    // Ô chọn chi nhánh có tìm + danh sách cuộn (quy tắc chung 23/12/2026)
    await trang.waitForSelector('#lopCn.mo', { timeout: 3000 });
    const tongCn = await trang.$$eval('#dsCn button', d => d.length);
    await trang.fill('#timCn', 'tay hoa');
    dung(await trang.$$eval('#dsCn button', d => d.length) < tongCn, 'gõ tìm (không dấu) thì danh sách thu hẹp');
    dung(await trang.$eval('#dsCn', e => getComputedStyle(e).overflowY === 'auto'), 'danh sách chi nhánh cuộn trong khung');
    await trang.press('#timCn', 'Enter');
    await trang.waitForTimeout(300);
    bang(await trang.$eval('#cn', e => e.value), 'CN01', 'chọn được Tây Hòa');
    await trang.screenshot({ path: join(ANH_CHUP, '70-game-truoc-quay.png') });
    await trang.click('#quay', { force: true });   // nút có nhịp đập liên tục → không bao giờ 'đứng yên'
    await trang.waitForSelector('#lopThe.mo', { timeout: 12000 });
    const daCap = m.sql(`SELECT ma, cap_cn FROM mk_ma WHERE trang_thai='da_cap'`);
    bang(daCap.length, 1, '1 mã được cấp'); bang(daCap[0].cap_cn, 'CN01', 'cấp đúng chi nhánh');
    bang((await trang.textContent('#lopThe .o-ma b')).trim(), daCap[0].ma, 'thẻ hiện đúng mã máy chủ cấp');
    dung(/CHÚC MỪNG BẠN ĐÃ SĂN LỘC/i.test(await trang.textContent('#tdThe')), 'tiêu đề chúc mừng');
    // Bánh xe dừng đúng ô 5 (chỉ số 4) dưới kim
    const goc = await trang.evaluate(() => { const v = getComputedStyle(document.getElementById('banh')).transform.match(/matrix\(([^)]+)\)/)[1].split(',').map(Number); return (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360; });
    const kimTren = ((360 - goc) % 360);   // góc (theo bánh xe) đang nằm dưới kim
    const o5 = 4 * 40;
    dung(Math.abs(((kimTren - o5 + 540) % 360) - 180) < 20, 'kim chỉ đúng ô Giảm 40K, lệch ' + kimTren + ' so với ' + o5);
    await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '71-game-the-voucher.png') });
    await trang.click('#lopThe .nut[data-dong]');
    await trang.waitForSelector('#lopThe.mo', { state: 'detached', timeout: 3000 }).catch(() => {});
    dung(!(await trang.isVisible('#quay')), 'hết lượt: ẩn nút quay');
    dung(await trang.isVisible('#xemThe'), 'hết lượt: có Xem lại thẻ lộc');
    await trang.screenshot({ path: join(ANH_CHUP, '72-game-het-luot.png') });
    await trang.reload(); await trang.waitForSelector('#xemThe', { state: 'visible', timeout: 10000 });
    dung(!(await trang.isVisible('#quay')), 'tải lại vẫn hết lượt');
    await trang.click('#xemThe', { force: true });
    await trang.waitForSelector('#lopDs.mo', { timeout: 5000 });
    dung((await trang.textContent('#noiDs')).includes(daCap[0].ma), 'xem lại thẻ có mã');
    bang(await tranNgang(trang), 0, 'trang khách không tràn ngang 390px');
    await trang.goBack(); await trang.waitForTimeout(300);
    dung(!(await trang.isVisible('#lopDs.mo')), 'Back đóng thẻ');
    // Tạm dừng
    dung((await m.goi('mk_ct_trang_thai', { ma: r.ma, trangThai: 'tam_dung', lyDo: 'thử' }, tp)).ok);
    await trang.reload(); await trang.waitForSelector('.trang-thai h2', { timeout: 10000 });
    dung(/tạm nghỉ/.test(await trang.textContent('#noi')), 'tạm dừng thì báo tạm nghỉ');
    dung(!(await trang.$('#quay')), 'tạm dừng không có nút quay');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('Trang chủ index.html: banner Marketing tắt → giữ logo lớn như cũ; bật → banner thay chỗ logo, nút trỏ đúng trang trò chơi; có ảnh → dùng ảnh; 390px không tràn', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  dung((await m.goi('taikhoan_them', { taikhoan: 'mkttp', hoten: 'Trưởng phòng MKT', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'mkttp', quyen: 'MARKETING.SOAN', phamVi: 'TATCA' }, admin)).ok);
  const tp = await m.dangNhap('mkttp');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await trang.goto('https://bmb.test/index.html'); await trang.waitForTimeout(1500);
    dung(await trang.isVisible('.hero-logo'), 'chưa bật: logo lớn vẫn hiện');
    dung(!(await trang.isVisible('#heroBanner')), 'chưa bật: không có banner');
    const link = 'https://game.boommusicbox.vn/?ct=xoay-loc-tet-2027';
    dung((await m.goi('mk_banner_luu', { bat: true, tieuDe: 'Xoay lộc đón Tết 2027', phuDe: 'Quay miễn phí, nhận lộc đầu năm', nut: 'Quay ngay', link }, tp)).ok, 'bật banner');
    await trang.reload(); await trang.waitForSelector('#heroBanner .hb-nut', { state: 'visible', timeout: 8000 });
    dung(!(await trang.isVisible('.hero-logo')), 'bật: ẩn logo lớn');
    bang(await trang.getAttribute('#heroBanner a.hb-nut', 'href'), link, 'nút trỏ trang trò chơi');
    dung(/XOAY LỘC ĐÓN TẾT 2027/i.test(await trang.textContent('#heroBanner h2')), 'tiêu đề banner');
    bang(await tranNgang(trang), 0, 'trang chủ có banner không tràn 390px');
    dung(await trang.isVisible('#q'), 'ô tìm chi nhánh vẫn còn');
    await trang.waitForTimeout(900);
    await trang.screenshot({ path: join(ANH_CHUP, '73-trang-chu-banner.png') });
    // Có ảnh
    const anh = await taoAnhThu(trang);
    dung((await m.goi('mk_banner_luu', { bat: true, tieuDe: 'Xoay lộc', nut: 'Quay ngay', link, anh: 'data:image/jpeg;base64,' + anh.buffer.toString('base64') }, tp)).ok, 'lưu ảnh');
    await trang.reload(); await trang.waitForSelector('#heroBanner .hb-anh img', { state: 'visible', timeout: 8000 });
    dung(/\/anh\/mk\//.test(await trang.getAttribute('#heroBanner .hb-anh img', 'src')), 'ảnh lấy từ kho ảnh');
    // Tắt lại
    dung((await m.goi('mk_banner_luu', { bat: false, tieuDe: 'Xoay lộc', link }, tp)).ok);
    await trang.reload(); await trang.waitForTimeout(1500);
    dung(await trang.isVisible('.hero-logo'), 'tắt: logo lớn quay lại');
    dung(!(await trang.isVisible('#heroBanner')), 'tắt: không còn banner');
    const loiThat = loiJS.filter(e => !/L is not defined/.test(e));   // bản đồ Leaflet (CDN) bị chặn khi kiểm thử
    bang(loiThat.length, 0, 'lỗi JS: ' + loiThat.join(' | '));
  } finally { await trinh.close(); }
});

kb('Phân quyền (tick chọn) có nhóm "Marketing · Khuyến mãi" và bộ chọn nhanh Trưởng phòng Marketing: admin cấp cho tài khoản Nghiệp vụ → đủ 9 quyền, người đó thấy thẻ Marketing đủ mục', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  dung((await m.goi('taikhoan_them', { taikhoan: 'yenlt', hoten: 'Trưởng phòng MKT', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m);
  try {
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => diToi('cd:taikhoan'));
    await trang.waitForFunction(() => TAIKHOAN_LIST.some(u => u.taikhoan === 'yenlt'), null, { timeout: 10000 });
    await trang.evaluate(() => moPhanQuyen('yenlt'));
    await trang.waitForSelector('#mqyThan .mqy-nhom', { timeout: 10000 });
    dung(/Marketing · Khuyến mãi/.test(await trang.textContent('#mqyThan')), 'có nhóm Marketing đặt tên tiếng Việt');
    await trang.click('#mqyThan button.m:has-text("Trưởng phòng Marketing")');
    await trang.waitForTimeout(300);
    await trang.click('#mqyLuu');
    await trang.waitForFunction(() => /Đã lưu|đã lưu|Không có thay đổi|Chưa có thay đổi/.test(document.body.textContent), null, { timeout: 10000 }).catch(() => {});
    await trang.waitForTimeout(1200);
    bang(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='yenlt' AND quyen LIKE 'MARKETING.%' AND thu_hoi_luc IS NULL AND pham_vi='TATCA'`)[0].n, 9, 'D1 có đủ 9 quyền Marketing toàn chuỗi');
    await trang.screenshot({ path: join(ANH_CHUP, '74-phan-quyen-marketing.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
    await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
    await dangNhapUI(trang, 'yenlt');
    await trang.waitForSelector('#mod_marketing .mmk-tabs', { state: 'visible', timeout: 10000 });
    bang(await trang.$$eval('.mmk-tabs [data-tab]', d => d.map(x => x.dataset.tab).join(',')), 'ct,menu,kho,bc,ds,tc,pq,ls', 'đủ 8 mục');
  } finally { await trinh.close(); }
});

kb('Marketing · menu chi nhánh: trưởng phòng luôn có quyền, đăng ảnh + PDF tự tách trang, trang chủ thấy; ẩn/hiện; thay mới xoá menu cũ; nhân viên chỉ khi được cấp; admin bị chặn', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  for (const [tk, ten] of [['yenlt', 'Trưởng phòng MKT'], ['nvmkt', 'Nhân viên MKT']]) dung((await m.goi('taikhoan_them', { taikhoan: tk, hoten: ten, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  // chỉ có quyền chia quyền, KHÔNG được cấp MARKETING.MENU riêng
  dung((await m.goi('quyen_cap', { taikhoan: 'yenlt', quyen: 'MARKETING.PHAN_QUYEN', phamVi: 'TATCA' }, admin)).ok, 'admin cấp chia quyền');
  const tp = await m.dangNhap('yenlt', '1234'), nv = await m.dangNhap('nvmkt', '1234');
  bang((await m.goi('mk_menu_ds', {}, admin)).error, 'FORBIDDEN', 'admin không tự có quyền menu');
  bang((await m.goi('mk_menu_ds', {}, nv)).error, 'FORBIDDEN', 'nhân viên chưa được cấp');
  const ds = await m.goi('mk_menu_ds', {}, tp);
  dung(ds.ok && ds.data.length, 'trưởng phòng xem được');
  const cn = ds.data[0].id;
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 800 });
  try {
    await trang.setContent('<div style="height:900px;font:40px sans-serif">MENU TRANG 1</div><div style="page-break-before:always;font:40px sans-serif">MENU TRANG 2</div>');
    const pdf = await trang.pdf({ format: 'A4' });
    const png = await trang.screenshot();
    await dangNhapUI(trang, 'yenlt', '1234');
    await trang.waitForSelector('#mod_marketing .mmk-tabs [data-tab="menu"]', { timeout: 10000 });
    await trang.click('.mmk-tabs [data-tab="menu"]');
    await trang.click(`[data-mn="${cn}"]`);
    await trang.waitForSelector('.mmk-mn [data-viec="thay"]');
    await trang.setInputFiles('.mmk-mn input[type=file]', [{ name: 'menu.pdf', mimeType: 'application/pdf', buffer: pdf }, { name: 'trang3.png', mimeType: 'image/png', buffer: png }]);
    await trang.waitForSelector('.mmk-mn figure:nth-child(3)', { timeout: 30000 });
    await trang.screenshot({ path: join(ANH_CHUP, '80-menu-marketing.png') });
    bang(await trang.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'không tràn ngang');
    const cong = () => m.goi('mk_menu_xem', { cn }, tp);
    bang((await cong()).trang.length, 3, '2 trang PDF + 1 ảnh');
    bang(m.sql(`SELECT menu_trang_thai t FROM chi_nhanh WHERE id='${cn}'`)[0].t, 'hien');
    // ẩn rồi hiện
    await trang.click('.mmk-mn [data-viec="an"]');
    await trang.waitForSelector('.mmk-mn [data-viec="hien"]');
    bang(m.sql(`SELECT menu_trang_thai t FROM chi_nhanh WHERE id='${cn}'`)[0].t, 'an');
    await trang.click('.mmk-mn [data-viec="hien"]');
    await trang.waitForSelector('.mmk-mn [data-viec="an"]');
    // thay mới: còn đúng 1 trang
    trang.once('dialog', d => d.accept());
    await trang.setInputFiles('.mmk-mn input[type=file]', [{ name: 'moi.png', mimeType: 'image/png', buffer: png }]);
    await trang.waitForFunction(() => document.querySelectorAll('.mmk-mn figure').length === 1, null, { timeout: 20000 });
    bang(m.sql(`SELECT COUNT(*) n FROM chi_nhanh_anh WHERE chi_nhanh_id='${cn}'`)[0].n, 1, 'menu cũ đã xoá');
    // file hỏng: menu cũ giữ nguyên
    trang.once('dialog', d => d.accept());
    await trang.setInputFiles('.mmk-mn input[type=file]', [{ name: 'hong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('khong phai pdf') }]);
    await trang.waitForFunction(() => /menu cũ giữ nguyên/.test(document.querySelector('.mmk-mn-tien').textContent), null, { timeout: 20000 });
    bang((await cong()).trang.length, 1);
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
  // trưởng phòng giao cho nhân viên
  dung((await m.goi('mk_quyen_cap', { taikhoan: 'nvmkt', boQuyen: 'menu' }, tp)).ok, 'trưởng phòng cấp');
  dung((await m.goi('mk_menu_an_hien', { cn, hien: false }, nv)).ok, 'nhân viên được cấp thì làm được');
  // admin không đụng được ảnh menu qua khung chi nhánh
  const id = m.sql(`SELECT id FROM chi_nhanh_anh WHERE chi_nhanh_id='${cn}' LIMIT 1`)[0].id;
  bang((await m.goi('cnanh_xoa', { id }, admin)).error, 'NOT_FOUND');
});

/* ───────── Bảo trì tách khỏi admin (25/12/2026) ───────── */
kb('Bảo trì tách: nhóm menu cho admin; trưởng phòng vào Quản lý Bảo trì, sửa loại sự cố + thời hạn, cấp quyền nhân viên; admin chuyển giao; không tràn ngang điện thoại', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  for (const [u, ten] of [['truongbt', 'Trưởng Bảo Trì'], ['qc1', 'Nhân Viên QC']]) dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: ten, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  for (const q of ['XEM', 'BAO', 'XACNHAN', 'TIEPNHAN', 'DIEUPHOI', 'DONG', 'QUANTRI', 'PHAN_QUYEN'])
    dung((await m.goi('quyen_cap', { taikhoan: 'truongbt', quyen: 'BAOTRI.' + q, phamVi: 'TATCA' }, admin)).ok, q);
  const tr = await m.dangNhap('truongbt');
  await m.noiTG('truongbt', 5002);
  const a = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    const t = a.trang;
    t.on('dialog', d => d.accept());
    await dangNhapUI(t, 'truongbt');
    await t.waitForSelector('#tabBaoTriQL', { state: 'visible', timeout: 8000 });
    await t.click('#tabBaoTriQL');
    await t.waitForSelector('#mbqCap', { timeout: 8000 });
    bang(await tranNgang(t), 0, 'Quản lý Bảo trì không tràn ngang');
    await t.waitForTimeout(700);
    await t.screenshot({ path: join(ANH_CHUP, '60-ql-bao-tri-dt.png'), fullPage: true });
    await t.fill('#mbqTim', 'qc');
    await t.selectOption('#mbqTk', 'qc1');
    await t.click('#mbqCap');
    await t.waitForFunction(() => [...document.querySelectorAll('.mbq-nguoi')].some(n => /qc1/.test(n.textContent)), null, { timeout: 8000 });
    bang(m.sql("SELECT COUNT(*) n FROM quyen_cap WHERE username='qc1' AND thu_hoi_luc IS NULL")[0].n, 5);
    await t.click('#mbqLoai');
    await t.waitForSelector('#listLoaiSuCo', { state: 'visible' });
    dung(!(await t.isVisible('#cfgTelegramWrap')) && !(await t.isVisible('#slaM1TN')), 'chỉ hiện đúng thẻ Loại sự cố');
    const sang = () => t.$$eval('.tab[aria-selected="true"]', ds => ds.map(d => d.dataset.t).join());
    bang(await sang(), 'baotriql', 'trang con vẫn sáng QL Bảo trì, không sáng Tài khoản');
    dung(await t.isVisible('#veQLBT'), 'có nút quay về');
    await t.waitForTimeout(700);
    await t.screenshot({ path: join(ANH_CHUP, '60b-loai-su-co-dt.png') });
    await t.click('button[onclick="openThemLoaiSuCo()"]');
    await t.fill('#lscTen', 'Loại do trưởng phòng thêm');
    await t.click('button[onclick="chanBamKep(this,submitLoaiSuCo)"]');
    await t.waitForFunction(() => /Loại do trưởng phòng thêm/.test(document.querySelector('#listLoaiSuCo').textContent), null, { timeout: 8000 });
    await t.click('#veQLBT');
    await t.waitForSelector('#mbqSla', { state: 'visible' });
    dung(!(await t.isVisible('#veQLBT')), 'về tới trang mẹ thì hết nút quay về');
    await t.click('#mbqSla');
    await t.waitForSelector('#slaM1TN', { state: 'visible' });
    dung(!(await t.isVisible('#cfgYenLangTu')), 'giờ yên lặng là cài đặt chung, không hiện cho trưởng phòng');
    await t.fill('#slaM1TN', '45');
    await t.click('button[onclick="chanBamKep(this,luuSLA)"]');
    await t.waitForFunction(() => /Đã lưu ngưỡng SLA/.test(document.body.textContent), null, { timeout: 8000 });
    bang(m.sql("SELECT gia_tri v FROM cai_dat WHERE khoa='sla_m1_tiepnhan_phut'")[0].v, '45');
    bang(await tranNgang(t), 0, 'Thời hạn không tràn ngang');
    bang(await sang(), 'baotriql');
    await t.goBack();   // Back của điện thoại: về trang mẹ, không hỏi thoát
    await t.waitForSelector('#mbqBc', { state: 'visible' });
    bang(await sang(), 'baotriql');
    await t.click('#mbqBc');
    await t.waitForSelector('#veQLBT', { state: 'visible' });
    bang(await sang(), 'baocao', 'Báo cáo có tab riêng');
    await t.click('#veQLBT');
    await t.waitForSelector('#mbqBc', { state: 'visible' });
    await t.click('#tabBaoCao');
    dung(!(await t.isVisible('#veQLBT')), 'tự bấm tab Báo cáo thì không có nút quay về');
    await t.click('#tabCaiDat');
    bang(await sang(), 'caidat');
    dung(!(await t.isVisible('#veQLBT')), 'trang Tài khoản không có nút quay về');
    dung(!(await t.isVisible('#slaM1TN')) && !(await t.isVisible('#listLoaiSuCo')), 'trang Tài khoản không lẫn thẻ Bảo trì');
    bang(a.loiJS.length, 0, 'lỗi JS: ' + a.loiJS.join(' | '));
  } finally { await a.trinh.close(); }
  const b = await moTrinhDuyet(m);
  try {
    const t = b.trang;
    t.on('dialog', d => d.accept());
    await dangNhapUI(t, 'admin');
    for (const go of ['baotri', 'baocao', 'cd:loaisuco', 'cd:sla', 'baotriql']) dung(await t.isVisible(`#sideNav nav[aria-label="Bảo trì"] .nav-i[data-go="${go}"]`), 'nhóm Bảo trì có ' + go);
    await t.click('#sideBaoTriQL');
    await t.waitForSelector('#mbqChuyen:not([disabled])', { timeout: 8000 });
    await t.waitForTimeout(700);
    await t.screenshot({ path: join(ANH_CHUP, '61-ql-bao-tri-admin.png'), fullPage: true });
    await t.click('#mbqChuyen');
    await t.waitForFunction(() => /Đã chuyển giao: admin/.test(document.querySelector('#mbqPq').textContent), null, { timeout: 8000 });
    await t.click('#sideSla'); await t.waitForSelector('#slaM1TN', { state: 'visible' });
    dung(await t.isVisible('#slaM1TN'), 'admin vẫn sửa được thời hạn');
    dung(!(await t.isVisible('#veQLBT')), 'admin vào từ menu: không cần nút quay về');
    await t.click('#sideBaoTriQL');
    await t.click('#mbqSla');
    await t.waitForSelector('#veQLBT', { state: 'visible' });
    await t.click('#veQLBT');
    await t.waitForSelector('#mbqSla', { state: 'visible' });
    await t.click('#sideNav .nav-i[data-go="cd:quytac"]');
    dung(await t.isVisible('#cfgYenLangTu'), 'giờ yên lặng vẫn ở Quy tắc vận hành');
    await t.click('#sideNav .nav-i[data-go="baotri"]');
    await t.waitForTimeout(500);
    dung(!(await t.isVisible('#btnTaoSuCo')), 'admin không còn nút báo sự cố');
    await t.screenshot({ path: join(ANH_CHUP, '62-admin-sau-chuyen-giao.png') });
    bang(b.loiJS.length, 0, 'lỗi JS: ' + b.loiJS.join(' | '));
  } finally { await b.trinh.close(); }
});

/* ───────── Tab mở đầu = việc chính (25/12/2026) ───────── */
kb('Tab mở đầu theo việc chính: Bảo trì/QC → Sự cố dù có quyền lập thanh toán; kế toán → Thanh toán; Marketing → Marketing; admin → Tổng quan', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  const nguoi = {
    dieuphoi: [['BAOTRI.XEM', 'BAOTRI.TIEPNHAN', 'BAOTRI.DIEUPHOI', 'BAOTRI.DONG', 'THANHTOAN.TAO', 'THANHTOAN.NHU_CAU_QC'], 'baotri'],
    nvqc: [['BAOTRI.XEM', 'BAOTRI.BAO', 'THANHTOAN.TAO'], 'baotri'],
    ketoan: [['THANHTOAN.KT_THUCHI', 'THANHTOAN.CHI'], 'thanhtoan'],
    mkt: [['MARKETING.XEM', 'MARKETING.SOAN', 'THANHTOAN.TAO'], 'marketing'],
    muahang: [['THANHTOAN.TAO_MUA'], 'thanhtoan'],
    nhansu: [['NHANSU.PHANCONG'], 'nhansu'],
    chuaco: [[], 'caidat']
  };
  for (const [u, [quyen]] of Object.entries(nguoi)) {
    dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok, u);
    for (const q of quyen) dung((await m.goi('quyen_cap', { taikhoan: u, quyen: q, phamVi: 'TATCA' }, admin)).ok, u + ' ' + q);
  }
  for (const [u, [, tab]] of [...Object.entries(nguoi), ['admin', [[], 'tongquan']], ['ql01', [[], 'baotri']], ['kt1', [[], 'baotri']]]) {
    const a = await moTrinhDuyet(m, { width: 390, height: 844 });
    try {
      await dangNhapUI(a.trang, u);
      await a.trang.waitForTimeout(900);
      bang(await a.trang.getAttribute('.tab[aria-selected="true"]', 'data-t'), tab, u + ' mở đầu');
      bang(a.loiJS.length, 0, u + ' lỗi JS: ' + a.loiJS.join(' | '));
      bang(await a.trang.locator('#cardChuaQuyen').isVisible(), u === 'chuaco', u + ': thẻ "chưa được cấp quyền" chỉ hiện cho tài khoản không có quyền nào');
    } finally { await a.trinh.close(); }
  }
});


kb('Thanh toán · đề nghị trực tiếp (28/12): admin tick quyền + chọn hạng mục; người đó lập phiếu trên điện thoại; Mua hàng thêm hạng mục; phiếu thiếu tài khoản nhà cung cấp mở thẳng ô nhập', async () => {
  const m = await ttDuLieu();
  const admin = await m.dangNhap('admin'), ktt = await m.dangNhap('ktt');
  dung((await m.goi('taikhoan_them', { taikhoan: 'qlvung', hoten: 'Quản lý vùng thử', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  const hm = {};
  for (const [k, ten] of [['khach', 'Chi phí tiếp khách'], ['vt', 'Vật tư sửa chữa'], ['luong', 'Lương thử']]) { const r = await m.goi('tt_hm_luu', { ten }, ktt); dung(r.ok, r.error); hm[k] = r.ma; }
  const pc = await moTrinhDuyet(m);
  try {
    await dangNhapUI(pc.trang, 'admin');
    await pc.trang.evaluate(() => diToi('cd:taikhoan'));
    await pc.trang.waitForFunction(() => TAIKHOAN_LIST.some(u => u.taikhoan === 'qlvung'), null, { timeout: 10000 });
    await pc.trang.evaluate(() => moPhanQuyen('qlvung'));
    await pc.trang.waitForSelector('#mqyThan .mqy-nhom', { timeout: 10000 });
    await pc.trang.click('#mqyThan button.m:has-text("Đề nghị trực tiếp")');
    await pc.trang.waitForSelector('.mqy-hm');
    dung((await pc.trang.textContent('.mqy-hm')).includes('chưa lập được'));
    for (const k of ['khach', 'vt']) await pc.trang.check('.mqy-hm input[data-c="' + hm[k] + '"]');
    bang(await pc.trang.textContent('.mqy-hm-n'), '2');
    await pc.trang.$eval('.mqy-hm', e => e.scrollIntoView({ block: 'center' })); await pc.trang.waitForTimeout(400);
    await pc.trang.screenshot({ path: join(ANH_CHUP, '80-tt-giao-hang-muc.png') });
    await pc.trang.click('#mqyLuu');
    await pc.trang.waitForFunction(() => /Đã lưu phân quyền/.test(document.body.textContent), null, { timeout: 10000 });
    bang(m.sql("SELECT COUNT(*) n FROM tt_hm_giao WHERE username='qlvung'")[0].n, 2);
    bang(m.sql("SELECT pham_vi p FROM quyen_cap WHERE username='qlvung' AND quyen='THANHTOAN.TAO_TT'")[0].p, 'TATCA');
    bang(pc.loiJS.length, 0, 'lỗi JS: ' + pc.loiJS.join(' | '));
  } finally { await pc.trinh.close(); }

  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const sua = '.mtt-lop[data-ten="sua"] ', ct = '.mtt-lop[data-ten="ct"] ', d0 = '.mtt-sd[data-i="0"] ';
  const ra = async () => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); };
  try {
    await dangNhapUI(trang, 'qlvung'); await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '[data-f="bgdDuyet"]');
    bang(await trang.$$eval(sua + '[data-f="chiNhanhId"] option', o => o[1].textContent), 'Văn phòng');
    bang(await trang.$$eval(sua + d0 + '[data-k="hangMucMa"] option', o => o.slice(1).map(x => x.textContent).sort().join('|')), 'Chi phí tiếp khách|Vật tư sửa chữa');
    bang(await trang.$$eval(sua + '[data-act="hmNhanh"]', x => x.length), 0, 'người lập trực tiếp không thêm hạng mục');
    await trang.selectOption(sua + '[data-f="chiNhanhId"]', 'VP');
    await trang.fill(sua + '[data-f="bgdDuyet"]', 'Anh A đồng ý qua Zalo ngày 20/12');
    await trang.fill(sua + '[data-f="nhanTen"]', 'QUAN LY VUNG'); await trang.fill(sua + '[data-nh]', 'ACB'); await trang.dispatchEvent(sua + '[data-nh]', 'change'); await trang.fill(sua + '[data-f="nhanStk"]', '00099');
    await trang.fill(d0 + '[data-k="noiDung"]', 'Tiếp khách đối tác'); await trang.click(d0 + '[data-luong="dichvu"]');
    await trang.fill(d0 + '[data-k="soTien"]', '800000'); await trang.selectOption(d0 + '[data-k="loaiChungTu"]', 'khong');
    await trang.click(sua + '[data-act="luuGui"]');
    await trang.waitForFunction(() => /chọn hạng mục được giao/.test(document.body.textContent), null, { timeout: 8000 });
    await trang.selectOption(d0 + '[data-k="hangMucMa"]', hm.khach);
    await trang.$eval(sua + '[data-f="bgdDuyet"]', e => e.scrollIntoView({ block: 'center' })); await trang.waitForTimeout(500);
    bang(await tranNgang(trang), 0, 'form không tràn'); await trang.screenshot({ path: join(ANH_CHUP, '81-tt-truc-tiep-form.png') });
    await trang.click(sua + '[data-act="luuGui"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
    const p = m.sql("SELECT * FROM tt_yeu_cau WHERE bo_phan='truc_tiep'")[0];
    bang([p.chi_nhanh_id, p.trang_thai, JSON.parse(p.lo_trinh).join()].join('|'), 'VP|cho_duyet|KIEM,KTT,CHI');
    // gửi xong app tự mở phiếu; bấm thẻ lúc đó sẽ bị khung vừa mở che (từng làm bài thử lúc đạt lúc không)
    await trang.waitForSelector(ct + '.mtt-luoi');
    const chu = await trang.textContent(ct); dung(chu.includes('Anh A đồng ý qua Zalo') && chu.includes('Văn phòng') && chu.includes('Đề nghị trực tiếp'), 'phiếu ghi người duyệt + văn phòng');
    await trang.screenshot({ path: join(ANH_CHUP, '82-tt-truc-tiep-phieu.png') });

    // Mua hàng: thêm hạng mục ngay trên phiếu; phiếu còn nợ thiếu số tài khoản có nút mở thẳng ô nhập
    const mh = await m.dangNhap('muahang');
    const ncc = (await m.goi('tt_ncc_luu', { ten: 'Công ty Snack Thử' }, ktt)).ma;
    const t = await m.goi('tt_tao', { loai: 'tra_ncc', boPhan: 'mua_hang' }, mh);
    dung((await m.goi('tt_sua', { ma: t.ma, loai: 'tra_ncc', boPhan: 'mua_hang', dong: [{ noiDung: 'Snack', luong: 'kho', soTien: 50000, nccMa: ncc, loaiChungTu: 'khong' }] }, mh)).ok);
    await ra(); await dangNhapUI(trang, 'muahang'); await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    await trang.click('.mtt-tabs [data-tab="cua"]'); await trang.click('.mtt-the[data-mo="' + t.ma + '"]');
    await trang.waitForSelector(ct + '[data-act="suaTk"]');
    await trang.waitForTimeout(500); await trang.screenshot({ path: join(ANH_CHUP, '83-tt-nhac-tk-ncc.png') });
    await trang.click(ct + '[data-act="suaTk"]'); await trang.waitForSelector(sua + '[data-ntk="' + ncc + '"] [data-o="soTk"]');
    await trang.waitForFunction(() => document.activeElement && document.activeElement.dataset.o === 'soTk', null, { timeout: 5000 });
    await trang.click(sua + d0 + '[data-act="hmNhanh"]'); await trang.fill('#mttHTen', 'Bánh kẹo, snack');
    await trang.click('#mttHOk'); await trang.waitForSelector('#mttHTen', { state: 'detached', timeout: 10000 });
    bang(await trang.$eval(sua + d0 + '[data-k="hangMucMa"]', s => s.options[s.selectedIndex].textContent), 'Bánh kẹo, snack');
    await trang.$eval(sua + d0 + '[data-k="hangMucMa"]', e => e.scrollIntoView({ block: 'center' })); await trang.waitForTimeout(500);
    bang(await tranNgang(trang), 0, 'nút thêm hạng mục không làm tràn'); await trang.screenshot({ path: join(ANH_CHUP, '84-tt-them-hang-muc.png') });
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['điện thoại 390px', { width: 390, height: 844 }, 130], ['máy tính', { width: 1360, height: 900 }, 135]])
kb('Thanh toán · nhiều tài khoản (' + ten + '): người lập điền đủ chủ tài khoản, bảng chuyển cho ai bao nhiêu gộp 3 dòng thành 2 lệnh, kế toán trưởng đối chiếu rồi mới duyệt được', async () => {
  const m = await ttDuLieu();
  const tk = {}; for (const u of ['ql01', 'vh1', 'ktthuchi', 'ktt', 'ktth']) tk[u] = await m.dangNhap(u);
  const api = async (a, b, u) => { const r = await m.goi(a, b, tk[u]); dung(r.ok, a + ': ' + r.error); return r; };
  const ncc = async (t2, o = {}) => (await api('tt_ncc_luu', Object.assign({ ten: t2 }, o), 'ktt')).ma;
  const a = await ncc('NCC Nước ngọt', { nganHang: 'Vietcombank (VCB)', soTk: '0011000222333', chuTk: 'CÔNG TY TNHH NƯỚC NGỌT MẪU' }), b = await ncc('NCC Rau', { nganHang: 'VIB', soTk: '000777888', chuTk: 'TRẦN THỊ MẪU' });
  const c = await ncc('NCC Bánh', { nganHang: 'VIB', soTk: '000777888' });
  const { ma } = await api('tt_tao', { loai: 'tra_ncc', chiNhanhId: 'CN01' }, 'ql01');
  await api('tt_sua', { ma, loai: 'tra_ncc', noiDung: 'Chi phí tuần 14/12 đến 20/12', dong: [[4700000, a, 'Nước ngọt'], [450000, b, 'Rau củ'], [1000000, c, 'Bánh']].map(([soTien, nccMa, noiDung]) => ({ noiDung, luong: 'dichvu', soTien, nccMa, loaiChungTu: 'khong' })) }, 'ql01');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  const ct = '.mtt-lop[data-ten="ct"] ', sua = '.mtt-lop[data-ten="sua"] ', chup = n => trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-nhieu-tk.png') });
  const toi = async sel => { await trang.$eval(sel, e => e.scrollIntoView({ block: 'start' })); await trang.waitForTimeout(500); };
  const vao = async u => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')).catch(() => {}); await dangNhapUI(trang, u); if (u === 'ql01') await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero', { timeout: 8000 }); };
  try {
    await vao('ql01'); await trang.click('.mtt-tabs [data-tab="cua"]'); await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector(ct + '#mttNhan'); bang(await trang.$$eval(ct + '[data-nhan]', x => x.length), 3, 'NCC thiếu tên chủ thì chưa gộp');
    dung(/NCC Bánh/.test(await trang.textContent(ct + '.mtt-canh')), 'nhắc nhà cung cấp chưa đủ tài khoản');
    await trang.click(ct + '[data-act="suaTk"]'); const o = sua + '[data-ntk="' + c + '"] ';
    await trang.waitForSelector(o); dung(/thiếu tên chủ tài khoản/.test(await trang.textContent(o)));
    await trang.fill(o + '[data-nh]', 'VIB'); await trang.dispatchEvent(o + '[data-nh]', 'change'); await trang.fill(o + '[data-o="soTk"]', '000777888'); await trang.fill(o + '[data-o="chuTk"]', 'Tran Thi Mau');
    await toi('#mttTkNcc'); await chup(0); await trang.click(sua + '[data-act="luuGui"]');
    await trang.waitForSelector(sua, { state: 'detached', timeout: 10000 }); await trang.waitForSelector(ct + '#mttNhan');
    bang(await trang.$$eval(ct + '[data-nhan] .d1 b:last-child', x => x.map(y => y.textContent.replace(/\D/g, '')).join()), '4700000,1450000', '3 dòng thành 2 lệnh');
    dung(!(await trang.$(ct + '[data-act="doiChieuTk"]')), 'người lập không có nút đối chiếu'); await toi('#mttNhan'); bang(await tranNgang(trang), 0); await chup(1);
    await api('tt_duyet', { ma }, 'vh1'); for (const d of m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', ma)) await api('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, 'ktthuchi');
    await vao('ktt'); await trang.click('#mttTabs [data-tab="cho"]'); await trang.click('.mtt-the[data-mo="' + ma + '"]');
    await trang.waitForSelector(ct + '[data-act="doiChieuTk"]'); await toi('#mttNhan'); await chup(2); bang(await tranNgang(trang), 0, 'không tràn ngang');
    await trang.click(ct + '[data-act="duyet"]'); await trang.waitForFunction(() => /chưa được đối chiếu/.test(document.body.textContent), null, { timeout: 5000 }); bang(m.buocTT(ma), 'KTT', 'chưa đối chiếu thì chưa duyệt');
    for (const i of [0, 1]) { await trang.click(ct + '[data-act="doiChieuTk"][data-i="' + i + '"]'); await trang.waitForSelector(ct + '[data-nhan="' + i + '"] .roi', { timeout: 8000 }); }
    await toi('#mttNhan'); await chup(3); await trang.click(ct + '[data-act="duyet"]'); await trang.waitForFunction(() => /Đã duyệt/.test(document.body.textContent), null, { timeout: 8000 }); bang(m.buocTT(ma), 'CHI');
    // Danh mục đổi số sau khi duyệt: phiếu báo đỏ, lập lệnh bị chặn
    await api('tt_ncc_luu', { ma: a, ten: 'NCC Nước ngọt', nganHang: 'Vietcombank (VCB)', soTk: '0099', chuTk: 'CÔNG TY TNHH NƯỚC NGỌT MẪU' }, 'ktt');
    await vao('ktth'); await trang.click('#mttTabs [data-tab="cho"]'); await trang.click('.mtt-the[data-mo="' + ma + '"]'); await trang.waitForSelector(ct + '#mttNhan');
    dung(/đã đổi tài khoản sau khi phiếu gửi/.test(await trang.textContent(ct + '[data-nhan="0"]')) && /0011000222333/.test(await trang.textContent(ct + '[data-nhan="0"]')));
    await trang.click(ct + '[data-act="xuatCk1"]'); await trang.waitForSelector('.mtt-lop[data-ten="ck"]'); dung(/đã đổi ở Danh mục sau khi phiếu gửi/.test(await trang.textContent('.mtt-lop[data-ten="ck"]'))); await trang.waitForTimeout(500); await chup(4);
    dung(!m.phieuTT(ma).lenh_luc); bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

for (const [ten, man, so] of [['điện thoại 390px', { width: 390, height: 844 }, 90], ['máy tính', { width: 1360, height: 900 }, 120]])
kb('Thanh toán · tạm ứng (' + ten + '): xin ứng, lập thanh toán tự trừ tiền ứng, chi phần còn lại hoặc thu lại tiền dư; tab Tạm ứng; xuất UNC kèm trang cấn trừ', async () => {
  const m = await ttDuLieu();
  const tk = {}; for (const u of ['ql01', 'vh1', 'ktthuchi', 'ktt', 'ktchi']) tk[u] = await m.dangNhap(u);
  const PDF = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% unc\n').toString('base64');
  const api = async (a, b, u) => { const r = await m.goi(a, b, tk[u]); dung(r.ok, a + ': ' + r.error); return r; };
  const lap = async (loai, tien, noiDung, ung) => {
    const { ma } = await api('tt_tao', { loai, chiNhanhId: 'CN01' }, 'ql01');
    await api('tt_sua', { ma, loai, noiDung, nhanTen: 'QL TAY HOA', nhanNganHang: 'ACB', nhanStk: '00012345678', ung,
      dong: [{ noiDung, luong: 'dichvu', soTien: tien, loaiChungTu: 'khong' }] }, 'ql01');
    return ma;
  };
  const toiChi = async ma => { await api('tt_gui', { ma }, 'ql01'); await api('tt_duyet', { ma }, 'vh1');
    for (const d of m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', ma)) await api('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, 'ktthuchi');
    await api('tt_duyet', { ma }, 'ktt'); bang(m.buocTT(ma), 'CHI'); };
  const chi = async ma => { await api('tt_ct_them', { ma, loai: 'unc', ten: 'unc.pdf', data: PDF }, 'ktchi'); await api('tt_chi', { ma, soUnc: 'UNC-1', ngayChi: '2026-12-15' }, 'ktchi'); };
  const ung = async (tien, nd) => { const ma = await lap('tam_ung', tien, nd); await toiChi(ma); await chi(ma); return ma; };
  const u1 = await ung(3000000, 'Ứng mua đèn LED thay phòng 5, 6'), u2 = await ung(500000, 'Ứng tiền gửi xe, mua lặt vặt');
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, man);
  const sua = '.mtt-lop[data-ten="sua"] ', ct = '.mtt-lop[data-ten="ct"] ';
  const chup = async n => { bang(await tranNgang(trang), 0, 'tràn ngang'); bang(await trang.$$eval('.mtt-tam', d => d.length ? Math.max(...d.map(e => e.scrollWidth - e.clientWidth)) : 0), 0, 'tràn trong khung');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, (so + n) + '-tt-tam-ung.png') }); };
  const ra = async () => { await trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's')); await trang.reload(); };
  const cuon = sel => trang.$eval(sel, e => e.scrollIntoView({ block: 'center' }));
  try {
    await dangNhapUI(trang, 'ql01'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '.mtt-ung-o');
    bang(await trang.$$eval(sua + '.mtt-ung-o input', x => x.map(i => i.checked).join()), 'false,false', 'không tích sẵn, người lập tự chọn đúng khoản');
    bang(await trang.textContent('#mttConLai'), '');
    await trang.click(sua + '[data-kieumua="ung"]');
    bang(await trang.$$eval(sua + '.mtt-ung-o', x => x.length), 0); bang(await trang.$$eval(sua + '[data-luong]', x => x.length), 0, 'xin ứng không hỏi kho / dịch vụ');
    await trang.fill(sua + '[data-k="noiDung"]', 'Ứng mua loa phòng 2'); await trang.fill(sua + '[data-k="soTien"]', '2000000'); await chup(0);
    await trang.click(sua + '[data-kieumua="le"]'); await trang.waitForSelector(sua + '.mtt-ung-o');
    for (const u of [u1, u2]) await trang.check(sua + '[data-ung="' + u + '"]');
    bang(await trang.inputValue(sua + '[data-f="nhanStk"]'), '00012345678', 'tài khoản nhận điền sẵn từ lần trước');
    await trang.fill(sua + '[data-k="noiDung"]', 'Mua đèn LED + công thay'); await trang.fill(sua + '[data-k="soTien"]', '1000000');
    bang(await trang.textContent('#mttConLai'), 'Bạn phải nộp lại kế toán2.500.000đ'); await cuon('#mttConLai'); await chup(1);
    await trang.fill(sua + '[data-k="soTien"]', '4200000');
    bang(await trang.textContent('#mttConLai'), 'Bạn còn được nhận700.000đ'); await cuon('#mttConLai'); await chup(2);
    await trang.uncheck(sua + '[data-ung="' + u2 + '"]');
    bang(await trang.textContent('#mttConLai'), 'Bạn còn được nhận1.200.000đ');
    await trang.selectOption(sua + '[data-k="loaiChungTu"]', 'khong'); await trang.click(sua + '[data-luong="dichvu"]');
    await trang.click(sua + '[data-act="luuGui"]'); await trang.waitForSelector(ct + '.mtt-ung-d');
    const tt = m.sql("SELECT ma FROM tt_yeu_cau WHERE loai='hoan_tien' ORDER BY ma DESC LIMIT 1")[0].ma;
    bang(m.phieuTT(tt).tru_ung, 3000000); dung(/còn giữ 500\.000đ tạm ứng chưa trừ/.test(await trang.textContent(ct)), 'nhắc khoản chưa trừ');
    await cuon(ct + '.mtt-ung'); await chup(3);
    await api('tt_duyet', { ma: tt }, 'vh1'); for (const d of m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', tt)) await api('tt_kiem', { ma: tt, dong: [{ id: d.id, dat: true }] }, 'ktthuchi'); await api('tt_duyet', { ma: tt }, 'ktt');
    // ứng dư: khoản 500k trừ vào phiếu 200k
    const du = await lap('hoan_tien', 200000, 'Gửi xe, nước lọc', [u2]); await toiChi(du);
    // kế toán trưởng khai tài khoản công ty một lần; người ứng mở phiếu là thấy chuyển vào đâu, bao nhiêu, ghi nội dung gì
    await ra(); await dangNhapUI(trang, 'ktt'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.click('#mttTabs [data-tab="cd"]');
    await trang.fill('[data-cd="tt_ct_tk"]', '000111222333'); await trang.fill('[data-cd="tt_ct_ten"]', 'CONG TY THU NGHIEM'); await cuon('[data-cd="tt_ct_tk"]'); await chup(12);
    await trang.click('[data-act="qrCongTy"]'); await trang.waitForSelector('.mtt-lop[data-ten="qr"] .mtt-qr img');
    dung(/000111222333/.test(await trang.textContent('.mtt-lop[data-ten="qr"]')), 'thử QR ngay ở chỗ khai tài khoản');
    await trang.click('.mtt-lop[data-ten="qr"] [data-act="dong"]'); await trang.waitForSelector('.mtt-lop[data-ten="qr"]', { state: 'detached' });
    await trang.click('[data-act="luuCd"]'); await trang.waitForFunction(() => /Đã lưu cài đặt/.test(document.querySelector('#toast').textContent));
    await ra(); await dangNhapUI(trang, 'ql01'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]');
    await trang.click('[data-mo="' + du + '"]'); await trang.waitForSelector(ct + '.mtt-nop');
    const nop = await trang.textContent(ct + '.mtt-nop');
    for (const x of ['300.000đ', 'ACB', '000111222333', 'CONG TY THU NGHIEM', 'HOAN UNG ' + du]) dung(nop.includes(x), 'thiếu ' + x + ' trong: ' + nop);
    await cuon(ct + '.mtt-nop'); await chup(13);
    await trang.click(ct + '[data-act="qrNop"]'); await trang.waitForSelector('.mtt-lop[data-ten="qrnop"] img'); await chup(14);
    if (process.env.QR_NODE) {
      const yc = (await import('node:module')).createRequire(import.meta.url), QR = yc(process.env.QR_NODE + '/jsqr'), PNG = yc(process.env.QR_NODE + '/pngjs').PNG;
      const png = PNG.sync.read(await trang.locator('.mtt-lop[data-ten="qrnop"] .mtt-qr img').screenshot()), r = QR(new Uint8ClampedArray(png.data), png.width, png.height);
      dung(r && r.data, 'giải được mã QR nộp lại');
      const tlv = t => { const o = {}; for (let i = 0; i < t.length;) { const n = +t.slice(i + 2, i + 4); o[t.slice(i, i + 2)] = t.slice(i + 4, i + 4 + n); i += 4 + n; } return o; };
      const o = tlv(r.data), nd = tlv(o['38']), stk = tlv(nd['01']);
      bang(o['01'], '12'); bang(o['54'], '300000', 'sẵn số tiền'); bang(tlv(o['62'])['08'], 'HOAN UNG ' + du, 'sẵn nội dung'); bang(stk['00'], '970416', 'ACB'); bang(stk['01'], '000111222333', 'giữ số 0 đầu');
    } else console.log('     (bỏ qua giải mã QR: chưa đặt QR_NODE)');
    const [anh] = await Promise.all([trang.waitForEvent('download'), trang.click('[data-act="qrLuu"]')]);
    bang(anh.suggestedFilename(), 'QR-HOAN-UNG-' + du + '.png');
    await anh.saveAs(join(ANH_CHUP, (so + 15) + '-tt-tam-ung-qr-luu.png'));
    await trang.click('.mtt-lop[data-ten="qrnop"] [data-act="dong"]');
    await ra(); await dangNhapUI(trang, 'ktchi'); await trang.waitForSelector('.mtt-hero'); await trang.click('#mttTabs [data-tab="tat"]');
    await trang.click('[data-mo="' + tt + '"]'); await trang.waitForSelector(ct + '#mttSoUnc');
    dung(/Chi 1\.200\.000đ/.test(await trang.textContent(ct)), 'ô chi ghi đúng số còn lại'); await cuon(ct + '#mttSoUnc'); await chup(4);
    await trang.click(ct + '[data-act="dong"]');
    if (process.env.XLSX_BUNDLE) {
      await trang.click('#mttView [data-v="ds"]');
      for (const ma of [tt, du]) await trang.check('[data-chon="' + ma + '"]');
      const [dl] = await Promise.all([trang.waitForEvent('download'), trang.click('[data-act="xuatUnc"]')]);
      const f = join(ANH_CHUP, 'tt-unc-tam-ung.xlsx'); await dl.saveAs(f);
      const XL = (await import('node:module')).createRequire(import.meta.url)(process.env.XLSX_BUNDLE), wb = XL.read((await import('node:fs')).readFileSync(f), { type: 'buffer' });
      bang(wb.SheetNames.join(), 'UNC,Can tru tam ung');
      const hang = XL.utils.sheet_to_json(wb.Sheets.UNC, { header: 1 }), tru = XL.utils.sheet_to_json(wb.Sheets['Can tru tam ung'], { header: 1 });
      bang(hang.slice(1).map(h => h[8]).join(), '1200000'); bang(tru.length, 3); bang(tru.slice(1).map(h => h.slice(4, 8).join('/')).sort().join(), '200000/200000/300000/0,4200000/3000000/0/1200000');
      await trang.click('[data-act="boChon"]');
    }
    await trang.click('[data-mo="' + du + '"]'); await trang.waitForSelector(ct + '.mtt-kq.nop');
    bang(await trang.$$eval(ct + '[data-act="themFile"][data-loai="unc"]', x => x.length), 0); await cuon(ct + '#mttSoUnc'); await chup(5);
    await trang.fill(ct + '#mttSoUnc', 'PT-0012'); await trang.click(ct + '[data-act="chi"]');
    await trang.waitForFunction(() => /Đã thu lại tiền dư/.test((document.querySelector('.mtt-lop[data-ten="ct"]') || {}).textContent || ''), null, { timeout: 8000 });
    bang(m.phieuTT(du).so_unc, 'PT-0012'); await trang.click(ct + '[data-act="dong"]');
    // tab Tạm ứng: còn khoản nào chưa quyết toán; thu lại tiền không dùng
    const u3 = await ung(800000, 'Ứng đi lấy linh kiện');
    await trang.click('#mttTabs [data-tab="ung"]'); await trang.waitForSelector('.mtt-ung-ds [data-mo="' + u3 + '"]');
    bang(await trang.textContent('.mtt-ung-ds .mtt-tong b'), '3.800.000đ'); await chup(6);
    await trang.click('.mtt-ung-ds [data-mo="' + u3 + '"]'); await trang.waitForSelector(ct + '#mttThuTien'); await cuon(ct + '#mttThuTien'); await chup(7);
    await trang.fill(ct + '#mttThuSo', 'PT-0013'); await trang.click(ct + '[data-act="thuUng"]');
    await trang.waitForFunction(() => /Đã quyết toán xong/.test((document.querySelector('.mtt-lop[data-ten="ct"]') || {}).textContent || ''), null, { timeout: 8000 });
    await cuon(ct + '.mtt-ung'); await chup(8);
    await trang.click(ct + '[data-act="dong"]');
    // kế toán nhập khoản đã đưa tiền trước khi có app; người đó mở khoản và quyết toán đúng khoản ấy
    await trang.click('[data-act="nhapUng"]'); await trang.waitForSelector('#mttUN');
    await trang.selectOption('#mttUN', 'ql01'); await trang.selectOption('#mttUCN', 'CN01');
    await trang.fill('#mttUT', '1500000'); await trang.fill('#mttUNg', '2026-12-01'); await trang.fill('#mttUND', 'Ứng sửa máy phát điện');
    await trang.click('#mttUOk'); await trang.waitForFunction(() => /số phiếu chi/.test(document.querySelector('#toast').textContent));
    await trang.fill('#mttUSo', 'PC-0099'); await chup(9); await trang.click('#mttUOk');
    await trang.waitForSelector('#mttUXong .mtt-ung-d');
    const cu = m.sql('SELECT ma, trang_thai, loai, ung_cu FROM tt_yeu_cau WHERE ung_cu=1')[0]; bang(cu.trang_thai + cu.loai + cu.ung_cu, 'da_dongtam_ung1');
    await trang.click('.mtt-lop[data-ten="ungcu"] [data-act="dong"]');
    await trang.waitForSelector('.mtt-ung-ds [data-mo="' + cu.ma + '"]');
    await ra(); await dangNhapUI(trang, 'ql01'); await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    await trang.click('#mttTabs [data-tab="ung"]'); await trang.click('.mtt-ung-ds [data-mo="' + cu.ma + '"]'); await trang.waitForSelector(ct + '[data-act="quyetToan"]');
    bang(await trang.$$eval('[data-act="nhapUng"], ' + ct + '[data-act="huy"], ' + ct + '[data-act="thuUng"]', x => x.length), 0, 'người ứng không nhập / huỷ / tự thu');
    dung((await trang.textContent(ct + '.mtt-nop')).includes('HOAN UNG ' + cu.ma), 'khoản chưa dùng tới cũng có chỗ chuyển lại');
    dung(/Khoản ứng trước khi dùng app/.test(await trang.textContent(ct))); await chup(10);
    await trang.click(ct + '[data-act="quyetToan"]'); await trang.waitForSelector(sua + '[data-ung="' + cu.ma + '"]');
    bang(await trang.$$eval(sua + '.mtt-ung-o input:checked', x => x.map(i => i.dataset.ung).join()), cu.ma, 'chỉ khoản vừa chọn được tích');
    await trang.fill(sua + '[data-k="soTien"]', '1800000');
    bang(await trang.textContent('#mttConLai'), 'Bạn còn được nhận300.000đ'); await cuon('#mttConLai'); await chup(11);
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await trinh.close(); }
});

kb('QC chi nhánh (điện thoại 390px + máy tính): nạp checklist, tạo ticket, rà, ghi lỗi CCP, đính ảnh, gửi; không tràn ngang, không lỗi JS', async () => {
  const m = await taoMoiTruong();
  const ad = await m.dangNhap('admin');
  for (const u of ['qc1', 'truongqc']) dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, ad)).ok, 'tạo ' + u);
  for (const [u, q] of [['qc1', 'QC.TAO'], ['truongqc', 'QC.XEM'], ['truongqc', 'QC.DANHMUC']]) dung((await m.goi('quyen_cap', { taikhoan: u, quyen: q, phamVi: 'TATCA' }, ad)).ok, 'cấp ' + q);
  const tq = await m.dangNhap('truongqc');
  dung((await m.goi('qc_checklist_nhap', { hinhThuc: 'ch', ban: 'Ver 5', rows: [{ nhom: 'Vệ sinh', ten: 'Sảnh sạch, không mùi' }, { nhom: 'Vệ sinh', ten: 'Toilet sạch' }] }, tq)).ok, 'nạp');
  const dt = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    const { trang, loiJS } = dt;
    await dangNhapUI(trang, 'qc1');
    bang(await trang.$eval('.tab[data-t="qc"]', b => getComputedStyle(b).display !== 'none'), true, 'có tab QC');
    await trang.waitForSelector('#mod_qc .mqc', { state: 'visible', timeout: 10000 });   // QC-only: mở thẳng tab QC
    await trang.click('#mod_qc [data-moi]');
    await trang.fill('#mqcDk', 'Quản lý ca tối');
    await trang.click('#mod_qc [data-tao]');
    await trang.waitForSelector('#mod_qc [data-tick]');
    await trang.screenshot({ path: join(ANH_CHUP, 'qc-1-checklist-dien-thoai.png') });
    for (let i = 0; i < 2; i++) { await trang.locator('#mod_qc [data-kq="dat"]').nth(i).click(); await trang.waitForTimeout(250); }
    await trang.waitForSelector('#mod_qc .mqc-pan h3:has-text("(2/2)")');
    await trang.locator('#mod_qc [data-kq="khong"]').nth(1).click();   // Toilet: Không đạt
    await trang.waitForTimeout(300);
    await trang.selectOption('#mqcMd', 'CCP'); await trang.fill('#mqcMt', 'Toilet có chuột');
    await trang.click('#mod_qc [data-loiluu]');
    await trang.waitForSelector('#mod_qc .mqc-loi');
    await trang.setInputFiles('#mod_qc input[data-anh]', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await (async () => Buffer.from(await trang.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#0ea5a4'; g.fillRect(0, 0, 300, 200); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64'))() });
    await trang.waitForSelector('#mod_qc .mqc-anh img', { timeout: 10000 });
    await trang.screenshot({ path: join(ANH_CHUP, 'qc-2-loi-dien-thoai.png') });
    const rong = await trang.evaluate(() => document.documentElement.scrollWidth);
    dung(rong <= 390, 'không tràn ngang (' + rong + 'px)');
    await trang.click('#mod_qc [data-gui]');
    await trang.waitForSelector('#mod_qc .mqc-chip:has-text("Đã gửi")', { timeout: 10000 });
    bang(m.sql('SELECT trang_thai FROM qc_ticket')[0].trang_thai, 'cho_sm');
    bang(loiJS.length, 0, 'lỗi JS: ' + loiJS.join(' | '));
  } finally { await dt.trinh.close(); }
  const mt = await moTrinhDuyet(m, { width: 1360, height: 900 });
  try {
    await dangNhapUI(mt.trang, 'truongqc');
    await mt.trang.waitForSelector('#mod_qc .mqc-the', { state: 'visible', timeout: 10000 });
    await mt.trang.screenshot({ path: join(ANH_CHUP, 'qc-3-truong-may-tinh.png') });
    await mt.trang.click('#mod_qc [data-cauhinh]');
    await mt.trang.waitForSelector('#mqcClTxt');
    await mt.trang.screenshot({ path: join(ANH_CHUP, 'qc-4-cau-hinh.png') });
    bang(mt.loiJS.length, 0, 'lỗi JS: ' + mt.loiJS.join(' | '));
  } finally { await mt.trinh.close(); }
});

kb('Thanh toán · thanh toán chung (điện thoại 390px): lập tiền nhà theo chi nhánh; trên 20 triệu có Tổng Giám đốc; trùng khoản hằng tháng thì phiếu hiện cảnh báo', async () => {
  const m = await ttDuLieu(), mh = await m.dangNhap('muahang');
  const cn = m.sql(`SELECT ten FROM chi_nhanh WHERE id='CN01'`)[0].ten;
  dung((await m.goi('tt_ncc_luu', { ten: 'Chủ nhà CN thử', nganHang: 'VCB', soTk: '0123456789', chuTk: 'CHU NHA' }, mh)).ok);
  m.sql(`INSERT OR IGNORE INTO tt_hang_muc (ma, ten, tao_luc) VALUES ('HM-030','Chi phí thuê mặt bằng',0)`);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  try {
    await dangNhapUI(trang, 'muahang');
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    const lap = async () => {
      await trang.click('.mtt-tabs [data-act="lap"]');
      await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
      const d = '.mtt-sd[data-i="0"] ';
      await trang.fill('[data-f="noiDung"]', 'Tiền nhà tháng 12');
      await trang.click(d + '[data-luong="dichvu"]');
      await trang.fill(d + '[data-k="noiDung"]', 'Tiền nhà tháng 12');
      await trang.fill(d + '[data-k="soTien"]', '45000000');
      await trang.fill(d + '[data-k="nccTim"]', 'Chủ nhà CN thử'); await trang.dispatchEvent(d + '[data-k="nccTim"]', 'change');
      await trang.selectOption(d + '[data-k="hangMucMa"]', 'HM-030');
      dung((await trang.textContent('.mtt-sd[data-i="0"]')).includes('chi nhánh chịu chi phí'));
      await trang.fill(d + '[data-k="noiNhan"]', cn);
      await trang.selectOption(d + '[data-k="loaiChungTu"]', 'khong');
      await trang.fill(d + '[data-k="ngayChungTu"]', '2026-12-05');
      bang(await tranNgang(trang), 0, 'form không tràn ngang');
      await trang.click('[data-act="luuGui"]');
      await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
      await trang.waitForSelector('.mtt-lop[data-ten="ct"]', { timeout: 10000 });   // gửi xong app mở luôn phiếu vừa gửi
      return m.sql('SELECT * FROM tt_yeu_cau ORDER BY ma DESC LIMIT 1')[0];
    };
    const a = await lap(); bang(JSON.parse(a.lo_trinh).join(), 'KIEM,KTT,TGD,CHI');
    await trang.click('.mtt-lop[data-ten="ct"] [data-act="dong"]'); await trang.waitForSelector('.mtt-lop[data-ten="ct"]', { state: 'detached' });
    const b = await lap(); dung(b.ma !== a.ma);
    await trang.waitForSelector('.mtt-canh [data-mo2="' + a.ma + '"]', { timeout: 8000 });
    dung(/Khoản hằng tháng đã có phiếu/.test(await trang.textContent('.mtt-lop')) && /thuê mặt bằng tháng 12\/2026/.test(await trang.textContent('.mtt-lop')));
    bang(await tranNgang(trang), 0, 'chi tiết không tràn ngang');
    await trang.waitForTimeout(450); await trang.screenshot({ path: join(ANH_CHUP, '140-tt-trung-khoan-thang.png') });
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

kb('Đưa bản mới khi trang đang mở (29/12, "chuNgay is not defined"): mở tab mới thì tải lại trang rồi mới nạp; đang gõ dở thì hỏi; quay lại app chỉ hiện nút; không tải lại vòng vòng (điện thoại 390px)', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 800 });
  const goc = readFileSync(join(GOC, 'admin.html'), 'utf8'), BAN = /name="bmb-phien-ban" content="([^"]+)"/.exec(goc)[1];
  const moi = goc.replace('content="' + BAN + '"', 'content="2099.01.01-1"');
  let coBan = false, trangMoi = true, soLanTai = 0; const hoi = []; let dongY = false;
  // coBan: máy chủ đã có bản mới; trangMoi = false: mạng phân phối còn trả trang cũ khi tải lại
  await trang.route(/bmb\.test\/admin\.html/, route => {
    const laTrang = route.request().resourceType() === 'document'; if (laTrang) soLanTai++;
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: coBan && (!laTrang || trangMoi) ? moi : goc });
  });
  trang.on('dialog', d => { hoi.push(d.message()); dongY ? d.accept() : d.dismiss(); });
  const ban = () => trang.evaluate(() => PHIEN_BAN_GD);
  const quayLai = () => trang.evaluate(() => { HOI_BAN_LUC = 0; document.dispatchEvent(new Event('visibilitychange')); });
  try {
    await dangNhapUI(trang, 'ql01'); await trang.waitForTimeout(600);
    bang(await ban(), BAN); dung(!(await trang.$('#banMoi')), 'chưa có bản mới thì không hiện gì');
    // quay lại app: chỉ hiện nút, không tự tải
    coBan = true; soLanTai = 0; await quayLai(); await trang.waitForSelector('#banMoi', { timeout: 5000 });
    bang(soLanTai, 0, 'không tự tải lại'); await trang.waitForTimeout(600); await trang.screenshot({ path: join(ANH_CHUP, '147-co-ban-moi.png') });
    // mở tab chưa tải module → tải lại trang, vào đúng tab, rồi mới nạp module
    await trang.evaluate(() => { HOI_BAN_LUC = 0; });
    await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForFunction(() => typeof PHIEN_BAN_GD !== 'undefined' && PHIEN_BAN_GD === '2099.01.01-1', null, { timeout: 10000 });
    await trang.waitForSelector('.mtt-hero', { timeout: 10000 }); bang(soLanTai, 1); bang(hoi.length, 0, 'chưa gõ gì thì không hỏi');
    // đang gõ dở ở màn khác: hỏi, chọn ở lại thì không tải lại, không nạp module
    coBan = false; await trang.evaluate(() => sessionStorage.clear()); await trang.goto('https://bmb.test/admin.html'); await trang.waitForSelector('#app .main'); await trang.waitForTimeout(800);
    await trang.click('.tab[data-t="baotri"]'); await trang.waitForTimeout(400);
    await trang.evaluate(() => { const t = document.createElement('textarea'); t.id = 'thuGo'; document.querySelector('#baotri').prepend(t); });
    await trang.fill('#thuGo', 'đang mô tả lỗi'); coBan = true; soLanTai = 0; await trang.evaluate(() => { HOI_BAN_LUC = 0; });
    await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('#banMoi', { timeout: 5000 });
    await trang.waitForFunction(() => /vừa có bản mới/.test(document.getElementById('mod_thanhtoan').textContent));
    bang(hoi.length, 1, 'hỏi trước'); bang(soLanTai, 0); bang(await trang.inputValue('#thuGo'), 'đang mô tả lỗi', 'chữ còn nguyên');
    // mạng phân phối còn trả trang cũ: chỉ tải lại một lần
    trangMoi = false; dongY = true; soLanTai = 0; await trang.evaluate(() => { HOI_BAN_LUC = 0; });
    await trang.click('.tab[data-t="baotri"]'); await trang.click('.tab[data-t="thanhtoan"]');
    await trang.waitForSelector('.mtt-hero', { timeout: 15000 }); await trang.waitForTimeout(1200);
    bang(soLanTai, 1, 'không tải lại vòng vòng'); bang(await ban(), BAN);
    bang(await tranNgang(trang), 0); bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

kb('Trang khách index.html · khung giữ phòng: đã gõ tên thì bấm nền hay kéo chuột ra ngoài không đóng; chưa gõ gì thì bấm nền đóng; ✕ luôn đóng (điện thoại 390px)', async () => {
  const m = await taoMoiTruong();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 800 });
  try {
    await trang.goto('https://bmb.test/index.html');
    await trang.waitForFunction(() => typeof openModal === 'function');
    const mo = async () => { await trang.evaluate(() => openModal('ovBook')); await trang.waitForSelector('#ovBook.show'); await trang.waitForTimeout(450); };
    const dangMo = () => trang.evaluate(() => document.getElementById('ovBook').classList.contains('show'));
    await mo(); await trang.fill('#bName', 'Nguyễn Văn A'); await trang.locator('#bName').scrollIntoViewIfNeeded();
    const tam = await (await trang.$('#ovBook .modal')).boundingBox(), y = Math.max(4, tam.y / 2);
    dung(tam.y > 8, 'có vùng tối phía trên khung');
    const b = await (await trang.$('#bName')).boundingBox();
    await trang.mouse.move(b.x + 40, b.y + b.height / 2); await trang.mouse.down(); await trang.mouse.move(195, y, { steps: 6 }); await trang.mouse.up(); await trang.waitForTimeout(200);
    dung(await dangMo(), 'kéo ra ngoài: còn mở');
    await trang.mouse.click(195, y); await trang.waitForTimeout(200); dung(await dangMo(), 'bấm nền khi đã gõ: còn mở');
    await trang.fill('#bName', ''); await trang.mouse.click(195, y); await trang.waitForTimeout(300); dung(!(await dangMo()), 'chưa gõ: bấm nền đóng');
    await mo(); await trang.fill('#bName', 'B'); await trang.click('#ovBook .m-head button'); await trang.waitForTimeout(300); dung(!(await dangMo()), '✕ đóng');
    const loi = loiJS.filter(x => !/^L is not defined/.test(x)); bang(loi.length, 0, loi.join('; '));   // bản đồ (Leaflet) không nạp trong bài thử
  } finally { await trinh.close(); }
});

for (const [ten, rong, cao] of [['điện thoại 390px', 390, 800], ['máy tính', 1280, 860]])
kb('Khung nhập toàn app không tự đóng (' + ten + '): Nhân sự, Marketing, Đào tạo, Phân quyền, Lịch sử sự cố: kéo chuột ra ngoài, bấm nền giữ nguyên; ✕ và Back hỏi trước; chưa gõ gì thì đóng luôn', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  dung((await m.goi('taikhoan_them', { taikhoan: 'soan01', hoten: 'Người soạn', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  for (const q of ['MARKETING.XEM', 'MARKETING.SOAN', 'DAOTAO.NOIDUNG'])
    dung((await m.goi('quyen_cap', { taikhoan: 'soan01', quyen: q, phamVi: 'TATCA' }, admin)).ok, 'cấp ' + q);
  const maSC = (await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P2' }, await m.dangNhap('ql01'))).maSuCo;
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: rong, height: cao });
  const hoi = []; let dongY = false;
  trang.on('dialog', d => { hoi.push(d.message()); (dongY || !/chưa lưu/.test(d.message())) ? d.accept() : d.dismiss(); });
  const cho = () => trang.waitForTimeout(350);
  /* mo(): mở khung; K: lớp nền; O: ô chữ; X: nút ✕; xem = khung để xem, chưa gõ thì bấm nền vẫn đóng */
  const thu = async (nhan, mo, K, O, X, xem) => {
    const dang = async () => !!(await trang.$(K)) && await trang.isVisible(K);
    const dong = async () => trang.waitForFunction(k => { const e = document.querySelector(k); return !e || !e.getClientRects().length; }, K, { timeout: 4000 }).catch(() => { throw new Error(nhan + ': không đóng'); });
    const moRa = async () => { await mo(); await trang.waitForSelector(O, { timeout: 8000 }); await cho(); };
    await moRa(); hoi.length = 0; await trang.click(X); await dong(); await cho(); bang(hoi.length, 0, nhan + ': chưa gõ thì ✕ không hỏi');
    await moRa(); await trang.goBack(); await dong(); await cho(); bang(hoi.length, 0, nhan + ': chưa gõ thì Back không hỏi');
    await moRa(); await trang.fill(O, 'đang gõ dở');
    const con = async b => { await cho(); dung(await dang(), nhan + ' · ' + b + ': khung còn mở'); bang(await trang.inputValue(O), 'đang gõ dở', nhan + ' · ' + b + ': còn chữ'); };
    const tam = await (await trang.$(K + ' > *')).boundingBox(), ngoai = tam.x > 10 ? [tam.x / 2, 300] : [200, tam.y / 2];
    if (ngoai[0] > 2 && ngoai[1] > 2) {
      const b = await (await trang.$(O)).boundingBox();
      await trang.mouse.move(b.x + 20, b.y + b.height / 2); await trang.mouse.down(); await trang.mouse.move(...ngoai, { steps: 6 }); await trang.mouse.up(); await con('bôi chữ rồi thả ra ngoài');
      await trang.mouse.click(...ngoai); await con('bấm nền');
    }
    hoi.length = 0; await trang.click(X); await con('✕ rồi chọn ở lại'); bang(hoi.length, 1, nhan + ': ✕ hỏi 1 lần');
    await trang.goBack(); await con('Back rồi chọn ở lại'); bang(hoi.length, 2, nhan + ': Back hỏi');
    await trang.goBack(); await con('Back lần nữa vẫn giữ'); bang(hoi.length, 3, nhan + ': Back hỏi lại');
    dongY = true; await trang.goBack(); await dong(); dongY = false; await cho(); bang(hoi.length, 4, nhan + ': Back rồi chọn bỏ');
    await moRa(); await trang.fill(O, 'bỏ'); dongY = true; await trang.click(X); await dong(); dongY = false; await cho();
    if (xem) { await moRa(); if (ngoai[0] > 2 && ngoai[1] > 2) { await trang.mouse.click(...ngoai); await dong(); await cho(); } }
    dung(await trang.isVisible('#app .main'), nhan + ': vẫn ở trong app');
  };
  try {
    await dangNhapUI(trang, 'admin');
    await trang.evaluate(() => diToi('nhansu'));
    await trang.waitForSelector('#mnsTabs [data-tab="nv"]', { timeout: 8000 }); await trang.click('#mnsTabs [data-tab="nv"]');
    await thu('Nhân sự · thêm nhân viên', () => trang.click('[data-act="nvMoi"]'), '.mns-lop', '.mns-lop #mnsHoTen', '.mns-lop .mns-dau button');
    await trang.evaluate(() => diToi('baotri')); await cho();
    await thu('Lịch sử sự cố · trao đổi', () => trang.evaluate(ma => { xemLichSu(ma, true); }, maSC), '#modalOverlay', '#tdNoiDung', '#modalOverlay [data-dong]', true);
    // Phân quyền: tick rồi mới hỏi, bỏ tick lại thì thôi
    await trang.evaluate(() => diToi('cd:taikhoan'));
    await trang.waitForFunction(() => TAIKHOAN_LIST.some(u => u.taikhoan === 'soan01'), null, { timeout: 10000 });
    const moPQ = async () => { await trang.evaluate(() => moPhanQuyen('soan01')); await trang.waitForSelector('#mqyThan .mqy-nhom', { timeout: 10000 }); await cho(); };
    await moPQ(); hoi.length = 0; await trang.fill('#mqyLyDo', 'x'); await trang.fill('#mqyLyDo', '');
    await trang.click('#mqyThan button.m:has-text("Trưởng phòng Marketing")'); await cho();
    await trang.click('#mqyNgan [data-a="dong"] >> nth=0'); await cho(); bang(hoi.length, 1, 'Phân quyền: ✕ hỏi'); dung(await trang.isVisible('#mqyPhu'), 'Phân quyền còn mở');
    await trang.keyboard.press('Escape'); await cho(); bang(hoi.length, 2, 'Phân quyền: Esc hỏi'); dung(await trang.isVisible('#mqyPhu'));
    await trang.mouse.click(5, 5); await cho(); dung(await trang.isVisible('#mqyPhu'), 'Phân quyền: bấm nền giữ nguyên');
    dongY = true; await trang.goBack(); await trang.waitForSelector('#mqyPhu', { state: 'hidden' }); dongY = false; await cho();
    await moPQ(); hoi.length = 0; await trang.click('#mqyNgan [data-a="dong"] >> nth=0'); await trang.waitForSelector('#mqyPhu', { state: 'hidden' }); bang(hoi.length, 0, 'mở lại, chưa đổi thì không hỏi');
    // Người soạn: Marketing và Đào tạo
    await trang.evaluate(() => localStorage.clear()); await dangNhapUI(trang, 'soan01');
    await trang.evaluate(() => diToi('marketing'));
    await trang.waitForSelector('#mod_marketing .mmk-hero', { state: 'visible', timeout: 10000 }); await cho();
    await trang.evaluate(() => document.querySelector('#mod_marketing [data-tab="ct"]')?.click()); await cho();
    await thu('Marketing · soạn chương trình', () => trang.click('#mmkTao'), '.mmk-lop', '.mmk-lop input#mmkTen', '.mmk-lop .mmk-dau button');
    await trang.evaluate(() => diToi('daotao')); await cho();
    await trang.waitForSelector('#mod_daotao [data-tab="khoa"], #mdtTaoKhoa', { timeout: 10000 });
    await trang.evaluate(() => document.querySelector('#mod_daotao [data-tab="khoa"]')?.click());
    await thu('Đào tạo · tạo khóa học', () => trang.click('#mdtTaoKhoa'), '.mdt-lop', '.mdt-lop #mdtKTen', '.mdt-lop .mdt-dau button');
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

for (const [ten, rong, cao] of [['điện thoại 360px', 360, 780], ['máy tính', 1280, 860]])
kb('Thanh toán · ô ngày kiểu Việt Nam và hạng mục gõ để tìm (' + ten + '), trình duyệt tiếng Anh: gõ, chọn bằng phím và bấm, ngày sai thì báo, lưu đúng, mở lại đúng', async () => {
  const m = await ttDuLieu(); await m.goi('tt_danhmuc', {}, await m.dangNhap('muahang'));   // tạo bảng
  for (const [ma, tenHm] of [['HM-046', 'Chi phí công tác'], ['HM-030', 'Chi phí thuê mặt bằng'], ['HM-031', 'Chi phí lương nhân viên'], ['HM-032', 'Đồng phục nhân viên']])
    m.sql(`INSERT OR REPLACE INTO tt_hang_muc (ma, ten, tao_luc) VALUES ('${ma}','${tenHm}',0)`);
  dung((await m.goi('tt_ncc_luu', { ten: 'Nhà xe thử', nganHang: 'VCB', soTk: '0123456789', chuTk: 'NHA XE' }, await m.dangNhap('muahang'))).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: rong, height: cao }, 'en-US');
  try {
    await dangNhapUI(trang, 'muahang');
    await trang.waitForSelector('.mtt-hero', { timeout: 8000 });
    await trang.click('.mtt-tabs [data-act="lap"]');
    await trang.waitForSelector('.mtt-lop[data-ten="sua"]');
    const d = '.mtt-sd[data-i="0"] ', ngay = d + '.o-ngay:has([data-k="ngayChungTu"]) .o-chu', hm = d + '.o-tim .o-chu', ds = d + '.o-tim-ds';
    const goc = () => trang.$eval(d + '[data-k="ngayChungTu"]', e => e.value), hmGoc = () => trang.$eval(d + '[data-k="hangMucMa"]', e => e.value);
    // ngày: gõ liền 8 số, dấu / tự thêm
    bang(await trang.getAttribute(ngay, 'placeholder'), 'dd/mm/yyyy');
    await trang.click(ngay); await trang.keyboard.type('13112026');
    bang(await trang.inputValue(ngay), '13/11/2026'); bang(await goc(), '2026-11-13', 'ô gốc giữ dạng máy');
    for (const [go, hien, may] of [['5/1/26', '05/01/2026', '2026-01-05'], ['5.12.2026', '05/12/2026', '2026-12-05'], ['1/11/2026', '01/11/2026', '2026-11-01']]) {
      await trang.fill(ngay, ''); await trang.click(ngay); await trang.keyboard.type(go); await trang.press(ngay, 'Tab');
      bang(await trang.inputValue(ngay), hien, go); bang(await goc(), may, go);
    }
    // 31/02 không có, 11/13 là kiểu Mỹ: báo sai, không lưu gì
    for (const sai of ['31/02/2026', '11/13/2026']) {
      await trang.fill(ngay, ''); await trang.click(ngay); await trang.keyboard.type(sai); await trang.press(ngay, 'Tab');
      dung(await trang.$eval(ngay, e => e.classList.contains('o-sai')), sai + ' phải báo đỏ'); bang(await goc(), '');
      dung(/ngày\/tháng\/năm/.test(await trang.textContent('#toast')));
    }
    await trang.fill(d + '[data-k="ngayChungTu"]', '2026-11-13'); bang(await trang.inputValue(ngay), '13/11/2026', 'chọn trên lịch thì ô chữ đổi theo');
    // hạng mục: gõ không dấu
    await trang.click(hm); await trang.waitForSelector(ds, { state: 'visible' });
    dung((await trang.$$(ds + ' > div')).length >= 4);
    await trang.keyboard.type('cong tac');
    bang((await trang.$$eval(ds + ' > div', x => x.map(e => e.textContent))).join(), 'Chi phí công tác');
    await trang.waitForTimeout(250); await trang.screenshot({ path: join(ANH_CHUP, '141-tt-tim-hang-muc-' + rong + '.png') });
    bang(await tranNgang(trang), 0, 'danh sách mở không tràn ngang');
    await trang.keyboard.press('Enter'); bang(await hmGoc(), 'HM-046'); bang(await trang.inputValue(hm), 'Chi phí công tác');
    await trang.click(hm); await trang.keyboard.type('nhan vien'); bang((await trang.$$(ds + ' > div')).length, 2);
    await trang.click(ds + ' > div:has-text("Đồng phục")'); bang(await hmGoc(), 'HM-032'); dung(!(await trang.isVisible(ds)));
    await trang.click(hm); await trang.keyboard.type('khong co muc nay'); dung(/Không có mục nào khớp/.test(await trang.textContent(ds)));
    await trang.press(hm, 'Tab'); bang(await trang.inputValue(hm), 'Đồng phục nhân viên', 'gõ không khớp thì giữ mục cũ'); bang(await hmGoc(), 'HM-032');
    await trang.click(hm); await trang.click(ds + ' > div:has-text("Bỏ chọn")'); bang(await hmGoc(), '');
    await trang.click(hm); await trang.keyboard.type('HM-046'); await trang.keyboard.press('Enter'); bang(await hmGoc(), 'HM-046', 'gõ mã cũng ra');
    // lưu nháp → máy chủ đúng, chi tiết và màn sửa lại đúng
    await trang.fill('[data-f="noiDung"]', 'Vé xe đi công tác'); await trang.click(d + '[data-luong="dichvu"]');
    dung((await trang.inputValue(ngay)) === '13/11/2026' && (await trang.inputValue(hm)) === 'Chi phí công tác', 'vẽ lại form vẫn giữ');
    await trang.fill(d + '[data-k="noiDung"]', 'Vé xe'); await trang.fill(d + '[data-k="soTien"]', '350000');
    await trang.fill(d + '[data-k="nccTim"]', 'Nhà xe thử'); await trang.dispatchEvent(d + '[data-k="nccTim"]', 'change');
    await trang.waitForTimeout(200); await trang.locator(d).screenshot({ path: join(ANH_CHUP, '142-tt-ngay-viet-nam-' + rong + '.png') });
    await trang.click('.mtt-lop[data-ten="sua"] [data-act="luuNhap"]');
    await trang.waitForFunction(() => /nháp/i.test(document.querySelector('#toast').textContent), null, { timeout: 6000 }).catch(async () => { throw new Error('chưa lưu: ' + await trang.textContent('#toast')); });
    const x = m.sql('SELECT ngay_chung_tu, hang_muc_ma FROM tt_dong')[0]; bang(x.ngay_chung_tu, '2026-11-13'); bang(x.hang_muc_ma, 'HM-046');
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

for (const [ten, rong, cao] of [['điện thoại 390px', 390, 844], ['máy tính', 1280, 860]])
kb('Thanh toán · đang lập phiếu không bị thoát ra (' + ten + '): bôi chữ kéo ra ngoài, bấm vùng tối, Back, ✕ đều giữ phần đang gõ; đóng lớp con không đóng nhầm form', async () => {
  const m = await ttDuLieu();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: rong, height: cao });
  try {
    await dangNhapUI(trang, 'ql01');
    await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero');
    const S = '.mtt-lop[data-ten="sua"]', T = '.mtt-lop[data-ten="thoat"]', ND = S + ' [data-f="noiDung"]', cho = () => trang.waitForTimeout(350);
    const con = async nhan => { await cho(); dung(await trang.$(S), nhan + ': form còn mở'); bang(await trang.inputValue(ND), 'Mua đồ dùng phòng hát', nhan + ': còn chữ'); };
    const mo = async () => { await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(S); await cho(); };
    // chưa gõ gì: Back / ✕ đóng luôn, không hỏi
    await mo(); await trang.goBack(); await trang.waitForSelector(S, { state: 'detached' });
    await mo(); await trang.click(S + ' .mtt-dau [data-act="dong"]'); await trang.waitForSelector(S, { state: 'detached' }); await cho();
    await mo(); await trang.fill(ND, 'Mua đồ dùng phòng hát');
    // vùng tối còn chừa: máy tính ở hai bên, điện thoại ở phía trên khung
    const khung = await (await trang.$(S + ' .mtt-tam')).boundingBox(), ngoai = khung.x > 10 ? [khung.x / 2, 300] : [200, khung.y / 2];
    dung(ngoai[0] > 2 && ngoai[1] > 2, 'có vùng tối để bấm');
    const b = await (await trang.$(ND)).boundingBox();
    await trang.mouse.move(b.x + 60, b.y + b.height / 2); await trang.mouse.down(); await trang.mouse.move(...ngoai, { steps: 6 }); await trang.mouse.up(); await con('bôi chữ rồi thả chuột ngoài khung');
    await trang.mouse.click(...ngoai); await con('bấm vùng tối'); dung(!(await trang.$(T)), 'bấm vùng tối không hỏi');
    await trang.goBack(); await trang.waitForSelector(T); await con('Back lần 1');
    await trang.waitForTimeout(200); await trang.screenshot({ path: join(ANH_CHUP, '145-tt-phieu-chua-luu-' + rong + '.png') });
    await trang.goBack(); await trang.waitForSelector(T, { state: 'detached' }); await con('Back lần 2 = nhập tiếp');
    await trang.click(S + ' .mtt-dau [data-act="dong"]'); await trang.click(T + ' .btn-y'); await trang.waitForSelector(T, { state: 'detached' }); await con('✕ rồi Nhập tiếp');
    // lớp con: bấm đúp ✕ và bấm vùng tối
    const nccMoi = await trang.$(S + ' [data-act="nccNhanh"]'); dung(nccMoi, 'có nút thêm nhà cung cấp');
    await nccMoi.click(); await trang.waitForSelector('.mtt-lop[data-ten="ncc"]'); await trang.dblclick('.mtt-lop[data-ten="ncc"] [data-act="dong"]'); await cho();
    if (await trang.$(T)) { await trang.click(T + ' .btn-y'); await cho(); }
    await con('bấm đúp ✕ lớp con');
    // xem ảnh rồi bấm đúp nút đóng
    const [fc] = await Promise.all([trang.waitForEvent('filechooser'), trang.click(S + ' [data-act="suaThemFile"]')]);
    await fc.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await trang.click(S + ' [data-act="xemMuc"]'); await trang.waitForSelector('#anhXemModal.show'); await cho();
    await trang.evaluate(() => { dongAnhXemNut(); dongAnhXemNut(); }); await con('bấm đúp nút đóng ảnh');
    // hai lớp tự đóng liền nhau thì lớp dưới cùng vẫn còn
    await trang.evaluate(() => { moModalCoBack(); moModalCoBack(); dongModalCoBack(); dongModalCoBack(); }); await con('đóng hai lớp liền nhau');
    // ✕ → Lưu nháp: vào máy chủ, đóng form, mở phiếu
    await trang.click(S + ' [data-luong="dichvu"]');
    await trang.fill(S + ' [data-i="0"] [data-k="noiDung"]', 'Pin remote'); await trang.fill(S + ' [data-i="0"] [data-k="soTien"]', '95000');
    await trang.click(S + ' .mtt-dau [data-act="dong"]'); await trang.click('#mttThoatLuu');
    await trang.waitForSelector(S, { state: 'detached', timeout: 8000 }).catch(async () => { throw new Error('chưa lưu: ' + await trang.textContent('#toast')); });
    await trang.waitForSelector('.mtt-lop[data-ten="ct"]'); bang(m.sql('SELECT noi_dung, trang_thai FROM tt_yeu_cau').map(x => x.noi_dung + '|' + x.trang_thai).join(), 'Mua đồ dùng phòng hát|nhap');
    await cho(); await trang.goBack(); await trang.waitForSelector('.mtt-lop', { state: 'detached' });
    // ✕ → Bỏ phần vừa nhập
    await mo(); await trang.fill(ND, 'bỏ'); await trang.click(S + ' .mtt-dau [data-act="dong"]'); await trang.click('#mttThoatBo'); await trang.waitForSelector('.mtt-lop', { state: 'detached' }); await cho();
    bang(m.sql('SELECT COUNT(*) n FROM tt_yeu_cau')[0].n, 1); dung(await trang.isVisible('.mtt-hero'), 'vẫn ở tab Thanh toán');
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

for (const [ten, rong, cao] of [['điện thoại 360px', 360, 780], ['máy tính', 1280, 860]])
kb('Thanh toán · kế toán trưởng chỉnh hạng mục cho người đề nghị trực tiếp (' + ten + '): tìm, tick, bỏ tick, lưu; chỉ người admin đã cấp quyền mới có nút', async () => {
  const m = await ttDuLieu(), admin = await m.dangNhap('admin'), ktt = await m.dangNhap('ktt');
  dung((await m.goi('quyen_cap', { taikhoan: 'ktt', quyen: 'THANHTOAN.PHAN_QUYEN', phamVi: 'TATCA' }, admin)).ok);
  dung((await m.goi('taikhoan_them', { taikhoan: 'qlvung', hoten: 'Quản lý vùng thử', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
  const hm = {}; for (const [k, t] of [['ct', 'Chi phí công tác'], ['khach', 'Chi phí tiếp khách'], ['vt', 'Vật tư sửa chữa']]) hm[k] = (await m.goi('tt_hm_luu', { ten: t }, ktt)).ma;
  dung((await m.goi('tt_hm_giao_luu', { taikhoan: 'qlvung', ds: [hm.khach, hm.vt] }, admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'qlvung', quyen: 'THANHTOAN.TAO_TT', phamVi: 'TATCA' }, admin)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: rong, height: cao });
  try {
    await dangNhapUI(trang, 'ktt'); await trang.waitForSelector('.mtt-tabs', { timeout: 8000 });
    await trang.click('.mtt-tabs button:has-text("Phân quyền")'); await trang.waitForSelector('#mttUqDsList');
    await trang.fill('#mttUqLQ', 'quan ly vung');
    bang(await trang.textContent('#mttUqDsList [data-act="uqHm"]'), '🏷️ Hạng mục được đề nghị (2)');
    await trang.fill('#mttUqLQ', ''); bang(await trang.locator('#mttUqDsList [data-act="uqHm"]').count() <= 1, true, 'người khác không có nút');
    await trang.fill('#mttUqLQ', 'quan ly vung'); await trang.click('#mttUqDsList [data-act="uqHm"]');
    const L = '.mtt-lop[data-ten="hm"] '; await trang.waitForSelector(L + '#mttHmDs label');
    await trang.fill(L + '#mttHmTim', 'cong tac'); bang(await trang.locator(L + '#mttHmDs label:visible').count(), 1);
    await trang.click(L + '#mttHmHet'); await trang.fill(L + '#mttHmTim', 'vat tu'); await trang.click(L + '#mttHmBo');
    await trang.fill(L + '#mttHmTim', ''); dung(/^2\//.test(await trang.textContent(L + '#mttHmDem')), 'đếm: ' + await trang.textContent(L + '#mttHmDem'));
    bang(await tranNgang(trang), 0, 'không tràn ngang'); await trang.waitForTimeout(300);
    await trang.screenshot({ path: join(ANH_CHUP, '143-tt-ktt-hang-muc-' + rong + '.png') });
    await trang.click(L + '#mttHmLuu'); await trang.waitForSelector(L, { state: 'detached', timeout: 8000 });
    bang(m.sql("SELECT group_concat(hm_ma) d FROM (SELECT hm_ma FROM tt_hm_giao WHERE username='qlvung' ORDER BY hm_ma)")[0].d, [hm.ct, hm.khach].sort().join());
    dung((await trang.textContent('#mttUqDsList')).includes('được đề nghị (2)'));
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

kb('Thanh toán · nhân viên văn phòng (29/12): có tab Thanh toán, lập đề nghị, trưởng bộ phận thấy tab và duyệt (điện thoại 390px)', async () => {
  const m = await ttDuLieu(), admin = await m.dangNhap('admin'), nv = {};
  for (const [u, ten] of [['mktr', 'Trưởng nhóm Marketing'], ['mk1', 'Nhân viên Marketing']]) {
    dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: ten, vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok);
    nv[u] = (await m.goi('ns_nv_luu', { hoTen: ten, username: u }, admin)).ma; dung(nv[u]);
  }
  dung((await m.goi('ns_don_vi_luu', { loai: 'phong_ban', ten: 'Marketing', truong: nv.mktr, thanhVien: [nv.mk1] }, admin)).ok);
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 390, height: 844 });
  const sua = '.mtt-lop[data-ten="sua"] ', ct = '.mtt-lop[data-ten="ct"] ', d0 = '.mtt-sd[data-i="0"] ', ra = () => trang.evaluate(() => localStorage.removeItem(CFG.PREFIX + 's'));
  const thayTab = () => trang.$$eval('.tab[data-t="thanhtoan"]', x => x.some(e => e.offsetParent !== null));
  const vaoTT = async () => { if (!await trang.$('.mtt-hero')) await trang.click('.tab[data-t="thanhtoan"]'); await trang.waitForSelector('.mtt-hero', { timeout: 8000 }); };
  try {
    await dangNhapUI(trang, 'mk1'); await trang.waitForTimeout(600); dung(!await thayTab(), 'chưa cấp quyền thì chưa có tab');
    dung((await m.goi('quyen_cap', { taikhoan: 'mk1', quyen: 'THANHTOAN.TAO_PB', phamVi: 'TATCA' }, admin)).ok);
    await ra(); await dangNhapUI(trang, 'mk1'); await trang.waitForTimeout(600); dung(await thayTab(), 'có tab Thanh toán'); await vaoTT();
    await trang.click('.mtt-tabs [data-act="lap"]'); await trang.waitForSelector(sua + '[data-f="noiDung"]');
    dung(/Trưởng bộ phận của bạn duyệt nhu cầu trước/.test(await trang.textContent(sua))); bang(await trang.$$eval(sua + 'select[data-f="chiNhanhId"], ' + sua + 'select[data-f="boPhan"]', x => x.length), 0, 'không phải chọn chi nhánh, bộ phận');
    await trang.fill(sua + '[data-f="noiDung"]', 'In tờ rơi khai trương');
    await trang.fill(sua + '[data-f="nhanTen"]', 'NHAN VIEN MKT'); await trang.fill(sua + '[data-nh]', 'ACB'); await trang.dispatchEvent(sua + '[data-nh]', 'change'); await trang.fill(sua + '[data-f="nhanStk"]', '00077');
    await trang.fill(d0 + '[data-k="noiDung"]', 'In 1000 tờ rơi'); await trang.click(d0 + '[data-luong="dichvu"]'); await trang.fill(d0 + '[data-k="soTien"]', '900000'); await trang.selectOption(d0 + '[data-k="loaiChungTu"]', 'khong');
    dung(await trang.$(d0 + '[data-k="noiNhan"]'), 'ghi được chi nhánh chịu chi phí');
    bang(await tranNgang(trang), 0, 'form không tràn'); await trang.$eval(sua + '[data-f="noiDung"]', e => e.scrollIntoView({ block: 'center' })); await trang.waitForTimeout(400);
    await trang.screenshot({ path: join(ANH_CHUP, '146-tt-van-phong-form.png') });
    await trang.click(sua + '[data-act="luuGui"]'); await trang.waitForSelector('.mtt-lop[data-ten="sua"]', { state: 'detached', timeout: 10000 });
    const p = m.sql("SELECT * FROM tt_yeu_cau WHERE bo_phan='phong_ban'")[0]; bang(p.trang_thai + '|' + JSON.parse(p.lo_trinh).join(), 'cho_duyet|NC_PB,KIEM,KTT,CHI');
    await ra(); await dangNhapUI(trang, 'mktr'); await trang.waitForTimeout(600); dung(await thayTab(), 'trưởng bộ phận có tab dù không ai tick quyền'); await vaoTT();
    await trang.click('.mtt-tabs [data-tab="cho"]');
    await trang.waitForSelector('.mtt-the[data-mo="' + p.ma + '"]'); await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, '147-tt-van-phong-truong.png') });
    await trang.click('.mtt-the[data-mo="' + p.ma + '"]'); await trang.waitForSelector(ct + '.mtt-luoi');
    const chu = await trang.textContent(ct); dung(chu.includes('Văn phòng · Marketing') && chu.includes('Trưởng bộ phận duyệt nhu cầu'), 'phiếu ghi phòng và bước');
    await trang.waitForTimeout(400); await trang.screenshot({ path: join(ANH_CHUP, '148-tt-van-phong-phieu.png') });
    await trang.click(ct + '[data-act="duyet"]');
    for (let i = 0; i < 40 && m.sql('SELECT buoc b FROM tt_yeu_cau WHERE ma=?', p.ma)[0].b < 1; i++) { await trang.waitForTimeout(150); const ok = await trang.$('.mtt-lop[data-ten="hoi"] .btn-y, .mtt-lop[data-ten="xacnhan"] .btn-y'); if (ok) await ok.click(); }
    bang(m.sql('SELECT buoc b FROM tt_yeu_cau WHERE ma=?', p.ma)[0].b, 1, 'trưởng duyệt xong sang kế toán');
    bang(loiJS.length, 0, loiJS.join('; '));
  } finally { await trinh.close(); }
});

kb('Cấp văn phòng phẩm: giỏ hàng trên điện thoại (tồn, định mức, lý do), Nhân sự duyệt riêng, điều chuyển, giao, nhận hàng; đủ màn cho Nhân sự; không tràn ngang, không lỗi JS', async () => {
  const m = await taoMoiTruong(), ad = await m.dangNhap('admin'), P = '#mod_vpp ', homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  dung((await m.goi('taikhoan_them', { taikhoan: 'nsvpp', hoten: 'Nhân sự VPP', vaitro: 'nghiepvu', matkhau: '1234' }, ad)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'nsvpp', quyen: 'VPP.NHANSU', phamVi: 'TATCA' }, ad)).ok);
  const ns = await m.dangNhap('nsvpp'), q2 = await m.dangNhap('ql02'), lam = async (a, b, t) => { const r = await m.goi(a, b, t); dung(r.ok, a + ': ' + r.error); return r; };
  await lam('vpp_cai_luu', { bat: true }, ns); await lam('vpp_ky_luu', { ky: homNay.slice(0, 7), tu: homNay, den: homNay }, ns);
  const dm = (await lam('vpp_tong_quan', {}, ns)).danhMuc;
  await lam('vpp_dinh_muc_luu', { kieu: 'CN', donVi: '*', ds: [{ mucId: dm[0].id, sl: 5 }, { mucId: dm[2].id, sl: 10 }] }, ns);
  await lam('vpp_ton_luu', { kieu: 'CN', donVi: 'CN02', ds: [{ mucId: dm[0].id, sl: 8 }] }, q2);
  const ton = (cn, i) => (m.sql('SELECT sl FROM vpp_ton WHERE kieu=? AND don_vi=? AND muc_id=?', 'CN', cn, dm[i].id)[0] || {}).sl;
  const chup = (t, n, full) => t.screenshot({ path: join(ANH_CHUP, 'vpp-' + n + '.png'), fullPage: !!full });
  const vao = async (t, u) => { await dangNhapUI(t, u); await t.waitForTimeout(1000); await t.evaluate(() => diToi('vpp')); await t.waitForSelector(P + '.mv', { state: 'visible', timeout: 10000 }); };
  const hop = async (t, w, n) => dung(await t.evaluate(() => document.documentElement.scrollWidth) <= w, n + ' không tràn ngang');
  const bam = async (t, sel, cho) => { await t.click(P + sel); if (cho) await t.waitForSelector(P + cho, { timeout: 10000 }); };
  const doiTT = tt => async () => m.sql('SELECT trang_thai t FROM vpp_phieu')[0].t === tt;
  const choTT = async (t, tt) => { for (let i = 0; i < 50 && !(await doiTT(tt)()); i++) await t.waitForTimeout(100); bang(m.sql('SELECT trang_thai t FROM vpp_phieu')[0].t, tt); await t.waitForTimeout(400); };

  const dt = await moTrinhDuyet(m, { width: 390, height: 844 }), mt = await moTrinhDuyet(m, { width: 1360, height: 900 });
  try {
    const t = dt.trang, n = mt.trang;
    await vao(t, 'ql01'); await chup(t, '1-ds-dien-thoai'); await hop(t, 390, 'danh sách');
    // Giỏ hàng: bấm ＋, vượt định mức phải có lý do, thiếu tồn thì chặn ngay và tô đỏ
    await bam(t, '[data-moi]', '[data-sl]');
    bang(await t.$$eval(P + '[data-sl]', x => x.length), 33, '33 món');
    for (let i = 0; i < 3; i++) await t.click(`${P}[data-tang="${dm[0].id}"]`);
    bang(await t.inputValue(`${P}[data-sl="${dm[0].id}"]`), '3');
    await t.fill(`${P}[data-sl="${dm[2].id}"]`, '12');
    dung(await t.isVisible(`${P}[data-mon="${dm[2].id}"] .bao`), 'báo vượt định mức ngay khi gõ');
    dung(/2 món/.test(await t.textContent(P + '#mvSoMon')) && /1 món cần duyệt riêng/.test(await t.textContent(P + '#mvSoVuot')), 'thanh giỏ đếm đúng');
    await chup(t, '2-gio-hang-dien-thoai'); await hop(t, 390, 'giỏ hàng');
    await bam(t, '[data-luu="gui"]'); await t.waitForSelector(P + '.mv-mon.thieu');
    bang(await t.$$eval(P + '.mv-mon.thieu', x => x.length), 2, 'tô đỏ 2 món chưa đếm tồn'); bang(m.sql('SELECT COUNT(*) n FROM vpp_phieu')[0].n, 0, 'chưa tạo phiếu');
    await t.fill(`${P}[data-ton="${dm[0].id}"]`, '1'); await t.fill(`${P}[data-ton="${dm[2].id}"]`, '0');
    // Tìm món không làm mất số đã nhập
    await t.fill(P + '#mvTim', 'giay'); await t.fill(P + '#mvTim', '');
    await t.click(P + '.mv-tabs [data-xemgio="1"]'); bang(await t.$$eval(P + '.mv-mon:not([hidden])', x => x.length), 2, 'xem giỏ còn 2 món'); await chup(t, '3-xem-gio');
    await t.fill(`${P}[data-gc="${dm[2].id}"]`, 'Tháng này kiểm kê lớn'); await bam(t, '[data-luu="gui"]'); await choTT(t, 'cho_duyet');
    await t.waitForSelector(P + '.mv-buoc'); await chup(t, '4-phieu-dien-thoai', true); await hop(t, 390, 'phiếu'); bang(ton('CN01', 0), 1, 'tồn đã ghi');

    // Nhân sự (máy tính): duyệt thay cấp 1, phải chọn riêng cho món vượt
    await vao(n, 'nsvpp'); await bam(n, '[data-loc=""]', '[data-mo]'); await chup(n, '5-nhan-su'); await bam(n, '[data-mo]', '[data-duyet1]');
    await bam(n, '[data-duyet1]', '#mvLoiHd .mv-bad'); await chup(n, '6-duyet-rieng', true); await choTT(n, 'cho_duyet');
    await n.locator(P + '.mv-nl:not([hidden]) input[value="dong_y"]').check(); await bam(n, '[data-duyet1]'); await choTT(n, 'cho_ns');
    await bam(n, '[data-loc=""]', '[data-mo]'); await bam(n, '[data-mo]', '[data-nsduyet]');
    await n.locator(P + '.mv-nl:not([hidden]) input[value="khong"]').check(); await bam(n, '[data-nsduyet]'); await choTT(n, 'da_duyet');
    bang(m.sql('SELECT sl_duyet s FROM vpp_dong WHERE muc_id=?', dm[2].id)[0].s, 10, 'không đồng ý phần vượt thì hạ về định mức');
    // Điều chuyển 2 từ chi nhánh còn dư ngay trên phiếu
    await n.locator(P + '[data-dctu]').first().click(); await n.waitForSelector(P + '#mvDcSl'); bang(await n.inputValue(P + '#mvDcSl'), '3', 'điền sẵn số còn cần');
    await n.fill(P + '#mvDcSl', '2'); await n.selectOption(P + '#mvDcTu', 'CN|CN02', { force: true }); await chup(n, '7-dieu-chuyen'); await bam(n, '[data-dcluu]', '[data-dat]');
    await chup(n, '8-phieu-may-tinh', true); await bam(n, '[data-dat]'); await choTT(n, 'da_dat');

    // Chi nhánh nhận điều chuyển rồi nhận hàng: tồn tự cập nhật hai bên
    await bam(t, '[data-ve]', '[data-tai]'); await bam(t, '[data-loc="viec"]', '[data-dcnhan]'); await chup(t, '9-viec-cua-toi'); await hop(t, 390, 'thẻ điều chuyển');
    await bam(t, '[data-dcnhan]'); await t.waitForSelector(P + '[data-dcnhan]', { state: 'detached' }); bang([ton('CN01', 0), ton('CN02', 0)].join(), '3,6', 'tồn sau điều chuyển');
    await bam(t, '[data-mo]', '[data-nhan]'); await chup(t, '10-nhan-hang', true); await hop(t, 390, 'nhận hàng');
    bang((await t.$$eval(P + '[data-slnhan]', x => x.map(e => e.value))).join(), '1,10', 'chỉ chờ phần mua mới');
    await t.click(P + 'button[data-nhan]'); await choTT(t, 'da_nhan'); bang([ton('CN01', 0), ton('CN01', 2)].join(), '4,10', 'nhận xong tồn tự cộng');
    // Kiểm kê
    await bam(t, '[data-ve]', '[data-kk]'); await bam(t, '[data-kk]', '[data-kiem]'); await hop(t, 390, 'kiểm kê'); await t.fill(`${P}[data-kiem="${dm[5].id}"]`, '7'); await bam(t, '[data-kkluu]');
    for (let i = 0; i < 30 && ton('CN01', 5) !== 7; i++) await t.waitForTimeout(100); bang(ton('CN01', 5), 7, 'lưu kiểm kê'); await t.waitForTimeout(400); await chup(t, '11-kiem-ke');

    // Các màn của Nhân sự, máy tính rồi điện thoại
    await bam(n, '[data-ve]', '[data-th]');
    for (const [nut, cho, ten] of [['th', '[data-excel]', '12-tong-hop'], ['tk', '#mvTkTim', '13-ton-ca-chuoi'], ['dc', '[data-dctao]', '14-ds-dieu-chuyen'], ['dm', '[data-muc]', '15-dinh-muc'], ['ch', '#mvBat', '16-cai-dat']]) {
      await bam(n, `[data-${nut}]`, cho); await n.waitForTimeout(300); await chup(n, ten); await hop(n, 1360, ten);
      if (process.env.XLSX_BUNDLE && ['th', 'tk'].includes(nut)) { const [f] = await Promise.all([n.waitForEvent('download'), n.click(P + (nut === 'th' ? '[data-excel]' : '[data-tkexcel]'))]); await f.saveAs(join(ANH_CHUP, 'vpp-' + nut + '.xlsx')); }
      await n.setViewportSize({ width: 390, height: 844 }); await n.waitForTimeout(250); await chup(n, ten + '-dt'); await hop(n, 390, ten + ' điện thoại'); await n.setViewportSize({ width: 1360, height: 900 });
      if (nut === 'dm') {   // gõ dở mà bấm về thì hỏi, bấm Huỷ thì giữ nguyên chữ
        await n.fill(`${P}[data-muc="${dm[1].id}"]`, '4'); let hoi = 0; n.once('dialog', d => { hoi++; d.dismiss(); }); await bam(n, '[data-ve]'); await n.waitForTimeout(300);
        bang(hoi, 1, 'hỏi trước khi bỏ'); bang(await n.inputValue(`${P}[data-muc="${dm[1].id}"]`), '4', 'giữ số đang gõ');
        await bam(n, '[data-dmmluu]'); for (let i = 0; i < 30 && !m.sql('SELECT 1 FROM vpp_dinh_muc WHERE muc_id=?', dm[1].id).length; i++) await n.waitForTimeout(100); await n.waitForTimeout(400);
      }
      if (nut === 'ch') { await n.locator(P + '[data-kydong]').first().click(); await n.waitForSelector(P + '[data-kydong]', { state: 'detached' }); }
      await bam(n, '[data-ve]', '[data-th]');
    }
    // Kỳ đã đóng: chi nhánh chỉ còn phiếu đột xuất
    await bam(t, '[data-ve]', '[data-tai]'); await bam(t, '[data-tai]'); await t.waitForTimeout(700); await bam(t, '[data-moi]', '#mvLoai'); bang(await t.inputValue(P + '#mvLoai'), 'dot_xuat', 'kỳ đóng thì mặc định đột xuất');
    bang(dt.loiJS.concat(mt.loiJS).length, 0, 'lỗi JS: ' + dt.loiJS.concat(mt.loiJS).join(' | '));
  } finally { await dt.trinh.close(); await mt.trinh.close(); }
});

await chayTatCa();
