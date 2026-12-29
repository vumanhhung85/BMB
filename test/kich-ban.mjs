/* Bộ kịch bản nghiệp vụ Worker BMB — chạy:   node --no-warnings test/kich-ban.mjs
   Phủ: đăng nhập/quyền, vòng đời sự cố, tải phần thay đổi (delta), Telegram riêng (gồm 2 lỗi thật đã
   gặp 27/09/2026), trao đổi theo sự cố (05/11/2026), kiểm tên action. Mỗi lỗi thật gặp sau này = thêm
   1 kịch bản tái hiện đúng trình tự thật vào đây. */
import { taoMoiTruong, kb, dung, bang, chayTatCa, DUONG_WORKER } from './moi-truong.mjs';
import { kiemTraAction } from './kiem-action.mjs';

const ANH_NHO = 'data:image/jpeg;base64,' + Buffer.from('anh-test-' + 'x'.repeat(200)).toString('base64');
const anhCo = soByte => 'data:image/jpeg;base64,' + Buffer.alloc(soByte, 7).toString('base64');

/** Môi trường + đăng nhập sẵn 5 tài khoản + 1 sự cố của Tây Hòa (CN01) đã giao cho kt1 (đang xử lý). */
async function chuanBi(tuyChon) {
  const m = await taoMoiTruong(tuyChon);
  const tk = {};
  for (const u of ['admin', 'ql01', 'ql02', 'kt1', 'ktm1']) tk[u] = await m.dangNhap(u);
  m.tk = tk;
  m.taoVaGiao = async (moTa = 'Mic phòng 5 rè') => {
    const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa, phong: 'P5' }, tk.ql01);
    dung(t.ok, 'tạo sự cố: ' + t.error);
    bang((await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo, mucDo: 3 }, tk.admin)).ok, true, 'tiếp nhận');
    bang((await m.goi('suco_dieuphoi', { maSuCo: t.maSuCo, kyThuat: 'kt1' }, tk.admin)).ok, true, 'điều phối');
    bang((await m.goi('suco_nhanviec', { maSuCo: t.maSuCo }, tk.kt1)).ok, true, 'nhận việc');
    bang((await m.goi('suco_batdau', { maSuCo: t.maSuCo }, tk.kt1)).ok, true, 'bắt đầu');
    return t.maSuCo;
  };
  return m;
}

console.log('Worker: ' + DUONG_WORKER + '\n');

/* ───────── đăng nhập & quyền ───────── */
kb('Đăng nhập đủ 5 vai trò; sai mật khẩu bị từ chối', async () => {
  const m = await chuanBi();
  dung(Object.values(m.tk).every(Boolean));
  bang((await m.goi('login', { user: 'ql01', hash: 'sai', thietBi: 'x' })).error, 'BAD_LOGIN');
});
kb('Đặt lại mật khẩu hàng loạt: máy chủ đòi chữ XACNHAN (gọi thẳng API không được bỏ qua); chỉ admin; có chữ xác nhận mới đổi', async () => {
  const m = await chuanBi();
  const hashCu = () => m.sql(`SELECT username, mat_khau_hash h FROM tai_khoan ORDER BY username`).map(r => r.username + ':' + r.h).join('|');
  const truoc = hashCu();
  bang((await m.goi('taikhoan_reset_all_pass', {}, m.tk.ql01)).error, 'FORBIDDEN', 'quản lý không được');
  bang((await m.goi('taikhoan_reset_all_pass', {}, m.tk.admin)).error, 'CAN_XAC_NHAN', 'admin thiếu chữ xác nhận');
  bang((await m.goi('taikhoan_reset_all_pass', { xacNhan: 'xacnhanne' }, m.tk.admin)).error, 'CAN_XAC_NHAN', 'sai chữ xác nhận');
  bang(hashCu(), truoc, 'chưa xác nhận thì không đổi mật khẩu nào');
  dung(await m.goi('list', {}, m.tk.ql01).then(j => j.ok), 'phiên quản lý còn nguyên');
  const j = await m.goi('taikhoan_reset_all_pass', { xacNhan: 'XACNHAN' }, m.tk.admin);
  dung(j.ok && j.soLuong >= 4, 'có xác nhận thì chạy: ' + JSON.stringify(j));
  dung(hashCu() !== truoc, 'mật khẩu đã đổi');
});
kb('Khoá đăng nhập theo (tên + IP): người lạ ở IP khác không khoá được người thật; đặt lại mật khẩu / nút Mở khoá thì vào được ngay; hết 15 phút tự mở', async () => {
  const m = await chuanBi();
  const dn = (user, hash, ip) => m.worker.fetch(new Request('https://bmb-test.local/', {
    method: 'POST', headers: { 'Content-Type': 'text/plain', ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
    body: JSON.stringify({ action: 'login', user, hash, thietBi: 'x' })
  }), m.env, { waitUntil: () => {} }).then(r => r.json());
  const { createHash } = await import('node:crypto');
  const h = (u, p) => createHash('sha256').update(u + '::' + p + '::boom').digest('hex');
  // người lạ gõ sai 6 lần từ IP 9.9.9.9 → bị khoá ở IP đó
  for (let i = 0; i < 5; i++) bang((await dn('ql01', 'sai', '9.9.9.9')).error, 'BAD_LOGIN');
  bang((await dn('ql01', 'sai', '9.9.9.9')).error, 'LOCKED', 'IP lạ bị khoá');
  bang((await dn('ql01', h('ql01', '1234'), '9.9.9.9')).error, 'LOCKED', 'dù đúng mật khẩu, ở IP đã khoá vẫn chờ');
  dung((await dn('ql01', h('ql01', '1234'), '1.1.1.1')).ok, 'người thật ở IP khác vẫn vào được');
  // quên mật khẩu: gõ sai 5 lần ở IP của mình, rồi IT đặt lại mật khẩu → vào ngay
  for (let i = 0; i < 5; i++) await dn('ql02', 'sai', '2.2.2.2');
  bang((await dn('ql02', h('ql02', '1234'), '2.2.2.2')).error, 'LOCKED');
  dung((await m.goi('taikhoan_doimk', { taikhoan: 'ql02', matkhauMoi: 'moi5678' }, m.tk.admin)).ok);
  dung((await dn('ql02', h('ql02', 'moi5678'), '2.2.2.2')).ok, 'IT đặt lại mật khẩu thì vào ngay, không đợi 15 phút');
  // nút Mở khoá: chỉ admin
  for (let i = 0; i < 5; i++) await dn('kt1', 'sai', '3.3.3.3');
  bang((await dn('kt1', h('kt1', '1234'), '3.3.3.3')).error, 'LOCKED');
  bang((await m.goi('taikhoan_mo_khoa', { taikhoan: 'kt1' }, m.tk.ql01)).error, 'FORBIDDEN');
  dung((await m.goi('taikhoan_mo_khoa', { taikhoan: 'kt1' }, m.tk.admin)).ok);
  dung((await dn('kt1', h('kt1', '1234'), '3.3.3.3')).ok, 'mở khoá xong vào được');
  // hết 15 phút tự mở
  for (let i = 0; i < 5; i++) await dn('ktm1', 'sai', '4.4.4.4');
  bang((await dn('ktm1', h('ktm1', '1234'), '4.4.4.4')).error, 'LOCKED');
  m.sql(`SELECT 1`); m.DB._db.prepare(`UPDATE nhat_ky SET luc = luc - 16*60*1000 WHERE loai='BAD_LOGIN'`).run();
  dung((await dn('ktm1', h('ktm1', '1234'), '4.4.4.4')).ok, 'hết 15 phút tự mở');
});
kb('Giám sát: mặc định KHÔNG thấy SĐT khách; được tick DANHGIA.XEM_SDT thì thấy; vẫn xem được đánh giá', async () => {
  const m = await chuanBi();
  dung((await m.goi('taikhoan_them', { taikhoan: 'gs9', hoten: 'Giám sát', vaitro: 'giamsat', matkhau: '1234' }, m.tk.admin)).ok);
  const gs = await m.dangNhap('gs9');
  let q = await m.goi('quyen_cua_toi', {}, gs);
  dung(q.quyen['DANHGIA.XEM'], 'vẫn xem được đánh giá');
  dung(!q.quyen['DANHGIA.XEM_SDT'], 'không còn SĐT mặc định: ' + JSON.stringify(q.quyen));
  dung((await m.goi('quyen_cap', { taikhoan: 'gs9', quyen: 'DANHGIA.XEM_SDT', phamVi: 'TATCA' }, m.tk.admin)).ok);
  q = await m.goi('quyen_cua_toi', {}, gs);
  dung(q.quyen['DANHGIA.XEM_SDT'], 'tick xong thì có');
});
kb('Action không có trong Worker → CHUA_HO_TRO (không im lặng)', async () => {
  const m = await chuanBi();
  bang((await m.goi('khong_co_that', {}, m.tk.admin)).error, 'CHUA_HO_TRO');
});

/* ───────── vòng đời sự cố ───────── */
kb('Vòng đời đủ bước: báo → tiếp nhận → điều phối → xử lý → chưa xong → xong → đóng', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  let r = await m.goi('suco_baoxong', { maSuCo: ma, ghiChu: 'Thay dây mic', anh: [ANH_NHO] }, m.tk.kt1);
  dung(r.ok, 'báo xong: ' + r.error);
  dung([...m.ANH._kho.keys()].some(k => k.startsWith('suco/' + ma + '/hoanthanh_')), 'ảnh hoàn thành phải lên R2');
  r = await m.goi('suco_xacnhan', { maSuCo: ma, xong: false, moTaBoSung: 'Vẫn rè' }, m.tk.ql01);
  dung(r.ok);
  bang(m.sql('SELECT so_lan_quay_lai n FROM su_co WHERE ma_su_co=?', ma)[0].n, 1, 'số lần quay lại');
  dung((await m.goi('suco_baoxong', { maSuCo: ma }, m.tk.kt1)).ok);
  dung((await m.goi('suco_xacnhan', { maSuCo: ma, xong: true }, m.tk.ql01)).ok);
  dung((await m.goi('suco_dong', { maSuCo: ma }, m.tk.admin)).ok);
  bang(m.sql('SELECT trang_thai t FROM su_co WHERE ma_su_co=?', ma)[0].t, 'dong');
});
kb('Báo trùng trong 15 phút bị chặn (TRUNG_LAP)', async () => {
  const m = await chuanBi();
  dung((await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P1' }, m.tk.ql01)).ok);
  bang((await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'loa rè ', phong: 'p1' }, m.tk.ql01)).error, 'TRUNG_LAP');
});
kb('Phân quyền: kỹ thuật không tiếp nhận được; chi nhánh khác không xem được', async () => {
  const m = await chuanBi();
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Tivi mất tiếng' }, m.tk.ql01);
  bang((await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo }, m.tk.kt1)).error, 'FORBIDDEN');
  const ds = await m.goi('suco_list', {}, m.tk.ql02);
  dung(!ds.data.some(x => x.maSuCo === t.maSuCo), 'Nguyễn Văn Tăng không được thấy sự cố của Tây Hòa');
  bang((await m.goi('suco_lichsu', { maSuCo: t.maSuCo }, m.tk.ql02)).error, 'FORBIDDEN');
});
kb('Tải phần thay đổi (delta) chỉ trả ticket vừa đổi', async () => {
  const m = await chuanBi();
  const a = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Một' }, m.tk.ql01);
  const ds = await m.goi('suco_list', {}, m.tk.admin);
  await new Promise(r => setTimeout(r, 5));
  const b = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Hai', phong: 'P2' }, m.tk.ql01);
  const d = await m.goi('suco_list', { sau: ds.moc }, m.tk.admin);
  dung(d.delta, 'phải là delta');
  dung(d.data.some(x => x.maSuCo === b.maSuCo), 'có ticket mới');
  dung(a.ok);
});

/* ───────── Telegram riêng ───────── */
kb('Kết nối Telegram qua link /start; secret sai bị chặn 403', async () => {
  const m = await chuanBi();
  const r = await m.goi('tg_tao_ma', {}, m.tk.kt1);
  dung(r.ok, 'tạo mã: ' + r.error);
  const ma = r.link.split('start=')[1];
  bang(await m.webhook({ message: { chat: { id: 555, type: 'private' }, from: { username: 'kt1tg' }, text: '/start ' + ma } }, true), 403);
  bang(await m.webhook({ message: { chat: { id: 555, type: 'private' }, from: { username: 'kt1tg' }, text: '/start ' + ma } }), 200);
  bang((await m.goi('tg_trang_thai', {}, m.tk.kt1)).ketNoi, true);
});
kb('Lỗi thật 27/09: app tạo sẵn mã thứ 2 — mã thứ 1 vẫn dùng được', async () => {
  const m = await chuanBi();
  const ma1 = (await m.goi('tg_tao_ma', {}, m.tk.ql01)).link.split('start=')[1];
  await m.goi('tg_tao_ma', {}, m.tk.ql01);            // app tự tạo mã "lần sau" ~1,5 giây sau cú bấm
  await m.webhook({ message: { chat: { id: 777, type: 'private' }, text: '/start ' + ma1 } });
  bang((await m.goi('tg_trang_thai', {}, m.tk.ql01)).ketNoi, true, 'mã đầu phải còn hiệu lực');
});
kb('Tạm dừng thì không nhận; người dùng chặn bot (403) thì tự gỡ kết nối', async () => {
  const m = await chuanBi();
  await m.noiTG('kt1', 900); await m.noiTG('ql01', 901);
  await m.goi('tg_tam_dung', { bat: true }, m.tk.kt1);
  m.chanTG.add('901');
  m.xoaTin();
  await m.taoVaGiao();
  bang(m.tin(900).length, 0, 'kt1 đang tạm dừng');
  bang(m.sql("SELECT tg_chat_id c FROM tai_khoan WHERE username='ql01'")[0].c, '', 'ql01 chặn bot → đã gỡ');
});

/* ───────── TRAO ĐỔI THEO SỰ CỐ (mới 05/11/2026) ───────── */
kb('Trao đổi: chi nhánh nhắn → chỉ kỹ thuật được giao nhận tin (không tự báo mình, không ồn nhóm)', async () => {
  const m = await chuanBi();
  await m.noiTG('kt1', 900); await m.noiTG('ql01', 901);
  const ma = await m.taoVaGiao();
  m.xoaTin();
  const r = await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Mic tay phải rè, tay trái ổn' }, m.tk.ql01);
  dung(r.ok, 'gửi: ' + r.error);
  bang(r.muc.hanhDong, 'TRAO_DOI');
  bang(m.tin(900).length, 1, 'kt1 nhận 1 tin');
  dung(m.tin(900)[0].text.includes('Mic tay phải rè'), 'tin có nội dung');
  const nut = m.tin(900)[0].reply_markup.inline_keyboard[0][0];
  dung(nut.url.includes('?ticket=' + ma) && nut.url.endsWith('&traodoi=1'), 'nút mở thẳng khung trao đổi: ' + nut.url);
  bang(m.tin(901).length, 0, 'người gửi không nhận lại tin của mình');
  bang(m.tin('-100nhom').length, 0, 'đã có kỹ thuật phụ trách → không báo nhóm chung');
});
kb('Trao đổi: kỹ thuật trả lời kèm ảnh → quản lý chi nhánh nhận; lịch sử có ảnh; đếm số tin', async () => {
  const m = await chuanBi();
  await m.noiTG('kt1', 900); await m.noiTG('ql01', 901);
  const ma = await m.taoVaGiao();
  await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Hỏi: phòng mấy?' }, m.tk.ql01);
  m.xoaTin();
  const r = await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Đã tới, gửi ảnh dây', anh: [ANH_NHO, ANH_NHO] }, m.tk.kt1);
  dung(r.ok, r.error);
  bang(r.muc.anh.length, 2);
  dung(m.tin(901).length === 1 && m.tin(901)[0].text.includes('Kèm 2 ảnh'), 'ql01 nhận tin kèm số ảnh');
  dung([...m.ANH._kho.keys()].filter(k => k.includes('/traodoi_')).length === 2, '2 ảnh lên R2');
  const ls = await m.goi('suco_lichsu', { maSuCo: ma }, m.tk.ql01);
  const td = ls.data.filter(l => l.hanhDong === 'TRAO_DOI');
  bang(td.length, 2, 'lịch sử có 2 dòng trao đổi');
  bang(td[1].anh.length, 2, 'dòng sau có 2 ảnh');
  bang(td[1].tenNguoi, 'Kỹ thuật Một', 'lịch sử trả họ tên người nhắn');
  const ds = await m.goi('suco_list', {}, m.tk.admin);
  bang(ds.data.find(x => x.maSuCo === ma).soTraoDoi, 2, 'soTraoDoi');
});
kb('Trao đổi: chi nhánh khác / kỹ thuật không được giao → FORBIDDEN', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  bang((await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'x' }, m.tk.ql02)).error, 'FORBIDDEN');
  bang((await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'x' }, m.tk.ktm1)).error, 'FORBIDDEN');
  dung((await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Admin nhắc' }, m.tk.admin)).ok, 'admin luôn được');
});
kb('Trao đổi: chặn nội dung rỗng, ảnh sai định dạng, ảnh quá 3MB, quá 6 ảnh', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  const g = b => m.goi('suco_traodoi', { maSuCo: ma, ...b }, m.tk.ql01);
  bang((await g({ noiDung: '   ' })).error, 'CAN_NOI_DUNG');
  bang((await g({ noiDung: 'a', anh: ['data:image/svg+xml;base64,PHN2Zz4='] })).error, 'ANH_LOI');
  bang((await g({ noiDung: 'a', anh: 'khong-phai-mang' })).error, 'ANH_LOI');
  bang((await g({ anh: [anhCo(3 * 1024 * 1024 + 10)] })).error, 'ANH_QUA_LON');
  bang((await g({ anh: Array(7).fill(ANH_NHO) })).error, 'QUA_NHIEU_ANH');
  bang(m.sql("SELECT COUNT(*) n FROM lich_su_xu_ly WHERE hanh_dong='TRAO_DOI'")[0].n, 0, 'không ghi gì khi bị chặn');
  dung((await g({ anh: [anhCo(500 * 1024)] })).ok, 'ảnh 500KB (cỡ thật sau khi nén) phải qua');
});
kb('Trao đổi khi CHƯA có kỹ thuật phụ trách → báo nhóm chung để admin trả lời', async () => {
  const m = await chuanBi();
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Máy lạnh chảy nước' }, m.tk.ql01);
  m.xoaTin();
  dung((await m.goi('suco_traodoi', { maSuCo: t.maSuCo, noiDung: 'Gấp, khách đang phàn nàn' }, m.tk.ql01)).ok);
  dung(m.tin('-100nhom').length === 1 && m.tin('-100nhom')[0].text.includes('Gấp, khách'), 'nhóm chung nhận');
  m.xoaTin();
  dung((await m.goi('suco_traodoi', { maSuCo: t.maSuCo, noiDung: 'Đã biết, đang sắp xếp' }, m.tk.admin)).ok);
  bang(m.tin('-100nhom').length, 0, 'admin tự trả lời thì không báo lại nhóm');
});
kb('Trao đổi trên ticket đã đóng → DA_DONG; lịch sử ticket đã đóng vẫn xem được', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  await m.goi('suco_baoxong', { maSuCo: ma }, m.tk.kt1);
  await m.goi('suco_xacnhan', { maSuCo: ma, xong: true }, m.tk.ql01);
  await m.goi('suco_dong', { maSuCo: ma }, m.tk.admin);
  bang((await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'x' }, m.tk.ql01)).error, 'DA_DONG');
  dung((await m.goi('suco_lichsu', { maSuCo: ma }, m.tk.ql01)).ok);
});
kb('Trao đổi làm máy khác thấy ngay qua delta (cap_nhat_luc được cập nhật)', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  const moc = (await m.goi('suco_list', {}, m.tk.kt1)).moc;
  await new Promise(r => setTimeout(r, 5));
  m.sql('UPDATE su_co SET cap_nhat_luc=? WHERE ma_su_co=?', moc - 60000, ma);   // giả như ticket không đổi từ lâu
  await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Mới nhắn' }, m.tk.ql01);
  const d = await m.goi('suco_list', { sau: moc }, m.tk.kt1);
  dung(d.delta && d.data.some(x => x.maSuCo === ma && x.soTraoDoi === 1), 'kỹ thuật thấy số tin mới');
});
kb('Trao đổi: chữ đặc biệt (< > &) không phá tin Telegram; giữ xuống dòng', async () => {
  const m = await chuanBi();
  await m.noiTG('kt1', 900);
  const ma = await m.taoVaGiao();
  m.xoaTin();
  const r = await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Dây <b>đỏ</b> & xanh\nDòng 2' }, m.tk.ql01);
  dung(r.ok);
  const t = m.tin(900)[0].text;
  dung(t.includes('&lt;b&gt;đỏ&lt;/b&gt; &amp; xanh'), 'phải escape HTML');
  bang(r.muc.ghiChu, 'Dây <b>đỏ</b> & xanh\nDòng 2', 'lưu nguyên văn kèm xuống dòng');
});
kb('Trao đổi trong giờ yên lặng → tin vẫn tới nhưng không kêu', async () => {
  const m = await chuanBi({ caiDat: { yen_lang_bat: 'Y', yen_lang_tu: 0, yen_lang_den: 23 } });
  await m.noiTG('kt1', 900);
  const ma = await m.taoVaGiao();
  m.xoaTin();
  await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'Đêm khuya' }, m.tk.ql01);
  const gioVN = new Date(Date.now() + 7 * 3600e3).getUTCHours();
  bang(m.tin(900)[0].disable_notification, gioVN < 23, 'im lặng đúng khung giờ');
});
kb('DB cũ chưa có cột trao đổi: lịch sử vẫn đọc được, lần nhắn đầu tự thêm cột', async () => {
  const m = await chuanBi();
  // D1 thật đã có 2 cột này từ 05/11/2026 → tự xoá để dựng lại đúng "DB cũ" (schema lấy từ D1 thật vẫn chạy được).
  if (m.sql('PRAGMA table_info(lich_su_xu_ly)').some(c => c.name === 'anh')) m.sql('ALTER TABLE lich_su_xu_ly DROP COLUMN anh');
  if (m.sql('PRAGMA table_info(su_co)').some(c => c.name === 'so_trao_doi')) m.sql('ALTER TABLE su_co DROP COLUMN so_trao_doi');
  const ma = await m.taoVaGiao();
  const truoc = m.sql('PRAGMA table_info(lich_su_xu_ly)').map(c => c.name);
  dung(!truoc.includes('anh'), 'DB cũ chưa có cột anh');
  const ls = await m.goi('suco_lichsu', { maSuCo: ma }, m.tk.ql01);
  dung(ls.ok && ls.data.every(l => Array.isArray(l.anh)), 'dòng cũ trả anh = []');
  dung((await m.goi('suco_traodoi', { maSuCo: ma, noiDung: 'x' }, m.tk.ql01)).ok);
  dung(m.sql('PRAGMA table_info(su_co)').some(c => c.name === 'so_trao_doi'), 'đã thêm su_co.so_trao_doi');
  dung(m.sql("SELECT 1 FROM nhat_ky WHERE loai='MIGRATE' AND noi_dung LIKE '%trao đổi%'").length === 1, 'ghi nhật ký MIGRATE');
});

/* ───────── khôi phục mật khẩu admin qua Telegram chủ hệ thống (13/11/2026) ───────── */
const CHU = '777001';
const maTrongTin = tin => (String((tin[tin.length - 1] || {}).text || '').match(/<code>(\d{8})<\/code>/) || [])[1];
const doiGio = (m, soPhutLui) => m.sql(`UPDATE nhat_ky SET luc = luc - ? WHERE loai='QUENMK_GUI'`, soPhutLui * 60e3);

kb('Quên mật khẩu admin: mã về Telegram chủ → đặt lại → vào bằng mật khẩu mới, cũ mất, phiên cũ bị đá, hết khoá', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  for (let i = 0; i < 5; i++) await m.goi('login', { user: 'admin', hash: 'sai', thietBi: 'x' });
  bang((await m.goi('login', { user: 'admin', hash: 'sai', thietBi: 'x' })).error, 'LOCKED', 'đang bị khoá');
  m.xoaTin();
  bang((await m.goi('quenmk_gui', { user: 'admin' })).ok, true);
  const ma = maTrongTin(m.tin(CHU));
  dung(ma && ma.length === 8, 'mã 8 số tới đúng chat chủ hệ thống');
  bang(m.tin(CHU).length, 1, 'chỉ 1 tin');
  bang(m.tin('-100nhom').length, 0, 'KHÔNG lộ mã vào nhóm chung');
  bang((await m.goi('quenmk_doi', { user: 'admin', ma: '00000000', matkhauMoi: 'MoiMoi123' })).error, 'MA_SAI');
  bang((await m.goi('quenmk_doi', { user: 'admin', ma, matkhauMoi: 'ab' })).error, 'BAD_PASS', 'mật khẩu quá ngắn');
  const r = await m.goi('quenmk_doi', { user: 'admin', ma, matkhauMoi: 'MoiMoi123' });
  dung(r.ok, 'đặt lại: ' + r.error);
  bang((await m.goi('quenmk_doi', { user: 'admin', ma, matkhauMoi: 'KhacKhac1' })).error, 'MA_SAI', 'mã dùng 1 lần');
  bang((await m.goi('login', { user: 'admin', hash: (await import('node:crypto')).createHash('sha256').update('admin::1234::boom').digest('hex'), thietBi: 'y' })).ok, false, 'mật khẩu cũ hết tác dụng');
  const h = (await import('node:crypto')).createHash('sha256').update('admin::MoiMoi123::boom').digest('hex');
  dung((await m.goi('login', { user: 'admin', hash: h, thietBi: 'z' })).ok, 'mật khẩu mới vào được (kể cả khi trước đó bị khoá)');
  bang((await m.goi('khoi_dong', {}, m.tk.admin)).error, 'BAD_TOKEN', 'phiên cũ bị đá');
  dung(m.tin(CHU).some(t => /vừa được đặt lại/.test(t.text)), 'chủ hệ thống được báo đã đặt lại');
  bang(m.sql('SELECT COUNT(*) n FROM khoi_phuc_mk')[0].n, 0, 'mã đã xoá');
});
kb('Quên mật khẩu: tài khoản không phải admin / không tồn tại → trả lời y hệt, KHÔNG gửi mã, KHÔNG đổi gì', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  m.xoaTin();
  const a = await m.goi('quenmk_gui', { user: 'ql01' }), b = await m.goi('quenmk_gui', { user: 'khongcothat' }), c = await m.goi('quenmk_gui', { user: 'admin' });
  bang(JSON.stringify(a), JSON.stringify(b), 'quản lý & tài khoản ma trả lời giống nhau');
  bang(JSON.stringify(a), JSON.stringify(c), 'admin thật cũng trả lời giống (không dò được)');
  bang(m.tin(CHU).length, 1, 'chỉ admin thật mới có tin');
  bang(m.sql('SELECT COUNT(*) n FROM khoi_phuc_mk WHERE username IN (?,?)', 'ql01', 'khongcothat')[0].n, 0);
  bang((await m.goi('quenmk_doi', { user: 'ql01', ma: '12345678', matkhauMoi: 'XxXxXx1' })).error, 'MA_SAI');
});
kb('Quên mật khẩu: chưa khai chủ hệ thống → CHUA_CAU_HINH; gửi dồn → THU_LAI_SAU; mã hết hạn / sai 5 lần → huỷ', async () => {
  const m0 = await chuanBi();
  bang((await m0.goi('quenmk_gui', { user: 'admin' })).error, 'CHUA_CAU_HINH');
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  dung((await m.goi('quenmk_gui', { user: 'admin' })).ok);
  bang((await m.goi('quenmk_gui', { user: 'admin' })).error, 'THU_LAI_SAU', 'trong 60 giây');
  const ma1 = maTrongTin(m.tin(CHU));
  doiGio(m, 2);
  dung((await m.goi('quenmk_gui', { user: 'admin' })).ok, 'qua 60 giây gửi lại được');
  const ma2 = maTrongTin(m.tin(CHU));
  bang((await m.goi('quenmk_doi', { user: 'admin', ma: ma1 === ma2 ? '11111111' : ma1, matkhauMoi: 'MoiMoi123' })).error, 'MA_SAI', 'mã cũ vô hiệu khi có mã mới');
  m.sql('UPDATE khoi_phuc_mk SET het_han=? WHERE username=?', Date.now() - 1, 'admin');
  bang((await m.goi('quenmk_doi', { user: 'admin', ma: ma2, matkhauMoi: 'MoiMoi123' })).error, 'MA_SAI', 'mã hết hạn');
  doiGio(m, 2); dung((await m.goi('quenmk_gui', { user: 'admin' })).ok);
  const ma3 = maTrongTin(m.tin(CHU));
  for (let i = 0; i < 5; i++) await m.goi('quenmk_doi', { user: 'admin', ma: ma3 === '99999999' ? '11111111' : '99999999', matkhauMoi: 'MoiMoi123' });
  bang((await m.goi('quenmk_doi', { user: 'admin', ma: ma3, matkhauMoi: 'MoiMoi123' })).error, 'MA_SAI', 'sai 5 lần → mã đúng cũng bị huỷ');
});
kb('Giới hạn gửi: tối đa 5 mã/giờ cho mỗi tài khoản', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  let ok = 0, chan = 0;
  for (let i = 0; i < 8; i++) { const r = await m.goi('quenmk_gui', { user: 'admin' }); r.ok ? ok++ : chan++; doiGio(m, 2); }
  bang(ok, 5, 'đúng 5 mã được gửi'); bang(chan, 3);
});
kb('App/phiên admin KHÔNG sửa được kênh cứu hộ (khoiphuc_*); khoá thường vẫn sửa được', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  bang((await m.goi('settings_set', { key: 'khoiphuc_tg_chat_id', value: '999' }, m.tk.admin)).error, 'KHOA_BI_CHAN');
  bang((await m.goi('settings_set', { key: 'KHOIPHUC_moi', value: '1' }, m.tk.admin)).error, 'KHOA_BI_CHAN', 'không phân biệt hoa thường');
  bang(m.sql(`SELECT gia_tri v FROM cai_dat WHERE khoa='khoiphuc_tg_chat_id'`)[0].v, CHU, 'giá trị giữ nguyên');
  dung((await m.goi('settings_set', { key: 'tondong_gio', value: '9' }, m.tk.admin)).ok, 'khoá thường vẫn sửa');
  dung(m.sql(`SELECT 1 FROM nhat_ky WHERE loai='SETTING_BI_CHAN'`).length >= 1, 'có ghi nhật ký cố sửa');
});
kb('sadmin (siêu admin thứ hai): tạo → chủ hệ thống được báo; hai bên đổi được mật khẩu của nhau; mỗi lần đều báo', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  m.xoaTin();
  const t = await m.goi('taikhoan_them', { taikhoan: 'sadmin', hoten: 'Siêu admin', vaitro: 'admin', sieuAdmin: true, matkhau: 'Tam12345' }, m.tk.admin);
  dung(t.ok, 'tạo sadmin: ' + t.error);
  dung(m.tin(CHU).some(x => /ADMIN<\/b> mới.*sadmin/s.test(x.text) && /siêu admin/.test(x.text)), 'báo chủ hệ thống khi có admin mới');
  bang(m.sql(`SELECT sieu_admin s FROM tai_khoan WHERE username='sadmin'`)[0].s, 1);
  const tokS = await m.dangNhap('sadmin', 'Tam12345');
  m.xoaTin();
  dung((await m.goi('taikhoan_doimk', { taikhoan: 'admin', matkhauMoi: 'DoiBoi_S1' }, tokS)).ok, 'sadmin đổi mật khẩu admin');
  dung(m.tin(CHU).some(x => /ĐẶT LẠI MẬT KHẨU.*admin/s.test(x.text)), 'báo khi admin bị đổi mật khẩu');
  const tokA = await m.dangNhap('admin', 'DoiBoi_S1');
  m.xoaTin();
  dung((await m.goi('taikhoan_doimk', { taikhoan: 'sadmin', matkhauMoi: 'DoiBoi_A1' }, tokA)).ok, 'admin đổi mật khẩu sadmin');
  bang(m.tin(CHU).length, 1);
  m.xoaTin();
  dung((await m.goi('taikhoan_doimk', { taikhoan: 'ql01', matkhauMoi: 'QlMoi1234' }, tokA)).ok);
  bang(m.tin(CHU).length, 0, 'đổi mật khẩu quản lý thường: KHÔNG báo (tránh ồn)');
  const sua = await m.goi('taikhoan_sua', { taikhoan: 'ql02', hoten: 'Quản lý', vaitro: 'admin', sieuAdmin: false }, tokA);
  dung(sua.ok, 'nâng ql02 lên admin: ' + sua.error);
  dung(m.tin(CHU).some(x => /quyền admin/i.test(x.text)), 'báo khi nâng quyền admin');
});
kb('/chatid riêng: bot trả đúng số chat để khai kênh cứu hộ (kể cả khi chưa kết nối tài khoản nào)', async () => {
  const m = await chuanBi();
  m.xoaTin();
  await m.webhook({ update_id: 1, message: { message_id: 1, chat: { id: 424242, type: 'private' }, from: { id: 424242 }, text: '/chatid' } });
  dung(m.tin(424242).some(t => /<code>424242<\/code>/.test(t.text)), 'trả Chat ID');
});
kb('Trạng thái/tin thử kênh cứu hộ: chỉ admin; chưa khai thì báo rõ', async () => {
  const m = await chuanBi({ caiDat: { khoiphuc_tg_chat_id: CHU } });
  bang((await m.goi('khoiphuc_tg_trangthai', {}, m.tk.ql01)).error, 'FORBIDDEN');
  const t = await m.goi('khoiphuc_tg_trangthai', {}, m.tk.admin);
  dung(t.ok && t.daCauHinh && t.duoi === '…001', 'chỉ lộ đuôi số');
  m.xoaTin();
  dung((await m.goi('khoiphuc_tg_thu', {}, m.tk.admin)).ok);
  dung(m.tin(CHU).some(x => /Tin thử/.test(x.text)));
  const m0 = await chuanBi();
  bang((await m0.goi('khoiphuc_tg_trangthai', {}, m0.tk.admin)).daCauHinh, false);
  bang((await m0.goi('khoiphuc_tg_thu', {}, m0.tk.admin)).error, 'CHUA_CAU_HINH');
});

/* ───────── admin tự kết nối Telegram riêng: bản sao các tin cần admin xử lý (13/11/2026) ───────── */
const NHOM = '-100nhom';
async function chuanBiAdminTG(tuyChon) {
  const m = await chuanBi(tuyChon);
  // admin thứ hai (sadmin) để kiểm "không tự báo cho mình" và "chưa kết nối thì không nhận"
  dung((await m.goi('taikhoan_them', { taikhoan: 'sadmin', hoten: 'Siêu admin', vaitro: 'admin', sieuAdmin: true, matkhau: 'Tam12345' }, m.tk.admin)).ok);
  m.tk.sadmin = await m.dangNhap('sadmin', 'Tam12345');
  await m.noiTG('admin', 5001);
  m.xoaTin();
  return m;
}
kb('Admin kết nối Telegram riêng: nhận bản sao sự cố mới + chi nhánh xác nhận/báo chưa xong; nhóm chung vẫn nhận; admin chưa kết nối / đang tạm dừng thì không', async () => {
  const m = await chuanBiAdminTG();
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P1' }, m.tk.ql01);
  dung(t.ok);
  dung(m.tin(NHOM).some(x => /SỰ CỐ MỚI/.test(x.text)), 'nhóm chung vẫn nhận');
  const rieng = m.tin(5001).find(x => /Sự cố mới/.test(x.text));
  dung(rieng, 'admin nhận bản sao riêng');
  dung(/ticket=/.test(JSON.stringify(rieng.reply_markup)), 'có nút mở đúng ticket trong app');
  bang(m.tin(5002).length, 0);
  // chưa ai kết nối thêm → quản lý/kỹ thuật không bị lẫn
  m.xoaTin();
  await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo, mucDo: 3 }, m.tk.admin);
  await m.goi('suco_dieuphoi', { maSuCo: t.maSuCo, kyThuat: 'kt1' }, m.tk.admin);
  await m.goi('suco_nhanviec', { maSuCo: t.maSuCo }, m.tk.kt1); await m.goi('suco_batdau', { maSuCo: t.maSuCo }, m.tk.kt1);
  await m.goi('suco_baoxong', { maSuCo: t.maSuCo, ghiChu: 'xong' }, m.tk.kt1);
  bang(m.tin(5001).length, 0, 'tin tiến độ thường (điều phối, báo xong…) KHÔNG nhân bản cho admin');
  dung((await m.goi('suco_xacnhan', { maSuCo: t.maSuCo, xong: false, moTaBoSung: 'Vẫn rè' }, m.tk.ql01)).ok);
  dung(m.tin(5001).some(x => /CHƯA XONG/.test(x.text) && /Vẫn rè/.test(x.text)), 'chưa xong → admin nhận');
  await m.goi('suco_baoxong', { maSuCo: t.maSuCo }, m.tk.kt1);
  m.xoaTin();
  dung((await m.goi('suco_xacnhan', { maSuCo: t.maSuCo, xong: true }, m.tk.ql01)).ok);
  dung(m.tin(5001).some(x => /đã xác nhận xong/i.test(x.text) && /đóng/.test(x.text)), 'xác nhận xong → admin nhận (chờ đóng)');
  dung(m.tin(NHOM).some(x => /ĐÃ XÁC NHẬN XONG/.test(x.text)), 'nhóm vẫn nhận');
  // tạm dừng → không nhận
  m.sql('UPDATE tai_khoan SET tg_tam_dung=1 WHERE username=?', 'admin'); m.xoaTin();
  await m.goi('suco_tao', { loaiLoi: 'mang', moTa: 'Wifi yếu', phong: 'P2' }, m.tk.ql01);
  bang(m.tin(5001).length, 0, 'đang tạm dừng thì im');
  dung(m.tin(NHOM).length >= 1, 'nhóm vẫn nhận');
});
kb('Admin tự tạo sự cố → không nhận bản sao của chính mình; admin khác đã kết nối vẫn nhận', async () => {
  const m = await chuanBiAdminTG();
  await m.noiTG('sadmin', 5002);
  m.xoaTin();
  dung((await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Mic hỏng', phong: 'P3', chinhanhId: 'CN01' }, m.tk.admin)).ok);
  bang(m.tin(5001).length, 0, 'admin tạo thì không tự nhận');
  dung(m.tin(5002).some(x => /Sự cố mới/.test(x.text)), 'sadmin nhận');
});
kb('Trao đổi khi CHƯA có kỹ thuật: admin nhận riêng; đã có kỹ thuật phụ trách thì admin không bị làm phiền', async () => {
  const m = await chuanBiAdminTG();
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P1' }, m.tk.ql01);
  m.xoaTin();
  dung((await m.goi('suco_traodoi', { maSuCo: t.maSuCo, noiDung: 'Gấp giúp chi nhánh' }, m.tk.ql01)).ok);
  dung(m.tin(5001).some(x => /Trao đổi/.test(x.text) && /Gấp giúp/.test(x.text)), 'admin nhận trao đổi (chưa có kỹ thuật)');
  dung(/traodoi=1/.test(JSON.stringify(m.tin(5001)[0].reply_markup)), 'nút mở thẳng khung trao đổi');
  await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo, mucDo: 3 }, m.tk.admin);
  await m.goi('suco_dieuphoi', { maSuCo: t.maSuCo, kyThuat: 'kt1' }, m.tk.admin);
  m.xoaTin();
  await m.goi('suco_traodoi', { maSuCo: t.maSuCo, noiDung: 'Đã có kỹ thuật rồi' }, m.tk.ql01);
  bang(m.tin(5001).length, 0, 'đã giao kỹ thuật → không báo admin');
});
kb('Đơn giữ phòng mới (khách đặt) + quá hạn tiếp nhận (SLA): admin kết nối riêng nhận 1 bản sao; nhóm vẫn nhận', async () => {
  const m = await chuanBiAdminTG({ caiDat: { sla_m3_tiepnhan_phut: 1 } });
  const ngay = new Date(Date.now() + 2 * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
  const r = await m.goi('book', { branchId: 'CN01', date: ngay, startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách Lan', phone: '0901234567', guests: 6 });
  dung(r.ok, 'đặt phòng: ' + r.error);
  dung(m.tin(5001).some(x => /Đơn giữ phòng mới/.test(x.text) && /Khách Lan/.test(x.text)), 'admin nhận đơn mới');
  dung(m.tin(NHOM).some(x => /ĐƠN GIỮ PHÒNG MỚI/.test(x.text)), 'nhóm vẫn nhận');
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P1' }, m.tk.ql01);
  m.sql('UPDATE su_co SET tao_luc=?, muc_do=3 WHERE ma_su_co=?', Date.now() - 30 * 60e3, t.maSuCo);
  m.xoaTin();
  const q = await m.goi('sla_kiemtra', {}, m.tk.admin);
  dung(q.ok !== false, 'quét SLA: ' + JSON.stringify(q));
  dung(m.tin(NHOM).some(x => /QUÁ HẠN TIẾP NHẬN/.test(x.text)), 'nhóm nhận cảnh báo quá hạn');
  dung(m.tin(5001).some(x => /Quá hạn tiếp nhận/.test(x.text) && x.text.includes(t.maSuCo)), 'admin nhận bản sao riêng cảnh báo quá hạn');
});
kb('Bot: admin kết nối qua /start → lời chào đúng vai trò; /viec cho admin tóm tắt theo trạng thái + đơn chờ duyệt', async () => {
  const m = await chuanBi();
  const tao = await m.goi('tg_tao_ma', {}, m.tk.admin);
  dung(tao.ok, 'admin tạo được mã kết nối: ' + tao.error);
  const ma = tao.link.split('start=')[1];
  m.xoaTin();
  await m.webhook({ update_id: 1, message: { message_id: 1, chat: { id: 6001, type: 'private' }, from: { id: 6001, username: 'chuhe' }, text: '/start ' + ma } });
  dung(m.tin(6001).some(x => /Đã kết nối với tài khoản/.test(x.text) && /một bản sao/.test(x.text) && /Nhóm chung vẫn nhận/.test(x.text)), 'lời chào nói rõ admin nhận gì');
  bang(m.sql("SELECT tg_chat_id c FROM tai_khoan WHERE username='admin'")[0].c, '6001');
  const t1 = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'A', phong: 'P1' }, m.tk.ql01);
  await m.goi('suco_tiepnhan', { maSuCo: t1.maSuCo, mucDo: 3 }, m.tk.admin);
  await m.goi('suco_tao', { loaiLoi: 'mang', moTa: 'B', phong: 'P2' }, m.tk.ql02);
  m.xoaTin();
  await m.webhook({ update_id: 2, message: { message_id: 2, chat: { id: 6001, type: 'private' }, from: { id: 6001 }, text: '/viec' } });
  const v = (m.tin(6001)[0] || {}).text || '';
  dung(/2 sự cố chưa đóng/.test(v) && /Mới báo[^\n]*<b>1<\/b>/.test(v) && /Đã tiếp nhận[^\n]*<b>1<\/b>/.test(v), '/viec admin: ' + v);
});

/* ───────── Bảo trì + Đặt phòng theo QUYỀN chức năng × phạm vi (24/11/2026) ───────── */
const { createHash: _ch } = await import('node:crypto');
const _sha = x => _ch('sha256').update(x).digest('hex');
/** Thêm tài khoản thử (mật khẩu 1234) rồi đăng nhập — dùng cho vai trò không có sẵn trong môi trường (giám sát…). */
async function themTK(m, u, vaiTro, cn = null) {
  m.sql(`INSERT INTO tai_khoan (username, mat_khau_hash, ho_ten, vai_tro, chi_nhanh_id, sieu_admin, tao_luc) VALUES (?,?,?,?,?,0,?)`,
    u, 'legacy_sha256$' + _sha(_sha(u + '::1234::boom') + 'legacy-test'), 'TK ' + u, vaiTro, cn, Date.now());
  return m.dangNhap(u);
}
const cap = async (m, taikhoan, quyen, phamVi) => {
  const r = await m.goi('quyen_cap', { taikhoan, quyen, phamVi }, m.tk.admin);
  dung(r.ok, 'cấp ' + quyen + ' ' + phamVi + ' cho ' + taikhoan + ': ' + r.error);
  return r.id;
};
const dsMa = async (m, token) => ((await m.goi('suco_list', {}, token)).data || []).map(x => x.maSuCo);

kb('Quyền mặc định: quản lý có BAOTRI.XEM/BAO/XACNHAN + DATPHONG.XEM/DUYET ở chi nhánh mình; admin có đủ toàn chuỗi; danh mục có nhóm mới', async () => {
  const m = await chuanBi();
  const q = (await m.goi('quyen_cua_toi', {}, m.tk.ql01)).quyen;
  for (const k of ['BAOTRI.XEM', 'BAOTRI.BAO', 'BAOTRI.XACNHAN', 'DATPHONG.XEM', 'DATPHONG.DUYET'])
    dung(q[k] && !q[k].tatCa && q[k].chiNhanh.length === 1 && q[k].chiNhanh[0].id === 'CN01', 'quản lý ' + k);
  for (const k of ['BAOTRI.TIEPNHAN', 'BAOTRI.DIEUPHOI', 'BAOTRI.DONG']) dung(!q[k], 'quản lý KHÔNG có ' + k);
  const qa = (await m.goi('quyen_cua_toi', {}, m.tk.admin)).quyen;
  for (const k of ['BAOTRI.XEM', 'BAOTRI.TIEPNHAN', 'BAOTRI.DIEUPHOI', 'BAOTRI.DONG', 'DATPHONG.DUYET']) dung(qa[k] && qa[k].tatCa, 'admin ' + k);
  const qk = (await m.goi('quyen_cua_toi', {}, m.tk.kt1)).quyen;
  dung(!Object.keys(qk).some(k => k.startsWith('BAOTRI') || k.startsWith('DATPHONG')), 'kỹ thuật không có quyền theo chi nhánh');
  const ql = await m.goi('quyen_list', { taikhoan: 'ql02' }, m.tk.admin);
  dung(ql.danhMuc['BAOTRI.DIEUPHOI'] && ql.danhMuc['DATPHONG.DUYET'], 'danh mục có quyền mới');
  dung(ql.macDinh.quyen.some(x => x.quyen === 'BAOTRI.XACNHAN' && x.phamVi === 'CN:CN02'), 'mặc định theo vai trò hiện trong hộp tick');
});

kb('Cấp thêm BAOTRI.XEM chi nhánh khác: thấy danh sách + lịch sử + delta, KHÔNG báo/xác nhận/nhắn ở đó; thu hồi → mất ngay', async () => {
  const m = await chuanBi();
  const t2 = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa CN02', phong: 'P2' }, m.tk.ql02);
  dung(!(await dsMa(m, m.tk.ql01)).includes(t2.maSuCo), 'trước khi cấp: không thấy phiếu CN02');
  const id = await cap(m, 'ql01', 'BAOTRI.XEM', 'CN02');
  dung((await dsMa(m, m.tk.ql01)).includes(t2.maSuCo), 'sau khi cấp: thấy phiếu CN02');
  bang((await m.goi('suco_lichsu', { maSuCo: t2.maSuCo }, m.tk.ql01)).ok, true, 'xem lịch sử phiếu CN02');
  const dl = await m.goi('suco_list', { sau: Date.now() - 60e3 }, m.tk.ql01);
  dung(dl.delta && dl.data.some(x => x.maSuCo === t2.maSuCo && !x.an), 'delta có phiếu CN02');
  bang((await m.goi('suco_traodoi', { maSuCo: t2.maSuCo, noiDung: 'hỏi' }, m.tk.ql01)).error, 'FORBIDDEN', 'chỉ xem: không nhắn');
  bang((await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'x', chinhanhId: 'CN02' }, m.tk.ql01)).error, 'FORBIDDEN', 'không báo hộ CN02');
  const t1 = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Mic CN01', phong: 'P1' }, m.tk.ql01);
  bang(m.sql('SELECT chi_nhanh_id c FROM su_co WHERE ma_su_co=?', t1.maSuCo)[0].c, 'CN01', 'không gửi chi nhánh → vẫn báo cho chi nhánh mình');
  bang((await m.goi('quyen_thu', { id }, m.tk.admin)).ok, true);
  dung(!(await dsMa(m, m.tk.ql01)).includes(t2.maSuCo), 'thu hồi → không thấy nữa');
  bang((await m.goi('suco_lichsu', { maSuCo: t2.maSuCo }, m.tk.ql01)).error, 'FORBIDDEN', 'thu hồi → không xem lịch sử');
  dung((await m.goi('suco_list', { sau: Date.now() - 60e3 }, m.tk.ql01)).data.every(x => x.maSuCo !== t2.maSuCo), 'delta không lộ mã phiếu CN02 sau thu hồi');
});

kb('Cấp BAOTRI.TIEPNHAN + DIEUPHOI theo chi nhánh: tiếp nhận/phân công/làm thay ở chi nhánh đó, không ở chi nhánh khác; có danh sách + vị trí kỹ thuật', async () => {
  const m = await chuanBi();
  bang((await m.goi('kythuat_list', {}, m.tk.ql01)).error, 'FORBIDDEN', 'chưa cấp: không có danh sách kỹ thuật');
  await cap(m, 'ql01', 'BAOTRI.TIEPNHAN', 'CN01'); await cap(m, 'ql01', 'BAOTRI.DIEUPHOI', 'CN01');
  const a = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'A', phong: 'P1' }, m.tk.ql01);
  const b = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'B', phong: 'P2' }, m.tk.ql02);
  bang((await m.goi('suco_tiepnhan', { maSuCo: a.maSuCo, mucDo: 2 }, m.tk.ql01)).ok, true, 'tiếp nhận CN01');
  bang((await m.goi('suco_tiepnhan', { maSuCo: b.maSuCo }, m.tk.ql01)).error, 'FORBIDDEN', 'không tiếp nhận CN02');
  bang((await m.goi('suco_dieuphoi', { maSuCo: a.maSuCo, kyThuat: 'kt1' }, m.tk.ql01)).ok, true, 'phân công CN01');
  bang((await m.goi('suco_nhanviec', { maSuCo: a.maSuCo }, m.tk.ql01)).ok, true, 'người điều phối nhận việc thay kỹ thuật');
  await m.goi('suco_tiepnhan', { maSuCo: b.maSuCo }, m.tk.admin);
  bang((await m.goi('suco_dieuphoi', { maSuCo: b.maSuCo, kyThuat: 'kt1' }, m.tk.ql01)).error, 'FORBIDDEN', 'không phân công CN02');
  const kd = await m.goi('khoi_dong', {}, m.tk.ql01);
  dung(Array.isArray(kd.kythuat) && kd.kythuat.length >= 2, 'khoi_dong trả danh sách kỹ thuật cho người điều phối');
  bang((await m.goi('kythuat_vitri_list', {}, m.tk.ql01)).ok, true, 'xem vị trí kỹ thuật');
  bang((await m.goi('suco_dong', { maSuCo: a.maSuCo }, m.tk.ql01)).error, 'FORBIDDEN', 'không có BAOTRI.DONG → không đóng');
});

kb('Giám sát được cấp BAOTRI.XEM + DATPHONG.XEM toàn chuỗi: thấy mọi phiếu và đơn, không duyệt đơn, không báo sự cố', async () => {
  const m = await chuanBi();
  const gs = await themTK(m, 'gs1', 'giamsat');
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'A', phong: 'P1' }, m.tk.ql02);
  await m.goi('book', { branchId: 'CN01', date: new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10), startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách A', phone: '0912345678' });
  bang((await dsMa(m, gs)).length, 0, 'mặc định giám sát không thấy bảo trì');
  bang(((await m.goi('list', {}, gs)).data || []).length, 0, 'mặc định giám sát không thấy đơn');
  await cap(m, 'gs1', 'BAOTRI.XEM', 'TATCA'); await cap(m, 'gs1', 'DATPHONG.XEM', 'TATCA');
  dung((await dsMa(m, gs)).includes(t.maSuCo), 'thấy phiếu mọi chi nhánh');
  const don = (await m.goi('list', {}, gs)).data;
  bang(don.length, 1, 'thấy đơn giữ phòng');
  bang((await m.goi('update', { code: don[0].code, status: 'approved' }, gs)).error, 'FORBIDDEN', 'không duyệt đơn');
  bang((await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'x', chinhanhId: 'CN01' }, gs)).error, 'FORBIDDEN', 'không báo sự cố');
});

kb('Kỹ thuật KHÔNG tự xác nhận phiếu ở chi nhánh gốc của mình (trước đây lọt); quản lý chi nhánh vẫn xác nhận được', async () => {
  const m = await chuanBi();
  const ma = await m.taoVaGiao();
  bang((await m.goi('suco_baoxong', { maSuCo: ma, ghiChu: 'xong' }, m.tk.kt1)).ok, true);
  bang((await m.goi('suco_xacnhan', { maSuCo: ma, xong: true }, m.tk.kt1)).error, 'FORBIDDEN', 'kỹ thuật (gốc Tây Hòa) không tự xác nhận');
  bang((await m.goi('suco_xacnhan', { maSuCo: ma, xong: true }, m.tk.ql02)).error, 'FORBIDDEN', 'quản lý chi nhánh khác');
  bang((await m.goi('suco_xacnhan', { maSuCo: ma, xong: true }, m.tk.ql01)).ok, true, 'quản lý Tây Hòa xác nhận');
});

kb('Kỹ thuật không còn đọc được đơn giữ phòng (dữ liệu khách) qua action list — trước đây lọt theo chi nhánh gốc', async () => {
  const m = await chuanBi();
  await m.goi('book', { branchId: 'CN01', date: new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10), startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách A', phone: '0912345678' });
  bang(((await m.goi('list', {}, m.tk.ql01)).data || []).length, 1, 'quản lý thấy đơn');
  bang(((await m.goi('list', {}, m.tk.kt1)).data || []).length, 0, 'kỹ thuật không thấy');
});

kb('Đặt phòng: cấp DATPHONG.XEM + DUYET chi nhánh khác → thấy và duyệt được đơn ở đó; chỉ XEM thì không duyệt', async () => {
  const m = await chuanBi();
  const ngay = new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10);
  await m.goi('book', { branchId: 'CN02', date: ngay, startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách B', phone: '0912345679' });
  bang(((await m.goi('list', {}, m.tk.ql01)).data || []).length, 0, 'chưa cấp: không thấy đơn CN02');
  await cap(m, 'ql01', 'DATPHONG.XEM', 'CN02');
  const don = (await m.goi('list', {}, m.tk.ql01)).data;
  bang(don.length, 1, 'thấy đơn CN02');
  bang((await m.goi('update', { code: don[0].code, status: 'approved' }, m.tk.ql01)).error, 'FORBIDDEN', 'chỉ xem: không duyệt');
  await cap(m, 'ql01', 'DATPHONG.DUYET', 'CN02');
  bang((await m.goi('update', { code: don[0].code, status: 'approved' }, m.tk.ql01)).ok, true, 'có DUYET: duyệt được');
});

kb('Telegram theo phạm vi quyền: người được cấp xem chi nhánh nhận tin sự cố/đơn của chi nhánh đó, không nhận chi nhánh khác; thu hồi thì thôi', async () => {
  const m = await chuanBi();
  const gs = await themTK(m, 'gs1', 'giamsat');
  await m.noiTG('gs1', 7001);
  const idX = await cap(m, 'gs1', 'BAOTRI.XEM', 'CN02');
  m.xoaTin();
  const a = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'A', phong: 'P1' }, m.tk.ql01);
  const b = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'B', phong: 'P2' }, m.tk.ql02);
  dung(m.tin(7001).some(x => x.text.includes(b.maSuCo)), 'nhận sự cố mới của CN02');
  dung(!m.tin(7001).some(x => x.text.includes(a.maSuCo)), 'không nhận sự cố của CN01');
  m.xoaTin();
  const ngay = new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10);
  await m.goi('book', { branchId: 'CN02', date: ngay, startTime: '19:00', endTime: '21:00', duration: 2, name: 'Khách B', phone: '0912345679' });
  dung(!m.tin(7001).some(x => /giữ phòng/i.test(x.text)), 'chưa có DATPHONG.XEM → không nhận tin đơn');
  await cap(m, 'gs1', 'DATPHONG.XEM', 'CN02');
  m.xoaTin();
  await m.goi('book', { branchId: 'CN02', date: ngay, startTime: '20:00', endTime: '22:00', duration: 2, name: 'Khách C', phone: '0912345670' });
  dung(m.tin(7001).some(x => /giữ phòng/i.test(x.text)), 'có DATPHONG.XEM → nhận tin đơn mới');
  await m.goi('quyen_thu', { id: idX }, m.tk.admin);
  m.xoaTin();
  await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'C', phong: 'P3' }, m.tk.ql02);
  bang(m.tin(7001).length, 0, 'thu hồi → hết nhận tin sự cố');
  // Quản lý chi nhánh vẫn nhận như cũ, và có cấp thêm quyền trùng chi nhánh mình cũng KHÔNG bị nhận 2 lần
  await m.noiTG('ql02', 7002);
  await cap(m, 'ql02', 'BAOTRI.XEM', 'TATCA');
  m.xoaTin();
  const d = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'D', phong: 'P4', chinhanhId: 'CN02' }, m.tk.admin);
  bang(m.tin(7002).filter(x => x.text.includes(d.maSuCo)).length, 1, 'quản lý CN02 nhận đúng 1 tin');
  void gs;
});

kb('/viec theo phạm vi: quản lý được cấp thêm chi nhánh thấy sự cố cả 2 chi nhánh; giám sát chưa được giao → báo chưa có', async () => {
  const m = await chuanBi();
  await themTK(m, 'gs1', 'giamsat');
  await m.noiTG('ql01', 7101); await m.noiTG('gs1', 7102);
  m.sql("UPDATE tai_khoan SET telegram_id='' WHERE username IN ('ql01','gs1')");
  await cap(m, 'ql01', 'BAOTRI.XEM', 'CN02');
  const a = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'A', phong: 'P1' }, m.tk.ql01);
  const b = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'B', phong: 'P2' }, m.tk.ql02);
  m.xoaTin();
  await m.webhook({ update_id: 11, message: { message_id: 11, chat: { id: 7101, type: 'private' }, from: { id: 7101 }, text: '/viec' } });
  const v = (m.tin(7101)[0] || {}).text || '';
  dung(v.includes(a.maSuCo) && v.includes(b.maSuCo) && /2 chi nhánh/.test(v), '/viec quản lý vùng: ' + v);
  await m.webhook({ update_id: 12, message: { message_id: 12, chat: { id: 7102, type: 'private' }, from: { id: 7102 }, text: '/viec' } });
  dung(/chưa được giao/.test((m.tin(7102)[0] || {}).text || ''), '/viec giám sát chưa được giao');
});

kb('Số phiên bản: ping trả phienBan (+ mã triển khai khi có binding), khoi_dong trả phienBanMayChu', async () => {
  const m = await chuanBi({ env: { CF_VERSION_METADATA: { id: 'abc12345-0000', timestamp: '2026-11-24T13:00:00Z' } } });
  const r = await (await m.worker.fetch(new Request('https://bmb-test.local/?action=ping'), m.env, { waitUntil: () => {} })).json();
  dung(/^\d{4}\.\d{2}\.\d{2}-\d+$/.test(r.phienBan), 'phienBan dạng NĂM.THÁNG.NGÀY-lần: ' + r.phienBan);
  bang(r.banTrienKhai && r.banTrienKhai.id, 'abc12345-0000', 'mã triển khai Cloudflare');
  const kd = await m.goi('khoi_dong', {}, m.tk.ql01);
  bang(kd.phienBanMayChu, r.phienBan, 'khoi_dong cùng số phiên bản');
});

/* ───────── kiểm tên action ───────── */
kb('Mọi action admin.html / index.html gọi đều có trong Worker', async () => {
  const { thieu } = kiemTraAction();
  bang(thieu.length, 0, 'thiếu: ' + thieu.join(', '));
});

kb('Kỹ thuật xem được lịch sử (chỉ xem) của phiếu chờ tự nhận để cân nhắc; phiếu giao người khác thì không; nhắn trao đổi vẫn chỉ người được giao', async () => {
  const m = await chuanBi();
  const bat = v => m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES (?, ?)`, 'kythuat_xem_bando', v);
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa sân khấu rè', phong: 'P3' }, m.tk.ql01);
  dung(t.ok, 'tạo: ' + t.error);
  bang((await m.goi('suco_tiepnhan', { maSuCo: t.maSuCo, mucDo: 3 }, m.tk.admin)).ok, true, 'tiếp nhận');
  // tắt "xem bản đồ/việc chờ nhận" → kỹ thuật chưa được giao thì không xem lịch sử
  bat('N');
  bang((await m.goi('suco_lichsu', { maSuCo: t.maSuCo }, m.tk.kt1)).error, 'FORBIDDEN', 'tắt cờ: không xem');
  bat('Y');
  const ls = await m.goi('suco_lichsu', { maSuCo: t.maSuCo }, m.tk.kt1);
  dung(ls.ok && ls.data.length >= 1, 'bật cờ: kỹ thuật xem được lịch sử phiếu chờ nhận (' + ls.error + ')');
  bang((await m.goi('suco_traodoi', { maSuCo: t.maSuCo, noiDung: 'Em xem thử nhé' }, m.tk.kt1)).ok, false, 'chưa nhận thì chưa nhắn được');
  // phiếu đã giao cho kỹ thuật khác → không xem
  bang((await m.goi('suco_dieuphoi', { maSuCo: t.maSuCo, kyThuat: 'ktm1' }, m.tk.admin)).ok, true, 'điều phối cho kỹ thuật khác');
  bang((await m.goi('suco_lichsu', { maSuCo: t.maSuCo }, m.tk.kt1)).error, 'FORBIDDEN', 'phiếu của người khác: không xem');
});

/* ───────── Trả về để làm rõ (08/12/2026) ───────── */
kb('Trả về để làm rõ: cần lý do; chỉ khi Mới báo; chi nhánh sửa → Gửi lại → Mới báo; admin được báo', async () => {
  const m = await chuanBi();
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Hỏng' }, m.tk.ql01);
  dung(t.ok, 'tạo: ' + t.error);
  const ma = t.maSuCo;
  bang((await m.goi('suco_trave', { maSuCo: ma, lyDo: 'x' }, m.tk.kt1)).error, 'FORBIDDEN', 'kỹ thuật không trả về được');
  bang((await m.goi('suco_trave', { maSuCo: ma, lyDo: 'x' }, m.tk.ql01)).error, 'FORBIDDEN', 'quản lý chi nhánh không tự trả về');
  bang((await m.goi('suco_trave', { maSuCo: ma, lyDo: '  ' }, m.tk.admin)).error, 'CAN_LY_DO', 'thiếu lý do');
  const r = await m.goi('suco_trave', { maSuCo: ma, lyDo: 'Chưa rõ phòng nào' }, m.tk.admin);
  dung(r.ok, 'trả về: ' + r.error);
  const hang = () => m.sql('SELECT trang_thai t, mo_ta_bo_sung b FROM su_co WHERE ma_su_co=?', ma)[0];
  bang(hang().t, 'can_lam_ro'); bang(hang().b, 'Chưa rõ phòng nào');
  bang((await m.goi('suco_tiepnhan', { maSuCo: ma }, m.tk.admin)).error, 'BAD_STATE', 'đang chờ làm rõ thì không tiếp nhận được');
  bang((await m.goi('suco_trave', { maSuCo: ma, lyDo: 'lần 2' }, m.tk.admin)).error, 'BAD_STATE', 'không trả về hai lần');
  bang((await m.goi('suco_sua', { maSuCo: ma, loaiLoi: 'am_thanh', mucDo: 3, moTa: 'Mic phòng 7 rè', phong: 'P7' }, m.tk.ql02)).error, 'FORBIDDEN', 'chi nhánh khác không sửa');
  const g = await m.goi('suco_sua', { maSuCo: ma, loaiLoi: 'am_thanh', mucDo: 3, moTa: 'Mic phòng 7 rè', phong: 'P7' }, m.tk.ql01);
  dung(g.ok && g.guiLai, 'gửi lại: ' + g.error);
  bang(hang().t, 'moi'); bang(hang().b, '');
  // SLA tính lại: cron tiếp nhận dùng mốc gửi lại, không dùng giờ báo ban đầu
  const gl = m.sql('SELECT gui_lai_luc g, tao_luc t FROM su_co WHERE ma_su_co=?', ma)[0];
  dung(gl.g && gl.g >= gl.t, 'có mốc gửi lại');
  bang(m.sql('SELECT sla_canhbao_luc c FROM su_co WHERE ma_su_co=?', ma)[0].c, null, 'đặt lại cờ cảnh báo SLA');
  const kq = await m.goi('suco_list', {}, m.tk.admin);
  dung(kq.data.find(x => x.maSuCo === ma).guiLaiLuc, 'client nhận guiLaiLuc');
  dung((await m.goi('suco_tiepnhan', { maSuCo: ma, mucDo: 3 }, m.tk.admin)).ok, 'sau khi gửi lại tiếp nhận được');
  const ls = (await m.goi('suco_lichsu', { maSuCo: ma }, m.tk.admin)).data.map(x => x.hanhDong);
  dung(ls.includes('TRA_VE') && ls.includes('GUI_LAI'), 'lịch sử có TRA_VE + GUI_LAI: ' + ls);
  // Sửa thường (ticket Mới báo) vẫn chạy như cũ
  const t2 = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa', phong: 'P2' }, m.tk.ql01);
  const s2 = await m.goi('suco_sua', { maSuCo: t2.maSuCo, loaiLoi: 'am_thanh', mucDo: 3, moTa: 'Loa rè', phong: 'P2' }, m.tk.ql01);
  dung(s2.ok && !s2.guiLai, 'sửa thường không phải gửi lại');
});

kb('Gửi lại sau trả về: SLA tiếp nhận tính từ lúc gửi lại (cron không báo quá hạn ngay dù giờ báo cũ), quá hạn thật sau đó thì vẫn báo', async () => {
  const m = await chuanBiAdminTG({ caiDat: { sla_m3_tiepnhan_phut: 10 } });
  const t = await m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P1' }, m.tk.ql01);
  m.sql('UPDATE su_co SET tao_luc=?, muc_do=3 WHERE ma_su_co=?', Date.now() - 120 * 60e3, t.maSuCo);   // báo từ 2 giờ trước
  dung((await m.goi('suco_trave', { maSuCo: t.maSuCo, lyDo: 'Chưa rõ' }, m.tk.admin)).ok);
  m.xoaTin();
  await m.goi('sla_kiemtra', {}, m.tk.admin);
  dung(!m.tin(NHOM).some(x => x.text.includes(t.maSuCo)), 'đang chờ làm rõ: không báo quá hạn');
  dung((await m.goi('suco_sua', { maSuCo: t.maSuCo, loaiLoi: 'am_thanh', mucDo: 3, moTa: 'Loa rè phòng 1', phong: 'P1' }, m.tk.ql01)).ok);
  m.xoaTin();
  await m.goi('sla_kiemtra', {}, m.tk.admin);
  dung(!m.tin(NHOM).some(x => /QUÁ HẠN TIẾP NHẬN/.test(x.text) && x.text.includes(t.maSuCo)), 'vừa gửi lại: chưa quá hạn');
  m.sql('UPDATE su_co SET gui_lai_luc=? WHERE ma_su_co=?', Date.now() - 30 * 60e3, t.maSuCo);
  m.xoaTin();
  await m.goi('sla_kiemtra', {}, m.tk.admin);
  dung(m.tin(NHOM).some(x => /QUÁ HẠN TIẾP NHẬN/.test(x.text) && x.text.includes(t.maSuCo)), 'gửi lại đã 30 phút > ngưỡng 10: báo quá hạn');
});

/** Nạp bộ 17 loại sự cố THẬT của BMB (D1 thật) vào D1 giả để thử nhóm lỗi/báo cáo. */
const LOAI_THAT = [['dien_toanbo','Cúp điện toàn bộ chi nhánh',1],['khoa_chinh','Hỏng khoá cửa chính',1],['mang_2duong','Mất mạng cả 2 đường',1],['antoan','Sự cố an toàn / cháy nổ',1],
  ['amthanh_trungtam','Hỏng loa / ampli trung tâm',2],['dieuhoa_nhieu','Hỏng điều hoà nhiều phòng',2],['mang_1duong','Mất 1 trong 2 đường mạng',2],['thoatnuoc_chung','Nghẹt thoát nước chung',2],
  ['mic_phong','Hỏng mic 1 phòng',3],['tablet_phong','Hỏng máy tính bảng 1 phòng',3],['den_khuvuc','Hỏng đèn 1 khu vực',3],['khac','Khác — xem mô tả',3],['ket_cua','Kẹt cửa phòng',3],
  ['mua_dot_ngap_nuoc','Mưa dột/ngập nước',3],['bon_cau','Nghẹt bồn cầu',3],['noithat_hong','Hở lam, sơn tróc',4],['tranh_roi','Rơi tranh',4]];
const napLoaiThat = m => LOAI_THAT.forEach(([ma, ten, md]) => m.sql('INSERT OR REPLACE INTO loai_su_co (ma, ten, muc_do, loai_kt, hoat_dong) VALUES (?,?,?,?,1)', ma, ten, md, 'chung'));

/* ───────── Báo cáo sự cố tổng hợp (08/12/2026) ───────── */
kb('Báo cáo: tổng/đã đóng/tồn đọng theo mức độ, nhóm lỗi, SLA, tháng; chi nhánh chỉ thấy phần mình; kỹ thuật bị chặn; lọc ngày', async () => {
  const m = await chuanBi({ caiDat: { sla_m1_xuly_phut: 1440, sla_m2_xuly_phut: 2880, sla_m3_xuly_phut: 21600, sla_m4_xuly_phut: 43200 } }); napLoaiThat(m);
  const tao = async (u, loai, moTa) => { const r = await m.goi('suco_tao', { loaiLoi: loai, moTa, phong: 'P' + Math.random() }, m.tk[u]); dung(r.ok, 'tạo ' + loai + ': ' + r.error); return r.maSuCo; };
  const a = await tao('ql01', 'mic_phong', 'mic 1');         // mức 3, nhóm Âm thanh, CN01
  const b = await tao('ql01', 'den_khuvuc', 'đèn 1');        // mức 3, nhóm Điện
  const c = await tao('ql01', 'khoa_chinh', 'khoá hỏng');    // mức 1, An toàn
  const d = await tao('ql02', 'mang_1duong', 'mạng chập');   // mức 2, Mạng, CN02
  const e = await tao('ql02', 'noithat_hong', 'sơn tróc');   // mức 4, Nội thất, CN02
  // a: xong trong SLA rồi đóng; c: đóng nhưng xong trễ SLA (mức 1 = 24h) ; b, d: còn mở; d quá SLA (mức 2 = 48h)
  m.sql('UPDATE su_co SET trang_thai=?, xong_luc=tao_luc+3600000, dong_luc=tao_luc+7200000 WHERE ma_su_co=?', 'dong', a);
  m.sql('UPDATE su_co SET tao_luc=? WHERE ma_su_co=?', Date.now() - 5 * 86400000, c);
  m.sql('UPDATE su_co SET trang_thai=?, xong_luc=tao_luc+3*86400000, dong_luc=tao_luc+4*86400000 WHERE ma_su_co=?', 'dong', c);
  m.sql('UPDATE su_co SET tao_luc=?, trang_thai=? WHERE ma_su_co=?', Date.now() - 5 * 86400000, 'moi', d);
  const bc = await m.goi('suco_baocao', {}, m.tk.admin);
  dung(bc.ok, 'báo cáo: ' + bc.error);
  bang(bc.tong.all.tong, 5, 'tổng 5'); bang(bc.tong.all.dong, 2, 'đã đóng 2'); bang(bc.tong.all.tonDong, 3, 'tồn đọng 3');
  bang(bc.tong[3].tong, 2, 'mức Trung bình 2'); bang(bc.tong[1].dong, 1, 'khẩn cấp đóng 1'); bang(bc.tong[2].tonDong, 1, 'mức cao tồn đọng');
  bang(Math.round(bc.tong.all.tyLeHoanThanh * 100), 40, '% hoàn thành');
  bang(bc.tong[3].dungSla, 1, 'mức 3: a xong trong SLA'); bang(bc.tong[1].viPhamSla, 1, 'mức 1: c xong trễ SLA');
  bang(bc.tong[2].viPhamSla, 1, 'mức 2: d còn mở quá 48h = vi phạm');
  const nh = Object.fromEntries(bc.nhom.map(x => [x.ma, x.tong]));
  bang(nh.amthanh, 1, 'nhóm âm thanh'); bang(nh.dien, 1); bang(nh.antoan, 1); bang(nh.mang, 1); bang(nh.noithat, 1); bang(nh.nuoc, 0);
  bang(bc.nhom.find(x => x.ma === 'dien').tyTrong, 0.2, 'trọng số nhóm = ticket nhóm / tổng');
  bang(bc.top3.length, 3, 'top 3 nhóm');
  bang(bc.chiNhanh.length, 2, '2 chi nhánh'); bang(bc.thang.length >= 1, true, 'có theo tháng');
  // quản lý chi nhánh 1 chỉ thấy số của mình; chi nhánh khác bị chặn
  const b1 = await m.goi('suco_baocao', {}, m.tk.ql01);
  bang(b1.tong.all.tong, 3, 'ql01 chỉ thấy 3 ticket của chi nhánh mình'); bang(b1.chiNhanh.length, 1);
  bang((await m.goi('suco_baocao', { chinhanhId: 'CN02' }, m.tk.ql01)).error, 'FORBIDDEN', 'lọc chi nhánh ngoài phạm vi');
  bang((await m.goi('suco_baocao', {}, m.tk.kt1)).error, 'FORBIDDEN', 'kỹ thuật không xem báo cáo');
  // lọc ngày: khoảng trong quá khứ xa → 0; hôm nay → có; theo ngày đóng chỉ ticket đã đóng
  bang((await m.goi('suco_baocao', { tu: '2020-01-01', den: '2020-01-31' }, m.tk.admin)).tong.all.tong, 0, 'ngoài khoảng ngày');
  const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const bd = await m.goi('suco_baocao', { tu: '2020-01-01', den: homNay, theo: 'dong' }, m.tk.admin);
  bang(bd.tong.all.tong, 2, 'theo ngày đóng: 2 ticket đã đóng');
  bang((await m.goi('suco_baocao', { tu: 'abc' }, m.tk.admin)).error, 'BAD_INPUT', 'ngày sai');
});
kb('Báo cáo tuần cho quản lý vùng: chỉ thấy chi nhánh trong vùng (cả khi xuất chi tiết); phát sinh / đã xử lý / tồn đọng cũ; nguyên nhân + giải pháp', async () => {
  const m = await chuanBi({ caiDat: { sla_m1_xuly_phut: 1440, sla_m2_xuly_phut: 2880, sla_m3_xuly_phut: 21600, sla_m4_xuly_phut: 43200 } }); napLoaiThat(m);
  m.sql(`INSERT INTO chi_nhanh (id, ten, ten_ngan, lat, lng, toa_do_chinh_xac, sdt) VALUES ('CN03','Boom Music Box Vùng Khác','Vùng Khác',10.8,106.7,1,'0900000000')`);
  dung((await m.goi('taikhoan_them', { taikhoan: 'vung1', hoten: 'Quản lý vùng thử', vaitro: 'nghiepvu', matkhau: '1234' }, m.tk.admin)).ok, 'tạo vung1');
  for (const cn of ['CN01', 'CN03']) dung((await m.goi('quyen_cap', { taikhoan: 'vung1', quyen: 'BAOTRI.XEM', phamVi: cn }, m.tk.admin)).ok, 'cấp xem ' + cn);
  m.tk.vung1 = await m.dangNhap('vung1');
  const tao = async (u, loai, moTa, mu) => { const r = await m.goi('suco_tao', { loaiLoi: loai, moTa, phong: 'P' + Math.random() }, m.tk[u]); dung(r.ok, 'tạo: ' + r.error); return r.maSuCo; };
  const ngay = n => Date.now() - n * 86400000;
  const cu = await tao('ql01', 'mic_phong', 'mic cũ chưa xử lý');          // CN01, báo 10 ngày trước, vẫn mở
  const moiNay = await tao('ql01', 'khoa_chinh', 'khoá mới hỏng');        // CN01, báo hôm nay, mở
  const xongTuan = await m.taoVaGiao('Loa rè');                            // CN01, báo 10 ngày trước, xong tuần này
  const ngoai = await tao('ql02', 'mang_1duong', 'mạng chập CN02');        // CN02: NGOÀI vùng
  const cn3 = await tao('ql02', 'den_khuvuc', 'đèn CN03');                 // chuyển sang CN03: TRONG vùng
  m.sql('UPDATE su_co SET chi_nhanh_id=? WHERE ma_su_co=?', 'CN03', cn3);
  m.sql('UPDATE su_co SET tao_luc=? WHERE ma_su_co=?', ngay(10), cu);
  m.sql('UPDATE su_co SET tao_luc=? WHERE ma_su_co=?', ngay(10), xongTuan);
  const bx = await m.goi('suco_baoxong', { maSuCo: xongTuan, ghiChu: 'Thay mic mới', nguyenNhan: 'hao_mon' }, m.tk.kt1);
  dung(bx.ok, 'báo xong: ' + bx.error);
  const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), bayNgay = new Date(Date.now() + 7 * 3600e3 - 6 * 86400000).toISOString().slice(0, 10);
  const tuan = { tu: bayNgay, den: homNay, tuan: true, chiTiet: true };
  const v = await m.goi('suco_baocao', tuan, m.tk.vung1);
  dung(v.ok, 'vùng xem: ' + v.error);
  bang(v.ky.phatSinh.tong, 2, 'phát sinh trong tuần của vùng: moiNay + cn3 (không tính phiếu cũ, không tính CN02)');
  bang(v.ky.daXuLy.tong, 1, 'đã xử lý trong tuần: 1 (phiếu báo từ 10 ngày trước)');
  bang(v.ky.tonDong.tong, 3, 'tồn đọng đến cuối tuần: cu + moiNay + cn3');
  bang(v.ky.tonDong.cu, 1, 'trong đó 1 phiếu tồn từ trước tuần');
  bang(v.ky.tonDong.choXacNhanDong, 1, 'chờ xác nhận tính riêng');
  const maTon = v.dsTon.map(x => x.ma);
  dung(!maTon.includes(ngoai) && !v.chiTiet.some(x => x.ma === ngoai) && !v.dsXuLy.some(x => x.ma === ngoai), 'phiếu CN02 không lọt vào bất kỳ danh sách nào');
  bang(v.dsTon[0].ma, moiNay, 'ưu tiên: mức Khẩn cấp xếp trước');
  const xl = v.dsXuLy.find(x => x.ma === xongTuan);
  bang(xl.giaiPhap, 'Thay mic mới', 'giải pháp lấy từ ghi chú báo xong'); bang(xl.nguyenNhan, 'Hao mòn / hết tuổi thọ thiết bị', 'nguyên nhân');
  bang(v.ky.nguyenNhan['Hao mòn / hết tuổi thọ thiết bị'], 1, 'thống kê nguyên nhân'); 
  bang(v.dsTon.find(x => x.ma === cu).nguyenNhan, '', 'phiếu chưa xong không có nguyên nhân (không bịa)');
  bang((await m.goi('suco_baocao', { ...tuan, chinhanhIds: ['CN02'] }, m.tk.vung1)).error, 'FORBIDDEN', 'chọn chi nhánh ngoài vùng bị chặn');
  bang((await m.goi('suco_baocao', tuan, m.tk.kt1)).error, 'FORBIDDEN', 'kỹ thuật không xem');
  // mã nguyên nhân lạ không được lưu
  const lap = await m.taoVaGiao('Đèn nháy');
  await m.goi('suco_baoxong', { maSuCo: lap, nguyenNhan: 'bay_bay' }, m.tk.kt1);
  bang(m.sql('SELECT nguyen_nhan n FROM su_co WHERE ma_su_co=?', lap)[0].n, '', 'mã nguyên nhân lạ bị bỏ');
  // quyền riêng BAOTRI.BAOCAO (toàn chuỗi): xem được báo cáo mọi chi nhánh nhưng KHÔNG thấy danh sách sự cố, không nhận tin
  dung((await m.goi('taikhoan_them', { taikhoan: 'bc1', hoten: 'Làm báo cáo chung', vaitro: 'nghiepvu', matkhau: '1234' }, m.tk.admin)).ok, 'tạo bc1');
  dung((await m.goi('quyen_cap', { taikhoan: 'bc1', quyen: 'BAOTRI.BAOCAO', phamVi: 'TATCA' }, m.tk.admin)).ok, 'cấp BAOCAO toàn chuỗi');
  m.tk.bc1 = await m.dangNhap('bc1');
  const bcAll = await m.goi('suco_baocao', tuan, m.tk.bc1);
  dung(bcAll.ok, 'bc1 xem báo cáo: ' + bcAll.error);
  dung(bcAll.dsTon.some(x => x.ma === ngoai) && bcAll.chiNhanh.length >= 3, 'bc1 thấy cả CN02 trong báo cáo (toàn chuỗi)');
  const dsBc1 = await m.goi('suco_list', {}, m.tk.bc1);
  dung(!dsBc1.data || dsBc1.data.length === 0, 'bc1 không xem được danh sách từng phiếu');
  // quản lý chi nhánh 1 (không phải vùng) vẫn chỉ thấy CN01
  const q1 = await m.goi('suco_baocao', tuan, m.tk.ql01);
  dung(q1.dsTon.every(x => x.chiNhanh === 'Tây Hòa'), 'ql01 chỉ thấy chi nhánh mình ở danh sách tồn');
});
kb('Nhóm lỗi của loại sự cố: có sẵn ánh xạ mặc định, admin đổi được, loại mới mặc định "Thiết bị phòng - Khác"', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const ds = (await m.goi('loaisuco_list', {}, m.tk.admin)).data;
  bang(ds.find(x => x.ma === 'mic_phong').nhom, 'amthanh'); bang(ds.find(x => x.ma === 'bon_cau').nhom, 'nuoc'); bang(ds.find(x => x.ma === 'khac').nhom, 'khac');
  const them = await m.goi('loaisuco_luu', { ten: 'Hỏng quạt hút gió phòng', mucDo: 3, nhom: 'dieuhoa' }, m.tk.admin);
  dung(them.ok, 'thêm: ' + them.error);
  bang((await m.goi('loaisuco_list', {}, m.tk.admin)).data.find(x => x.ma === them.ma).nhom, 'dieuhoa');
  dung((await m.goi('loaisuco_luu', { maCu: 'mic_phong', ten: 'Hỏng mic 1 phòng', mucDo: 3, nhom: 'khac' }, m.tk.admin)).ok);
  bang((await m.goi('loaisuco_list', {}, m.tk.admin)).data.find(x => x.ma === 'mic_phong').nhom, 'khac', 'đổi nhóm có hiệu lực');
  const l2 = await m.goi('loaisuco_luu', { ten: 'Loại không nhóm', mucDo: 3 }, m.tk.admin);
  bang((await m.goi('loaisuco_list', {}, m.tk.admin)).data.find(x => x.ma === l2.ma).nhom, 'khac');
});

/* ───────── Nhóm lỗi + mức độ BẮT BUỘC khi báo, loại tuỳ chọn (10/12/2026, BMB chốt) ───────── */
const cotSuCo = (m, ma) => m.sql('SELECT nhom_loi, nhom_nguon, muc_do, muc_do_bao, loai_loi, loai_kt FROM su_co WHERE ma_su_co=?', ma)[0];
kb('Form báo mới: nhóm + mức độ bắt buộc, loại tuỳ chọn nhưng phải đúng nhóm; lưu nhóm + mức người báo vào ticket', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const bao = b => m.goi('suco_tao', Object.assign({ moTa: 'x' + Math.random(), phong: 'P1' }, b), m.tk.ql01);
  bang((await bao({ nhom: '', mucDo: 2 })).error, 'CAN_NHOM', 'nhóm trống');
  bang((await bao({ nhom: 'khong_co', mucDo: 2 })).error, 'CAN_NHOM', 'nhóm lạ');
  bang((await bao({ nhom: 'dien' })).error, 'CAN_MUC_DO', 'thiếu mức độ');
  bang((await bao({ nhom: 'dien', mucDo: 7 })).error, 'CAN_MUC_DO', 'mức độ sai');
  bang((await bao({ nhom: 'dien', loaiLoi: 'mic_phong', mucDo: 3 })).error, 'SAI_NHOM_LOAI', 'loại không thuộc nhóm');
  const a = await bao({ nhom: 'dieuhoa', mucDo: 2 });                       // không chọn loại
  dung(a.ok, 'báo không loại: ' + a.error);
  const ca = cotSuCo(m, a.maSuCo);
  bang(ca.nhom_loi, 'dieuhoa'); bang(ca.nhom_nguon, 'chon'); bang(ca.muc_do, 2); bang(ca.muc_do_bao, 2); bang(ca.loai_loi, '');
  const b = await bao({ nhom: 'amthanh', loaiLoi: 'mic_phong', mucDo: 1 });  // có loại: mức theo NGƯỜI BÁO, không theo loại (3)
  dung(b.ok); bang(cotSuCo(m, b.maSuCo).muc_do, 1, 'không tự điền mức theo loại');
  const c = await bao({ nhom: 'mang', mucDo: 2 });
  bang(cotSuCo(m, c.maSuCo).loai_kt, 'mang', 'nhóm Mạng không loại → kỹ thuật mạng');
  const ds = (await m.goi('suco_list', {}, m.tk.ql01)).data;
  const x = ds.find(t => t.maSuCo === a.maSuCo);
  bang(x.nhomLoi, 'dieuhoa'); bang(x.mucDoBao, 2);
  dung(m.tin('-100nhom').some(t => /Lỗi: Điều hoà \(HVAC\)/.test(t.text)), 'tin Telegram ghi nhóm lỗi');
  dung(m.tin('-100nhom').some(t => t.text.includes('Âm thanh · Hỏng mic 1 phòng')), 'có loại thì ghi Nhóm · Loại');
  // sửa (trước tiếp nhận) cũng theo luật mới
  bang((await m.goi('suco_sua', { maSuCo: a.maSuCo, nhom: '', mucDo: 2, moTa: 'y' }, m.tk.ql01)).error, 'CAN_NHOM');
  dung((await m.goi('suco_sua', { maSuCo: a.maSuCo, nhom: 'dien', loaiLoi: 'dien_toanbo', mucDo: 1, moTa: 'y' }, m.tk.ql01)).ok);
  const ca2 = cotSuCo(m, a.maSuCo); bang(ca2.nhom_loi, 'dien'); bang(ca2.muc_do_bao, 1); bang(ca2.loai_loi, 'dien_toanbo');
});
kb('admin.html CŨ (không gửi nhóm) vẫn báo được: nhóm tự suy từ loại (nguồn anh_xa), thiếu loại vẫn báo CAN_LOAI như cũ', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const a = await m.goi('suco_tao', { loaiLoi: 'bon_cau', moTa: 'nghẹt', phong: 'P2' }, m.tk.ql01);
  dung(a.ok, a.error);
  const ca = cotSuCo(m, a.maSuCo); bang(ca.nhom_loi, 'nuoc'); bang(ca.nhom_nguon, 'anh_xa'); bang(ca.muc_do, 3, 'mức theo loại như cũ');
  bang((await m.goi('suco_tao', { moTa: 'không loại' }, m.tk.ql01)).error, 'CAN_LOAI');
});
kb('Ticket cũ chưa có nhóm: tự điền theo ánh xạ loại → nhóm (loại không còn → Khác), mức giữ nguyên; 11 loại mới thêm đúng 1 lần', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const now = Date.now();
  for (const [ma, loai, md] of [['SCCU01', 'mic_phong', 3], ['SCCU02', 'mua_dot_ngap_nuoc', 2], ['SCCU03', 'loai_da_xoa', 1]])
    m.sql(`INSERT INTO su_co (ma_su_co, tao_luc, cap_nhat_luc, chi_nhanh_id, loai_loi, muc_do, mo_ta, trang_thai) VALUES (?,?,?,?,?,?,?,?)`, ma, now, now, 'CN01', loai, md, 'cũ', 'dong');
  const bc = await m.goi('suco_baocao', {}, m.tk.admin);
  dung(bc.ok, bc.error);
  bang(cotSuCo(m, 'SCCU01').nhom_loi, 'amthanh'); bang(cotSuCo(m, 'SCCU02').nhom_loi, 'nuoc'); bang(cotSuCo(m, 'SCCU03').nhom_loi, 'khac');
  bang(cotSuCo(m, 'SCCU01').nhom_nguon, 'anh_xa'); bang(cotSuCo(m, 'SCCU02').muc_do, 2, 'mức cũ giữ nguyên'); bang(cotSuCo(m, 'SCCU02').muc_do_bao, null);
  const nh = Object.fromEntries(bc.nhom.map(x => [x.ma, x.tong]));
  bang(nh.amthanh, 1); bang(nh.nuoc, 1); bang(nh.khac, 1);
  const ds = (await m.goi('loaisuco_list', {}, m.tk.admin)).data;
  const dh = ds.find(x => x.ma === 'dieuhoa_phong');
  dung(dh, 'có loại Hỏng điều hoà 1 phòng'); bang(dh.nhom, 'dieuhoa'); bang(dh.mucDo, 2);
  bang(ds.filter(x => ['dien_phong','mang_phong','amthanh_phong','dieuhoa_phong','mat_nuoc','ro_ri_ong','pccc','camera','vo_kinh','banghe_hong','tv_phong'].includes(x.ma)).length, 11);
  bang(ds.find(x => x.ma === 'mang_phong').loaiKT, 'mang');
  // admin ẩn 1 loại mới → môi trường mới (isolate mới) không thêm lại / không bật lại
  m.sql(`UPDATE loai_su_co SET hoat_dong=0 WHERE ma='camera'`); m.sql(`DELETE FROM loai_su_co WHERE ma='vo_kinh'`);
  const m2lai = m.sql(`SELECT gia_tri FROM cai_dat WHERE khoa='loai_moi_10122026'`)[0];
  bang(m2lai.gia_tri, 'Y', 'đã ghi cờ chạy 1 lần');
  const mm = await chuanBi(); napLoaiThat(mm);
  mm.sql(`INSERT INTO loai_su_co (ma, ten, muc_do, loai_kt, hoat_dong) VALUES ('LTUTHEM','Hỏng điều hoà 1 phòng',3,'chung',1)`);
  const ds2 = (await mm.goi('loaisuco_list', {}, mm.tk.admin)).data;
  bang(ds2.filter(x => x.ten === 'Hỏng điều hoà 1 phòng').length, 1, 'admin đã tự thêm cùng tên → không thêm trùng');
  bang(ds2.filter(x => x.ma === 'tv_phong').length, 1);
});
kb('Tiếp nhận đổi mức: ghi từ mức nào sang mức nào + lý do; báo cáo % chọn đúng mức; người tiếp nhận đổi nhóm (bỏ loại không hợp)', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const bao = async b => { const r = await m.goi('suco_tao', Object.assign({ moTa: 'x' + Math.random(), phong: 'P1' }, b), m.tk.ql01); dung(r.ok, r.error); return r.maSuCo; };
  const a = await bao({ nhom: 'amthanh', loaiLoi: 'mic_phong', mucDo: 1 });
  const b = await bao({ nhom: 'dien', mucDo: 3 });
  const c = await bao({ nhom: 'nuoc', mucDo: 4 });   // chưa tiếp nhận → không tính
  dung((await m.goi('suco_tiepnhan', { maSuCo: a, mucDo: 3, lyDo: 'còn mic thay' }, m.tk.admin)).ok);
  dung((await m.goi('suco_tiepnhan', { maSuCo: b, mucDo: 3 }, m.tk.admin)).ok);
  const ls = m.sql(`SELECT ghi_chu FROM lich_su_xu_ly WHERE ma_su_co=? AND hanh_dong='TIEP_NHAN'`, a)[0].ghi_chu;
  dung(/Khẩn cấp → .*Trung bình — Lý do: còn mic thay/.test(ls), 'lịch sử ghi đổi mức: ' + ls);
  bang(cotSuCo(m, a).muc_do, 3); bang(cotSuCo(m, a).muc_do_bao, 1, 'giữ mức người báo chọn');
  const bc = await m.goi('suco_baocao', {}, m.tk.admin);
  bang(bc.chonMuc.tong, 2); bang(bc.chonMuc.dung, 1); bang(bc.chonMuc.caoHon, 1); bang(bc.chonMuc.tyLe, 0.5);
  bang(bc.chiNhanh.find(x => x.id === 'CN01').chonMuc.tong, 2);
  // lọc báo cáo theo nhóm
  const bn = await m.goi('suco_baocao', { nhom: 'dien' }, m.tk.admin);
  bang(bn.tong.all.tong, 1, 'lọc nhóm Điện'); bang((await m.goi('suco_baocao', { nhom: 'xyz' }, m.tk.admin)).error, 'BAD_INPUT');
  // đổi nhóm: chỉ người có quyền tiếp nhận; loại không thuộc nhóm mới thì bỏ
  bang((await m.goi('suco_doinhom', { maSuCo: a, nhom: 'khac' }, m.tk.ql01)).error, 'FORBIDDEN', 'chi nhánh không đổi nhóm khi đã báo');
  bang((await m.goi('suco_doinhom', { maSuCo: a, nhom: 'abc' }, m.tk.admin)).error, 'CAN_NHOM');
  dung((await m.goi('suco_doinhom', { maSuCo: a, nhom: 'khac', lyDo: 'chọn nhầm' }, m.tk.admin)).ok);
  const ca = cotSuCo(m, a); bang(ca.nhom_loi, 'khac'); bang(ca.nhom_nguon, 'sua'); bang(ca.loai_loi, '', 'bỏ loại Hỏng mic (không thuộc Khác)');
  dung(m.sql(`SELECT ghi_chu FROM lich_su_xu_ly WHERE ma_su_co=? AND hanh_dong='DOI_NHOM'`, a)[0].ghi_chu.includes('Âm thanh → Thiết bị phòng - Khác'));
  bang((await m.goi('suco_doinhom', { maSuCo: c, nhom: 'nuoc' }, m.tk.admin)).khongDoi, true, 'cùng nhóm thì không ghi gì');
});

kb('Báo cáo lọc nhiều mục: nhiều chi nhánh / nhóm / mức cùng lúc; lọc nhóm vẫn giữ phạm vi chi nhánh của quản lý', async () => {
  const m = await chuanBi(); napLoaiThat(m);
  const bao = async (u, b) => { const r = await m.goi('suco_tao', Object.assign({ moTa: 'x' + Math.random(), phong: 'P' + Math.random() }, b), m.tk[u]); dung(r.ok, r.error); return r.maSuCo; };
  await bao('ql01', { nhom: 'dien', mucDo: 1 }); await bao('ql01', { nhom: 'mang', mucDo: 2 }); await bao('ql01', { nhom: 'nuoc', mucDo: 3 });
  await bao('ql02', { nhom: 'dien', mucDo: 2 }); await bao('ql02', { nhom: 'amthanh', mucDo: 4 });
  const g = b => m.goi('suco_baocao', b, m.tk.admin);
  bang((await g({ chinhanhIds: ['CN01', 'CN02'] })).tong.all.tong, 5, '2 chi nhánh');
  bang((await g({ nhoms: ['dien', 'mang'] })).tong.all.tong, 3, 'nhóm Điện + Mạng');
  bang((await g({ mucDos: [1, 2] })).tong.all.tong, 3, 'mức Khẩn + Cao');
  const k = await g({ chinhanhIds: ['CN01'], nhoms: ['dien', 'amthanh'], mucDos: [1, 4] });
  bang(k.tong.all.tong, 1, 'kết hợp 3 bộ lọc'); bang(k.khoang.chinhanhId, 'CN01'); bang(k.nhomLocs.join(), 'dien,amthanh'); bang(k.mucLocs.join(), '1,4');
  bang((await g({ nhom: 'dien' })).tong.all.tong, 2, 'giao diện cũ gửi 1 nhóm vẫn chạy');
  bang((await g({ mucDos: [5] })).error, 'BAD_INPUT'); bang((await g({ nhoms: ['dien', 'xyz'] })).error, 'BAD_INPUT');
  // quản lý CN01: lọc nhóm vẫn chỉ ra ticket chi nhánh mình; gửi kèm chi nhánh ngoài phạm vi → chặn
  bang((await m.goi('suco_baocao', { nhoms: ['dien'] }, m.tk.ql01)).tong.all.tong, 1, 'ql01 lọc nhóm Điện chỉ thấy của mình');
  bang((await m.goi('suco_baocao', { chinhanhIds: ['CN01', 'CN02'] }, m.tk.ql01)).error, 'FORBIDDEN');
});

await import('./kb-thanh-toan.mjs');   // Thanh toán nội bộ (14/12/2026)
await import('./kb-nhan-su.mjs');   // Nhân sự & phân công quản lý chi nhánh (19/12/2026)
await import('./kb-marketing.mjs');   // Marketing: chương trình, kho mã iPOS, trò chơi (23/12/2026)
await import('./kb-bao-tri-tach.mjs');   // Bảo trì tách khỏi admin (25/12/2026)
await import('./kb-hrm.mjs');   // Nhóm quyền HRM trong tab Nhân sự (28/12/2026)
await import('./kb-hrm-duyet.mjs');   // Nhân viên HRM, phiếu chờ trưởng phòng duyệt (29/12/2026)
await import('./kb-qc.mjs');   // QC chi nhánh đợt 1 (29/12/2026)

await chayTatCa();
