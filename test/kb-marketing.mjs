/* Kịch bản module Marketing (23/12/2026) — nạp từ kich-ban.mjs. Chỉ dùng MÃ GIẢ (không dùng mã iPOS thật của BMB).
   Phủ: quyền (không ai có sẵn, trưởng phòng cấp trong phạm vi MARKETING.*, cửa hàng chỉ xem chi nhánh mình), tạo chương trình
   mẫu 9 ô Tết, nhập kho mã (xem trước lỗi, trùng, hết hạn), quay (máy chủ chọn ô, cấp mã có sẵn, không trùng khi quay cùng lúc,
   hết mã → lời chúc, trần chi nhánh/ngày, hết lượt, giờ quay, tạm dừng), không lộ tỉ lệ/kho ra trang khách, hạn dùng theo iPOS,
   đối soát file iPOS, báo cáo/xuất theo phạm vi, hủy mã, banner trang chủ. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

const ngayVN = (cong = 0) => new Date(Date.now() + 7 * 3600e3 + cong * 864e5).toISOString().slice(0, 10);
const gioVN = () => new Date(Date.now() + 7 * 3600e3).getUTCHours();
/** Mã giả dạng giống iPOS (8 ký tự) — KHÔNG phải mã thật. */
const maGia = (tien, n) => Array.from({ length: n }, (_, i) => (tien + String(i).padStart(8, '0')).slice(0, 4) + String(1000 + i).slice(-4));

async function mkChuanBi() {
  const m = await taoMoiTruong();
  const tk = { admin: await m.dangNhap('admin'), ql01: await m.dangNhap('ql01'), ql02: await m.dangNhap('ql02'), kt1: await m.dangNhap('kt1') };
  for (const u of ['mkttp', 'mktnv', 'mktkho', 'vhanh']) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    tk[u] = await m.dangNhap(u);
  }
  // Admin (IT) giao quyền phân quyền Marketing cho trưởng phòng + bộ quyền trưởng phòng
  for (const q of ['MARKETING.PHAN_QUYEN', 'MARKETING.XEM', 'MARKETING.SOAN', 'MARKETING.BAT_TAT', 'MARKETING.BAOCAO', 'MARKETING.XUAT', 'MARKETING.DOISOAT']) {
    const r = await m.goi('quyen_cap', { taikhoan: 'mkttp', quyen: q, phamVi: 'TATCA' }, tk.admin); dung(r.ok, 'admin cấp ' + q + ': ' + r.error);
  }
  m.tk = tk;
  m.cong = async (action, body = {}, ip = '1.2.3.4') => {   // gọi CÔNG KHAI như trang khách (POST)
    const res = await m.worker.fetch(new Request('https://bmb-test.local/', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ action, ...body }) }), m.env, { waitUntil: () => {} });
    return res.json();
  };
  m.get = async qs => (await m.worker.fetch(new Request('https://bmb-test.local/?' + qs), m.env, { waitUntil: () => {} })).json();
  m.ctMau = async (o, them = {}) => {
    const r = await m.goi('mk_ct_luu', { ten: 'Xoay lộc đón Tết 2027', slug: 'xoay-loc-tet-2027', tu: '', den: '', luotSo: 1, luotChuKy: 'ngay', luotIpGio: 1000,
      hanNgay: 7, phamVi: 'TATCA', ...(o ? { o } : {}), ...them }, tk.mktnv);
    dung(r.ok, 'tạo chương trình: ' + r.error); return r.ma;
  };
  m.nhap = async (ct, maO, ds, den = ngayVN(30)) => {
    const rows = ds.map(ma => ({ ma, iposCt: '900001', iposTen: 'VOUCHER TEST', tu: ngayVN(-1), den }));
    const r = await m.goi('mk_kho_nhap', { ct, maO, tenFile: 'test.xlsx', rows, xacNhan: true }, tk.mktkho);
    dung(r.ok, 'nhập kho: ' + r.error); return r;
  };
  m.bat = async ct => { const r = await m.goi('mk_ct_trang_thai', { ma: ct, trangThai: 'dang_chay' }, tk.mkttp); dung(r.ok, 'bật: ' + r.error); };
  m.quay = (thietBi, cn = 'CN01', ip, them = {}) => m.cong('mk_quay', { ct: 'xoay-loc-tet-2027', chiNhanhId: cn, thietBi, ...them }, ip || ('10.0.0.' + thietBi.length));
  // Trưởng phòng giao nhân viên + giữ kho bằng bộ quyền mẫu
  dung((await m.goi('mk_quyen_cap', { taikhoan: 'mktnv', boQuyen: 'nhan_vien' }, tk.mkttp)).ok, 'cấp nhân viên');
  dung((await m.goi('mk_quyen_cap', { taikhoan: 'mktkho', boQuyen: 'giu_kho' }, tk.mkttp)).ok, 'cấp giữ kho');
  return m;
}
/** Bộ ô: O01 lời chúc (tỉ lệ 0), O04 voucher (tỉ lệ 100) → chắc chắn trúng O04 nếu còn mã. */
const O_CHAC = (tran = null) => [
  { maO: 'O01', ten: 'Lộc về may mắn', loai: 'loi_chuc', tyLe: 0 },
  { maO: 'O04', ten: 'Giảm 10K', tenDayDu: 'Giảm 10K', dieuKien: 'Hóa đơn từ 70.000đ', loai: 'voucher', tyLe: 100, tranCnNgay: tran }
];

kb('Marketing · quyền: không vai trò nào có sẵn (cửa hàng chỉ BAOCAO chi nhánh mình); trưởng phòng chỉ cấp được MARKETING.*, không tự cấp', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  const qa = (await m.goi('quyen_cua_toi', {}, tk.admin)).quyen;
  dung(!Object.keys(qa).some(k => k.startsWith('MARKETING.')), 'admin không có sẵn quyền Marketing');
  const q1 = (await m.goi('quyen_cua_toi', {}, tk.ql01)).quyen;
  dung(q1['MARKETING.BAOCAO'] && !q1['MARKETING.BAOCAO'].tatCa && q1['MARKETING.BAOCAO'].chiNhanh.map(c => c.id).join() === 'CN01', 'quản lý CN01 xem báo cáo CN01');
  bang((await m.goi('mk_tong_quan', {}, tk.kt1)).error, 'FORBIDDEN', 'kỹ thuật không vào được Marketing');
  bang((await m.goi('mk_quyen_list', {}, tk.mktnv)).error, 'FORBIDDEN', 'nhân viên không phân quyền');
  bang((await m.goi('mk_quyen_cap', { taikhoan: 'vhanh', quyen: ['THANHTOAN.DUYET', 'MARKETING.PHAN_QUYEN'] }, tk.mkttp)).error, 'QUYEN_KHONG_HOP_LE', 'không cấp quyền ngoài Marketing / PHAN_QUYEN');
  bang((await m.goi('mk_quyen_cap', { taikhoan: 'mkttp', boQuyen: 'giu_kho' }, tk.mkttp)).error, 'KHONG_TU_CAP', 'không tự cấp');
  bang((await m.goi('mk_quyen_cap', { taikhoan: 'ql01', boQuyen: 'van_hanh' }, tk.mkttp)).ok, true, 'cấp được cho quản lý');
  const qv = (await m.goi('quyen_cua_toi', {}, tk.mktnv)).quyen;
  bang(Object.keys(qv).filter(k => k.startsWith('MARKETING.')).sort().join(), 'MARKETING.BAOCAO,MARKETING.SOAN,MARKETING.XEM', 'bộ quyền nhân viên');
  const ds = await m.goi('mk_quyen_list', {}, tk.mkttp);
  const r = ds.data.find(x => x.taiKhoan === 'mktnv' && x.quyen === 'MARKETING.SOAN');
  dung((await m.goi('mk_quyen_thu', { id: r.id }, tk.mkttp)).ok, 'thu quyền');
  bang((await m.goi('mk_ct_luu', { ten: 'Thử', luotSo: 1, luotIpGio: 10, hanNgay: 7 }, tk.mktnv)).error, 'FORBIDDEN', 'thu SOAN có hiệu lực ngay');
  const pq = ds.data.find(x => x.taiKhoan === 'mkttp' && x.quyen === 'MARKETING.PHAN_QUYEN');
  bang((await m.goi('mk_quyen_thu', { id: pq.id }, tk.mkttp)).error, 'KHONG_TIM_THAY', 'không thu được quyền phân quyền');
});

kb('Marketing · chương trình mẫu 9 ô Tết; nhân viên soạn nhưng không bật; trang khách không thấy tỉ lệ hay kho mã', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  const ct = await m.ctMau(null);
  const ctTiet = await m.goi('mk_ct_chi_tiet', { ma: ct }, tk.mktnv);
  bang(ctTiet.o.length, 9, '9 ô mẫu');
  bang(ctTiet.o.filter(o => o.loai === 'loi_chuc').map(o => o.maO).join(), 'O01,O02', 'O01, O02 lời chúc');
  bang((await m.goi('mk_ct_trang_thai', { ma: ct, trangThai: 'dang_chay' }, tk.mktnv)).error, 'FORBIDDEN', 'nhân viên không bật');
  bang((await m.get('action=mk_mo&ct=xoay-loc-tet-2027')).tinhTrang, 'CHUA_MO', 'nháp → chưa mở');
  bang((await m.quay('may-khach-0001')).error, 'CHUA_MO', 'nháp không quay được');
  await m.nhap(ct, 'O04', maGia('AAAA', 3));
  await m.bat(ct);
  const mo = await m.get('action=mk_mo&ct=xoay-loc-tet-2027');
  bang(mo.tinhTrang, '', 'đang chạy'); bang(mo.o.length, 9); bang(mo.chiNhanh.length, 2, 'đủ chi nhánh');
  const s = JSON.stringify(mo);
  dung(!/tyLe|ty_le|tranCn|AAAA/.test(s), 'trang khách không lộ tỉ lệ, trần, mã');
  const mo2 = await m.get('action=mk_mo');
  bang(mo2.ct && mo2.ct.ma, ct, 'không ghi đường dẫn → chương trình đang chạy');
});

kb('Marketing · nhập kho: xem trước báo trùng trong file, ký tự lạ, hết hạn iPOS, đã có trong kho; chỉ người giữ kho nhập', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  const ct = await m.ctMau(null);
  const rows = [{ ma: 'TEST0001', den: ngayVN(10) }, { ma: 'test0001', den: ngayVN(10) }, { ma: 'TE ST', den: ngayVN(10) },
    { ma: 'TEST0002', den: ngayVN(-2) }, { ma: 'TEST0003', den: ngayVN(10) }, { ma: '', den: '' }];
  bang((await m.goi('mk_kho_nhap', { ct, maO: 'O04', rows }, tk.mktnv)).error, 'FORBIDDEN', 'nhân viên không nhập kho');
  bang((await m.goi('mk_kho_nhap', { ct, maO: 'O01', rows }, tk.mktkho)).error, 'O_KHONG_CAN_MA', 'ô lời chúc không nhận mã');
  const xt = await m.goi('mk_kho_nhap', { ct, maO: 'O04', rows }, tk.mktkho);
  dung(xt.ok && xt.xemTruoc, 'xem trước'); bang(xt.xemTruoc.hopLe, 2, '2 mã hợp lệ'); bang(xt.xemTruoc.soLoi, 4, '4 dòng lỗi');
  bang(m.sql('SELECT COUNT(*) n FROM mk_ma')[0].n, 0, 'xem trước không ghi');
  dung((await m.goi('mk_kho_nhap', { ct, maO: 'O04', rows, xacNhan: true, tenFile: 'a.xlsx' }, tk.mktkho)).daNhap === 2, 'nhập 2');
  const lai = await m.goi('mk_kho_nhap', { ct, maO: 'O05', rows: [{ ma: 'TEST0001', den: ngayVN(10) }, { ma: 'TEST0009', den: ngayVN(10) }] }, tk.mktkho);
  bang(lai.xemTruoc.hopLe, 1, 'mã đã có trong kho bị chặn kể cả ô khác');
  dung(lai.xemTruoc.loi.some(l => l.lyDo === 'Đã có trong kho') && !JSON.stringify(lai).includes('TEST0001'), 'báo đã có, mã bị che');
  const ctt = await m.goi('mk_ct_chi_tiet', { ma: ct }, tk.mktnv);
  bang(ctt.o.find(o => o.maO === 'O04').kho.chua_cap, 2, 'đếm chưa cấp');
});

kb('Marketing · quay: máy chủ cấp mã có sẵn, hết mã → lời chúc, hết lượt, xem lại thẻ lộc; hạn = sớm hơn giữa 7 ngày và hạn iPOS', async () => {
  const m = await mkChuanBi();
  const ct = await m.ctMau(O_CHAC());
  await m.nhap(ct, 'O04', ['GIAM0001'], ngayVN(3));   // iPOS hết hạn sau 3 ngày < 7
  await m.nhap(ct, 'O04', ['GIAM0002', 'GIAM0003'], ngayVN(30));
  await m.bat(ct);
  const a = await m.quay('may-khach-A001');
  dung(a.ok && a.the.loai === 'voucher' && /^GIAM000/.test(a.the.ma), 'trúng O04 có mã: ' + JSON.stringify(a));
  bang(a.viTri, 1, 'vị trí ô trên vòng'); bang(a.the.chiNhanh, 'Tây Hòa');
  bang(a.the.ma, 'GIAM0002', 'ưu tiên mã còn hạn iPOS ≥ 7 ngày');
  bang(a.the.hanLuc.slice(0, 10), ngayVN(7), 'hạn dùng 7 ngày');
  bang((await m.quay('may-khach-A001')).error, 'HET_LUOT', 'mỗi máy 1 lượt/ngày');
  const b = await m.quay('may-khach-B002'), c = await m.quay('may-khach-C003');
  bang(b.the.ma, 'GIAM0003');
  bang(c.the.ma, 'GIAM0001', 'mã hạn iPOS ngắn cấp sau cùng');
  bang(c.the.hanLuc.slice(0, 10), ngayVN(3), 'hạn = ngày kết thúc iPOS khi sớm hơn 7 ngày');
  const d = await m.quay('may-khach-D004');
  dung(d.ok && d.the.loai === 'loi_chuc' && !d.the.ma, 'hết mã → lời chúc');
  const xem = await m.cong('mk_cua_toi', { ct: 'xoay-loc-tet-2027', thietBi: 'may-khach-A001' });
  bang(xem.data.length, 1); bang(xem.data[0].ma, 'GIAM0002', 'xem lại thẻ lộc'); bang(xem.conLuot, 0);
  bang(m.sql("SELECT COUNT(*) n FROM mk_ma WHERE trang_thai='da_cap'")[0].n, 3);
});

kb('Marketing · 20 khách quay cùng lúc với 5 mã: đúng 5 mã, không trùng; còn lại nhận lời chúc', async () => {
  const m = await mkChuanBi();
  const ct = await m.ctMau(O_CHAC());
  await m.nhap(ct, 'O04', maGia('KQQQ', 5));
  await m.bat(ct);
  const kq = await Promise.all(Array.from({ length: 20 }, (_, i) => m.quay('may-dong-thoi-' + String(i).padStart(3, '0'), 'CN01', '172.16.0.' + i)));
  dung(kq.every(k => k.ok), 'mọi lượt đều trả kết quả');
  const ma = kq.map(k => k.the.ma).filter(Boolean);
  bang(ma.length, 5, 'cấp đúng 5 mã'); bang(new Set(ma).size, 5, 'không trùng');
  bang(m.sql("SELECT COUNT(*) n FROM mk_ma WHERE trang_thai='chua_cap'")[0].n, 0);
});

kb('Marketing · trần chi nhánh/ngày; đang chạy không đổi tỉ lệ; tạm dừng khẩn; ngoài giờ quay; giới hạn IP; chi nhánh ngoài phạm vi', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  const ct = await m.ctMau(O_CHAC(1), { luotIpGio: 3 });
  await m.nhap(ct, 'O04', maGia('TRAN', 5));
  await m.bat(ct);
  bang((await m.quay('may-tran-0001', 'CN01')).the.loai, 'voucher');
  bang((await m.quay('may-tran-0002', 'CN01')).the.loai, 'loi_chuc', 'CN01 chạm trần 1/ngày → lời chúc');
  bang((await m.quay('may-tran-0003', 'CN02')).the.loai, 'voucher', 'CN02 vẫn còn trần');
  bang((await m.quay('may-tran-0004', 'CN09')).error, 'CHI_NHANH_KHONG_HOP_LE');
  for (const i of [1, 2, 3]) await m.quay('may-ip-000' + i, 'CN02', '9.9.9.9');
  bang((await m.quay('may-ip-0004', 'CN02', '9.9.9.9')).error, 'QUA_NHIEU', 'giới hạn lượt theo IP/giờ');
  const ctTiet = await m.goi('mk_ct_chi_tiet', { ma: ct }, tk.mktnv);
  const o = ctTiet.o.map(x => ({ ...x, tyLe: x.maO === 'O01' ? 5 : x.tyLe }));
  bang((await m.goi('mk_ct_luu', { ...ctTiet.ct, ma: ct, phamVi: 'TATCA', o }, tk.mktnv)).error, 'DANG_CHAY_TAM_DUNG_TRUOC', 'đang chạy không đổi tỉ lệ');
  dung((await m.goi('mk_ct_luu', { ...ctTiet.ct, ma: ct, phamVi: 'TATCA', theLe: 'Thể lệ mới' }, tk.mktnv)).ok, 'đang chạy sửa thể lệ được');
  dung((await m.goi('mk_ct_trang_thai', { ma: ct, trangThai: 'tam_dung', lyDo: 'sự cố' }, tk.mkttp)).ok, 'tạm dừng');
  bang((await m.quay('may-dung-0001', 'CN02')).error, 'TAM_DUNG');
  bang((await m.get('action=mk_mo&ct=xoay-loc-tet-2027')).tinhTrang, 'TAM_DUNG');
  dung((await m.goi('mk_ct_luu', { ...ctTiet.ct, ma: ct, phamVi: 'TATCA', o, gioTu: (gioVN() + 2) % 24, gioDen: (gioVN() + 3) % 24 }, tk.mktnv)).ok, 'tạm dừng thì đổi được');
  await m.bat(ct);
  bang((await m.quay('may-gio-00001', 'CN02')).error, 'NGOAI_GIO', 'ngoài khung giờ quay');
  const ls = await m.goi('mk_lich_su', { ct }, tk.mktnv);
  dung(ls.data.some(x => x.hanhDong === 'TRANG_THAI' && /Tạm dừng/.test(x.noiDung)) && ls.data.some(x => /tỉ lệ 5/.test(x.noiDung)), 'lịch sử ghi tạm dừng + tỉ lệ cũ/mới');
});

kb('Marketing · đối soát file iPOS, báo cáo + xuất theo phạm vi (cửa hàng chỉ chi nhánh mình), tra mã, hủy mã', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  const ct = await m.ctMau(O_CHAC());
  await m.nhap(ct, 'O04', maGia('DSOA', 4));
  await m.bat(ct);
  const a = await m.quay('may-ds-000001', 'CN01'), b = await m.quay('may-ds-000002', 'CN02');
  const conLai = m.sql("SELECT ma FROM mk_ma WHERE trang_thai='chua_cap'").map(r => r.ma);
  const rows = [{ ma: a.the.ma, ngay: ngayVN(0) + ' 20:15', cn: 'BOOM MUSICBOX TÂY HÒA', hoaDon: 'HD001' },
    { ma: b.the.ma, ngay: ngayVN(0), cn: 'BOOM MUSICBOX TÔ KÝ', hoaDon: 'HD002' },
    { ma: conLai[0], ngay: ngayVN(0), cn: 'BOOM MUSICBOX TÂY HÒA' }, { ma: 'KHONGCO99', ngay: ngayVN(0) }];
  bang((await m.goi('mk_doi_soat', { ct, rows }, tk.mktnv)).error, 'FORBIDDEN', 'nhân viên không đối soát');
  const xt = await m.goi('mk_doi_soat', { ct, rows }, tk.mktkho);
  dung(xt.xemTruoc, 'xem trước'); bang(xt.tomTat.khop, 3); bang(xt.tomTat.chuaCap, 1, 'mã iPOS báo dùng mà web chưa cấp');
  bang(xt.tomTat.khongCoTrongKho, 1); bang(xt.tomTat.khacChiNhanh, 1, 'dùng khác chi nhánh khách đã chọn');
  dung((await m.goi('mk_doi_soat', { ct, rows, xacNhan: true, tenFile: 'ipos.xlsx' }, tk.mktkho)).ok, 'xác nhận đối soát');
  const tra = await m.goi('mk_ma_tra', { ma: a.the.ma }, tk.ql01);
  bang(tra.ma.trangThai, 'da_dung', 'cửa hàng tra mã chi nhánh mình'); bang(tra.ma.hoaDon, 'HD001');
  bang((await m.goi('mk_ma_tra', { ma: b.the.ma }, tk.ql01)).error, 'KHONG_CO_MA', 'không tra mã chi nhánh khác');
  const bc1 = await m.goi('mk_baocao', { ct }, tk.ql01);
  bang(bc1.tong.luot, 1, 'cửa hàng chỉ thấy lượt chi nhánh mình'); bang(bc1.theoChiNhanh.map(x => x.id).join(), 'CN01');
  bang((await m.goi('mk_baocao', { ct, cn: 'CN02' }, tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('mk_xuat', { ct }, tk.ql01)).error, 'FORBIDDEN', 'cửa hàng không có quyền xuất');
  const bc = await m.goi('mk_baocao', { ct }, tk.mkttp);
  bang(bc.tong.luot, 2); bang(bc.tong.maCap, 2); bang(bc.tong.maDung, 2); bang(bc.tong.tyLeDung, 100);
  const x = await m.goi('mk_xuat', { ct }, tk.mkttp);
  bang(x.data.length, 2); dung(x.data.every(r => r.ma.includes('*')), 'người không giữ kho thấy mã bị che');
  const huy = await m.goi('mk_ma_huy', { ma: conLai[1], lyDo: 'Mã bị lộ' }, tk.mktkho);
  dung(huy.ok, 'hủy mã: ' + huy.error);
  bang((await m.goi('mk_ma_huy', { ma: a.the.ma, lyDo: 'thử' }, tk.mktkho)).error, 'KHONG_HUY_DUOC', 'mã đã dùng không hủy');
  const c = await m.quay('may-ds-000003', 'CN01');
  dung(c.ok && c.the.loai === 'loi_chuc' && !c.the.ma, 'mã còn lại đã hủy / đã dùng ở iPOS → không cấp, khách nhận lời chúc');
});

kb('Marketing · banner trang chủ: bật hiện trong trangchu, tắt thì không; link phải https; chỉ người soạn sửa', async () => {
  const m = await mkChuanBi(), tk = m.tk;
  bang((await m.get('action=trangchu')).banner, null, 'mặc định không có banner');
  bang((await m.goi('mk_banner_luu', { bat: true, link: 'http://x.vn' }, tk.mktnv)).error, 'LINK_SAI');
  bang((await m.goi('mk_banner_luu', { bat: true, link: 'https://game.boommusicbox.vn/' }, tk.mktkho)).error, 'FORBIDDEN');
  dung((await m.goi('mk_banner_luu', { bat: true, tieuDe: 'Xoay lộc đón Tết', phuDe: 'Quay miễn phí', nut: 'Quay ngay', link: 'https://game.boommusicbox.vn/' }, tk.mktnv)).ok, 'lưu');
  const tc = await m.get('action=trangchu');
  dung(tc.banner && tc.banner.bat && tc.banner.link === 'https://game.boommusicbox.vn/', 'trang chủ nhận banner');
  dung(tc.branches.length === 2 && tc.settings, 'dữ liệu cũ của trang chủ giữ nguyên');
  dung((await m.goi('mk_banner_luu', { bat: false, link: 'https://game.boommusicbox.vn/' }, tk.mktnv)).ok, 'tắt');
  bang((await m.get('action=trangchu')).banner, null, 'tắt → không hiện');
});
