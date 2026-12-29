/* Kịch bản QC chi nhánh · Đợt 1 (29/12/2026) — nạp từ kich-ban.mjs. Chỉ dùng dữ liệu giả.
   Phủ: không ai có sẵn quyền QC (kể cả admin IT); chưa nạp checklist thì không tạo ticket (không tự bịa tiêu chí); CH trực tiếp phải có người đi kèm;
   gửi thiếu hạng mục → chặn; không lỗi → nhánh Đạt 100%; có lỗi thiếu minh chứng → chặn; lỗi CCP báo khẩn cho người BMB chỉ định;
   ticket đã gửi không sửa được; phạm vi chi nhánh + "việc của ai người đó thấy"; ảnh minh chứng chỉ mở bằng link ký; xoá nháp. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function qcChuanBi() {
  const m = await taoMoiTruong();
  const tk = { admin: await m.dangNhap('admin'), ql01: await m.dangNhap('ql01') };
  for (const u of ['qc1', 'qc2', 'truongqc', 'bgd']) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    tk[u] = await m.dangNhap(u);
  }
  const cap = async (u, quyen, phamVi = 'TATCA') => { const r = await m.goi('quyen_cap', { taikhoan: u, quyen, phamVi }, tk.admin); dung(r.ok, 'cấp ' + quyen + ' cho ' + u + ': ' + r.error); };
  await cap('qc1', 'QC.TAO'); await cap('qc2', 'QC.TAO', 'CN02');
  await cap('truongqc', 'QC.XEM'); await cap('truongqc', 'QC.DANHMUC');
  m.tk = tk; m.cap = cap;
  m.nap = async () => { const r = await m.goi('qc_checklist_nhap', { hinhThuc: 'ch', ban: 'Ver 5', rows: [{ nhom: 'Vệ sinh', ten: 'Sảnh sạch' }, { nhom: 'Vệ sinh', ten: 'Toilet sạch' }, { nhom: 'An toàn', ten: 'Lối thoát hiểm thông thoáng' }] }, tk.truongqc); dung(r.ok, 'nạp checklist: ' + r.error); };
  m.tick = async (id, kq) => { const c = await m.goi('qc_chi_tiet', { id }, tk.qc1); for (const x of c.muc) dung((await m.goi('qc_muc_tick', { id, mucId: x.id, ketQua: kq(x) }, tk.qc1)).ok, 'tick'); };
  return m;
}
const get = (m, url) => m.worker.fetch(new Request(url), m.env, { waitUntil: () => {} });

kb('QC · không ai có sẵn quyền (kể cả admin IT); cấp quyền đúng phạm vi; danh mục lỗi QC-01..10 có mã, chưa có tên', async () => {
  const m = await qcChuanBi();
  for (const u of ['admin', 'ql01']) bang((await m.goi('qc_tong_quan', {}, m.tk[u])).error, 'FORBIDDEN', u + ' không có quyền QC');
  bang((await m.goi('qc_ds', {}, m.tk.bgd)).error, 'FORBIDDEN');
  const r = await m.goi('qc_tong_quan', {}, m.tk.qc1);
  dung(r.ok && r.quyen.tao && !r.quyen.danhMuc, 'qc1 chỉ tạo');
  bang(r.loi.length, 10); bang(r.loi[0].ma, 'QC-01'); bang(r.loi[0].ten, '', 'tên để trống chờ BMB');
  bang(r.chiNhanhTao.map(c => c.ten).sort().join('|'), 'Nguyễn Văn Tăng|Tây Hòa');
  bang((await m.goi('qc_tong_quan', {}, m.tk.qc2)).chiNhanhTao.map(c => c.id).join(), 'CN02', 'qc2 chỉ CN02');
  bang((await m.goi('qc_checklist_nhap', { hinhThuc: 'ch', ban: 'V5', rows: [{ ten: 'x' }] }, m.tk.qc1)).error, 'FORBIDDEN', 'qc1 không sửa danh mục');
  bang((await m.goi('qc_dm_loi_luu', { ma: 'QC-01', ten: 'Vệ sinh' }, m.tk.truongqc)).ok, true);
  bang((await m.goi('qc_dm_loi_luu', { ma: 'QC-99', ten: 'x' }, m.tk.truongqc)).error, 'KHONG_TIM_THAY', 'không tạo mã mới');
  bang((await m.goi('qc_tong_quan', {}, m.tk.qc1)).loi[0].ten, 'Vệ sinh');
});

kb('QC · chưa có checklist không tạo ticket; CH trực tiếp phải có người đi kèm; ngoài phạm vi bị chặn', async () => {
  const m = await qcChuanBi();
  bang((await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc1)).error, 'CHUA_CO_CHECKLIST');
  await m.nap();
  bang((await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch' }, m.tk.qc1)).error, 'THIEU_NGUOI_DI_KEM');
  bang((await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'camera' }, m.tk.qc1)).error, 'CHUA_CO_CHECKLIST', 'camera chưa nạp');
  bang((await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc2)).error, 'FORBIDDEN', 'qc2 không tạo CN01');
  bang((await m.goi('qc_tao', { chiNhanhId: 'CN99', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc1)).error, 'KHONG_CO_CHI_NHANH');
  const r = await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'Quản lý ca' }, m.tk.qc1);
  dung(r.ok && r.id, 'tạo: ' + r.error);
  const c = await m.goi('qc_chi_tiet', { id: r.id }, m.tk.qc1);
  bang(c.muc.length, 3); bang(c.ticket.trangThai, 'nhap'); bang(c.ticket.chiNhanh.ten, 'Tây Hòa'); dung(/^QC-\d{6}-/.test(c.ticket.ma), 'mã ticket ' + c.ticket.ma);
});

kb('QC · nhánh Đạt 100%: phải rà hết hạng mục; không lỗi thì Đạt 100%; việc của ai người đó thấy', async () => {
  const m = await qcChuanBi(); await m.nap();
  const { id } = await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc1);
  const g = await m.goi('qc_gui', { id }, m.tk.qc1);
  bang(g.error, 'THIEU_HANG_MUC'); bang(g.soChua, 3);
  await m.tick(id, () => 'dat');
  const g2 = await m.goi('qc_gui', { id }, m.tk.qc1);
  dung(g2.ok, 'gửi: ' + g2.error); bang(g2.trangThai, 'dat100');
  bang((await m.goi('qc_ds', {}, m.tk.truongqc)).ds.length, 1, 'trưởng QC xem được');
  bang((await m.goi('qc_ds', {}, m.tk.qc1)).ds.length, 1, 'người tạo thấy');
  bang((await m.goi('qc_ds', { trangThai: 'dat100' }, m.tk.qc1)).ds[0].chiNhanh.ten, 'Tây Hòa', 'hiện TÊN chi nhánh');
  bang((await m.goi('qc_chi_tiet', { id }, m.tk.qc2)).error, 'KHONG_TIM_THAY', 'qc2 không thấy ticket CN01');
  bang((await m.goi('qc_ds', {}, m.tk.qc2)).ds.length, 0);
  bang((await m.goi('qc_muc_tick', { id, mucId: 1, ketQua: 'khong' }, m.tk.qc1)).error, 'DA_GUI_KHONG_SUA', 'đã gửi không sửa');
  const nk = (await m.goi('qc_chi_tiet', { id }, m.tk.truongqc)).nhatKy.map(x => x.hanhDong).join();
  bang(nk, 'TAO,DAT_100');
});

kb('QC · có lỗi: mục không đạt phải có lỗi, lỗi phải có minh chứng; CCP báo khẩn; ảnh chỉ mở bằng link ký', async () => {
  const m = await qcChuanBi(); await m.nap();
  await m.goi('qc_cai_luu', { ccpNhan: ['bgd'] }, m.tk.truongqc);
  bang((await m.goi('qc_cai_luu', { ccpNhan: ['khong-co'] }, m.tk.truongqc)).error, 'KHONG_CO_TAI_KHOAN');
  await m.noiTG('bgd', 7001); await m.noiTG('qc1', 7002);
  const { id } = await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc1);
  await m.tick(id, x => x.ten.startsWith('Toilet') ? 'khong' : 'dat');
  bang((await m.goi('qc_gui', { id }, m.tk.qc1)).error, 'CO_MUC_KHONG_DAT_CHUA_GHI_LOI');
  bang((await m.goi('qc_loi_luu', { id, danhMuc: 'QC-77', mucDo: 'CCP', moTa: 'x' }, m.tk.qc1)).error, 'DANH_MUC_KHONG_HOP_LE');
  bang((await m.goi('qc_loi_luu', { id, danhMuc: 'QC-02', mucDo: 'XX', moTa: 'x' }, m.tk.qc1)).error, 'MUC_DO_KHONG_HOP_LE');
  bang((await m.goi('qc_loi_luu', { id, danhMuc: 'QC-02', mucDo: 'CCP', moTa: '' }, m.tk.qc1)).error, 'THIEU_MO_TA');
  const l = await m.goi('qc_loi_luu', { id, danhMuc: 'QC-02', mucDo: 'CCP', moTa: 'Toilet có chuột' }, m.tk.qc1);
  dung(l.ok, 'ghi lỗi: ' + l.error);
  const thieu = await m.goi('qc_gui', { id }, m.tk.qc1);
  bang(thieu.error, 'THIEU_MINH_CHUNG'); bang(thieu.loiIds[0], l.loiId); bang(m.tin(7001).length, 0, 'chưa gửi thì chưa báo');
  bang((await m.goi('qc_mc_them', { id, loiId: l.loiId, loai: 'anh', dataUrl: 'data:text/html;base64,AAAA' }, m.tk.qc1)).error, 'ANH_KHONG_HOP_LE');
  bang((await m.goi('qc_mc_them', { id, loiId: l.loiId, loai: 'link', link: 'javascript:alert(1)' }, m.tk.qc1)).error, 'LINK_KHONG_HOP_LE');
  const a = await m.goi('qc_mc_them', { id, loiId: l.loiId, loai: 'anh', dataUrl: PNG, moTa: 'Ảnh toilet' }, m.tk.qc1);
  dung(a.ok, 'ảnh: ' + a.error);
  dung((await m.goi('qc_mc_them', { id, loiId: l.loiId, loai: 'link', link: 'https://example.com/camera/1' }, m.tk.qc1)).ok, 'link camera');
  m.xoaTin();
  const g = await m.goi('qc_gui', { id }, m.tk.qc1);
  dung(g.ok, 'gửi: ' + g.error); bang(g.trangThai, 'cho_sm'); bang(g.soCcp, 1); bang(g.daBaoCcp, 1);
  const t = m.tin(7001); bang(t.length, 1, 'bgd nhận cảnh báo CCP'); dung(/CCP/.test(t[0].text) && /Tây Hòa/.test(t[0].text) && !/CN01/.test(t[0].text), 'tin hiện TÊN chi nhánh: ' + t[0].text);
  bang(m.tin(7002).length, 0, 'người khác không nhận');
  // ảnh: link ký
  const c = await m.goi('qc_chi_tiet', { id }, m.tk.truongqc);
  const anh = c.minhChung.find(x => x.loai === 'anh'); dung(anh && /\/qc-file\//.test(anh.url), 'có link ký');
  const ok = await get(m, anh.url); bang(ok.status, 200); bang(ok.headers.get('content-type'), 'image/png');
  bang((await get(m, anh.url.slice(0, -3) + 'aaa')).status, 403, 'chữ ký sai');
  bang((await get(m, anh.url.replace(/\/qc-file\/.*/, '/qc-file/abc.def'))).status, 403);
  bang((await m.goi('qc_loi_luu', { id, loiId: l.loiId, danhMuc: 'QC-02', mucDo: 'TC', moTa: 'đổi' }, m.tk.qc1)).error, 'DA_GUI_KHONG_SUA', 'khóa sau khi gửi');
  bang((await m.goi('qc_huy', { id }, m.tk.qc1)).error, 'DA_GUI_KHONG_SUA');
  bang(c.ticket.coCcp, true);
});

kb('QC · xoá nháp: xoá cả lỗi, minh chứng, ảnh trong R2; người khác không xoá được', async () => {
  const m = await qcChuanBi(); await m.nap();
  const { id } = await m.goi('qc_tao', { chiNhanhId: 'CN01', hinhThuc: 'ch', nguoiDiKem: 'A' }, m.tk.qc1);
  const l = await m.goi('qc_loi_luu', { id, danhMuc: 'QC-03', mucDo: 'TC', moTa: 'Bàn bẩn' }, m.tk.qc1);
  await m.goi('qc_mc_them', { id, loiId: l.loiId, loai: 'anh', dataUrl: PNG }, m.tk.qc1);
  bang((await m.goi('qc_huy', { id }, m.tk.truongqc)).error, 'FORBIDDEN', 'trưởng QC xem được nhưng không xoá nháp của người khác');
  dung((await m.goi('qc_huy', { id }, m.tk.qc1)).ok, 'xoá');
  bang(m.sql('SELECT COUNT(*) n FROM qc_ticket')[0].n, 0); bang(m.sql('SELECT COUNT(*) n FROM qc_mc')[0].n, 0); bang(m.sql('SELECT COUNT(*) n FROM qc_loi')[0].n, 0);
  bang((await m.goi('qc_chi_tiet', { id }, m.tk.qc1)).error, 'KHONG_TIM_THAY');
});
