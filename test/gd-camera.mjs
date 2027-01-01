/* Giao diện Camera chi nhánh trên điện thoại và máy tính (Chromium thật, D1 giả, Worker thật).
   Bắt lỗi 01/01/2027: hộp "Cài đặt chụp" trên điện thoại bị thanh tab nổi che nút Lưu/Huỷ, danh sách chi nhánh thử bị ẩn.
   Chạy: PLAYWRIGHT_DIR=<có node_modules/playwright> PLAYWRIGHT_CHROMIUM=<chromium> node --no-warnings test/gd-camera.mjs */
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
import { taoMoiTruong, kb, dung, bang, chayTatCa } from './moi-truong.mjs';
const BMB = join(import.meta.dirname, '..');
const playwright = createRequire(join(process.env.PLAYWRIGHT_DIR || process.cwd(), 'x.js'))('playwright');
const CHROMIUM = process.env.PLAYWRIGHT_CHROMIUM || '/tmp/chromium';
const API = readFileSync(join(BMB, 'admin.html'), 'utf-8').match(/API:\s*'(https:\/\/[^']+workers\.dev)'/)[1];
const LOAI = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json' };
const ANH = join(import.meta.dirname, 'anh-chup', 'camera'); mkdirSync(ANH, { recursive: true });
const MAT_KHAU = '1234';

async function chuanBi() {
  const m = await taoMoiTruong(), d = m.DB._db;
  // thêm nhiều chi nhánh cho danh sách dài như thật (~30)
  const cot = d.prepare(`PRAGMA table_info(chi_nhanh)`).all().map(c => c.name);
  const goc = d.prepare(`SELECT * FROM chi_nhanh WHERE id='CN01'`).get();
  for (let i = 0; i < 28; i++) {
    const r = { ...goc, id: 'CNX' + String(i).padStart(2, '0'), ten: ['Hoàng Diệu', 'Hùng Vương', 'Tây Hòa', 'Nguyễn Văn Tăng', 'Lê Văn Việt', 'Dương Quảng Hàm'][i % 6] + ' ' + (i + 2) };
    r.ten_ngan = r.ten;
    d.prepare(`INSERT INTO chi_nhanh (${cot.join(',')}) VALUES (${cot.map(() => '?').join(',')})`).run(...cot.map(c => r[c] ?? null));
  }
  m.admin = await m.dangNhap('admin');
  return m;
}
async function moTrinhDuyet(m, vp) {
  const trinh = await playwright.chromium.launch({ executablePath: CHROMIUM, headless: true, args: ['--no-sandbox'] });
  const ctx = await trinh.newContext({ viewport: vp, deviceScaleFactor: 1, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', hasTouch: vp.width < 600, isMobile: vp.width < 600 });
  await ctx.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin === 'https://bmb.test') {
      const f = join(BMB, decodeURIComponent(url.pathname));
      return existsSync(f) ? route.fulfill({ status: 200, contentType: LOAI[extname(f)] || 'application/octet-stream', body: readFileSync(f) }) : route.fulfill({ status: 404, body: '' });
    }
    if (req.url().startsWith(API)) {
      const res = await m.worker.fetch(new Request(req.url(), { method: req.method(), headers: req.headers(), body: ['GET', 'HEAD'].includes(req.method()) ? undefined : req.postData() }), m.env, { waitUntil: () => {} });
      return route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
    }
    return route.abort();
  });
  const trang = await ctx.newPage(), loiJS = [];
  trang.on('pageerror', e => loiJS.push(String(e.message || e)));
  trang.on('dialog', x => x.accept());
  return { trinh, trang, loiJS };
}
async function dangNhap(trang, user) {
  await trang.goto('https://bmb.test/admin.html');
  const vao = trang.locator('#app .main');
  for (let lan = 0; lan < 3 && !(await vao.isVisible()); lan++) {
    await trang.fill('#uUser', user); await trang.fill('#uPass', MAT_KHAU); await trang.click('#loginBtn');
    await trang.waitForFunction(() => { const a = document.querySelector('#app .main'); return (a && a.offsetParent !== null) || !document.querySelector('#uPass').value; }, null, { timeout: 15000 });
  }
  await vao.waitFor({ state: 'visible', timeout: 15000 });
  await trang.waitForTimeout(600);
}
/** Nút bấm được thật: nằm trọn trong màn hình và điểm giữa nút không bị phần tử khác (thanh tab, nút nổi) che. */
const bamDuoc = (trang, sel) => trang.evaluate(sel => {
  const el = document.querySelector(sel); if (!el) return 'không có ' + sel;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) return `ra ngoài màn hình (${Math.round(r.top)}–${Math.round(r.bottom)} / ${innerHeight})`;
  const tren = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return tren && (tren === el || el.contains(tren)) ? '' : 'bị che bởi ' + (tren ? (tren.id || tren.className || tren.tagName) : 'không gì');
}, sel);

for (const vp of [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 412, height: 915 }, { width: 1360, height: 900 }]) {
  kb(`Camera · Cài đặt chụp ${vp.width}px: nút Lưu/Huỷ không bị thanh tab che, danh sách chi nhánh thử hiện và cuộn được, chọn rồi lưu đúng`, async () => {
    const m = await chuanBi();
    const { trinh, trang, loiJS } = await moTrinhDuyet(m, vp);
    try {
      await dangNhap(trang, 'admin');
      await trang.evaluate(() => diToi('camera'));
      await trang.waitForSelector('#mod_camera [data-cai]', { timeout: 15000 });
      await trang.click('#mod_camera [data-cai]');
      await trang.waitForSelector('.mcam-lop [data-luucai]', { timeout: 10000 });
      await trang.waitForTimeout(300);
      bang(await bamDuoc(trang, '.mcam-lop [data-luucai]'), '', 'nút Lưu bấm được ngay khi mở');
      bang(await bamDuoc(trang, '.mcam-lop .cuoi [data-dong]'), '', 'nút Huỷ bấm được ngay khi mở');
      // cuộn xuống cuối khung rồi kiểm lại (nút dính đáy, không trôi mất)
      await trang.evaluate(() => { const h = document.querySelector('.mcam-lop .hop'); h.scrollTop = h.scrollHeight; });
      await trang.waitForTimeout(200);
      bang(await bamDuoc(trang, '.mcam-lop [data-luucai]'), '', 'nút Lưu bấm được sau khi cuộn hết');
      const dsThu = await trang.evaluate(() => { const d = document.getElementById('mcamDsThu'), h = document.querySelector('.mcam-lop .hop'), r = d.getBoundingClientRect();
        return { cao: r.height, cuon: d.scrollHeight > d.clientHeight, tranHop: h.scrollWidth > h.clientWidth + 1, tranTrang: document.documentElement.scrollWidth > innerWidth, rong: r.width, hop: h.clientWidth }; });
      dung(dsThu.cao >= 120, 'danh sách chi nhánh thử cao đủ nhìn: ' + dsThu.cao);
      dung(dsThu.cuon, 'danh sách dài nằm trong khung cuộn riêng');
      dung(!dsThu.tranHop && !dsThu.tranTrang, 'không tràn ngang');
      dung(dsThu.rong >= dsThu.hop - 40, 'danh sách chi nhánh thử chiếm cả hàng: ' + dsThu.rong + '/' + dsThu.hop);
      await trang.screenshot({ path: join(ANH, `cai-dat-${vp.width}.png`) });
      // tìm theo tên không dấu rồi chọn
      await trang.fill('#mcamTimThu', 'tay hoa');
      await trang.waitForTimeout(150);
      const hien = await trang.evaluate(() => [...document.querySelectorAll('#mcamDsThu label[data-ten]')].filter(x => getComputedStyle(x).display !== 'none').length);
      dung(hien >= 1 && hien < 10, 'ô tìm lọc được chi nhánh: còn ' + hien);
      const muc = trang.locator('#mcamDsThu label[data-ten]:visible').first();
      const tenChon = (await muc.textContent()).trim();
      await muc.click();
      await trang.selectOption('#mcamCapNhat', '1');
      bang(await bamDuoc(trang, '.mcam-lop [data-luucai]'), '', 'nút Lưu bấm được sau khi tìm');
      await trang.click('.mcam-lop [data-luucai]');
      await trang.waitForSelector('.mcam-lop', { state: 'detached', timeout: 10000 });
      const cnThu = m.sql(`SELECT gia_tri FROM cam_cai WHERE khoa='cnThu'`)[0]?.gia_tri;
      bang(m.sql(`SELECT ten_ngan FROM chi_nhanh WHERE id='${cnThu}'`)[0]?.ten_ngan, tenChon, 'lưu đúng chi nhánh thử đã chọn');
      bang(m.sql(`SELECT gia_tri FROM cam_cai WHERE khoa='capNhat'`)[0]?.gia_tri, '1', 'lưu chế độ cập nhật');
      // mở lại: chi nhánh đã chọn hiện ở tiêu đề và được tick sẵn
      await trang.click('#mod_camera [data-cai]');
      await trang.waitForSelector('.mcam-lop [data-luucai]', { timeout: 10000 });
      dung((await trang.locator('.mcam-lop').textContent()).includes('đang chọn ' + tenChon), 'mở lại thấy chi nhánh đang chọn');
      bang(await trang.locator(`#mcamDsThu input[value="${cnThu}"]`).isChecked(), true, 'mở lại đã tick sẵn');
      bang(loiJS.join(' | '), '', 'không lỗi JS');
    } finally { await trinh.close(); }
  });
}

kb('Camera · Thêm camera trên điện thoại 360px: nút Lưu không bị che', async () => {
  const m = await chuanBi();
  const { trinh, trang, loiJS } = await moTrinhDuyet(m, { width: 360, height: 640 });
  try {
    await dangNhap(trang, 'admin');
    await trang.evaluate(() => diToi('camera'));
    await trang.waitForSelector('#mod_camera [data-mo]', { timeout: 15000 });
    await trang.click('#mod_camera [data-mo]');
    await trang.waitForSelector('#mod_camera [data-them]', { timeout: 10000 });
    await trang.click('#mod_camera [data-them]');
    await trang.waitForSelector('.mcam-lop [data-luucam]', { timeout: 10000 });
    await trang.waitForTimeout(300);
    bang(await bamDuoc(trang, '.mcam-lop [data-luucam]'), '', 'nút Lưu camera bấm được');
    await trang.screenshot({ path: join(ANH, 'them-camera-360.png') });
    bang(loiJS.join(' | '), '', 'không lỗi JS');
  } finally { await trinh.close(); }
});

await chayTatCa();
