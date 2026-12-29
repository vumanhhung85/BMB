/* Kịch bản nhân viên HRM dưới trưởng phòng (29/12/2026) — nạp từ kich-ban.mjs.
   Phủ: nhân viên HRM tạo tài khoản / tick quyền / giao quản lý → phiếu chờ, chưa đổi gì; trưởng phòng duyệt thì lệnh chạy,
   từ chối cần lý do; người lập không tự duyệt, nhân viên khác không duyệt; admin duyệt thay; nhắc phiếu quá 24 giờ 1 lần.
   Nhân viên làm luôn việc nhẹ (đặt lại mật khẩu, nghỉ...) và trưởng phòng nhận tin. Mật khẩu người cầm tiền (kế toán trưởng,
   Tổng giám đốc, chi tiền): nhân viên không làm được; trưởng phòng làm được nhưng chỉ khi người đó đã nối Telegram, mật khẩu
   không hiện; admin vẫn làm như cũ. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

async function chuanBi() {
  const m = await taoMoiTruong();
  const tk = { admin: await m.dangNhap('admin') };
  for (const u of ['truongns', 'nvns', 'nvns2', 'ketoan', 'tgd', 'thuquy', 'mkt', 'banthuong']) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    tk[u] = await m.dangNhap(u);
  }
  const cap = async (u, quyen) => dung((await m.goi('quyen_cap', { taikhoan: u, quyen, phamVi: 'TATCA' }, tk.admin)).ok, 'cấp ' + quyen);
  await cap('truongns', 'NHANSU.PHAN_QUYEN');
  for (const q of ['NHANSU.TAIKHOAN', 'NHANSU.CAP_QUYEN', 'NHANSU.PHANCONG']) { await cap('nvns', q); await cap('nvns2', q); }
  await cap('ketoan', 'THANHTOAN.DUYET'); await cap('tgd', 'THANHTOAN.DUYET_CAO'); await cap('thuquy', 'THANHTOAN.CHI'); await cap('mkt', 'MARKETING.PHAN_QUYEN');
  await m.noiTG('truongns', 7001); await m.noiTG('nvns', 7002); await m.noiTG('admin', 7009);
  m.tk = tk;
  return m;
}
const coTK = (m, u) => m.sql('SELECT 1 FROM tai_khoan WHERE username=?', u).length > 0;

kb('HRM duyệt · nhân viên tạo tài khoản ra phiếu; trưởng phòng duyệt mới tạo; người lập và nhân viên khác không duyệt được; từ chối cần lý do', async () => {
  const m = await chuanBi();
  m.xoaTin();
  const p = await m.goi('hrm_tk_them', { taikhoan: 'moi01', hoten: 'Nhân viên mới', vaitro: 'nghiepvu' }, m.tk.nvns);
  dung(p.ok && p.choDuyet && p.phieu, 'ra phiếu: ' + JSON.stringify(p));
  dung(!p.matKhauTam && !coTK(m, 'moi01'), 'chưa tạo tài khoản, không có mật khẩu');
  dung(m.tin(7001).some(t => /phiếu chờ/.test(t.text) && /moi01/.test(t.text)), 'trưởng phòng nhận tin phiếu');
  bang((await m.goi('hrm_tk_them', { taikhoan: 'moi02', hoten: 'X', vaitro: 'admin' }, m.tk.nvns)).error, 'VAI_KHONG_DUOC', 'sai vai báo ngay, không lập phiếu');
  bang((await m.goi('hrm_tk_khoa', { taikhoan: 'truongns', bat: false }, m.tk.nvns)).error, 'ADMIN_QUAN', 'không lập phiếu khoá trưởng phòng');
  bang((await m.goi('hrm_phieu_duyet', { id: p.phieu, dongY: true }, m.tk.nvns)).error, 'FORBIDDEN', 'người lập không duyệt');
  bang((await m.goi('hrm_phieu_duyet', { id: p.phieu, dongY: true }, m.tk.nvns2)).error, 'FORBIDDEN', 'nhân viên khác không duyệt');
  const ds = await m.goi('hrm_phieu_ds', {}, m.tk.nvns2);
  dung(ds.ok && !ds.duyetDuoc && ds.data.length === 0, 'nhân viên chỉ thấy phiếu của mình');
  const tq = await m.goi('ns_tong_quan', {}, m.tk.truongns);
  dung(tq.hrm.phieuCho === 1 && !tq.hrm.nhanVien, 'trưởng phòng thấy 1 phiếu chờ');
  m.xoaTin();
  const d = await m.goi('hrm_phieu_duyet', { id: p.phieu, dongY: true }, m.tk.truongns);
  dung(d.ok && d.ketQua === 'duyet' && d.matKhauTam && coTK(m, 'moi01'), 'duyệt xong tạo tài khoản: ' + JSON.stringify(d));
  dung(m.tin(7002).some(t => /đã được duyệt/.test(t.text)), 'người lập nhận tin đã duyệt');
  const luu = m.sql('SELECT du_lieu, trang_thai FROM hrm_phieu WHERE id=?', p.phieu)[0];
  dung(luu.trang_thai === 'duyet' && !/matkhau|token/i.test(luu.du_lieu), 'phiếu không giữ token / mật khẩu');
  bang((await m.goi('hrm_phieu_duyet', { id: p.phieu, dongY: true }, m.tk.truongns)).error, 'DA_XU_LY', 'không chạy lần 2');
  const p2 = await m.goi('hrm_quyen_cap', { taikhoan: 'banthuong', quyen: 'BAOTRI.XEM', phamVi: 'TATCA' }, m.tk.nvns);
  dung(p2.choDuyet, 'tick quyền lẻ ra phiếu');
  bang((await m.goi('hrm_phieu_duyet', { id: p2.phieu, dongY: false }, m.tk.truongns)).error, 'CAN_LY_DO');
  dung((await m.goi('hrm_phieu_duyet', { id: p2.phieu, dongY: false, ghiChu: 'Chưa cần' }, m.tk.truongns)).ok);
  dung(!m.sql(`SELECT 1 FROM quyen_cap WHERE username='banthuong' AND quyen='BAOTRI.XEM' AND thu_hoi_luc IS NULL`).length, 'từ chối thì không cấp');
  const p3 = await m.goi('hrm_tk_khoa', { taikhoan: 'banthuong', bat: false }, m.tk.nvns);
  dung((await m.goi('hrm_phieu_huy', { id: p3.phieu }, m.tk.nvns)).ok, 'người lập rút phiếu');
  bang((await m.goi('hrm_phieu_duyet', { id: p3.phieu, dongY: true }, m.tk.truongns)).error, 'DA_XU_LY');
  // trưởng phòng làm thẳng, không ra phiếu
  const t = await m.goi('hrm_tk_them', { taikhoan: 'moi03', hoten: 'Người mới 3', vaitro: 'nghiepvu' }, m.tk.truongns);
  dung(t.ok && !t.choDuyet && coTK(m, 'moi03'), 'trưởng phòng tạo thẳng');
});

kb('HRM duyệt · giao quản lý qua phiếu; admin duyệt thay; phiếu quá 24 giờ nhắc 1 lần; nhập file chỉ phiếu khi lưu', async () => {
  const m = await chuanBi();
  const nv = await m.goi('ns_nv_luu', { hoTen: 'Quản lý mới', username: 'banthuong' }, m.tk.truongns);
  dung(nv.ok, 'thêm nhân viên: ' + JSON.stringify(nv));
  const ma = nv.ma || m.sql(`SELECT ma FROM nhan_vien WHERE username='banthuong'`)[0].ma;
  const cn = m.sql('SELECT id FROM chi_nhanh LIMIT 1')[0].id;
  const p = await m.goi('ns_giao_ql', { chiNhanhId: cn, maNv: ma }, m.tk.nvns);
  dung(p.choDuyet, 'giao quản lý ra phiếu: ' + JSON.stringify(p));
  dung(!m.sql(`SELECT 1 FROM phan_cong_dv WHERE ma_nv=? AND ket_thuc_luc IS NULL AND vai='quan_ly'`, ma).length, 'chưa giao');
  const d = await m.goi('hrm_phieu_duyet', { id: p.phieu, dongY: true }, m.tk.admin);
  dung(d.ok && d.ketQua === 'duyet', 'admin duyệt thay: ' + JSON.stringify(d));
  dung(m.sql(`SELECT 1 FROM phan_cong_dv WHERE ma_nv=? AND ket_thuc_luc IS NULL AND vai='quan_ly'`, ma).length, 'đã giao sau khi duyệt');
  const x = await m.goi('ns_nhap', { rows: [{ cn: 'Chi nhánh lạ', ten: 'Ai đó' }] }, m.tk.nvns);
  dung(!x.choDuyet, 'xem trước file không ra phiếu');
  bang((await m.goi('hrm_tk_khoa', { taikhoan: 'mkt', bat: false }, m.tk.nvns)).error, 'ADMIN_QUAN', 'không khoá người giữ quyền cao');
  const p2 = await m.goi('hrm_tk_khoa', { taikhoan: 'banthuong', bat: false }, m.tk.nvns);
  dung(p2.choDuyet, 'khoá ra phiếu');
  m.sql('UPDATE hrm_phieu SET luc=? WHERE id=?', Date.now() - 25 * 3600e3, p2.phieu);
  m.xoaTin();
  const chay = async () => { const v = []; await m.worker.scheduled({}, m.env, { waitUntil: q => v.push(q) }); await Promise.all(v); };
  await chay();
  dung(m.tin(7001).some(t => /quá 24 giờ/.test(t.text)) && m.tin(7009).some(t => /quá 24 giờ/.test(t.text)), 'nhắc trưởng phòng và admin');
  m.xoaTin(); await chay();
  dung(!m.tin().some(t => /quá 24 giờ/.test(t.text)), 'chỉ nhắc 1 lần');
});

kb('HRM duyệt · đặt lại mật khẩu: nhân viên làm luôn (báo trưởng phòng); người cầm tiền chỉ trưởng phòng, chỉ qua Telegram; admin như cũ', async () => {
  const m = await chuanBi();
  m.xoaTin();
  const r = await m.goi('hrm_tk_datlai_mk', { taikhoan: 'banthuong' }, m.tk.nvns);
  dung(r.ok && r.matKhauTam && !r.choDuyet, 'nhân viên đặt lại thường: hiện mật khẩu (chưa nối Telegram)');
  dung(m.tin(7001).some(t => /Đặt lại mật khẩu/.test(t.text) && /màn hình người làm/.test(t.text)), 'trưởng phòng nhận tin kèm cảnh báo hiện mật khẩu');
  dung((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'mkt' }, m.tk.nvns)).ok, 'người phòng khác (trưởng phòng Marketing) đặt lại được');
  for (const u of ['ketoan', 'tgd', 'thuquy']) bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: u }, m.tk.nvns)).error, 'ADMIN_QUAN', 'nhân viên không đặt lại ' + u);
  bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'truongns' }, m.tk.nvns)).error, 'ADMIN_QUAN', 'nhân viên không đặt lại trưởng phòng');
  bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'nvns2' }, m.tk.nvns)).error, 'ADMIN_QUAN', 'nhân viên không đặt lại nhân viên HRM khác');
  bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'ketoan' }, m.tk.truongns)).error, 'CAN_TELEGRAM', 'chưa nối Telegram thì trưởng phòng không làm');
  await m.noiTG('ketoan', 7100);
  m.xoaTin();
  const k = await m.goi('hrm_tk_datlai_mk', { taikhoan: 'ketoan' }, m.tk.truongns);
  dung(k.ok && k.guiTelegram && !k.matKhauTam, 'kế toán trưởng: chỉ gửi Telegram, không hiện mật khẩu: ' + JSON.stringify(k));
  dung(m.tin(7100).some(t => /<code>/.test(t.text) && t.protect_content === true), 'mật khẩu tới đúng Telegram kế toán trưởng');
  const dsNV = (await m.goi('hrm_tk_list', {}, m.tk.nvns)).data, dsTP = (await m.goi('hrm_tk_list', {}, m.tk.truongns)).data;
  const co = (ds, u) => (ds.find(r => r.taiKhoan === u) || {}).datLaiMk;
  dung(co(dsNV, 'banthuong') === true && co(dsNV, 'mkt') === true && co(dsNV, 'ketoan') === false && co(dsNV, 'truongns') === false && co(dsNV, 'admin') === false, 'danh sách nhân viên: cờ đặt lại khớp máy chủ');
  dung(co(dsTP, 'ketoan') === 'tg' && co(dsTP, 'tgd') === 'tg' && co(dsTP, 'nvns') === true, 'danh sách trưởng phòng: người cầm tiền chỉ qua Telegram');
  const a = await m.goi('taikhoan_doimk', { taikhoan: 'tgd', matkhauMoi: 'x', cheDo: 'tam' }, m.tk.admin);
  dung(a.ok && a.matKhauTam, 'admin vẫn đặt lại TGĐ và thấy mật khẩu');
});
