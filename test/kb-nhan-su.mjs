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
  bang(a, 'NS0001');
  bang((await m.goi('ns_nv_luu', { hoTen: 'Y', username: 'maiph' }, m.tk.admin)).error, 'TAI_KHOAN_DA_GAN');
  const b = await m.nv('Chưa có tài khoản');
  bang(b, 'NS0002');
  const s = await m.goi('ns_nv_luu', { ma: a, hoTen: 'Mai Phương (sửa)', username: 'maiph', maMis: 'NV-MIS-01' }, m.tk.admin);
  dung(s.ok); bang(s.ma, 'NS0001', 'sửa không đổi mã');
  bang(m.sql(`SELECT ma_mis FROM nhan_vien WHERE ma='NS0001'`)[0].ma_mis, 'NV-MIS-01', 'mã MIS lưu dạng chữ');
  // Từ 25/12/2026: quản lý chưa có tài khoản riêng vẫn ghi được; chỉ người TRỰC THAY mới bắt buộc có tài khoản
  dung((await m.giao('CN01', b)).ok, 'giao người chưa có tài khoản');
  bang((await m.goi('ns_vang', { chiNhanhId: 'CN02', tu: ngay(0), den: ngay(1), maNvTruc: b }, m.tk.admin)).error, 'CHUA_CO_TAI_KHOAN');
  dung(m.coCN(await m.quyen('ql01'), 'BAOTRI.XACNHAN', 'CN01'), 'tài khoản chi nhánh vẫn chạy như cũ');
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
  try { m.sql(`INSERT INTO phan_cong_dv (ma_nv, don_vi, vai, tu_luc, tao_luc) VALUES ('${hoa}','CN01','quan_ly',1,1)`); } catch (e) { loi = String(e); }
  dung(/UNIQUE/i.test(loi), 'chỉ mục duy nhất chặn 2 quản lý: ' + loi);
  m.xoaTin();
  const tt = await m.giao('CN01', hoa, true);
  dung(tt.ok, tt.error); bang(tt.thay.ma, mp);
  bang(m.sql(`SELECT COUNT(*) n FROM phan_cong_dv WHERE don_vi='CN01' AND vai='quan_ly' AND ket_thuc_luc IS NULL`)[0].n, 1, 'luôn đúng 1 quản lý');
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
  const id = m.sql(`SELECT id FROM phan_cong_dv WHERE vai='vang'`)[0].id;
  bang((await m.goi('ns_ket_thuc', { id }, m.tk.admin)).error, 'CAN_LY_DO');
  dung((await m.goi('ns_ket_thuc', { id, lyDo: 'Về sớm' }, m.tk.admin)).ok);
  q = await m.quyen('truongvh');
  dung(!m.coCN(q, 'BAOTRI.XACNHAN', 'CN01') && m.coCN(q, 'BAOTRI.XEM', 'CN01') && !q['DANHGIA.XEM_SDT'], 'hết vắng → quản lý vùng chỉ còn xem');
  r = await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(0), den: ngay(1), maNvTruc: hoa }, m.tk.admin);
  dung(r.ok, r.error); bang(r.vai, 'truc_thay');
  q = await m.quyen('hoavt');
  dung(m.coCN(q, 'BAOTRI.XACNHAN', 'CN01') && !q['DATPHONG.DUYET'] && !q['DANHGIA.XEM_SDT'] && !Object.keys(q).some(k => k.startsWith('THANHTOAN.')), 'trực thay chỉ có quyền sự cố');
  // Hết hạn → tự mất quyền (không cần ai thu)
  m.sql(`UPDATE phan_cong_dv SET den_luc=? WHERE id=?`, Date.now() - 1000, r.id);
  dung(!m.coCN(await m.quyen('hoavt'), 'BAOTRI.XEM', 'CN01'), 'hết hạn tự thu');
  // Chi nhánh đã có phân công rồi kết thúc quản lý → trống → trưởng VH lo
  const qlId = m.sql(`SELECT id FROM phan_cong_dv WHERE vai='quan_ly' AND don_vi='CN01' AND ket_thuc_luc IS NULL`)[0].id;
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
  bang(m.sql(`SELECT COUNT(*) n FROM phan_cong_dv WHERE ma_nv=? AND ket_thuc_luc IS NULL`, mp)[0].n, 0);
  bang((await m.goi('ns_tong_quan', {}, m.tk.admin)).vung[0].truongVH, '', 'bỏ quản lý vùng');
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

kb('Nhân sự · phó quản lý: có quyền sự cố lâu dài, nhận tin, lo thay khi quản lý vắng; giao có ngày lùi, không chồng ngày người cũ; thôi phó mất quyền', async () => {
  const m = await nsChuanBi();
  const mp = await m.nv('Mai Phương', 'maiph'), hoa = await m.nv('Hoà', 'hoavt'), vh = await m.nv('Trưởng VH', 'truongvh');
  const g = x => m.goi('ns_giao_ql', { chiNhanhId: 'CN01', ...x }, m.tk.admin);
  bang((await g({ maNv: mp, tu: ngay(2) })).error, 'NGAY_SAU_HOM_NAY');
  dung((await g({ maNv: mp, tu: ngay(-30) })).ok);
  bang(new Date(m.sql(`SELECT tu_luc t FROM phan_cong_dv WHERE don_vi='CN01'`)[0].t + 7 * 3600e3).toISOString().slice(0, 16), ngay(-30) + 'T00:00', 'ngày nhận lùi đúng giờ VN');
  bang((await g({ maNv: hoa, thayThe: true, tu: ngay(-40) })).error, 'NGAY_TRUOC_NGUOI_CU');
  dung((await m.goi('ns_vung_luu', { ten: 'Vùng 1', truongVH: vh, chiNhanh: ['CN01'] }, m.tk.admin)).ok);
  dung((await m.goi('ns_giao_pho', { chiNhanhId: 'CN01', maNv: hoa }, m.tk.admin)).ok);
  bang((await m.goi('ns_giao_pho', { chiNhanhId: 'CN01', maNv: hoa }, m.tk.admin)).error, 'DA_LA_PHO');
  bang((await m.goi('ns_giao_pho', { chiNhanhId: 'CN01', maNv: mp }, m.tk.admin)).error, 'DA_LA_QUAN_LY');
  const q = await m.quyen('hoavt');
  dung(m.coCN(q, 'BAOTRI.XACNHAN', 'CN01') && !q['DATPHONG.DUYET'] && !Object.keys(q).some(k => k.startsWith('THANHTOAN.')), 'phó chỉ có quyền sự cố');
  m.xoaTin(); dung((await m.bao('ql01')).ok);
  bang(m.tin(m.chat.hoavt).length, 1, 'phó nhận tin');
  dung((await m.goi('ns_vang', { chiNhanhId: 'CN01', tu: ngay(0), den: ngay(1) }, m.tk.admin)).ok);
  dung(!m.coCN(await m.quyen('truongvh'), 'BAOTRI.XACNHAN', 'CN01'), 'có phó thì quản lý vùng chưa phải lo');
  const c = (await m.goi('ns_tong_quan', {}, m.tk.admin)).chiNhanh.find(x => x.id === 'CN01');
  dung(!c.canVH && c.pho.length === 1 && c.trangThai === 'vang_co_truc');
  dung((await m.goi('ns_ket_thuc', { id: c.pho[0].id, lyDo: 'Đổi việc' }, m.tk.admin)).ok);
  dung(!m.coCN(await m.quyen('hoavt'), 'BAOTRI.XEM', 'CN01'), 'thôi phó mất quyền');
  dung(m.coCN(await m.quyen('truongvh'), 'BAOTRI.XACNHAN', 'CN01'), 'hết phó → quản lý vùng lo');
});

kb('Nhân sự · vùng giữ lịch sử khi chuyển chi nhánh / đổi quản lý vùng; quản lý vùng có tài khoản xem được cả vùng, không thấy SĐT khách', async () => {
  const m = await nsChuanBi();
  const a = await m.nv('A', 'truongvh'), b = await m.nv('B', 'hoavt');
  const luu = x => m.goi('ns_don_vi_luu', { loai: 'vung', ...x }, m.tk.admin);
  dung((await luu({ ten: 'Vùng 1', truong: a, chiNhanh: ['CN01', 'CN02'] })).ok);
  let q = await m.quyen('truongvh');
  dung(['BAOTRI.XEM', 'DANHGIA.XEM', 'MARKETING.BAOCAO'].every(k => m.coCN(q, k, 'CN01') && m.coCN(q, k, 'CN02')) && !q['DANHGIA.XEM_SDT'] && !q['BAOTRI.XACNHAN'], 'bộ quyền xem của quản lý vùng');
  bang((await luu({ ten: 'Vùng 2', truong: b, chiNhanh: ['CN02'] })).ma, 'VUNG02');
  bang(m.sql(`SELECT COUNT(*) n FROM don_vi_chi_nhanh WHERE chi_nhanh_id='CN02'`)[0].n, 2, 'giữ dòng cũ');
  bang(m.sql(`SELECT COUNT(*) n FROM don_vi_chi_nhanh WHERE chi_nhanh_id='CN02' AND ket_thuc_luc IS NULL`)[0].n, 1);
  dung(!m.coCN(await m.quyen('truongvh'), 'BAOTRI.XEM', 'CN02') && m.coCN(await m.quyen('hoavt'), 'BAOTRI.XEM', 'CN02'), 'quyền đi theo vùng');
  const truoc = m.sql(`SELECT COUNT(*) n FROM don_vi_chi_nhanh`)[0].n;
  dung((await luu({ ma: 'VUNG01', ten: 'Vùng 1', truong: b, chiNhanh: ['CN01'] })).ok, 'một người giữ được 2 vùng');
  bang(m.sql(`SELECT COUNT(*) n FROM don_vi_chi_nhanh`)[0].n, truoc, 'không đổi chi nhánh thì không sinh dòng mới');
  dung((await m.goi('ns_don_vi_luu', { loai: 'phong_ban', ten: 'Kế toán', truong: a, thanhVien: [b] }, m.tk.admin)).ok);
  const tq = await m.goi('ns_tong_quan', {}, m.tk.admin);
  bang(tq.phongBan.find(p => p.ten === 'Kế toán').thanhVien.length, 1);
  bang((await m.goi('ns_don_vi_luu', { ten: 'X' }, m.tk.maiph)).error, 'FORBIDDEN');
});

/* Danh sách GIẢ, cùng dạng file BMB gửi. */
const F = (cn, ten, bp, cv, ql, them) => ({ cn, ten, bp, cv, ql, ...them });
const FILE_NS = () => [
  F('Văn phòng', 'Sếp Tổng', 'BOD', 'Tổng Giám Đốc', ''),
  F('Văn phòng', 'Vùng Một', 'Vận Hành', 'Quản Lý Vùng', 'Sếp Tổng'),
  F('Văn phòng', 'Trưởng Kế', 'Kế toán', 'Kế Toán Trưởng', 'Sếp Tổng'),
  F('Văn phòng', 'Nhân Kế', 'Kế toán', 'Kế Toán Kho', 'Trưởng Kế'),
  F('Boom Music Box - Tây Hòa', 'Mai Phương', 'Cửa hàng', 'Quản Lý Cửa Hàng', 'Vùng Một'),
  F('Boom Music Box - Đường Lạ', 'Cũ Trắng', 'Cửa hàng', 'Quản Lý Cửa Hàng', 'Vùng Một'),
  F('Boom Music Box - Đường Lạ', 'Mới Nâu', 'Cửa hàng', 'Quản Lý Cửa Hàng', 'Vùng Một', { mau: true })
];
kb('Nhân sự · nhập Excel: xem trước không ghi gì; chỗ chưa rõ phải chọn; lưu tạo người, phòng ban, vùng, quản lý; nhập lại lần 2 không đổi gì; người mới thay người cũ có lịch sử; vắng trong file chỉ báo', async () => {
  const m = await nsChuanBi();
  m.sql(`UPDATE tai_khoan SET ho_ten='Mai Phương (CN Tây Hòa)' WHERE username='maiph'`);
  const nhap = (x, u = 'admin') => m.goi('ns_nhap', x, m.tk[u]);
  bang((await nhap({ rows: FILE_NS() }, 'maiph')).error, 'FORBIDDEN');
  bang((await nhap({ rows: [] })).error, 'FILE_TRONG');
  let k = await nhap({ rows: FILE_NS() });
  dung(k.ok, k.error);
  bang(k.conThieu, 1, 'phải chọn chi nhánh lạ'); bang(k.canChon[0].loai, 'cn');
  bang(m.sql('SELECT COUNT(*) n FROM nhan_vien')[0].n + m.sql('SELECT COUNT(*) n FROM phan_cong_dv')[0].n, 0, 'xem trước không ghi');
  bang((await nhap({ rows: FILE_NS(), luu: true, vanTay: k.vanTay })).error, 'CAN_CHON');
  const cn = { [k.canChon[0].khoa]: 'CN02' };
  k = await nhap({ rows: FILE_NS(), chon: { cn } });
  const v = k.canChon.filter(c => c.loai === 'vai');
  bang(v.map(c => c.goiY).join(), 'bo,quan_ly', 'gợi ý theo màu'); bang(k.conThieu, 2);
  bang((await nhap({ rows: FILE_NS(), chon: { cn, vai: { [v[0].khoa]: 'quan_ly', [v[1].khoa]: 'quan_ly' } } })).error, 'HAI_QUAN_LY');
  const chon = { cn, vai: { [v[0].khoa]: 'bo', [v[1].khoa]: 'quan_ly' } };
  k = await nhap({ rows: FILE_NS(), chon });
  bang(k.conThieu, 0); bang(k.nhanVienMoi.length, 6, 'người bàn giao không tạo hồ sơ');
  bang(k.khopQuanLy.khop + '/' + k.khopQuanLy.tong, '7/7', JSON.stringify(k.khopQuanLy.lech));
  bang((await nhap({ rows: FILE_NS(), chon, luu: true, vanTay: 'sai' })).error, 'DA_DOI');
  m.xoaTin();
  const l = await nhap({ rows: FILE_NS(), chon, luu: true, vanTay: k.vanTay });
  dung(l.ok && l.daLuu, l.error);
  bang(m.tin(m.chat.maiph).length, 0, 'nhập hàng loạt không nhắn Telegram từng người');
  let tq = await m.goi('ns_tong_quan', {}, m.tk.admin);
  const ng = t => tq.nhanVien.find(n => n.hoTen === t);
  bang(ng('Mai Phương').username, 'maiph', 'tự gắn tài khoản trùng tên');
  bang(tq.chiNhanh.map(c => c.quanLy.hoTen).join(), 'Mai Phương,Mới Nâu');
  bang(tq.vung.length + ':' + tq.vung[0].truongVHTen + ':' + tq.vung[0].chiNhanh.length, '1:Vùng Một:2');
  bang(ng('Nhân Kế').baoCaoCho.join(), 'Trưởng Kế'); bang(ng('Trưởng Kế').baoCaoCho.join(), 'Sếp Tổng');
  bang(ng('Mai Phương').baoCaoCho.join(), 'Vùng Một'); bang(ng('Vùng Một').baoCaoCho.join(), 'Sếp Tổng'); bang(ng('Sếp Tổng').baoCaoCho.length, 0);
  // Lần 2: nhớ tên chi nhánh, không còn gì để làm (người bàn giao vẫn phải chọn vì không có cột Vai)
  k = await nhap({ rows: FILE_NS(), chon: { vai: chon.vai } });
  dung(k.ok && !k.coViec && !k.conThieu, 'lần 2 không đổi gì: ' + JSON.stringify(k).slice(0, 400));
  // Tháng sau: đổi quản lý Tây Hòa, đổi quản lý vùng, thêm phó bằng cột Vai; Mai Phương không còn trong file
  const T2 = [...FILE_NS().slice(0, 4), F('Văn phòng', 'Vùng Hai', 'Vận Hành', 'Quản Lý Vùng', 'Sếp Tổng'),
    F('Boom Music Box - Tây Hòa', 'Người Thay', 'Cửa hàng', 'Quản Lý Cửa Hàng', 'Vùng Hai', { vai: 'Quản lý' }), F('Boom Music Box - Tây Hòa', 'Cũ Trắng', 'Cửa hàng', 'Phó', 'Vùng Hai', { vai: 'Phó quản lý' }),
    F('Boom Music Box - Đường Lạ', 'Mới Nâu', 'Cửa hàng', 'Quản Lý Cửa Hàng', 'Vùng Hai')];
  k = await nhap({ rows: T2 });
  dung(k.ok && !k.conThieu, k.error); bang(k.vangMat.map(x => x.ten).join(), 'Mai Phương');
  bang(k.vung.length + ':' + k.vung[0].ma + ':' + k.vung[0].moi, '1:VUNG01:false', 'đổi quản lý vùng, giữ mã vùng');
  dung((await nhap({ rows: T2, luu: true, vanTay: k.vanTay })).daLuu);
  tq = await m.goi('ns_tong_quan', {}, m.tk.admin);
  const th = tq.chiNhanh.find(c => c.id === 'CN01');
  bang(th.quanLy.hoTen + '|' + th.pho.map(p => p.hoTen), 'Người Thay|Cũ Trắng'); bang(tq.vung[0].truongVHTen, 'Vùng Hai');
  dung(ng('Mai Phương').dangLam && m.sql(`SELECT hoat_dong h FROM tai_khoan WHERE username='maiph'`)[0].h === 1, 'không tự cho nghỉ, không khoá tài khoản');
  dung((await m.goi('ns_lich_su', { chiNhanhId: 'CN01' }, m.tk.admin)).data.some(x => x.hoTen === 'Mai Phương' && x.ketThucLuc), 'lịch sử giữ người cũ');
});

kb('Nhân sự · nhập Excel có cột Tài khoản: gắn tài khoản tên chung đúng người; tài khoản chi nhánh / đã gắn người khác chỉ cảnh báo', async () => {
  const m = await nsChuanBi();
  const rows = [F('Văn phòng', 'Kỹ Một', 'QA/QC', 'Nhân viên bảo trì', '', { tk: 'KT1' }), F('Văn phòng', 'Kỹ Hai', 'QA/QC', 'Nhân viên bảo trì', '', { tk: 'kt1' }), F('Văn phòng', 'Kỹ Ba', 'QA/QC', 'Nhân viên bảo trì', '', { tk: 'ql01' })];
  const k = await m.goi('ns_nhap', { rows }, m.tk.admin);
  dung(k.ok, k.error);
  bang(k.nhanVienMoi.map(n => n.username).join('|'), 'kt1||');
  bang(k.canhBao.filter(t => /không gắn được tài khoản/.test(t)).length, 2);
});

kb('Chi nhánh mô hình Sleepbox: có trong app quản lý (nhân sự, sự cố) nhưng không ra trang chủ, không đặt phòng được, không vào mã đánh giá chung', async () => {
  const m = await nsChuanBi();
  const khach = async () => (await m.worker.fetch(new Request('https://x.test/?action=branches'), m.env, { waitUntil() {} })).text();
  bang((await m.goi('chinhanh_luu', { name: 'X', address: 'Y', moHinh: 'la' }, m.tk.admin)).error, 'BAD_MO_HINH');
  const r = await m.goi('chinhanh_luu', { name: 'Ngủ Thử', short: 'Ngủ Thử', address: '1 Đường A', open: '10:00', close: '06:00', moHinh: 'sleepbox' }, m.tk.admin);
  dung(r.ok, r.error);
  const id = m.sql(`SELECT id FROM chi_nhanh WHERE ten='Ngủ Thử'`)[0].id;
  dung(!(await khach()).includes('Ngủ Thử'), 'trang khách không thấy');
  dung((await khach()).includes('Tây Hòa'), 'Music Box vẫn ra trang khách');
  dung((await m.goi('chinhanh_chon', {}, m.tk.admin)).data.some(c => c.id === id && c.moHinh === 'sleepbox'), 'app thấy');
  dung((await m.goi('khoi_dong', {}, m.tk.admin)).branches.some(c => c.id === id));
  dung((await m.goi('ns_tong_quan', {}, m.tk.admin)).chiNhanh.some(c => c.id === id));
  dung((await m.bao('admin', id)).ok, 'vẫn báo sự cố được');
  // Giao diện cũ lưu lại chi nhánh mà không gửi mô hình → không bị đổi về Music Box
  dung((await m.goi('chinhanh_luu', { id, chinhanhDangSuaId: id, name: 'Ngủ Thử', address: '2 Đường A' }, m.tk.admin)).ok);
  bang(m.sql('SELECT mo_hinh h FROM chi_nhanh WHERE id=?', id)[0].h, 'sleepbox');
});
