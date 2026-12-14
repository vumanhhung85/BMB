/* Kịch bản module Thanh toán nội bộ (14/12/2026) — nạp từ kich-ban.mjs.
   Phủ: vai trò nghiepvu (dựng lại bảng tai_khoan), lộ trình duyệt theo cài đặt, kiểm theo dòng (kho / dịch vụ),
   tách nhiệm vụ, phạm vi chi nhánh, trả về + gửi lại đi tiếp đúng bước, chỉ kế toán trưởng huỷ, chứng từ riêng tư
   (không qua /anh/), cảnh báo trùng, làm tròn < 500đ, xuất UNC 11 cột cho MIS, Telegram theo quyền, cron nhắc. */
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

const JPG = (tag = 'a') => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE0]), Buffer.from('jpg-' + tag + '-'.repeat(50))]).toString('base64');
const PDF = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% test\n').toString('base64');
const TEXT = 'data:image/jpeg;base64,' + Buffer.from('khong phai anh').toString('base64');

/** Tài khoản chạy thử: ql01 (quản lý Tây Hòa) lập phiếu; các vai kế toán là 'nghiepvu' + quyền tick. */
const VAI = {
  vh1: [['THANHTOAN.NHU_CAU', 'CN01']],                     // trưởng Vận hành phụ trách Tây Hòa
  vh2: [['THANHTOAN.NHU_CAU', 'CN02']],                     // trưởng Vận hành cửa hàng khác
  qc1: [['THANHTOAN.NHU_CAU_QC', 'TATCA'], ['THANHTOAN.TAO', 'TATCA']],
  ktkho: [['THANHTOAN.KT_KHO', 'TATCA']],
  ktthuchi: [['THANHTOAN.KT_THUCHI', 'TATCA']],
  ktt: [['THANHTOAN.DUYET', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA'], ['THANHTOAN.DANHMUC', 'TATCA']],
  tgd: [['THANHTOAN.DUYET_CAO', 'TATCA']],
  ktchi: [['THANHTOAN.CHI', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']]
};

async function ttChuanBi(tuyChon) {
  const m = await taoMoiTruong(tuyChon);
  const tk = { admin: await m.dangNhap('admin') };
  let chat = 9000;
  for (const [u, ds] of Object.entries(VAI)) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    for (const [q, pv] of ds) dung((await m.goi('quyen_cap', { taikhoan: u, quyen: q, phamVi: pv }, tk.admin)).ok, 'cấp ' + q);
    tk[u] = await m.dangNhap(u);
    await m.noiTG(u, ++chat);
  }
  dung((await m.goi('quyen_cap', { taikhoan: 'ql01', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, tk.admin)).ok);
  for (const u of ['ql01', 'ql02', 'kt1']) tk[u] = await m.dangNhap(u);
  await m.noiTG('ql01', 8001);
  m.tk = tk;
  m.chat = u => String(9000 + Object.keys(VAI).indexOf(u) + 1);
  m.nccMoi = async (ten = 'Điện máy Gia Lâm') => { const r = await m.goi('tt_ncc_luu', { ten, nganHang: 'VCB', soTk: '0123456789', chuTk: ten }, tk.ktt); dung(r.ok, r.error); return r.ma; };
  /** Phiếu Tây Hòa: mặc định 2 dòng (1 kho + 1 dịch vụ), có chứng từ, đã điền tài khoản nhận. */
  m.lapPhieu = async (o = {}) => {
    const t = await m.goi('tt_tao', { loai: o.loai || 'hoan_tien', boPhan: o.boPhan || 'van_hanh', chiNhanhId: o.cn || 'CN01' }, tk[o.nguoi || 'ql01']);
    dung(t.ok, 'tạo phiếu: ' + t.error);
    const dong = o.dong || [
      { noiDung: 'Mua 2 bóng đèn', luong: 'kho', soTien: 199000, soTienChungTu: 199200, loaiChungTu: 'ban_le', soPhieuNhap: 'PN-001' },
      { noiDung: 'Công sửa máy lạnh P5', luong: 'dichvu', soTien: 1500000, loaiChungTu: 'bien_nhan_tay' }
    ];
    const s = await m.goi('tt_sua', { ma: t.ma, loai: o.loai || 'hoan_tien', boPhan: o.boPhan || 'van_hanh', noiDung: o.noiDung || 'Chi phí tuần',
      nhanTen: 'QUAN LY TAY HOA', nhanNganHang: 'ACB', nhanStk: '00012345678', dong }, tk[o.nguoi || 'ql01']);
    dung(s.ok, 'sửa phiếu: ' + s.error + JSON.stringify(s));
    if (o.file !== false) dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'hoadon.jpg', data: o.data || JPG(t.ma) }, tk[o.nguoi || 'ql01'])).ok);
    return t.ma;
  };
  m.gui = async (ma, u = 'ql01') => { const r = await m.goi('tt_gui', { ma }, tk[u]); dung(r.ok, 'gửi: ' + r.error + JSON.stringify(r)); return r; };
  m.phieu = ma => m.sql('SELECT * FROM tt_yeu_cau WHERE ma=?', ma)[0];
  m.buoc = ma => { const p = m.phieu(ma); return p.trang_thai === 'cho_duyet' ? JSON.parse(p.lo_trinh)[p.buoc] : p.trang_thai; };
  m.dongId = ma => m.sql('SELECT id, luong FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma);
  m.kiemHet = async ma => {
    for (const d of m.dongId(ma)) {
      const u = d.luong === 'kho' ? 'ktkho' : 'ktthuchi';
      const r = await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk[u]);
      dung(r.ok, 'kiểm dòng: ' + r.error);
    }
  };
  m.uncVaChi = async ma => {
    dung((await m.goi('tt_ct_them', { ma, loai: 'unc', ten: 'unc.pdf', data: PDF }, tk.ktchi)).ok, 'thêm UNC');
    const r = await m.goi('tt_chi', { ma, soUnc: 'UNC-77', ngayChi: '2026-12-15' }, tk.ktchi);
    dung(r.ok, 'chi: ' + r.error);
  };
  return m;
}

kb('Thanh toán · vai trò nghiepvu: dựng lại bảng tài khoản 1 lần, không gắn chi nhánh, không quyền mặc định', async () => {
  const m = await taoMoiTruong();
  const admin = await m.dangNhap('admin');
  const truoc = m.sql('SELECT COUNT(*) n FROM tai_khoan')[0].n;
  dung(!m.sql(`SELECT sql FROM sqlite_master WHERE name='tai_khoan'`)[0].sql.includes("'nghiepvu'"), 'schema thật chưa có nghiepvu');
  const r = await m.goi('taikhoan_them', { taikhoan: 'ketoan1', hoten: 'Kế toán', vaitro: 'nghiepvu', chinhanhId: 'CN01', matkhau: '1234' }, admin);
  dung(r.ok, r.error);
  dung(m.sql(`SELECT sql FROM sqlite_master WHERE name='tai_khoan'`)[0].sql.includes("'nghiepvu'"), 'CHECK đã thêm nghiepvu');
  bang(m.sql('SELECT COUNT(*) n FROM tai_khoan')[0].n, truoc + 1, 'giữ đủ tài khoản cũ');
  bang(m.sql(`SELECT chi_nhanh_id c FROM tai_khoan WHERE username='ketoan1'`)[0].c, null, 'nghiệp vụ không gắn chi nhánh');
  bang(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE noi_dung LIKE 'Thêm vai trò nghiepvu%'`)[0].n, 1);
  dung((await m.goi('taikhoan_them', { taikhoan: 'ketoan2', hoten: 'KT2', vaitro: 'nghiepvu', matkhau: '1234' }, admin)).ok, 'lần 2 không dựng lại');
  bang(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE noi_dung LIKE 'Thêm vai trò nghiepvu%'`)[0].n, 1, 'migration chạy đúng 1 lần');
  dung(await m.dangNhap('ql01'), 'tài khoản cũ vẫn đăng nhập được');
  const kt = await m.dangNhap('ketoan1');
  bang((await m.goi('tt_list', {}, kt)).error, 'FORBIDDEN', 'chưa tick quyền thì không thấy thanh toán');
  const sc = await m.goi('suco_list', {}, kt);
  dung(!sc.ok || !(sc.data || []).length, 'nghiệp vụ không thấy sự cố');
  const q = await m.goi('quyen_cua_toi', {}, kt);
  dung(q.danhMuc['THANHTOAN.DUYET'] && q.danhMuc['THANHTOAN.KT_KHO'], 'danh mục tick có quyền thanh toán');
  bang((await m.goi('tt_list', {}, admin)).error, 'FORBIDDEN', 'admin (IT) mặc định không thấy thanh toán');
});

kb('Thanh toán · trọn vòng: lập → Vận hành duyệt → kiểm theo dòng (kho + thu chi) → KTT → chi UNC → đóng; mã tuần tự', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  const nam = new Date(Date.now() + 7 * 3600e3).getUTCFullYear();
  bang(ma, 'TT-' + nam + '-000001', 'mã phiếu tuần tự');
  bang(m.phieu(ma).trang_thai, 'nhap');
  bang(m.phieu(ma).tong_tien, 1699000);
  m.xoaTin();
  const g = await m.gui(ma);
  bang(g.loTrinh.join(), 'NC_VH,KIEM,KTT,CHI');
  // Telegram: chỉ trưởng Vận hành của Tây Hòa, có nút mở phiếu
  const t = m.tin(m.chat('vh1'));
  bang(t.length, 1, 'vh1 nhận tin');
  dung(t[0].reply_markup.inline_keyboard[0][0].url.endsWith('?tt=' + ma), 'nút mở phiếu');
  dung(t[0].text.includes('Tây Hòa') && !t[0].text.includes('CN01'), 'tin ghi tên chi nhánh, không ghi mã');
  bang(m.tin(m.chat('vh2')).length, 0, 'vh2 (cửa hàng khác) không nhận');
  bang(m.tin(m.chat('ktt')).length, 0, 'KTT chưa tới bước');
  // vh2 không duyệt / không xem được phiếu Tây Hòa
  bang((await m.goi('tt_duyet', { ma }, m.tk.vh2)).error, 'FORBIDDEN');
  bang((await m.goi('tt_chi_tiet', { ma }, m.tk.vh2)).error, 'FORBIDDEN');
  bang((await m.goi('tt_duyet', { ma }, m.tk.ktt)).error, 'FORBIDDEN', 'KTT không duyệt thay bước nhu cầu');
  // danh sách "chờ tôi"
  dung((await m.goi('tt_list', { loc: 'cho_toi' }, m.tk.vh1)).data.some(x => x.ma === ma && x.toiLam));
  bang((await m.goi('tt_list', { loc: 'cho_toi' }, m.tk.ktt)).data.length, 0);
  dung((await m.goi('tt_duyet', { ma, buoc: 'NC_VH' }, m.tk.vh1)).ok);
  bang(m.buoc(ma), 'KIEM');
  bang(m.phieu(ma).tong_da_duyet_nc, 1699000);
  // Kiểm theo dòng: KT kho chỉ kiểm dòng kho
  const [dk, dv] = m.dongId(ma);
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktkho)).error, 'SAI_LUONG');
  const k1 = await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'PN-MIS-88' }] }, m.tk.ktkho);
  bang(k1.conCho, 1, 'còn 1 dòng chờ thu chi');
  bang(m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', dk.id)[0].s, 'PN-MIS-88', 'KT kho ghi số phiếu nhập MIS');
  m.xoaTin();
  const k2 = await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktthuchi);
  dung(k2.quaBuoc, 'đủ dòng → sang KTT');
  bang(m.buoc(ma), 'KTT');
  bang(m.tin(m.chat('ktt')).length, 1, 'KTT nhận tin');
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  bang(m.buoc(ma), 'CHI');
  bang((await m.goi('tt_chi', { ma, soUnc: 'UNC-77', ngayChi: '2026-12-15' }, m.tk.ktchi)).error, 'CAN_FILE_UNC', 'chi phải có file UNC');
  bang((await m.goi('tt_ct_them', { ma, loai: 'unc', data: PDF }, m.tk.ql01)).error, 'FORBIDDEN', 'người lập không thêm file khi đang duyệt');
  m.xoaTin();
  await m.uncVaChi(ma);
  const p = m.phieu(ma);
  bang(p.trang_thai, 'da_dong'); bang(p.so_unc, 'UNC-77'); bang(p.ngay_chi, '2026-12-15');
  dung(m.tin('8001').some(x => x.text.includes('Đã chi tiền')), 'người lập nhận tin đã chi');
  const ls = m.sql('SELECT hanh_dong h FROM tt_lich_su WHERE ma_yc=? ORDER BY id', ma).map(r => r.h).join();
  bang(ls, 'TAO,THEM_FILE,GUI,DUYET,KIEM_DAT,KIEM_DAT,KIEM_XONG,DUYET,THEM_FILE,CHI');
  bang((await m.lapPhieu()), 'TT-' + nam + '-000002', 'mã kế tiếp');
});

kb('Thanh toán · tách nhiệm vụ: người lập không tự duyệt; người đã làm bước này không làm bước khác', async () => {
  const m = await ttChuanBi();
  // qc1 vừa lập vừa có quyền duyệt nhu cầu QC
  const ma = await m.lapPhieu({ nguoi: 'qc1', boPhan: 'qc' });
  bang((await m.gui(ma, 'qc1')).loTrinh[0], 'NC_QC');
  bang((await m.goi('tt_duyet', { ma }, m.tk.qc1)).error, 'KHONG_TU_DUYET');
  // ktt kiêm KT thu chi: kiểm dòng rồi thì không duyệt KTT cùng phiếu
  dung((await m.goi('quyen_cap', { taikhoan: 'ktt', quyen: 'THANHTOAN.KT_THUCHI', phamVi: 'TATCA' }, m.tk.admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'vh1', quyen: 'THANHTOAN.NHU_CAU_QC', phamVi: 'TATCA' }, m.tk.admin)).ok);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  const [dk, dv] = m.dongId(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktkho)).ok);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktt)).quaBuoc);
  bang((await m.goi('tt_duyet', { ma }, m.tk.ktt)).error, 'DA_LAM_BUOC_KHAC');
  const ct = await m.goi('tt_chi_tiet', { ma }, m.tk.ktt);
  bang(ct.data.toiLam, false); bang(ct.data.loiBuoc, 'DA_LAM_BUOC_KHAC');
  // tắt tách nhiệm vụ (cài đặt) → được
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_tach_nhiem_vu: 'N' } }, m.tk.ql01)).error, 'FORBIDDEN');
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_tach_nhiem_vu: 'N' } }, m.tk.ktt)).ok);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
});

kb('Thanh toán · lộ trình theo ngưỡng: Vận hành ≥5tr → TGĐ duyệt nhu cầu; >20tr thêm TGĐ sau KTT; QC theo dòng 5tr / tổng 20tr', async () => {
  const m = await ttChuanBi();
  const d1 = so => [{ noiDung: 'Hàng', luong: 'dichvu', soTien: so, loaiChungTu: 'hddt' }];
  const lt = async o => (await m.gui(await m.lapPhieu(o), o.nguoi)).loTrinh.join();
  bang(await lt({ dong: d1(4999999) }), 'NC_VH,KIEM,KTT,CHI');
  bang(await lt({ dong: d1(5000000) }), 'NC_CAO,KIEM,KTT,CHI');
  bang(await lt({ dong: d1(25000000) }), 'NC_CAO,KIEM,KTT,TGD,CHI');
  bang(await lt({ nguoi: 'qc1', boPhan: 'qc', dong: [{ noiDung: 'A', soTien: 5000000, loaiChungTu: 'hddt' }, { noiDung: 'B', soTien: 5000000, loaiChungTu: 'hddt' }] }), 'NC_QC,KIEM,KTT,CHI');
  bang(await lt({ nguoi: 'qc1', boPhan: 'qc', dong: d1(5000001) }), 'NC_CAO,KIEM,KTT,CHI', 'QC 1 việc > 5tr');
  bang(await lt({ nguoi: 'qc1', boPhan: 'qc', dong: [1, 2, 3, 4, 5].map(i => ({ noiDung: 'V' + i, soTien: 4100000, loaiChungTu: 'hddt' })) }), 'NC_CAO,KIEM,KTT,TGD,CHI', 'QC tổng > 20tr (vượt luôn ngưỡng KTT)');
  // Phiếu > 20tr đi đủ tới TGĐ
  const ma = await m.lapPhieu({ dong: [{ noiDung: 'Máy lạnh', luong: 'dichvu', soTien: 25000000, loaiChungTu: 'hddt' }] });
  await m.gui(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.tgd)).ok);
  await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  bang(m.buoc(ma), 'TGD');
  bang((await m.goi('tt_duyet', { ma }, m.tk.tgd)).error, 'DA_LAM_BUOC_KHAC', 'TGĐ đã duyệt nhu cầu rồi');
  // Cài đặt đổi giữa chừng không làm đổi phiếu đang chạy (lộ trình chụp lúc gửi)
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_nguong_tgd: '100.000.000' } }, m.tk.ktt)).ok);
  bang(m.sql(`SELECT gia_tri g FROM cai_dat WHERE khoa='tt_nguong_tgd'`)[0].g, '100000000');
  bang(m.buoc(ma), 'TGD');
  bang(await lt({ dong: d1(25000000) }), 'NC_CAO,KIEM,KTT,CHI', 'phiếu mới theo ngưỡng mới');
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_nhu_cau_bat: 'N' } }, m.tk.ktt)).ok);
  bang(await lt({ dong: d1(1000) }), 'KIEM,KTT,CHI', 'tắt bước nhu cầu');
});

kb('Thanh toán · trả về + gửi lại: về người lập + báo trưởng Vận hành; đi tiếp đúng bước; dòng sửa thì kiểm lại; tiền tăng thì duyệt lại nhu cầu', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  await m.kiemHet(ma);
  m.xoaTin();
  bang((await m.goi('tt_tra_ve', { ma }, m.tk.ktt)).error, 'CAN_LY_DO');
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Thiếu chữ ký' }, m.tk.ktt)).ok);
  const p = m.phieu(ma);
  bang(p.trang_thai, 'can_bo_sung'); bang(p.tra_ve_buoc, 'KTT'); bang(p.so_lan_tra_ve, 1);
  dung(m.tin('8001').some(x => x.text.includes('Thiếu chữ ký')), 'người lập nhận lý do');
  dung(m.tin(m.chat('vh1')).some(x => x.text.includes('trả về')), 'trưởng Vận hành được báo');
  bang(m.tin(m.chat('vh2')).length, 0);
  // gửi lại không sửa dòng → thẳng về KTT (mọi dòng đã đạt)
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', data: JPG('ky') }, m.tk.ql01)).ok);
  bang((await m.gui(ma)).buoc, 'KTT');
  // trả về lần 2, sửa 1 dòng (cùng tiền) → về KIEM, dòng không đổi giữ kết quả
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Sai số HĐ' }, m.tk.ktt)).ok);
  const ct = (await m.goi('tt_chi_tiet', { ma }, m.tk.ql01)).data;
  dung(ct.coTheSua);
  const dong = ct.dong.map(d => ({ ...d }));
  dong[1].soHoaDon = 'HD-99';
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '00012345678', dong }, m.tk.ql01)).ok);
  bang(m.sql('SELECT kiem FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(r => r.kiem).join(), 'dat,cho');
  m.xoaTin();
  bang((await m.gui(ma)).buoc, 'KIEM');
  bang(m.tin(m.chat('ktkho')).length, 0, 'KT kho không bị báo lại khi dòng kho không đổi');
  bang(m.tin(m.chat('ktthuchi')).length, 1, 'KT thu chi được báo kiểm lại dòng đã sửa');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dong[1].id, dat: true }] }, m.tk.ktthuchi)).quaBuoc);
  // trả về lần 3, tăng tiền → duyệt lại nhu cầu
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Bổ sung' }, m.tk.ktt)).ok);
  dong[1].soTien = 2000000;
  dung((await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '00012345678', dong }, m.tk.ql01)).ok);
  bang((await m.gui(ma)).buoc, 'NC_VH', 'tiền tăng → về trưởng Vận hành');
  bang(m.phieu(ma).so_lan_tra_ve, 3);
});

kb('Thanh toán · kế toán đánh dòng sai → tự trả về khi kiểm hết; gửi lại chỉ bổ sung file thì dòng sai quay về chờ kiểm', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  const [dk, dv] = m.dongId(ma);
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: false }] }, m.tk.ktthuchi)).error, 'CAN_LY_DO');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: false, ghiChu: 'Ảnh mờ' }] }, m.tk.ktthuchi)).conCho, 1, 'chưa kiểm hết → chưa trả');
  bang(m.buoc(ma), 'KIEM');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktkho)).traVe, 'kiểm hết có dòng sai → trả về');
  const p = m.phieu(ma);
  bang(p.trang_thai, 'can_bo_sung'); dung(p.ly_do_tra_ve.includes('Dòng 2: Ảnh mờ'));
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', data: JPG('ro') }, m.tk.ql01)).ok);
  bang((await m.gui(ma)).buoc, 'KIEM');
  bang(m.sql('SELECT kiem FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(r => r.kiem).join(), 'dat,cho');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktthuchi)).quaBuoc);
});

kb('Thanh toán · huỷ: chỉ kế toán trưởng; người lập chỉ xoá bản nháp chưa gửi', async () => {
  const m = await ttChuanBi();
  const nhap = await m.lapPhieu();
  dung((await m.goi('tt_huy', { ma: nhap }, m.tk.ql01)).ok, 'xoá nháp của mình');
  bang(m.phieu(nhap).trang_thai, 'da_huy');
  const ma = await m.lapPhieu();
  await m.gui(ma);
  for (const u of ['ql01', 'vh1', 'ktchi']) bang((await m.goi('tt_huy', { ma, lyDo: 'x' }, m.tk[u])).error, 'FORBIDDEN', u + ' không được huỷ');
  bang((await m.goi('tt_huy', { ma }, m.tk.ktt)).error, 'CAN_LY_DO');
  m.xoaTin();
  dung((await m.goi('tt_huy', { ma, lyDo: 'Trùng phiếu' }, m.tk.ktt)).ok);
  bang(m.phieu(ma).trang_thai, 'da_huy');
  dung(m.tin('8001').some(x => x.text.includes('bị huỷ')));
  bang((await m.goi('tt_duyet', { ma }, m.tk.vh1)).error, 'BAD_STATE');
});

kb('Thanh toán · kiểm dữ liệu: lệch chứng từ ≥ 500đ bị chặn; trả NCC phải chọn NCC; dòng kho phải có số phiếu nhập; thiếu chứng từ; thiếu tài khoản nhận', async () => {
  const m = await ttChuanBi();
  const t = await m.goi('tt_tao', { loai: 'hoan_tien' }, m.tk.ql01);
  const sua = (dong, them = {}) => m.goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', noiDung: 'x', dong, ...them }, m.tk.ql01);
  bang((await sua([{ noiDung: 'A', soTien: 100000, soTienChungTu: 99500 }])).error, 'LECH_CHUNG_TU');
  dung((await sua([{ noiDung: 'A', soTien: 100000, soTienChungTu: 99501 }])).ok, 'lệch 499đ được');
  bang((await sua([{ noiDung: 'A', soTien: 0 }])).error, 'BAD_TIEN');
  bang((await sua([{ noiDung: '', soTien: 5 }])).error, 'CAN_NOI_DUNG');
  bang((await m.goi('tt_gui', { ma: t.ma }, m.tk.ql01)).error, 'CAN_TK_NHAN');
  dung((await sua([{ noiDung: 'A', soTien: 100000, loaiChungTu: 'hddt' }], { nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '1 2 3 4 5' })).ok);
  bang(m.phieu(t.ma).nhan_stk, '12345', 'số tài khoản là chuỗi, bỏ khoảng trắng');
  bang((await m.goi('tt_gui', { ma: t.ma }, m.tk.ql01)).error, 'CAN_CHUNG_TU');
  dung((await sua([{ noiDung: 'A', soTien: 100000, luong: 'kho', loaiChungTu: 'khong' }], { nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '12345' })).ok);
  bang((await m.goi('tt_gui', { ma: t.ma }, m.tk.ql01)).error, 'CAN_SO_PHIEU_NHAP');
  const n = await m.goi('tt_tao', { loai: 'tra_ncc' }, m.tk.ql01);
  bang((await m.goi('tt_sua', { ma: n.ma, loai: 'tra_ncc', dong: [{ noiDung: 'A', soTien: 5 }] }, m.tk.ql01)).error, 'CAN_NCC');
  bang((await m.goi('tt_sua', { ma: n.ma, loai: 'tra_ncc', dong: [{ noiDung: 'A', soTien: 5, nccMa: 'NCC-999999' }] }, m.tk.ql01)).error, 'NCC_KHONG_CO');
  // người lập thêm NCC mới được (chưa có mã kế toán), không sửa được NCC
  const nc = await m.goi('tt_ncc_luu', { ten: 'Cửa hàng Ba Tư', soTk: '999', maKeToan: 'X' }, m.tk.ql01);
  dung(nc.ok); bang(nc.ma, 'NCC-000001');
  bang(m.sql('SELECT ma_ke_toan m FROM tt_ncc')[0].m, '', 'người lập không đặt mã kế toán');
  bang((await m.goi('tt_ncc_luu', { ma: nc.ma, ten: 'Đổi' }, m.tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('tt_ncc_luu', { ten: 'cửa hàng ba tư' }, m.tk.ql01)).error, 'TRUNG_NCC');
  dung((await m.goi('tt_sua', { ma: n.ma, loai: 'tra_ncc', dong: [{ noiDung: 'A', soTien: 5, nccMa: nc.ma }] }, m.tk.ql01)).ok);
  bang((await m.goi('tt_tao', { loai: 'hoan_tien' }, m.tk.ql02)).error, 'FORBIDDEN', 'không có quyền lập');
  bang((await m.goi('tt_tao', { loai: 'hoan_tien', chiNhanhId: 'CN02' }, m.tk.ql01)).error, 'FORBIDDEN', 'lập cho chi nhánh ngoài phạm vi');
});

kb('Thanh toán · chứng từ riêng tư: không mở được qua /anh/, tải phải đăng nhập + đúng quyền + ghi nhật ký; chặn file giả; cảnh báo trùng', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu({ data: JPG('trung') });
  const key = [...m.ANH._kho.keys()].find(k => k.startsWith('tt/' + ma + '/'));
  dung(key, 'file lên R2 khoá tt/');
  for (const duong of ['/anh/' + key, '/anh/' + encodeURIComponent(key), '/anh//' + key]) {
    const res = await m.worker.fetch(new Request('https://bmb-test.local' + duong), m.env, { waitUntil: () => {} });
    bang(res.status, 404, 'không phục vụ công khai: ' + duong);
  }
  bang((await m.goi('tt_ct_them', { ma, data: TEXT }, m.tk.ql01)).error, 'BAD_FILE', 'đổi đuôi không qua được');
  const id = m.sql('SELECT id FROM tt_chung_tu WHERE ma_yc=?', ma)[0].id;
  bang((await m.goi('tt_ct_tai', { id }, m.tk.ktt)).error, 'FORBIDDEN', 'nháp: chỉ người lập xem');
  await m.gui(ma);
  bang((await m.goi('tt_ct_tai', { id }, m.tk.ql02)).error, 'FORBIDDEN');
  bang((await m.goi('tt_ct_tai', { id }, m.tk.vh2)).error, 'FORBIDDEN', 'trưởng Vận hành cửa hàng khác');
  const tai = await m.goi('tt_ct_tai', { id }, m.tk.ktt);
  dung(tai.ok && tai.mime === 'image/jpeg' && Buffer.from(tai.data, 'base64')[0] === 0xFF);
  bang(m.sql(`SELECT COUNT(*) n FROM tt_truy_cap WHERE username='ktt' AND loai='tai_chung_tu'`)[0].n, 1, 'ghi nhật ký truy cập');
  const res = await m.worker.fetch(new Request('https://bmb-test.local/', { method: 'POST', body: JSON.stringify({ action: 'tt_ct_tai', id }) }), m.env, { waitUntil: () => {} });
  bang((await res.json()).error, 'BAD_TOKEN');
  // phiếu thứ 2 dùng lại đúng file + cùng NCC/số HĐ → cảnh báo
  const ncc = await m.nccMoi();
  const d = [{ noiDung: 'Sửa', luong: 'dichvu', soTien: 300000, nccMa: ncc, soHoaDon: '0001234', loaiChungTu: 'hddt' }];
  const a = await m.lapPhieu({ dong: d, data: JPG('khac') });
  await m.gui(a);
  const b = await m.lapPhieu({ dong: d, data: JPG('trung') });
  const g = await m.gui(b);
  dung(g.trung.hoaDon.some(x => x.ma === a), 'trùng số hoá đơn');
  dung(g.trung.file.includes(ma), 'trùng file chứng từ');
  // xem STK: KTT có quyền thấy đủ + ghi nhật ký; người duyệt nhu cầu chỉ thấy 4 số cuối
  bang((await m.goi('tt_chi_tiet', { ma }, m.tk.vh1)).data.nhanStk, '••••5678');
  bang((await m.goi('tt_chi_tiet', { ma }, m.tk.ktt)).data.nhanStk, '00012345678');
  dung(m.sql(`SELECT COUNT(*) n FROM tt_truy_cap WHERE username='ktt' AND loai='xem_stk'`)[0].n >= 1);
});

kb('Thanh toán · xuất UNC 11 cột cho MIS: gom theo người nhận, mã NCC/bộ phận theo bảng ánh xạ, mã là chuỗi', async () => {
  const m = await ttChuanBi();
  const ncc = await m.nccMoi();
  dung((await m.goi('tt_ncc_luu', { ma: ncc, ten: 'Điện máy Gia Lâm', maKeToan: 'NCC01-0017', soTk: '••••6789' }, m.tk.ktt)).ok);
  bang(m.sql('SELECT so_tk s FROM tt_ncc')[0].s, '0123456789', 'gửi số đang che thì giữ số cũ');
  dung((await m.goi('tt_anh_xa', { luu: true, loai: 'chi_nhanh', ds: [{ maNoiBo: 'CN01', maKeToan: '0042' }] }, m.tk.ktt)).ok);
  const ma = await m.lapPhieu({ loai: 'tra_ncc', dong: [{ noiDung: 'Tụ máy lạnh', luong: 'dichvu', soTien: 850000, nccMa: ncc, loaiChungTu: 'hddt' }] });
  await m.gui(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  bang((await m.goi('tt_xuat_unc', { ma: [ma] }, m.tk.ql01)).error, 'FORBIDDEN');
  const x = await m.goi('tt_xuat_unc', { ma: [ma] }, m.tk.ktchi);
  bang(x.cot.length, 11); bang(x.hang.length, 1);
  const h = x.hang[0];
  bang(h[0], ma); bang(h[2], 'NCC01-0017'); bang(h[5], '331111'); bang(h[8], 850000); bang(h[9], '0042', 'bộ phận giữ số 0 đầu');
  await m.uncVaChi(ma);
  bang((await m.goi('tt_xuat_unc', { ma: [ma] }, m.tk.ktchi)).hang[0][0], 'UNC-77', 'đã chi thì số CT = số UNC');
});

kb('Thanh toán · cron nhắc phiếu quá hạn bước theo đợt chi: nhắc 1 lần, giờ yên lặng thì không gửi; vào bước muộn thì cho thêm giờ', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  const chay = async () => { const v = []; await m.worker.scheduled({}, m.env, { waitUntil: p => v.push(p) }); await Promise.all(v); };
  m.xoaTin();
  await chay();
  bang(m.tin(m.chat('vh1')).length, 0, 'chưa quá hạn');
  // Đợt chi Thứ 5 03/12: hạn nộp 12:00 T2 30/11, hạn phản hồi 12:00 T4 02/12 → đã qua. Phiếu vào bước trước hạn.
  m.sql('UPDATE tt_yeu_cau SET dot_chi=?, buoc_luc=? WHERE ma=?', '2026-12-03', Date.UTC(2026, 10, 30, 3), ma);
  const h = new Date(Date.now() + 7 * 3600e3).getUTCHours();
  m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES ('yen_lang_bat','Y'),('yen_lang_tu',?),('yen_lang_den',?)`, String(h), String((h + 2) % 24));
  await chay();
  bang(m.tin(m.chat('vh1')).length, 0, 'giờ yên lặng không nhắc');
  m.sql(`UPDATE cai_dat SET gia_tri='N' WHERE khoa='yen_lang_bat'`);
  await chay();
  const t = m.tin(m.chat('vh1'));
  bang(t.length, 1); dung(t[0].text.includes('quá hạn bước') && t[0].text.includes('12:00 Thứ 4 02/12'), t[0].text);
  dung(t[0].text.includes('Đợt chi'), 'tin có đợt chi');
  await chay();
  bang(m.tin(m.chat('vh1')).length, 1, 'không nhắc lặp');
  bang(m.tin('8001').length, 0, 'không nhắc người lập');
  // Vào bước SAU hạn của đợt (vd gửi lại muộn) → hạn = lúc vào bước + tt_sla_gio (24h)
  const ma2 = await m.lapPhieu();
  await m.gui(ma2);
  m.sql('UPDATE tt_yeu_cau SET dot_chi=?, buoc_luc=? WHERE ma=?', '2026-12-03', Date.now() - 3600e3, ma2);
  m.xoaTin(); await chay();
  bang(m.tin(m.chat('vh1')).length, 0, 'mới vào bước 1 giờ → chưa nhắc');
  m.sql('UPDATE tt_yeu_cau SET buoc_luc=? WHERE ma=?', Date.now() - 25 * 3600e3, ma2);
  await chay();
  bang(m.tin(m.chat('vh1')).length, 1, 'quá 24 giờ kể từ lúc vào bước → nhắc');
});

/** Giờ VN → ms (đặt Date.now giả cho các kịch bản đợt chi). */
const gioVN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 7 * 3600e3;
async function voiGio(ms, fn) {
  const goc = Date.now;
  Date.now = () => ms;
  try { return await fn(); } finally { Date.now = goc; }
}

kb('Thanh toán · đợt chi theo tuần (BMB câu 8): nộp trước 12:00 Thứ 2 → chi Thứ 5 cùng tuần; sau đó sang tuần sau; gửi lại kịp hạn phản hồi thì giữ đợt', async () => {
  const m = await ttChuanBi();
  const dotKhiGui = async gio => { const ma = await m.lapPhieu(); const r = await voiGio(gio, () => m.gui(ma)); return [ma, r.dotChi, m.phieu(ma).dot_chi]; };
  let [ma, dot, luu] = await dotKhiGui(gioVN(2026, 12, 14, 11, 59));
  bang(dot, '2026-12-17', 'T2 11:59 → T5 cùng tuần'); bang(luu, '2026-12-17');
  [, dot] = await dotKhiGui(gioVN(2026, 12, 14, 12, 1));
  bang(dot, '2026-12-24', 'T2 12:01 → tuần sau');
  [, dot] = await dotKhiGui(gioVN(2026, 12, 18, 9));
  bang(dot, '2026-12-24', 'T6 → T5 tuần sau');
  [, dot] = await dotKhiGui(gioVN(2026, 12, 17, 9));
  bang(dot, '2026-12-24', 'đúng ngày chi → đợt tuần sau');
  [, dot] = await dotKhiGui(gioVN(2026, 12, 13, 22));
  bang(dot, '2026-12-17', 'Chủ nhật → T5 tuần tới');
  // Mốc của đợt: hạn phản hồi = hạn nộp + 2 ngày làm việc
  const ct = await m.goi('tt_chi_tiet', { ma }, m.tk.vh1);
  bang(ct.data.dotChi, '2026-12-17');
  bang(ct.data.mocDot.hanNop, '2026-12-14T12:00:00'); bang(ct.data.mocDot.hanKiem, '2026-12-16T12:00:00');
  bang(ct.data.mocDot.hanChi, '2026-12-17T17:00:00'); bang(ct.data.hanBuoc, '2026-12-16T12:00:00', 'bước nhu cầu dùng hạn phản hồi');
  // Lọc theo đợt
  const l = await m.goi('tt_list', { loc: 'tat_ca', dotChi: '2026-12-24' }, m.tk.ktt);
  bang(l.data.length, 3, 'lọc đợt 24/12'); dung(l.data.every(p => p.dotChi === '2026-12-24'));
  // Gửi lại: còn kịp hạn phản hồi (T3 15:00) → giữ đợt; quá hạn (T4 13:00) → sang tuần sau
  const traVe = async x => dung((await m.goi('tt_tra_ve', { ma: x, lyDo: 'thiếu hoá đơn' }, m.tk.vh1)).ok);
  const [a] = await dotKhiGui(gioVN(2026, 12, 14, 10));
  await traVe(a);
  bang((await voiGio(gioVN(2026, 12, 15, 15), () => m.gui(a))).dotChi, '2026-12-17', 'gửi lại kịp → giữ đợt');
  const [b] = await dotKhiGui(gioVN(2026, 12, 14, 10));
  await traVe(b);
  bang((await voiGio(gioVN(2026, 12, 16, 13), () => m.gui(b))).dotChi, '2026-12-24', 'gửi lại muộn → tuần sau');
  // Hạn nộp rơi vào Thứ 6 → 2 ngày làm việc bỏ qua Thứ 7, Chủ nhật
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_han_nop_thu: 5, tt_han_nop_gio: 17 } }, m.tk.ktt)).ok);
  const [c, dc] = await dotKhiGui(gioVN(2026, 12, 18, 16));
  bang(dc, '2026-12-24');
  bang((await m.goi('tt_chi_tiet', { ma: c }, m.tk.vh1)).data.mocDot.hanKiem, '2026-12-22T17:00:00', 'T6 17:00 + 2 ngày làm việc = T3');
  // Cài đặt ngoài khoảng bị chặn
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_ngay_chi_thu: 9 } }, m.tk.ktt)).error, 'BAD_VALUE');
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_han_nop_gio: 30 } }, m.tk.ktt)).error, 'BAD_VALUE');
  // Danh mục cho biết đợt nếu gửi lúc này
  const dm = await voiGio(gioVN(2026, 12, 18, 10), () => m.goi('tt_danhmuc', {}, m.tk.ql01));
  bang(dm.dotHienTai.dot, '2026-12-24'); bang(dm.dotHienTai.hanNop, '2026-12-18T17:00:00');
});

kb('Thanh toán · sáng ngày hạn nộp nhắc người lập còn phiếu chưa gửi (1 lần mỗi đợt); tắt được', async () => {
  const m = await ttChuanBi();
  const chay = gio => voiGio(gio, async () => { const v = []; await m.worker.scheduled({}, m.env, { waitUntil: p => v.push(p) }); await Promise.all(v); });
  await m.lapPhieu();                         // nháp, chưa gửi
  m.sql(`INSERT OR REPLACE INTO cai_dat (khoa, gia_tri) VALUES ('yen_lang_bat','N')`);
  m.xoaTin();
  await chay(gioVN(2026, 12, 14, 7, 30));
  bang(m.tin('8001').length, 0, 'trước 8:00 chưa nhắc');
  await chay(gioVN(2026, 12, 14, 9));
  const t = m.tin('8001');
  bang(t.length, 1); dung(t[0].text.includes('Hạn nộp') && t[0].text.includes('12:00') && t[0].text.includes('Thứ 5 17/12'), t[0].text);
  await chay(gioVN(2026, 12, 14, 10));
  bang(m.tin('8001').length, 1, 'không nhắc lặp trong đợt');
  await chay(gioVN(2026, 12, 15, 9));
  bang(m.tin('8001').length, 1, 'ngày khác không nhắc');
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_nhac_nop: 'N' } }, m.tk.ktt)).ok);
  await chay(gioVN(2026, 12, 21, 9));
  bang(m.tin('8001').length, 1, 'đã tắt nhắc');
});

kb('Thanh toán · một dòng nhiều số phiếu nhập (phiếu Nha Trang): chuẩn hoá, bỏ trùng', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu({ dong: [{ noiDung: 'Nước ngọt Ngọc Lễ', luong: 'kho', soTien: 2266252, loaiChungTu: 'phieu_giao', soPhieuNhap: 'NH2612/007; NH2612/008 ,NH2612/007' }] });
  bang(m.sql('SELECT so_phieu_nhap FROM tt_dong WHERE ma_yc=?', ma)[0].so_phieu_nhap, 'NH2612/007, NH2612/008');
  await m.gui(ma);
  await m.goi('tt_duyet', { ma }, m.tk.vh1);
  const id = m.dongId(ma)[0].id;
  dung((await m.goi('tt_kiem', { ma, dong: [{ id, dat: true, soPhieuNhap: 'NH2612/007\nNH2612/009' }] }, m.tk.ktkho)).ok);
  bang(m.sql('SELECT so_phieu_nhap FROM tt_dong WHERE id=?', id)[0].so_phieu_nhap, 'NH2612/007, NH2612/009', 'kế toán kho sửa được danh sách');
});
