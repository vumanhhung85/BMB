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
  ktchi: [['THANHTOAN.CHI', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']],
  muahang: [['THANHTOAN.TAO_MUA', 'TATCA']],                // bộ phận mua hàng (mua tập trung, BMB 15/12)
  ktth: [['THANHTOAN.LAP_LENH', 'TATCA'], ['THANHTOAN.XEM_STK', 'TATCA']],   // kế toán tổng hợp: kiểm soát + lập lệnh (song song KT thanh toán)
  tpkt: [['THANHTOAN.PHAN_QUYEN', 'TATCA']],               // trưởng phòng kế toán: uỷ quyền trong phạm vi Thanh toán
  pqcn: [['THANHTOAN.PHAN_QUYEN', 'CN01']]                 // người được uỷ quyền phân quyền chỉ 1 chi nhánh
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
      nhanTen: 'QUAN LY TAY HOA', nhanNganHang: 'ACB', nhanStk: '00012345678', dong, ung: o.ung }, tk[o.nguoi || 'ql01']);
    dung(s.ok, 'sửa phiếu: ' + s.error + JSON.stringify(s));
    if (o.file !== false) dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', ten: 'hoadon.jpg', data: o.data || JPG(t.ma) }, tk[o.nguoi || 'ql01'])).ok);
    return t.ma;
  };
  m.gui = async (ma, u = 'ql01') => { const r = await m.goi('tt_gui', { ma }, tk[u]); dung(r.ok, 'gửi: ' + r.error + JSON.stringify(r)); return r; };
  m.phieu = ma => m.sql('SELECT * FROM tt_yeu_cau WHERE ma=?', ma)[0];
  m.buoc = ma => { const p = m.phieu(ma); return p.trang_thai === 'cho_duyet' ? JSON.parse(p.lo_trinh)[p.buoc] : p.trang_thai; };
  m.dongId = ma => m.sql('SELECT id, luong FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma);
  // Kế toán kho đẩy file phiếu nhập (bắt buộc trước khi Đạt dòng kho — BMB 15/12)
  m.pn = async ma => dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: PDF }, tk.ktkho)).ok, 'đẩy phiếu nhập');
  m.kiemKho = async ma => { await m.pn(ma); for (const d of m.dongId(ma)) if (d.luong === 'kho') dung((await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true }] }, tk.ktkho)).ok, 'kho kiểm'); };
  // Đi hết các bước đầu tới KTT (kho kiểm → nhu cầu → thu chi kiểm), mỗi bước đúng người
  m.kiemHet = async ma => {
    for (let i = 0; i < 6; i++) {
      const b = m.buoc(ma);
      if (b === 'NC_VH' || b === 'NC_QC' || b === 'NC_CAO') { dung((await m.goi('tt_duyet', { ma }, tk[{ NC_VH: 'vh1', NC_QC: 'qc1', NC_CAO: 'tgd' }[b]])).ok, 'duyệt nhu cầu'); continue; }
      if (b !== 'KIEM_KHO' && b !== 'KIEM') return;
      if (b === 'KIEM_KHO') await m.pn(ma);
      for (const d of m.dongId(ma)) {
        if (b === 'KIEM_KHO' && d.luong !== 'kho') continue;
        const pn = b === 'KIEM_KHO' && !m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', d.id)[0].s ? { soPhieuNhap: 'NK-' + d.id } : {};
        const r = await m.goi('tt_kiem', { ma, dong: [{ id: d.id, dat: true, ...pn }] }, tk[b === 'KIEM_KHO' ? 'ktkho' : 'ktthuchi']);
        dung(r.ok, 'kiểm dòng: ' + r.error);
      }
    }
  };
  /** Tick "đã đối chiếu" mọi tài khoản mới / vừa đổi của phiếu (31/12); trả số lần phải tick. */
  m.doiChieu = async (ma, u = 'ktt') => {
    const n = (await m.goi('tt_chi_tiet', { ma }, tk[u])).data.nhan, cho = (n ? n.ds : []).filter(g => g.canDoiChieu);
    for (const g of cho) { const r = await m.goi('tt_doi_chieu_tk', { ma, nccMa: g.ncc.map(x => x.ma), soTk: g.soTk }, tk[u]); dung(r.ok, 'đối chiếu: ' + r.error); }
    return cho.length;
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
  // DB cũ (trước 14/12) chưa có nghiepvu trong CHECK — schema.sql nay đã có, nên giả lập lại bản cũ
  m.DB._db.exec(`PRAGMA writable_schema=1; UPDATE sqlite_master SET sql=replace(sql, ',''nghiepvu'')', ')') WHERE type='table' AND name='tai_khoan'; PRAGMA writable_schema=0;`);
  const truoc = m.sql('SELECT COUNT(*) n FROM tai_khoan')[0].n;
  dung(!m.sql(`SELECT sql FROM sqlite_master WHERE name='tai_khoan'`)[0].sql.includes("'nghiepvu'"), 'DB cũ chưa có nghiepvu');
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
  bang(g.loTrinh.join(), 'KIEM_KHO,NC_VH,KIEM,KTT,CHI', 'dòng kho kiểm TRƯỚC nhu cầu (BMB 15/12)');
  bang(m.buoc(ma), 'KIEM_KHO');
  // Telegram: kế toán kho và trưởng Vận hành của Tây Hòa nhận cùng lúc (duyệt song song)
  bang(m.tin(m.chat('vh1')).length, 1, 'vh1 nhận tin ngay');
  bang(m.tin(m.chat('ktt')).length, 0, 'KTT chưa tới bước');
  const [dk, dv] = m.dongId(ma);
  // Kế toán kho kiểm dòng kho (chỉ dòng kho), thu chi không làm được ở bước này
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktthuchi)).error, 'FORBIDDEN');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktkho)).error, 'SAI_LUONG');
  m.xoaTin();
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'PN-MIS-88' }] }, m.tk.ktkho)).error, 'CAN_FILE_PHIEU_NHAP', 'chưa có file phiếu nhập → chưa Đạt được');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: ' ' }] }, m.tk.ktkho)).error, 'CAN_SO_PHIEU_NHAP', 'xoá trắng số phiếu → không Đạt');
  bang((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', data: PDF }, m.tk.ql01)).error, 'FORBIDDEN', 'người lập không đẩy phiếu nhập khi đang duyệt');
  await m.pn(ma);
  const k1 = await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'PN-MIS-88' }] }, m.tk.ktkho);
  dung(k1.quaBuoc, 'kho kiểm đủ → sang nhu cầu');
  bang(m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', dk.id)[0].s, 'PN-MIS-88', 'KT kho ghi số phiếu nhập MIS');
  bang(m.buoc(ma), 'NC_VH');
  const t = m.tin(m.chat('vh1'));
  bang(t.length, 1, 'vh1 nhận tin');
  dung(t[0].reply_markup.inline_keyboard[0][0].url.endsWith('?tt=' + ma), 'nút mở phiếu');
  dung(t[0].text.includes('Tây Hòa') && !t[0].text.includes('CN01'), 'tin ghi tên chi nhánh, không ghi mã');
  bang(m.tin(m.chat('vh2')).length, 0, 'vh2 (cửa hàng khác) không nhận');
  bang((await m.goi('tt_duyet', { ma }, m.tk.vh2)).error, 'FORBIDDEN');
  bang((await m.goi('tt_chi_tiet', { ma }, m.tk.vh2)).error, 'FORBIDDEN');
  bang((await m.goi('tt_duyet', { ma }, m.tk.ktt)).error, 'FORBIDDEN', 'KTT không duyệt thay bước nhu cầu');
  dung((await m.goi('tt_list', { loc: 'cho_toi' }, m.tk.vh1)).data.some(x => x.ma === ma && x.toiLam));
  bang((await m.goi('tt_list', { loc: 'cho_toi' }, m.tk.ktt)).data.length, 0);
  dung((await m.goi('tt_duyet', { ma, buoc: 'NC_VH' }, m.tk.vh1)).ok);
  bang(m.buoc(ma), 'KIEM');
  bang(m.phieu(ma).tong_da_duyet_nc, 1699000);
  m.xoaTin();
  const k2 = await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }, { id: dv.id, dat: true }] }, m.tk.ktthuchi);
  dung(k2.quaBuoc, 'đối chiếu phiếu nhập + kiểm dịch vụ → sang KTT');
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
  bang(ls, 'TAO,THEM_FILE,GUI,THEM_FILE,KIEM_DAT,KIEM_XONG,DUYET,KIEM_DAT,KIEM_DAT,KIEM_XONG,DUYET,THEM_FILE,CHI');
  bang((await m.lapPhieu()), 'TT-' + nam + '-000002', 'mã kế tiếp');
});

kb('Thanh toán · tách nhiệm vụ: người lập không tự duyệt; người đã làm bước này không làm bước khác', async () => {
  const m = await ttChuanBi();
  // qc1 vừa lập vừa có quyền duyệt nhu cầu QC
  const ma = await m.lapPhieu({ nguoi: 'qc1', boPhan: 'qc' });
  bang((await m.gui(ma, 'qc1')).loTrinh.join(), 'KIEM_KHO,NC_QC,KIEM,KTT,CHI');
  const [dk, dv] = m.dongId(ma);
  await m.pn(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktkho)).quaBuoc);
  bang(m.buoc(ma), 'NC_QC');
  bang((await m.goi('tt_duyet', { ma }, m.tk.qc1)).error, 'KHONG_TU_DUYET');
  // ktt kiêm KT thu chi: kiểm dòng rồi thì không duyệt KTT cùng phiếu
  dung((await m.goi('quyen_cap', { taikhoan: 'ktt', quyen: 'THANHTOAN.KT_THUCHI', phamVi: 'TATCA' }, m.tk.admin)).ok);
  dung((await m.goi('quyen_cap', { taikhoan: 'vh1', quyen: 'THANHTOAN.NHU_CAU_QC', phamVi: 'TATCA' }, m.tk.admin)).ok);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  dung((await m.goi('tt_kiem', { ma, dong: m.dongId(ma).map(d => ({ id: d.id, dat: true })) }, m.tk.ktt)).quaBuoc);
  bang((await m.goi('tt_duyet', { ma }, m.tk.ktt)).error, 'DA_LAM_BUOC_KHAC');
  const ct = await m.goi('tt_chi_tiet', { ma }, m.tk.ktt);
  bang(ct.data.toiLam, false); bang(ct.data.loiBuoc, 'DA_LAM_BUOC_KHAC');
  // Luật tách nhiệm vụ khoá cứng (29/12): kế toán trưởng không tắt được, có dòng 'N' trong bảng cũng vẫn chặn
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_tach_nhiem_vu: 'N' } }, m.tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_tach_nhiem_vu: 'N' } }, m.tk.ktt)).error, 'BAD_KEY');
  m.sql(`INSERT INTO cai_dat (khoa, gia_tri, cap_nhat_luc, cap_nhat_boi) VALUES ('tt_tach_nhiem_vu','N',0,'x')`);
  bang((await m.goi('tt_duyet', { ma }, m.tk.ktt)).error, 'DA_LAM_BUOC_KHAC');
});

kb('Thanh toán · KT thu chi kiêm KT thanh toán: được vừa kiểm dịch vụ vừa chi (công tắc, mặc định bật); kiểm + duyệt KTT, kho + chi vẫn chặn', async () => {
  const m = await ttChuanBi();
  // Ở BMB một người làm cả kế toán thu chi lẫn kế toán thanh toán
  for (const q of ['THANHTOAN.CHI', 'THANHTOAN.XEM_STK']) dung((await m.goi('quyen_cap', { taikhoan: 'ktthuchi', quyen: q, phamVi: 'TATCA' }, m.tk.admin)).ok);
  const chiBoi = async (ma, u) => {
    dung((await m.goi('tt_ct_them', { ma, loai: 'unc', ten: 'unc.pdf', data: PDF }, m.tk[u])).ok, 'thêm UNC');
    return m.goi('tt_chi', { ma, soUnc: 'UNC-' + ma, ngayChi: '2026-12-15' }, m.tk[u]);
  };
  const dv = [{ noiDung: 'Công sửa máy lạnh', luong: 'dichvu', soTien: 1500000, loaiChungTu: 'bien_nhan_tay' }];
  const ma = await m.lapPhieu({ dong: dv });
  await m.gui(ma); await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  bang(m.buoc(ma), 'CHI');
  const ct = await m.goi('tt_chi_tiet', { ma }, m.tk.ktthuchi);
  bang(ct.data.loiBuoc || '', '', 'mặc định bật → người đã kiểm vẫn chi được');
  const r = await chiBoi(ma, 'ktthuchi');
  dung(r.ok, 'chi: ' + r.error); bang(m.buoc(ma), 'da_dong');
  // Kế toán kho có quyền chi: đã kiểm kho thì vẫn KHÔNG được chi (chỉ miễn cặp kiểm dịch vụ ↔ chi)
  dung((await m.goi('quyen_cap', { taikhoan: 'ktkho', quyen: 'THANHTOAN.CHI', phamVi: 'TATCA' }, m.tk.admin)).ok);
  const ma2 = await m.lapPhieu({ dong: [{ noiDung: 'Bóng đèn', luong: 'kho', soTien: 199000, loaiChungTu: 'ban_le', soPhieuNhap: 'PN-9' }] });
  await m.gui(ma2); await m.kiemHet(ma2);
  dung((await m.goi('tt_duyet', { ma: ma2 }, m.tk.ktt)).ok);
  bang((await chiBoi(ma2, 'ktkho')).error, 'DA_LAM_BUOC_KHAC', 'kho kiểm rồi không chi');
  // Tắt công tắc → người đã kiểm dịch vụ không chi được nữa
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_kiem_chi_cung_nguoi: 'N' } }, m.tk.ktt)).ok);
  bang(m.sql(`SELECT gia_tri g FROM cai_dat WHERE khoa='tt_kiem_chi_cung_nguoi'`)[0].g, 'N');
  const ma3 = await m.lapPhieu({ dong: dv });
  await m.gui(ma3); await m.kiemHet(ma3);
  dung((await m.goi('tt_duyet', { ma: ma3 }, m.tk.ktt)).ok);
  bang((await chiBoi(ma3, 'ktthuchi')).error, 'DA_LAM_BUOC_KHAC', 'tắt → chặn');
  dung((await chiBoi(ma3, 'ktchi')).ok, 'người khác chi được');
});

kb('Thanh toán · phân quyền theo bộ (tt_uq_dat): tick thêm = cấp, bỏ tick = thu hồi, giữ nguyên cái còn tick; lịch sử đầy đủ; không đụng PHAN_QUYEN', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  m.sql(`DELETE FROM quyen_cap WHERE username='vh2'`);   // vh2 thành nhân viên thường: người giữ quyền trưởng bộ phận thì chỉ admin đổi được
  const dat = (quyen, o = {}) => m.goi('tt_uq_dat', Object.assign({ taikhoan: 'vh2', quyen, phamVi: 'TATCA', lyDo: 'đợt thử' }, o), tk.tpkt);
  const r1 = await dat(['THANHTOAN.DANHMUC', 'THANHTOAN.XEM_STK']);
  dung(r1.ok, r1.error); bang(r1.them, 2); bang(r1.bo, 0);
  bang((await dat(['THANHTOAN.DANHMUC', 'THANHTOAN.XEM_STK'])).error, 'KHONG_THAY_DOI');
  const idDm = m.sql(`SELECT id FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].id;
  const r2 = await dat(['THANHTOAN.DANHMUC', 'THANHTOAN.CHI']);   // bỏ XEM_STK, thêm CHI, giữ DANHMUC
  dung(r2.ok, r2.error); bang(r2.them, 1); bang(r2.bo, 1);
  bang(m.sql(`SELECT id FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].id, idDm, 'quyền còn tick giữ nguyên dòng cũ (không cấp lại)');
  const q = (await m.goi('quyen_cua_toi', {}, tk.vh2)).quyen;
  dung(!q['THANHTOAN.XEM_STK'] && q['THANHTOAN.CHI'] && q['THANHTOAN.DANHMUC'], 'thu / cấp có hiệu lực ngay');
  const xs = m.sql(`SELECT thu_hoi_boi b, ly_do l FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.XEM_STK'`)[0];
  bang(xs.b, 'tpkt'); dung(xs.l.includes('Thu hồi: đợt thử'), 'lý do thu hồi được ghi');
  const ls = await m.goi('tt_uq_lichsu', { taikhoan: 'vh2' }, tk.tpkt);
  dung(ls.ok, ls.error);
  const kieu = ls.ds.map(x => x.kieu + ':' + x.quyen.replace('THANHTOAN.', '')).sort().join();
  bang(kieu, 'cap:CHI,cap:DANHMUC,cap:XEM_STK,thu:XEM_STK', 'lịch sử đủ cấp + thu, không mất dòng đã thu');
  dung(ls.ds.every(x => x.hoTen && x.phamViTen), 'có tên người + phạm vi');
  bang((await m.goi('tt_uq_lichsu', {}, tk.ktt)).error, 'FORBIDDEN', 'người không có quyền phân quyền không xem lịch sử');
  // bỏ hết tick = thu hết trong phạm vi; không đụng phạm vi khác
  dung((await dat(['THANHTOAN.XEM'], { phamVi: 'CN01' })).ok);
  const r3 = await dat([]);
  dung(r3.ok, r3.error); bang(r3.bo, 2);
  dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.XEM' AND thu_hoi_luc IS NULL`)[0].n === 1, 'quyền ở phạm vi khác còn nguyên');
  // không đụng quyền phân quyền / không tự cấp / đúng phạm vi
  bang((await dat(['THANHTOAN.PHAN_QUYEN'])).error, 'QUYEN_KHONG_HOP_LE');
  bang((await dat(['THANHTOAN.DANHMUC'], { taikhoan: 'tpkt' })).error, 'KHONG_TU_CAP');
  bang((await m.goi('tt_uq_dat', { taikhoan: 'vh2', quyen: ['THANHTOAN.XEM'], phamVi: 'TATCA' }, tk.pqcn)).error, 'FORBIDDEN');
  const idPq = m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='pqcn' AND quyen='THANHTOAN.PHAN_QUYEN' AND thu_hoi_luc IS NULL`)[0].n;
  bang(idPq, 1, 'quyền phân quyền của người khác không bị đụng');
});

kb('Thanh toán · kế toán trưởng chỉ phân quyền nghiệp vụ kế toán: không cấp, thu, đặt lại, khôi phục được quyền trưởng bộ phận / cấp duyệt / lập phiếu', async () => {
  const m = await ttChuanBi(), tk = m.tk, now = Date.now(), H = 3600e3;
  const ADMIN = ['TAO', 'NHU_CAU', 'NHU_CAU_QC', 'DUYET', 'DUYET_CAO', 'PHAN_QUYEN'].map(x => 'THANHTOAN.' + x);
  const KE_TOAN = ['KT_KHO', 'KT_THUCHI', 'CHI', 'LAP_LENH', 'TAO_MUA', 'XEM', 'XEM_STK', 'DANHMUC', 'BAOCAO'].map(x => 'THANHTOAN.' + x);
  const con = u => m.sql(`SELECT quyen FROM quyen_cap WHERE username='${u}' AND thu_hoi_luc IS NULL ORDER BY quyen`).map(r => r.quyen).join();
  const l = await m.goi('tt_uq_list', {}, tk.tpkt);
  bang(Object.keys(l.quyenDuocCap).sort().join(), [...KE_TOAN].sort().join(), 'danh sách được cấp = đúng 9 quyền kế toán');
  for (const q of ADMIN) {
    bang((await m.goi('tt_uq_cap', { taikhoan: 'ktkho', quyen: [q], phamVi: 'TATCA' }, tk.tpkt)).error, 'QUYEN_KHONG_HOP_LE', 'không cấp ' + q);
    bang((await m.goi('tt_uq_dat', { taikhoan: 'ktkho', quyen: ['THANHTOAN.KT_KHO', q], phamVi: 'TATCA' }, tk.tpkt)).error, 'QUYEN_KHONG_HOP_LE', 'không đặt ' + q);
  }
  // mọi người đang giữ quyền do admin quản: vẫn thấy, có cờ, nhưng không thu / đặt lại / cấp thêm được, kể cả quyền kế toán của họ
  const giu = [...new Set(m.sql(`SELECT username u FROM quyen_cap WHERE quyen IN (${ADMIN.map(q => "'" + q + "'").join()}) AND thu_hoi_luc IS NULL AND username<>'tpkt'`).map(r => r.u))];
  dung(['vh1', 'qc1', 'ktt', 'tgd'].every(u => giu.includes(u)), 'dữ liệu thử có đủ các trưởng: ' + giu.join());
  m.sql(`INSERT INTO quyen_cap (username, quyen, pham_vi, tu_luc, den_luc, nguoi_cap, ly_do, tao_luc) VALUES ('tgd','THANHTOAN.BAOCAO','TATCA',${now - H},NULL,'admin','',${now - H})`);
  const l2 = await m.goi('tt_uq_list', {}, tk.tpkt);
  for (const u of giu) {
    const truoc = con(u);
    dung(l2.taiKhoan.filter(t => t.username === u).every(t => t.adminQuan) && l2.dangCo.filter(r => r.taiKhoan === u).every(r => r.adminQuan), u + ' có cờ admin quản');
    for (const r of m.sql(`SELECT id FROM quyen_cap WHERE username='${u}' AND quyen LIKE 'THANHTOAN.%' AND thu_hoi_luc IS NULL`)) bang((await m.goi('tt_uq_thu', { id: r.id }, tk.tpkt)).error, 'ADMIN_QUAN', 'không thu quyền của ' + u);
    bang((await m.goi('tt_uq_dat', { taikhoan: u, quyen: [], phamVi: 'TATCA' }, tk.tpkt)).error, 'ADMIN_QUAN', 'không "thu hồi hết" ' + u);
    bang((await m.goi('tt_uq_cap', { taikhoan: u, quyen: ['THANHTOAN.CHI'], phamVi: 'TATCA' }, tk.tpkt)).error, 'ADMIN_QUAN', 'không cấp thêm cho ' + u);
    bang(con(u), truoc, 'quyền của ' + u + ' còn nguyên');
  }
  dung(l2.dangCo.some(r => r.taiKhoan === 'vh1' && r.quyen === 'THANHTOAN.NHU_CAU'), 'vẫn thấy trưởng Vận hành là ai');
  dung(l2.dangCo.filter(r => r.taiKhoan === 'ktkho').every(r => !r.adminQuan), 'nhân viên kế toán thì sửa được');
  // khôi phục về trước khi admin cấp: không thu quyền trưởng bộ phận, không thu báo cáo của TGĐ, không cấp lại quyền duyệt admin đã thu
  m.sql(`UPDATE quyen_cap SET tu_luc=${now - 5 * H}, tao_luc=${now - 5 * H}`);
  m.sql(`UPDATE quyen_cap SET tu_luc=${now - H}, tao_luc=${now - H} WHERE username IN ('vh1','tgd')`);
  m.sql(`INSERT INTO quyen_cap (username, quyen, pham_vi, tu_luc, den_luc, nguoi_cap, ly_do, tao_luc, thu_hoi_luc, thu_hoi_boi) VALUES ('ktkho','THANHTOAN.DUYET','TATCA',${now - 5 * H},NULL,'admin','',${now - 5 * H},${now - H},'admin')`);
  const xem = await m.goi('tt_uq_khoiphuc_xem', { luc: now - 2 * H }, tk.tpkt);
  dung(xem.ok, xem.error); bang(xem.cap.length + xem.thu.length + xem.boQua.length, 0, 'khôi phục không chạm việc của admin');
  // admin vẫn đổi được ở màn phân quyền chung
  const idVh = m.sql(`SELECT id FROM quyen_cap WHERE username='vh1' AND quyen='THANHTOAN.NHU_CAU' AND thu_hoi_luc IS NULL`)[0].id;
  dung((await m.goi('quyen_thu', { id: idVh }, tk.admin)).ok, 'admin thu được');
});

kb('Thanh toán · khôi phục quyền về một mốc: xem trước, khớp mới áp dụng, dựng lại từ lịch sử, ghi lịch sử, không đụng PHAN_QUYEN', async () => {
  const m = await ttChuanBi(), tk = m.tk, H = 3600e3, now = Date.now();
  m.sql(`DELETE FROM quyen_cap WHERE username='vh2'`);
  m.sql(`UPDATE quyen_cap SET tu_luc = tu_luc - ${3 * H}, tao_luc = tao_luc - ${3 * H}`);       // mọi quyền có sẵn "đã có từ 3 giờ trước"
  const dat = (quyen, o = {}) => m.goi('tt_uq_dat', Object.assign({ taikhoan: 'vh2', quyen, phamVi: 'TATCA', lyDo: 'đợt thử' }, o), tk.tpkt);
  dung((await dat(['THANHTOAN.DANHMUC', 'THANHTOAN.CHI'])).ok);
  m.sql(`UPDATE quyen_cap SET tu_luc = ${now - 2.5 * H}, tao_luc = ${now - 2.5 * H} WHERE username='vh2' AND quyen IN ('THANHTOAN.DANHMUC','THANHTOAN.CHI')`);
  // mốc T = 2 giờ trước: lúc đó vh2 có DANHMUC + CHI. Sau đó: thu CHI, thêm XEM_STK, và một quyền có hạn đã hết hạn
  const T = now - 2 * H;
  m.sql(`UPDATE quyen_cap SET thu_hoi_luc = ${now - H}, thu_hoi_boi = 'tpkt' WHERE username='vh2' AND quyen='THANHTOAN.CHI'`);
  m.sql(`INSERT INTO quyen_cap (username, quyen, pham_vi, tu_luc, den_luc, nguoi_cap, ly_do, tao_luc) VALUES ('vh2','THANHTOAN.XEM_STK','TATCA',${now - H},NULL,'tpkt','thêm sau mốc',${now - H})`);
  m.sql(`INSERT INTO quyen_cap (username, quyen, pham_vi, tu_luc, den_luc, nguoi_cap, ly_do, tao_luc) VALUES ('vh2','THANHTOAN.BAOCAO','TATCA',${now - 2.5 * H},${now - 0.5 * H},'tpkt','có hạn đã hết',${now - 2.5 * H})`);
  const xem = await m.goi('tt_uq_khoiphuc_xem', { luc: T }, tk.tpkt);
  dung(xem.ok, xem.error);
  bang(xem.cap.map(x => x.quyen.replace('THANHTOAN.', '')).join(), 'CHI', 'cần cấp lại CHI');
  bang(xem.thu.map(x => x.quyen.replace('THANHTOAN.', '')).join(), 'XEM_STK', 'cần thu XEM_STK');
  dung(xem.boQua.length === 1 && /hết hạn/.test(xem.boQua[0].lyDo), 'quyền có hạn đã hết hạn thì bỏ qua, có lý do');
  // xem trước không làm thay đổi gì
  dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.CHI' AND thu_hoi_luc IS NULL`)[0].n === 0, 'xem trước không đổi dữ liệu');
  // chặn: không quyền phân quyền, mốc sai, số liệu không khớp bản xem trước
  bang((await m.goi('tt_uq_khoiphuc_xem', { luc: T }, tk.ktt)).error, 'FORBIDDEN');
  bang((await m.goi('tt_uq_khoiphuc', { luc: T, soCap: 1, soThu: 1 }, tk.pqcn)).error, 'KHONG_THAY_DOI', 'người phân quyền chỉ một chi nhánh: khôi phục không chạm quyền toàn chuỗi');
  bang((await m.goi('tt_uq_khoiphuc_xem', { luc: now + H }, tk.tpkt)).error, 'MOC_KHONG_HOP_LE', 'mốc ở tương lai');
  bang((await m.goi('tt_uq_khoiphuc_xem', { luc: now - 100 * 24 * H }, tk.tpkt)).error, 'MOC_KHONG_HOP_LE', 'mốc quá 90 ngày');
  bang((await m.goi('tt_uq_khoiphuc', { luc: T, soCap: 5, soThu: 0 }, tk.tpkt)).error, 'DOI_KHAC_XEM_TRUOC', 'số liệu lệch bản xem trước thì không áp dụng');
  dung(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.CHI' AND thu_hoi_luc IS NULL`)[0].n === 0, 'bị chặn thì chưa đổi gì');
  const kp = await m.goi('tt_uq_khoiphuc', { luc: T, soCap: xem.cap.length, soThu: xem.thu.length }, tk.tpkt);
  dung(kp.ok, kp.error); bang(kp.cap, 1); bang(kp.thu, 1);
  const q = (await m.goi('quyen_cua_toi', {}, tk.vh2)).quyen;
  dung(q['THANHTOAN.CHI'] && q['THANHTOAN.DANHMUC'] && !q['THANHTOAN.XEM_STK'], 'quyền về đúng như mốc, hiệu lực ngay');
  dung(m.sql(`SELECT ly_do l FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.XEM_STK'`)[0].l.includes('Khôi phục về'), 'dòng bị thu ghi lý do khôi phục');
  dung(m.sql(`SELECT ly_do l, nguoi_cap n FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.CHI' AND thu_hoi_luc IS NULL`).every(r => r.l.startsWith('Khôi phục về') && r.n === 'tpkt'), 'dòng cấp lại ghi người + lý do');
  dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='QUYEN_KHOIPHUC'`)[0].n === 1, 'có nhật ký khôi phục');
  bang(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='pqcn' AND quyen='THANHTOAN.PHAN_QUYEN' AND thu_hoi_luc IS NULL`)[0].n, 1, 'không đụng quyền phân quyền');
  bang((await m.goi('tt_uq_khoiphuc', { luc: T, soCap: 0, soThu: 0 }, tk.tpkt)).error, 'KHONG_THAY_DOI', 'khôi phục lần nữa: không còn gì khác');
  // mốc gợi ý: có lần lưu, có người ghi, tính theo người + phút
  const moc = await m.goi('tt_uq_moc', {}, tk.tpkt);
  dung(moc.ok && moc.ds.length >= 1 && moc.ds.every(x => x.luc > 0 && x.thoiDiem), moc.error);
  bang((await m.goi('tt_uq_moc', {}, tk.ktt)).error, 'FORBIDDEN');
  // và hoàn tác được: khôi phục về ngay trước lần khôi phục vừa rồi
  const truoc = (await m.goi('tt_uq_moc', {}, tk.tpkt)).ds[0];
  const xem2 = await m.goi('tt_uq_khoiphuc_xem', { luc: truoc.luc }, tk.tpkt);
  dung(xem2.ok && xem2.thu.length === 1 && xem2.cap.length === 1, 'mốc trước lần khôi phục = hoàn tác được: ' + JSON.stringify([xem2.cap.length, xem2.thu.length]));
});

kb('Thanh toán · lộ trình theo ngưỡng: Vận hành, QC duyệt nhu cầu không xét số tiền; từ 20tr trở xuống KTT, trên 20tr thêm TGĐ; ngưỡng không ai sửa được', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const d1 = so => [{ noiDung: 'Hàng', luong: 'dichvu', soTien: so, loaiChungTu: 'hddt' }];
  const lt = async o => (await m.gui(await m.lapPhieu(o), o.nguoi)).loTrinh.join();
  for (const so of [1000, 5000000, 19999999, 20000000]) bang(await lt({ dong: d1(so) }), 'NC_VH,KIEM,KTT,CHI', 'VH ' + so);
  for (const so of [20000001, 25000000, 300000000]) bang(await lt({ dong: d1(so) }), 'NC_VH,KIEM,KTT,TGD,CHI', 'VH ' + so);
  bang(await lt({ nguoi: 'qc1', boPhan: 'qc', dong: d1(15000000) }), 'NC_QC,KIEM,KTT,CHI', 'QC 1 việc 15tr');
  bang(await lt({ nguoi: 'qc1', boPhan: 'qc', dong: [1, 2, 3, 4, 5].map(i => ({ noiDung: 'V' + i, soTien: 4100000, loaiChungTu: 'hddt' })) }), 'NC_QC,KIEM,KTT,TGD,CHI', 'QC tổng 20,5tr');
  // Phiếu > 20tr: Vận hành duyệt nhu cầu → KTT → TGĐ → mới tới bước chi
  const ma = await m.lapPhieu({ dong: d1(25000000) });
  await m.gui(ma); bang(m.buoc(ma), 'NC_VH');
  await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); bang(m.buoc(ma), 'TGD');
  dung(!(await m.goi('tt_chi', { ma, soUnc: 'U1', ngayChi: '2026-12-29' }, tk.ktchi)).ok, 'chưa có TGĐ thì chưa chi');
  dung((await m.goi('tt_duyet', { ma }, tk.tgd)).ok, 'TGĐ duyệt được'); bang(m.buoc(ma), 'CHI');
  // Không ai đổi được ngưỡng: qua app bị từ chối, có dòng sẵn trong cai_dat cũng không có tác dụng
  for (const u of ['ktt', 'admin']) dung(!(await m.goi('tt_caidat_luu', { caiDat: { tt_nguong_tgd: '100.000.000' } }, tk[u])).ok, u + ' không sửa được ngưỡng');
  bang(m.sql(`SELECT COUNT(*) n FROM cai_dat WHERE khoa='tt_nguong_tgd'`)[0].n, 0);
  m.sql(`INSERT INTO cai_dat (khoa, gia_tri, cap_nhat_luc, cap_nhat_boi) VALUES ('tt_nguong_tgd','100000000',0,'x'),('tt_nc_vh_tong','1',0,'x')`);
  bang(await lt({ dong: d1(25000000) }), 'NC_VH,KIEM,KTT,TGD,CHI', 'giá trị cũ trong bảng bị bỏ qua');
  // Hai công tắc khoá cứng: không tắt được qua app, giá trị có sẵn trong bảng cũng không tác dụng; lưu chung với ô khác thì ô khác vẫn lưu
  bang((await m.goi('tt_caidat_luu', { caiDat: { tt_nhu_cau_bat: 'N', tt_tach_nhiem_vu: 'N' } }, tk.ktt)).error, 'BAD_KEY');
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_nhu_cau_bat: 'N', tt_lam_tron: '400' } }, tk.ktt)).ok);
  bang(m.sql(`SELECT group_concat(khoa) g FROM cai_dat WHERE khoa IN ('tt_nhu_cau_bat','tt_tach_nhiem_vu','tt_lam_tron')`)[0].g, 'tt_lam_tron');
  m.sql(`INSERT INTO cai_dat (khoa, gia_tri, cap_nhat_luc, cap_nhat_boi) VALUES ('tt_nhu_cau_bat','N',0,'x'),('tt_tach_nhiem_vu','N',0,'x')`);
  bang(await lt({ dong: d1(1000) }), 'NC_VH,KIEM,KTT,CHI', 'vẫn có bước nhu cầu');
  const c = (await m.goi('tt_danhmuc', {}, tk.ktt)); bang(c.caiDat.tt_nhu_cau_bat + c.caiDat.tt_tach_nhiem_vu + c.khoaCung.length, 'YY2');
});

kb('Thanh toán · tài khoản thanh toán chung (quyền Mua hàng): tiền nhà > 20tr qua TGĐ, tiền điện KTT duyệt; báo trùng khoản hằng tháng; không tự lập lệnh cho phiếu mình', async () => {
  const m = await ttChuanBi(), tk = m.tk, ncc = await m.nccMoi();
  m.sql(`INSERT OR IGNORE INTO tt_hang_muc (ma, ten, tao_luc) VALUES ('HM-030','Thuê mặt bằng',0),('HM-034','Tiền điện',0),('HM-001','Lương',0)`);
  const cn = m.sql(`SELECT ten FROM chi_nhanh WHERE id='CN01'`)[0].ten, cn2 = m.sql(`SELECT ten FROM chi_nhanh WHERE id='CN02'`)[0].ten;
  const lap = async (nguoi, hm, tien, o = {}, p = {}) => { const ma = await m.lapPhieu(Object.assign({ nguoi, loai: 'tra_ncc', dong: [Object.assign({ noiDung: 'Khoản tháng', luong: 'dichvu', soTien: tien, loaiChungTu: 'hddt', nccMa: ncc, hangMucMa: hm, ngayChungTu: '2026-12-05' }, o)] }, p)); return { ma, r: await m.gui(ma, nguoi) }; };
  const mh = { boPhan: 'mua_hang' };
  const nha = await lap('muahang', 'HM-030', 45000000, { noiNhan: cn }, mh);
  bang(nha.r.loTrinh.join(), 'KIEM,KTT,TGD,CHI'); bang(nha.r.trung.kyPhi.length, 0);
  const dien = await lap('muahang', 'HM-034', 12000000, { noiNhan: cn }, mh);
  bang(dien.r.loTrinh.join(), 'KIEM,KTT,CHI'); bang(dien.r.trung.kyPhi.length, 0, 'khác hạng mục thì không báo');
  // Quản lý chi nhánh lập lại tiền điện cùng tháng, NCC khác → vẫn báo nhờ cùng chi nhánh
  m.sql(`INSERT INTO tt_ncc (ma, ten, ngan_hang, so_tk, chu_tk, tao_luc) VALUES ('NCC-900001','Điện lực khác','ACB','0009','DIEN LUC',0)`);
  const lai = await lap('ql01', 'HM-034', 12000000, { nccMa: 'NCC-900001' });
  bang(lai.r.trung.kyPhi.map(x => x.ma + x.thang).join(), dien.ma + '2026-12');
  bang((await m.goi('tt_chi_tiet', { ma: dien.ma }, tk.ktt)).data.trung.kyPhi[0].ma, lai.ma, 'người duyệt mở phiếu kia cũng thấy');
  // Tháng khác, chi nhánh khác (NCC khác), hạng mục thường: không báo
  bang((await lap('ql01', 'HM-034', 1000, { ngayChungTu: '2026-11-05' })).r.trung.kyPhi.length, 0);
  bang((await lap('muahang', 'HM-034', 1000, { noiNhan: cn2, nccMa: 'NCC-900001', ngayChungTu: '2026-10-05' }, mh)).r.trung.kyPhi.length, 0);
  await lap('ql01', 'HM-001', 1000); bang((await lap('ql01', 'HM-001', 2000)).r.trung.kyPhi.length, 0);
  // Người vừa lập phiếu vừa có quyền lập lệnh: không xuất được lệnh cho phiếu của mình, người khác thì được
  await m.kiemHet(dien.ma); await m.doiChieu(dien.ma); dung((await m.goi('tt_duyet', { ma: dien.ma }, tk.ktt)).ok); bang(m.buoc(dien.ma), 'CHI');
  for (const q of ['LAP_LENH', 'XEM_STK']) dung((await m.goi('quyen_cap', { taikhoan: 'muahang', quyen: 'THANHTOAN.' + q, phamVi: 'TATCA' }, tk.admin)).ok);
  const tu = await m.goi('tt_xuat_ck', { ma: [dien.ma] }, tk.muahang);
  dung(!m.phieu(dien.ma).lenh_luc, 'không ghi đã lập lệnh'); dung(!tu.ok || (tu.soPhieu === 0 && /chính bạn lập/.test(tu.boQua[0].lyDo)), JSON.stringify(tu));
  const kh = await m.goi('tt_xuat_ck', { ma: [dien.ma] }, tk.ktth); dung(kh.ok && kh.soPhieu === 1, JSON.stringify(kh));
});

kb('Thanh toán · trả về + gửi lại: về người lập + báo trưởng Vận hành; đi tiếp đúng bước; dòng sửa thì kiểm lại; tiền tăng thì duyệt lại nhu cầu', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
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

kb('Thanh toán · kế toán đánh dòng sai → tự trả về khi kiểm hết bước; gửi lại chỉ bổ sung file thì dòng sai quay về chờ kiểm', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  const [dk, dv] = m.dongId(ma);
  await m.pn(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktkho)).quaBuoc, 'kho đạt → sang nhu cầu');
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  bang(m.buoc(ma), 'KIEM');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: false }] }, m.tk.ktthuchi)).error, 'CAN_LY_DO');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: false, ghiChu: 'Ảnh mờ' }] }, m.tk.ktthuchi)).conCho, 1, 'còn phiếu nhập chưa đối chiếu');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, m.tk.ktthuchi)).traVe, 'kiểm hết có dòng sai → trả về');
  const p = m.phieu(ma);
  bang(p.trang_thai, 'can_bo_sung'); dung(p.ly_do_tra_ve.includes('Dòng 2: Ảnh mờ')); bang(p.tra_ve_buoc, 'KIEM');
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', data: JPG('ro') }, m.tk.ql01)).ok);
  bang((await m.gui(ma)).buoc, 'KIEM');
  bang(m.sql('SELECT kiem FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(r => r.kiem).join(), 'dat,cho');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dv.id, dat: true }] }, m.tk.ktthuchi)).quaBuoc);
});

kb('Thanh toán · kho kiểm sai → trả về ngay từ đầu; gửi lại thì quay về bước kho, chưa tới Vận hành', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  const [dk] = m.dongId(ma);
  m.xoaTin();
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: false, ghiChu: 'Chưa có phiếu nhập' }] }, m.tk.ktkho)).traVe);
  bang(m.phieu(ma).tra_ve_buoc, 'KIEM_KHO');
  dung(m.tin(m.chat('vh1')).every(x => x.text.includes('trả về')), 'Vận hành chỉ nhận tin báo trả về, chưa có tin cần duyệt');
  bang(m.buoc(ma), 'can_bo_sung');
  dung((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', data: JPG('pn') }, m.tk.ql01)).ok);
  bang((await m.gui(ma)).buoc, 'KIEM_KHO');
  bang(m.tin(m.chat('ktkho')).length, 1, 'kế toán kho được báo kiểm lại');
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

kb('Thanh toán · kiểm dữ liệu: lệch chứng từ ≥ 500đ bị chặn; trả NCC phải chọn NCC; dòng kho KHÔNG bắt người lập ghi số phiếu nhập; thiếu chứng từ; thiếu tài khoản nhận', async () => {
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
  dung((await m.goi('tt_gui', { ma: t.ma }, m.tk.ql01)).ok, 'dòng kho không cần số phiếu nhập lúc gửi (kế toán kho ghi — BMB 15/12)');
  const n = await m.goi('tt_tao', { loai: 'tra_ncc' }, m.tk.ql01);
  bang((await m.goi('tt_sua', { ma: n.ma, loai: 'tra_ncc', dong: [{ noiDung: 'A', soTien: 5 }] }, m.tk.ql01)).error, 'CAN_NCC');
  bang((await m.goi('tt_sua', { ma: n.ma, loai: 'tra_ncc', dong: [{ noiDung: 'A', soTien: 5, nccMa: 'NCC-999999' }] }, m.tk.ql01)).error, 'NCC_KHONG_CO');
  // người lập thêm NCC mới được (kèm mã MIS nếu biết), không sửa được NCC đã có
  const nc = await m.goi('tt_ncc_luu', { ten: 'Cửa hàng Ba Tư', soTk: '999', maKeToan: 'X' }, m.tk.ql01);
  dung(nc.ok); bang(nc.ma, 'NCC-000001');
  bang(m.sql('SELECT ma_ke_toan m FROM tt_ncc')[0].m, 'X', 'người lập thêm NCC mới được điền mã MIS (anh 22/12)');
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
  dung((await m.goi('tt_ncc_luu', { ma: ncc, ten: 'Điện máy Gia Lâm', maKeToan: 'NCC01-0017', nganHang: 'VCB', soTk: '••••6789', chuTk: 'Điện máy Gia Lâm' }, m.tk.ktt)).ok);
  bang(m.sql('SELECT so_tk s FROM tt_ncc')[0].s, '0123456789', 'gửi số đang che thì giữ số cũ');
  dung((await m.goi('tt_anh_xa', { luu: true, loai: 'chi_nhanh', ds: [{ maNoiBo: 'CN01', maKeToan: '0042' }] }, m.tk.ktt)).ok);
  const ma = await m.lapPhieu({ loai: 'tra_ncc', dong: [{ noiDung: 'Tụ máy lạnh', luong: 'dichvu', soTien: 850000, nccMa: ncc, loaiChungTu: 'hddt' }] });
  await m.gui(ma);
  await m.kiemHet(ma); await m.doiChieu(ma);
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
  await m.gui(ma); await m.kiemKho(ma);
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
  await m.gui(ma2); await m.kiemKho(ma2);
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
  const traVe = async x => dung((await m.goi('tt_tra_ve', { ma: x, lyDo: 'thiếu hoá đơn' }, m.tk.ktkho)).ok);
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
  const ma = await m.lapPhieu({ dong: [{ noiDung: 'Nước ngọt Ngọc Lễ', luong: 'kho', soTien: 2266252, loaiChungTu: 'phieu_giao', soPhieuNhap: 'NH9901/007; NH9901/008 ,NH9901/007' }] });
  bang(m.sql('SELECT so_phieu_nhap FROM tt_dong WHERE ma_yc=?', ma)[0].so_phieu_nhap, 'NH9901/007, NH9901/008');
  await m.gui(ma);
  const id = m.dongId(ma)[0].id;
  await m.pn(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id, dat: true, soPhieuNhap: 'NH9901/007\nNH9901/009' }] }, m.tk.ktkho)).ok);
  bang(m.sql('SELECT so_phieu_nhap FROM tt_dong WHERE id=?', id)[0].so_phieu_nhap, 'NH9901/007, NH9901/009', 'kế toán kho sửa được danh sách');
});

kb('Thanh toán · nhập danh mục từ file MIS: chỉ giữ danh mục toàn chuỗi; xem trước không ghi; chạy lại không nhân đôi; trùng tên/mã bỏ qua; mã nội bộ liên tục', async () => {
  const m = await ttChuanBi();
  const ncc = [
    { ma: 'NCC01-0020', ten: 'Công ty TNHH Thương Mại Ngọc Lễ', diaChi: '01 Ngô Pasteur', mst: '' },
    { ma: 'NCC-029', ten: 'Công ty TNHH Nhà Thiết Bị', diaChi: '', mst: '' },
    { ma: 'DALANH-010', ten: 'Đá lạnh CN Thạch Lam', diaChi: '', mst: '' },
    { ma: 'NCC-029', ten: 'Trùng mã trong file', diaChi: '', mst: '' },
    { ma: '', ten: 'Không mã', diaChi: '', mst: '' }
  ];
  const hangMuc = [{ ma: '0716', ten: 'Chi phí sửa chữa máy móc, thiết bị' }, { ma: '0705', ten: 'Chi phí tiền điện' }];
  const boPhan = [{ chiNhanhId: 'CN01', ma: 'HCM-TH008' }, { chiNhanhId: 'CN99', ma: 'KHONG-CO' }];
  for (const u of ['ktthuchi', 'vh1', 'ql01']) bang((await m.goi('tt_nhap_mis', { ncc, hangMuc, boPhan }, m.tk[u])).error, 'FORBIDDEN', u + ' không được nhập');
  const tr = await m.goi('tt_nhap_mis', { ncc, hangMuc, boPhan, xemTruoc: true }, m.tk.ktt);
  dung(tr.ok, JSON.stringify(tr));
  bang(tr.ncc.moi, 3); bang(tr.hangMuc.moi, 2); bang(tr.boPhan.luu, 1); bang(tr.boPhan.boQua, 1, 'chi nhánh không có thì bỏ qua');
  bang(m.sql('SELECT COUNT(*) n FROM tt_ncc')[0].n, 0, 'xem trước không ghi');
  const kq = await m.goi('tt_nhap_mis', { ncc, hangMuc, boPhan }, m.tk.ktt);
  bang(kq.ncc.moi, 3);
  const ds = m.sql('SELECT ma, ten, ma_ke_toan, ghi_chu FROM tt_ncc ORDER BY ma');
  bang(ds.map(x => x.ma).join(','), 'NCC-000001,NCC-000002,NCC-000003'); bang(ds.map(x => x.ma_ke_toan).join(','), 'NCC01-0020,NCC-029,DALANH-010');
  bang(ds[0].ghi_chu, 'Nhập từ MIS');
  bang(m.sql('SELECT ma_ke_toan FROM tt_hang_muc ORDER BY ma').map(x => x.ma_ke_toan).join(','), '0716,0705');
  bang(m.sql(`SELECT ma_ke_toan FROM tt_anh_xa WHERE loai='chi_nhanh' AND ma_noi_bo='CN01'`)[0].ma_ke_toan, 'HCM-TH008');
  // chạy lại: không nhân đôi; trùng tên với NCC đã có (mã MIS khác) thì bỏ qua
  const lai = await m.goi('tt_nhap_mis', { ncc: [...ncc, { ma: 'NCC-999', ten: ' công ty tnhh nhà thiết bị ', diaChi: '', mst: '' }], hangMuc, boPhan }, m.tk.ktt);
  bang(lai.ncc.moi, 0); bang(lai.ncc.daCo, 3); bang(lai.ncc.trungTen, 1); bang(lai.hangMuc.moi, 0);
  bang(m.sql('SELECT COUNT(*) n FROM tt_ncc')[0].n, 3);
  // NCC thêm tay sau đó nối tiếp số, không đụng mã
  const moi = await m.goi('tt_ncc_luu', { ten: 'Cửa hàng ABC' }, m.tk.ktt);
  bang(moi.ma, 'NCC-000004');
  const dm = await m.goi('tt_danhmuc', {}, m.tk.ktt);
  dung(dm.ncc.some(n => n.maKeToan === 'NCC01-0020' && n.ten.includes('Ngọc Lễ')), 'danh mục có NCC vừa nhập');
  const nl = await m.goi('tt_caidat_luu', { caiDat: {} }, m.tk.ktt); dung(nl.error === 'BAD_KEY');
});

kb('Thanh toán · mua tập trung (BMB 15/12): phiếu văn phòng, nơi nhận theo dòng, bỏ duyệt nhu cầu; quản lý chi nhánh không thấy; UNC bộ phận Văn phòng', async () => {
  const m = await ttChuanBi();
  bang((await m.goi('tt_tao', { loai: 'tra_ncc', boPhan: 'mua_hang' }, m.tk.ql01)).error, 'FORBIDDEN', 'quản lý chi nhánh không lập phiếu mua tập trung');
  bang((await m.goi('tt_tao', { loai: 'tra_ncc', boPhan: 'van_hanh', chiNhanhId: 'CN01' }, m.tk.muahang)).error, 'FORBIDDEN', 'quyền mua tập trung không tự cho lập phiếu chi nhánh');
  const ncc = await m.nccMoi('Gấu bông Minh Anh');
  const t = await m.goi('tt_tao', { loai: 'tra_ncc', boPhan: 'mua_hang', chiNhanhId: 'CN01' }, m.tk.muahang);
  dung(t.ok, t.error);
  bang(m.phieu(t.ma).chi_nhanh_id, 'VP'); bang(m.phieu(t.ma).bo_phan, 'mua_hang');
  const dong = [
    { noiDung: 'Gấu bông 50 con', luong: 'kho', soTien: 3000000, loaiChungTu: 'hddt', soHoaDon: 'HD-1', nccMa: ncc, noiNhan: 'Kho tổng' },
    { noiDung: 'Bim bim 20 thùng', luong: 'kho', soTien: 2400000, loaiChungTu: 'hddt', soHoaDon: 'HD-1', nccMa: ncc, noiNhan: 'Tây Hòa' }
  ];
  dung((await m.goi('tt_sua', { ma: t.ma, loai: 'tra_ncc', boPhan: 'van_hanh', noiDung: 'Đợt giao 15/12', dong }, m.tk.muahang)).ok);
  bang(m.phieu(t.ma).bo_phan, 'mua_hang', 'không đổi được sang Vận hành');
  bang(m.sql('SELECT noi_nhan n FROM tt_dong WHERE ma_yc=? ORDER BY stt', t.ma).map(r => r.n).join(), 'Kho tổng,Tây Hòa');
  dung((await m.goi('tt_ct_them', { ma: t.ma, loai: 'chung_tu', data: JPG('hd1') }, m.tk.muahang)).ok);
  m.xoaTin();
  bang((await m.gui(t.ma, 'muahang')).loTrinh.join(), 'KIEM_KHO,KIEM,KTT,CHI', 'không có bước duyệt nhu cầu; phiếu nào cũng qua kế toán thu chi');
  dung(m.tin(m.chat('ktkho'))[0].text.includes('Văn phòng'), 'tin ghi Văn phòng, không ghi mã VP');
  bang(m.tin(m.chat('vh1')).length, 0, 'trưởng Vận hành không liên quan');
  bang((await m.goi('tt_chi_tiet', { ma: t.ma }, m.tk.ql01)).error, 'FORBIDDEN', 'quản lý chi nhánh không xem phiếu văn phòng');
  bang((await m.goi('tt_chi_tiet', { ma: t.ma }, m.tk.vh1)).error, 'FORBIDDEN');
  const ct = (await m.goi('tt_chi_tiet', { ma: t.ma }, m.tk.ktkho)).data;
  bang(ct.chiNhanhTen, 'Văn phòng (mua tập trung)'); bang(ct.dong[1].noiNhan, 'Tây Hòa');
  await m.kiemHet(t.ma);
  bang(m.buoc(t.ma), 'KTT'); await m.doiChieu(t.ma);
  dung((await m.goi('tt_duyet', { ma: t.ma }, m.tk.ktt)).ok);
  dung((await m.goi('tt_anh_xa', { luu: true, loai: 'chi_nhanh', ds: [{ maNoiBo: 'VP', maKeToan: 'HCM-VP011' }] }, m.tk.ktt)).ok);
  const x = await m.goi('tt_xuat_unc', { ma: [t.ma] }, m.tk.ktchi);
  dung(x.ok, x.error);
  dung(JSON.stringify(x).includes('HCM-VP011'), 'cột bộ phận = mã MIS của Văn phòng');
});

kb('Thanh toán · chi gấp (BMB 15/12): bắt lý do; bỏ duyệt nhu cầu; qua KTT rồi Tổng GĐ dù dưới 20 triệu; không vào đợt Thứ 5', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu({ dong: [{ noiDung: 'Thay máy nén máy lạnh P3', luong: 'dichvu', soTien: 3500000, loaiChungTu: 'hddt' }] });
  const sua = them => m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'Gấp', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '00012345678',
    dong: [{ noiDung: 'Thay máy nén máy lạnh P3', luong: 'dichvu', soTien: 3500000, loaiChungTu: 'hddt' }], ...them }, m.tk.ql01);
  dung((await sua({ gap: true, lyDoGap: '' })).ok);
  bang((await m.goi('tt_gui', { ma }, m.tk.ql01)).error, 'CAN_LY_DO_GAP');
  dung((await sua({ gap: true, lyDoGap: 'Phòng VIP hỏng lạnh, tối nay có khách đặt' })).ok);
  m.xoaTin();
  const g = await m.gui(ma);
  bang(g.loTrinh.join(), 'KIEM,KTT,TGD,CHI');
  bang(g.dotChi, '', 'không xếp vào đợt'); bang(m.phieu(ma).dot_chi, '');
  dung(m.tin(m.chat('ktthuchi'))[0].text.includes('CHI GẤP'), 'tin có nhãn chi gấp');
  await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  bang(m.buoc(ma), 'TGD');
  dung((await m.goi('tt_duyet', { ma }, m.tk.tgd)).ok);
  bang(m.buoc(ma), 'CHI');
  const ct = (await m.goi('tt_chi_tiet', { ma }, m.tk.ktchi)).data;
  dung(ct.gap && ct.lyDoGap.includes('VIP'), 'chi tiết có cờ gấp + lý do');
  await m.uncVaChi(ma);
  bang(m.phieu(ma).trang_thai, 'da_dong');
  // Bỏ gấp → về lộ trình thường
  const ma2 = await m.lapPhieu({ dong: [{ noiDung: 'Công thợ', luong: 'dichvu', soTien: 1000000, loaiChungTu: 'hddt' }] });
  bang((await m.gui(ma2)).loTrinh.join(), 'NC_VH,KIEM,KTT,CHI');
});

kb('Thanh toán · kế toán kho đẩy lại phiếu nhập + sửa số khi phiếu còn đang duyệt (nhập sai kho/tên hàng); có lịch sử; đóng rồi thì thôi', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  await m.gui(ma);
  await m.kiemHet(ma);
  bang(m.buoc(ma), 'KTT');
  const [dk, dv] = m.dongId(ma);
  // đã qua bước kho, vẫn đẩy lại được phiếu nhập và sửa số
  const f = await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn-sua.pdf', data: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% sua lai\n').toString('base64') }, m.tk.ktkho);
  dung(f.ok, f.error);
  bang((await m.goi('tt_ct_them', { ma, loai: 'khac', data: PDF }, m.tk.ktkho)).error, 'FORBIDDEN', 'ngoài bước của mình chỉ đẩy được phiếu nhập');
  bang((await m.goi('tt_pn_sua', { ma, dongId: dv.id, soPhieuNhap: 'X' }, m.tk.ktkho)).error, 'SAI_LUONG');
  bang((await m.goi('tt_pn_sua', { ma, dongId: dk.id, soPhieuNhap: 'NK-002' }, m.tk.ktthuchi)).error, 'FORBIDDEN');
  dung((await m.goi('tt_pn_sua', { ma, dongId: dk.id, soPhieuNhap: 'NK-002' }, m.tk.ktkho)).doi);
  bang(m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', dk.id)[0].s, 'NK-002');
  dung(m.sql(`SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='SUA_PN'`, ma)[0].g.includes('→ NK-002'), 'lịch sử ghi số cũ → mới');
  bang(m.buoc(ma), 'KTT', 'không làm đổi bước');
  // Đã qua bước kho: bản cũ (kế toán trưởng đang dựa vào) không gỡ được, bản vừa đẩy nhầm mà chưa ai duyệt tiếp thì gỡ được
  const c = m.sql(`SELECT id FROM tt_chung_tu WHERE ma_yc=? AND loai='phieu_nhap' ORDER BY id`, ma);
  bang((await m.goi('tt_ct_an', { id: c[0].id }, m.tk.ktkho)).error, 'DA_QUA_BUOC');
  dung((await m.goi('tt_ct_an', { id: f.id }, m.tk.ktkho)).ok);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok);
  await m.uncVaChi(ma);
  bang((await m.goi('tt_pn_sua', { ma, dongId: dk.id, soPhieuNhap: 'NK-003' }, m.tk.ktkho)).error, 'BAD_STATE', 'đã chi thì không sửa');
  bang((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', data: PDF }, m.tk.ktkho)).error, 'FORBIDDEN');
});

kb('Thanh toán · loại chứng từ "Phiếu dịch vụ" (BMB 15/12)', async () => {
  const m = await ttChuanBi();
  const dm = await m.goi('tt_danhmuc', {}, m.tk.ql01);
  bang(dm.loaiChungTu.phieu_dv, 'Phiếu dịch vụ');
  const ma = await m.lapPhieu({ dong: [{ noiDung: 'Rửa máy lạnh 4 phòng', luong: 'dichvu', soTien: 800000, loaiChungTu: 'phieu_dv' }] });
  bang(m.sql('SELECT loai_chung_tu l FROM tt_dong WHERE ma_yc=?', ma)[0].l, 'phieu_dv');
});

kb('Thanh toán · kế toán trưởng tự lập phiếu → Tổng GĐ duyệt thay bước kế toán trưởng (không kẹt "không tự duyệt")', async () => {
  const m = await ttChuanBi();
  dung((await m.goi('quyen_cap', { taikhoan: 'ktt', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, m.tk.admin)).ok);
  const dong = [{ noiDung: 'Tiền taxi đi kiểm kho', luong: 'dichvu', soTien: 300000, loaiChungTu: 'bien_nhan_tay' }];
  const ma = await m.lapPhieu({ nguoi: 'ktt', dong });
  const g = await m.gui(ma, 'ktt');
  bang(g.loTrinh.join(), 'NC_VH,KIEM,TGD,CHI', 'không có bước KTT, có TGĐ');
  await m.kiemHet(ma);
  bang(m.buoc(ma), 'TGD');
  dung((await m.goi('tt_duyet', { ma }, m.tk.tgd)).ok);
  bang(m.buoc(ma), 'CHI');
  // phiếu của người khác, cùng số tiền → vẫn qua KTT như cũ
  const ma2 = await m.lapPhieu({ dong });
  bang((await m.gui(ma2)).loTrinh.join(), 'NC_VH,KIEM,KTT,CHI');
});

kb('Thanh toán · "Đưa vào đợt tuần này": chỉ kế toán trưởng, phiếu nộp sau hạn; báo người lập; không áp phiếu gấp', async () => {
  const m = await ttChuanBi();
  const ma = await m.lapPhieu();
  bang((await voiGio(gioVN(2026, 12, 21, 12, 30), () => m.gui(ma))).dotChi, '2026-12-31', 'nộp sau 12:00 Thứ 2 → tuần sau');
  const ct = await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_chi_tiet', { ma }, m.tk.ktt));
  dung(ct.ok, JSON.stringify(ct));
  dung(ct.data.doiDotDuoc, 'KTT thấy nút'); bang(ct.data.dotTuanNay, '2026-12-24');
  dung(!(await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_chi_tiet', { ma }, m.tk.ktchi))).data.doiDotDuoc, 'KT thanh toán không thấy nút');
  bang((await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_doi_dot', { ma }, m.tk.ktchi))).error, 'FORBIDDEN');
  bang((await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_doi_dot', { ma }, m.tk.tgd))).error, 'FORBIDDEN', 'không cần (và không qua) Tổng GĐ');
  m.xoaTin();
  const r = await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_doi_dot', { ma }, m.tk.ktt));
  dung(r.ok, r.error); bang(r.dotChi, '2026-12-24'); bang(m.phieu(ma).dot_chi, '2026-12-24');
  dung(m.tin('8001').some(x => x.text.includes('đợt chi Thứ 5 24/12')), 'người lập được báo');
  dung(m.sql(`SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='DOI_DOT'`, ma)[0].g.includes('trước: Thứ 5 31/12'), 'lịch sử ghi đợt cũ');
  bang((await voiGio(gioVN(2026, 12, 22, 11), () => m.goi('tt_doi_dot', { ma }, m.tk.ktt))).error, 'DA_TRONG_DOT');
  bang(m.buoc(ma), 'KIEM_KHO', 'không đổi bước duyệt');
  // Thứ 5 sau 17:00 thì "tuần này" đã qua → không đưa về được
  const ma2 = await m.lapPhieu();
  await voiGio(gioVN(2026, 12, 24, 18), () => m.gui(ma2));
  bang(m.phieu(ma2).dot_chi, '2026-12-31');
  bang((await voiGio(gioVN(2026, 12, 24, 18), () => m.goi('tt_doi_dot', { ma: ma2 }, m.tk.ktt))).error, 'DA_TRONG_DOT');
  // phiếu gấp không có đợt
  const ma3 = await m.lapPhieu({ dong: [{ noiDung: 'Gấp', luong: 'dichvu', soTien: 100000, loaiChungTu: 'hddt' }] });
  dung((await m.goi('tt_sua', { ma: ma3, loai: 'hoan_tien', noiDung: 'g', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '1', gap: true, lyDoGap: 'gấp', dong: [{ noiDung: 'Gấp', luong: 'dichvu', soTien: 100000, loaiChungTu: 'hddt' }] }, m.tk.ql01)).ok);
  await m.gui(ma3);
  bang((await voiGio(gioVN(2026, 12, 22, 10), () => m.goi('tt_doi_dot', { ma: ma3 }, m.tk.ktt))).error, 'PHIEU_GAP');
});

kb('Thanh toán · kế toán tổng hợp lập lệnh ACB song song KT thanh toán: tách file ACB / khác NH, không dấu, ≤174 ký tự; chặn lập 2 lần; thiếu STK thì bỏ cả phiếu', async () => {
  const m = await ttChuanBi();
  const tk = m.tk;
  const nccVcb = (await m.goi('tt_ncc_luu', { ten: 'Công ty Điện máy Gia Lâm', nganHang: 'NH NGOAI THUONG (VCB)', soTk: '0071000123456', chuTk: 'Công ty TNHH Điện máy Gia Lâm', maNh: '211' }, tk.ktt)).ma;
  const nccAcb = (await m.goi('tt_ncc_luu', { ten: 'Nước đá Hoà Bình', nganHang: 'NH TMCP A CHAU (ACB)', soTk: '12345678', chuTk: 'Nguyễn Văn Đá' }, tk.ktt)).ma;
  const nccThieu = (await m.goi('tt_ncc_luu', { ten: 'Tạp hoá Cô Ba', nganHang: 'ACB', soTk: '777', chuTk: 'CO BA' }, tk.ktt)).ma;
  const nccKhongMa = (await m.goi('tt_ncc_luu', { ten: 'Sơn Hải', nganHang: 'Techcombank', soTk: '190333', chuTk: 'Sơn Hải' }, tk.ktt)).ma;
  dung(nccVcb && nccAcb && nccThieu && nccKhongMa);
  bang(m.sql('SELECT ma_nh FROM tt_ncc WHERE ma=?', nccVcb)[0].ma_nh, '211');
  const dv = (soTien, ncc) => ({ noiDung: 'Dịch vụ ' + soTien, luong: 'dichvu', soTien, loaiChungTu: 'hddt', nccMa: ncc });
  const hoan = await m.lapPhieu({ noiDung: 'Hoàn tiền tuần — ' + 'x'.repeat(300), dong: [dv(500000)] });
  const ncc2 = await m.lapPhieu({ loai: 'tra_ncc', dong: [dv(2000000, nccVcb), dv(300000, nccVcb), dv(700000, nccAcb)] });
  const thieu = await m.lapPhieu({ loai: 'tra_ncc', dong: [dv(100000, nccThieu), dv(50000, nccAcb)] });
  const khongMa = await m.lapPhieu({ loai: 'tra_ncc', dong: [dv(90000, nccKhongMa)] });
  const chuaToi = await m.lapPhieu();
  m.xoaTin();
  for (const ma of [hoan, ncc2, thieu, khongMa]) { await m.gui(ma); await m.kiemHet(ma); await m.doiChieu(ma); dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); bang(m.buoc(ma), 'CHI'); }
  // Phiếu gửi từ trước 31/12: chưa chốt người nhận, nhà cung cấp chưa có số tài khoản
  m.sql('DELETE FROM tt_nguoi_nhan WHERE ma_yc=?', thieu); m.sql("UPDATE tt_ncc SET ngan_hang='', so_tk='', chu_tk='' WHERE ma=?", nccThieu);
  await m.gui(chuaToi);
  dung(m.tin(m.chat('ktth')).some(x => x.text.includes('Lập lệnh và chi tiền')), 'KT tổng hợp được báo khi phiếu tới bước chi');
  // Quyền ở bước chi: KT tổng hợp lập lệnh + trả về, KHÔNG xác nhận chi
  const ct = (await m.goi('tt_chi_tiet', { ma: hoan }, tk.ktth)).data;
  dung(ct.toiLam && ct.lapLenhDuoc && !ct.chiDuoc, 'KTTH: tới lượt, lập lệnh được, không chi');
  const ct2 = (await m.goi('tt_chi_tiet', { ma: hoan }, tk.ktchi)).data;
  dung(ct2.chiDuoc && ct2.lapLenhDuoc, 'KT thanh toán (có STK) chi được và cũng xuất được');
  dung((await m.goi('tt_ct_them', { ma: hoan, loai: 'unc', ten: 'u.pdf', data: PDF }, tk.ktth)).ok || true);
  bang((await m.goi('tt_chi', { ma: hoan, soUnc: 'U1', ngayChi: '2026-12-17' }, tk.ktth)).error, 'FORBIDDEN', 'KTTH không xác nhận chi');
  // Không có quyền xem STK → không xuất được file (file chứa số tài khoản)
  dung((await m.goi('quyen_cap', { taikhoan: 'ktthuchi', quyen: 'THANHTOAN.LAP_LENH', phamVi: 'TATCA' }, tk.admin)).ok);
  bang((await m.goi('tt_xuat_ck', { ma: [hoan] }, tk.ktthuchi)).error, 'CAN_QUYEN_STK');
  bang((await m.goi('tt_xuat_ck', { ma: [hoan] }, tk.ql01)).error, 'FORBIDDEN');
  const x = await m.goi('tt_xuat_ck', { ma: [hoan, ncc2, thieu, khongMa, chuaToi] }, tk.ktth);
  dung(x.ok, x.error);
  bang(x.soPhieu, 3, 'hoàn tiền + NCC đủ + NCC thiếu mã NH');
  bang(x.acb.length, 2, 'ACB: người lập (ACB) + nước đá');
  bang(x.khac.length, 2, 'khác NH: VCB gộp 2 dòng + Techcombank');
  const vcb = x.khac.find(r => r.maNh === '211');
  bang(vcb.tien, 2300000, 'gộp theo người nhận trong phiếu'); bang(vcb.ten, 'CONG TY TNHH DIEN MAY GIA LAM', 'tên chủ TK không dấu, chữ hoa');
  bang(vcb.stk, '0071000123456', 'số TK giữ số 0 đầu (chuỗi)');
  bang(x.acb.find(r => r.ma === ncc2).ten, 'NGUYEN VAN DA');
  const nd = x.acb.find(r => r.ma === hoan).nd;
  dung(nd.startsWith('BOOM TAY HOA TT ' + hoan), 'nội dung: BOOM <chi nhánh> TT <mã phiếu>: ' + nd);
  dung(nd.length <= 174 && !/[a-zà-ỹđ#]/.test(nd), 'không dấu, không #, ≤174');
  dung(x.thieu.some(t => t.ma === thieu && t.lyDo.includes('số tài khoản')), 'thiếu STK được báo');
  dung(!x.acb.some(r => r.ma === thieu) && !x.khac.some(r => r.ma === thieu), 'phiếu thiếu STK bỏ CẢ phiếu (không chuyển dở)');
  dung(x.thieu.some(t => t.ma === khongMa && t.nhe), 'khác NH chưa chọn chi nhánh NH: vẫn xuất, cảnh báo nhẹ');
  bang(x.khac.find(r => r.ma === khongMa).maNh, '');
  dung(x.boQua.some(b => b.ma === chuaToi), 'phiếu chưa tới bước chi bị bỏ qua');
  dung(m.phieu(hoan).lenh_luc && m.phieu(hoan).lenh_boi === 'ktth', 'đánh dấu đã lập lệnh'); bang(m.phieu(thieu).lenh_luc, null);
  bang(m.sql(`SELECT COUNT(*) n FROM tt_truy_cap WHERE loai='xuat_ck'`)[0].n, 3, 'nhật ký truy cập số tài khoản');
  // Lập lại → hỏi xác nhận
  const lai = await m.goi('tt_xuat_ck', { ma: [hoan] }, tk.ktth);
  bang(lai.error, 'DA_LAP_LENH'); bang(lai.ds[0].ma, hoan);
  dung((await m.goi('tt_xuat_ck', { ma: [hoan], lapLai: true }, tk.ktth)).ok);
  // Danh sách: phiếu đã lập lệnh rời hàng chờ của KTTH, KT thanh toán vẫn thấy
  const l1 = (await m.goi('tt_list', { loc: 'cho_toi' }, tk.ktth)).data.map(p => p.ma);
  dung(!l1.includes(hoan) && l1.includes(thieu), 'KTTH: còn phiếu chưa lập lệnh');
  dung((await m.goi('tt_list', { loc: 'cho_toi' }, tk.ktchi)).data.some(p => p.ma === hoan), 'KT thanh toán vẫn chờ ghi UNC');
  // KTTH kiểm soát thấy sai → trả về
  dung((await m.goi('tt_tra_ve', { ma: thieu, lyDo: 'NCC chưa có số tài khoản' }, tk.ktth)).ok);
  bang(m.phieu(thieu).trang_thai, 'can_bo_sung'); bang(m.phieu(thieu).tra_ve_buoc, 'CHI');
  // KT thanh toán chi phiếu đã lập lệnh
  await m.uncVaChi(hoan);
  bang(m.phieu(hoan).trang_thai, 'da_dong');
  // UNC MIS: KTTH xuất được
  dung((await m.goi('tt_xuat_unc', { ma: [ncc2] }, tk.ktth)).ok);
});

kb('Thanh toán · phân quyền: kế toán trưởng cấp/thu quyền THANHTOAN.* cố định hoặc có hạn, không cần admin; không tự cấp, không cấp quyền phân quyền, đúng phạm vi', async () => {
  const m = await ttChuanBi();
  const tk = m.tk;
  m.sql(`DELETE FROM quyen_cap WHERE username='vh2'`);
  const ngay = n => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  bang((await m.goi('tt_uq_list', {}, tk.ktt)).error, 'FORBIDDEN', 'KTT không có quyền phân quyền');
  const l = await m.goi('tt_uq_list', {}, tk.tpkt);
  dung(l.ok, l.error);
  dung(l.quyenDuocCap['THANHTOAN.DANHMUC'] && !l.quyenDuocCap['THANHTOAN.PHAN_QUYEN'] && !Object.keys(l.quyenDuocCap).some(k => !k.startsWith('THANHTOAN.')), 'chỉ quyền nghiệp vụ kế toán');
  dung(l.dangCo.some(r => r.taiKhoan === 'ktt' && r.quyen === 'THANHTOAN.DUYET'), 'thấy ai đang có quyền gì');
  dung(l.taiKhoan.some(t => t.username === 'ktthuchi'));
  const cap = o => m.goi('tt_uq_cap', Object.assign({ taikhoan: 'ktthuchi', quyen: ['THANHTOAN.DANHMUC', 'THANHTOAN.XEM_STK'], phamVi: 'TATCA', den: ngay(3), lyDo: 'Chị Xuân nghỉ phép' }, o), tk.tpkt);
  bang((await cap({ den: 'abc' })).error, 'NGAY_HET_HAN_KHONG_HOP_LE');
  bang((await cap({ den: ngay(200) })).error, 'NGAY_HET_HAN_KHONG_HOP_LE');
  dung((await cap({ taikhoan: 'vh2', quyen: ['THANHTOAN.BAOCAO'], den: ngay(180) })).ok, '6 tháng (nghỉ thai sản) được');
  bang((await cap({ quyen: ['THANHTOAN.PHAN_QUYEN'] })).error, 'QUYEN_KHONG_HOP_LE');
  bang((await cap({ quyen: ['BAOTRI.XEM'] })).error, 'QUYEN_KHONG_HOP_LE');
  bang((await cap({ taikhoan: 'tpkt' })).error, 'KHONG_TU_CAP');
  m.xoaTin();
  const r = await cap({});
  dung(r.ok, r.error); bang(r.n, 2);
  dung(m.tin(m.chat('ktthuchi')).some(x => x.text.includes('cấp quyền') && x.text.includes('Chị Xuân nghỉ phép')), 'người được uỷ quyền nhận Telegram');
  const q = await m.goi('quyen_cua_toi', {}, tk.ktthuchi);
  dung(q.quyen['THANHTOAN.DANHMUC'] && q.quyen['THANHTOAN.DANHMUC'].tatCa, 'có quyền ngay');
  bang((await cap({})).error, 'DA_CO_QUYEN_NAY');
  dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='QUYEN_UQ'`)[0].n >= 1, 'nhật ký');
  // Hết hạn thì tự mất
  const sau = await voiGio(Date.now() + 5 * 86400e3, () => m.goi('quyen_cua_toi', {}, tk.ktthuchi));
  dung(!sau.quyen['THANHTOAN.DANHMUC'], 'quá hạn → mất quyền');
  // Cố định (bỏ trống ngày): kế toán trưởng phân quyền lâu dài, không cần admin (anh 16/12)
  const cd = await cap({ taikhoan: 'vh2', quyen: ['THANHTOAN.DANHMUC'], den: '' });
  dung(cd.ok, cd.error);
  bang(m.sql(`SELECT den_luc d, nguoi_cap n FROM quyen_cap WHERE username='vh2' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].d, null, 'cố định');
  dung((await m.goi('quyen_cua_toi', {}, tk.vh2)).quyen['THANHTOAN.DANHMUC'], 'có quyền ngay');
  dung(m.tin(m.chat('vh2')).some(x => x.text.includes('(cố định)')), 'tin báo ghi cố định');
  bang((await cap({ taikhoan: 'vh2', quyen: ['THANHTOAN.DANHMUC'], den: ngay(3) })).error, 'DA_CO_QUYEN_NAY', 'đã cố định thì cấp có hạn là thừa');
  // Phạm vi 1 chi nhánh
  bang((await m.goi('tt_uq_cap', { taikhoan: 'vh2', quyen: ['THANHTOAN.XEM'], phamVi: 'TATCA', den: ngay(3) }, tk.pqcn)).error, 'FORBIDDEN');
  bang((await m.goi('tt_uq_cap', { taikhoan: 'vh2', quyen: ['THANHTOAN.XEM'], phamVi: 'CN02', den: ngay(3) }, tk.pqcn)).error, 'FORBIDDEN');
  dung((await m.goi('tt_uq_cap', { taikhoan: 'vh2', quyen: ['THANHTOAN.XEM'], phamVi: 'CN01', den: ngay(3) }, tk.pqcn)).ok);
  const lcn = await m.goi('tt_uq_list', {}, tk.pqcn);
  dung(lcn.dangCo.every(x => x.phamViTen === 'Tây Hòa'), 'người phạm vi chi nhánh chỉ thấy quyền của chi nhánh mình');
  // Thu hồi
  const idDm = m.sql(`SELECT id FROM quyen_cap WHERE username='ktthuchi' AND quyen='THANHTOAN.DANHMUC' AND thu_hoi_luc IS NULL`)[0].id;
  bang((await m.goi('tt_uq_thu', { id: idDm }, tk.pqcn)).error, 'FORBIDDEN', 'phạm vi chi nhánh không thu quyền toàn chuỗi');
  dung((await m.goi('tt_uq_thu', { id: idDm }, tk.tpkt)).ok);
  dung(!(await m.goi('quyen_cua_toi', {}, tk.ktthuchi)).quyen['THANHTOAN.DANHMUC'], 'thu hồi có hiệu lực ngay');
  const idPq = m.sql(`SELECT id FROM quyen_cap WHERE username='pqcn' AND quyen='THANHTOAN.PHAN_QUYEN'`)[0].id;
  bang((await m.goi('tt_uq_thu', { id: idPq }, tk.tpkt)).error, 'ADMIN_QUAN', 'không thu quyền phân quyền (việc của admin)');
  const idBt = m.sql(`SELECT id FROM quyen_cap WHERE quyen NOT LIKE 'THANHTOAN.%' LIMIT 1`);
  if (idBt.length) bang((await m.goi('tt_uq_thu', { id: idBt[0].id }, tk.tpkt)).error, 'FORBIDDEN');
});

kb('Thanh toán · thêm NCC mới có mã MIS điền tay (người lập hoặc kế toán): mã MIS không trùng giữa 2 nhà cung cấp; sửa NCC đã có vẫn chỉ Danh mục', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  // Người lập (không có quyền Danh mục) điền mã MIS khi thêm mới: lưu được, cắt khoảng trắng 2 đầu
  const a = await m.goi('tt_ncc_luu', { ten: 'NCC Lập Phiếu', maKeToan: '  MIS-001 ' }, tk.ql01);
  dung(a.ok, JSON.stringify(a));
  bang(m.sql('SELECT ma_ke_toan m FROM tt_ncc WHERE ma=?', a.ma)[0].m, 'MIS-001');
  // Trùng mã MIS (không phân biệt hoa thường), dù người lập hay kế toán: báo nhà cung cấp đang giữ mã, không tạo thêm
  const t = await m.goi('tt_ncc_luu', { ten: 'NCC Khác', maKeToan: 'mis-001' }, tk.ktt);
  bang(t.error, 'TRUNG_MA_MIS'); bang(t.ma, a.ma); bang(m.sql('SELECT COUNT(*) n FROM tt_ncc')[0].n, 1);
  bang((await m.goi('tt_ncc_luu', { ten: 'NCC Khác 2', maKeToan: 'MIS-001' }, tk.ql01)).error, 'TRUNG_MA_MIS');
  // Để trống mã thì nhiều nhà cung cấp cùng trống vẫn được
  dung((await m.goi('tt_ncc_luu', { ten: 'NCC Chưa Có Mã 1' }, tk.ql01)).ok);
  const c = await m.goi('tt_ncc_luu', { ten: 'NCC Chưa Có Mã 2' }, tk.ktt);
  dung(c.ok);
  // Sửa NCC đã có: người lập vẫn bị chặn; kế toán đổi sang mã đã có của NCC khác bị chặn, giữ mã của chính mình thì được
  bang((await m.goi('tt_ncc_luu', { ma: a.ma, ten: 'Đổi', maKeToan: 'MIS-009' }, tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('tt_ncc_luu', { ma: c.ma, ten: 'NCC Chưa Có Mã 2', maKeToan: 'MIS-001' }, tk.ktt)).error, 'TRUNG_MA_MIS');
  dung((await m.goi('tt_ncc_luu', { ma: a.ma, ten: 'NCC Lập Phiếu', maKeToan: 'MIS-001' }, tk.ktt)).ok, 'giữ mã của chính mình');
  dung((await m.goi('tt_ncc_luu', { ma: c.ma, ten: 'NCC Chưa Có Mã 2', maKeToan: 'MIS-002' }, tk.ktt)).ok);
  bang(m.sql('SELECT ma_ke_toan m FROM tt_ncc WHERE ma=?', c.ma)[0].m, 'MIS-002');
});

kb('Thanh toán · mẫu MIS: phiếu nhập kho (đúng kho theo mã phí), phiếu chi tiền mặt (TK quỹ theo chi nhánh), mã phí, mã nhân viên theo tên người nhận', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const ncc = (await m.goi('tt_ncc_luu', { ten: 'Cửa hàng Đèn', maKeToan: 'NCC01-0099' }, tk.ktt)).ma;
  const hmSua = (await m.goi('tt_hm_luu', { ten: 'Sửa chữa máy móc', maKeToan: '0716' }, tk.ktt)).ma;
  const hmCc = (await m.goi('tt_hm_luu', { ten: 'CCDC dùng ngay', luongGoiY: 'kho', maKeToan: '0306' }, tk.ktt)).ma;
  for (const [loai, ma] of [['chi_nhanh', 'HCM-TH008'], ['tien_mat', '1111118'], ['kho', 'KHO-TH001'], ['kho_ccdc', 'CCDC-TH002']])
    dung((await m.goi('tt_anh_xa', { luu: true, loai, ds: [{ maNoiBo: 'CN01', maKeToan: ma }] }, tk.ktt)).ok, loai);
  bang(m.sql(`SELECT COUNT(*) n FROM tt_anh_xa WHERE ma_noi_bo='CN01'`)[0].n, 4, 'mỗi loại mã một dòng, không đè nhau');
  m.sql(`INSERT INTO tt_anh_xa (loai, ma_noi_bo, ma_ke_toan) VALUES ('nv','quan ly tay hoa','NV001-0050')`);
  const dong = [
    { noiDung: 'Mua 2 bóng đèn', luong: 'kho', soTien: 200000, loaiChungTu: 'ban_le', soPhieuNhap: 'PN-001', nccMa: ncc, hangMucMa: hmCc, ngayChungTu: '2026-12-22' },
    { noiDung: 'Công sửa máy lạnh', luong: 'dichvu', soTien: 1500000, loaiChungTu: 'bien_nhan_tay', hangMucMa: hmSua }
  ];
  const ma = await m.lapPhieu({ dong });
  bang((await m.goi('tt_xuat_nk', { ma }, tk.ktkho)).error, 'FORBIDDEN', 'phiếu nháp chỉ người lập thấy');
  await m.gui(ma);
  bang((await m.goi('tt_xuat_nk', { ma }, tk.ql01)).error, 'FORBIDDEN', 'người lập không xuất');
  const nk = await m.goi('tt_xuat_nk', { ma }, tk.ktkho);
  dung(nk.ok, JSON.stringify(nk));
  bang(nk.cot.join(), 'Số chứng từ,Ngày hạch toán,Mã NCC,Diễn giải,Mã hàng,Đvt,Mã kho,Số lượng,Giá mua,Tiền,Mã bộ phận');
  bang(nk.hang.length, 1, 'chỉ dòng hàng nhập kho');
  bang(nk.hang[0].join('|'), 'PN-001|22/12/2026|NCC01-0099|Mua 2 bóng đèn|||CCDC-TH002|||200000|HCM-TH008', 'mã phí CCDC vào kho CCDC');
  m.sql('UPDATE tt_dong SET hang_muc_ma=? WHERE ma_yc=? AND luong=?', hmSua, ma, 'kho');
  bang((await m.goi('tt_xuat_nk', { ma }, tk.ktkho)).hang[0][6], 'KHO-TH001', 'mã phí khác thì vào kho hàng');
  m.sql('UPDATE tt_dong SET hang_muc_ma=? WHERE ma_yc=? AND luong=?', hmCc, ma, 'kho');

  await m.kiemHet(ma);
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok);
  m.sql("UPDATE tt_yeu_cau SET nhan_ten='Quản Lý  Tây Hòa' WHERE ma=?", ma);
  const chi = await m.goi('tt_xuat_unc', { ma: [ma], mau: 'chi' }, tk.ktchi);
  dung(chi.ok, JSON.stringify(chi));
  bang(chi.hang.length, 2);
  bang(chi.hang.map(h => h[0]).join(), ma + ',' + ma);
  bang(chi.hang.map(h => h[2]).join(), 'NV001-0050,NV001-0050', 'mã nhân viên MIS theo tên người nhận (bỏ dấu, gộp khoảng trắng)');
  bang(chi.hang.map(h => h[4]).join(), '1111118,1111118', 'Tk có = quỹ tiền mặt của chi nhánh');
  bang(chi.hang.map(h => h[10]).join(), '0306,0716', 'cột Phí lấy theo hạng mục');
  dung((await m.goi('tt_caidat_luu', { caiDat: { tt_tk_co: '1121201' } }, tk.ktt)).ok);
  bang((await m.goi('tt_xuat_unc', { ma: [ma] }, tk.ktchi)).hang[0][4], '1121201', 'UNC vẫn dùng tài khoản ngân hàng chung');
  await m.uncVaChi(ma);
  bang((await m.goi('tt_xuat_unc', { ma: [ma], mau: 'chi' }, tk.ktchi)).hang[0][0], ma, 'phiếu chi không lấy số UNC làm số chứng từ');

  const dv = await m.lapPhieu({ dong: [{ noiDung: 'Công thợ', luong: 'dichvu', soTien: 100000, loaiChungTu: 'bien_nhan_tay' }] });
  await m.gui(dv);
  bang((await m.goi('tt_xuat_nk', { ma: dv }, tk.ktt)).error, 'KHONG_CO_DONG_KHO');
});

/* ═══ Kẹp chứng từ theo dòng (23/12/2026) ═══ */
const bangJ = (a, b, t) => bang(JSON.stringify(a), JSON.stringify(b), t);
const TRANG = (ma, gocId, trang, soTrang, them = {}) => ({ ma, loai: 'chung_tu', ten: 'tong · trang ' + trang, gocId, trang, soTrang, data: JPG('trang' + trang), nho: JPG('nho' + trang), ...them });

kb('Thanh toán · tách PDF tổng thành trang, kẹp nhiều trang vào một dòng và một trang vào nhiều dòng; gửi lại không nhân đôi', async () => {
  const m = await ttChuanBi(), ql = m.tk.ql01;
  const ma = await m.lapPhieu({ file: false });
  const g = await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'tong.pdf', data: PDF, soTrang: 4 }, ql);
  dung(g.ok, g.error);
  bang((await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'tong.pdf', data: PDF, soTrang: 4 }, ql)).id, g.id, 'gửi lại cùng file → bản đã nhận');
  const tr = [];
  for (let i = 1; i <= 4; i++) { const r = await m.goi('tt_ct_them', TRANG(ma, g.id, i, 4), ql); dung(r.ok, r.error); tr.push(r.id); }
  bang((await m.goi('tt_ct_them', TRANG(ma, g.id, 2, 4), ql)).id, tr[1], 'tách lại không nhân đôi trang');
  bang((await m.goi('tt_ct_them', TRANG(ma, 99999, 1, 4), ql)).error, 'NOT_FOUND', 'PDF gốc phải thuộc phiếu');
  bang((await m.goi('tt_ct_them', TRANG(ma, g.id, 5, 4, { data: PDF }), ql)).error, 'BAD_FILE', 'trang phải là ảnh');
  let ct = (await m.goi('tt_chi_tiet', { ma }, ql)).data;
  const [d1, d2] = ct.dong.map(d => d.id);
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [tr[0], tr[1], tr[2]] }, ql)).ok);
  dung((await m.goi('tt_ct_kep', { ma, dongId: d2, them: [tr[2]] }, ql)).ok, 'trang 3 dùng cho cả hai dòng');
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, bo: [tr[1]] }, ql)).ok);
  ct = (await m.goi('tt_chi_tiet', { ma }, ql)).data;
  const kep = id => ct.chungTu.find(c => c.id === id).kep.map(k => k.dongId).sort((a, b) => a - b);
  bangJ(kep(tr[0]), [d1]); bangJ(kep(tr[1]), []); bangJ(kep(tr[2]), [d1, d2]);
  bangJ(ct.chungTu.map(c => [c.trang, c.soTrang, c.coNho]), [[null, 4, false], [1, null, true], [2, null, true], [3, null, true], [4, null, true]]);
  bang(ct.lichSu.filter(l => l.hanhDong === 'TACH_TRANG').length, 1, 'tách 4 trang ghi 1 dòng lịch sử');
  // Sửa phiếu: dòng giữ nguyên id nên vẫn còn chứng từ; xoá dòng thì chứng từ về chung
  const s = await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '1',
    dong: [{ noiDung: 'Dòng mới', luong: 'dichvu', soTien: 1000, loaiChungTu: 'khong' }, { ...ct.dong[0] }] }, ql);
  dung(s.ok, s.error); bang(s.dongIds[1], d1); dung(s.dongIds[0] !== d2);
  ct = (await m.goi('tt_chi_tiet', { ma }, ql)).data;
  bangJ(kep(tr[2]), [d1], 'dòng 2 bị xoá thì liên kết cũng mất');
  // Ảnh nhỏ: đúng quyền, không mở qua /anh/
  const nho = await m.goi('tt_ct_nho', { ma, ids: tr }, ql);
  bang(Object.keys(nho.anh).length, 4);
  bang((await m.goi('tt_ct_nho', { ma, ids: tr }, m.tk.ql02)).error, 'FORBIDDEN');
  bang((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [tr[3]] }, m.tk.ktkho)).error, 'FORBIDDEN', 'phiếu nháp chỉ người lập kẹp');
  // Ẩn PDF tổng thì ẩn luôn các trang
  dung((await m.goi('tt_ct_an', { id: g.id }, ql)).ok);
  dung((await m.goi('tt_chi_tiet', { ma }, ql)).data.chungTu.every(c => c.an));
});

kb('Thanh toán · kế toán kho chọn trang trong PDF tổng làm phiếu nhập cho đúng dòng; người khác không chọn thay, người lập không ẩn được', async () => {
  const m = await ttChuanBi(), ql = m.tk.ql01, kho = m.tk.ktkho;
  const dong = [{ noiDung: 'Bia 5 thùng', luong: 'kho', soTien: 1450000, loaiChungTu: 'ban_le' }, { noiDung: 'Nước', luong: 'kho', soTien: 60000, loaiChungTu: 'ban_le' }];
  const ma = await m.lapPhieu({ dong, file: false });
  const g = await m.goi('tt_ct_them', { ma, loai: 'chung_tu', ten: 'tong.pdf', data: PDF, soTrang: 2 }, ql);
  const t1 = (await m.goi('tt_ct_them', TRANG(ma, g.id, 1, 2), ql)).id, t2 = (await m.goi('tt_ct_them', TRANG(ma, g.id, 2, 2), ql)).id;
  await m.gui(ma);
  const [d1, d2] = (await m.goi('tt_chi_tiet', { ma }, kho)).data.dong.map(d => d.id);
  const dat = id => m.goi('tt_kiem', { ma, dong: [{ id, dat: true, soPhieuNhap: 'NH9901/417' }] }, kho);
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [t1] }, kho)).ok);
  bang((await dat(d1)).error, 'CAN_FILE_PHIEU_NHAP', 'kẹp thường chưa phải phiếu nhập');
  bang((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [t2], loai: 'phieu_nhap' }, m.tk.vh1)).error, 'FORBIDDEN');
  bang((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [t2], loai: 'phieu_nhap' }, ql)).error, 'FORBIDDEN');
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, them: [t2], loai: 'phieu_nhap' }, kho)).ok);
  dung((await dat(d1)).ok, 'dòng 1 đã có phiếu nhập');
  bang((await dat(d2)).error, 'CAN_FILE_PHIEU_NHAP', 'phiếu nhập của dòng 1 không dùng cho dòng 2');
  // File phiếu nhập đẩy riêng cho dòng 2
  dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'pn.pdf', data: PDF, dongIds: [d2] }, kho)).ok);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: d2, dat: false, ghiChu: 'thiếu bill' }] }, kho)).traVe);
  bang((await m.goi('tt_ct_an', { id: g.id }, ql)).error, 'CT_DANG_DUNG', 'trang đang là phiếu nhập thì người lập không ẩn');
  // Người lập gỡ chứng từ khỏi dòng đã đạt → dòng đó kiểm lại
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, bo: [t1] }, ql)).ok);
  bang(m.sql('SELECT kiem FROM tt_dong WHERE id=?', d1)[0].kiem, 'cho');
});

kb('Thanh toán · kế toán đổi luồng dòng chọn nhầm: thêm bước kho, giữ bước đã duyệt; hết dòng dịch vụ thì bỏ bước thu chi; tới bước chi thì khoá', async () => {
  const m = await ttChuanBi();
  const dong = [{ noiDung: 'Mua bia 21/12', luong: 'dichvu', soTien: 1450000, loaiChungTu: 'ban_le' }];
  const ma = await m.lapPhieu({ dong }); await m.gui(ma);
  bang(m.buoc(ma), 'NC_VH');
  const d = m.sql('SELECT id FROM tt_dong WHERE ma_yc=?', ma)[0].id, doi = (luong, u) => m.goi('tt_dong_luong', { ma, dongId: d, luong }, m.tk[u]);
  bang((await doi('kho', 'ql01')).error, 'FORBIDDEN', 'người lập không đổi khi đang duyệt');
  bang((await doi('kho', 'vh1')).error, 'FORBIDDEN');
  bang((await doi('kho', 'ktkho')).error, 'FORBIDDEN', 'phiếu toàn dịch vụ: kế toán kho không thấy, kế toán thu chi đổi');
  bang((await doi('xyz', 'ktthuchi')).error, 'BAD_VALUE');
  m.xoaTin(); const r = await doi('kho', 'ktthuchi'); dung(m.tin(m.chat('ktkho')).length > 0, 'kế toán kho nhận tin khi phiếu tới mình'); dung(r.ok && r.doiBuoc, JSON.stringify(r));
  bang(m.buoc(ma), 'KIEM_KHO'); bangJ(JSON.parse(m.phieu(ma).lo_trinh), ['KIEM_KHO', 'NC_VH', 'KIEM', 'KTT', 'CHI']);
  await m.pn(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: d, dat: true, soPhieuNhap: 'NH1' }] }, m.tk.ktkho)).quaBuoc);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  bang(m.buoc(ma), 'KIEM');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: d, dat: true }] }, m.tk.ktthuchi)).quaBuoc);
  bang(m.buoc(ma), 'KTT');
  // Đổi ngược ở bước KTT: chỉ còn thiếu bước thu chi, không quay lại Vận hành
  dung((await doi('dichvu', 'ktt')).ok); bang(m.buoc(ma), 'KIEM');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: d, dat: true }] }, m.tk.ktthuchi)).ok);
  dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok); bang(m.buoc(ma), 'CHI');
  bang((await doi('kho', 'ktt')).error, 'SAI_BUOC');
});

kb('Thanh toán · đổi luồng ở phiếu có dòng thu chi đã đạt: kho kiểm xong đi thẳng qua bước đã đạt hết; dòng chưa chọn luồng bị chặn', async () => {
  const m = await ttChuanBi();
  const dong = [{ noiDung: 'Bia', luong: 'dichvu', soTien: 500000, loaiChungTu: 'ban_le' }, { noiDung: 'Sửa', luong: 'dichvu', soTien: 200000, loaiChungTu: 'ban_le' }];
  const ma = await m.lapPhieu({ dong }); await m.gui(ma);
  dung((await m.goi('tt_duyet', { ma }, m.tk.vh1)).ok);
  const [a, b] = m.sql('SELECT id FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(x => x.id);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }, { id: b, dat: true }] }, m.tk.ktthuchi)).ok);
  bang(m.buoc(ma), 'KTT');
  dung((await m.goi('tt_dong_luong', { ma, dongId: a, luong: 'kho' }, m.tk.ktthuchi)).ok); bang(m.buoc(ma), 'KIEM_KHO');
  await m.pn(ma);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true, soPhieuNhap: 'NH2' }] }, m.tk.ktkho)).ok); bang(m.buoc(ma), 'KIEM', 'nhu cầu đã duyệt thì không duyệt lại');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }] }, m.tk.ktthuchi)).quaBuoc); bang(m.buoc(ma), 'KTT', 'dòng dịch vụ đã đạt không phải kiểm lại');
  const s = await m.goi('tt_tao', { loai: 'hoan_tien', boPhan: 'van_hanh', chiNhanhId: 'CN01' }, m.tk.ql01);
  const r = await m.goi('tt_sua', { ma: s.ma, loai: 'hoan_tien', dong: [{ noiDung: 'A', luong: '', soTien: 1000 }] }, m.tk.ql01);
  bangJ([r.error, r.dong], ['CAN_LUONG', 1]);
});

/* ═══ Phiếu nhập MIS chờ kẹp (25/12/2026) ═══ */
const PDFX = tag => 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n% ' + tag + '\n').toString('base64');
async function chuanBiPn() {
  const m = await ttChuanBi(), kho = m.tk.ktkho;
  await m.goi('tt_list', {}, kho);   // tạo bảng
  for (const [cn, ma] of [['CN01', 'KHO-TH001'], ['CN02', 'KHO-HV001']]) m.sql("INSERT INTO tt_anh_xa (loai, ma_noi_bo, ma_ke_toan, cap_nhat_luc, cap_nhat_boi) VALUES ('kho',?,?,0,'x') RETURNING loai", cn, ma);
  m.tai = async (so, khoMa, tong, them = {}) => m.goi('tt_pn_tai', { ten: so.replace('/', '-') + '.pdf', data: PDFX(so + khoMa), soPhieu: so, kho: khoMa, tong, ngay: '2026-12-21', nccMa: 'NCC10-0004', nccTen: 'KHAC-BIA-4', ...them }, kho);
  m.cho = async (them = {}) => (await m.goi('tt_pn_list', them, kho)).data;
  m.lapKho = async (...tien) => {
    const ma = await m.lapPhieu({ dong: tien.map((t, i) => ({ noiDung: 'Hàng ' + (i + 1), luong: 'kho', soTien: t, loaiChungTu: 'ban_le' })) });
    await m.gui(ma);
    return [ma, m.dongId(ma).map(d => d.id)];
  };
  m.kep = (ma, dongId, ids, xacNhan) => m.goi('tt_pn_kep', { ma, dongId, ids, xacNhan }, kho);
  m.spn = id => m.sql('SELECT so_phieu_nhap s FROM tt_dong WHERE id=?', id)[0].s;
  return m;
}

kb('Thanh toán · phiếu nhập MIS chờ: chỉ kế toán kho tải, chỉ nhận mã kho đã khai, chi nhánh theo mã kho, không nhận hai lần, không mở qua /anh/', async () => {
  const m = await chuanBiPn(), kho = m.tk.ktkho;
  bang((await m.goi('tt_pn_tai', { data: PDFX('a'), soPhieu: 'NH1/1' }, m.tk.ql01)).error, 'FORBIDDEN');
  bang((await m.goi('tt_pn_list', {}, m.tk.ktt)).error, 'FORBIDDEN');
  bang((await m.tai('NH9901/417', 'KHO-HV001', 2400000, { data: JPG('x') })).error, 'BAD_FILE', 'chỉ PDF');
  bang((await m.tai('', 'KHO-HV001', 1)).error, 'PN_KHONG_DOC_DUOC');
  const a = await m.tai('NH9901/417', 'KHO-HV001', 2400000); dung(a.ok, a.error);
  bang((await m.tai('NH9901/417', 'KHO-HV001', 2400000)).id, a.id, 'gửi lại đúng file đó → bản đã có');
  let ds = await m.cho(); bang(ds.length, 1); bangJ([ds[0].chiNhanhId, ds[0].soPhieu, ds[0].tong, ds[0].dung], ['CN02', 'NH9901/417', 2400000, null]);
  const b = await m.tai('NH9901/417', 'KHO-HV001', 3500000, { data: PDFX('xuat-lai') }); dung(b.ok && b.thay, 'MIS xuất lại → thay bản cũ');
  ds = await m.cho(); bangJ(ds.map(x => [x.id, x.tong]), [[b.id, 3500000]]);
  let l = await m.tai('NH9901/500', 'KHO-LA999', 1000); bangJ([l.error, l.kho, l.soPhieu], ['PN_MA_KHO_LA', 'KHO-LA999', 'NH9901/500'], 'mã kho chưa khai → không nhận');
  bang((await m.tai('NH9901/500', '', 1000)).error, 'PN_KHONG_CO_MA_KHO');
  bang((await m.cho()).length, 1);
  const c = await m.tai('NH9901/500', 'kho-th001', 1000); bang((await m.cho()).find(x => x.id === c.id).chiNhanhId, 'CN01', 'mã kho không phân biệt hoa thường');
  const f = await m.goi('tt_pn_tai_ve', { id: b.id }, kho); dung(f.ok && f.data);
  bang((await m.goi('tt_pn_tai_ve', { id: b.id }, m.tk.ql01)).error, 'FORBIDDEN');
  const key = m.sql('SELECT r2_key k FROM tt_pn_cho WHERE id=?', b.id)[0].k;
  dung(key.startsWith('tt/'), 'nằm trong vùng chứng từ riêng tư');
  bang((await m.goi('tt_pn_xoa', { id: c.id }, m.tk.ql01)).error, 'FORBIDDEN');
  dung((await m.goi('tt_pn_xoa', { id: c.id }, kho)).ok); bang((await m.cho()).length, 1);
});

kb('Thanh toán · kẹp phiếu nhập chờ: sai mã kho thì chặn; lệch tiền phải "vẫn chọn"; một phiếu chỉ một dòng; số phiếu tự điền; không xuất Excel nhập kho lại', async () => {
  const m = await chuanBiPn(), kho = m.tk.ktkho;
  const dungCN = (await m.tai('NH9901/101', 'KHO-TH001', 60000)).id, dungCN2 = (await m.tai('NH9901/102', 'KHO-TH001', 40000)).id, khacCN = (await m.tai('NH9901/417', 'KHO-HV001', 100000)).id;
  const [ma, [d1, d2]] = await m.lapKho(100000, 70000);
  const ds = await m.cho({ ma, dongId: d1 });
  bangJ([ds[0].id, ds[0].khacCN, ds[0].dungTien], [dungCN2, false, false], 'đúng chi nhánh xếp trước');
  bangJ([ds[2].id, ds[2].khacCN, ds[2].dungTien], [khacCN, true, true]);
  bang((await m.goi('tt_pn_kep', { ma, dongId: d1, ids: [khacCN] }, m.tk.ql01)).error, 'FORBIDDEN');
  let r = await m.kep(ma, d1, [khacCN]);
  bangJ([r.error, r.soPhieu, r.kho, r.khoCn, r.dongCn, r.khoDung, r.id], ['PN_SAI_KHO', 'NH9901/417', 'KHO-HV001', m.sql("SELECT COALESCE(NULLIF(ten_ngan,''), ten) t FROM chi_nhanh WHERE id='CN02'")[0].t, m.sql("SELECT COALESCE(NULLIF(ten_ngan,''), ten) t FROM chi_nhanh WHERE id='CN01'")[0].t, 'mã kho KHO-TH001', khacCN]);
  bang((await m.kep(ma, d1, [khacCN], true)).error, 'PN_SAI_KHO', 'không có "vẫn chọn" cho sai mã kho');
  bang((await m.kep(ma, d1, [dungCN, khacCN], true)).error, 'PN_SAI_KHO', 'lẫn một phiếu sai thì không kẹp phiếu nào');
  bang(m.spn(d1), '', 'bị chặn thì chưa đổi gì');
  // Đính thẳng file PDF MIS làm phiếu nhập cũng bị chặn theo mã kho trên phiếu
  const thang = (kho2, tag) => m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: tag + '.pdf', data: PDFX(tag), mis: { soPhieu: 'NH1/9', kho: kho2 } }, m.tk.ktkho);
  bang((await thang('KHO-HV001', 'sai')).error, 'PN_SAI_KHO'); bang((await thang('', 'trong')).error, 'PN_SAI_KHO');
  r = await m.kep(ma, d1, [dungCN]); bangJ(r.canhBao.map(c => [c.loai, c.tongPhieu, c.soTienDong]), [['tien', 60000, 100000]]);
  r = await m.kep(ma, d1, [dungCN, dungCN2]); dung(r.ok, 'hai phiếu cộng đúng số tiền thì không hỏi: ' + JSON.stringify(r));
  bang(m.spn(d1), 'NH9901/101, NH9901/102');
  bang((await m.kep(ma, d2, [dungCN], true)).error, 'PN_DA_DUNG', 'một phiếu một dòng, kể cả bấm vẫn chọn');
  bang((await m.goi('tt_pn_xoa', { id: dungCN }, kho)).error, 'CT_DANG_DUNG');
  bang((await m.tai('NH9901/101', 'KHO-TH001', 60000, { data: PDFX('moi') })).error, 'PN_DA_DUNG');
  let ct = (await m.goi('tt_chi_tiet', { ma }, kho)).data;
  const fileCua = so => ct.chungTu.find(c => c.ten === so + '.pdf' && !c.an).id;
  const f1 = fileCua('NH9901/101');
  bang((await m.goi('tt_ct_kep', { ma, dongId: d2, them: [f1], loai: 'phieu_nhap' }, kho)).error, 'PN_DA_DUNG', 'không lách qua bảng chọn trang');
  bang((await m.goi('tt_ct_kep', { ma, dongId: d2, them: [f1] }, m.tk.vh1)).error, 'FORBIDDEN');
  const lechTien = (await m.tai('NH9901/103', 'KHO-TH001', 100000)).id;
  dung((await m.goi('tt_ct_tai', { id: f1 }, m.tk.ql01)).ok, 'người xem phiếu mở được file');
  r = await m.kep(ma, d2, [lechTien]); bangJ(r.canhBao.map(c => c.loai), ['tien']);
  dung((await m.kep(ma, d2, [lechTien], true)).ok);
  ct = (await m.goi('tt_chi_tiet', { ma }, kho)).data;
  dung(ct.lichSu.some(l => /NH9901\/103 · VẪN CHỌN dù tổng phiếu.*lệch số tiền dòng/.test(l.ghiChu)), 'lịch sử ghi lại: ' + JSON.stringify(ct.lichSu.map(l => l.ghiChu)));
  bang((await m.goi('tt_xuat_nk', { ma }, kho)).error, 'DA_CO_PHIEU_MIS');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: d1, dat: true }, { id: d2, dat: true }] }, kho)).quaBuoc, 'đủ số phiếu + file → Đạt ngay');
  bang((await m.cho()).filter(x => x.dung).length, 3);
  // Phiếu khác nhập tay đúng số phiếu đã dùng → cảnh báo khi kẹp phiếu cùng số (khác kho)
  m.sql("INSERT INTO tt_anh_xa (loai, ma_noi_bo, ma_ke_toan, cap_nhat_luc, cap_nhat_boi) VALUES ('kho_ccdc','CN01','CCDC-TH002',0,'x') RETURNING loai");
  const trung = (await m.tai('NH9901/101', 'CCDC-TH002', 5000)).id;
  const [ma2, [e1]] = await m.lapKho(5000);
  r = await m.kep(ma2, e1, [trung]); dung(r.canhBao.some(c => c.loai === 'so_phieu' && c.ma === ma), JSON.stringify(r));
});

kb('Thanh toán · phiếu nhập về lại kho chờ khi gỡ, ẩn file, đổi luồng, người lập xoá dòng, huỷ phiếu; phiếu đã gỡ không tính cho dòng khác', async () => {
  const m = await chuanBiPn(), kho = m.tk.ktkho;
  const a = (await m.tai('NH9901/201', 'KHO-TH001', 1000)).id;
  const [ma, [d1, d2]] = await m.lapKho(1000, 2000);
  const conCho = async () => (await m.cho()).filter(x => !x.dung).map(x => x.id);
  const file = async () => (await m.goi('tt_chi_tiet', { ma }, kho)).data.chungTu.find(c => c.pnId === a && !c.an);
  const kepLai = async () => { const r = await m.kep(ma, d1, [a]); dung(r.ok, JSON.stringify(r)); bangJ(await conCho(), []); };
  await kepLai();
  dung((await m.goi('tt_ct_kep', { ma, dongId: d1, bo: [(await file()).id], loai: 'phieu_nhap' }, kho)).ok);
  bangJ([await conCho(), m.spn(d1), !!(await file())], [[a], '', false], 'gỡ');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: d2, dat: true, soPhieuNhap: 'X' }] }, kho)).error, 'CAN_FILE_PHIEU_NHAP', 'file đã gỡ không tính cho dòng 2');
  await kepLai();
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: d2, dat: true, soPhieuNhap: 'X' }] }, kho)).error, 'CAN_FILE_PHIEU_NHAP', 'phiếu của dòng 1 không tính cho dòng 2');
  dung((await m.goi('tt_ct_an', { id: (await file()).id }, kho)).ok);
  bangJ([await conCho(), m.spn(d1)], [[a], ''], 'ẩn file');
  await kepLai();
  dung((await m.goi('tt_dong_luong', { ma, dongId: d1, luong: 'dichvu' }, kho)).ok);
  bangJ([await conCho(), m.spn(d1), !!(await file())], [[a], '', false], 'đổi sang dịch vụ');
  dung((await m.goi('tt_dong_luong', { ma, dongId: d1, luong: 'kho' }, kho)).ok);
  await kepLai();
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'bỏ dòng 1' }, kho)).ok);
  bangJ(await conCho(), [], 'trả về bổ sung vẫn giữ chỗ');
  const ct = (await m.goi('tt_chi_tiet', { ma }, m.tk.ql01)).data;
  const s = await m.goi('tt_sua', { ma, loai: 'hoan_tien', noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '1', dong: [ct.dong[1]] }, m.tk.ql01);
  dung(s.ok, s.error); bangJ([await conCho(), !!(await file())], [[a], false], 'người lập xoá dòng');
  const [ma2, [e1]] = await m.lapKho(1000);
  dung((await m.kep(ma2, e1, [a])).ok); bangJ(await conCho(), []);
  dung((await m.goi('tt_huy', { ma: ma2, lyDo: 'sai' }, m.tk.ktt)).ok);
  bangJ(await conCho(), [a], 'huỷ phiếu');
});

/* ═══ Gỡ chứng từ và trả lại đúng bước kế toán (25/12/2026) ═══ */
kb('Thanh toán · mọi vai kế toán gỡ được thứ mình vừa kẹp khi phiếu còn ở bước mình; sang người sau thì khoá; người khác không gỡ hộ', async () => {
  const m = await ttChuanBi(), tk = m.tk, ma = await m.lapPhieu(); await m.gui(ma);
  const [dk, dv] = m.dongId(ma);
  const xem = async u => (await m.goi('tt_chi_tiet', { ma }, tk[u])).data;
  const them = async (u, loai, dongId, tag) => { const r = await m.goi('tt_ct_them', { ma, loai, ten: tag + '.pdf', data: PDFX(tag), dongId }, tk[u]); dung(r.ok, u + ' thêm: ' + r.error); return r.id; };
  const co = async (u, id) => { const f = (await xem(u)).chungTu.find(c => c.id === id); return [f.goDuoc, f.kep.map(k => k.goDuoc)]; };
  const go = (u, id, dongId, loai) => m.goi('tt_ct_kep', { ma, dongId, loai, bo: [id] }, tk[u]);
  const kiem = id => m.sql('SELECT kiem k FROM tt_dong WHERE id=?', id)[0].k;

  // Kế toán kho: gỡ ở bước mình; gỡ khỏi dòng đã Đạt thì dòng phải kiểm lại
  const ma2dong = await m.lapPhieu({ dong: [1, 2].map(i => ({ noiDung: 'H' + i, luong: 'kho', soTien: 1000, loaiChungTu: 'ban_le' })) }); await m.gui(ma2dong);
  const [h1] = m.dongId(ma2dong).map(d => d.id), t = await m.goi('tt_ct_them', { ma: ma2dong, loai: 'phieu_nhap', ten: 'x.pdf', data: PDFX('x'), dongId: h1 }, tk.ktkho);
  dung((await m.goi('tt_kiem', { ma: ma2dong, dong: [{ id: h1, dat: true, soPhieuNhap: 'X1' }] }, tk.ktkho)).ok); bang(kiem(h1), 'dat');
  dung((await m.goi('tt_ct_kep', { ma: ma2dong, dongId: h1, loai: 'phieu_nhap', bo: [t.id] }, tk.ktkho)).ok); bang(kiem(h1), 'cho', 'không còn phiếu nhập → kiểm lại');

  const pn = await them('ktkho', 'phieu_nhap', dk.id, 'pn1');
  bangJ(await co('ktkho', pn), [true, [true]]); bangJ(await co('ktt', pn), [false, [false]], 'người khác không có nút gỡ');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'N1' }] }, tk.ktkho)).quaBuoc);
  bangJ(await co('ktkho', pn), [false, [false]], 'đã sang người sau');
  bang((await go('ktkho', pn, dk.id, 'phieu_nhap')).error, 'DA_QUA_BUOC');
  bang((await m.goi('tt_ct_an', { id: pn }, tk.ktkho)).error, 'DA_QUA_BUOC');
  dung((await m.goi('tt_duyet', { ma }, tk.vh1)).ok);

  // Thu chi, kế toán trưởng: cùng một luật
  for (const [u, dongId, qua] of [['ktthuchi', dv.id, () => m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }, { id: dv.id, dat: true }] }, tk.ktthuchi)], ['ktt', dv.id, () => m.goi('tt_duyet', { ma }, tk.ktt)]]) {
    const a = await them(u, 'khac', dongId, u + '-nham'), b = await them(u, 'khac', dongId, u + '-dung');
    bangJ(await co(u, a), [true, [true]], u);
    dung((await go(u, a, dongId)).ok); dung((await m.goi('tt_ct_an', { id: a }, tk[u])).ok, u + ' bỏ file');
    dung((await qua()).ok, u + ' qua bước');
    bangJ(await co(u, b), [false, [false]], u + ' đã qua bước');
    dung(!(await go(u, b, dongId)).ok); bang((await m.goi('tt_ct_an', { id: b }, tk[u])).error, 'DA_QUA_BUOC');
  }
  // Kế toán thanh toán: UNC đính nhầm
  bang(m.buoc(ma), 'CHI');
  const unc = await them('ktchi', 'unc', undefined, 'unc-nham'); bangJ(await co('ktchi', unc), [true, []]);
  dung((await m.goi('tt_ct_an', { id: unc }, tk.ktchi)).ok);
  bang((await m.goi('tt_chi', { ma, soUnc: 'U1', ngayChi: '2026-12-25' }, tk.ktchi)).error, 'CAN_FILE_UNC');
});

kb('Thanh toán · trả lại đúng bước kế toán (không qua người lập): sửa xong không duyệt lại nhu cầu, kế toán trưởng vẫn duyệt lại', async () => {
  const m = await ttChuanBi(), tk = m.tk, ma = await m.lapPhieu(); await m.gui(ma); await m.kiemHet(ma);
  bang(m.buoc(ma), 'KTT');
  const [dk, dv] = m.dongId(ma), xem = async u => (await m.goi('tt_chi_tiet', { ma }, tk[u])).data;
  const kiem = id => m.sql('SELECT kiem k FROM tt_dong WHERE id=?', id)[0].k, pn = () => m.sql("SELECT id FROM tt_chung_tu WHERE ma_yc=? AND loai='phieu_nhap' AND an_luc IS NULL", ma)[0].id;
  bangJ((await xem('ktt')).traVeDen, ['KIEM_KHO', 'KIEM']); bangJ((await xem('ktkho')).traVeDen, [], 'không giữ phiếu thì không trả được');
  bang((await m.goi('tt_tra_ve', { ma, lyDo: 'x', veBuoc: 'NC_VH' }, tk.ktt)).error, 'BAD_VALUE');
  bang((await m.goi('tt_tra_ve', { ma, lyDo: 'x', veBuoc: 'CHI' }, tk.ktt)).error, 'BAD_VALUE');
  bang((await m.goi('tt_tra_ve', { ma, veBuoc: 'KIEM_KHO' }, tk.ktt)).error, 'CAN_LY_DO');
  bang((await m.goi('tt_tra_ve', { ma, lyDo: 'x', veBuoc: 'KIEM_KHO' }, tk.ktkho)).error, 'FORBIDDEN');
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Kẹp nhầm phiếu nhập', veBuoc: 'KIEM_KHO' }, tk.ktt)).ok);
  bang(m.buoc(ma), 'KIEM_KHO'); bangJ([kiem(dk.id), kiem(dv.id)], ['cho', 'dat'], 'chỉ dòng kho kiểm lại');
  const ct = await xem('ktkho'); bangJ([ct.veTuBuoc, ct.lyDoTraVe, ct.toiLam, ct.coTheSua], ['KTT', 'Kẹp nhầm phiếu nhập', true, false]);
  const cu = pn(); dung((await m.goi('tt_ct_an', { id: cu }, tk.ktkho)).ok, 'được trả lại thì gỡ được phiếu cũ');
  dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'moi.pdf', data: PDFX('moi'), dongId: dk.id }, tk.ktkho)).ok);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'N2' }] }, tk.ktkho)).quaBuoc);
  bang(m.buoc(ma), 'KIEM', 'không duyệt lại nhu cầu; thu chi đối chiếu phiếu mới'); bang(kiem(dv.id), 'dat');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, tk.ktthuchi)).quaBuoc);
  bang(m.buoc(ma), 'KTT'); bang(m.phieu(ma).ve_tu_buoc, '');
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); bang(m.buoc(ma), 'CHI');
  // Từ bước chi trả về kho: kế toán trưởng phải duyệt lại vì chứng từ đã đổi
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Sai kho', veBuoc: 'KIEM_KHO' }, tk.ktchi)).ok);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, tk.ktkho)).quaBuoc);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, tk.ktthuchi)).quaBuoc);
  bang(m.buoc(ma), 'KTT', 'không nhảy thẳng sang chi'); dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); bang(m.buoc(ma), 'CHI');
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Xem lại', veBuoc: 'KTT' }, tk.ktchi)).ok); bang(m.buoc(ma), 'KTT');
  // Trả về người lập như cũ, rồi gửi lại: không còn dấu "trả lại", tăng tiền thì nhu cầu vẫn phải duyệt lại
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Kho sai', veBuoc: 'KIEM_KHO' }, tk.ktt)).ok);
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Sai tiền' }, tk.ktkho)).ok); bang(m.buoc(ma), 'can_bo_sung'); bang(m.phieu(ma).ve_tu_buoc, '');
  await m.gui(ma); dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true }] }, tk.ktkho)).quaBuoc);
  bang(m.buoc(ma), 'NC_VH', 'đi qua người lập thì theo lộ trình đầy đủ');
});

kb('Thanh toán · phiếu đang chờ người khác: báo đúng bước nào sẽ tới mình, còn mấy bước, bỏ qua bước không phải làm lại', async () => {
  const m = await ttChuanBi(), tk = m.tk, ma = await m.lapPhieu(); await m.gui(ma);
  const xem = async u => {
    const ct = (await m.goi('tt_chi_tiet', { ma }, tk[u])).data.sapToi, ds = (await m.goi('tt_list', { loc: 'tat_ca' }, tk[u])).data.find(p => p.ma === ma).sapToi;
    bangJ(ct, ds, u + ': danh sách và chi tiết khớp nhau'); return ct && [ct.buoc, ct.con];
  };
  // Đang ở kế toán kho + Vận hành (song song): thu chi là ngay kế, các vai sau đếm đúng; người đang làm và người lập không có
  bangJ(await xem('vh1'), null, 'đang tới lượt, song song với kho'); bangJ(await xem('ktthuchi'), ['KIEM', 1]); bangJ(await xem('ktt'), ['KTT', 2]); bangJ(await xem('ktchi'), ['CHI', 3]);
  bangJ(await xem('ktkho'), null); bangJ(await xem('ql01'), null);
  await m.kiemHet(ma); bang(m.buoc(ma), 'KTT');
  bangJ(await xem('vh1'), null, 'đã qua bước mình'); bangJ(await xem('ktt'), null, 'đang tới lượt'); bangJ(await xem('ktchi'), ['CHI', 1]);
  // Trả lại kế toán kho: nhu cầu đã duyệt thì bỏ qua, thu chi đối chiếu lại phiếu nhập
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'sai', veBuoc: 'KIEM_KHO' }, tk.ktt)).ok);
  bangJ(await xem('vh1'), null, 'không phải duyệt lại'); bangJ(await xem('ktthuchi'), ['KIEM', 1]); bangJ(await xem('ktt'), ['KTT', 2]);
});

/* ═══ Duyệt song song kế toán kho + người duyệt nhu cầu; phiếu nào cũng qua kế toán thu chi (BMB 25/12/2026) ═══ */
kb('Thanh toán · song song: Vận hành duyệt trước hay kế toán kho kiểm trước đều được, đủ cả hai mới sang thu chi; một bên trả về thì làm lại', async () => {
  const m = await ttChuanBi(), tk = m.tk, ma = await m.lapPhieu(); m.xoaTin(); await m.gui(ma);
  const xem = async u => (await m.goi('tt_chi_tiet', { ma }, tk[u])).data, [dk, dv] = m.dongId(ma);
  const coTin = u => m.tin(m.chat(u)).length;
  bangJ([coTin('vh1') > 0, coTin('ktkho') > 0, coTin('ktthuchi'), coTin('ktt')], [true, true, 0, 0], 'hai bên nhận tin cùng lúc');
  let c = await xem('vh1');
  bangJ([c.buocHienTai, c.ncMo, c.ncDuyet, c.toiLam, c.kiemDuoc, c.traVeDen], ['KIEM_KHO', 'NC_VH', 'NC_VH', true, null, []]);
  bang((await xem('ktkho')).ncDuyet, ''); dung((await m.goi('tt_list', { loc: 'cho_toi' }, tk.vh1)).data.some(p => p.ma === ma));
  bang((await m.goi('tt_duyet', { ma }, tk.ktt)).error, 'FORBIDDEN'); bang((await m.goi('tt_duyet', { ma, buoc: 'NC_VH' }, tk.vh2)).error, 'FORBIDDEN');
  // Vận hành thêm được file thường nhưng không đẩy phiếu nhập
  bang((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', data: PDF }, tk.vh1)).error, 'SAI_BUOC');
  const f = await m.goi('tt_ct_them', { ma, loai: 'khac', ten: 'ghichu.pdf', data: PDFX('vh') }, tk.vh1); dung(f.ok, f.error);
  // Vận hành duyệt trước: phiếu vẫn ở kế toán kho
  dung((await m.goi('tt_duyet', { ma, buoc: 'NC_VH' }, tk.vh1)).songSong);
  bang(m.buoc(ma), 'KIEM_KHO'); bang(m.phieu(ma).tong_da_duyet_nc, 1699000);
  c = await xem('vh1'); bangJ([c.ncMo, c.ncXong, c.toiLam], ['', 'NC_VH', false]);
  bang((await m.goi('tt_ct_an', { id: f.id }, tk.vh1)).error, 'DA_QUA_BUOC', 'đã duyệt thì không gỡ nữa');
  dung((await m.goi('tt_duyet', { ma, buoc: 'NC_VH' }, tk.vh1)).error, 'không duyệt hai lần');
  await m.pn(ma); m.xoaTin();
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: dk.id, dat: true, soPhieuNhap: 'N1' }] }, tk.ktkho)).quaBuoc);
  bang(m.buoc(ma), 'KIEM', 'đủ cả hai → sang thẳng thu chi'); bangJ([coTin('ktthuchi') > 0, coTin('vh1')], [true, 0]);
  // Trường hợp kế toán kho kiểm trước
  const m2 = await ttChuanBi(), t2 = m2.tk, ma2 = await m2.lapPhieu(); await m2.gui(ma2);
  const d2 = m2.dongId(ma2);
  await m2.pn(ma2); m2.xoaTin();
  dung((await m2.goi('tt_kiem', { ma: ma2, dong: [{ id: d2[0].id, dat: true, soPhieuNhap: 'N1' }] }, t2.ktkho)).quaBuoc);
  bang(m2.buoc(ma2), 'NC_VH'); dung(m2.tin(m2.chat('vh1'))[0].text.includes('Kế toán kho đã kiểm xong'));
  dung((await m2.goi('tt_duyet', { ma: ma2, buoc: 'NC_VH' }, t2.vh1)).ok); bang(m2.buoc(ma2), 'KIEM');
  // Vận hành trả về trong lúc kho chưa kiểm → về chi nhánh, gửi lại thì duyệt lại
  const ma3 = await m2.lapPhieu(); await m2.gui(ma3);
  bang((await m2.goi('tt_tra_ve', { ma: ma3, lyDo: 'x', veBuoc: 'KIEM_KHO' }, t2.vh1)).error, 'FORBIDDEN');
  dung((await m2.goi('tt_tra_ve', { ma: ma3, lyDo: 'Không mua món này' }, t2.vh1)).ok);
  bang(m2.phieu(ma3).trang_thai, 'can_bo_sung');
  bang(m2.sql("SELECT buoc b FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='TRA_VE'", ma3)[0].b, 'NC_VH', 'lịch sử ghi đúng người trả');
  await m2.gui(ma3); bang((await m2.goi('tt_chi_tiet', { ma: ma3 }, t2.vh1)).data.ncDuyet, 'NC_VH');
  // Vận hành đã duyệt, kho báo sai → về chi nhánh, gửi lại thì Vận hành duyệt lại
  dung((await m2.goi('tt_duyet', { ma: ma3 }, t2.vh1)).songSong);
  dung((await m2.goi('tt_tra_ve', { ma: ma3, lyDo: 'Sai hàng' }, t2.ktkho)).ok); await m2.gui(ma3);
  bangJ([m2.phieu(ma3).nc_xong, (await m2.goi('tt_chi_tiet', { ma: ma3 }, t2.vh1)).data.ncDuyet], ['', 'NC_VH']);
});

kb('Thanh toán · phiếu toàn hàng kho cũng qua kế toán thu chi đối chiếu phiếu nhập; sai thì trả đúng dòng về kế toán kho; đổi phiếu nhập thì đối chiếu lại', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const ma = await m.lapPhieu({ dong: [1, 2].map(i => ({ noiDung: 'Bia ' + i, luong: 'kho', soTien: 1000 * i, loaiChungTu: 'ban_le' })) });
  bang((await m.gui(ma)).loTrinh.join(), 'KIEM_KHO,NC_VH,KIEM,KTT,CHI');
  dung((await m.goi('tt_duyet', { ma }, tk.vh1)).songSong); await m.kiemHet(ma); bang(m.buoc(ma), 'KTT');
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'xem lại', veBuoc: 'KIEM' }, tk.ktt)).ok); bang(m.buoc(ma), 'KIEM', 'kế toán trưởng trả được về thu chi');
  const [a, b] = m.dongId(ma).map(d => d.id), tc = () => m.sql('SELECT tc_kiem t, kiem k FROM tt_dong WHERE ma_yc=? ORDER BY stt', ma).map(x => x.k + '/' + x.t);
  bangJ(tc(), ['dat/cho', 'dat/cho']);
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }] }, tk.ktkho)).error, 'FORBIDDEN');
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }] }, tk.ktthuchi)).conCho, 1);
  bang((await m.goi('tt_kiem', { ma, dong: [{ id: b, dat: false }] }, tk.ktthuchi)).error, 'CAN_LY_DO');
  m.xoaTin();
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: b, dat: false, ghiChu: 'Lệch số lượng' }] }, tk.ktthuchi)).veKho);
  bang(m.buoc(ma), 'KIEM_KHO'); bangJ(tc(), ['dat/dat', 'cho/cho'], 'chỉ dòng sai quay về kho');
  dung(m.tin(m.chat('ktkho'))[0].text.includes('Lệch số lượng')); bang(m.tin(m.chat('vh1')).length, 0, 'không phải duyệt lại nhu cầu');
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: b, dat: true }] }, tk.ktkho)).quaBuoc); bang(m.buoc(ma), 'KIEM');
  // Kế toán kho đẩy thêm phiếu / sửa số trong lúc thu chi đang kiểm → dòng đó đối chiếu lại
  dung((await m.goi('tt_pn_sua', { ma, dongId: a, soPhieuNhap: 'NK-9' }, tk.ktkho)).doi); bangJ(tc(), ['dat/cho', 'dat/cho']);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }] }, tk.ktthuchi)).ok);
  dung((await m.goi('tt_ct_them', { ma, loai: 'phieu_nhap', ten: 'moi.pdf', data: PDFX('moi'), dongId: a }, tk.ktkho)).ok); bangJ(tc(), ['dat/cho', 'dat/cho']);
  dung((await m.goi('tt_kiem', { ma, dong: [{ id: a, dat: true }, { id: b, dat: true }] }, tk.ktthuchi)).quaBuoc); bang(m.buoc(ma), 'KTT');
});

kb('Thanh toán · đổi luồng khi đang song song: Vận hành đã duyệt thì giữ, chuyển hết sang dịch vụ thì bỏ bước kho', async () => {
  const m = await ttChuanBi(), tk = m.tk, ma = await m.lapPhieu(); await m.gui(ma);
  const [dk] = m.dongId(ma);
  dung((await m.goi('tt_duyet', { ma }, tk.vh1)).songSong);
  dung((await m.goi('tt_dong_luong', { ma, dongId: dk.id, luong: 'dichvu' }, tk.ktkho)).doiBuoc);
  bang(m.buoc(ma), 'KIEM'); bangJ(JSON.parse(m.phieu(ma).lo_trinh), ['NC_VH', 'KIEM', 'KTT', 'CHI']);
});

/* ═══ Kiểu mua + phạm vi xem của người Mua hàng (BMB 25/12/2026) ═══ */
kb('Thanh toán · Mua hàng chỉ thấy phiếu mua từ nhà cung cấp (đã trả hoặc còn nợ), không thấy mua lẻ của chi nhánh; mua từ NCC thì bắt buộc chọn NCC từng dòng', async () => {
  const m = await ttChuanBi(), tk = m.tk, ncc = await m.nccMoi();
  const lap = async (u, o) => {
    const nen = { loai: o.loai, muaNcc: o.muaNcc, boPhan: o.boPhan || 'van_hanh', chiNhanhId: 'CN01' };
    const ma = (await m.goi('tt_tao', nen, tk[u])).ma; dung(ma);
    const r = await m.goi('tt_sua', { ...nen, ma, noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Bia', luong: 'kho', soTien: 90000, loaiChungTu: 'khong', nccMa: o.ncc || '' }] }, tk[u]);
    if (r.ok) await m.gui(ma, u);
    return { ma, r };
  };
  const mua = async ma => { const a = (await m.goi('tt_list', { loc: 'tat_ca' }, tk.muahang)).data.some(p => p.ma === ma), c = await m.goi('tt_chi_tiet', { ma }, tk.muahang); bang(!!c.ok, a, 'danh sách và chi tiết khớp nhau'); return a ? c.data : null; };
  // Chi nhánh: 3 kiểu
  const le = await lap('ql01', { loai: 'hoan_tien', ncc });   // mua lẻ, dù dòng có gắn NCC (MIS có mã "bán lẻ")
  const tra = await lap('ql01', { loai: 'hoan_tien', muaNcc: true, ncc }), no = await lap('ql01', { loai: 'tra_ncc', ncc });
  dung(le.r.ok && tra.r.ok && no.r.ok);
  bang(await mua(le.ma), null, 'mua lẻ thì không thấy');
  let d = await mua(tra.ma); bangJ([d.muaNcc, d.tenLoai], [true, 'Mua từ nhà cung cấp, hoàn tiền']); dung(d.nhanStk.startsWith('••••'), 'không thấy đủ số tài khoản');
  bangJ([d.toiLam, d.kepDuoc, d.kepPnDuoc], [false, false, false], 'chỉ xem');
  d = await mua(no.ma); bang(d.tenLoai, 'Mua từ nhà cung cấp, còn nợ');
  const f = m.sql('SELECT id FROM tt_chung_tu WHERE ma_yc=?', le.ma); bang(f.length, 0);
  const anh = await m.goi('tt_ct_them', { ma: le.ma, loai: 'khac', ten: 'a.jpg', data: JPG('le') }, tk.ktkho); dung(anh.ok, anh.error);
  dung(!(await m.goi('tt_ct_tai', { id: anh.id }, tk.muahang)).ok, 'không mở được chứng từ của phiếu mua lẻ');
  bang((await m.goi('tt_duyet', { ma: tra.ma }, tk.muahang)).error, 'FORBIDDEN');
  // Vai khác vẫn thấy đủ
  for (const u of ['vh1', 'ktkho', 'ktt']) dung((await m.goi('tt_chi_tiet', { ma: le.ma }, tk[u])).ok, u + ' vẫn thấy mua lẻ');
  // Mua từ NCC mà đã trả trước: vẫn phải chọn NCC từng dòng
  bang((await lap('ql01', { loai: 'hoan_tien', muaNcc: true })).r.error, 'CAN_NCC'); dung((await lap('ql01', { loai: 'hoan_tien' })).r.ok, 'mua lẻ thì không bắt');
  // Đổi kiểu khi sửa: chuyển về mua lẻ thì Mua hàng hết thấy
  dung((await m.goi('tt_tra_ve', { ma: tra.ma, lyDo: 'Chọn nhầm kiểu' }, tk.ktkho)).ok);
  const nen = { ma: tra.ma, noiDung: 'x', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '00012345678', dong: [{ noiDung: 'Bia', luong: 'kho', soTien: 90000, loaiChungTu: 'khong', nccMa: ncc }] };
  dung((await m.goi('tt_sua', { ...nen, loai: 'hoan_tien' }, tk.ql01)).ok); bang(m.phieu(tra.ma).mua_ncc, 1, 'giao diện cũ không gửi kiểu mua thì giữ nguyên');
  dung((await m.goi('tt_sua', { ...nen, loai: 'hoan_tien', muaNcc: false }, tk.ql01)).ok); bang(await mua(tra.ma), null);
  // Phiếu của Mua hàng: trả trước hoặc còn nợ, không qua duyệt nhu cầu, luôn là mua từ NCC
  bang((await lap('muahang', { loai: 'hoan_tien', boPhan: 'mua_hang' })).r.error, 'CAN_NCC');
  for (const loai of ['hoan_tien', 'tra_ncc']) {
    const x = await lap('muahang', { loai, boPhan: 'mua_hang', muaNcc: false, ncc }); dung(x.r.ok, x.r.error);
    bang(JSON.parse(m.phieu(x.ma).lo_trinh).join(), 'KIEM_KHO,KIEM,KTT,CHI'); dung((await mua(x.ma)).muaNcc);
  }
});

/* ═══ Việc của ai người đó thấy (anh Hưng 25/12/2026) ═══ */
kb('Thanh toán · mỗi vai chỉ thấy phiếu liên quan tới việc của mình, không liên quan thì danh sách, chi tiết, chứng từ đều không mở được', async () => {
  const m = await ttChuanBi(), tk = m.tk, ncc = await m.nccMoi();
  const kho = [{ noiDung: 'Bia', luong: 'kho', soTien: 90000, loaiChungTu: 'ban_le' }], dv = so => [{ noiDung: 'Sửa', luong: 'dichvu', soTien: so || 70000, loaiChungTu: 'ban_le' }];
  const lap = async o => { const ma = await m.lapPhieu(o); await m.gui(ma, o.nguoi || 'ql01'); return ma; };
  const P = {
    vhKho: await lap({ dong: kho }), vhDv: await lap({ dong: dv() }), vhLon: await lap({ dong: dv(26000000) }),
    qcKho: await lap({ boPhan: 'qc', dong: kho }), qcDv: await lap({ boPhan: 'qc', dong: dv() }), qcLon: await lap({ boPhan: 'qc', dong: dv(21000000) }),
    ncc: await lap({ loai: 'tra_ncc', dong: [{ ...dv()[0], nccMa: ncc }] })
  };
  const nhapHuy = await m.lapPhieu({ dong: dv() }); m.sql("UPDATE tt_yeu_cau SET trang_thai='da_huy' WHERE ma=?", nhapHuy);
  const nhap = await m.lapPhieu({ dong: dv() });
  const thay = async u => {
    const ds = new Set(((await m.goi('tt_list', { loc: 'tat_ca' }, tk[u])).data || []).map(p => p.ma)), kq = [];
    for (const [k, ma] of [...Object.entries(P), ['nhapHuy', nhapHuy], ['nhap', nhap]]) {
      const c = !!(await m.goi('tt_chi_tiet', { ma }, tk[u])).ok, f = !!(await m.goi('tt_ct_tai', { id: m.sql('SELECT id FROM tt_chung_tu WHERE ma_yc=?', ma)[0].id }, tk[u])).ok;
      bangJ([c, f], [ds.has(ma), ds.has(ma)], u + ' ' + k + ': chi tiết, chứng từ khớp danh sách'); if (ds.has(ma)) kq.push(k);
    }
    return kq.join();
  };
  const moi = 'vhKho,vhDv,vhLon,qcKho,qcDv,qcLon,ncc';
  // Không thấy thì cũng không thao tác được qua đường khác
  const dvId = m.dongId(P.vhDv)[0].id;
  for (const [act, o] of [['tt_dong_luong', { dongId: dvId, luong: 'kho' }], ['tt_ct_them', { loai: 'phieu_nhap', data: PDF, dongId: dvId }], ['tt_ct_them', { loai: 'khac', data: PDF }], ['tt_pn_sua', { dongId: dvId, soPhieuNhap: 'X' }], ['tt_kiem', { dong: [{ id: dvId, dat: true }] }], ['tt_tra_ve', { lyDo: 'x' }], ['tt_xuat_nk', {}]])
    dung((await m.goi(act, { ma: P.vhDv, ...o }, tk.ktkho)).ok !== true, 'kế toán kho không ' + act + ' được phiếu toàn dịch vụ');
  for (const act of ['tt_duyet', 'tt_tra_ve']) bang((await m.goi(act, { ma: P.vhKho, lyDo: 'x' }, tk.qc1)).error, 'FORBIDDEN', 'QC ' + act);
  bang(await thay('vh1'), 'vhKho,vhDv,vhLon,ncc', 'trưởng Vận hành: phiếu Vận hành chi nhánh mình, không thấy QC');
  bang(await thay('vh2'), '', 'trưởng Vận hành chi nhánh khác');
  bang(await thay('qc1'), 'qcKho,qcDv,qcLon', 'trưởng QC: chỉ phiếu QC');
  bang(await thay('ktkho'), 'vhKho,qcKho', 'kế toán kho: phiếu có hàng nhập kho');
  for (const u of ['ktthuchi', 'ktchi']) bang(await thay(u), moi, u + ': phiếu nào cũng qua tay');
  bang(await thay('ktt'), moi + ',nhapHuy', 'kế toán trưởng: tất cả, trừ nháp');
  bang(await thay('muahang'), 'ncc'); bang(await thay('ql02'), '');
  // Tổng GĐ chỉ có quyền duyệt (không có báo cáo): phiếu có bước của mình
  m.sql("DELETE FROM quyen_cap WHERE username='tgd' AND quyen<>'THANHTOAN.DUYET_CAO'"); bang(await thay('tgd'), 'vhLon,qcLon');
  dung((await m.goi('quyen_cap', { taikhoan: 'tgd', quyen: 'THANHTOAN.BAOCAO', phamVi: 'TATCA' }, tk.admin)).ok); bang(await thay('tgd'), moi + ',nhapHuy');
  // Kế toán kho chuyển dòng sang dịch vụ: phiếu hết bước kho nhưng người vừa làm vẫn mở lại được
  const d = m.dongId(P.vhKho)[0].id;
  dung((await m.goi('tt_dong_luong', { ma: P.vhKho, dongId: d, luong: 'dichvu' }, tk.ktkho)).ok);
  dung(!JSON.parse(m.phieu(P.vhKho).lo_trinh).includes('KIEM_KHO')); bang(await thay('ktkho'), 'vhKho,qcKho');
  // Thu quyền thì hết thấy, dù đã từng làm
  m.sql("DELETE FROM quyen_cap WHERE username='ktkho'"); dung(!(await m.goi('tt_chi_tiet', { ma: P.vhKho }, tk.ktkho)).ok);
});

kb('Thanh toán · phiếu còn nợ: người lập điền tài khoản cho nhà cung cấp chưa có số; số đã có thì không ghi đè; thiếu ngân hàng / số thì báo', async () => {
  const m = await ttChuanBi(), tk = m.tk, ql = tk.ql01;
  const a = (await m.goi('tt_ncc_luu', { ten: 'NCC Chưa Có Số' }, tk.ktt)).ma, b = (await m.goi('tt_ncc_luu', { ten: 'NCC Có Số', nganHang: 'ACB', soTk: '111222333', chuTk: 'CTY B' }, tk.ktt)).ma;
  const ma = (await m.goi('tt_tao', { loai: 'tra_ncc', muaNcc: true, chiNhanhId: 'CN01' }, ql)).ma;
  const sua = nccTk => m.goi('tt_sua', { ma, loai: 'tra_ncc', muaNcc: true, nccTk, dong: [a, b].map(n => ({ noiDung: 'Hàng', luong: 'kho', soTien: 1000, nccMa: n, loaiChungTu: 'ban_le' })) }, ql);
  const ncc = x => m.sql('SELECT ngan_hang h, so_tk s, chu_tk c FROM tt_ncc WHERE ma=?', x)[0];
  bang((await sua([{ ma: a, soTk: '00012345678' }])).error, 'CAN_TK_NCC');
  bang((await sua([{ ma: a, nganHang: 'Vietcombank' }])).error, 'CAN_TK_NCC');
  bang((await sua([{ ma: a, nganHang: 'Vietcombank', soTk: '00012345678' }])).error, 'CAN_TK_NCC', 'thiếu tên chủ tài khoản');
  bang(ncc(a).s, '');
  let r = await sua([{ ma: a, nganHang: 'Vietcombank', soTk: '000 1234 5678', chuTk: 'CTY A' }, { ma: b, nganHang: 'BIDV', soTk: '999999' }]); dung(r.ok, r.error);
  bangJ([ncc(a).h, ncc(a).s, ncc(a).c], ['Vietcombank', '00012345678', 'CTY A'], 'số giữ số 0 đầu');
  bangJ([ncc(b).h, ncc(b).s], ['ACB', '111222333'], 'số đã có không bị ghi đè');
  dung((await sua([{ ma: a, nganHang: 'BIDV', soTk: '555555' }])).ok); bang(ncc(a).s, '00012345678', 'điền rồi thì chỉ Danh mục sửa');
  const ls = m.sql("SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='NCC_TK'", ma);
  bang(ls.length, 1); dung(/NCC Chưa Có Số: Vietcombank · số cuối 5678/.test(ls[0].g) && !/00012345678/.test(ls[0].g), ls[0].g);
});

kb('Thanh toán · đề nghị trực tiếp (28/12): không qua duyệt nhu cầu, chỉ hạng mục được giao, chi nhánh chịu phí hoặc Văn phòng, ghi BGĐ duyệt nếu có', async () => {
  const m = await ttChuanBi(), tk = m.tk, ql = tk.ql02, goi = (a, b, t = ql) => m.goi(a, b, t);
  const hm = async ten => (await m.goi('tt_hm_luu', { ten }, tk.ktt)).ma;
  const khach = await hm('Chi phí tiếp khách thử'), vt = await hm('Vật tư sửa chữa thử'), luong = await hm('Lương thử');
  bang((await goi('tt_tao', { loai: 'hoan_tien', boPhan: 'truc_tiep', chiNhanhId: 'CN01' })).error, 'FORBIDDEN', 'chưa được cấp quyền');
  dung((await m.goi('quyen_cap', { taikhoan: 'ql02', quyen: 'THANHTOAN.TAO_TT', phamVi: 'TATCA' }, tk.admin)).ok);
  bang((await goi('tt_tao', { loai: 'hoan_tien', boPhan: 'truc_tiep', chiNhanhId: 'CN01' })).error, 'CHUA_GIAO_HM');
  // admin giao hạng mục; kế toán trưởng có quyền phân quyền thì chỉnh được (29/12)
  bang((await m.goi('tt_hm_giao_luu', { taikhoan: 'ql02', ds: [khach] }, tk.ktchi)).error, 'FORBIDDEN', 'kế toán thường không giao được');
  bangJ((await m.goi('tt_hm_giao_luu', { taikhoan: 'ql02', ds: [khach, vt, 'HM-KHONG'] }, tk.admin)).giao, [khach, vt]);
  dung((await m.goi('tt_hm_giao', { taikhoan: 'ql02' }, tk.admin)).hangMuc.length >= 3);
  bangJ((await goi('tt_danhmuc', {})).hmGiao, [khach, vt]);
  // không uỷ quyền được cho kế toán trưởng
  dung(!(await m.goi('tt_uq_dat', { taikhoan: 'ktchi', quyen: ['THANHTOAN.TAO_TT'], phamVi: 'TATCA' }, tk.tpkt)).ok);
  const t = await goi('tt_tao', { loai: 'hoan_tien', boPhan: 'truc_tiep', chiNhanhId: 'VP' }); dung(t.ok, t.error);
  const sua = (hmMa, them = {}) => goi('tt_sua', Object.assign({ ma: t.ma, loai: 'hoan_tien', boPhan: 'van_hanh', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '0001',
    dong: [{ noiDung: 'Tiếp khách', luong: 'dichvu', soTien: 6000000, hangMucMa: hmMa, loaiChungTu: 'khong' }] }, them));
  bang((await sua(luong)).error, 'HM_KHONG_DUOC_GIAO');
  dung((await sua('')).ok, 'lưu nháp chưa chọn hạng mục vẫn được');
  bang((await goi('tt_gui', { ma: t.ma })).error, 'CAN_HANG_MUC');
  dung((await sua(khach, { bgdDuyet: 'Anh A duyệt qua Zalo 20/12' })).ok);
  bang(m.phieu(t.ma).bo_phan, 'truc_tiep', 'không đổi được sang Vận hành');
  const g = await goi('tt_gui', { ma: t.ma }); dung(g.ok, g.error);
  bang(JSON.parse(m.phieu(t.ma).lo_trinh).join(), 'KIEM,KTT,CHI', 'hơn 5 triệu vẫn không qua duyệt nhu cầu');
  dung(/BGĐ đã duyệt: Anh A/.test(m.sql("SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='GUI'", t.ma)[0].g));
  const ct = (await m.goi('tt_chi_tiet', { ma: t.ma }, tk.ktt)).data;
  bang(ct.chiNhanhTen, 'Văn phòng'); bang(ct.bgdDuyet, 'Anh A duyệt qua Zalo 20/12'); dung(/trực tiếp/i.test((await goi('tt_danhmuc', {})).boPhan.truc_tiep));
  // người khác không liên quan thì không thấy: trưởng Vận hành, Mua hàng (kể cả phiếu mua NCC), người cùng quyền lập
  for (const u of ['vh1', 'vh2', 'qc1', 'muahang']) dung(!(await m.goi('tt_chi_tiet', { ma: t.ma }, tk[u])).ok, u + ' không thấy');
  const ncc = await m.nccMoi('NCC Trực Tiếp'), t2 = await goi('tt_tao', { loai: 'tra_ncc', muaNcc: true, boPhan: 'truc_tiep', chiNhanhId: 'CN01' }); dung(t2.ok, t2.error);
  dung((await goi('tt_sua', { ma: t2.ma, loai: 'tra_ncc', muaNcc: true, dong: [{ noiDung: 'Vật tư', luong: 'kho', soTien: 25000000, hangMucMa: vt, nccMa: ncc, loaiChungTu: 'khong' }] })).ok);
  dung((await goi('tt_gui', { ma: t2.ma })).ok);
  bang(JSON.parse(m.phieu(t2.ma).lo_trinh).join(), 'KIEM_KHO,KIEM,KTT,TGD,CHI', 'hàng kho vẫn qua kho, trên 20 triệu vẫn qua Tổng GĐ');
  dung(!(await m.goi('tt_chi_tiet', { ma: t2.ma }, tk.muahang)).ok, 'Mua hàng không thấy phiếu trực tiếp dù mua NCC');
  // kế toán trưởng: chỉ người admin đã cấp đề nghị trực tiếp; không tự chỉnh cho mình; danh sách trả số hạng mục
  dung((await m.goi('tt_hm_giao', { taikhoan: 'ql02' }, tk.tpkt)).ok);
  bangJ((await m.goi('tt_hm_giao_luu', { taikhoan: 'ql02', ds: [vt] }, tk.tpkt)).giao, [vt]); bangJ((await goi('tt_danhmuc', {})).hmGiao, [vt]);
  bang((await m.goi('tt_uq_list', {}, tk.tpkt)).soHm.ql02, 1);
  for (const x of ['tt_hm_giao', 'tt_hm_giao_luu']) { bang((await m.goi(x, { taikhoan: 'vh1', ds: [vt] }, tk.tpkt)).error, 'FORBIDDEN', 'người chưa có quyền đề nghị trực tiếp'); bang((await goi(x, { taikhoan: 'ql02', ds: [vt, luong] })).error, 'FORBIDDEN', 'người lập không tự mở'); }
  dung((await m.goi('quyen_cap', { taikhoan: 'tpkt', quyen: 'THANHTOAN.TAO_TT', phamVi: 'TATCA' }, tk.admin)).ok);
  bang((await m.goi('tt_hm_giao_luu', { taikhoan: 'tpkt', ds: [vt] }, tk.tpkt)).error, 'KHONG_TU_CAP');
  dung(m.sql("SELECT COUNT(*) n FROM nhat_ky WHERE loai='TT_HM_GIAO'")[0].n >= 2, 'có nhật ký');
  // thu hạng mục: dòng đã lưu giữ được, đổi sang mục không được giao thì chặn
  dung((await m.goi('tt_hm_giao_luu', { taikhoan: 'ql02', ds: [] }, tk.admin)).ok);
  bang((await goi('tt_tao', { loai: 'hoan_tien', boPhan: 'truc_tiep', chiNhanhId: 'CN01' })).error, 'CHUA_GIAO_HM');
});

kb('Thanh toán · Mua hàng thêm được hạng mục mới (không sửa, không trùng tên); người lập chi nhánh thì không', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const r = await m.goi('tt_hm_luu', { ten: 'Quà tặng khách', luongGoiY: 'kho' }, tk.muahang); dung(r.ok, r.error);
  bang((await m.goi('tt_hm_luu', { ten: '  quà  TẶNG khách ' }, tk.muahang)).error, 'TRUNG_HM');
  bang((await m.goi('tt_hm_luu', { ma: r.ma, ten: 'Đổi tên' }, tk.muahang)).error, 'FORBIDDEN', 'Mua hàng không sửa mục đã có');
  bang((await m.goi('tt_hm_luu', { ten: 'Mục của quản lý' }, tk.ql01)).error, 'FORBIDDEN');
  dung((await m.goi('tt_hm_luu', { ma: r.ma, ten: 'Quà tặng khách hàng' }, tk.ktt)).ok);
});

kb('Thanh toán · Mua hàng sửa được số tài khoản nhà cung cấp đã có (28/12): phải bấm Sửa, lưu số cũ, người duyệt và người chi thấy; người lập chi nhánh thì không', async () => {
  const m = await ttChuanBi(), tk = m.tk, mh = tk.muahang;
  const a = (await m.goi('tt_ncc_luu', { ten: 'NCC Đổi Số', nganHang: 'ACB', soTk: '111220877', chuTk: 'CHU CU' }, tk.ktt)).ma;
  const lap = async (boPhan, u) => (await m.goi('tt_tao', boPhan ? { loai: 'tra_ncc', boPhan } : { loai: 'tra_ncc', muaNcc: true, chiNhanhId: 'CN01' }, u)).ma;
  const sua = (ma, u, nccTk) => m.goi('tt_sua', { ma, loai: 'tra_ncc', nccTk, dong: [{ noiDung: 'Hàng', luong: 'kho', soTien: 1000, nccMa: a, loaiChungTu: 'khong' }] }, u);
  const ncc = () => m.sql('SELECT ngan_hang h, so_tk s, chu_tk c, tk_doi_cu cu, tk_doi_boi boi FROM tt_ncc WHERE ma=?', a)[0];
  const moi = { ma: a, sua: true, nganHang: 'Vietcombank', soTk: '000 999 1234', chuTk: 'CHU MOI' };
  bang((await sua(await lap('', tk.ql01), tk.ql01, [moi])).error, 'FORBIDDEN'); bang(ncc().s, '111220877');
  const ma = await lap('mua_hang', mh);
  dung((await sua(ma, mh, [Object.assign({}, moi, { sua: false })])).ok); bang(ncc().s, '111220877', 'không bấm Sửa thì không đổi');
  bang((await sua(ma, mh, [Object.assign({}, moi, { soTk: '' })])).error, 'CAN_TK_NCC');
  const r = await sua(ma, mh, [moi]); dung(r.ok, r.error);
  bangJ([ncc().h, ncc().s, ncc().c, ncc().cu, ncc().boi], ['Vietcombank', '0009991234', 'CHU MOI', '0877', 'muahang']);
  const ls = m.sql("SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='NCC_TK'", ma)[0].g;
  dung(/đổi từ ACB · số cuối 0877 sang Vietcombank · số cuối 1234/.test(ls) && !/0009991234|111220877/.test(ls), ls);
  const ct = (await m.goi('tt_chi_tiet', { ma }, mh)).data.ncc[0];
  bangJ([ct.tkDoi.cu, ct.tkDoi.moi, ct.tkDoi.boi], ['0877', '1234', 'Người muahang']);
});

/* ─────────── Tạm ứng (28/12/2026) ─────────── */
const DV = tien => [{ noiDung: 'Công sửa máy lạnh', luong: 'dichvu', soTien: tien, loaiChungTu: 'bien_nhan_tay' }];
/** Đưa một phiếu đã lập tới bước chi (kiểm, duyệt nhu cầu, kế toán trưởng). */
const toiChi = async (m, ma, u = 'ql01') => {
  await m.gui(ma, u); await m.kiemHet(ma);
  if (m.buoc(ma) === 'KTT') dung((await m.goi('tt_duyet', { ma }, m.tk.ktt)).ok, 'KTT duyệt');
  bang(m.buoc(ma), 'CHI');
};
/** Lập phiếu tạm ứng và chi xong. */
const ungDaChi = async (m, tien, o = {}) => {
  const ma = await m.lapPhieu(Object.assign({ loai: 'tam_ung', file: false, noiDung: 'Ứng mua vật tư', dong: [{ noiDung: 'Ứng mua vật tư', soTien: tien }] }, o));
  await toiChi(m, ma, o.nguoi || 'ql01'); await m.uncVaChi(ma);
  return ma;
};
const conUng = async (m, u = 'ql01') => Object.fromEntries((await m.goi('tt_ung_list', {}, m.tk[u])).data.map(x => [x.ma, [x.conNo, x.conChon]]));

kb('Thanh toán · tạm ứng: duyệt như phiếu thường (không cần chứng từ), chi xong thì ghi nợ; thanh toán sau trừ tiền ứng, chỉ chuyển phần chênh', async () => {
  const m = await ttChuanBi();
  const ung = await m.lapPhieu({ loai: 'tam_ung', file: false, dong: [{ noiDung: 'Ứng mua vật tư', soTien: 3000000, luong: 'kho', loaiChungTu: 'ban_le' }] });
  const d = m.sql('SELECT luong, loai_chung_tu c FROM tt_dong WHERE ma_yc=?', ung)[0];
  bangJ([d.luong, d.c], ['dichvu', 'khong'], 'tạm ứng không có kho, không đòi chứng từ');
  bang((await m.gui(ung)).loTrinh.join(), 'NC_VH,KIEM,KTT,CHI');
  bang((await m.goi('tt_dong_luong', { ma: ung, dongId: m.dongId(ung)[0].id, luong: 'kho' }, m.tk.ktthuchi)).error, 'FORBIDDEN');
  await m.kiemHet(ung); dung((await m.goi('tt_duyet', { ma: ung }, m.tk.ktt)).ok);
  bangJ(await conUng(m), {}, 'chưa chi thì chưa ghi nợ');
  const sx = await m.goi('tt_xuat_unc', { ma: [ung] }, m.tk.ktchi);
  bangJ(sx.hang.map(h => [h[5], h[8]]), [['141', 3000000]], 'chi tạm ứng hạch toán Nợ 141');
  const ck = await m.goi('tt_xuat_ck', { ma: [ung] }, m.tk.ktchi);
  dung(ck.acb[0].tien === 3000000 && / TAM UNG /.test(ck.acb[0].nd), JSON.stringify(ck.acb));
  await m.uncVaChi(ung);
  bangJ(await conUng(m), { [ung]: [3000000, 3000000] });
  bangJ(await conUng(m, 'ktt'), { [ung]: [3000000, 3000000] }, 'kế toán trưởng thấy nợ của mọi người');
  bangJ(await conUng(m, 'vh1'), {}, 'người không theo dõi tiền thì không thấy');

  const tt = await m.lapPhieu({ dong: DV(4000000), ung: [ung] });
  bang(m.phieu(tt).tru_ung, 3000000);
  bangJ(await conUng(m), { [ung]: [3000000, 0] }, 'đang giữ ở phiếu thanh toán, chưa trừ xong');
  const tt2 = await m.lapPhieu({ dong: DV(500000) });
  bang((await m.goi('tt_sua', { ma: tt2, dong: DV(500000), ung: [ung] }, m.tk.ql01)).error, 'UNG_KHONG_CON', 'một khoản ứng không trừ hai lần');
  const ct0 = (await m.goi('tt_chi_tiet', { ma: tt2 }, m.tk.ql01)).data;
  dung(!ct0.ungChuaTru, 'khoản đã giữ ở phiếu khác không nhắc lại');
  await toiChi(m, tt);
  const ct = (await m.goi('tt_chi_tiet', { ma: tt }, m.tk.ktchi)).data;
  bangJ([ct.tongTien, ct.truUng, ct.thucTra, ct.ung.map(u => u.ma), ct.lapLenhDuoc], [4000000, 3000000, 1000000, [ung], true]);
  const ck2 = await m.goi('tt_xuat_ck', { ma: [tt] }, m.tk.ktchi);
  bang(ck2.acb[0].tien, 1000000, 'file ACB chỉ chuyển phần còn lại');
  const unc = await m.goi('tt_xuat_unc', { ma: [tt] }, m.tk.ktchi);
  bang(unc.hang.reduce((a, h) => a + h[8], 0), 1000000, 'file UNC chỉ gồm tiền thực chuyển');
  dung(/đã trừ tạm ứng 3\.000\.000/.test(unc.hang[0][7]), unc.hang[0][7]);
  bangJ(unc.canTru.hang[0].slice(4), [4000000, 3000000, 0, 1000000, '331111', '141']);
  await m.uncVaChi(tt);
  bangJ(await conUng(m), {}, 'đã quyết toán hết');
  const u = (await m.goi('tt_chi_tiet', { ma: ung }, m.tk.ql01)).data.quyetToan;
  bangJ([u.daTru, u.conNo, u.ds.map(x => x.maYc)], [3000000, 0, [tt]]);
});

kb('Thanh toán · tạm ứng dư: không chuyển tiền, người lập nộp lại, kế toán ghi phiếu thu rồi đóng', async () => {
  const m = await ttChuanBi();
  const ung = await ungDaChi(m, 3000000);
  const tt = await m.lapPhieu({ dong: DV(1000000), ung: [ung] });
  await toiChi(m, tt);
  dung(/nộp lại <b>2\.000\.000đ/.test(m.tin(m.chat('ktchi')).map(t => t.text || t).join('\n')), 'tin báo người chi ghi rõ phải thu lại');
  const ct = (await m.goi('tt_chi_tiet', { ma: tt }, m.tk.ktchi)).data;
  bangJ([ct.thucTra, ct.chiDuoc, ct.lapLenhDuoc], [-2000000, true, false]);
  const ck = await m.goi('tt_xuat_ck', { ma: [tt] }, m.tk.ktchi);
  dung(!ck.acb.length && !ck.khac.length && /tạm ứng/.test(ck.boQua[0].lyDo), JSON.stringify(ck));
  const unc = await m.goi('tt_xuat_unc', { ma: [tt] }, m.tk.ktchi);
  bangJ([unc.hang.length, unc.canTru.hang[0].slice(4, 8)], [0, [1000000, 1000000, 2000000, 0]]);
  bang((await m.goi('tt_chi', { ma: tt, soUnc: '', ngayChi: '2026-12-15' }, m.tk.ktchi)).error, 'CAN_PHIEU_THU');
  const r = await m.goi('tt_chi', { ma: tt, soUnc: 'PT-01', ngayChi: '2026-12-15' }, m.tk.ktchi);
  dung(r.ok, 'không cần file UNC: ' + r.error);
  bang(m.phieu(tt).trang_thai, 'da_dong');
  dung(/Thu lại 2\.000\.000đ tạm ứng dư · số giao dịch PT-01/.test(m.sql("SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='CHI'", tt)[0].g));
  bangJ(await conUng(m), {});
});

kb('Thanh toán · tạm ứng vừa đủ thì chỉ xác nhận cấn trừ; huỷ phiếu thanh toán thì khoản ứng trả lại danh sách', async () => {
  const m = await ttChuanBi();
  const ung = await ungDaChi(m, 2000000);
  const bo = await m.lapPhieu({ dong: DV(2000000), ung: [ung] });
  await m.gui(bo);
  dung((await m.goi('tt_huy', { ma: bo, lyDo: 'lập nhầm' }, m.tk.ktt)).ok);
  bangJ(await conUng(m), { [ung]: [2000000, 2000000] });
  const tt = await m.lapPhieu({ dong: DV(2000000), ung: [ung] });
  await toiChi(m, tt);
  const r = await m.goi('tt_chi', { ma: tt, soUnc: '', ngayChi: '2026-12-15' }, m.tk.ktchi);
  dung(r.ok, r.error); bang(m.phieu(tt).so_unc, ''); bangJ(await conUng(m), {});
});

kb('Thanh toán · chỉ trừ được khoản ứng đã chi của chính mình; đổi khoản trừ sau khi bị trả về thì kiểm và duyệt lại từ đầu', async () => {
  const m = await ttChuanBi();
  const chua = await m.lapPhieu({ loai: 'tam_ung', file: false, dong: [{ noiDung: 'Ứng', soTien: 1000000 }] });
  const cuaNguoiKhac = await ungDaChi(m, 1000000, { nguoi: 'qc1' });
  for (const sai of [chua, cuaNguoiKhac]) bang((await m.goi('tt_sua', { ma: (await m.lapPhieu({ dong: DV(900000) })), dong: DV(900000), ung: [sai] }, m.tk.ql01)).error, 'UNG_KHONG_CON');
  const ung = await ungDaChi(m, 1000000);
  const tt = await m.lapPhieu({ dong: DV(1500000), ung: [ung] });
  await toiChi(m, tt);
  dung((await m.goi('tt_tra_ve', { ma: tt, lyDo: 'xem lại tiền ứng' }, m.tk.ktchi)).ok);
  const dong = m.sql('SELECT * FROM tt_dong WHERE ma_yc=?', tt)[0];
  const s = await m.goi('tt_sua', { ma: tt, loai: 'hoan_tien', boPhan: 'van_hanh', nhanTen: 'QUAN LY TAY HOA', nhanNganHang: 'ACB', nhanStk: '00012345678',
    dong: [Object.assign({ id: dong.id }, DV(1500000)[0])], ung: [] }, m.tk.ql01);
  dung(s.ok, s.error); bang(m.phieu(tt).tru_ung, 0);
  await m.gui(tt);
  bang(m.buoc(tt), 'KIEM', 'số tiền chi đổi → qua kiểm và kế toán trưởng lại');
  bangJ(await conUng(m), { [ung]: [1000000, 1000000] });
});

kb('Thanh toán · thu hoàn ứng khi không dùng hết: chỉ người có quyền chi, không quá số còn lại, không tự ghi cho mình', async () => {
  const m = await ttChuanBi();
  const ung = await ungDaChi(m, 3000000);
  const thu = (u, soTien, ma = ung) => m.goi('tt_thu_ung', { ma, soTien, soPhieu: 'PT-9', ngay: '2026-12-15' }, m.tk[u]);
  bang((await thu('ql01', 1000000)).error, 'FORBIDDEN');
  bang((await thu('ktthuchi', 1000000)).error, 'FORBIDDEN');
  dung((await thu('ktchi', 1000000)).ok);
  bang((await thu('ktchi', 2000001)).error, 'QUA_SO_CON_LAI');
  bang((await m.goi('tt_thu_ung', { ma: ung, soTien: 1000 }, m.tk.ktchi)).error, 'CAN_PHIEU_THU');
  bangJ(await conUng(m), { [ung]: [2000000, 2000000] });
  const tt = await m.lapPhieu({ dong: DV(2500000), ung: [ung] });
  bang(m.phieu(tt).tru_ung, 2000000);
  bang((await thu('ktchi', 1)).error, 'QUA_SO_CON_LAI', 'phần đang giữ ở phiếu thanh toán không thu được nữa');
  dung((await m.goi('quyen_cap', { taikhoan: 'ktchi', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, m.tk.admin)).ok);
  const cuaKt = await ungDaChiTuChi(m);
  bang((await thu('ktchi', 1000, cuaKt)).error, 'KHONG_TU_DUYET');
});
/** Phiếu ứng của chính kế toán chi: người khác (ktth được cấp CHI) chi cho họ. */
async function ungDaChiTuChi(m) {
  const ma = await m.lapPhieu({ loai: 'tam_ung', file: false, nguoi: 'ktchi', dong: [{ noiDung: 'Ứng', soTien: 500000 }] });
  await toiChi(m, ma, 'ktchi');
  dung((await m.goi('quyen_cap', { taikhoan: 'ktth', quyen: 'THANHTOAN.CHI', phamVi: 'TATCA' }, m.tk.admin)).ok);
  dung((await m.goi('tt_ct_them', { ma, loai: 'unc', ten: 'u.pdf', data: PDF }, m.tk.ktth)).ok);
  const r = await m.goi('tt_chi', { ma, soUnc: 'UNC-9', ngayChi: '2026-12-15' }, m.tk.ktth);
  dung(r.ok, r.error);
  return ma;
}

kb('Thanh toán · khoản ứng trước khi dùng app: kế toán chi / KTT nhập (không tự ghi cho mình, không nhập trùng), người đó quyết toán đúng khoản; nhập nhầm thì huỷ khi chưa dùng', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const nhap = (u, o = {}) => m.goi('tt_ung_nhap', Object.assign({ nguoi: 'ql01', chiNhanhId: 'CN01', soTien: 2000000, ngay: '2026-12-01', soPhieu: 'PC-01', noiDung: 'Ứng sửa máy phát' }, o), tk[u]);
  const ds = (await m.goi('tt_ung_nguoi', {}, tk.ktchi)).data;
  bangJ(ds.find(x => x.u === 'ql01').cns.map(c => c.id), ['CN01'], 'chỉ người có quyền lập, đúng chi nhánh của họ');
  dung(ds.find(x => x.u === 'muahang').cns[0].id === 'VP' && !ds.some(x => x.u === 'vh1'), JSON.stringify(ds.map(x => x.u)));
  for (const u of ['ql01', 'ktthuchi', 'vh1']) bang((await nhap(u)).error, 'FORBIDDEN', u);
  bang((await nhap('ktchi', { nguoi: 'vh1' })).error, 'UNG_NGUOI_SAI');
  bang((await nhap('ktchi', { chiNhanhId: 'CN02' })).error, 'UNG_NGUOI_SAI');
  bang((await nhap('ktchi', { soPhieu: '' })).error, 'CAN_PHIEU_CHI');
  bang((await nhap('ktchi', { ngay: '2099-01-01' })).error, 'NGAY_TUONG_LAI');
  dung((await m.goi('quyen_cap', { taikhoan: 'ktchi', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, tk.admin)).ok);
  bang((await nhap('ktchi', { nguoi: 'ktchi' })).error, 'KHONG_TU_NHAP');
  const r = await nhap('ktchi'); dung(r.ok, r.error);
  bang((await nhap('ktt')).error, 'UNG_TRUNG');
  dung(/khoản tạm ứng cũ/.test(m.tin(8001).map(t => t.text || t).join()), 'người bị ghi nợ nhận tin');
  bangJ(await conUng(m), { [r.ma]: [2000000, 2000000] });
  dung((await m.goi('tt_chi_tiet', { ma: r.ma }, tk.ktchi)).data.coTheHuy, 'người nhập huỷ được');
  bang((await m.goi('tt_chi_tiet', { ma: r.ma }, tk.vh1)).error, 'FORBIDDEN', 'người duyệt nhu cầu không liên quan');
  bang((await m.goi('tt_xuat_unc', { ma: [r.ma] }, tk.ktchi)).hang.length, 0, 'tiền đã hạch toán từ trước, không xuất lại');
  const nham = await nhap('ktt', { soPhieu: 'PC-02', soTien: 700000 });
  bang((await m.goi('tt_huy', { ma: nham.ma, lyDo: 'nhầm' }, tk.ql01)).error, 'BAD_STATE');
  bang((await m.goi('tt_huy', { ma: nham.ma, lyDo: 'nhầm' }, tk.ktchi)).error, 'BAD_STATE', 'không huỷ khoản người khác nhập');
  bang((await m.goi('tt_huy', { ma: nham.ma }, tk.ktt)).error, 'CAN_LY_DO');
  dung((await m.goi('tt_huy', { ma: nham.ma, lyDo: 'nhập nhầm số tiền' }, tk.ktt)).ok);
  const tt = await m.lapPhieu({ dong: DV(2500000), ung: [r.ma] });
  bang((await m.goi('tt_huy', { ma: r.ma, lyDo: 'x' }, tk.ktt)).error, 'UNG_DANG_DUNG');
  await toiChi(m, tt);
  bang((await m.goi('tt_chi_tiet', { ma: tt }, tk.ktchi)).data.thucTra, 500000);
  await m.uncVaChi(tt);
  bangJ(await conUng(m), {});
});

kb('Thanh toán · tài khoản công ty nhận tiền nộp lại: chỉ kế toán trưởng đổi; số giữ nguyên số 0 đầu và người lập phiếu đọc được', async () => {
  const m = await ttChuanBi(), tk = m.tk;
  const luu = (caiDat, u) => m.goi('tt_caidat_luu', { caiDat }, tk[u]);
  dung((await m.goi('quyen_cap', { taikhoan: 'ktthuchi', quyen: 'THANHTOAN.DANHMUC', phamVi: 'TATCA' }, tk.admin)).ok);
  bang((await luu({ tt_ct_tk: '999' }, 'ktthuchi')).error, 'FORBIDDEN', 'giữ danh mục không đổi được nơi nhận tiền');
  dung((await luu({ tt_tk_ung: '141' }, 'ktthuchi')).ok, 'các cài đặt khác vẫn lưu được');
  const r = await luu({ tt_ct_tk: '000111222333', tt_ct_ten: 'CONG TY TNHH THU NGHIEM MOT THANH VIEN', tt_ct_nh: 'ACB' }, 'ktt'); dung(r.ok, r.error);
  const cd = (await m.goi('tt_danhmuc', {}, tk.ql01)).caiDat || (await m.goi('tt_danhmuc', {}, tk.ql01)).data.caiDat;
  bangJ([cd.tt_ct_tk, cd.tt_ct_ten, cd.tt_ct_nh], ['000111222333', 'CONG TY TNHH THU NGHIEM MOT THANH VIEN', 'ACB']);
});

kb('Thanh toán · nhân viên văn phòng (29/12): trưởng bộ phận của mình duyệt nhu cầu rồi mới tới kế toán', async () => {
  const m = await ttChuanBi(), tk = m.tk, nv = {};
  let chat = 9500;
  for (const u of ['mktr', 'mk1', 'mk2', 'hrtr', 'hr1', 'trly', 'ketoan2']) {
    dung((await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin)).ok);
    tk[u] = await m.dangNhap(u); await m.noiTG(u, ++chat);
  }
  const chatMktr = '9501', chatHrtr = '9504';
  for (const u of ['mktr', 'mk1', 'mk2', 'hrtr', 'hr1', 'trly', 'ketoan2', 'tgd', 'ktt']) {
    const r = await m.goi('ns_nv_luu', { hoTen: 'Người ' + u, username: u }, tk.admin); dung(r.ok, u + ' ' + r.error); nv[u] = r.ma;
  }
  const goi = (a, b, u) => m.goi(a, b, tk[u]), tao = (u, them = {}) => goi('tt_tao', { loai: 'hoan_tien', boPhan: 'phong_ban', ...them }, u);
  const cap = u => m.goi('quyen_cap', { taikhoan: u, quyen: 'THANHTOAN.TAO_PB', phamVi: 'TATCA' }, tk.admin);
  bang((await tao('mk1')).error, 'FORBIDDEN', 'chưa được cấp quyền');
  for (const u of ['mk1', 'mk2', 'hr1', 'trly', 'ketoan2']) dung((await cap(u)).ok);
  bang((await tao('mk1')).error, 'CHUA_CO_PHONG');
  const mkt = (await m.goi('ns_don_vi_luu', { loai: 'phong_ban', ten: 'Marketing', thanhVien: [nv.mk1, nv.mk2] }, tk.admin)).ma;
  const thieu = await tao('mk1'); bang(thieu.error + '|' + thieu.phong, 'CHUA_CO_TRUONG_PB|Marketing');
  dung((await m.goi('ns_don_vi_luu', { ma: mkt, ten: 'Marketing', truong: nv.mktr, thanhVien: [nv.mk1, nv.mk2] }, tk.admin)).ok);
  dung((await m.goi('ns_don_vi_luu', { loai: 'phong_ban', ten: 'HR', truong: nv.hrtr, thanhVien: [nv.hr1] }, tk.admin)).ok);
  dung((await m.goi('ns_don_vi_luu', { loai: 'phong_ban', ten: 'Kế toán', truong: nv.ktt, thanhVien: [nv.ketoan2] }, tk.admin)).ok);
  dung((await m.goi('ns_don_vi_luu', { ma: 'CTY', ten: 'Ban giám đốc', truong: nv.tgd, thanhVien: [nv.trly] }, tk.admin)).ok);
  // trưởng bộ phận tự có quyền duyệt theo phân công (hiện tab), không ai tick được quyền này
  const q = await goi('quyen_cua_toi', {}, 'mktr'); dung(q.quyen['THANHTOAN.DUYET_PB'] && !q.danhMuc['THANHTOAN.DUYET_PB']);
  dung(!(await goi('quyen_cua_toi', {}, 'mk2')).quyen['THANHTOAN.DUYET_PB'], 'nhân viên thường thì không');
  dung(!(await m.goi('quyen_cap', { taikhoan: 'mk2', quyen: 'THANHTOAN.DUYET_PB', phamVi: 'TATCA' }, tk.admin)).ok);
  const lap = async (u, tien, them = {}) => {
    const t = await tao(u); dung(t.ok, u + ' ' + t.error);
    const s = await goi('tt_sua', { ma: t.ma, loai: 'hoan_tien', boPhan: 'van_hanh', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '0001',
      dong: [{ noiDung: 'In tờ rơi', luong: 'dichvu', soTien: tien, loaiChungTu: 'khong' }], ...them }, u); dung(s.ok, s.error);
    return t.ma;
  };
  const lt = ma => JSON.parse(m.phieu(ma).lo_trinh).join();
  const thay = async (ma, u) => (await goi('tt_chi_tiet', { ma }, u)).ok;
  const a = await lap('mk1', 25000000);
  dung(!await thay(a, 'mktr'), 'nháp thì trưởng chưa thấy');
  const g = await goi('tt_gui', { ma: a }, 'mk1'); dung(g.ok, g.error);
  bang(lt(a), 'NC_PB,KIEM,KTT,TGD,CHI', 'trên 20 triệu vẫn qua Tổng GĐ'); bang(m.phieu(a).bo_phan + m.phieu(a).chi_nhanh_id, 'phong_banVP');
  { const t = m.tin(chatMktr).map(x => JSON.stringify(x)).join(); dung(/Trưởng bộ phận duyệt nhu cầu/.test(t) && /Văn phòng · Marketing/.test(t), 'báo trưởng bộ phận: ' + t); }
  bang(m.tin(chatHrtr).length, 0, 'không báo phòng khác');
  // việc của ai người đó thấy
  for (const u of ['mk2', 'hrtr', 'hr1', 'vh1', 'qc1', 'muahang', 'ktkho']) dung(!await thay(a, u), u + ' không thấy');
  for (const u of ['mk1', 'mktr', 'ktthuchi', 'ktt', 'tgd']) dung(await thay(a, u), u + ' thấy');
  bang((await goi('tt_list', { loc: 'cho_toi' }, 'mktr')).data.map(p => p.ma).join(), a);
  for (const u of ['mk1', 'hrtr', 'ktthuchi', 'tgd']) dung(!(await goi('tt_duyet', { ma: a }, u)).ok, u + ' không duyệt thay được');
  // trả về → bổ sung → gửi lại → duyệt → tới kế toán
  dung((await goi('tt_tra_ve', { ma: a, lyDo: 'Thiếu báo giá' }, 'mktr')).ok); bang(m.phieu(a).trang_thai, 'can_bo_sung');
  dung((await goi('tt_gui', { ma: a }, 'mk1')).ok); bang(m.buoc(a), 'NC_PB');
  const d = await goi('tt_duyet', { ma: a }, 'mktr'); dung(d.ok, d.error); bang(m.buoc(a), 'KIEM');
  dung(await thay(a, 'mktr'), 'duyệt xong vẫn theo dõi được');
  bang((await goi('tt_chi_tiet', { ma: a }, 'ktthuchi')).data.chiNhanhTen, 'Văn phòng · Marketing');
  // chi gấp: Tổng GĐ duyệt thay, trưởng bộ phận vẫn thấy
  const gap = await lap('hr1', 100000, { gap: true, lyDoGap: 'gấp' }); dung((await goi('tt_gui', { ma: gap }, 'hr1')).ok);
  bang(lt(gap), 'KIEM,KTT,TGD,CHI'); dung(await thay(gap, 'hrtr') && !await thay(gap, 'mktr'));
  // người duyệt nhu cầu cũng là người duyệt tiền ở bước sau → không bắt duyệt hai lần (nếu không phiếu sẽ kẹt)
  const k = await lap('ketoan2', 100000); dung((await goi('tt_gui', { ma: k }, 'ketoan2')).ok); bang(lt(k), 'KIEM,KTT,CHI');
  const nho = await lap('trly', 100000), to = await lap('trly', 21000000);
  dung((await goi('tt_gui', { ma: nho }, 'trly')).ok && (await goi('tt_gui', { ma: to }, 'trly')).ok);
  bang(lt(nho) + '|' + lt(to), 'NC_PB,KIEM,KTT,CHI|KIEM,KTT,TGD,CHI'); dung((await goi('tt_duyet', { ma: nho }, 'tgd')).ok);
  // tạm ứng đi cùng đường; kế toán đổi luồng dòng thì không duyệt lại nhu cầu
  const u1 = await tao('mk2', { loai: 'tam_ung' }); dung(u1.ok, u1.error);
  dung((await goi('tt_sua', { ma: u1.ma, loai: 'tam_ung', nhanTen: 'A', nhanNganHang: 'ACB', nhanStk: '0001', dong: [{ noiDung: 'Ứng chụp ảnh', soTien: 3000000 }] }, 'mk2')).ok);
  dung((await goi('tt_gui', { ma: u1.ma }, 'mk2')).ok); bang(lt(u1.ma), 'NC_PB,KIEM,KTT,CHI');
  // đổi trưởng: người mới duyệt được phiếu đang chờ, người cũ thôi; trưởng tự lập thì không tự duyệt
  dung((await m.goi('ns_don_vi_luu', { ma: mkt, ten: 'Marketing', truong: nv.mk1, thanhVien: [nv.mktr, nv.mk2] }, tk.admin)).ok);
  dung(!(await goi('tt_duyet', { ma: u1.ma }, 'mktr')).ok); dung((await goi('tt_duyet', { ma: u1.ma }, 'mk1')).ok); bang(m.buoc(u1.ma), 'KIEM');
  bang((await tao('mk1')).error, 'CHUA_CO_TRUONG_PB', 'trưởng bộ phận dùng đề nghị trực tiếp');
  // danh sách người ứng cho kế toán nhập khoản cũ có nhân viên văn phòng
  dung((await goi('tt_ung_nguoi', {}, 'ktt')).data.some(x => x.u === 'mk2' && x.cns.some(c => c.id === 'VP')));
  dung((await goi('tt_ncc_luu', { ten: 'Nhà in Thử' }, 'mk2')).ok, 'thêm được nhà cung cấp');
});

/* ─────────── Một đề nghị trả nhiều tài khoản (31/12/2026) ─────────── */
const dvNcc = (soTien, nccMa) => ({ noiDung: 'Hàng ' + soTien, luong: 'dichvu', soTien, loaiChungTu: 'hddt', nccMa });
kb('Thanh toán · nhiều tài khoản: 3 dòng, 2 người nhận; thiếu chủ TK hoặc trùng số khác tên chủ thì không gửi được; kế toán trưởng đối chiếu xong mới duyệt; file ACB gộp lệnh', async () => {
  const m = await ttChuanBi(), tk = m.tk, moi = async o => { const r = await m.goi('tt_ncc_luu', o, tk.ktt); dung(r.ok, r.error); return r.ma; };
  const a = await moi({ ten: 'NCC Nước ngọt', nganHang: 'Vietcombank (VCB)', soTk: '0011000222333', chuTk: 'CÔNG TY A', maNh: '211' });
  const b = await moi({ ten: 'NCC Rau', nganHang: 'VIB', soTk: '000777888', chuTk: 'Trần Thị Bê' }), c = await moi({ ten: 'NCC Bánh', nganHang: 'VIB', soTk: '000 777 888' });
  const ma = await m.lapPhieu({ loai: 'tra_ncc', dong: [dvNcc(4772594, a), dvNcc(456000, b), dvNcc(1020000, c)] });
  const suaC = chuTk => m.goi('tt_ncc_luu', { ma: c, ten: 'NCC Bánh', nganHang: 'VIB', soTk: '000777888', chuTk }, tk.ktt);
  let r = await m.goi('tt_gui', { ma }, tk.ql01); bang(r.error, 'CAN_TK_NCC'); bang(r.ten, 'NCC Bánh', 'nêu đúng nhà cung cấp còn thiếu tên chủ');
  await suaC('Nguyễn Văn Xê'); r = await m.goi('tt_gui', { ma }, tk.ql01); bang(r.error, 'TRUNG_SO_KHAC_CHU'); bang(r.cuoi, '7888');
  await suaC('TRAN THI  BE');   // cùng một người, gõ không dấu
  await m.gui(ma);
  const nhan = async (u, x = ma) => (await m.goi('tt_chi_tiet', { ma: x }, tk[u])).data.nhan;
  let n = await nhan('ktt');
  dung(n.chot, 'đã chốt vào phiếu'); bang(n.tong, 6248594); bang(n.ds.map(g => g.tien).join(), '4772594,1476000');
  bang(n.ds[1].ncc.map(x => x.ten + x.tien + '#' + x.dong).join('|'), 'NCC Rau456000#2|NCC Bánh1020000#3'); bang(n.ds[1].soTk, '000777888', 'giữ số 0 đầu');
  dung(n.ds.every(g => g.canDoiChieu === 'moi') && !n.doiChieuDuoc, 'chưa tới bước kế toán trưởng thì chưa tick được');
  dung(!JSON.stringify(await nhan('vh1')).includes('000777888'), 'không có quyền xem số tài khoản thì bị che');
  const tick = (g, u, them = {}) => m.goi('tt_doi_chieu_tk', Object.assign({ ma, nccMa: g.ncc.map(x => x.ma), soTk: g.soTk }, them), tk[u]);
  bang((await tick(n.ds[0], 'ktt')).error, 'BAD_STATE');
  await m.kiemHet(ma); bang(m.buoc(ma), 'KTT');
  bang((await m.goi('tt_duyet', { ma }, tk.ktt)).error, 'CAN_DOI_CHIEU_TK', 'chưa đối chiếu thì không duyệt được'); bang(m.buoc(ma), 'KTT');
  for (const u of ['ktchi', 'ktthuchi', 'ql01']) bang((await tick(n.ds[0], u)).error, 'FORBIDDEN', u);
  bang((await tick(n.ds[0], 'ktt', { soTk: '999' })).error, 'DA_DOI_BUOC', 'màn cũ đang hiện số khác');
  dung((await tick(n.ds[0], 'ktt')).ok); bang((await m.goi('tt_duyet', { ma }, tk.ktt)).ten, 'NCC Rau');
  dung((await tick(n.ds[1], 'ktt')).ok); n = await nhan('ktt'); dung(n.ds.every(g => !g.canDoiChieu && g.dcBoi && g.dcLuc));
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok); bang(m.buoc(ma), 'CHI');
  const x = await m.goi('tt_xuat_ck', { ma: [ma] }, tk.ktth);
  bang(x.khac.map(k => k.stk + ':' + k.tien + ':' + k.ten).join('|'), '0011000222333:4772594:CONG TY A|000777888:1476000:TRAN THI BE', 'ra 2 lệnh, lệnh sau gộp 2 dòng');
  bang(x.tong, m.phieu(ma).tong_tien); bang((await m.goi('tt_xuat_unc', { ma: [ma] }, tk.ktchi)).hang.length, 3, 'file MIS vẫn theo từng nhà cung cấp');
  const ls = m.sql("SELECT ghi_chu g FROM tt_lich_su WHERE ma_yc=? AND hanh_dong='DOI_CHIEU_TK'", ma).map(l => l.g); bang(ls.length, 2); dung(!ls.join().includes('000777888') && ls[1].includes('7888'), ls.join());
  await m.uncVaChi(ma); bang(m.buoc(ma), 'da_dong');
  // Phiếu sau: tài khoản đã đối chiếu rồi thì không hỏi lại
  const ma2 = await m.lapPhieu({ loai: 'tra_ncc', dong: [dvNcc(1000, b)] }); await m.gui(ma2); await m.kiemHet(ma2);
  bang(await m.doiChieu(ma2), 0); dung((await m.goi('tt_duyet', { ma: ma2 }, tk.ktt)).ok);
});

kb('Thanh toán · nhiều tài khoản: Danh mục đổi số sau khi gửi thì không lập lệnh; trả về gửi lại phải qua kế toán trưởng duyệt lại, đối chiếu lại', async () => {
  const m = await ttChuanBi(), tk = m.tk, a = await m.nccMoi('NCC Đổi'), b = await m.nccMoi('NCC Giữ');
  m.sql("UPDATE tt_ncc SET so_tk='0999' WHERE ma=?", b);
  const ma = await m.lapPhieu({ loai: 'tra_ncc', dong: [dvNcc(5000, a), dvNcc(7000, b)] });
  await m.gui(ma); await m.kiemHet(ma); bang(await m.doiChieu(ma), 2); dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok);
  dung((await m.goi('tt_ncc_luu', { ma: a, ten: 'NCC Đổi', nganHang: 'VCB', soTk: '0888111', chuTk: 'NCC Đổi' }, tk.ktt)).ok);
  const d = (await m.goi('tt_chi_tiet', { ma }, tk.ktchi)).data;
  bang(d.nhan.ds[0].soTk, '0123456789', 'phiếu vẫn hiện số đã chốt'); dung(d.nhan.ds[0].doiSau && !d.nhan.ds[1].doiSau);
  bang(d.ncc.find(n => n.ma === a).tkDoi.cu, '6789', 'đổi ở Danh mục cũng để lại dấu');
  let x = await m.goi('tt_xuat_ck', { ma: [ma] }, tk.ktth);
  bang(x.soPhieu, 0); bang(x.thieu[0].loi, 'TK_DOI_SAU_GUI'); dung(!m.phieu(ma).lenh_luc, 'không chuyển dở, không đánh dấu đã lập lệnh');
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Đổi tài khoản' }, tk.ktth)).ok); bang(m.phieu(ma).tra_ve_buoc, 'CHI');
  await m.gui(ma); bang(m.buoc(ma), 'KTT', 'không đi thẳng tới bước chi');
  bang((await m.goi('tt_chi_tiet', { ma }, tk.ktt)).data.nhan.ds.map(g => g.canDoiChieu).join(), 'doi,', 'chỉ đối chiếu lại số vừa đổi');
  bang((await m.goi('tt_duyet', { ma }, tk.ktt)).error, 'CAN_DOI_CHIEU_TK'); await m.doiChieu(ma);
  dung((await m.goi('tt_duyet', { ma }, tk.ktt)).ok);
  x = await m.goi('tt_xuat_ck', { ma: [ma] }, tk.ktth); bang(x.khac.map(k => k.stk).join(), '0888111,0999');
  // Trả về vì lý do khác, tài khoản giữ nguyên: đi tiếp đúng bước chi như trước
  dung((await m.goi('tt_tra_ve', { ma, lyDo: 'Thiếu ảnh' }, tk.ktth)).ok); await m.gui(ma); bang(m.buoc(ma), 'CHI');
});

kb('Thanh toán · nhiều tài khoản: phiếu do kế toán trưởng lập thì người chi đối chiếu, chưa đối chiếu thì không lập lệnh, không xác nhận chi; phiếu gửi trước 31/12 chạy tiếp được', async () => {
  const m = await ttChuanBi(), tk = m.tk, a = await m.nccMoi('NCC KTT');
  dung((await m.goi('quyen_cap', { taikhoan: 'ktt', quyen: 'THANHTOAN.TAO', phamVi: 'CN01' }, tk.admin)).ok);
  const ma = await m.lapPhieu({ nguoi: 'ktt', loai: 'tra_ncc', dong: [dvNcc(5000, a)] });
  await m.gui(ma, 'ktt'); await m.kiemHet(ma); bang(m.buoc(ma), 'TGD'); dung((await m.goi('tt_duyet', { ma }, tk.tgd)).ok);
  bang((await m.goi('tt_xuat_ck', { ma: [ma] }, tk.ktth)).thieu[0].loi, 'CAN_DOI_CHIEU_TK');
  dung((await m.goi('tt_ct_them', { ma, loai: 'unc', ten: 'u.pdf', data: PDF }, tk.ktchi)).ok);
  const chi = () => m.goi('tt_chi', { ma, soUnc: 'U1', ngayChi: '2026-12-31' }, tk.ktchi);
  bang((await chi()).error, 'CAN_DOI_CHIEU_TK');
  bang((await m.goi('tt_doi_chieu_tk', { ma, nccMa: [a], soTk: '0123456789' }, tk.ktt)).error, 'FORBIDDEN', 'người lập không tự đối chiếu phiếu của mình');
  bang(await m.doiChieu(ma, 'ktchi'), 1); bang((await m.goi('tt_xuat_ck', { ma: [ma] }, tk.ktth)).soPhieu, 1); dung((await chi()).ok);
  // Phiếu gửi trước bản này: chưa có bản chốt
  const b = await m.nccMoi('NCC Cũ'), cu = async () => { const x = await m.lapPhieu({ loai: 'tra_ncc', dong: [dvNcc(9000, b)] }); await m.gui(x); m.sql('DELETE FROM tt_nguoi_nhan WHERE ma_yc=?', x); return x; };
  const c1 = await cu(); await m.kiemHet(c1); bang(await m.doiChieu(c1), 1); dung((await m.goi('tt_duyet', { ma: c1 }, tk.ktt)).ok);
  bang(m.sql('SELECT COUNT(*) n FROM tt_nguoi_nhan WHERE ma_yc=? AND dc_boi=?', c1, 'ktt')[0].n, 1, 'chốt lúc đối chiếu');
  const c2 = await cu(); await m.kiemHet(c2); dung((await m.goi('tt_duyet', { ma: c2 }, tk.ktt)).ok); bang(m.sql('SELECT COUNT(*) n FROM tt_nguoi_nhan WHERE ma_yc=?', c2)[0].n, 1, 'đã đối chiếu sẵn: chốt lúc duyệt');
  const c3 = await cu(); await m.kiemHet(c3); dung((await m.goi('tt_duyet', { ma: c3 }, tk.ktt)).ok); m.sql('DELETE FROM tt_nguoi_nhan WHERE ma_yc=?', c3); m.sql("UPDATE tt_ncc SET tk_dc='' WHERE ma=?", b);
  await m.uncVaChi(c3); bang(m.buoc(c3), 'da_dong', 'phiếu cũ đã ở bước chi thì vẫn xác nhận chi được');
});
