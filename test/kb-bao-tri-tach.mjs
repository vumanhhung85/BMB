/* Bảo trì tách khỏi admin (25/12/2026): quyền QUANTRI / PHAN_QUYEN, tin điều phối, chuyển giao. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

async function chuanBi() {
  const m = await taoMoiTruong();
  m.tk = m.tk || {};
  m.tk.admin = m.tk.admin || await m.dangNhap('admin');
  for (const [u, vai] of [['truongbt', 'nghiepvu'], ['qc1', 'nghiepvu'], ['sadmin', 'admin']]) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'TK ' + u, vaitro: vai, sieuAdmin: u === 'sadmin', matkhau: 'Tam12345' }, m.tk.admin);
    dung(r.ok, u + ' ' + r.error);
    m.tk[u] = await m.dangNhap(u, 'Tam12345');
  }
  for (const u of ['ql01', 'kt1']) m.tk[u] = m.tk[u] || await m.dangNhap(u);
  return m;
}
const capDu = async (m, tk, them = []) => {
  for (const q of ['XEM', 'BAO', 'XACNHAN', 'TIEPNHAN', 'DIEUPHOI', 'DONG', ...them]) {
    const r = await m.goi('quyen_cap', { taikhoan: tk, quyen: 'BAOTRI.' + q, phamVi: 'TATCA' }, m.tk.admin);
    dung(r.ok, q + ' ' + r.error);
  }
};
const dem = (m, chat, re) => m.tin(chat).filter(x => re.test(x.text)).length;
const bao = async (m, u = 'ql01', them) => { const r = await m.goi('suco_tao', Object.assign({ loaiLoi: 'am_thanh', moTa: 'Loa rè', phong: 'P' + Math.random().toString(36).slice(2, 6) }, them), m.tk[u]); dung(r.ok, r.error); return r.maSuCo; };

kb('Bảo trì tách · trưởng phòng nhận tin sự cố đúng 1 lần; chi nhánh xác nhận / chưa xong, trao đổi cũng tới; admin vẫn nhận khi chưa chuyển giao', async () => {
  const m = await chuanBi(); await capDu(m, 'truongbt');
  await m.noiTG('admin', 5001); await m.noiTG('truongbt', 5002); m.xoaTin();
  const a = await bao(m);
  bang(dem(m, 5002, /Sự cố mới/), 1, 'trưởng phòng nhận 1 tin, không trùng');
  bang(dem(m, 5001, /Sự cố mới/), 1, 'admin vẫn nhận');
  m.xoaTin();
  dung((await m.goi('suco_traodoi', { maSuCo: a, noiDung: 'Gấp' }, m.tk.ql01)).ok);
  bang(dem(m, 5002, /Trao đổi/), 1); bang(dem(m, 5001, /Trao đổi/), 1);
  m.xoaTin();
  dung((await m.goi('suco_traodoi', { maSuCo: a, noiDung: 'Đã rõ' }, m.tk.truongbt)).ok);
  bang(dem(m, 5001, /Trao đổi/), 0, 'người điều phối nhắn thì không báo lại cho admin');
  await m.goi('suco_tiepnhan', { maSuCo: a, mucDo: 3 }, m.tk.truongbt);
  await m.goi('suco_dieuphoi', { maSuCo: a, kyThuat: 'kt1' }, m.tk.truongbt);
  await m.goi('suco_nhanviec', { maSuCo: a }, m.tk.kt1); await m.goi('suco_batdau', { maSuCo: a }, m.tk.kt1); await m.goi('suco_baoxong', { maSuCo: a }, m.tk.kt1);
  m.xoaTin();
  dung((await m.goi('suco_xacnhan', { maSuCo: a, xong: false, moTaBoSung: 'Vẫn rè' }, m.tk.ql01)).ok);
  bang(dem(m, 5002, /CHƯA XONG/), 1); bang(dem(m, 5001, /CHƯA XONG/), 1);
  await m.goi('suco_baoxong', { maSuCo: a }, m.tk.kt1); m.xoaTin();
  dung((await m.goi('suco_xacnhan', { maSuCo: a, xong: true }, m.tk.ql01)).ok);
  bang(dem(m, 5002, /đã xác nhận xong/i), 1);
});

kb('Bảo trì tách · danh mục loại, thời hạn, phiếu đã xoá: chỉ người có BAOTRI.QUANTRI (hoặc admin); không đụng cài đặt khác', async () => {
  const m = await chuanBi(); await capDu(m, 'truongbt', ['QUANTRI']); await capDu(m, 'qc1');
  const loai = { ten: 'Hỏng máy lạnh', mucDo: 2, loaiKT: 'chung' };
  bang((await m.goi('loaisuco_luu', loai, m.tk.qc1)).error, 'FORBIDDEN');
  bang((await m.goi('settings_set', { key: 'sla_m1_tiepnhan_phut', value: '30' }, m.tk.qc1)).error, 'FORBIDDEN');
  bang((await m.goi('suco_list_da_xoa', {}, m.tk.qc1)).error, 'FORBIDDEN');
  const r = await m.goi('loaisuco_luu', loai, m.tk.truongbt); dung(r.ok, r.error);
  dung((await m.goi('loaisuco_trangthai', { ma: r.ma, bat: false }, m.tk.truongbt)).ok);
  for (const [key, value] of [['sla_m1_tiepnhan_phut', '30'], ['tondong_gio', '9'], ['kythuat_tu_nhan_viec', 'Y'], ['chuong_lap_khoang_giay', '40']])
    dung((await m.goi('settings_set', { key, value }, m.tk.truongbt)).ok, key);
  for (const key of ['tg_bot_token', 'tg_chat_id', 'yen_lang_bat', 'idle_timeout_phut', 'dat_phong_bat', 'sla_m1_tiepnhan_phut_x'])
    bang((await m.goi('settings_set', { key, value: 'x' }, m.tk.truongbt)).error, 'FORBIDDEN', key);
  dung((await m.goi('suco_list_da_xoa', {}, m.tk.truongbt)).ok);
  dung((await m.goi('khoi_dong', {}, m.tk.truongbt)).settings.tondongNguongNgay, 'trưởng phòng thấy cài đặt tồn đọng');
});

kb('Bảo trì tách · trưởng phòng chỉ cấp được quyền Bảo trì (không tự cấp, không cấp PHAN_QUYEN, không đụng quyền khác)', async () => {
  const m = await chuanBi();
  bang((await m.goi('bt_quyen_list', {}, m.tk.truongbt)).error, 'FORBIDDEN');
  await capDu(m, 'truongbt', ['PHAN_QUYEN']);
  const ds = await m.goi('bt_quyen_list', {}, m.tk.truongbt); dung(ds.ok, ds.error);
  dung(ds.taiKhoan.some(t => t.taiKhoan === 'qc1') && !ds.taiKhoan.some(t => ['admin', 'sadmin', 'kt1', 'truongbt'].includes(t.taiKhoan)), 'danh sách chọn');
  bang((await m.goi('bt_quyen_cap', { taikhoan: 'truongbt', boQuyen: 'xem' }, m.tk.truongbt)).error, 'KHONG_TU_CAP');
  bang((await m.goi('bt_quyen_cap', { taikhoan: 'admin', boQuyen: 'xem' }, m.tk.truongbt)).error, 'KHONG_CO_TAI_KHOAN');
  bang((await m.goi('bt_quyen_cap', { taikhoan: 'qc1', boQuyen: 'truong' }, m.tk.truongbt)).error, 'QUYEN_KHONG_HOP_LE');
  bang((await m.goi('bt_quyen_cap', { taikhoan: 'qc1', boQuyen: 'dieu_phoi' }, m.tk.truongbt)).them, 5);
  const q = (await m.goi('quyen_cua_toi', {}, m.tk.qc1)).quyen;
  dung(q['BAOTRI.TIEPNHAN'] && !q['BAOTRI.PHAN_QUYEN'] && !q['BAOTRI.QUANTRI']);
  bang((await m.goi('bt_quyen_cap', { taikhoan: 'qc1', boQuyen: 'xem' }, m.tk.qc1)).error, 'FORBIDDEN');
  const sau = await m.goi('bt_quyen_list', {}, m.tk.truongbt);
  const cuaMinh = sau.data.find(x => x.taiKhoan === 'truongbt' && x.quyen === 'BAOTRI.XEM');
  bang((await m.goi('bt_quyen_thu', { id: cuaMinh.id }, m.tk.truongbt)).error, 'KHONG_TU_THU');
  const x = sau.data.find(x => x.taiKhoan === 'qc1' && x.quyen === 'BAOTRI.DONG');
  dung((await m.goi('bt_quyen_thu', { id: x.id }, m.tk.truongbt)).ok);
  dung(!(await m.goi('quyen_cua_toi', {}, m.tk.qc1)).quyen['BAOTRI.DONG']);
  dung((await m.goi('quyen_cap', { taikhoan: 'qc1', quyen: 'DANHGIA.XEM', phamVi: 'TATCA' }, m.tk.admin)).ok);
  const dg = m.sql("SELECT id FROM quyen_cap WHERE quyen='DANHGIA.XEM'")[0].id;
  bang((await m.goi('bt_quyen_thu', { id: dg }, m.tk.truongbt)).error, 'KHONG_TIM_THAY');
});

kb('Bảo trì tách · chuyển giao: chỉ admin bấm, cần người điều phối đã nối Telegram; sau đó admin chỉ còn xem, không nhận tin; trả lại được', async () => {
  const m = await chuanBi();
  bang((await m.goi('bt_chuyen_giao', { bat: true }, m.tk.admin)).error, 'CHUA_CO_NGUOI_DIEU_PHOI');
  await capDu(m, 'truongbt', ['QUANTRI', 'PHAN_QUYEN']);
  bang((await m.goi('bt_chuyen_giao', { bat: true }, m.tk.admin)).error, 'CHUA_CO_NGUOI_DIEU_PHOI', 'chưa nối Telegram thì chưa cho');
  await m.noiTG('admin', 5001); await m.noiTG('truongbt', 5002);
  bang((await m.goi('bt_chuyen_giao', { bat: true }, m.tk.truongbt)).error, 'FORBIDDEN');
  bang((await m.goi('settings_set', { key: 'bt_admin_chi_it', value: 'Y' }, m.tk.admin)).error, 'KHOA_BI_CHAN');
  dung((await m.goi('bt_chuyen_giao', { bat: true }, m.tk.admin)).ok);
  m.xoaTin();
  const a = await bao(m);
  bang(dem(m, 5002, /Sự cố mới/), 1); bang(dem(m, 5001, /Sự cố mới/), 0, 'admin không còn nhận');
  const q = (await m.goi('quyen_cua_toi', {}, m.tk.admin)).quyen;
  dung(q['BAOTRI.XEM'] && !q['BAOTRI.TIEPNHAN'] && !q['BAOTRI.DIEUPHOI'] && !q['BAOTRI.DONG'] && !q['BAOTRI.BAO'] && q['DATPHONG.DUYET'], 'admin chỉ còn xem sự cố');
  bang((await m.goi('suco_tiepnhan', { maSuCo: a, mucDo: 3 }, m.tk.admin)).error, 'FORBIDDEN');
  dung((await m.goi('suco_tiepnhan', { maSuCo: a, mucDo: 3 }, m.tk.truongbt)).ok);
  dung((await m.goi('loaisuco_luu', { ten: 'Loại của admin', mucDo: 3 }, m.tk.admin)).ok, 'cài đặt vẫn sửa được');
  dung((await m.goi('khoi_dong', {}, m.tk.admin)).ok);
  // không còn ai điều phối → tin quay về admin, không mất
  m.sql("UPDATE quyen_cap SET thu_hoi_luc=? WHERE username='truongbt'", Date.now()); m.xoaTin();
  await bao(m);
  bang(dem(m, 5001, /Sự cố mới/), 1, 'mất người điều phối thì admin nhận thay');
  dung((await m.goi('bt_chuyen_giao', { bat: false }, m.tk.admin)).ok);
  dung((await m.goi('quyen_cua_toi', {}, m.tk.admin)).quyen['BAOTRI.TIEPNHAN']);
});
