/* Kịch bản Nhân sự & phân công quản lý chi nhánh (19/12/2026) — nạp từ kich-ban.mjs.
   Phủ: "ngủ" (bảng trống → tài khoản chi nhánh y như cũ), gắn nhân viên ↔ tài khoản (không gắn tài khoản chi nhánh),
   1 chi nhánh 1 quản lý (chặn ở máy chủ + D1), bàn giao thay thế 1 bước, 1 người quản nhiều chi nhánh, trực thay có hạn,
   quản lý vắng không ai trực → trưởng Vận hành → admin, nhân viên nghỉ (khoá tài khoản, báo kế toán trưởng phiếu dở),
   người lập giữ quyền bổ sung phiếu thanh toán của mình sau khi mất quyền, người khác không sửa được. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

const JPG = t => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('jpg-' + t + '-'.repeat(50))]).toString('base64');
const ngay = (cong = 0) => new Date(Date.now() + 7 * 3600e3 + cong * 864e5).toISOString().slice(0, 10);

async function nsChuanBi() {
  const m = await taoMoiTruong();
  const tk = { admin: await m.dangNhap('admin') };
  for (const u of ['ql01', 'ql02', 'kt1']) tk[u] = await m.dangNhap(u);
  let chat = 7000;
  for (const u of ['maiph', 'hoavt', 'truongvh', 'xuandt']) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    tk[u] = await m.dangNhap(u);
    await m.noiTG(u, ++chat);
  }
  await m.noiTG('ql01', 8001); await m.noiTG('ql02', 8002); await m.noiTG('admin', 8000);
  m.tk = tk;
  m.chat = { maiph: 7001, hoavt: 7002, truongvh: 7003, xuandt: 7004, ql01: 8001, ql02: 8002, admin: 8000 };
  m.nv = async (hoTen, username) => { const r = await m.goi('ns_nv_luu', { hoTen, username }, tk.admin); dung(r.ok, 'thêm NV: ' + r.error); return r.ma; };
  m.giao = (cn, maNv, thayThe) => m.goi('ns_giao_ql', { chiNhanhId: cn, maNv, thayThe }, tk.admin);
  m.quyen = async u => (await m.goi('quyen_cua_toi', {}, tk[u])).quyen;
  m.bao = (u, cn, moTa = 'Loa phòng 3 rè') => m.goi('suco_tao', { loaiLoi: 'am_thanh', moTa, phong: 'P3', ...(cn ? { chinhanhId: cn } : {}) }, tk[u]);
  m.coCN = (q, ten, cn) => !!q[ten] && (q[ten].tatCa || q[ten].chiNhanh.some(c => c.id === cn));
  return m;
}

kb('Nhân sự · "ngủ": chưa có nhân viên/phân công thì tài khoản chi nhánh báo sự cố, nhận tin, xác nhận như cũ; chỉ admin mở được màn', async () => {
  const m = await nsChuanBi();
  const q = await m.quyen('ql01');
  bang(Object.keys(q).sort().join(','), 'BAOTRI.BAO,BAOTRI.XACNHAN,BAOTRI.XEM,DANHGIA.QR_XEM,DANHGIA.XEM,DANHGIA.XEM_SDT,DANHGIA.XUAT,DANHGIA.XULY,DATPHONG.DUYET,DATPHONG.XEM,MARKETING.BAOCAO', 'quyền tài khoản chi nhánh không đổi');
  m.xoaTin();
  const t = await m.bao('ql02');
  dung(t.ok, t.error);
  dung(m.tin(8001).length === 0 && m.tin(8000).length === 1, 'tin sự cố CN02 không tới ql01, admin nhận đúng 1 bản');
  bang((await m.goi('ns_tong_quan', {}, m.tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('ns_tong_quan', {}, m.tk.maiph)).error, 'FORBIDDEN');
  const tq = await m.goi('ns_tong_quan', {}, m.tk.admin);
  dung(tq.ok, tq.error);
  dung(tq.chiNhanh.every(c => c.trangThai === 'tk_chi_nhanh' && !c.canVH), 'mọi chi nhánh đang dùng tài khoản chi nhánh');
  dung(tq.chiNhanh.find(c => c.id === 'CN01').taiKhoanChiNhanh.some(t => t.username === 'ql01'));
});

kb('Nhân sự · gắn tài khoản: không gắn tài khoản chi nhánh/admin, 1 tài khoản 1 nhân viên, mã NV tự cấp không đổi', async () => {
  const m = await nsChuanBi();
  bang((await m.goi('ns_nv_luu', { hoTen: 'X', username: 'ql01' }, m.tk.admin)).error, 'TAI_KHOAN_CHI_NHANH');
  bang((await m.goi('ns_nv_luu', { hoTen: 'X', username: 'admin' }, m.tk.admin)).error, 'TAI_KHOAN_CHI_NHANH');
  bang((await m.goi('ns_nv_luu', { hoTen: 'X', username: 'khongco' }, m.tk.admin)).error, 'KHONG_CO_TAI_KHOAN');
  const a = await m.nv('Mai Phương', 'maiph');
  bang(a, 'NV0001');
  bang((await m.goi('ns_nv_luu', { hoTen: 'Y', username: 'maiph' }, m.tk.admin)).error, 'TAI_KHOAN_DA_GAN');
  const b = await m.nv('Chưa có tài khoản');
  bang(b, 'NV0002');
  const s = await m.goi('ns_nv_luu', { ma: a, hoTen: 'Mai Phương (sửa)', username: 'maiph', maMis: 'NV-MIS-01' }, m.tk.admin);
  dung(s.ok); bang(s.ma, 'NV0001', 'sửa không đổi mã');
  bang(m.sql(`SELECT ma_mis FROM nhan_vien WHERE ma='NV0001'`)[0].ma_mis, 'NV-MIS-01', 'mã MIS lưu dạng chữ');
  bang((await m.giao('CN01', b)).error, 'CHUA_CO_TAI_KHOAN');
  dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='NHANSU'`)[0].n >= 3, 'có nhật ký');
});

kb('Nhân sự · 1 chi nhánh 1 quản lý: giao lần 2 bị chặn kèm tên, thay thế 1 bước; 1 người quản 2 chi nhánh, báo đúng chi nhánh chọn', async () => {
  const m = await nsChuanBi();
  const mp = await m.nv('Mai Phương', 'maiph'), hoa = await m.nv('Hoà', 'hoavt');
  dung((await m.giao('CN01', mp)).ok);
  dung((await m.giao('CN02', mp)).ok, 'một người quản nhiều chi nhánh');
  let q = await m.quyen('maiph');
  dung(m.coCN(q, 'BAOTRI.BAO', 'CN01') && m.coCN(q, 'BAOTRI.BAO', 'CN02') && m.coCN(q, 'DATPHONG.DUYET', 'CN02'), 'có bộ quyền quản lý cả 2 chi nhánh');
  dung(!Object.keys(q).some(k => k.startsWith('THANHTOAN.')), 'phân công không tự cấp quyền Thanh toán');
  bang((await m.bao('maiph')).error, 'BAD_BRANCH', '2 chi nhánh thì phải chọn');
  const t = await m.bao('maiph', 'CN02');
  dung(t.ok, t.error);
  bang(m.sql('SELECT chi_nhanh_id c FROM su_co WHERE ma_su_co=?', t.maSuCo)[0].c, 'CN02');
  // Sự cố CN01 do tài khoản chi nhánh báo → quản lý theo người nhận tin
  m.xoaTin();
  dung((await m.bao('ql01', null, 'Mất điện phòng 2')).ok);
  bang(m.tin(m.chat.maiph).length, 1, 'quản lý theo người nhận tin sự cố');
  // Giao CN01 cho Hoà khi Mai Phương đang quản
  const r = await m.giao('CN01', hoa);
  bang(r.error, 'DA_CO_QUAN_LY'); bang(r.quanLy.ma, mp);
  bang((await m.giao('CN01', mp)).error, 'DA_LA_QUAN_LY');
  // D1 cũng chặn: chèn tay quản lý thứ 2 phải lỗi
  let loi = '';
  try { m.sql(`INSERT INTO phan_cong (ma_nv, chi_nhanh_id, vai, tu_luc, tao_luc) VALUES ('${hoa}','CN01','quan_ly',1,1)`); } catch (e) { loi = String(e); }
  dung(/UNIQUE/i.test(loi), 'chỉ mục duy nhất chặn 2 quản lý: ' + loi);
  m.xoaTin();
  const tt = await m.giao('CN01', hoa, true);
  dung(tt.ok, tt.error); bang(tt.thay.ma, mp);
  bang(m.sql(`SELECT COUNT(*) n FROM phan_cong WHERE chi_nhanh_id='CN01' AND vai='quan_ly' AND ket_thuc_luc IS NULL`)[0].n, 1, 'luôn đúng 1 quản lý');
  dung(m.tin(m.chat.hoavt).length === 1 && m.tin(m.chat.maiph).length === 1, 'báo người mới + người cũ');
  q = await m.quyen('maiph');
  dung(!m.coCN(q, 'BAOTRI.BAO', 'CN01') && m.coCN(q, 'BAOTRI.BAO', 'CN02'), 'người cũ mất CN01, giữ CN02');
  bang((await m.bao('maiph', 'CN01', 'abc')).error, 'FORBIDDEN');
  dung(m.coCN(await m.quyen('hoavt'), 'BAOTRI.XACNHAN', 'CN01'));
  // Tài khoản chi nhánh vẫn nguyên
  dung(m.coCN(await m.quyen('ql01'), 'BAOTRI.BAO', 'CN01'), 'tài khoản chi nhánh không bị đụng');
  const ls = await m.goi('ns_lich_su', { chiNhanhId: 'CN01' }, m.tk.admin);
  bang(ls.data.length, 2); dung(ls.data.some(x => x.maNv === mp && x.ketThucLuc && /Bàn giao/.test(x.lyDoKetThuc)), 'lịch sử giữ phân công cũ');
});

kb('Nhân sự · không tự giao cho mình; phạm vi CN chỉ giao trong chi nhánh của mình; người được cấp không sửa nhân viên/vùng', async () => {
  const m = await nsChuanBi();
  const xuan = await m.nv('Xuân', 'xuandt'), mp = await m.nv('Mai Phương', 'maiph');
  dung((await m.goi('quyen_cap', { taikhoan: 'xuandt', quyen: 'NHANSU.PHANCONG', phamVi: 'CN01' }, m.tk.admin)).ok);
  bang((await m.goi('ns_giao_ql', { chiNhanhId: 'CN01', maNv: xuan }, m.tk.xuandt)).error, 'KHONG_TU_GIAO');
  bang((await m.goi('ns_giao_ql', { chiNhanhId: 'CN02', maNv: mp }, m.tk.xuandt)).error, 'FORBIDDEN');
  dung((await m.goi('ns_giao_ql', { chiNhanhId: 'CN01', maNv: mp }, m.tk.xuandt)).ok);
  bang((await m.goi('ns_nv_luu', { hoTen: 'Z' }, m.tk.xuandt)).error, 'FORBIDDEN');
  bang((await m.goi('ns_vung_luu', { ten: 'Z' }, m.tk.xuandt)).error, 'FORBIDDEN');
  const tq = await m.goi('ns_tong_quan', {}, m.tk.xuandt);
  dung(tq.ok && tq.chiNhanh.length === 1 && tq.chiNhanh[0].id === 'CN01', 'chỉ thấy chi nhánh trong phạm vi');
});

kb('Nhân sự · quản lý vắng: có người trực thay (có hạn, không Thanh toán/đặt phòng) hoặc không ai trực → trưởng Vận hành; chưa có vùng → admin', async () => {
  const m = await nsChuanBi();
  const mp = await m.nv('Mai Phương', 'maiph'), hoa = await m.nv('Hoà', 'hoavt'), vh = await m.nv('Trưởng VH', 'truongvh');
  dung((await m.giao('CN01', mp)).ok);
  // Vắng không ai trực, chưa có vùng → admin nhận tin thay (chỉ 1 bản cho sự cố mới)
  let r = await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(0), den: ngay(2), lyDo: 'Nghỉ phép' }, m.tk.admin);
  dung(r.ok, r.error); bang(r.vai, 'vang');
  m.xoaTin();
  const t1 = await m.bao('ql01', null, 'Ổ cắm P1 hỏng');
  dung(t1.ok);
  bang(m.tin(8000).length, 1, 'admin chỉ 1 bản cho sự cố mới');
  dung((await m.goi('suco_tiepnhan', { maSuCo: t1.maSuCo, mucDo: 3 }, m.tk.admin)).ok);
  m.xoaTin();
  dung((await m.goi('suco_dieuphoi', { maSuCo: t1.maSuCo, kyThuat: 'kt1' }, m.tk.admin)).ok);
  dung(m.tin(8000).some(x => /không có quản lý/.test(x.text)), 'chưa có vùng → admin nhận tin thay quản lý');
  dung(m.tin(m.chat.maiph).length === 1, 'quản lý đang vắng vẫn nhận tin của mình');
  // Có vùng + trưởng VH → trưởng VH lo
  r = await m.goi('ns_vung_luu', { ten: 'Vùng 1', truongVH: vh, chiNhanh: ['CN01'] }, m.tk.admin);
  dung(r.ok, r.error); bang(r.ma, 'VUNG01');
  let q = await m.quyen('truongvh');
  dung(m.coCN(q, 'BAOTRI.XACNHAN', 'CN01') && !q['DATPHONG.DUYET'], 'trưởng VH nhận xem/báo/xác nhận, không đặt phòng');
  m.xoaTin();
  dung((await m.bao('ql01', null, 'Vòi nước P4 rò')).ok);
  bang(m.tin(m.chat.truongvh).length, 1, 'trưởng VH nhận tin sự cố của chi nhánh đang vắng quản lý');
  bang(m.tin(8000).length, 1, 'admin chỉ còn bản thường lệ, không nhận thay');
  m.xoaTin();
  dung((await m.goi('suco_tiepnhan', { maSuCo: m.sql(`SELECT ma_su_co m FROM su_co WHERE mo_ta='Vòi nước P4 rò'`)[0].m, mucDo: 3 }, m.tk.admin)).ok);
  dung(m.tin(m.chat.truongvh).length === 1 && !m.tin(8000).some(x => /không có quản lý/.test(x.text)), 'tiếp nhận: trưởng VH nhận, admin không nhận thay');
  // Trùng lịch, quá dài
  bang((await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(1), den: ngay(3), maNvTruc: hoa }, m.tk.admin)).error, 'TRUNG_LICH');
  bang((await m.goi('ns_vang', { chiNhanhId: 'CN02', tu: ngay(0), den: ngay(40), maNvTruc: hoa }, m.tk.admin)).error, 'QUA_DAI');
  bang((await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(5), den: ngay(6), maNvTruc: mp }, m.tk.admin)).error, 'LA_QUAN_LY');
  // Kết thúc vắng, đặt trực thay → trưởng VH thôi, người trực nhận
  const id = m.sql(`SELECT id FROM phan_cong WHERE vai='vang'`)[0].id;
  bang((await m.goi('ns_ket_thuc', { id }, m.tk.admin)).error, 'CAN_LY_DO');
  dung((await m.goi('ns_ket_thuc', { id, lyDo: 'Về sớm' }, m.tk.admin)).ok);
  dung(!m.coCN(await m.quyen('truongvh'), 'BAOTRI.XEM', 'CN01'), 'hết vắng → trưởng VH mất quyền ngay');
  r = await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(0), den: ngay(1), maNvTruc: hoa }, m.tk.admin);
  dung(r.ok, r.error); bang(r.vai, 'truc_thay');
  q = await m.quyen('hoavt');
  dung(m.coCN(q, 'BAOTRI.XACNHAN', 'CN01') && !q['DATPHONG.DUYET'] && !q['DANHGIA.XEM_SDT'] && !Object.keys(q).some(k => k.startsWith('THANHTOAN.')), 'trực thay chỉ có quyền sự cố');
  // Hết hạn → tự mất quyền (không cần ai thu)
  m.sql(`UPDATE phan_cong SET den_luc=? WHERE id=?`, Date.now() - 1000, r.id);
  dung(!m.coCN(await m.quyen('hoavt'), 'BAOTRI.XEM', 'CN01'), 'hết hạn tự thu');
  // Chi nhánh đã có phân công rồi kết thúc quản lý → trống → trưởng VH lo
  const qlId = m.sql(`SELECT id FROM phan_cong WHERE vai='quan_ly' AND ket_thuc_luc IS NULL`)[0].id;
  dung((await m.goi('ns_ket_thuc', { id: qlId, lyDo: 'Chuyển công tác' }, m.tk.admin)).ok);
  const tq = await m.goi('ns_tong_quan', {}, m.tk.admin);
  const c1 = tq.chiNhanh.find(c => c.id === 'CN01');
  bang(c1.trangThai, 'trong'); dung(c1.canVH && c1.nguoiLo === 'truong_vh');
  dung(m.coCN(await m.quyen('truongvh'), 'BAOTRI.XACNHAN', 'CN01'));
  bang((await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(0), den: ngay(1) }, m.tk.admin)).error, 'CHUA_CO_QUAN_LY');
});

kb('Nhân sự · nghỉ việc: kết thúc phân công, bỏ trưởng vùng, khoá đăng nhập (giữ lịch sử), báo kế toán trưởng phiếu thanh toán dở', async () => {
  const m = await nsChuanBi();
  const mp = await m.nv('Mai Phương', 'maiph');
  await m.nv('Xuân', 'xuandt');
  dung((await m.giao('CN01', mp)).ok);
  dung((await m.goi('ns_vung_luu', { ten: 'Vùng A', truongVH: mp, chiNhanh: ['CN02'] }, m.tk.admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'maiph', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, m.tk.admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'xuandt', quyen: 'THANHTOAN.PHAN_QUYEN', phamVi: 'TATCA' }, m.tk.admin)).ok);
  const tp = await m.goi('tt_tao', { loai: 'hoan_tien', boPhan: 'van_hanh', chiNhanhId: 'CN01' }, m.tk.maiph);
  dung(tp.ok, tp.error);
  bang((await m.goi('ns_nv_nghi', { ma: mp }, m.tk.admin)).error, 'CAN_LY_DO');
  m.xoaTin();
  const r = await m.goi('ns_nv_nghi', { ma: mp, lyDo: 'Thôi việc' }, m.tk.admin);
  dung(r.ok, r.error); dung(r.khoaTaiKhoan); bang(r.phieuDo.length, 1);
  bang(m.sql(`SELECT COUNT(*) n FROM phan_cong WHERE ma_nv=? AND ket_thuc_luc IS NULL`, mp)[0].n, 0);
  bang(m.sql(`SELECT truong_vh t FROM vung WHERE ma='VUNG01'`)[0].t, '');
  bang(m.sql(`SELECT hoat_dong h FROM tai_khoan WHERE username='maiph'`)[0].h, 0, 'khoá, không xoá');
  bang((await m.goi('quyen_cua_toi', {}, m.tk.maiph)).error, 'BAD_TOKEN', 'phiên cũ bị đá');
  dung(m.tin(m.chat.xuandt).some(x => x.text.includes(tp.ma)), 'kế toán trưởng được báo mã phiếu dở');
  bang((await m.goi('ns_nv_nghi', { ma: mp, lyDo: 'x' }, m.tk.admin)).error, 'DA_NGHI');
  bang((await m.giao('CN01', mp)).error, 'DA_NGHI');
});

kb('Nhân sự · Thanh toán: người lập mất hết quyền vẫn xem + bổ sung phiếu dở của mình; quản lý mới không sửa được (số tài khoản)', async () => {
  const m = await nsChuanBi();
  for (const [u, q, pv] of [['maiph', 'THANHTOAN.TAO', 'CN01'], ['hoavt', 'THANHTOAN.TAO', 'CN01'], ['xuandt', 'THANHTOAN.DUYET', 'TATCA']])
    dung((await m.goi('quyen_cap', { taikhoan: u, quyen: q, phamVi: pv }, m.tk.admin)).ok);
  const t = await m.goi('tt_tao', { loai: 'hoan_tien', boPhan: 'van_hanh', chiNhanhId: 'CN01' }, m.tk.maiph);
  dung(t.ok, t.error);
  const s = await m.goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', boPhan: 'van_hanh', noiDung: 'Hoàn tiền mua đèn', nhanTen: 'MAI PHUONG', nhanNganHang: 'ACB', nhanStk: '00012345678',
    dong: [{ noiDung: 'Công sửa đèn', luong: 'dichvu', soTien: 300000, loaiChungTu: 'bien_nhan_tay' }] }, m.tk.maiph);
  dung(s.ok, s.error);
  // Thu hết quyền Thanh toán của người lập (chuyển chi nhánh / đổi việc)
  const id = m.sql(`SELECT id FROM quyen_cap WHERE username='maiph' AND quyen='THANHTOAN.TAO'`)[0].id;
  dung((await m.goi('quyen_thu', { id }, m.tk.admin)).ok);
  const q = await m.quyen('maiph');
  dung(q['THANHTOAN.PHIEU_RIENG'] && q['THANHTOAN.PHIEU_RIENG'].chiNhanh.some(c => c.id === 'CN01'), 'tab Thanh toán vẫn hiện nhờ phiếu dở');
  const dm = await m.goi('tt_danhmuc', {}, m.tk.maiph);
  dung(dm.ok && dm.quyen.RIENG && !dm.quyen.TAO, 'vào được danh mục, không có quyền lập mới');
  const ds = await m.goi('tt_list', { loc: 'tat_ca' }, m.tk.maiph);
  dung(ds.ok && ds.data.length === 1 && ds.data[0].ma === t.ma, 'chỉ thấy phiếu của mình');
  bang((await m.goi('tt_tao', { loai: 'hoan_tien', boPhan: 'van_hanh', chiNhanhId: 'CN01' }, m.tk.maiph)).error, 'FORBIDDEN', 'không lập phiếu mới');
  dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'hd.jpg', data: JPG('a') }, m.tk.maiph)).ok, 'tự bổ sung chứng từ');
  dung((await m.goi('tt_gui', { ma: t.ma }, m.tk.maiph)).ok, 'tự gửi phiếu');
  // Người khác (quản lý mới có quyền lập ở CN01) không sửa được số tài khoản
  bang((await m.goi('tt_sua', { ma: t.ma, nhanStk: '99999999', dong: [] }, m.tk.hoavt)).error, 'FORBIDDEN');
  bang(m.sql('SELECT nhan_stk s FROM tt_yeu_cau WHERE ma=?', t.ma)[0].s, '00012345678', 'số tài khoản giữ nguyên');
  // Phiếu xong (huỷ) → hết phiếu dở → mất lối vào
  dung((await m.goi('tt_huy', { ma: t.ma, lyDo: 'thử' }, m.tk.xuandt)).ok);
  bang((await m.goi('tt_list', {}, m.tk.maiph)).error, 'FORBIDDEN', 'hết phiếu dở thì thôi');
});
