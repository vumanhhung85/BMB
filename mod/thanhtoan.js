/* ════════════════════════════════════════════════════════════════════════
   MODULE "THANH TOÁN NỘI BỘ" — cắm vào vỏ admin.html (14/12/2026).
   NHÃN data-hd="tt-…" (30/12/2026) trên nút / khối của form lập phiếu là chỗ robot "Chỉ cho tôi" của mod/huongdan.js bám vào.
   Đổi tên hay bỏ nhãn thì sửa ROBOT trong mod/huongdan.js cùng lần; bộ thử gd-huong-dan.mjs (kho BMB-worker) báo đỏ nếu thiếu.
   Đề nghị thanh toán thay giấy + ảnh Zalo: lập phiếu nhiều dòng (hàng nhập kho / dịch vụ), chụp chứng từ,
   duyệt theo lộ trình (trưởng Vận hành / QC → kế toán kiểm theo dòng → kế toán trưởng → Tổng GĐ nếu vượt ngưỡng
   → kế toán thanh toán ghi UNC), trả về / gửi lại, xuất Excel UNC nhập MIS.
   Mọi luật (ai duyệt bước nào, tách nhiệm vụ, phạm vi chi nhánh) do Worker quyết — giao diện chỉ hiện nút theo
   cờ máy chủ trả về (toiLam, coTheSua, coTheHuy, kiemDuoc). Chứng từ tải qua action tt_ct_tai (không có link công khai).
   Mọi id/lớp CSS bắt đầu bằng "mtt". Đăng ký window.BMB_MOD.thanhtoan = { mo(khung, ctx, view), dongKhiBack() }.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let KIEM_LAI = new Set();
  let C = null, K = null, DM = null, DS = [], TAB = 'cho', DANG_TAI = false, LOP = [], CT = null, SUA = null, CHON = new Set(), NHIP = 0, PN = [];
  let VIEW = (function () { try { return localStorage.getItem('bmb_tt_view') === 'ds' ? 'ds' : 'kb'; } catch (e) { return 'kb'; } })();
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tien = n => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
  const soTien = v => { const n = Number(String(v == null ? '' : v).replace(/[^\d]/g, '')); return Number.isFinite(n) ? n : 0; };
  const p2 = n => String(n).padStart(2, '0');
  const homNay = () => { const d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); };
  const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const gio = s => { if (!s) return ''; const d = new Date(s); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
  const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], THU_DAI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  /** 'YYYY-MM-DD' → 'T5 17/12' (ngắn) hoặc 'Thứ 5 17/12'. */
  const dotTxt = (s, dai) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); if (!m) return ''; const t = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).getUTCDay(); return (dai ? THU_DAI : THU)[t] + ' ' + m[3] + '/' + m[2]; };
  /** Mốc giờ (chuỗi giờ VN từ máy chủ) → '12:00 Thứ 2 14/12'. */
  const mocTxt = s => s ? s.slice(11, 16) + ' ' + dotTxt(s, true) : '';
  const tuLuc = s => { if (!s) return ''; const ph = Math.round((Date.now() - new Date(s)) / 60000); return ph < 60 ? ph + ' phút' : ph < 1440 ? Math.round(ph / 60) + ' giờ' : Math.round(ph / 1440) + ' ngày'; };
  const coQ = k => !!(DM && DM.quyen && DM.quyen[k]);
  let MO_LAN_DAU = true;
  const coThayNhieu = () => ['XEM', 'NC', 'NC_QC', 'NC_PB', 'KT_THUCHI', 'KT_KHO', 'KTT', 'TGD', 'CHI', 'LAP_LENH', 'BC'].some(coQ);   // quyền thấy phiếu của người khác
  const coLap = () => coQ('TAO') || coQ('MUA') || coQ('PB') || coQ('TT');
  const bpDau = () => coQ('TAO') ? 'van_hanh' : coQ('MUA') ? 'mua_hang' : coQ('PB') ? 'phong_ban' : 'truc_tiep';   // phiếu chi nhánh, phiếu mua tập trung (BMB 15/12), đề nghị trực tiếp (28/12)
  // Còn phiếu dở của chính mình mà đã hết quyền lập (chuyển chi nhánh / đổi việc, 19/12/2026) → vẫn có tab Phiếu của tôi để tự bổ sung
  const coCua = () => coLap() || coQ('RIENG');
  const toanChuoi = k => !!(DM && DM.quyen && DM.quyen[k] === 'TATCA');
  const tenCN = id => { if (id === 'VP') return 'Văn phòng'; const c = (C.chiNhanh() || []).find(x => x.id === id); return c ? c.ten : id; };
  const tenBuoc = c => (DM && DM.buoc && DM.buoc[c]) || c;
  /** Tên hiển thị trong app (vd Sếp Hoài, 31/12/2026): CHỈ để hiện trên màn hình. File xuất / phiếu chi / UNC do máy chủ dựng, luôn họ tên thật. */
  const tn = (ten, u) => window.tenHT ? window.tenHT(ten, u) : ten;
  const tnTim = ten => window.tenTim ? window.tenTim(ten) : ten;
  /* Phiếu đang chờ người khác: [đang chờ ai làm gì, tới bạn thì làm gì] */
  const CHO_AI = {
    KIEM_KHO: ['kế toán kho', 'kiểm phiếu nhập kho'], NC_VH: ['trưởng Vận hành', 'duyệt nhu cầu cả phiếu'], NC_QC: ['trưởng QC', 'duyệt nhu cầu cả phiếu'], NC_PB: ['trưởng bộ phận', 'duyệt nhu cầu cả phiếu'],
    NC_CAO: ['Tổng Giám đốc', 'duyệt nhu cầu cả phiếu'], KIEM: ['kế toán thu chi', 'kiểm chứng từ'], KTT: ['kế toán trưởng', 'duyệt'],
    TGD: ['Tổng Giám đốc', 'duyệt'], CHI: ['kế toán', 'lập lệnh, chi tiền']
  };
  const aiLam = c => CHO_AI[c] || [tenBuoc(c), ''];
  const sapToiNgay = p => !!(p.sapToi && p.sapToi.con === 1);
  /* Duyệt song song: kế toán kho và người duyệt nhu cầu làm cùng lúc */
  const aiDangCho = p => aiLam(p.buocHienTai)[0] + (p.ncMo ? ' và ' + aiLam(p.ncMo)[0] : '');
  const NGAN_NC = { NC_VH: 'Vận hành', NC_QC: 'QC', NC_PB: 'Trưởng bộ phận', NC_CAO: 'Tổng Giám đốc' };
  function songSong(p) {
    if (p.trangThai !== 'cho_duyet') return '';
    const lt = p.loTrinh || [], k = lt.indexOf('KIEM_KHO'), nc = lt[k + 1] || '';
    if (k < 0 || !NGAN_NC[nc]) return '';
    let kho, duyet;
    if (p.buoc === k && (p.ncMo || p.ncXong === nc)) { kho = false; duyet = p.ncXong === nc; }
    else if (p.buoc === k + 1) { kho = true; duyet = false; }
    else return '';
    const o = (xong, ten, chu) => `<span class="${xong ? 'xong' : ''}">${xong ? '✓' : '⏳'} ${ten}: <b>${xong ? chu : 'chờ'}</b></span>`;
    return `<div class="mtt-ss">${o(kho, 'Kế toán kho', 'đã kiểm')}${o(duyet, NGAN_NC[nc], 'đã duyệt')}</div>`;
  }
  const dongSapToi = p => sapToiNgay(p) ? `<div class="mtt-sap">⏳ Đang chờ <b>${esc(aiDangCho(p))}</b>, xong sẽ tới bạn ${esc(aiLam(p.sapToi.buoc)[1])}</div>` : '';
  /** Đã lập lệnh mà chưa xác nhận chi thì phiếu chưa đóng: nhắc ngay trên thẻ và trong phiếu (kế toán hỏi 28/12). */
  const nhacChi = (p, duocChi, cach) => p.lenhLuc && p.trangThai === 'cho_duyet' && p.buocHienTai === 'CHI'
    ? `<div class="mtt-nhac-chi">${duocChi ? '👉 ' + cach : '⏳ Phiếu chỉ đóng khi kế toán có quyền chi bấm <b>Xác nhận đã chi</b>.'}</div>` : '';
  function baoDangCho(d) {
    if (d.trangThai !== 'cho_duyet' || !d.buocHienTai || d.toiLam || d.loiBuoc === 'KHONG_TU_DUYET' || d.loiBuoc === 'DA_LAM_BUOC_KHAC') return '';
    const [ai, lam] = aiLam(d.buocHienTai), st = d.sapToi;
    return `<div class="mtt-sap to">⏳ <div>Đang chờ <b>${esc(ai)}</b> ${esc(lam)}${d.ncMo ? ` và <b>${esc(aiLam(d.ncMo)[0])}</b> ${esc(aiLam(d.ncMo)[1])} (làm cùng lúc)` : ''}.${st ? (st.con === 1 ? ' Xong sẽ tới bạn ' : ` Còn ${st.con} bước nữa mới tới bạn `) + '<b>' + esc(aiLam(st.buoc)[1]) + '</b>.' : ''}</div></div>`;
  }

  const duoiTien = p => p.truUng ? `<small class="mtt-duoi ${p.thucTra < 0 ? 'nop' : ''}">${p.thucTra < 0 ? 'thu lại ' + tien(-p.thucTra) : p.thucTra ? 'còn chi ' + tien(p.thucTra) : 'trừ đủ tạm ứng'}</small>` : '';
  const pillUng = p => p.loai === 'tam_ung' ? '<span class="mtt-pill" style="--mau:#B45309">💰 Tạm ứng</span>' + (p.ungCu ? ' <span class="mtt-pill" style="--mau:#64748B">📥 Trước app</span>' : '') : '';
  const TT_MAU = { nhap: ['#8C7BA6', 'Nháp', '📝'], cho_duyet: ['#2563EB', 'Đang duyệt', '⏳'], can_bo_sung: ['#E8892B', 'Cần bổ sung', '↩️'], da_dong: ['#15803D', 'Đã chi', '✅'], da_huy: ['#DC3B40', 'Đã huỷ', '⛔'] };
  const KIEM_MAU = { cho: ['Chờ kiểm', '#8C7BA6'], dat: ['Đạt', '#15803D'], tra_ve: ['Sai / thiếu', '#DC3B40'] };
  const HANH_DONG = { TAO: '🆕 Lập phiếu', GUI: '📤 Gửi duyệt', GUI_LAI: '🔁 Gửi lại', DUYET: '✅ Duyệt', KIEM_DAT: '☑️ Kiểm đạt', KIEM_SAI: '❌ Kiểm sai',
    KIEM_XONG: '🧾 Kiểm xong', TRA_VE: '↩️ Trả về', HUY: '⛔ Huỷ', CHI: '💸 Đã chi', THEM_FILE: '📎 Thêm file', AN_FILE: '🙈 Ẩn file',
    LAP_LENH: '🏦 Lập lệnh chuyển tiền', DOI_DOT: '📅 Đổi đợt chi', SUA_PN: '✏️ Sửa số phiếu nhập',
    TACH_TRANG: '✂️ Tách PDF thành trang', KEP_CT: '📎 Kẹp chứng từ', DOI_LUONG: '🔀 Đổi luồng', NCC_TK: '🏦 Tài khoản nhà cung cấp', DOI_CHIEU_TK: '🔎 Đã đối chiếu tài khoản', THU_UNG: '💰 Thu lại tạm ứng', NHAP_UNG: '📥 Kế toán nhập khoản ứng cũ' };
  const LOI = {
    FORBIDDEN: 'Bạn không có quyền làm việc này.', KHONG_TU_DUYET: 'Người lập phiếu không tự duyệt phiếu của mình.',
    DA_LAM_BUOC_KHAC: 'Bạn đã làm một bước khác của phiếu này — nhờ người khác làm bước này (tách nhiệm vụ).',
    BAD_STATE: 'Phiếu đã đổi trạng thái. Đã tải lại.', DA_DOI_BUOC: 'Phiếu vừa được người khác xử lý. Đã tải lại.',
    CAN_LY_DO: 'Nhập lý do.', CAN_DONG: 'Phiếu chưa có dòng chi phí nào.', CAN_TK_NHAN: 'Điền đủ tên, ngân hàng, số tài khoản nhận tiền.',
    CAN_CHUNG_TU: 'Chưa có ảnh / PDF chứng từ.', CAN_SO_PHIEU_NHAP: 'Dòng {dong} là hàng nhập kho: ghi số phiếu nhập MIS trước khi bấm Đạt.',
    CAN_FILE_PHIEU_NHAP: 'Dòng {dong}: đính file phiếu nhập kho (ảnh hoặc PDF từ MIS) trước khi bấm Đạt.',
    CAN_LY_DO_GAP: 'Phiếu chi gấp: ghi lý do gấp.',
    CAN_QUYEN_STK: 'File chuyển khoản có số tài khoản: cần quyền xem số tài khoản.', PHIEU_GAP: 'Phiếu chi gấp không xếp đợt.',
    DA_TRONG_DOT: 'Phiếu đã ở đợt chi tuần này.', CAN_NGAY_HET_HAN: 'Chọn ngày hết hạn (hoặc chọn Cố định).',
    NGAY_HET_HAN_KHONG_HOP_LE: 'Ngày hết hạn phải sau hôm nay và không quá {maxNgay} ngày.', QUYEN_KHONG_HOP_LE: 'Chọn quyền Thanh toán cần uỷ quyền.',
    KHONG_TU_CAP: 'Không tự cấp quyền cho chính mình.', ADMIN_QUAN: 'Quyền của người này do admin quản. Cần thay đổi thì nhờ admin.', KHONG_CO_TAI_KHOAN: 'Chọn người được cấp quyền.', KHONG_THAY_DOI: 'Chưa có thay đổi nào so với quyền hiện tại.', MOC_KHONG_HOP_LE: 'Mốc thời gian không hợp lệ (chỉ khôi phục được trong 90 ngày gần đây).', DOI_KHAC_XEM_TRUOC: 'Quyền vừa thay đổi so với bản xem trước. Bấm Xem trước lại.', QUA_NHIEU_THAY_DOI: 'Quá nhiều thay đổi một lần (tối đa 400).', DA_CO_QUYEN_NAY: 'Người này đã có các quyền đó (đến ngày bằng hoặc sau hơn).',
    LECH_CHUNG_TU: 'Dòng {dong}: số tiền lệch chứng từ từ {lamTron}đ trở lên.', BAD_TIEN: 'Dòng {dong}: số tiền không hợp lệ.',
    CAN_NOI_DUNG: 'Dòng {dong}: nhập nội dung.', CAN_NCC: 'Dòng {dong}: mua từ nhà cung cấp thì phải chọn nhà cung cấp.',
    NCC_KHONG_CO: 'Dòng {dong}: nhà cung cấp đã ngừng dùng.', QUA_NHIEU_DONG: 'Tối đa 60 dòng / phiếu.',
    BAD_FILE: 'Chỉ nhận ảnh (JPG, PNG, WEBP) hoặc PDF.', FILE_QUA_LON: 'File quá 5 MB.', QUA_NHIEU_FILE: 'Tối đa 40 file / phiếu.', QUA_NHIEU_TRANG: 'Tối đa 160 trang / phiếu.',
    CAN_LUONG: 'Dòng {dong}: chọn Dịch vụ hay Hàng nhập kho.', CT_DANG_DUNG: 'Kế toán kho đang dùng trang này làm phiếu nhập, không ẩn được.',
    TAI_LEN_LOI: 'Còn {con} file chưa tải lên được. Phiếu đã lưu nháp, kiểm tra mạng rồi bấm lại.',
    CAN_UNC: 'Nhập số UNC và ngày chi.', CAN_FILE_UNC: 'Đính kèm file UNC trước khi xác nhận chi.', SAI_LUONG: 'Dòng {dong} thuộc kế toán khác kiểm.',
    SAI_BUOC: 'Không đúng bước.', BAD_BRANCH: 'Chọn chi nhánh.', BAD_LOAI: 'Chọn loại phiếu.', CAN_TEN: 'Nhập tên.',
    TRUNG_NCC: 'Nhà cung cấp này đã có ({ma}).', TRUNG_MA_MIS: 'Mã MIS này đã gán cho nhà cung cấp {ma} ({ten}).', NOT_FOUND: 'Không tìm thấy.', CAN_PHIEU: 'Chọn ít nhất 1 phiếu.', KHONG_CO_DONG_KHO: 'Phiếu không có dòng hàng nhập kho.',
    FILE_MIS_SAI: 'Không đọc được file: cần file Excel xuất từ MIS có trang Nhà cung cấp / Mã phí / Bộ phận.', BAD_VALUE: 'Giá trị không hợp lệ.', BAD_KEY: 'Không có gì để lưu.', SERVER_ERROR: 'Máy chủ đang bận, thử lại sau.'
  };
  Object.assign(LOI, {
    DA_QUA_BUOC: 'Phiếu đã sang người sau nên không gỡ được nữa. Nhờ người đang giữ phiếu bấm Trả về, chọn đúng bước của bạn, rồi sửa.',
    PN_DA_DUNG: 'Phiếu nhập {soPhieu} đã kẹp ở {ma} dòng {dong}. Một phiếu chỉ kẹp được một lần.',
    PN_KHONG_DOC_DUOC: 'Không đọc được số phiếu. Xuất PDF thẳng từ MIS, không in ra scan lại.',
    DA_CO_PHIEU_MIS: 'Các dòng kho đều đã kẹp phiếu nhập từ MIS, không cần xuất Excel nữa.',
    PN_SAI_KHO: 'Sai mã kho: phiếu {soPhieu} là kho {kho} ({khoCn}), còn dòng này nhập về {dongCn}, {khoDung}. Không kẹp được. Chọn đúng phiếu, hoặc sửa mã kho bên MIS rồi xuất lại.',
    PN_MA_KHO_LA: 'Sai mã kho: phiếu {soPhieu} ghi kho {kho}, mã này chưa có trong app. Kiểm tra lại bên MIS, hoặc nhờ người giữ danh mục khai mã ở tab Danh mục.',
    PN_KHONG_CO_MA_KHO: 'Không đọc được mã kho trên phiếu {soPhieu} (mã dạng KHO-… hoặc CCDC-…). Kiểm tra bên MIS rồi xuất lại.',
    CAN_TK_NCC: 'Tài khoản của {ten}: nhập đủ ngân hàng, số tài khoản và tên chủ tài khoản.',
    TRUNG_SO_KHAC_CHU: '{ten} và {ten2} cùng số tài khoản (số cuối {cuoi}) nhưng khác tên chủ. Kiểm tra lại, sửa cho khớp rồi gửi.',
    CAN_DOI_CHIEU_TK: 'Tài khoản của {ten} chưa được đối chiếu. Mở phiếu, so với chứng từ rồi bấm “Đã đối chiếu”.',
    TK_DOI_SAU_GUI: 'Tài khoản của {ten} đã đổi ở Danh mục sau khi phiếu gửi. Trả phiếu về người lập để gửi lại, duyệt theo số mới.',
    NHAN_LECH_TIEN: 'Bảng người nhận không khớp số tiền các dòng. Trả phiếu về người lập để gửi lại.',
    CHUA_CO_PHONG: 'Tài khoản của bạn chưa được xếp vào phòng ban nào. Nhờ admin xếp phòng ở mục Nhân sự.',
    CHUA_CO_TRUONG_PB: 'Phòng {phong} chưa có trưởng bộ phận khác bạn để duyệt. Nhờ admin giao trưởng bộ phận ở mục Nhân sự.',
    CHUA_GIAO_HM: 'Bạn chưa được giao hạng mục nào để lập đề nghị trực tiếp. Nhờ admin giao hạng mục trong phần Phân quyền.',
    CAN_HANG_MUC: 'Dòng {dong}: chọn hạng mục được giao.',
    HM_KHONG_DUOC_GIAO: 'Dòng {dong}: hạng mục này không nằm trong phần bạn được giao.',
    UNG_KHONG_CON: 'Khoản tạm ứng {ung} không còn để trừ (đã dùng ở phiếu khác hoặc đã thu lại). Kiểm tra lại rồi lưu.',
    CAN_PHIEU_THU: 'Nhập số giao dịch ACB (hoặc số phiếu thu) và ngày nhận tiền.',
    QUA_SO_CON_LAI: 'Số thu lại lớn hơn số còn nợ của khoản tạm ứng này.',
    KHONG_TU_NHAP: 'Không tự ghi khoản ứng cho chính mình.', UNG_NGUOI_SAI: 'Chọn người ứng và đúng chi nhánh của người đó.',
    CAN_PHIEU_CHI: 'Nhập số phiếu chi (hoặc số UNC) và ngày đã đưa tiền.', NGAY_TUONG_LAI: 'Ngày đưa tiền không được sau hôm nay.',
    CAN_NOI_DUNG_UNG: 'Nhập ứng để làm gì.', UNG_TRUNG: 'Khoản này đã nhập ở {ma} (cùng người, cùng số phiếu chi, cùng số tiền).',
    UNG_DANG_DUNG: 'Khoản này đã được trừ hoặc thu lại nên không huỷ được.',
    TRUNG_HM: 'Đã có hạng mục “{ten}” ({ma}). Chọn trong danh sách, không thêm trùng.'
  });
  const loiTxt = e => { const j = e && e.j || {}; const t = LOI[e && e.message]; if (!t) return (e && e.message) || LOI.SERVER_ERROR; return t.replace(/\{(\w+)\}/g, (_, k) => j[k] != null ? (typeof j[k] === 'number' && k === 'lamTron' ? j[k].toLocaleString('vi-VN') : j[k]) : ''); };
  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  const baoLoi = e => C.toast(loiTxt(e), 'bad');
  const LOI_KHO = ['PN_SAI_KHO', 'PN_MA_KHO_LA', 'PN_KHONG_CO_MA_KHO'];
  /** Sai mã kho là lỗi chặn: hiện khung riêng cho đọc kỹ, không chỉ thông báo lướt qua. */
  const baoSaiKho = ds => moLop(`<div class="mtt-dau"><h4>⛔ Sai mã kho</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
    <div class="mtt-than" style="padding-bottom:16px">${[].concat(ds).map(t => `<div class="mtt-canh">${esc(t)}</div>`).join('')}<button type="button" class="btn btn-y" data-act="dong">Đã hiểu</button></div>`, 'saikho');

  /* ───────── CSS ───────── */
  const CSS = `
.mtt{animation:mttLen .35s both}
@keyframes mttLen{from{opacity:0;transform:translateY(8px)}}
.mtt-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#fff;background:linear-gradient(115deg,#4B1272 0%,#7B2CBF 45%,#C2410C 100%);box-shadow:var(--shadow)}
.mtt-hero::before{content:"";position:absolute;inset:-40%;background:conic-gradient(from 0deg,transparent,rgba(255,210,26,.35),transparent 30%);animation:mttXoay 9s linear infinite;pointer-events:none}
.mtt-hero::after{content:"💳";position:absolute;right:18px;top:8px;font-size:64px;opacity:.18;animation:mttNay 4s ease-in-out infinite}
@keyframes mttXoay{to{transform:rotate(360deg)}}
@keyframes mttNay{50%{transform:translateY(-6px) rotate(-6deg)}}
.mtt-hero h3{position:relative;margin:0;font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:22px}
.mtt-hero p{position:relative;margin:2px 0 12px;font-size:13px;opacity:.9}
.mtt-kpi{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}
.mtt-kpi button{all:unset;cursor:pointer;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);border-radius:14px;padding:9px 12px;transition:transform .15s,background .15s}
.mtt-kpi button:hover{transform:translateY(-2px);background:rgba(255,255,255,.22)}
.mtt-kpi b{display:block;font:800 26px/1.1 'Baloo 2','Be Vietnam Pro',sans-serif}
.mtt-kpi small{font-size:12px;opacity:.9}
.mtt-kpi .nong b{color:#FFD21A;animation:mttNhip 1.6s ease-in-out infinite}
@keyframes mttNhip{50%{transform:scale(1.08)}}
.mtt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mtt-tabs button{border:1.5px solid var(--line);background:var(--surface);color:var(--txt);border-radius:99px;padding:7px 14px;font:700 13px/1.3 inherit;cursor:pointer;transition:all .15s}
.mtt-tabs button.on{background:var(--pri);border-color:var(--pri);color:var(--on-pri);box-shadow:0 6px 14px -8px var(--pri)}
.mtt-tabs button i{font-style:normal;background:var(--acc);color:var(--on-acc);border-radius:99px;padding:0 7px;margin-left:5px;font-size:11.5px}
.mtt-cong{margin-left:auto}
.mtt-loc{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.mtt-loc input,.mtt-loc select{min-height:38px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);padding:6px 10px;font:inherit;font-size:13.5px}
.mtt-loc input{flex:1;min-width:160px}
.mtt-ds{display:grid;gap:10px}
.mtt-the{position:relative;display:flex;gap:12px;align-items:stretch;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px 12px 18px;box-shadow:var(--shadow-sm);cursor:pointer;transition:transform .15s,box-shadow .15s;animation:mttLen .3s both}
.mtt-the:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mtt-the::before{content:"";position:absolute;left:0;top:0;bottom:0;width:6px;border-radius:16px 0 0 16px;background:var(--mau)}
.mtt-the .gt{flex:1;min-width:0}
.mtt-the .h1{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;color:var(--txt-mute)}
.mtt-the .ma{font-weight:800;color:var(--txt);letter-spacing:.02em}
.mtt-the .nd{font-weight:700;margin:3px 0;overflow-wrap:anywhere}
.mtt-the .tien{font:800 20px/1.1 'Baloo 2','Be Vietnam Pro',sans-serif;color:var(--pri);white-space:nowrap;align-self:center}
.mtt-pill{display:inline-flex;align-items:center;gap:4px;border-radius:99px;padding:2px 9px;font-size:11.5px;font-weight:800;color:#fff;background:var(--mau)}
.mtt-toi{background:#FFD21A;color:#2A1700;animation:mttNhip 1.6s ease-in-out infinite}
.mtt-qh{background:#DC3B40}
.mtt-dot{background:linear-gradient(135deg,#0EA5A4,#2563EB);background-size:200% 200%;animation:mttDotChay 5s ease infinite}
@keyframes mttDotChay{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
.mtt-dot-goi{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:-4px 0 12px;padding:9px 12px;border-radius:12px;border:1.5px dashed #0EA5A4;background:color-mix(in srgb,#0EA5A4 9%,transparent);font-size:13px}
.mtt-gap{background:linear-gradient(135deg,#F97316,#DC2626);color:#fff;animation:mttGap 1.6s ease-in-out infinite}
@keyframes mttGap{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.45)}50%{box-shadow:0 0 0 5px rgba(220,38,38,0)}}
.mtt-gap-bao{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;margin-bottom:12px;border-radius:12px;border:1.5px solid #DC2626;background:linear-gradient(135deg,color-mix(in srgb,#F97316 14%,transparent),color-mix(in srgb,#DC2626 10%,transparent));font-size:13.5px;overflow-wrap:anywhere}
.mtt-gap-o{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;border:1.5px dashed #DC2626;cursor:pointer;font-weight:700;color:#DC2626;grid-column:1/-1}
.mtt-gap-o input{width:20px;height:20px;accent-color:#DC2626}
@media (prefers-reduced-motion: reduce){.mtt-dot,.mtt-gap{animation:none}}
.mtt-qr-nop img{width:300px!important;padding:4px!important}.mtt-qr-nut{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.mtt-qr{text-align:center}.mtt-qr img{width:240px;max-width:100%;height:auto;background:#fff;padding:10px;border-radius:14px;border:1px solid var(--line)}
.mtt-kb{display:flex;gap:12px;align-items:flex-start;overflow-x:auto;padding:2px 2px 14px;scroll-snap-type:x proximity}
.mtt-kbc{flex:0 0 272px;scroll-snap-align:start;background:color-mix(in srgb,var(--mau) 7%,var(--surface));border:1.5px solid color-mix(in srgb,var(--mau) 30%,var(--line));border-top:5px solid var(--mau);border-radius:16px;padding:0 10px 10px;animation:mttLen .3s both}
.mtt-kbc>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:10px 2px 8px;font-weight:800;font-size:13.5px}
.mtt-kbc>summary::-webkit-details-marker{display:none}
.mtt-kbc>summary .sl{margin-left:auto;background:var(--mau);color:#fff;border-radius:99px;padding:1px 9px;font-size:12px}
.mtt-kbc>summary .tg{flex-basis:100%;font-size:12px;font-weight:700;color:var(--mau)}
.mtt-kbt{position:relative;background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--mau);border-radius:12px;padding:9px 10px;margin-bottom:8px;cursor:pointer;box-shadow:var(--shadow-sm);transition:transform .15s,box-shadow .15s}
.mtt-kbt:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mtt-kbt .ma{font-weight:800;font-size:12.5px}
.mtt-kbt .nd{font-size:13px;margin:3px 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.mtt-kbt .h1{font-size:11.5px;color:var(--muted)}
.mtt-kbt .tien{font-weight:800;font-size:14px;margin-top:4px}
.mtt-kbt .mtt-chon{position:absolute;right:8px;top:8px}
.mtt-kbn{font-size:12px;color:var(--muted);text-align:center;padding:6px}
.mtt-view{display:inline-flex;border:1.5px solid var(--line);border-radius:10px;overflow:hidden}
.mtt-view button{border:0;background:var(--surface);padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer;color:var(--muted)}
.mtt-view button.on{background:var(--pri);color:#fff}
body.tt-kb .mtt-kbc{flex:1 0 272px;max-width:520px}
@media(max-width:700px){.mtt-kb{flex-direction:column;overflow:visible}.mtt-kbc,body.tt-kb .mtt-kbc{flex:none;width:100%;max-width:none}}
.mtt-chon{width:22px;height:22px;accent-color:var(--pri);align-self:center;flex:none}
.mtt-ax input{width:128px;min-height:34px;border-radius:8px;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);padding:4px 8px;font:inherit}
.mtt-ax td:first-child,.mtt-ax th:first-child{position:sticky;left:0;background:var(--surface);min-width:110px}
.mtt-ax th:first-child{z-index:3;background:var(--surface2)}
.mtt-ax tr.mtt-sang td{background:#FFD84D!important;color:#2B0A45;font-weight:800;animation:mttSang .9s ease-in-out 2}
.mtt-ax tr.mtt-sang input{border-color:#7C3AED;border-width:2px;font-weight:700}
@keyframes mttSang{50%{background:#FF9F43}}
.mtt-cham{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap}
.mtt-cham span{height:6px;width:26px;border-radius:9px;background:var(--line)}
.mtt-cham span.xong{background:#15803D}.mtt-cham span.nay{background:#FFC928;animation:mttNhip 1.4s infinite}
.mtt-trong{text-align:center;padding:40px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mtt-trong .big{font-size:44px;animation:mttNay 3s ease-in-out infinite}
.mtt-xuat{position:sticky;bottom:78px;z-index:5;display:flex;gap:8px;align-items:center;justify-content:space-between;background:var(--pri);color:var(--on-pri);border-radius:14px;padding:8px 12px;margin-top:10px;box-shadow:var(--shadow)}
.mtt-lop{position:fixed;inset:0;z-index:180;background:var(--overlay);display:flex;align-items:flex-end;justify-content:center;animation:mttMo .18s both}
@keyframes mttMo{from{opacity:0}}
.mtt-tam.mtt-lac{animation:mttLac .32s ease}
@keyframes mttLac{25%{transform:translateX(-7px)}60%{transform:translateX(6px)}85%{transform:translateX(-3px)}}
.mtt-tam{width:min(860px,100%);max-height:94vh;overflow:auto;background:var(--bg);border-radius:22px 22px 0 0;box-shadow:0 -20px 60px -20px rgba(0,0,0,.5);animation:mttKeo .25s both;-webkit-overflow-scrolling:touch}
@media(min-width:900px){.mtt-lop{align-items:center}.mtt-tam{width:min(1100px,94vw);border-radius:22px;max-height:94vh}}
@media(min-width:900px){.mtt-lop[data-ten="qr"] .mtt-tam{width:860px;max-width:94vw}}
/* máy tính: mỗi dòng chi phí chia 6 cột, ô Nhà cung cấp và Hạng mục rộng gấp rưỡi vì tên dài */
@media(min-width:900px){.mtt-sd .mtt-hai{grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-flow:row dense}.mtt-sd .mtt-hai>*{grid-column:span 2}.mtt-sd .mtt-hai>.mtt-c3{grid-column:span 3}}
@keyframes mttKeo{from{transform:translateY(50px);opacity:0}}
.mtt-dau{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--hdr);color:var(--hdr-txt)}
.mtt-dau h4{margin:0;flex:1;font:800 17px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif;min-width:0;overflow-wrap:anywhere}
.mtt-dau button{all:unset;cursor:pointer;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.18);font-size:18px}
.mtt-than{padding:14px 16px 90px}
.mtt-box{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:12px;min-width:0}
.mtt-box h5{margin:0 0 8px;font:800 14.5px/1.3 'Baloo 2','Be Vietnam Pro',sans-serif;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mtt-luoi{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px 14px;font-size:13.5px}
.mtt-luoi small{display:block;color:var(--txt-mute);font-size:11.5px;font-weight:700}
.mtt-luoi div{min-width:0;overflow-wrap:anywhere}
.mtt-buoc{display:flex;gap:0;overflow-x:auto;padding:4px 2px 8px}
.mtt-buoc>div{flex:1 0 82px;position:relative;text-align:center;font-size:11.5px;color:var(--txt-mute);padding:0 4px}
.mtt-buoc>div::before{content:"";position:absolute;top:13px;left:-50%;width:100%;height:4px;background:var(--line);z-index:0}
.mtt-buoc>div:first-child::before{display:none}
.mtt-buoc>div.xong::before,.mtt-buoc>div.nay::before{background:#15803D}
.mtt-buoc i{position:relative;z-index:1;display:grid;place-items:center;margin:0 auto 4px;width:30px;height:30px;border-radius:50%;background:var(--line);color:var(--txt);font-style:normal;font-weight:800}
.mtt-buoc .xong i{background:#15803D;color:#fff}
.mtt-buoc .nay i{background:#FFC928;color:#2A1700;box-shadow:0 0 0 0 rgba(255,201,40,.7);animation:mttVong 1.6s infinite}
.mtt-buoc .nay{color:var(--txt);font-weight:800}
@keyframes mttVong{70%{box-shadow:0 0 0 12px rgba(255,201,40,0)}}
.mtt-dong{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px;background:var(--surface2);min-width:0}
.mtt-dong .r1{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mtt-dong .r1 b{flex:1;min-width:140px;overflow-wrap:anywhere}
.mtt-dong .r2{font-size:12.5px;color:var(--txt-mute);margin-top:4px;overflow-wrap:anywhere}
.mtt-dong .kiem{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center}
.mtt-luong{font-size:11px;font-weight:800;border-radius:8px;padding:2px 7px;background:#E8F0FE;color:#1D4ED8}
.mtt-luong.kho{background:#FFF1D6;color:#9A5B00}
.mtt-file{display:flex;gap:8px;flex-wrap:wrap}
.mtt-file button.f{display:flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface2);color:var(--txt);border-radius:12px;padding:7px 10px;font:600 12.5px/1.3 inherit;cursor:pointer;max-width:100%}
.mtt-file button.f span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}
.mtt-file>span{max-width:100%;min-width:0}.mtt-file button.f{min-width:0}.mtt-file button.f b{white-space:nowrap}
.mtt-file .an{opacity:.45;text-decoration:line-through}
.mtt-ls{border-left:3px solid var(--line);margin-left:6px;padding-left:12px}
.mtt-ls div{position:relative;margin-bottom:9px;font-size:13px}
.mtt-ls div::before{content:"";position:absolute;left:-18px;top:4px;width:9px;height:9px;border-radius:50%;background:var(--pri)}
.mtt-ls small{color:var(--txt-mute)}
.mtt-lenh{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:1.5px dashed #0EA5A4;background:linear-gradient(100deg,rgba(14,165,164,.10),rgba(37,99,235,.08));border-radius:14px;padding:10px 12px;margin-bottom:12px;font-size:13px}
.mtt-lenh b{color:#0E7C7B}
.mtt-ck-tom{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:12px}
.mtt-ck-tom div{border-radius:14px;padding:10px 12px;color:#fff;animation:mttLen .4s both}
.mtt-ck-tom b{display:block;font-size:20px}
.mtt-uq-the{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-left:5px solid #7C3AED;border-radius:12px;padding:8px 10px;margin-bottom:8px;background:var(--surface);animation:mttLen .3s both}
.mtt-uq-the .gt{flex:1;min-width:0}
.mtt-uq-pick{display:flex;flex-direction:column;gap:4px;min-width:0}
.mtt-uq-tim{min-height:38px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);padding:6px 10px;font:inherit;font-size:13.5px;width:100%;box-sizing:border-box}
.mtt-uq-ds{max-height:190px;overflow:auto;border:1.5px solid var(--line);border-radius:10px;padding:4px;background:var(--surface)}
.mtt-uq-ds label{display:flex;gap:8px;align-items:center;padding:5px 6px;border-radius:8px;font-size:13px;font-weight:500;cursor:pointer;color:var(--txt)}
.mtt-uq-ds label:hover{background:rgba(124,58,237,.08)}
.mtt-uq-ds label.is-khoa{cursor:not-allowed;opacity:.62}.mtt-uq-ds label.is-khoa:hover{background:none}
.mtt-uq-ds label .mtt-uq-khoa{flex:none}.mtt-uq-khoa{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11.5px;font-weight:700;color:#92400E;background:#FEF3C7;border:1px solid #FCD34D;white-space:nowrap}
.mtt-truong .mtt-uq-ds input{width:18px;min-height:18px;height:18px;flex:none;padding:0;margin:0;border-radius:4px}
.mtt-uq-ds label span{flex:1;min-width:0;text-align:left}
.mtt-uq-b{border:1.5px solid var(--line);border-left:5px solid var(--mau,#7C3AED);border-radius:12px;padding:10px 12px;margin:10px 0;background:var(--surface)}
.mtt-uq-bt{font-weight:800;font-size:14px;color:var(--mau,#7C3AED);margin-bottom:8px}
.mtt-uq-nhom{margin:8px 0}.mtt-uq-nt{font-weight:800;font-size:12.5px;color:var(--mau);border-bottom:2px solid var(--mau);padding-bottom:2px;margin-bottom:4px}
.mtt-uq-dem{font-style:normal;font-weight:700;font-size:11.5px;opacity:.85}
.mtt-uq-q label.is-all{border-color:#15803D;background:rgba(21,128,61,.07)}.mtt-uq-q label.is-some{border-color:#D97706;background:rgba(217,119,6,.08)}
.mtt-uq-q label.is-them{border-color:#15803D;background:rgba(21,128,61,.18);box-shadow:0 0 0 2px rgba(21,128,61,.25)}.mtt-uq-q label.is-bo{border-color:#DC2626;background:rgba(220,38,38,.10);box-shadow:0 0 0 2px rgba(220,38,38,.22)}
.mtt-uq-lenh{display:flex;gap:6px;flex-wrap:wrap}.mtt-uq-chips{display:flex;gap:6px;flex-wrap:wrap}
.mtt-uq-chip{border:1.5px solid #7C3AED;background:rgba(124,58,237,.08);color:#5B21B6;border-radius:999px;padding:3px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
.mtt-uq-loc{margin-bottom:8px}.mtt-uq-gd{margin-top:6px}.mtt-uq-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}
.mtt-uq-the{flex-direction:column;align-items:stretch;gap:6px}.mtt-uq-the .gt{width:100%}
.mtt-uq-hd{display:flex;gap:6px;flex-wrap:wrap}.mtt-uq-the .mtt-pill.hit{box-shadow:0 0 0 2px #FDE047}
.mtt-uq-x{border:0;background:rgba(255,255,255,.28);color:inherit;border-radius:50%;width:18px;min-width:18px;flex:none;height:18px;margin-left:6px;cursor:pointer;font-size:11px;line-height:18px;padding:0}
.mtt-uq-kh{display:inline-block;margin-right:10px;font-weight:700}
.mtt-uq-q{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px;margin:6px 0 10px}
.mtt-uq-q label{display:flex;gap:8px;align-items:flex-start;border:1.5px solid var(--line);border-radius:10px;padding:7px 9px;font-size:13px;cursor:pointer}
.mtt-uq-q input{width:18px;min-height:18px;margin-top:1px}
.mtt-ss{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.mtt-ss span{padding:3px 9px;border-radius:99px;font-size:12px;background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn)}
.mtt-ss span.xong{background:transparent;color:#15803D;border-color:#15803D}
.mtt-box>.mtt-ss{margin:0 0 8px}
.mtt-buoc em{display:block;font-style:normal;font-size:10.5px;color:var(--info);font-weight:700}
.mtt-sap{margin-top:6px;padding:5px 9px;border-radius:10px;background:var(--info-bg);color:var(--info);font-size:12.5px;line-height:1.4}
.mtt-sapds{display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:16px}
.mtt-sapds .mtt-sap{border:1px solid var(--info);cursor:pointer;font:inherit;font-size:13.5px;margin:0;min-height:40px;max-width:100%}
.mtt-sap.to{display:flex;gap:8px;margin:0 0 12px;padding:10px 12px;border:1px solid var(--info);border-radius:14px;font-size:13.5px}
.mtt-canh{background:var(--warn-bg);color:var(--warn);border:1px solid var(--warn);border-radius:14px;padding:10px 12px;margin-bottom:12px;font-size:13px}
.mtt-hanh{position:sticky;bottom:0;z-index:3;display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));background:var(--surface);border-top:1px solid var(--line);margin:0 -16px -90px}
.mtt-hanh .btn{flex:1 1 auto}
.mtt-truong{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:700;color:var(--txt-dim);min-width:0}
.mtt-truong input,.mtt-truong select,.mtt-truong textarea{min-height:40px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);padding:7px 10px;font:inherit;font-size:14px;font-weight:500;width:100%;box-sizing:border-box}
.mtt-truong input:focus,.mtt-truong select:focus,.mtt-truong textarea:focus{outline:none;border-color:var(--pri);box-shadow:0 0 0 3px var(--sel)}
.mtt-hai{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:10px}
.mtt-loai{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:12px}
.mtt-ai-lap{margin:-4px 0 12px;padding:9px 12px;border-radius:12px;background:#0EA5A41f;border-left:4px solid #0EA5A4}
.mtt-loai button{all:unset;cursor:pointer;border:2px solid var(--line);border-radius:16px;padding:12px;background:var(--surface);transition:all .15s}
.mtt-loai button b{display:block;font-size:14.5px}.mtt-loai button small{color:var(--txt-mute);font-size:12px}
.mtt-loai button.on{border-color:var(--pri);background:var(--sel);box-shadow:0 8px 20px -14px var(--pri)}
.mtt-sd{border:1.5px dashed var(--line);border-radius:16px;padding:12px;margin-bottom:10px;background:var(--surface);animation:mttLen .25s both}
.mtt-sd .so{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.mtt-sd .so b{background:var(--pri);color:var(--on-pri);border-radius:99px;padding:1px 10px;font-size:12px}
.mtt-sd .so button{margin-left:auto}
.mtt-seg{display:flex;border:1.5px solid var(--line);border-radius:10px;overflow:hidden}
.mtt-seg button{all:unset;cursor:pointer;flex:1;text-align:center;padding:8px 6px;font-size:13px;font-weight:700;background:var(--surface)}
.mtt-seg button.on{background:var(--pri);color:var(--on-pri)}
.mtt-tong{display:flex;justify-content:space-between;align-items:center;gap:10px;font:800 18px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;padding:10px 14px;border-radius:14px;background:linear-gradient(90deg,var(--sel),transparent);margin-bottom:10px}
.mtt-tong b{color:var(--pri);font-size:24px}
.mtt-ung{border-color:#D97706;background:linear-gradient(135deg,color-mix(in srgb,#F59E0B 10%,var(--surface)),var(--surface));animation:mttLen .35s both}
.mtt-ung-o{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px dashed var(--line);cursor:pointer}
.mtt-ung-o input{width:20px;height:20px;flex:none;accent-color:#D97706}.mtt-ung-o span{flex:1;min-width:0;overflow-wrap:anywhere}.mtt-ung-o small{display:block;color:var(--txt-mute)}.mtt-ung-o .st{flex:none;white-space:nowrap}
.mtt-ung-d{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px dashed var(--line)}.mtt-ung-d b{white-space:nowrap}
.mtt-nop{margin-top:10px;padding:10px 12px;border-radius:12px;border:2px dashed #D97706;line-height:1.7;overflow-wrap:anywhere}.mtt-nop-so{font-size:18px;user-select:all}
.mtt-kq{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;padding:10px 12px;border-radius:12px;font-weight:800;color:#fff;animation:mttLen .35s both}
.mtt-kq b{font-size:20px;white-space:nowrap}.mtt-kq.nhan{background:linear-gradient(90deg,#15803D,#0EA5A4)}.mtt-kq.nop{background:linear-gradient(90deg,#C2410C,#DC3B40)}.mtt-kq.du{background:linear-gradient(90deg,#475569,#2563EB)}
.mtt-duoi{display:block;text-align:right;font-size:11.5px;font-weight:700;color:#15803D;white-space:nowrap}.mtt-duoi.nop{color:#C2410C}
.mtt-cho-anh{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.mtt-cho-anh .th{position:relative;width:64px;height:64px;border-radius:10px;overflow:hidden;border:1px solid var(--line);display:grid;place-items:center;background:var(--surface2);font-size:24px}
.mtt-cho-anh .th img{width:100%;height:100%;object-fit:cover}
.mtt-cho-anh .th.mtt-tr{width:84px;height:112px;padding:0;cursor:pointer;color:var(--txt);transition:transform .15s,box-shadow .15s}
.mtt-cho-anh .th.mtt-tr:hover{transform:translateY(-3px);box-shadow:var(--shadow)}
.mtt-tr img{object-position:top}
.mtt-tr-n{position:absolute;left:0;right:0;bottom:0;padding:10px 4px 3px;font-size:11.5px;font-weight:700;line-height:1.3;color:#fff;background:linear-gradient(transparent,rgba(20,6,40,.85) 40%);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mtt-tr-d{position:absolute;top:4px;left:4px;border-radius:99px;padding:1px 7px;font-size:11px;font-weight:800;line-height:1.5;max-width:calc(100% - 8px);box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#15803D;color:#fff}
.mtt-tr-d.pn{background:#C2410C}
.mtt-tr-x{position:absolute;top:3px;right:3px;border:0;border-radius:50%;width:24px;height:24px;background:rgba(0,0,0,.65);color:#fff;cursor:pointer;font-size:12px;line-height:24px;padding:0;z-index:1}
.mtt-kep{margin-top:10px;padding:10px 12px;border-radius:12px;border:1.5px dashed #0EA5A4;background:linear-gradient(100deg,rgba(14,165,164,.09),rgba(124,58,237,.06))}
.mtt-kep.thieu{border-color:#D97706;background:rgba(217,119,6,.08)}
.mtt-kep-t{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-weight:800;font-size:13px}
.mtt-kep-nut{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.mtt-ve{display:grid;gap:8px;margin-bottom:12px}.mtt-ve label{display:flex;gap:10px;align-items:center;border:1.5px solid var(--line);border-radius:14px;padding:10px 12px;cursor:pointer;background:var(--surface);transition:transform .15s,border-color .15s}
.mtt-ve label:hover{transform:translateY(-1px)}.mtt-ve label:has(input:checked){border-color:var(--pri);box-shadow:0 0 0 3px color-mix(in srgb,var(--pri) 18%,transparent)}.mtt-ve small{display:block;color:var(--txt-mute);font-size:12px}.mtt-ve input{width:20px;height:20px;flex:none}
.mtt-kep-o{position:relative;display:inline-block;animation:mttLen .25s both}
.mtt-kep-o .mtt-tr-d{top:31px}
.mtt-pn.sai{opacity:.75;border-style:dashed}
.mtt-nhac-chi{flex-basis:100%;margin-top:7px;padding:7px 10px;border-radius:10px;border-left:4px solid #F59E0B;background:color-mix(in srgb,#F59E0B 18%,transparent);font-size:13px;line-height:1.45;animation:mttLen .35s both}
.mtt-nhan{border-left:4px solid var(--nm,#0EA5A4);background:var(--surface2,var(--surface));border-radius:12px;padding:10px 12px;margin-top:10px;animation:mttNhanVao .35s both}
.mtt-nhan .d1{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.mtt-nhan .d1 b:last-child{white-space:nowrap;font-size:16px;color:var(--nm,#0EA5A4)}
.mtt-nhan .tk{font-size:13.5px;overflow-wrap:anywhere;margin-top:2px}.mtt-nhan ul{margin:6px 0 0;padding-left:18px;font-size:13px}
.mtt-nhan .cho{color:var(--warn);font-weight:700;font-size:13px;margin-top:8px}.mtt-nhan .roi{color:var(--ok);font-size:13px;margin-top:8px}
@keyframes mttNhanVao{from{opacity:0;transform:translateY(6px)}}@media (prefers-reduced-motion:reduce){.mtt-nhan{animation:none}}
.mtt-ntk{border-top:1px dashed var(--line);padding-top:10px;margin-top:10px}.mtt-ntk:first-child{border:0;margin:0;padding:0}
.mtt-seg.can{border-color:#D97706;animation:mttCan 1.5s ease-in-out infinite}
@keyframes mttCan{50%{box-shadow:0 0 0 5px rgba(217,119,6,.22)}}
.mtt-goi-ncc{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-weight:600;font-size:12px}
.mtt-luoi-tr{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(150px,44%),1fr));gap:12px;margin:8px 0 14px}
.mtt-o{position:relative;min-width:0}
.mtt-o>button.chon{all:unset;box-sizing:border-box;cursor:pointer;display:block;width:100%;border:3px solid var(--line);border-radius:14px;overflow:hidden;background:var(--surface);transition:transform .15s,border-color .15s,box-shadow .15s}
.mtt-o>button.chon:hover{transform:translateY(-3px);box-shadow:var(--shadow)}
.mtt-o>button.chon:focus-visible{box-shadow:0 0 0 4px var(--sel)}
.mtt-o>button.chon.on{border-color:#15803D;box-shadow:0 0 0 4px rgba(21,128,61,.2)}
.mtt-o .khung{display:grid;place-items:center;aspect-ratio:3/4;font-size:40px;background:var(--surface2);overflow:hidden}
.mtt-o .khung img{width:100%;height:100%;object-fit:cover;object-position:top}
.mtt-o .ten{display:block;padding:6px 8px;font-size:12.5px;font-weight:700;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mtt-o .o-dau{position:absolute;top:8px;left:8px;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:#15803D;animation:mttVao .25s both;pointer-events:none}
@keyframes mttVao{from{transform:scale(0)}70%{transform:scale(1.2)}}
.mtt-o .o-xem{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(20,6,40,.7);color:#fff;font-size:16px;cursor:pointer}
.mtt-tien{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:210;width:min(340px,88vw);padding:12px 16px;border-radius:16px;color:#fff;font-weight:700;font-size:13.5px;background:linear-gradient(115deg,#4B1272,#0E7C7B);box-shadow:var(--shadow)}
.mtt-tien i{display:block;height:6px;margin-top:8px;border-radius:9px;background:rgba(255,255,255,.25);overflow:hidden}
.mtt-tien i::before{content:"";display:block;height:100%;width:var(--pt,8%);border-radius:9px;background:#FFD21A;transition:width .25s}
@media (prefers-reduced-motion: reduce){.mtt-seg.can,.mtt-kep-o,.mtt-o .o-dau{animation:none}}
.mtt-pn-dau{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:12px;padding:14px;border-radius:16px;border:2px dashed #C2410C;background:linear-gradient(100deg,rgba(194,65,12,.1),rgba(124,58,237,.08))}
.mtt-pn-dau .mtt-nho{flex:1;min-width:220px}
.mtt-pn-muc{font-weight:800;font-size:13.5px;margin:14px 0 8px}
.mtt-kv{margin-bottom:8px}
.mtt-kv-dau{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;width:100%;min-height:46px;padding:8px 12px;border:1.5px solid rgba(14,116,144,.45);border-left:6px solid #0E7490;border-radius:12px;background:linear-gradient(90deg,rgba(14,116,144,.14),var(--surface));color:var(--txt);font:inherit;font-size:14px;text-align:left;cursor:pointer;transition:transform .15s,box-shadow .15s}
.mtt-kv-dau:hover{transform:translateX(3px);box-shadow:var(--shadow-sm)}
.mtt-kv-dau .so{font-size:12.5px;font-weight:700;color:var(--pri);white-space:nowrap}
.mtt-kv-dau .so i{font-style:normal;display:inline-block;min-width:22px;text-align:center;border-radius:99px;background:#0E7490;color:#fff;padding:0 6px}
.mtt-kv.chua .mtt-kv-dau{border-color:rgba(180,83,9,.5);border-left-color:#B45309;background:linear-gradient(90deg,rgba(180,83,9,.16),var(--surface))}
.mtt-kv.chua .so i{background:#B45309}
.mtt-kv-ds{margin:8px 0 0 10px;animation:mttLen .25s both}
.mtt-pn-tai{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
.mtt-pn{display:flex;gap:12px;align-items:stretch;margin-bottom:10px;padding:10px 12px;background:var(--surface);border:1px solid var(--line);border-left:6px solid #C2410C;border-radius:14px;box-shadow:var(--shadow-sm);animation:mttLen .3s both}
.mtt-pn.xong{border-left-color:#15803D}
.mtt-pn .th{flex:0 0 62px;height:84px;padding:0;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--surface2);cursor:pointer;position:relative;font-size:28px}
.mtt-pn .th img{width:100%;height:100%;object-fit:cover;object-position:top}
.mtt-pn .th i{position:absolute;right:2px;bottom:2px;font-style:normal;font-size:12px;background:rgba(20,6,40,.7);border-radius:6px;padding:1px 3px}
.mtt-pn .gt{flex:1;min-width:0;font-size:13px;overflow-wrap:anywhere}
.mtt-pn .h1{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mtt-pn .ma{font-weight:800}
.mtt-pn .nd{display:block;font-weight:600;margin:3px 0}
.mtt-pn .ph{display:flex;flex-direction:column;justify-content:center;align-items:flex-end;gap:8px}
.mtt-pn .ph b{font:800 18px/1.1 'Baloo 2','Be Vietnam Pro',sans-serif;color:var(--pri);white-space:nowrap}
.mtt-pn-canh{color:var(--bad);font-weight:700;font-size:12.5px}
.mtt-pn-ds{margin-top:8px}
.mtt-pn.sm{border-left-color:var(--line);border-width:2px}
.mtt-pn.sm.on{border-color:#15803D;box-shadow:0 0 0 4px rgba(21,128,61,.2)}
.mtt-pn.sm button.gt{all:unset;box-sizing:border-box;flex:1;min-width:0;cursor:pointer;font-size:13px;overflow-wrap:anywhere}
.mtt-pn.sm button.gt:focus-visible{outline:3px solid var(--sel)}
.mtt-pn.sm .h1 b{margin-left:auto;color:var(--pri);font-size:15px}
.mtt-pn.sm span.h1{display:flex}
@media(max-width:600px){.mtt-pn:not(.sm){flex-wrap:wrap}.mtt-pn:not(.sm) .gt{flex:1 1 60%}.mtt-pn:not(.sm) .ph{flex:1 0 100%;flex-direction:row;justify-content:space-between}}
.mtt-pdf{position:fixed;inset:0;z-index:190;background:rgba(10,4,20,.94);display:flex;flex-direction:column}
.mtt-pdf iframe{flex:1;border:0;background:#fff}
.mtt-pdf div{display:flex;gap:8px;justify-content:flex-end;padding:8px}
.mtt-bang{width:100%;border-collapse:collapse;font-size:13px}
.mtt-bang th,.mtt-bang td{border-bottom:1px solid var(--line);padding:7px 6px;text-align:left;vertical-align:top}
.mtt-bang th{font-size:11.5px;color:var(--txt-mute);text-transform:uppercase}
.mtt-cuon{overflow-x:auto}
.mtt-tim{width:100%;min-height:40px;border-radius:10px;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);padding:6px 10px;font:inherit;margin-bottom:8px}
.mtt-tim:focus{border-color:var(--pri);outline:0}
.mtt-khung{max-height:min(440px,55vh);overflow:auto;border:1px solid var(--line);border-radius:12px;position:relative;-webkit-overflow-scrolling:touch}
.mtt-khung thead th{position:sticky;top:0;z-index:2;background:var(--surface2)}
.mtt-khongkhop{padding:14px;text-align:center}
.mtt-nho{font-size:12px;color:var(--txt-mute)}
@media(max-width:600px){.mtt-the{flex-wrap:wrap}.mtt-the .tien{align-self:flex-start}.mtt-loai{grid-template-columns:1fr}}
`;

  function dung() {
    if (!$('mttCss')) { const st = document.createElement('style'); st.id = 'mttCss'; st.textContent = CSS; document.head.appendChild(st); }
    K.innerHTML = `<div class="mtt">
      <div class="mtt-hero"><h3>Thanh toán nội bộ</h3><p>Đề nghị thanh toán · duyệt · chi tiền — thay giấy và ảnh Zalo</p><div class="mtt-kpi" id="mttKpi"></div></div>
      <div class="mtt-tabs" id="mttTabs"></div>
      <div id="mttNoi"></div>
    </div>`;
    K.addEventListener('click', bamChung);
    K.addEventListener('change', doiChung);
    K.addEventListener('input', goChung);
  }

  /* ───────── danh sách ───────── */
  const laCua = p => p.nguoiTao === DM.toi;
  const loc = {
    cho: p => p.toiLam,
    cua: p => laCua(p),
    bosung: p => laCua(p) && p.trangThai === 'can_bo_sung',
    tat: () => true
  };
  function veTabs() {
    const n = k => DS.filter(loc[k]).length;
    const tabs = [['cho', '📥 Chờ tôi xử lý', n('cho')]];
    if (coCua()) tabs.push(['cua', '🧾 Phiếu của tôi', n('bosung') ? n('bosung') : 0]);
    tabs.push(['tat', '🗂 Tất cả', 0]);
    if (coLap() || coThayNhieu()) tabs.push(['ung', '💰 Tạm ứng', 0]);
    if (coQ('KT_KHO')) tabs.push(['pn', '📦 Phiếu nhập chờ', PN.filter(x => !x.dung).length]);
    if (coQ('DM') || coQ('CHI')) tabs.push(['dm', '📚 Danh mục', 0]);
    if (coQ('PQ')) tabs.push(['uq', '🔑 Phân quyền', 0]);
    if (toanChuoi('KTT') || toanChuoi('DM')) tabs.push(['cd', '⚙️ Cài đặt', 0]);
    $('mttTabs').innerHTML = tabs.map(t => `<button type="button" data-tab="${t[0]}" class="${TAB === t[0] ? 'on' : ''}">${t[1]}${t[2] ? '<i>' + t[2] + '</i>' : ''}</button>`).join('') +
      (coLap() ? '<button type="button" class="mtt-cong" data-act="lap" data-hd="tt-lap" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Lập đề nghị</button>' : '');
    const qh = DS.filter(p => p.quaHan && p.toiLam).length;
    $('mttKpi').innerHTML = [
      ['cho', n('cho'), 'Chờ tôi xử lý', n('cho') > 0],
      ['bosung', n('bosung'), 'Phiếu cần bổ sung', n('bosung') > 0],
      ['tat', DS.filter(p => p.trangThai === 'cho_duyet').length, 'Đang duyệt', false],
      ['cho', qh, 'Quá hạn ở bước của tôi', qh > 0]
    ].map(k => `<button type="button" data-tab="${k[0] === 'bosung' ? 'cua' : k[0]}" class="${k[3] ? 'nong' : ''}"><b>${k[1]}</b><small>${k[2]}</small></button>`).join('');
  }
  /** Kanban: cột theo bước của quy trình (không kéo thả — phiếu phải đi đúng bước, đúng người). */
  const KB_COT = [
    ['nhap', 'Nháp', '#8C7BA6', p => p.trangThai === 'nhap'],
    ['bosung', 'Cần bổ sung', '#E8892B', p => p.trangThai === 'can_bo_sung'],
    ['KIEM_KHO', 'Kho kiểm', '#0E7490', p => p.buocHienTai === 'KIEM_KHO'],
    ['NC', 'Duyệt nhu cầu', '#7C3AED', p => /^NC_/.test(p.buocHienTai || '')],
    ['KIEM', 'KT thu chi kiểm', '#2563EB', p => p.buocHienTai === 'KIEM'],
    ['KTT', 'Kế toán trưởng', '#C026D3', p => p.buocHienTai === 'KTT'],
    ['TGD', 'Tổng Giám đốc', '#BE123C', p => p.buocHienTai === 'TGD'],
    ['CHI', 'Lập lệnh và chi tiền', '#0EA5A4', p => p.buocHienTai === 'CHI'],
    ['da_dong', 'Đã chi', '#15803D', p => p.trangThai === 'da_dong'],
    ['da_huy', 'Đã huỷ', '#DC3B40', p => p.trangThai === 'da_huy']
  ];
  function kanbanHtml(ds, hienHuy, xuatDuoc) {
    const mobile = window.matchMedia && window.matchMedia('(max-width:700px)').matches;
    const cot = KB_COT.filter(c => c[0] !== 'da_huy' || hienHuy).map(c => {
      let ps = ds.filter(c[3]);
      if (c[0] === 'da_dong') ps.sort((a, b) => String(b.buocLuc || b.ma).localeCompare(String(a.buocLuc || a.ma)));
      else ps.sort((a, b) => (b.gap - a.gap) || (b.quaHan - a.quaHan) || String(a.buocLuc || '').localeCompare(String(b.buocLuc || '')));
      return { k: c[0], ten: c[1], mau: c[2], ps };
    }).filter(c => c.ps.length || ['bosung', 'KIEM_KHO', 'NC', 'KIEM', 'KTT', 'CHI'].includes(c.k) && ds.length);
    if (!ds.length) return '<div class="mtt-trong"><div class="big">🗂</div>Chưa có phiếu nào.</div>';
    return '<div class="mtt-kb">' + cot.map((c, i) => {
      const hien = c.ps.slice(0, c.k === 'da_dong' || c.k === 'da_huy' ? 15 : 60), tong = c.ps.reduce((a, p) => a + (p.tongTien || 0), 0);
      const qh = c.ps.filter(p => p.quaHan).length;
      return `<details class="mtt-kbc" style="--mau:${c.mau};animation-delay:${Math.min(i, 10) * 30}ms" ${mobile && (c.k === 'da_dong' || !c.ps.length) ? '' : 'open'}>
        <summary>${esc(c.ten)}<span class="sl">${c.ps.length}</span><span class="tg">${tien(tong)}${qh ? ' · ⏰ ' + qh + ' quá hạn' : ''}</span></summary>
        ${hien.map(p => {
          const m = TT_MAU[p.trangThai] || TT_MAU.nhap;
          return `<div class="mtt-kbt" data-mo="${esc(p.ma)}" style="--mau:${p.quaHan ? '#DC3B40' : c.mau}">
            ${xuatDuoc(p) ? `<input type="checkbox" class="mtt-chon" data-chon="${esc(p.ma)}" ${CHON.has(p.ma) ? 'checked' : ''} aria-label="Chọn để xuất UNC">` : ''}
            <div><span class="ma">${esc(p.ma)}</span> ${pillUng(p)}${p.gap ? '<span class="mtt-pill mtt-gap">⚡ GẤP</span>' : ''}${p.toiLam ? '<span class="mtt-pill mtt-toi">👉 Tới lượt bạn</span>' : ''}${p.quaHan ? '<span class="mtt-pill mtt-qh">⏰ Quá hạn</span>' : ''}</div>
            <div class="nd">${esc(p.noiDung || (p.tenLoai || DM.loai[p.loai] || ''))}</div>
            <div class="h1">🏠 ${esc(p.chiNhanhTen)} · 👤 ${esc(tn(p.tenNguoiTao, p.nguoiTao))}</div>
            <div class="h1">${p.buocHienTai ? '⏱ ở bước này ' + esc(tuLuc(p.buocLuc)) + (p.hanBuoc ? ' · ⏳ hạn ' + esc(mocTxt(p.hanBuoc)) : '') : esc(m[2] + ' ' + m[1])}${p.dotChi && p.trangThai !== 'da_huy' ? ' · 📅 ' + dotTxt(p.dotChi) : ''}${p.lenhLuc && p.trangThai === 'cho_duyet' ? ' · 🏦 Đã lập lệnh' : ''}</div>
            ${songSong(p)}${dongSapToi(p)}
            <div class="tien">${tien(p.tongTien)}${duoiTien(p)}</div></div>`;
        }).join('') || '<div class="mtt-kbn">Không có phiếu</div>'}
        ${c.ps.length > hien.length ? `<div class="mtt-kbn">+ ${c.ps.length - hien.length} phiếu cũ hơn (xem ở chế độ Danh sách)</div>` : ''}
      </details>`;
    }).join('') + '</div>';
  }
  /** Tab "Chờ tôi" trống: cho biết phiếu nào đang ở bước ngay trước, để khỏi tưởng thiếu quyền duyệt. */
  function sapToiHtml() {
    const ds = DS.filter(sapToiNgay), hien = ds.slice(0, 5);
    return ds.length ? `<div class="mtt-sapds"><b>${ds.length} phiếu sắp tới bạn:</b>${hien.map(p => `<button type="button" class="mtt-sap" data-mo="${esc(p.ma)}"><b>${esc(p.ma)}</b> · ${tien(p.tongTien)} · đang chờ ${esc(aiDangCho(p))}</button>`).join('')}${ds.length > 5 ? `<span class="mtt-nho">và ${ds.length - 5} phiếu nữa trong tab Tất cả</span>` : ''}</div>` : '';
  }
  async function taiDS(imLang) {
    if (DANG_TAI) return; DANG_TAI = true;
    try {
      const j = await goi('tt_list', { loc: 'tat_ca' });
      DS = j.data || [];
      if (coQ('KT_KHO')) try { PN = (await goi('tt_pn_list')).data || []; } catch (e2) {}   // máy chủ cũ chưa có kho phiếu nhập thì bỏ qua
      veTabs();
      if (TAB === 'pn') vePn();
      if (['cho', 'cua', 'tat'].includes(TAB)) veDS();
    } catch (e) { if (!imLang) baoLoi(e); }
    finally { DANG_TAI = false; }
  }
  function veDS() {
    const noi = $('mttNoi');
    const daLoc = noi.querySelector('#mttQ') ? { q: $('mttQ').value, tt: $('mttTT').value, cn: $('mttCN').value, dot: $('mttDot').value } : { q: '', tt: '', cn: '', dot: '' };
    const dotCo = [...new Set(DS.map(p => p.dotChi).filter(Boolean))].sort().reverse();
    const cnCo = [...new Set(DS.map(p => p.chiNhanhId))];
    const coXuat = coQ('CHI') || coQ('KTT') || coQ('LAP_LENH');
    const coLenh = coQ('STK') && coXuat;
    if (!noi.querySelector('#mttQ')) {
      noi.innerHTML = `<div class="mtt-loc">
        <input id="mttQ" placeholder="Tìm mã phiếu, nội dung, số hoá đơn…" autocomplete="off">
        <select id="mttTT"><option value="">Mọi trạng thái</option>${Object.entries(TT_MAU).map(([k, v]) => `<option value="${k}">${v[2]} ${v[1]}</option>`).join('')}</select>
        <select id="mttCN"></select>
        <select id="mttDot" aria-label="Đợt chi"></select>
        <span class="mtt-view" id="mttView" style="display:none"><button type="button" data-act="kbView" data-v="kb">🗂 Kanban</button><button type="button" data-act="kbView" data-v="ds">☰ Danh sách</button></span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="taiLai">🔄 Làm mới</button>
      </div><div id="mttDotGoi"></div><div class="mtt-ds" id="mttDs"></div><div id="mttXuat"></div>`;
    }
    $('mttCN').innerHTML = '<option value="">Mọi chi nhánh</option>' + cnCo.map(id => `<option value="${esc(id)}">${esc(tenCN(id))}</option>`).join('');
    $('mttCN').style.display = cnCo.length > 1 ? '' : 'none';
    if (daLoc.dot && !dotCo.includes(daLoc.dot)) daLoc.dot = '';
    $('mttDot').innerHTML = '<option value="">📅 Mọi đợt chi</option>' + dotCo.map(d => `<option value="${d}">📅 Đợt chi ${dotTxt(d, true)}/${d.slice(0, 4)}</option>`).join('');
    $('mttDot').style.display = dotCo.length ? '' : 'none';
    $('mttQ').value = daLoc.q; $('mttTT').value = daLoc.tt; $('mttCN').value = daLoc.cn; $('mttDot').value = daLoc.dot;
    const q = daLoc.q.trim().toLowerCase();
    const ds = DS.filter(loc[TAB] || loc.tat).filter(p => (!daLoc.tt || p.trangThai === daLoc.tt) && (!daLoc.cn || p.chiNhanhId === daLoc.cn) && (!daLoc.dot || p.dotChi === daLoc.dot) &&
      (!q || (p.ma + ' ' + p.noiDung + ' ' + p.chiNhanhTen + ' ' + tnTim(p.tenNguoiTao)).toLowerCase().includes(q)));
    if (TAB === 'cho') ds.sort((a, b) => (b.quaHan - a.quaHan) || String(a.buocLuc).localeCompare(String(b.buocLuc)));
    const xuatDuoc = p => coXuat && !p.ungCu && (p.buocHienTai === 'CHI' || p.trangThai === 'da_dong');
    if (daLoc.dot) {
      const trong = ds, choChi = trong.filter(p => p.buocHienTai === 'CHI'), tong = trong.filter(p => p.trangThai !== 'da_huy').reduce((a, p) => a + (p.tongTien || 0), 0);
      $('mttDotGoi').innerHTML = `<div class="mtt-dot-goi">📅 <b>Đợt chi ${dotTxt(daLoc.dot, true)}</b> · ${trong.length} phiếu · ${tien(tong)} · <b>${choChi.length}</b> phiếu chờ chi
        ${coXuat && choChi.length ? `<button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="chonDot" data-dot="${daLoc.dot}">☑️ Chọn ${choChi.length} phiếu chờ chi để lập lệnh / xuất UNC</button>` : ''}</div>`;
    } else $('mttDotGoi').innerHTML = '';
    $('mttView').style.display = TAB === 'tat' ? '' : 'none';
    $('mttView').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === VIEW));
    document.body.classList.toggle('tt-kb', TAB === 'tat' && VIEW === 'kb');   // Kanban Thanh toán dùng hết bề ngang như Kanban Bảo trì (30/12/2026); vỏ gỡ lớp này khi rời tab
    $('mttDs').innerHTML = (TAB === 'tat' && VIEW === 'kb') ? kanbanHtml(ds, daLoc.tt === 'da_huy', xuatDuoc) : ds.length ? ds.map((p, i) => {
      const m = TT_MAU[p.trangThai] || TT_MAU.nhap;
      const cham = (p.loTrinh || []).map((c, k) => `<span title="${esc(tenBuoc(c))}" class="${p.trangThai === 'da_dong' || k < p.buoc || (p.trangThai === 'cho_duyet' && c === p.ncXong) ? 'xong' : (p.trangThai === 'cho_duyet' && (k === p.buoc || c === p.ncMo) ? 'nay' : '')}"></span>`).join('');
      return `<div class="mtt-the" style="--mau:${m[0]};animation-delay:${Math.min(i, 12) * 25}ms" data-mo="${esc(p.ma)}">
        ${xuatDuoc(p) ? `<input type="checkbox" class="mtt-chon" data-chon="${esc(p.ma)}" ${CHON.has(p.ma) ? 'checked' : ''} aria-label="Chọn để xuất UNC">` : ''}
        <div class="gt">
          <div class="h1"><span class="ma">${esc(p.ma)}</span><span class="mtt-pill" style="--mau:${m[0]}">${m[2]} ${m[1]}</span>${p.gap ? '<span class="mtt-pill mtt-gap">⚡ GẤP</span>' : ''}${p.boPhan === 'mua_hang' ? '<span class="mtt-pill" style="--mau:#7C3AED">🛒 Mua tập trung</span>' : ''}${p.boPhan === 'truc_tiep' ? '<span class="mtt-pill" style="--mau:#0F766E">📨 Trực tiếp</span>' : ''}${p.boPhan === 'phong_ban' ? '<span class="mtt-pill" style="--mau:#C2410C">🏢 Văn phòng</span>' : ''}${pillUng(p)}
            ${p.dotChi && p.trangThai !== 'da_huy' ? `<span class="mtt-pill mtt-dot" title="Đợt chi">📅 ${dotTxt(p.dotChi)}</span>` : ''}${p.lenhLuc && p.trangThai === 'cho_duyet' ? '<span class="mtt-pill" style="--mau:#0EA5A4">🏦 Đã lập lệnh</span>' : ''}${p.toiLam ? '<span class="mtt-pill mtt-toi">👉 Tới lượt bạn</span>' : ''}${p.quaHan ? '<span class="mtt-pill mtt-qh">⏰ Quá hạn</span>' : ''}</div>
          <div class="nd">${esc(p.noiDung || (p.tenLoai || DM.loai[p.loai] || ''))}</div>
          <div class="h1">🏠 ${esc(p.chiNhanhTen)} · ${esc(p.tenLoai || DM.loai[p.loai] || '')} · ${p.soDong} dòng · 👤 ${esc(tn(p.tenNguoiTao, p.nguoiTao))}${p.buocHienTai ? ' · ➡️ ' + esc(tenBuoc(p.buocHienTai)) + ' (' + tuLuc(p.buocLuc) + ')' + (p.hanBuoc ? ' · ⏳ hạn ' + esc(mocTxt(p.hanBuoc)) : '') : ''}</div>
          ${songSong(p)}${nhacChi(p, p.toiLam, 'Chuyển tiền xong thì mở phiếu, đính file UNC rồi bấm <b>Xác nhận đã chi</b> để đóng phiếu.')}${dongSapToi(p)}
          ${cham ? `<div class="mtt-cham">${cham}</div>` : ''}
        </div>
        <div class="tien">${tien(p.tongTien)}${duoiTien(p)}</div>
      </div>`;
    }).join('') : `<div class="mtt-trong"><div class="big">${TAB === 'cho' ? '🎉' : '🗂'}</div>${TAB === 'cho' ? 'Không có phiếu nào chờ bạn xử lý.' + sapToiHtml() : 'Chưa có phiếu nào.'}${TAB === 'cua' && coLap() ? '<br><br><button type="button" class="btn btn-y btn-sm" data-act="lap">➕ Lập đề nghị đầu tiên</button>' : ''}</div>`;
    for (const ma of [...CHON]) if (!DS.some(p => p.ma === ma && xuatDuoc(p))) CHON.delete(ma);
    $('mttXuat').innerHTML = CHON.size ? `<div class="mtt-xuat"><span>Đã chọn <b>${CHON.size}</b> phiếu</span><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">${coLenh ? '<button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="xuatCk">🏦 File chuyển khoản ACB</button>' : ''}<button type="button" class="btn btn-sm" style="background:var(--acc);color:var(--on-acc)" data-act="xuatUnc">📥 Xuất Excel UNC (MIS)</button><button type="button" class="btn btn-sm" style="background:#D97706;color:#fff" data-act="xuatChi">💵 Xuất phiếu chi (tiền mặt)</button><button type="button" class="btn btn-ghost btn-sm" data-act="boChon">Bỏ chọn</button></span></div>` : '';
  }

  /* ───────── lớp phủ (Back của điện thoại đóng lớp trên cùng) ───────── */
  function moLop(html, ten) {
    const d = document.createElement('div');
    d.className = 'mtt-lop'; d.dataset.ten = ten || '';
    d.innerHTML = `<div class="mtt-tam" role="dialog" aria-modal="true">${html}</div>`;
    // Bấm ra vùng tối chỉ đóng lớp để XEM. Lớp đang nhập liệu thì không đóng, và phải bấm xuống + thả ra đều ở vùng tối:
    // bôi chữ trong ô rồi thả chuột ngoài khung cũng sinh ra 'click' vào vùng tối (BMB 29/12: đang lập phiếu bị thoát ra).
    let xuong = null; d.addEventListener('pointerdown', e => { xuong = e.target; });
    d.addEventListener('click', e => {
      if (e.target !== d || xuong !== d) return;
      if (!['sua', 'kep'].includes(ten) && !d.querySelector('input:not([type="hidden"]):not([type="file"]),textarea,select')) return dongLop();
      const t = d.firstElementChild; t.classList.remove('mtt-lac'); void t.offsetWidth; t.classList.add('mtt-lac');
    });
    d.addEventListener('click', bamChung); d.addEventListener('change', doiChung); d.addEventListener('input', goChung);
    document.body.appendChild(d); LOP.push(d); C.moModalCoBack(); document.body.style.overflow = 'hidden';
    return d;
  }
  function dongLop(tuBack) {
    const d = LOP.pop(); if (!d) return false;
    d.remove(); if (!tuBack) C.dongModalCoBack();
    if (!LOP.length) document.body.style.overflow = '';
    if (d.dataset.ten === 'sua') { SUA = null; window.TT_ANH = []; }
    if (d.dataset.ten === 'ct') CT = null;
    if (d.dataset.ten === 'kep') KEP = null;
    return true;
  }
  const lopTen = ten => LOP.find(d => d.dataset.ten === ten);
  /** Đóng đúng lớp d (việc chạy xong mới đóng mà người dùng đã tự đóng lớp đó thì thôi, không đóng nhầm lớp bên dưới). */
  const dongDung = d => { if (d && LOP[LOP.length - 1] === d) dongLop(); };
  /** Phiếu đang lập có gì chưa lưu? So với lúc mở form. File đã ở máy chủ (có id) thêm / xoá là lưu ngay nên không tính. */
  const dauSua = s => JSON.stringify([s.loai, s.muaNcc, s.boPhan, s.bgdDuyet, s.chiNhanhId, s.gap, s.lyDoGap, s.noiDung, s.hanThanhToan, s.nhanTen, s.nhanNganHang, s.nhanStk, s.ung || [], s.nccTk || {}, s.files.filter(f => !f.id).map(f => f.k),
    s.dong.map(x => [x.noiDung, x.luong, x.hangMucMa, x.nccMa, x.tenTrenChungTu, x.loaiChungTu, x.soHoaDon, x.ngayChungTu, String(x.soTien), String(x.soTienChungTu), x.maSuCo, x.noiNhan,
      (x.kep || []).filter(k => !(x.kepCu || []).some(id => 's' + id === k)), (x.kepCu || []).filter(id => !(x.kep || []).includes('s' + id) && s.files.some(f => f.id === id))])]);
  const chuaLuu = () => !!SUA && (SUA.dangLuu || dauSua(SUA) !== SUA.goc);
  /** Trước khi đóng form lập phiếu. true = giữ form lại (đang lưu, hoặc còn phần chưa lưu nên hỏi trước). */
  function giuSua() {
    if (!chuaLuu()) return false;
    if (SUA.dangLuu) { C.toast('Đang lưu phiếu, chờ một chút.', 'bad'); return true; }
    const d = moLop(`<div class="mtt-dau"><h4>📝 Phiếu chưa lưu</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><p style="margin:0 0 14px">Phần bạn vừa nhập chưa được lưu. Đóng bây giờ sẽ mất.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-y" data-act="dong">✍️ Nhập tiếp</button><button type="button" class="btn btn-ok" id="mttThoatLuu">💾 Lưu nháp</button><button type="button" class="btn btn-ghost" id="mttThoatBo" style="color:var(--bad,#DC2626)">Bỏ phần vừa nhập</button></div></div>`, 'thoat');
    d.querySelector('#mttThoatLuu').onclick = () => { dongDung(d); luuSua(false, lopTen('sua').querySelector('[data-act="luuNhap"]')); };
    d.querySelector('#mttThoatBo').onclick = () => { dongDung(d); dongDung(lopTen('sua')); };
    return true;
  }

  /* ───────── chi tiết phiếu ───────── */
  async function moChiTiet(ma) {
    try {
      const j = await goi('tt_chi_tiet', { ma });
      CT = j.data;
      const cu = lopTen('ct');
      if (cu) { cu.querySelector('.mtt-tam').innerHTML = htmlChiTiet(CT); cu._giuDaGo = false; } else moLop(htmlChiTiet(CT), 'ct');
      napNho();
    } catch (e) { baoLoi(e); }
  }
  const nccNhan = n => n.ten + (n.maKeToan ? ' · ' + n.maKeToan : '');
  const nccNhanMa = ma => { const n = (DM.ncc || []).find(x => x.ma === ma); return n ? nccNhan(n) : ma; };
  function tenNcc(ma) { const n = (CT && CT.ncc || []).find(x => x.ma === ma) || (DM.ncc || []).find(x => x.ma === ma); return n ? n.ten : ma; }
  function htmlChiTiet(d) {
    const m = TT_MAU[d.trangThai] || TT_MAU.nhap;
    const lt = d.loTrinh && d.loTrinh.length ? d.loTrinh : [];
    const buoc = lt.length ? `<div class="mtt-buoc">${lt.map((c, k) => {
      const dang = d.trangThai === 'cho_duyet', ss = dang && (c === d.ncMo || (c === d.ncXong && k > d.buoc));
      const cls = d.trangThai === 'da_dong' || k < d.buoc || (dang && c === d.ncXong) ? 'xong' : (dang && (k === d.buoc || c === d.ncMo) ? 'nay' : '');
      return `<div class="${cls}"><i>${cls === 'xong' ? '✓' : k + 1}</i>${esc(tenBuoc(c))}${ss ? '<em>cùng lúc với kế toán kho</em>' : ''}</div>`;
    }).join('')}</div>` : '<div class="mtt-nho">Lộ trình duyệt được tính lúc gửi.</div>';
    const kd = d.kiemDuoc;
    const dong = (d.dong || []).map(x => {
      const km = KIEM_MAU[x.kiem] || KIEM_MAU.cho;
      const doiChieu = d.buocHienTai === 'KIEM' && x.luong === 'kho';   // thu chi đối chiếu phiếu nhập của dòng hàng kho
      const toiKiem = kd && (x.luong === 'kho' && !doiChieu ? kd.kho : kd.dichvu);
      const moNut = toiKiem && ((doiChieu ? x.tcKiem : x.kiem) === 'cho' || KIEM_LAI.has(x.id));   // dòng đã kiểm: ẩn nút, bấm "Đổi kết quả" mới hiện lại
      const tcChip = x.luong === 'kho' && (doiChieu || x.tcKiem === 'dat') ? `<span class="mtt-pill" style="--mau:${x.tcKiem === 'dat' ? '#15803D' : '#2563EB'}">${x.tcKiem === 'dat' ? 'Thu chi đã đối chiếu' : 'Chờ đối chiếu phiếu nhập'}</span>` : '';
      return `<div class="mtt-dong">
        <div class="r1"><span class="mtt-pill" style="--mau:var(--pri)">${x.stt}</span><b>${esc(x.noiDung)}</b>${d.loai === 'tam_ung' ? '' : `<span class="mtt-luong ${x.luong === 'kho' ? 'kho' : ''}">${esc(DM.luong[x.luong] || x.luong)}</span>`}<b style="flex:none;color:var(--pri)">${tien(x.soTien)}</b></div>
        <div class="r2">${x.nccMa ? '🏪 ' + esc(tenNcc(x.nccMa)) + ' · ' : ''}${d.loai === 'tam_ung' ? 'Khoản xin ứng' : esc(DM.loaiChungTu[x.loaiChungTu] || '')}${x.soHoaDon ? ' số ' + esc(x.soHoaDon) : ''}${x.ngayChungTu ? ' ngày ' + dmy(x.ngayChungTu) : ''}${x.soTienChungTu != null ? ' · trên chứng từ ' + tien(x.soTienChungTu) : ''}${x.soPhieuNhap ? ' · 📦 PN ' + esc(x.soPhieuNhap) : ''}${x.maSuCo ? ' · 🛠 ' + esc(x.maSuCo) : ''}${x.noiNhan ? ' · 📍 Nhận tại ' + esc(x.noiNhan) : ''}</div>
        <div class="kiem"><span class="mtt-pill" style="--mau:${km[1]}">${doiChieu ? 'Kho: ' : ''}${km[0]}</span>${tcChip}${x.kiemGhiChu ? '<span class="mtt-nho">💬 ' + esc(x.kiemGhiChu) + '</span>' : ''}
          ${toiKiem && !moNut ? `<button type="button" class="btn btn-ghost btn-sm" data-act="kiemLai" data-id="${x.id}">↺ Đổi kết quả</button>` : ''}
          ${x.luong === 'kho' && !moNut && coQ('KT_KHO') && d.trangThai === 'cho_duyet' && !d.coTheSua ? `<button type="button" class="btn btn-ghost btn-sm" data-act="suaPn" data-id="${x.id}" data-pn="${esc(x.soPhieuNhap)}">✏️ Sửa số phiếu nhập</button>` : ''}
          ${moNut && doiChieu ? `<button type="button" class="btn btn-ok btn-sm" data-act="kiemDat" data-id="${x.id}">☑️ Phiếu nhập đúng</button>
            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--bad)" data-act="kiemSai" data-id="${x.id}" data-kho="1">❌ Phiếu nhập sai</button>` : ''}
          ${moNut && !doiChieu ? `${x.luong === 'kho' ? `<input data-spn="${x.id}" value="${esc(x.soPhieuNhap)}" placeholder="Số phiếu nhập MIS (cách nhau dấu phẩy)" title="Nhiều phiếu nhập: cách nhau bằng dấu phẩy" style="max-width:240px;min-height:34px;border-radius:9px;border:1.5px solid var(--line);padding:4px 8px;background:var(--surface);color:var(--txt)">` : ''}
            <button type="button" class="btn btn-ok btn-sm" data-act="kiemDat" data-id="${x.id}">☑️ Đạt</button>
            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--bad)" data-act="kiemSai" data-id="${x.id}">❌ Sai / thiếu</button>` : ''}
          ${d.doiLuongDuoc ? `<button type="button" class="btn btn-ghost btn-sm" data-act="doiLuong" data-id="${x.id}">🔀 Chuyển sang ${x.luong === 'kho' ? 'Dịch vụ' : 'Hàng nhập kho'}</button>` : ''}
        </div>${kepHtmlCT(d, x)}</div>`;
    }).join('');
    const nhan = d.loai !== 'tra_ncc'
      ? `<div><small>Người nhận</small>${esc(d.nhanTen || '—')}</div><div><small>Ngân hàng</small>${esc(d.nhanNganHang || '—')}</div><div><small>Số tài khoản</small>${esc(d.nhanStk || '—')}${nutQR(d.nhanNganHang, d.nhanStk, d.nhanTen)}</div>`
      : (d.ncc || []).filter(n => n.maKeToan).map(n => `<div><small>🏪 ${esc(n.ten)}</small>Mã MIS ${esc(n.maKeToan)}</div>`).join('');
    const trangCua = id => (d.chungTu || []).filter(f => f.gocId === id && !f.an).length;
    const chuaKep = (d.chungTu || []).filter(f => f.gocId && !f.an && !(f.kep || []).length).map(mucCT);
    const nutTach = f => { const n = trangCua(f.id); return f.mime === 'application/pdf' && !f.an && ['chung_tu', 'khac'].includes(f.loai) && (d.kepDuoc || d.kepPnDuoc) && (!n || n < (f.soTrang || 0))
      ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tachCT" data-id="${f.id}">✂️ ${n ? 'Tách tiếp' : 'Tách trang'}</button>` : ''; };
    const file = (d.chungTu || []).filter(f => !f.gocId).map(f => `<span style="display:inline-flex;gap:2px"><button type="button" class="f ${f.an ? 'an' : ''}" data-act="xemFile" data-id="${f.id}" title="${esc(f.ten)}">${f.mime === 'application/pdf' ? '📄' : '🖼'} <span>${esc(DM.loaiFile[f.loai] || '')} · ${esc(f.ten)}</span>${trangCua(f.id) ? '<b>' + trangCua(f.id) + ' trang</b>' : ''}</button>${nutTach(f)}${f.goDuoc ? `<button type="button" class="btn btn-ghost btn-sm" data-act="anFile" data-id="${f.id}" aria-label="Ẩn file" title="Ẩn file">✕</button>` : ''}</span>`).join('') || '<span class="mtt-nho">Chưa có file.</span>';
    const kyPhi = (d.trung && d.trung.kyPhi) || [];
    const trungKy = kyPhi.length ? `<div class="mtt-canh">📅 <b>Khoản hằng tháng đã có phiếu:</b> ${kyPhi.map(t => esc(((DM.hangMuc || []).find(h => h.ma === t.hangMuc) || {}).ten || t.hangMuc) + ' tháng ' + esc(t.thang.slice(5) + '/' + t.thang.slice(0, 4)) + ' ở <a href="#" data-mo2="' + esc(t.ma) + '">' + esc(t.ma) + '</a>').join('; ')}. Kiểm tra xem có trả hai lần không.</div>` : '';
    const trung = trungKy + (d.trung && (d.trung.hoaDon.length || d.trung.file.length)
      ? `<div class="mtt-canh">⚠️ <b>Có thể trùng:</b> ${d.trung.hoaDon.map(t => 'số HĐ ' + esc(t.soHoaDon) + ' đã có ở <a href="#" data-mo2="' + esc(t.ma) + '">' + esc(t.ma) + '</a>').join('; ')}${d.trung.hoaDon.length && d.trung.file.length ? '; ' : ''}${d.trung.file.length ? 'file chứng từ giống phiếu ' + d.trung.file.map(x => '<a href="#" data-mo2="' + esc(x) + '">' + esc(x) + '</a>').join(', ') : ''}. Kiểm tra trước khi duyệt.</div>` : '');
    const ls = (d.lichSu || []).map(l => `<div><b>${esc(HANH_DONG[l.hanhDong] || l.hanhDong)}</b>${l.buoc ? ' · ' + esc(tenBuoc(l.buoc)) : ''} — ${esc(tn(l.tenNguoi, l.nguoi))} <small>${gio(l.luc)}</small>${l.ghiChu ? '<br><small>' + esc(chuNgay(l.ghiChu)) + '</small>' : ''}</div>`).join('');
    const nut = [];
    const bh = d.buocHienTai;
    if (d.coTheSua) { nut.push('<button type="button" class="btn btn-ghost" data-act="sua">✏️ Sửa phiếu</button>', `<button type="button" class="btn btn-y" data-act="gui">📤 ${d.trangThai === 'can_bo_sung' ? 'Gửi lại' : 'Gửi duyệt'}</button>`); }
    if (d.ncDuyet) nut.push('<button type="button" class="btn btn-ok" data-act="duyet">✅ Duyệt nhu cầu</button>');
    else if (d.toiLam && bh && bh !== 'KIEM' && bh !== 'KIEM_KHO' && bh !== 'CHI') nut.push('<button type="button" class="btn btn-ok" data-act="duyet">✅ Duyệt</button>');
    if (d.toiLam && bh) nut.push('<button type="button" class="btn btn-ghost" style="color:var(--warn)" data-act="traVe">↩️ Trả về</button>');
    if (d.coTheHuy) nut.push(`<button type="button" class="btn btn-ghost" style="color:var(--bad)" data-act="huy">${d.trangThai === 'nhap' && !d.guiLuc ? '🗑 Xoá nháp' : '⛔ Huỷ phiếu'}</button>`);
    const lenh = (d.lenhLuc || d.lapLenhDuoc || d.doiDotDuoc) ? `<div class="mtt-lenh">${d.lenhLuc ? `🏦 <span>Đã lập lệnh chuyển tiền lúc <b>${gio(d.lenhLuc)}</b>${d.lenhBoi ? ' · ' + esc(d.lenhBoi) : ''}</span>` : d.lapLenhDuoc ? '🏦 <span>Chưa lập lệnh chuyển tiền.</span>' : ''}
      ${d.lapLenhDuoc ? `<button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="xuatCk1">🏦 ${d.lenhLuc ? 'Lập lại file chuyển khoản' : 'Lập lệnh: file chuyển khoản ACB'}</button>` : ''}
      ${d.doiDotDuoc ? `<span>📅 Nộp sau hạn → đang ở đợt <b>${dotTxt(d.dotChi, true)}</b></span><button type="button" class="btn btn-sm" style="background:#2563EB;color:#fff" data-act="doiDot">📅 Đưa vào đợt tuần này (${dotTxt(d.dotTuanNay, true)})</button>` : ''}
      ${nhacChi(d, d.chiDuoc, 'Chuyển tiền xong, kéo tới ô <b>Chi tiền</b>: đính file UNC, nhập số UNC, bấm <b>Xác nhận đã chi</b>. Lúc đó phiếu mới đóng.')}</div>` : '';
    const tra = d.truUng ? d.thucTra : d.tongTien;   // số tiền còn phải đi lại sau khi trừ tạm ứng
    const oNgay = nhan2 => `<label class="mtt-truong">${nhan2}<input id="mttNgayChi" type="date" value="${homNay()}"></label>`;
    const chi = !d.chiDuoc ? '' : tra < 0 ? `<div class="mtt-box" style="border-color:var(--ok)"><h5>💰 Thu lại tiền tạm ứng dư: ${tien(-tra)}</h5>
      <div class="mtt-hai"><label class="mtt-truong">Số giao dịch ACB<input id="mttSoUnc" maxlength="40" placeholder="vd FT26362000123"></label>${oNgay('Ngày tiền về')}</div>
      <div style="margin-top:10px"><button type="button" class="btn btn-ok btn-sm" data-act="chi">✅ Xác nhận đã thu lại</button></div></div>`
      : !tra ? `<div class="mtt-box" style="border-color:var(--ok)"><h5>✅ Vừa đủ tiền đã ứng, không phải chi thêm</h5>
      <div class="mtt-hai">${oNgay('Ngày cấn trừ')}</div><div style="margin-top:10px"><button type="button" class="btn btn-ok btn-sm" data-act="chi">✅ Xác nhận cấn trừ, đóng phiếu</button></div></div>`
      : `<div class="mtt-box" style="border-color:var(--ok)"><h5>💸 Chi ${tien(tra)} · ghi UNC</h5>
      <div class="mtt-hai"><label class="mtt-truong">Số UNC<input id="mttSoUnc" maxlength="40" placeholder="vd UNC-1234"></label>${oNgay('Ngày chi')}
      ${d.loai !== 'tra_ncc' ? '<label class="mtt-truong">Mã người nhận bên MIS (nếu có)<input id="mttMaNhan" maxlength="40"></label>' : ''}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" data-act="themFile" data-loai="unc">📎 Đính kèm file UNC</button>
      <button type="button" class="btn btn-ok btn-sm" data-act="chi">💸 Xác nhận đã chi</button></div></div>`;
    const linkP = ma => `<a href="#" data-mo2="${esc(ma)}">${esc(ma)}</a>`;
    const boxUng = d.truUng ? `<div class="mtt-box mtt-ung"><h5>➖ Trừ tạm ứng</h5>
      <div class="mtt-ung-d"><span>Tổng đề nghị</span><b>${tien(d.tongTien)}</b></div>
      ${(d.ung || []).map(u => `<div class="mtt-ung-d"><span>Đã ứng ngày ${dmy(u.ngayChi)} · ${linkP(u.ma)}</span><b>− ${tien(u.soTien)}</b></div>`).join('')}
      ${ketQuaTru(d.tongTien, d.truUng, false)}${d.thucTra < 0 && !['da_dong', 'da_huy'].includes(d.trangThai) ? noiNop(d.truUng - d.tongTien, d.ma) : ''}</div>` : '';
    const chuaTru = d.ungChuaTru ? `<div class="mtt-canh">💰 <b>${esc(tn(d.tenNguoiTao, d.nguoiTao))}</b> còn giữ <b>${tien(d.ungChuaTru.tien)}</b> tạm ứng chưa trừ vào phiếu nào (${d.ungChuaTru.ds.map(u => linkP(u.ma)).join(', ')}).${d.coTheSua && d.loai === 'hoan_tien' ? ' Bấm <b>Sửa phiếu</b> để trừ.' : ''}</div>` : '';
    const q = d.quyetToan;
    const boxQt = q ? `<div class="mtt-box mtt-ung"><h5>💰 Quyết toán tạm ứng</h5>
      <div class="mtt-ung-d"><span>Đã ứng</span><b>${tien(d.tongTien)}</b></div>
      ${q.ds.map(x => `<div class="mtt-ung-d"><span>${x.maYc ? 'Trừ ở ' + linkP(x.maYc) + (x.trangThai === 'da_dong' ? '' : ' <small>(chưa đóng)</small>') : 'Thu lại · số GD ' + esc(x.soPhieu) + ' ngày ' + dmy(x.ngay) + ' <small>(' + esc(x.boi) + ')</small>'}</span><b>− ${tien(x.soTien)}</b></div>`).join('')}
      <div class="mtt-kq ${q.conNo ? 'nop' : 'du'}"><span>${q.conNo ? (q.conChon ? 'Còn nợ, chưa quyết toán' : 'Đang chờ phiếu thanh toán đóng') : 'Đã quyết toán xong'}</span><b>${tien(q.conNo)}</b></div>
      ${d.nguoiTao === DM.toi && q.conChon > 0 ? noiNop(0, d.ma, q.conChon) + '<div class="mtt-nho" style="margin-top:6px">Mã QR điền sẵn cả số còn lại. Đã chi một phần thì lập thanh toán quyết toán, phiếu đó có mã đúng số còn dư.</div>' : ''}
      ${d.nguoiTao === DM.toi && q.conChon > 0 && coLap() ? '<button type="button" class="btn btn-y" style="width:100%;margin-top:10px" data-act="quyetToan">🧾 Lập thanh toán quyết toán khoản này</button>' : ''}
      ${d.thuUngDuoc ? `<div class="mtt-nho" style="margin:10px 0 6px">Tiền không dùng tới đã về tài khoản công ty thì ghi ở đây:</div><div class="mtt-hai">
        <label class="mtt-truong">Số tiền thu lại<input id="mttThuTien" inputmode="numeric" value="${q.conChon.toLocaleString('vi-VN')}"></label>
        <label class="mtt-truong">Số giao dịch ACB<input id="mttThuSo" maxlength="40" placeholder="vd FT26362000123"></label>
        <label class="mtt-truong">Ngày tiền về<input id="mttThuNgay" type="date" value="${homNay()}"></label></div>
        <button type="button" class="btn btn-ok btn-sm" style="margin-top:10px" data-act="thuUng">💰 Ghi đã thu lại</button>` : ''}</div>` : '';
    const coKho = (d.dong || []).some(x => x.luong === 'kho');
    const khoLai = coQ('KT_KHO') && coKho && d.trangThai === 'cho_duyet' && bh !== 'KIEM_KHO' && !d.coTheSua
      ? '<button type="button" class="btn btn-ghost btn-sm" data-act="themFile" data-loai="phieu_nhap" title="Nhập sai kho / sai tên hàng: đẩy lại phiếu nhập, file cũ vẫn được giữ">📦 Đẩy lại phiếu nhập</button>' : '';
    const conXuat = (d.dong || []).some(x => x.luong === 'kho' && !(d.chungTu || []).some(f => f.pnId && !f.an && (f.kep || []).some(k => k.dongId === x.id && k.loai === 'phieu_nhap')));
    const nutNk = conXuat && d.trangThai !== 'nhap' && d.trangThai !== 'da_huy' && (coQ('KT_KHO') || coQ('KTT') || coQ('CHI'))
      ? '<button type="button" class="btn btn-sm" style="background:#7C3AED;color:#fff" data-act="xuatNk">📦 Xuất phiếu nhập kho (MIS)</button>' : '';
    const themFile = nutNk + khoLai + ((d.coTheSua || (d.toiLam && bh && bh !== 'CHI')) ? `<button type="button" class="btn btn-ghost btn-sm" data-act="themFile" data-loai="${d.coTheSua ? 'chung_tu' : (bh === 'KIEM_KHO' && d.kepPnDuoc ? 'phieu_nhap' : 'khac')}">📎 ${bh === 'KIEM_KHO' && d.kepPnDuoc && !d.coTheSua ? 'Đính phiếu nhập kho' : 'Thêm file'}</button><button type="button" class="btn btn-ghost btn-sm" data-act="chup" data-loai="${d.coTheSua ? 'chung_tu' : 'khac'}">📷 Chụp</button>` : '');
    // Phiếu còn nợ đang ở tay người lập mà nhà cung cấp chưa có số tài khoản → mở thẳng ô nhập
    const thieuTk = d.coTheSua && d.loai === 'tra_ncc' ? [...new Set((d.dong || []).map(x => x.nccMa).filter(Boolean))].map(ma => (DM.ncc || []).find(n => n.ma === ma)).filter(n => n && !duTk(n)) : [];
    // Số tài khoản nhà cung cấp vừa được sửa trên phiếu (30 ngày) → nhắc người duyệt, người chi kiểm lại
    const doiTk = d.loai === 'tra_ncc' && !['da_dong', 'da_huy'].includes(d.trangThai) ? (d.ncc || []).filter(n => n.tkDoi && Date.now() - n.tkDoi.luc < 30 * 86400000) : [];
    return `<div class="mtt-dau"><h4>${esc(d.ma)} · ${tien(d.tongTien)}</h4><span class="mtt-pill" style="--mau:${m[0]}">${m[2]} ${m[1]}</span><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
      <div class="mtt-than">
        ${d.gap ? `<div class="mtt-gap-bao">⚡ <div><b>CHI GẤP ngoài lịch Thứ 5</b> · Kế toán trưởng rồi Tổng Giám đốc duyệt, chi ngay sau khi duyệt.${d.lyDoGap ? '<br>Lý do: ' + esc(d.lyDoGap) : ''}</div></div>` : ''}
        ${d.trangThai === 'can_bo_sung' ? `<div class="mtt-canh">↩️ <b>Bị trả về ở bước ${esc(tenBuoc(d.traVeBuoc))}:</b> ${esc(d.lyDoTraVe)}</div>` : ''}
        ${thieuTk.length ? `<div class="mtt-canh">🏦 <b>${thieuTk.map(n => esc(n.ten)).join(', ')}</b> chưa đủ tài khoản (ngân hàng, số, tên chủ). <button type="button" class="btn btn-y btn-sm" data-act="suaTk">Nhập tài khoản</button></div>` : ''}
        ${doiTk.map(n => `<div class="mtt-canh">🔁 Tài khoản <b>${esc(n.ten)}</b> vừa đổi lúc ${gio(n.tkDoi.luc)} bởi ${esc(tn(n.tkDoi.boi))}: số cuối ${esc(n.tkDoi.cu)} → ${esc(n.tkDoi.moi)}. Kiểm tra lại trước khi chuyển tiền.</div>`).join('')}
        ${d.trangThai === 'cho_duyet' && d.veTuBuoc ? `<div class="mtt-canh">↩️ <b>${esc(tenBuoc(d.veTuBuoc))} trả lại để sửa:</b> ${esc(d.lyDoTraVe)}</div>` : ''}
        ${baoDangCho(d)}
        ${d.trangThai === 'da_huy' ? `<div class="mtt-canh" style="color:var(--bad);border-color:var(--bad);background:var(--bad-bg)">⛔ Đã huỷ: ${esc(d.lyDoHuy)}</div>` : ''}
        ${d.loiBuoc === 'KHONG_TU_DUYET' || d.loiBuoc === 'DA_LAM_BUOC_KHAC' ? `<div class="mtt-canh">🔒 ${esc(LOI[d.loiBuoc])}</div>` : ''}
        ${lenh}
        ${trung}
        ${chuaTru}
        ${boxUng}
        ${boxQt}
        ${nhanHtml(d)}
        <div class="mtt-box"><h5>${d.ungCu ? '📥 Khoản ứng trước khi dùng app' : '🧭 Lộ trình duyệt'}</h5>${d.ungCu ? `<div class="mtt-nho">Kế toán nhập lại, không qua duyệt trong app. Phiếu chi / UNC <b>${esc(d.soUnc)}</b> ngày <b>${dmy(d.ngayChi)}</b>.</div>` : songSong(d) + buoc}${d.trangThai === 'da_dong' && !d.ungCu ? `<div class="mtt-nho">${d.truUng && d.thucTra < 0 ? 'Đã thu lại tiền dư ngày ' + dmy(d.ngayChi) + ' · phiếu thu ' + esc(d.soUnc) : d.truUng && !d.thucTra ? 'Đã cấn trừ ngày ' + dmy(d.ngayChi) : 'Đã chi ngày ' + dmy(d.ngayChi) + ' · UNC ' + esc(d.soUnc)}</div>` : ''}</div>
        <div class="mtt-box"><h5>📋 Thông tin</h5><div class="mtt-luoi">
          <div><small>Chi nhánh</small>${esc(d.chiNhanhTen)}</div><div><small>Loại</small>${esc(d.tenLoai || DM.loai[d.loai] || '')}</div>
          <div><small>Bộ phận</small>${esc(DM.boPhan[d.boPhan] || '')}</div><div><small>Người lập</small>${esc(tn(d.tenNguoiTao, d.nguoiTao))}</div>
          <div><small>Nội dung</small>${esc(d.noiDung || '—')}</div><div><small>Hạn thanh toán</small>${d.hanThanhToan ? dmy(d.hanThanhToan) : '—'}</div>
          ${d.boPhan === 'truc_tiep' ? `<div><small>Ban Giám đốc đã duyệt</small>${esc(d.bgdDuyet || 'Không ghi')}</div>` : ''}
          ${d.dotChi ? `<div><small>Đợt chi</small><span class="mtt-pill mtt-dot">📅 ${dotTxt(d.dotChi, true)}</span></div>` : ''}
          ${d.hanBuoc ? `<div><small>Hạn bước ${esc(tenBuoc(d.buocHienTai))}</small><b style="color:${d.quaHan ? 'var(--bad)' : 'inherit'}">${d.quaHan ? '⏰ ' : '⏳ '}${esc(mocTxt(d.hanBuoc))}</b></div>` : ''}
          ${nhan}</div></div>
        <div class="mtt-box"><h5>🧾 Các dòng chi phí <span class="mtt-nho">(${(d.dong || []).length})</span></h5>${dong || '<span class="mtt-nho">Chưa có dòng.</span>'}</div>
        <div class="mtt-box"><h5>📎 Chứng từ ${themFile}</h5><div class="mtt-file">${file}</div>${chuaKep.length ? `<div class="mtt-nho" style="margin-top:10px">Chứng từ chung, chưa kẹp vào dòng nào: <b>${chuaKep.length} trang</b></div><div class="mtt-cho-anh">${chuaKep.map(m => m.goDuoc ? `<span class="mtt-kep-o">${anhTrang(m, '', 'chung')}<button type="button" class="mtt-tr-x" data-act="xoaTrang" data-id="${m.id}" aria-label="Xoá" title="Xoá">✕</button></span>` : anhTrang(m, '', 'chung')).join('')}</div>` : ''}<div class="mtt-cho-anh" id="mttCamBox"></div><div id="mttCamLuu"></div></div>
        ${chi}
        <div class="mtt-box"><h5>🕘 Lịch sử</h5><div class="mtt-ls">${ls}</div></div>
        ${d.coTheSua && DM.dotHienTai ? `<div class="mtt-dot-goi">📅 Gửi bây giờ → <b>đợt chi ${dotTxt(DM.dotHienTai.dot, true)}</b> (hạn nộp ${esc(mocTxt(DM.dotHienTai.hanNop))}). Nộp sau hạn sẽ sang đợt tuần sau.</div>` : ''}
        ${nut.length ? `<div class="mtt-hanh">${nut.join('')}</div>` : ''}
      </div>`;
  }

  /** Phiếu còn nợ: chuyển cho ai, bao nhiêu (31/12). Trùng số + ngân hàng + chủ tài khoản thì gộp một lệnh. */
  function nhanHtml(d) {
    const n = d.nhan; if (!n || !n.ds.length) return '';
    const MAU = ['#0EA5A4', '#7C3AED', '#E8892B', '#2563EB', '#DB2777', '#15803D'];
    const the = (g, i) => `<div class="mtt-nhan" data-nhan="${i}" style="--nm:${MAU[i % MAU.length]}"><div class="d1"><b>${i + 1}. ${esc(g.chuTk || g.ncc[0].ten || 'Chưa có tên chủ tài khoản')}</b><b>${tien(g.tien)}</b></div>
      <div class="tk">${g.soTk ? esc(g.nganHang || 'Chưa có ngân hàng') + ' · <b>' + esc(g.soTk) + '</b> ' + nutQR(g.nganHang, g.soTk, g.chuTk) : '<span style="color:var(--bad)">Chưa có số tài khoản</span>'}</div>
      ${g.ncc.length > 1 ? `<div class="mtt-nho" style="margin-top:6px">Gộp ${g.ncc.length} nhà cung cấp chung tài khoản, một lệnh chuyển:</div>` : ''}<ul>${g.ncc.map(x => `<li>${esc(x.ten || '—')} · dòng ${x.dong.join(', ')} · <b>${tien(x.tien)}</b></li>`).join('')}</ul>
      ${g.dungChung.length ? `<div class="cho">⚠️ Số này còn khai cho: ${g.dungChung.map(esc).join(', ')}. Xem có gõ nhầm không.</div>` : ''}
      ${g.doiSau ? '<div class="cho" style="color:var(--bad)">⛔ Danh mục đã đổi tài khoản sau khi phiếu gửi. Phiếu không lập lệnh được, trả về người lập để gửi lại theo số mới.</div>' : ''}
      ${!g.du ? '<div class="cho">Còn thiếu ngân hàng, số hoặc tên chủ tài khoản, chưa gửi duyệt được.</div>' : g.canDoiChieu
        ? `<div class="cho">🔎 ${g.canDoiChieu === 'doi' ? 'Tài khoản vừa đổi' : 'Tài khoản mới'}, chưa đối chiếu</div>${n.doiChieuDuoc && !g.doiSau ? `<button type="button" class="btn btn-ok btn-sm" style="margin-top:6px" data-act="doiChieuTk" data-i="${i}">☐ Đã đối chiếu với chứng từ</button>` : ''}`
        : `<div class="roi">✅ Đã đối chiếu${g.dcBoi ? ' · ' + esc(tn(g.dcBoi)) : ''}${g.dcLuc ? ' · ' + gio(g.dcLuc) : ''}</div>`}</div>`;
    return `<div class="mtt-box" id="mttNhan"><h5>💳 Chuyển cho ai, bao nhiêu <span class="mtt-nho">(${n.ds.length} lệnh)</span></h5>
      <div class="mtt-nho">${n.chot ? '🔒 Đã chốt lúc gửi duyệt. File chuyển khoản xuất đúng bảng này.' : d.coTheSua ? 'Gửi duyệt là chốt bảng này. Muốn đổi sau đó thì phiếu phải trả về và duyệt lại.' : 'Theo tài khoản ở Danh mục.'}</div>
      ${n.loi ? `<div class="mtt-canh" style="margin:10px 0 0;color:var(--bad);border-color:var(--bad);background:var(--bad-bg)">⛔ ${esc(loiTxt({ message: n.loi.ma, j: n.loi }))}</div>` : ''}
      ${n.ds.map(the).join('')}<div class="mtt-ung-d" style="margin-top:10px;border:0"><span>Tổng chuyển</span><b>${tien(n.tong)}</b></div></div>`;
  }

  /* ───────── file chứng từ ───────── */
  const docFile = f => new Promise((ok, loi) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = loi; r.readAsDataURL(f); });
  /** Ảnh chứng từ giữ cạnh dài tới 2400px (bill chữ nhỏ còn đọc được); ảnh bé hơn thì không phóng lên. */
  async function nenAnh(f) {
    let bmp;
    try {
      bmp = await createImageBitmap(f);
      const tl = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * tl); c.height = Math.round(bmp.height * tl);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, 0, 0, c.width, c.height);
      const u = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 1;
      return u;
    } catch (e) { return window.compressImg ? window.compressImg(f, 1600, 0.85) : docFile(f); }
    finally { if (bmp) bmp.close(); }
  }
  async function chuanBiFile(f) {
    if (f.type === 'application/pdf') { if (f.size > 5 * 1024 * 1024) throw Object.assign(new Error('FILE_QUA_LON'), { j: {} }); return { ten: f.name, data: await docFile(f) }; }
    if (!/^image\//.test(f.type)) throw Object.assign(new Error('BAD_FILE'), { j: {} });
    const data = await nenAnh(f);
    return { ten: f.name.replace(/\.\w+$/, '') + '.jpg', data };
  }
  function chonFile(cb, nhieu = true) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = nhieu;
    inp.onchange = async () => { const ds = []; for (const f of inp.files) { try { ds.push(await chuanBiFile(f)); } catch (e) { baoLoi(e); } } if (ds.length) cb(ds); };
    inp.click();
  }
  async function taiLenFile(ma, ds, loai, dongId) {
    let n = 0;
    for (const f of ds) {
      let mis;
      if (loai === 'phieu_nhap' && /^data:application\/pdf/.test(f.data)) try { const kq = await docPhieuMis(f.data); if (kq.soPhieu) mis = { soPhieu: kq.soPhieu, kho: kq.kho }; } catch (e) {}
      try { const j = await goi('tt_ct_them', { ma, loai, ten: f.ten, data: f.data, dongId: dongId || undefined, mis }); n++; if (j.trung && j.trung.length) C.toast('⚠️ File "' + f.ten + '" giống chứng từ ở phiếu ' + j.trung.join(', '), 'bad'); }
      catch (e) { LOI_KHO.includes(e.message) ? baoSaiKho(loiTxt(e)) : baoLoi(e); }
    }
    return n;
  }
  /* Camera trong app của vỏ (moCamera — không mở app Camera ngoài, đỡ bị Android giết trang). Ảnh dồn vào window.TT_ANH,
     vỏ vẽ ảnh nhỏ vào khung boxId; module theo dõi khung đó để hiện nút "Lưu". */
  let QS_CAM = null;
  function moChup(boxId, luuId, khiLuu) {
    if (typeof window.moCamera !== 'function') return C.toast('Máy này chưa mở được camera trong app — dùng "Thêm file".', 'bad');
    window.TT_ANH = [];
    const box = $(boxId); if (!box) return;
    if (QS_CAM) QS_CAM.disconnect();
    const ve = () => { const n = (window.TT_ANH || []).length; $(luuId).innerHTML = n ? `<button type="button" class="btn btn-ok btn-sm" style="margin-top:8px" data-act="luuChup">💾 Lưu ${n} ảnh vừa chụp</button>` : ''; };
    QS_CAM = new MutationObserver(ve); QS_CAM.observe(box, { childList: true });
    moChup.khiLuu = async () => { const ds = (window.TT_ANH || []).map((d, i) => ({ ten: 'chup-' + (i + 1) + '.jpg', data: d })); window.TT_ANH = []; box.innerHTML = ''; ve(); await khiLuu(ds); };
    window.moCamera({ boxId, storeVar: 'TT_ANH', maxW: 2400, quality: 0.85, rong: 2560, cao: 1920 });
  }
  async function xemFile(id) {
    try {
      const j = await goi('tt_ct_tai', { id });
      const url = 'data:' + j.mime + ';base64,' + j.data;
      if (/^image\//.test(j.mime) && typeof window.openXemAnh === 'function') return window.openXemAnh([url], 0, { phongTo: true });
      xemPdf(url, j.ten);
    } catch (e) { baoLoi(e); }
  }
  function xemPdf(url, ten) {
    const b = new Blob([Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0))], { type: (/^data:([^;]+)/.exec(url) || [])[1] });
    const bu = URL.createObjectURL(b);
    const d = document.createElement('div'); d.className = 'mtt-pdf';
    d.innerHTML = `<div><a class="btn btn-ghost btn-sm" href="${bu}" download="${esc(ten)}">⬇️ Tải về</a><button type="button" class="btn btn-y btn-sm">✕ Đóng</button></div><iframe src="${bu}" title="${esc(ten)}"></iframe>`;
    const dong = () => { d.remove(); URL.revokeObjectURL(bu); LOP = LOP.filter(x => x !== d); };
    d.querySelector('button').onclick = () => { dong(); C.dongModalCoBack(); };
    d.dataset.ten = 'pdf'; d._dong = dong;
    document.body.appendChild(d); LOP.push(d); C.moModalCoBack();
  }

  /* ───────── tách PDF thành trang, kẹp chứng từ theo dòng (23/12/2026) ─────────
     Quản lý chi nhánh scan chung cả xấp phiếu vào 1 PDF. App vẽ từng trang ra ảnh ngay trên máy người dùng (pdf.js),
     giữ nguyên PDF gốc, rồi mỗi dòng chi phí chọn đúng những trang của nó. Một "mục" = một file hoặc một trang:
     { k, id (0 = chưa tải lên), ten, mime, data, nho, goc (k của PDF gốc), trang, soTrang, coNho, loai } */
  let KEP = null, PDF_TAI = null, SO_MUC = 0;
  const NHO = new Map(), ANH_LON = new Map(), TRANG_TOI_DA = 60;
  const laPdf = m => m.mime === 'application/pdf';
  const mucCT = f => ({ k: 's' + f.id, id: f.id, ten: f.ten, mime: f.mime, goc: f.gocId ? 's' + f.gocId : '', trang: f.trang || 0, soTrang: f.soTrang || 0, coNho: f.coNho, loai: f.loai, goDuoc: f.goDuoc, kep: f.kep || [] });
  const tenMuc = m => m.trang ? 'Trang ' + m.trang : m.ten;
  /** Mục chọn được để kẹp: từng trang, từng ảnh; PDF đã tách thì chọn theo trang, chưa tách thì kẹp nguyên file. */
  const mucChon = ds => { const coTrang = new Set(ds.map(m => m.goc).filter(Boolean)); return ds.filter(m => !coTrang.has(m.k)); };
  const mucThu = m => m.nho || NHO.get(m.id) ? `<img src="${m.nho || NHO.get(m.id)}" alt="${esc(tenMuc(m))}">` : m.coNho ? `<img data-nho="${m.id}" alt="${esc(tenMuc(m))}">` : laPdf(m) ? '📄' : '🖼';
  const anhTrang = (m, nhan, nhom, pn) => `<button type="button" class="th mtt-tr" data-act="xemMuc" data-k="${m.k}" data-nhom="${esc(nhom)}" title="Bấm để xem lớn">${mucThu(m)}${nhan ? `<span class="mtt-tr-d ${pn ? 'pn' : ''}">${esc(nhan)}</span>` : ''}<span class="mtt-tr-n">${esc(tenMuc(m))}</span></button>`;
  function tienTrinh(txt, phan) {
    let d = $('mttTien');
    if (!txt) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.id = 'mttTien'; d.className = 'mtt-tien'; d.setAttribute('role', 'status'); d.innerHTML = '<span></span><i></i>'; document.body.appendChild(d); }
    d.firstChild.textContent = txt; d.style.setProperty('--pt', Math.max(6, Math.round((phan || 0) * 100)) + '%');
  }
  const napPdf = () => window.pdfjsLib ? Promise.resolve() : (PDF_TAI = PDF_TAI || new Promise((ok, loi) => {
    const sc = document.createElement('script'); sc.src = 'mod/pdf/pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'mod/pdf/pdf.worker.min.js'; ok(); };
    sc.onerror = () => { PDF_TAI = null; sc.remove(); loi(new Error('MAT_MANG')); }; document.head.appendChild(sc);
  }));
  const thuNho = (nguon, w, h) => { const c = document.createElement('canvas'), tl = Math.min(1, 240 / w); c.width = Math.round(w * tl); c.height = Math.min(480, Math.round(h * tl)); c.getContext('2d').drawImage(nguon, 0, 0, w, c.height / tl, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); };
  const nhoCuaAnh = data => new Promise(ok => { const i = new Image(); i.onload = () => { try { ok(thuNho(i, i.naturalWidth, i.naturalHeight)); } catch (e) { ok(''); } }; i.onerror = () => ok(''); i.src = data; });
  const veLai = (nguon, x, y, w, h, tl = 1) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * tl)); c.height = Math.max(1, Math.round(h * tl)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(nguon, x, y, w, h, 0, 0, c.width, c.height); return c; };
  /** Cắt viền trắng quanh phần có chữ / hình. Bill nhỏ nằm giữa trang A4 nhờ đó hiện to và nét hơn mà file không nặng thêm. */
  function catLe(cv) {
    const w = 400, h = Math.max(1, Math.round(cv.height * w / cv.width)), n = document.createElement('canvas');
    n.width = w; n.height = h;
    const g = n.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, hang = new Uint16Array(h), cot = new Uint16Array(w);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] * 3 + d[i + 1] * 6 + d[i + 2] < 2350) { hang[y]++; cot[x]++; }
    const dau = a => a.findIndex(v => v >= 2), cuoi = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] >= 2) return i; return -1; };
    const x0 = dau(cot), y0 = dau(hang);
    if (x0 < 0 || y0 < 0) return cv;
    const tl = cv.width / w, l = Math.max(0, (x0 - 5) * tl), t = Math.max(0, (y0 - 5) * tl), r = Math.min(cv.width, (cuoi(cot) + 6) * tl), b = Math.min(cv.height, (cuoi(hang) + 6) * tl);
    return (r - l) * (b - t) > 0.92 * cv.width * cv.height ? cv : veLai(cv, l, t, r - l, b - t);
  }
  /** Vẽ một trang PDF ở độ phân giải cao (dienTich điểm ảnh cho cả trang) rồi cắt viền trắng. */
  async function veTrangPdf(doc, so, dienTich) {
    const pg = await doc.getPage(so), v0 = pg.getViewport({ scale: 1 });
    const v = pg.getViewport({ scale: Math.min(Math.sqrt(dienTich / (v0.width * v0.height)), 5000 / Math.max(v0.width, v0.height)) });
    const cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
    await pg.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: v, background: '#fff' }).promise;
    pg.cleanup();
    const c = catLe(cv);
    if (c !== cv) cv.width = cv.height = 1;
    return c;
  }
  const moPdf = data => window.pdfjsLib.getDocument({ data: Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)), isEvalSupported: false });
  /** Tách PDF: mỗi trang vẽ nét, cắt viền rồi lưu ở ~1,8 triệu điểm ảnh (A4 ≈ 1130×1600) để đỡ tốn chỗ.
     Cần đọc chữ nhỏ thì màn xem lớn vẽ lại từ PDF gốc (banNet), không phải lưu bản to lên máy chủ. */
  async function tachPdf(data, ten) {
    await napPdf();
    const viec = moPdf(data);
    const doc = await viec.promise, out = [];
    try {
      if (doc.numPages > TRANG_TOI_DA) return { soTrang: doc.numPages, trang: [] };
      for (let i = 1; i <= doc.numPages; i++) {
        tienTrinh('✂️ Đang tách ' + ten + ': trang ' + i + '/' + doc.numPages, i / doc.numPages);
        let c = await veTrangPdf(doc, i, 6e6);
        if (c.width * c.height > 1.8e6) c = veLai(c, 0, 0, c.width, c.height, Math.sqrt(1.8e6 / (c.width * c.height)));
        out.push({ trang: i, data: c.toDataURL('image/jpeg', 0.8), nho: thuNho(c, c.width, c.height) });
        c.width = c.height = 1;
      }
      return { soTrang: doc.numPages, trang: out };
    } finally { tienTrinh(''); viec.destroy(); }
  }
  const mucTrang = (g, kq) => kq.trang.map(t => ({ k: 'm' + (++SO_MUC), id: 0, ten: g.ten.replace(/\.pdf$/i, '') + ' · trang ' + t.trang, mime: 'image/jpeg', data: t.data, nho: t.nho, goc: g.k, trang: t.trang, soTrang: 0, loai: 'chung_tu' }));
  /** File người dùng chọn / chụp → danh sách mục; PDF thì kèm luôn các trang. */
  async function taoMuc(ds, tach = true) {
    const out = [];
    for (const f of ds) {
      const m = { k: 'm' + (++SO_MUC), id: 0, ten: f.ten, mime: (/^data:([^;]+)/.exec(f.data) || [])[1] || '', data: f.data, nho: '', goc: '', trang: 0, soTrang: 0, loai: 'chung_tu' };
      out.push(m);
      if (!laPdf(m)) { m.nho = await nhoCuaAnh(m.data); continue; }
      if (!tach) continue;
      try {
        const kq = await tachPdf(m.data, m.ten); m.soTrang = kq.soTrang;
        if (kq.trang.length) out.push(...mucTrang(m, kq)); else C.toast('PDF ' + kq.soTrang + ' trang, dài quá ' + TRANG_TOI_DA + ' trang nên giữ nguyên file, không tách.', 'bad');
      } catch (e) { C.toast('Không tách được "' + m.ten + '" (file khoá hoặc mạng yếu). Vẫn dùng được nguyên file.', 'bad'); }
    }
    return out;
  }
  /** Tải các mục chưa có trên máy chủ. File gốc trước, rồi tới trang (3 luồng). Trả số mục còn lỗi. */
  async function taiLenMuc(ma, ds, them = {}) {
    const cho = ds.filter(m => !m.id), tong = cho.length; let xong = 0, loi = 0, loiCuoi = null;
    const mot = async m => {
      const goc = m.goc && ds.find(x => x.k === m.goc);
      if (m.goc && !(goc && goc.id)) { loi++; return; }
      try {
        const j = await goi('tt_ct_them', Object.assign({ ma, loai: m.loai || 'chung_tu', ten: m.ten, data: m.data, nho: m.nho || undefined },
          m.goc ? { gocId: goc.id, trang: m.trang, soTrang: goc.soTrang } : { soTrang: m.soTrang || undefined }, m.goc ? {} : them));
        m.id = j.id; m.goDuoc = true; m.coNho = !!m.nho; if (m.nho) NHO.set(m.id, m.nho);
        if (!m.goc && j.trung && j.trung.length) C.toast('⚠️ File "' + m.ten + '" giống chứng từ ở phiếu ' + j.trung.join(', '), 'bad');
      } catch (e) { loi++; loiCuoi = e; }
      tienTrinh('⬆️ Đang tải chứng từ ' + (++xong) + '/' + tong, xong / tong);
    };
    try {
      if (tong) tienTrinh('⬆️ Đang tải chứng từ 0/' + tong, 0);
      for (const m of cho.filter(x => !x.goc)) await mot(m);
      const tr = cho.filter(x => x.goc);
      await Promise.all([0, 1, 2].map(async () => { while (tr.length) await mot(tr.shift()); }));
    } finally { tienTrinh(''); }
    if (loiCuoi) baoLoi(loiCuoi);
    return loi;
  }
  /** Điền ảnh nhỏ vào các ô đang hiện (mỗi ảnh chỉ tải một lần). */
  async function napNho() {
    const ma = CT ? CT.ma : SUA && SUA.ma, cho = [...document.querySelectorAll('.mtt-lop img[data-nho]')];
    if (!ma || !cho.length) return;
    const dien = () => document.querySelectorAll('.mtt-lop img[data-nho]').forEach(i => { const v = NHO.get(+i.dataset.nho); if (v) { i.src = v; i.removeAttribute('data-nho'); } });
    const ids = [...new Set(cho.map(i => +i.dataset.nho))].filter(id => !NHO.has(id));
    try { for (let i = 0; i < ids.length; i += 40) { const j = await goi('tt_ct_nho', { ma, ids: ids.slice(i, i + 40) }); for (const id in j.anh) NHO.set(+id, 'data:image/jpeg;base64,' + j.anh[id]); dien(); } } catch (e) {}   // thiếu ảnh nhỏ vẫn bấm xem được ảnh lớn
    dien();
  }
  async function anhLon(m) {
    if (m.data) return m.data;
    if (!ANH_LON.has(m.id)) { const j = await goi('tt_ct_tai', { id: m.id }); if (ANH_LON.size > 30) ANH_LON.delete(ANH_LON.keys().next().value); ANH_LON.set(m.id, 'data:' + j.mime + ';base64,' + j.data); }
    return ANH_LON.get(m.id);
  }
  const BAN_NET = new Map();
  /** Trang tách từ PDF: vẽ lại thật nét từ file gốc ngay trên máy người xem, không lưu thêm gì lên máy chủ. */
  async function banNet(m, ds) {
    if (!m.goc || !m.trang) return '';
    const khoa = m.id ? 's' + m.id : m.k;
    if (BAN_NET.has(khoa)) return BAN_NET.get(khoa);
    const g = ds.find(x => x.k === m.goc) || (SUA && SUA.files.find(x => x.k === m.goc));
    const data = g && g.data ? g.data : m.goc[0] === 's' ? await anhLon({ id: +m.goc.slice(1) }) : '';
    if (!/^data:application\/pdf/.test(data)) return '';
    await napPdf();
    const viec = moPdf(data);
    try {
      const c = await veTrangPdf(await viec.promise, m.trang, 9e6), u = c.toDataURL('image/jpeg', 0.9);
      c.width = c.height = 1;
      if (BAN_NET.size >= 6) BAN_NET.delete(BAN_NET.keys().next().value);
      BAN_NET.set(khoa, u);
      return u;
    } finally { viec.destroy(); }
  }
  /** Xem lớn một trang; vuốt qua lại trong cùng nhóm (các trang của một dòng, hoặc các trang chung). */
  async function xemMuc(k, ds) {
    const m = ds.find(x => x.k === k); if (!m) return;
    if (laPdf(m)) return m.data ? xemPdf(m.data, m.ten) : xemFile(m.id);
    const nhom = ds.filter(x => !laPdf(x)), url = nhom.map(x => x.nho || NHO.get(x.id) || ''), vt = nhom.indexOf(m);
    try { url[vt] = await anhLon(m); } catch (e) { return baoLoi(e); }
    window.openXemAnh(url, vt, { phongTo: true });
    const lamNet = async i => {   // lỗi thì vẫn còn ảnh đã lưu
      try { const u = await banNet(nhom[i], ds); return !u || window.capNhatAnhTai(url, i, u); } catch (e) { return true; }
    };
    const bao = t => { if (window.baoAnhXem) window.baoAnhXem(t); };
    if (m.goc) bao('🔎 Đang làm nét từ PDF gốc…');
    const con = await lamNet(vt);
    bao('');
    if (!con) return;
    for (let i = 0; i < nhom.length; i++) if (i !== vt) {
      try { if (!window.capNhatAnhTai(url, i, await anhLon(nhom[i]))) return; } catch (e) { continue; }
      if (i < 8 && !await lamNet(i)) return;
    }
  }

  /* Dòng nào kẹp trang nào — màn lập / sửa phiếu */
  const mucSua = k => SUA.files.find(m => m.k === k);
  const dongCo = k => SUA.dong.map((x, i) => (x.kep || []).includes(k) ? i + 1 : 0).filter(Boolean);
  function kepHtmlSua(x, i) {
    const ds = (x.kep || []).map(mucSua).filter(Boolean), thieu = !ds.length && x.loaiChungTu !== 'khong';
    return `<div class="mtt-kep ${thieu ? 'thieu' : ''}"><div class="mtt-kep-t">📎 Chứng từ của dòng này ${ds.length ? `<span class="mtt-pill" style="--mau:#15803D">${ds.length}</span>` : thieu ? '<span class="mtt-nho">chưa kẹp</span>' : ''}</div>
      ${ds.length ? `<div class="mtt-cho-anh">${ds.map(m => `<span class="mtt-kep-o">${anhTrang(m, '', 'd' + i)}<button type="button" class="mtt-tr-x" data-act="boKep" data-k="${m.k}" aria-label="Gỡ khỏi dòng">✕</button></span>`).join('')}</div>` : ''}
      <div class="mtt-kep-nut">${mucChon(SUA.files).length ? '<button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="kepMo">📄 Chọn trang</button>' : ''}<button type="button" class="btn btn-ghost btn-sm" data-act="kepChup">📷 Chụp</button><button type="button" class="btn btn-ghost btn-sm" data-act="kepAnh">🖼 Lấy từ máy</button></div>
      <div class="mtt-cho-anh" id="mttKepCam${i}"></div><div id="mttKepLuu${i}"></div></div>`;
  }
  function fileHtmlSua() {
    const goc = SUA.files.filter(m => !m.goc), chon = mucChon(SUA.files), chung = chon.filter(m => !dongCo(m.k).length).length;
    const pdf = goc.filter(laPdf);
    return `${pdf.length ? `<div class="mtt-file" style="margin-bottom:4px">${pdf.map(m => { const n = SUA.files.filter(x => x.goc === m.k).length; return `<span style="display:inline-flex;gap:2px"><button type="button" class="f" data-act="xemMuc" data-k="${m.k}" data-nhom="tat">📄 <span>${esc(m.ten)}</span>${n ? '<b>' + n + ' trang</b>' : ''}</button>${!n || n < m.soTrang ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tachSua" data-k="${m.k}">✂️ Tách trang</button>` : ''}${!m.id ? `<button type="button" class="btn btn-ghost btn-sm" data-act="boPend" data-k="${m.k}" aria-label="Bỏ file">✕</button>` : m.goDuoc ? `<button type="button" class="btn btn-ghost btn-sm" data-act="xoaCt" data-k="${m.k}" aria-label="Xoá file" title="Xoá file">✕</button>` : ''}</span>`; }).join('')}</div>` : ''}
      <div class="mtt-cho-anh">${chon.filter(m => !laPdf(m)).map(m => { const d = dongCo(m.k); return `<span class="mtt-kep-o">${anhTrang(m, d.length ? 'Dòng ' + d.join(', ') : '', 'tat')}${!m.id ? `<button type="button" class="mtt-tr-x" data-act="boPend" data-k="${m.k}" aria-label="Bỏ ảnh">✕</button>` : m.goDuoc ? `<button type="button" class="mtt-tr-x" data-act="xoaCt" data-k="${m.k}" aria-label="Xoá" title="Xoá">✕</button>` : ''}</span>`; }).join('') || (pdf.length ? '' : '<span class="mtt-nho">Chọn file PDF scan chung cả xấp phiếu, app tự tách thành từng trang. Sau đó ở mỗi dòng bên dưới bấm "Chọn trang" để kẹp đúng phiếu. Mỗi file ≤ 5 MB.</span>')}</div>
      ${chon.length ? `<div class="mtt-nho" style="margin-top:8px">${chung ? '📂 Còn <b>' + chung + '</b> trang / ảnh chưa kẹp vào dòng nào, sẽ để ở phần chứng từ chung.' : '✅ Mọi trang đã kẹp vào dòng.'}</div>` : ''}`;
  }
  /** Bỏ một file chưa tải lên (và các trang tách từ nó). */
  function boMuc(k) {
    const bo = new Set(SUA.files.filter(m => m.k === k || m.goc === k).map(m => m.k));
    SUA.files = SUA.files.filter(m => !bo.has(m.k)); SUA.dong.forEach(x => { x.kep = (x.kep || []).filter(y => !bo.has(y)); });
  }
  /** Trang duy nhất của một PDF thì xoá / bỏ cả file, không để lại vỏ file rỗng. */
  function mucXoa(k) {
    const m = mucSua(k), g = m && m.goc && mucSua(m.goc);
    return g && (g.soTrang || 1) <= 1 && SUA.files.filter(x => x.goc === g.k).length === 1 && (!m.id || g.goDuoc) ? g : m;
  }
  /** Xoá chứng từ đã tải lên khi đang sửa phiếu (máy chủ ẩn đi, vẫn giữ dấu vết trong lịch sử). */
  async function xoaCtSua(k) {
    const m = mucXoa(k); if (!m || !m.id) return;
    const bo = SUA.files.filter(x => x.k === m.k || x.goc === m.k), dong = [...new Set(bo.flatMap(x => dongCo(x.k)))].sort((a, b) => a - b);
    if (!await xacNhan('Xoá chứng từ', 'Xoá "' + tenMuc(m) + '" khỏi đề nghị?' + (dong.length ? ' Đang kẹp ở dòng ' + dong.join(', ') + '.' : ''), 'Xoá')) return;
    await goi('tt_ct_an', { id: m.id });
    const ids = new Set(bo.map(x => x.id));
    boMuc(m.k); SUA.dong.forEach(x => { x.kepCu = (x.kepCu || []).filter(id => !ids.has(id)); });
    veLaiSua(); C.toast('Đã xoá.', 'ok');
    if (lopTen('ct') && CT && CT.ma === SUA.ma) moChiTiet(CT.ma);
  }
  /** Màn chi tiết: xoá một trang chung (chưa kẹp) do chính mình tải lên. */
  async function xoaTrang(id) {
    let f = CT.chungTu.find(y => y.id === id); if (!f) return;
    const g = f.gocId && CT.chungTu.find(y => y.id === f.gocId);
    if (g && g.goDuoc && (g.soTrang || 1) <= 1) f = g;
    if (!await xacNhan('Xoá chứng từ', 'Xoá "' + (f.trang ? 'trang ' + f.trang + ' · ' : '') + f.ten + '" khỏi đề nghị?', 'Xoá')) return;
    await goi('tt_ct_an', { id: f.id });
    await sauThaoTac('Đã xoá.');
  }
  /** Thêm file vào phiếu đang lập; có dòng thì kẹp luôn. PDF nhiều trang: mở bảng chọn trang cho dòng đó. */
  async function themVaoSua(ds, i) {
    const s = SUA, moi = await taoMuc(ds);
    if (SUA !== s) return;
    s.files.push(...moi);
    if (i == null) return veLaiSua();
    const x = s.dong[i], chon = mucChon(moi), nhieu = chon.some(m => m.goc) && chon.length > 1;
    if (!nhieu) x.kep = [...new Set([...(x.kep || []), ...chon.map(m => m.k)])];
    veLaiSua();
    if (nhieu) moKepSua(i);
  }
  /** PDF đã có sẵn trong phiếu (tải lên trước khi có chức năng tách). */
  async function tachMuc(m, ds) {
    const data = await anhLon(m), kq = await tachPdf(data, m.ten);
    if (!kq.trang.length) { C.toast('PDF dài quá ' + TRANG_TOI_DA + ' trang nên không tách.', 'bad'); return []; }
    m.soTrang = kq.soTrang;
    const co = new Set(ds.filter(x => x.goc === m.k).map(x => x.trang));
    return mucTrang(m, kq).filter(x => !co.has(x.trang));
  }

  /* ───────── phiếu nhập MIS chờ kẹp (25/12/2026) ─────────
     Chạy song song: kế toán kho xuất PDF từ MIS đưa lên trước, đề nghị của chi nhánh tới thì kẹp đúng dòng.
     PDF MIS xuất thẳng có sẵn chữ nên đọc được ngay trên máy, không cần AI. File scan lại chỉ là ảnh → từ chối. */
  const PN_NHO = new Map();
  /** Đọc các ô chữ trên phiếu nhập: ghép chữ cùng hàng (theo toạ độ) rồi dò từng mục. */
  function phanTichPhieu(hang) {
    const tim = re => { for (const h of hang) { const m = re.exec(h); if (m) return m; } return null; };
    const so = [...new Set(hang.map(h => (/Số\s*phiếu\s*:?\s*([A-Z0-9]+\s*\/\s*\d+)/i.exec(h) || [])[1]).filter(Boolean).map(x => x.replace(/\s/g, '').toUpperCase()))];
    const ng = tim(/NGÀY\s*(\d{1,2})\s*THÁNG\s*(\d{1,2})\s*NĂM\s*(\d{4})/i), kho = tim(/(?:KHO|CCDC)-[A-Z0-9]+/i), ncc = tim(/(NCC\d*-\d+)(?:\s*-\s*(.*))?/);
    let tong = 0;
    for (const h of hang) { const m = /TỔNGCỘNG:?([\d.]+)(?:,\d+)?$/.exec(h.replace(/\s/g, '').toUpperCase()); if (m) tong = +m[1].replace(/\./g, ''); }
    return { soPhieu: so[0] || '', nhieu: so.length > 1, ngay: ng ? ng[3] + '-' + ng[2].padStart(2, '0') + '-' + ng[1].padStart(2, '0') : '',
      kho: kho ? kho[0].toUpperCase() : '', nccMa: ncc ? ncc[1] : '', nccTen: ncc ? (ncc[2] || '').trim() : '', tong };
  }
  async function docPhieuMis(data) {
    await napPdf();
    const viec = window.pdfjsLib.getDocument({ data: Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0)), isEvalSupported: false });
    try {
      const doc = await viec.promise, hang = []; let nho = '';
      for (let i = 1; i <= Math.min(doc.numPages, 20); i++) {
        const pg = await doc.getPage(i), o = [];
        for (const it of (await pg.getTextContent()).items) {
          if (!it.str) continue;
          const y = it.transform[5]; let h = o.find(z => Math.abs(z.y - y) < 3);
          if (!h) o.push(h = { y, o: [] });
          h.o.push([it.transform[4], it.str]);
        }
        o.sort((a, b) => b.y - a.y).forEach(h => hang.push(h.o.sort((a, b) => a[0] - b[0]).map(v => v[1]).join('').normalize('NFC')));
        if (i === 1) try {
          const v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 480 / v0.width }), cv = document.createElement('canvas');
          cv.width = Math.round(v.width); cv.height = Math.round(v.height);
          await pg.render({ canvasContext: cv.getContext('2d', { alpha: false }), viewport: v, background: '#fff' }).promise;
          nho = thuNho(cv, cv.width, cv.height);
        } catch (e) {}
      }
      return Object.assign(phanTichPhieu(hang), { nho });
    } finally { viec.destroy(); }
  }
  function chonPhieuMis() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/pdf'; inp.multiple = true; inp.id = 'mttPnFile'; inp.hidden = true;
    inp.onchange = () => { const ds = [...inp.files]; inp.remove(); if (ds.length) nhanPhieuMis(ds); };
    const cu = $('mttPnFile'); if (cu) cu.remove();
    document.body.appendChild(inp); inp.click();
  }
  async function nhanPhieuMis(files) {
    let moi = 0, daCo = 0; const loi = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        tienTrinh('📖 Đang đọc phiếu ' + (i + 1) + '/' + files.length, (i + 1) / files.length);
        try {
          if (f.size > 5 * 1024 * 1024) { loi.push([f.name, LOI.FILE_QUA_LON]); continue; }
          const data = await docFile(f), kq = await docPhieuMis(data);
          if (!kq.soPhieu) { loi.push([f.name, LOI.PN_KHONG_DOC_DUOC]); continue; }
          if (kq.nhieu) { loi.push([f.name, 'File có nhiều phiếu. Xuất mỗi phiếu một file.']); continue; }
          delete kq.nhieu;
          const j = await goi('tt_pn_tai', Object.assign({ ten: f.name, data }, kq));
          j.daCo ? daCo++ : moi++;
        } catch (e) { loi.push([f.name, e && e.name === 'InvalidPDFException' ? 'File không phải PDF hợp lệ.' : loiTxt(e)]); }
      }
    } finally { tienTrinh(''); }
    if (moi || daCo) C.toast('Đã nhận ' + moi + ' phiếu nhập' + (daCo ? ', ' + daCo + ' phiếu đã có từ trước' : '') + '.', 'ok');
    if (loi.length) moLop(`<div class="mtt-dau"><h4>⚠️ ${loi.length} file chưa nhận được</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px">${loi.map(l => `<div class="mtt-canh"><b>${esc(l[0])}</b><br>${esc(l[1])}</div>`).join('')}</div>`, 'pnloi');
    await taiDS(true);
  }
  const pnAnh = x => PN_NHO.has(x.id) ? `<img src="${PN_NHO.get(x.id)}" alt="">` : x.coNho ? `<img data-pnnho="${x.id}" alt="">` : '📄';
  async function napPnNho() {
    const o = [...document.querySelectorAll('img[data-pnnho]')], ids = [...new Set(o.map(i => +i.dataset.pnnho))].filter(id => !PN_NHO.has(id));
    const dien = () => document.querySelectorAll('img[data-pnnho]').forEach(i => { const v = PN_NHO.get(+i.dataset.pnnho); if (v) { i.src = v; i.removeAttribute('data-pnnho'); } });
    try { for (let i = 0; i < ids.length; i += 40) { const j = await goi('tt_pn_tai_ve', { ids: ids.slice(i, i + 40) }); for (const id in j.anh) if (j.anh[id]) PN_NHO.set(+id, 'data:image/jpeg;base64,' + j.anh[id]); dien(); } } catch (e) {}
    dien();
  }
  const pnMeta = x => [x.ngay ? dmy(x.ngay) : '', [x.nccMa, x.nccTen].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  const pnTim = (x, q) => !q || khoaTen([x.soPhieu, x.chiNhanhTen, x.nccMa, x.nccTen, x.kho, x.tong].join(' ')).includes(q);
  /** Phiếu chờ gom theo chi nhánh (suy từ mã kho trên phiếu): mỗi chi nhánh một thư mục; phiếu chưa rõ chi nhánh đứng đầu. */
  const PN_KV = new Map();   // thư mục người dùng đã tự mở / đóng ở thẻ "Phiếu nhập chờ"
  const tongPn = ds => ds.reduce((a, x) => a + x.tong, 0);
  function pnGom(ds) {
    const g = new Map();
    for (const x of ds) {
      const k = x.chiNhanhId || 'kho:' + (x.kho || '');
      if (!g.has(k)) g.set(k, { k, ro: !!x.chiNhanhId, ten: x.chiNhanhTen || 'Chưa rõ chi nhánh' + (x.kho ? ' (' + x.kho + ')' : ''), ds: [] });
      g.get(k).ds.push(x);
    }
    return [...g.values()].sort((a, b) => a.ro - b.ro || a.ten.localeCompare(b.ten, 'vi'));
  }
  const pnThuMuc = (g, mo, the) => `<div class="mtt-kv ${g.ro ? '' : 'chua'} ${mo ? 'mo' : ''}"><button type="button" class="mtt-kv-dau" data-act="pnKv" data-k="${esc(g.k)}" aria-expanded="${mo}"><span class="t">${mo ? '📂' : '📁'} <b>${esc(g.ten)}</b></span><span class="so"><i>${g.ds.length}</i> phiếu · ${tien(tongPn(g.ds))}</span></button>${mo ? `<div class="mtt-kv-ds">${g.ds.map(the).join('')}</div>` : ''}</div>`;
  function vePn() {
    const noi = $('mttNoi');
    if (!noi.querySelector('#mttPnQ')) noi.innerHTML = `<div class="mtt-pn-dau"><button type="button" class="btn btn-y" data-act="pnTai">📤 Tải PDF phiếu nhập từ MIS</button>
        <span class="mtt-nho">Chọn được nhiều file một lượt, mỗi file một phiếu. Xuất PDF thẳng từ MIS, không in ra scan lại. App tự đọc số phiếu, ngày, chi nhánh, nhà cung cấp và tổng tiền.</span></div>
      <div class="mtt-loc"><input id="mttPnQ" placeholder="Tìm số phiếu, chi nhánh, nhà cung cấp…" autocomplete="off" style="flex:1"></div><div id="mttPnDs"></div>`;
    vePnDs();
  }
  function vePnDs() {
    const q = khoaTen($('mttPnQ').value.trim()), ds = PN.filter(x => pnTim(x, q));
    const the = (x, i) => `<div class="mtt-pn ${x.dung ? 'xong' : ''}" data-pn="${x.id}" style="animation-delay:${Math.min(i, 12) * 25}ms">
      <button type="button" class="th" data-act="pnXem" data-id="${x.id}" aria-label="Xem phiếu ${esc(x.soPhieu)}">${pnAnh(x)}</button>
      <div class="gt"><div class="h1"><span class="ma">${esc(x.soPhieu)}</span><span class="mtt-pill" style="--mau:${x.chiNhanhId ? '#0E7490' : '#B45309'}">🏠 ${esc(x.chiNhanhTen || 'Chưa rõ chi nhánh' + (x.kho ? ' (' + x.kho + ')' : ''))}</span></div>
        <div class="nd">${esc(pnMeta(x))}</div><div class="mtt-nho">${esc(tn(x.tenNguoiTai))} · ${gio(x.taiLuc)}</div>
        ${x.daGhiO.length ? `<div class="mtt-pn-canh">⚠️ Số phiếu này đã ghi ở ${x.daGhiO.map(m => `<a href="#" data-mo2="${esc(m)}">${esc(m)}</a>`).join(', ')}</div>` : ''}
        ${x.dung ? `<div>✅ Đã kẹp ở <a href="#" data-mo2="${esc(x.dung.ma)}">${esc(x.dung.ma)}</a> dòng ${x.dung.stt}</div>` : ''}</div>
      <div class="ph"><b>${x.tong ? tien(x.tong) : '—'}</b>${x.dung ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-act="pnBo" data-id="${x.id}">✕ Bỏ</button>`}</div></div>`;
    const cho = ds.filter(x => !x.dung), xong = ds.filter(x => x.dung).slice(0, 30), gom = pnGom(cho);
    const mo = g => !!q || (PN_KV.has(g.k) ? PN_KV.get(g.k) : !g.ro || gom.length === 1);
    $('mttPnDs').innerHTML = (cho.length ? `<div class="mtt-pn-muc">⏳ Đang chờ kẹp <b>${cho.length}</b> phiếu · ${tien(tongPn(cho))} · ${gom.length} thư mục chi nhánh</div>${gom.map(g => pnThuMuc(g, mo(g), the)).join('')}`
      : `<div class="mtt-trong"><div class="big">📦</div>${q ? 'Không tìm thấy phiếu nào đang chờ.' : 'Chưa có phiếu nhập nào đang chờ.'}</div>`) +
      (xong.length ? `<div class="mtt-pn-muc">✅ Đã kẹp gần đây</div>${xong.map(the).join('')}` : '');
    napPnNho();
  }
  async function xemPn(id) {
    try { const j = await goi('tt_pn_tai_ve', { id }); xemPdf('data:' + j.mime + ';base64,' + j.data, j.ten); } catch (e) { baoLoi(e); }
  }
  /** Phiếu không thuộc kho của chi nhánh mà dòng nhập về → không kẹp được (máy chủ chặn). */
  const saiKho = x => x.khacCN || !x.chiNhanhId;
  /** Phần "phiếu đang chờ" trong bảng Chọn phiếu nhập của một dòng. */
  function pnTrongKep() {
    if (!KEP.pn) return '';
    const tai = `<div class="mtt-pn-tai"><button type="button" class="btn btn-y" data-act="kepThemTep">📤 Tải PDF phiếu MIS từ máy</button><span class="mtt-nho">Kẹp luôn vào dòng này, số phiếu tự điền.</span></div>`;
    if (!KEP.pnDs) return '<div class="mtt-nho">Đang tìm phiếu nhập đang chờ…</div>' + tai;
    const q = khoaTen((KEP.q || '').trim()), ds = KEP.pnDs.filter(x => pnTim(x, q));
    const dungCN = g => g.ro && !g.ds[0].khacCN ? 1 : 0;
    const o = x => { const on = KEP.pnChon.has(x.id); return `<div class="mtt-pn sm ${on ? 'on' : ''} ${saiKho(x) ? 'sai' : ''}" data-pn="${x.id}">
      <button type="button" class="th" data-act="pnXem" data-id="${x.id}" aria-label="Xem phiếu ${esc(x.soPhieu)}">${pnAnh(x)}<i>🔍</i></button>
      <button type="button" class="gt" data-act="pnTick" data-id="${x.id}" aria-pressed="${on}">
        <span class="h1"><span class="ma">${on ? '☑️' : saiKho(x) ? '⛔' : '⬜'} ${esc(x.soPhieu)}</span><b>${x.tong ? tien(x.tong) : '—'}</b></span>
        <span class="nd">${esc(pnMeta(x))}</span>
        <span class="h1">${saiKho(x) ? `<span class="mtt-pill" style="--mau:#DC3B40">⛔ Sai mã kho: ${esc(x.kho || 'không có')}${x.chiNhanhTen ? ' (' + esc(x.chiNhanhTen) + ')' : ''}</span>` : `<span class="mtt-pill" style="--mau:#15803D">✔ Đúng kho: ${esc(x.chiNhanhTen)}</span>`}${x.dungTien ? '<span class="mtt-pill" style="--mau:#15803D">✔ Đúng số tiền</span>' : ''}${x.daGhiO.length ? `<span class="mtt-pill" style="--mau:#DC3B40">Đã ghi ở ${esc(x.daGhiO.join(', '))}</span>` : ''}</span></button></div>`; };
    const gom = pnGom(ds).sort((a, b) => dungCN(b) - dungCN(a));   // thư mục đúng chi nhánh của dòng lên đầu
    const mo = g => !!q || (KEP.kv.has(g.k) ? KEP.kv.get(g.k) : !!dungCN(g) || !g.ro || gom.length === 1);
    return `<div class="mtt-kep-t">📥 Phiếu nhập MIS đang chờ <span class="mtt-pill" style="--mau:#C2410C">${KEP.pnDs.length}</span></div>
      ${KEP.pnDs.length > 5 ? `<div class="mtt-loc" style="margin:8px 0 0"><input data-pnq value="${esc(KEP.q || '')}" placeholder="Tìm số phiếu, chi nhánh, nhà cung cấp…" autocomplete="off" style="flex:1"></div>` : ''}
      ${tai}
      ${!q && KEP.pnDs.length && !gom.some(dungCN) ? '<div class="mtt-nho" style="margin-top:8px">Chưa có phiếu đang chờ đúng kho của chi nhánh này. Tải PDF phiếu từ máy, hoặc kiểm lại mã kho bên MIS.</div>' : ''}
      <div class="mtt-pn-ds">${gom.map(g => pnThuMuc(g, mo(g), o)).join('') || `<span class="mtt-nho">${KEP.pnDs.length ? 'Không tìm thấy.' : 'Chưa có phiếu nào đang chờ.'}</span>`}</div>
      <div class="mtt-kep-t" style="margin-top:14px">📄 Trang / file đã có trong đề nghị này</div>`;
  }
  /** Hỏi lại khi phiếu chọn lệch số tiền / trùng số phiếu. true = vẫn chọn. */
  function hoiLech(canhBao) {
    return new Promise(ok => {
      const txt = c => c.loai === 'tien' ? `Tổng phiếu nhập <b>${tien(c.tongPhieu)}</b> lệch với số tiền của dòng <b>${tien(c.soTienDong)}</b>.`
          : c.loai === 'so_phieu' ? `Số phiếu <b>${esc(c.soPhieu)}</b> đã ghi ở ${esc(c.ma)}. Coi chừng thanh toán hai lần.` : 'Không đọc được tổng tiền trên phiếu, hãy tự so với số tiền của dòng.';
      const d = moLop(`<div class="mtt-dau"><h4>⚠️ Kiểm tra lại</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
        <div class="mtt-than" style="padding-bottom:16px"><p style="font-weight:800;margin:0 0 10px">Có điểm lệch, kiểm tra kỹ lại?</p>
        ${canhBao.map(c => `<div class="mtt-canh">${txt(c)}</div>`).join('')}
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-y" id="mttChonLai">↩️ Chọn lại</button><button type="button" class="btn btn-ghost" id="mttVanChon">Vẫn chọn</button></div></div>`, 'lech');
      let xong = false;
      d.querySelector('#mttVanChon').onclick = () => { xong = true; dongDung(d); ok(true); };
      d.querySelector('#mttChonLai').onclick = () => { xong = true; dongDung(d); ok(false); };
      new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); if (!xong) ok(false); } }).observe(document.body, { childList: true });
    });
  }

  /* Bảng chọn trang (dùng chung cho màn lập phiếu và màn chi tiết) */
  function moKep(cau) { KEP = cau; moLop('', 'kep'); veKep(); }
  function veKep() {
    const l = lopTen('kep'); if (!l || !KEP) return;
    const ds = KEP.ds(), chon = mucChon(ds), tam = l.querySelector('.mtt-tam'), y = tam.scrollTop;
    const o = m => { const on = KEP.chon.has(m.k), noi = KEP.dongKhac(m); return `<div class="mtt-o"><button type="button" class="chon ${on ? 'on' : ''}" data-act="kepTick" data-k="${m.k}" aria-pressed="${on}"><span class="khung">${mucThu(m)}</span><span class="ten">${esc(tenMuc(m))}${noi ? ` <span class="mtt-nho">· ${esc(noi)}</span>` : ''}</span></button>${on ? '<span class="o-dau">✓</span>' : ''}<button type="button" class="o-xem" data-act="xemMuc" data-k="${m.k}" data-nhom="kep" aria-label="Xem lớn ${esc(tenMuc(m))}">🔍</button></div>`; };
    const nhom = [...new Set(chon.map(m => m.goc))].filter(Boolean).map(g => { const m = ds.find(x => x.k === g); return `<div class="mtt-kep-t">📄 ${esc(m ? m.ten : 'PDF')}</div><div class="mtt-luoi-tr">${chon.filter(x => x.goc === g).map(o).join('')}</div>`; }).join('');
    const le = chon.filter(m => !m.goc);
    tam.innerHTML = `<div class="mtt-dau"><h4>${KEP.pn ? '📦 Chọn phiếu nhập kho' : '📎 Kẹp chứng từ'} · Dòng ${KEP.stt}</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
      <div class="mtt-than"><div class="mtt-nho" style="margin-bottom:10px"><b>${esc(KEP.noiDung || 'Dòng chưa có nội dung')}</b><br>Bấm vào trang để chọn hoặc bỏ chọn, chọn được nhiều trang. Bấm 🔍 để xem rõ.</div>
      ${pnTrongKep()}${nhom}${le.length ? `${nhom ? '<div class="mtt-kep-t">🖼 Ảnh và file lẻ</div>' : ''}<div class="mtt-luoi-tr">${le.map(o).join('')}</div>` : ''}
      ${chon.length ? '' : KEP.pn ? '<div class="mtt-nho" style="margin:6px 0 10px">Đề nghị này chưa có trang nào.</div>' : '<div class="mtt-trong"><div class="big">🗂</div>Phiếu chưa có trang nào. Chụp ảnh hoặc lấy file từ máy.</div>'}
      <div class="mtt-kep-nut"><button type="button" class="btn btn-ghost btn-sm" data-act="kepThemChup">📷 Chụp thêm</button>${KEP.pn ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-act="kepThemTep">🖼 Lấy từ máy</button>'}</div>
      <div class="mtt-cho-anh" id="mttKepCamX"></div><div id="mttKepLuuX"></div>
      <div class="mtt-hanh"><button type="button" class="btn btn-ghost" data-act="dong">Thôi</button><button type="button" class="btn btn-ok" data-act="kepXong">✅ Kẹp ${KEP.pnChon && KEP.pnChon.size ? KEP.pnChon.size + ' phiếu' + (KEP.chon.size ? ' + ' + KEP.chon.size + ' trang' : '') : KEP.chon.size + ' trang'} vào dòng ${KEP.stt}</button></div></div>`;
    tam.scrollTop = y; napNho(); napPnNho();
  }
  function moKepSua(i) {
    const x = SUA.dong[i];
    moKep({ stt: i + 1, noiDung: x.noiDung, ds: () => SUA.files, chon: new Set(x.kep || []),
      dongKhac: m => { const d = dongCo(m.k).filter(n => n !== i + 1); return d.length ? 'Dòng ' + d.join(', ') : ''; },
      them: async ds => { const moi = await taoMuc(ds); SUA.files.push(...moi); return mucChon(moi); },
      xong: async chon => { x.kep = [...chon]; veLaiSua(); } });
  }
  /** Màn chi tiết: người lập, người đang ở bước của mình; pn = kế toán kho chọn trang làm phiếu nhập. */
  function moKepCT(dongId, pn) {
    const d = CT, x = d.dong.find(y => y.id === dongId), lk = pn ? 'phieu_nhap' : '';
    // Phiếu MIS đã kẹp cho dòng khác thì không hiện lại (một phiếu một dòng)
    const ds = d.chungTu.filter(f => !f.an && f.loai !== 'unc' && (pn || f.loai !== 'phieu_nhap') && (!f.pnId || (f.kep || []).some(k => k.dongId === dongId))).map(mucCT);
    const cu = new Set(ds.filter(m => m.kep.some(k => k.dongId === dongId && k.loai === lk)).map(m => m.k)), stt = id => (d.dong.find(y => y.id === id) || {}).stt;
    moKep({ stt: x.stt, noiDung: x.noiDung, pn, pnDs: null, pnChon: new Set(), kv: new Map(), ds: () => ds,
      taiPn: async () => { KEP.pnDs = (await goi('tt_pn_list', { ma: d.ma, dongId })).data || []; }, chon: new Set(cu),
      dongKhac: m => { const n = [...new Set((m.kep || []).filter(k => k.dongId !== dongId).map(k => stt(k.dongId)))].filter(Boolean); return n.length ? 'Dòng ' + n.join(', ') : ''; },
      them: async tep => {
        const moi = await taoMuc(tep, !pn);   // phiếu nhập xuất từ MIS: giữ nguyên file
        moi.forEach(m => { m.loai = pn ? 'phieu_nhap' : d.coTheSua || m.goc ? 'chung_tu' : 'khac'; m.kep = []; });
        await taiLenMuc(d.ma, moi, pn ? { dongIds: [dongId] } : {});
        const ok = moi.filter(m => m.id); ds.push(...ok);
        if (pn) ok.forEach(m => cu.add(m.k));   // đã kẹp ngay lúc tải lên
        return mucChon(ok);
      },
      xong: async chon => {
        const id = k => ds.find(m => m.k === k).id, them = [...chon].filter(k => !cu.has(k)).map(id), bo = [...cu].filter(k => !chon.has(k)).map(id);
        const cau = KEP, phieu = [...cau.pnChon];
        if (phieu.length) {   // phiếu trong kho chờ trước: còn hỏi lại được, chưa đổi gì
          try {
            try { await goi('tt_pn_kep', { ma: d.ma, dongId, ids: phieu }); }
            catch (e) {
              if (e.message !== 'CAN_XAC_NHAN') throw e;
              if (!await hoiLech(e.j.canhBao)) return false;
              await goi('tt_pn_kep', { ma: d.ma, dongId, ids: phieu, xacNhan: true });
            }
          } catch (e) {
            if (e.message !== 'PN_SAI_KHO') throw e;
            cau.pnChon.delete(e.j.id); veKep(); baoSaiKho(loiTxt(e)); return false;
          }
          cau.pnChon.clear();
        }
        if (them.length || bo.length) await goi('tt_ct_kep', { ma: d.ma, dongId, loai: lk, them, bo });
        await sauThaoTac(pn ? 'Đã chọn phiếu nhập cho dòng ' + x.stt + '.' : 'Đã kẹp chứng từ dòng ' + x.stt + '.');
      } });
    if (!pn) return;
    const cauPn = KEP;
    goi('tt_pn_list', { ma: d.ma, dongId }).then(j => { cauPn.pnDs = j.data || []; }).catch(e => { cauPn.pnDs = []; baoLoi(e); }).then(() => { if (KEP === cauPn) veKep(); });
  }
  /** "Lấy từ máy" khi chọn phiếu nhập: PDF xuất thẳng từ MIS đọc được số phiếu thì đưa vào kho phiếu chờ và chọn sẵn để
   *  kẹp luôn (máy chủ tự điền số phiếu). File khác (ảnh, bản scan) trả về để đính kèm như chứng từ thường. */
  async function phieuTuMay(cau, tep) {
    const khac = [], loi = [], loiKho = []; let moi = 0;
    try {
      for (let i = 0; i < tep.length; i++) {
        const f = tep[i];
        if (!/^data:application\/pdf/.test(f.data)) { khac.push(f); continue; }
        tienTrinh('📖 Đang đọc phiếu ' + (i + 1) + '/' + tep.length, (i + 1) / tep.length);
        let kq = null; try { kq = await docPhieuMis(f.data); } catch (e) {}
        if (!kq || !kq.soPhieu) { khac.push(f); continue; }
        if (kq.nhieu) { loi.push('"' + f.ten + '" có nhiều phiếu, hãy xuất mỗi phiếu một file.'); continue; }
        delete kq.nhieu;
        try { cau.pnChon.add((await goi('tt_pn_tai', Object.assign({ ten: f.ten, data: f.data }, kq))).id); moi++; }
        catch (e) { (LOI_KHO.includes(e.message) ? loiKho : loi).push('"' + f.ten + '": ' + loiTxt(e)); }
      }
    } finally { tienTrinh(''); }
    if (loi.length) C.toast(loi.join(' '), 'bad');
    if (loiKho.length) baoSaiKho(loiKho);
    return { khac, moi };
  }
  async function kepThem(tep) {
    const cau = KEP, mis = cau.pn ? await phieuTuMay(cau, tep) : { khac: tep, moi: 0 };
    if (KEP !== cau) return;
    if (mis.khac.length) {
      const moi = await cau.them(mis.khac);
      if (KEP !== cau) return;
      if (moi.length === 1 || !moi.some(m => m.goc)) moi.forEach(m => cau.chon.add(m.k));   // ảnh lẻ thì chọn luôn; PDF nhiều trang để người dùng chọn
      if (cau.pn && moi.length) C.toast('Không đọc được số phiếu từ file, nhớ nhập số phiếu vào ô của dòng.', 'bad');
    }
    if (!mis.moi) return veKep();
    await cau.taiPn(); veKep();
    if (await cau.xong(cau.chon) !== false && KEP === cau && LOP[LOP.length - 1] === lopTen('kep')) dongLop();
  }
  function kepHtmlCT(d, x) {
    const ds = d.chungTu || [], cua = lk => ds.filter(f => !f.an && (f.kep || []).some(k => k.dongId === x.id && k.loai === lk)).map(mucCT);
    const pn = cua('phieu_nhap'), ct = cua('').filter(m => !pn.some(p => p.id === m.id)), co = pn.length + ct.length;
    if (!co && (d.loai === 'tam_ung' || !d.kepDuoc && !(d.kepPnDuoc && x.luong === 'kho')) && x.loaiChungTu === 'khong') return '';
    // Nút ✕: chỗ chính mình kẹp, khi phiếu chưa sang người sau (máy chủ tính goDuoc)
    const oDong = (m, lk, anh) => (m.kep || []).some(k => k.dongId === x.id && k.loai === lk && k.goDuoc)
      ? `<span class="mtt-kep-o">${anh}<button type="button" class="mtt-tr-x" data-act="goCT" data-id="${x.id}" data-ct="${m.id}" data-lk="${lk}" aria-label="Gỡ khỏi dòng" title="Gỡ khỏi dòng">✕</button></span>` : anh;
    return `<div class="mtt-kep ${co || x.loaiChungTu === 'khong' ? '' : 'thieu'}"><div class="mtt-kep-t">📎 Chứng từ của dòng ${co ? `<span class="mtt-pill" style="--mau:#15803D">${co}</span>` : '<span class="mtt-nho">chưa kẹp riêng, xem ở phần Chứng từ bên dưới</span>'}</div>
      ${co ? `<div class="mtt-cho-anh">${ct.map(m => oDong(m, '', anhTrang(m, '', 'd' + x.id))).join('')}${pn.map(m => oDong(m, 'phieu_nhap', anhTrang(m, 'Nhập kho', 'd' + x.id, true))).join('')}</div>` : ''}
      ${d.kepDuoc || (d.kepPnDuoc && x.luong === 'kho') ? `<div class="mtt-kep-nut">${d.kepDuoc ? `<button type="button" class="btn btn-ghost btn-sm" data-act="kepCT" data-id="${x.id}">📄 Kẹp chứng từ</button>` : ''}${d.kepPnDuoc && x.luong === 'kho' ? `<button type="button" class="btn btn-sm" style="background:#C2410C;color:#fff" data-act="kepPN" data-id="${x.id}">📦 Chọn phiếu nhập</button>` : ''}</div>` : ''}</div>`;
  }
  /** Gỡ chứng từ mình vừa kẹp. File do chính mình tải lên và không còn dùng ở đâu thì bỏ khỏi đề nghị luôn. */
  async function goKep(dongId, ctId, lk) {
    const d = CT, x = d.dong.find(y => y.id === dongId), f = d.chungTu.find(y => y.id === ctId); if (!x || !f) return;
    const xoa = f.goDuoc && !f.gocId && !f.pnId && (f.kep || []).length === 1 && !d.chungTu.some(p => p.gocId === f.id && (p.kep || []).length);
    const ten = f.trang ? 'trang ' + f.trang : f.ten;
    if (!await xacNhan('Gỡ chứng từ', 'Gỡ "' + ten + '" khỏi dòng ' + x.stt + '?' + (f.pnId ? ' Phiếu nhập sẽ về lại kho phiếu chờ.' : xoa ? ' File này do bạn tải lên nên sẽ bỏ khỏi đề nghị.' : ''), 'Gỡ')) return;
    await goi('tt_ct_kep', { ma: d.ma, dongId, loai: lk, bo: [ctId] });
    if (xoa) await goi('tt_ct_an', { id: ctId });
    await sauThaoTac('Đã gỡ khỏi dòng ' + x.stt + '.');
  }
  function xacNhan(tieuDe, cau, nut) {
    return new Promise(ok => {
      const d = moLop(`<div class="mtt-dau"><h4>${esc(tieuDe)}</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
        <div class="mtt-than" style="padding-bottom:16px"><p style="margin:0 0 12px">${esc(cau)}</p>
        <div style="display:flex;gap:8px"><button type="button" class="btn btn-y" id="mttDongY">${esc(nut)}</button><button type="button" class="btn btn-ghost" data-act="dong">Thôi</button></div></div>`, 'hoi');
      let xong = false;
      d.querySelector('#mttDongY').onclick = () => { xong = true; dongDung(d); ok(true); };
      new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); if (!xong) ok(false); } }).observe(document.body, { childList: true });
    });
  }
  /** Danh sách trang để vuốt qua lại khi xem lớn. */
  function nhomXem(nhom) {
    if (nhom === 'kep') return KEP ? KEP.ds() : [];
    if (SUA && lopTen('sua')) return nhom === 'tat' ? SUA.files : (SUA.dong[+nhom.slice(1)].kep || []).map(mucSua).filter(Boolean);
    if (!CT) return [];
    const ds = CT.chungTu.filter(f => !f.an);
    return (nhom === 'chung' ? ds.filter(f => f.gocId && !(f.kep || []).length) : ds.filter(f => (f.kep || []).some(k => k.dongId === +nhom.slice(1)))).map(mucCT);
  }

  /* Nhà cung cấp riêng của chi nhánh: MIS ghi tên chi nhánh ở cột địa chỉ (vd KHAC-BIA-4 · HÙNG VƯƠNG) */
  const khoaCN = v => ' ' + khoaTen(v).replace(/y/g, 'i').replace(/\bmot\b/g, '1') + ' ';
  function nccCuaCN(cnId) {
    const cn = cnId && cnId !== 'VP' ? khoaCN(tenCN(cnId)) : '';
    if (!cn.trim()) return [];
    return (DM.ncc || []).filter(n => n.hoatDong && khoaCN(n.diaChi).trim().length >= 4 && cn.includes(khoaCN(n.diaChi)));
  }

  /* ───────── thao tác trên phiếu ───────── */
  function hoi(tieuDe, goiY, batBuoc, them = '', traChon = false) {   // ô nhập lý do trong app (không dùng prompt() — WebView APK không có)
    return new Promise(ok => {
      const d = moLop(`<div class="mtt-dau"><h4>${esc(tieuDe)}</h4><button type="button" data-act="dong">✕</button></div>
        <div class="mtt-than" style="padding-bottom:16px">${them}<label class="mtt-truong">${esc(goiY)}<textarea id="mttHoi" rows="3" maxlength="400"></textarea></label>
        <div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn btn-y" id="mttHoiOk">Xác nhận</button><button type="button" class="btn btn-ghost" data-act="dong">Thôi</button></div></div>`, 'hoi');
      let xong = false;
      const t = d.querySelector('#mttHoi'); setTimeout(() => t.focus(), 50);
      d.querySelector('#mttHoiOk').onclick = () => { const v = t.value.trim(); if (batBuoc && !v) return C.toast('Nhập lý do.', 'bad'); xong = true; const c = d.querySelector('[name="mttVe"]:checked'); dongDung(d); ok(traChon ? { chu: v, chon: c ? c.value : '' } : v); };
      new MutationObserver((_, o) => { if (!d.isConnected) { o.disconnect(); if (!xong) ok(null); } }).observe(document.body, { childList: true });
    });
  }
  async function lamRoi(fn, nutEl) {
    if (nutEl) nutEl.disabled = true;
    try { await fn(); }
    catch (e) { baoLoi(e); if (['BAD_STATE', 'DA_DOI_BUOC'].includes(e.message) && CT) moChiTiet(CT.ma); }
    finally { if (nutEl && nutEl.isConnected) nutEl.disabled = false; }
  }
  const coTrung = t => !!t && !!(t.hoaDon.length || t.file.length || (t.kyPhi || []).length);
  async function sauThaoTac(tb) { if (tb) C.toast(tb, 'ok'); if (CT) await moChiTiet(CT.ma); taiDS(true); }

  /* ───────── lập / sửa phiếu ───────── */
  const dongMoi = () => ({ id: 0, kep: [], kepCu: [], noiDung: '', luong: '', hangMucMa: '', nccMa: '', tenTrenChungTu: '', loaiChungTu: 'hddt', soHoaDon: '', ngayChungTu: '', soTien: '', soTienChungTu: '', soPhieuNhap: '', maSuCo: '', noiNhan: '' });
  /* ── chọn ngân hàng theo danh mục mã ngân hàng ACB (chuyển khác ngân hàng cần "Mã ngân hàng" = mã chi nhánh NH) ── */
  let NH = null, NH_TAI = null;
  function napNH() {
    if (NH) return Promise.resolve(NH);
    if (!NH_TAI) NH_TAI = fetch('mod/ngan-hang.json?v=' + encodeURIComponent((document.querySelector('meta[name="bmb-phien-ban"]') || {}).content || '')).then(r => r.json()).then(j => { NH = j; return j; }).catch(() => { NH_TAI = null; return { nh: [] }; });
    return NH_TAI;
  }
  const nhChuan = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'D').toUpperCase().trim();
  const laAcb = t => /\(ACB\)|(^|[^A-Z])ACB([^A-Z]|$)|A CHAU/.test(nhChuan(t));
  const nhNhom = t => NH && NH.nh.find(n => n[0] === String(t || '').trim());
  const nhCnTen = x => x[1] + ' · ' + x[2];
  function nhTenMa(maNh) { if (!NH || !maNh) return ''; for (const n of NH.nh) { const x = n[1].find(y => y[0] === String(maNh)); if (x) return nhCnTen(x); } return ''; }
  /** Ô chọn ngân hàng: tên ngân hàng (gợi ý theo danh mục, gõ tay vẫn được) + chi nhánh NH (ra mã ngân hàng). `k` = khoá nhận dạng trong form. */
  function nhHtml(k, nganHang, maNh, batBuoc) {
    const nhom = nhNhom(nganHang), acb = laAcb(nganHang);
    return `<div class="mtt-nh" data-nhk="${k}" style="display:contents">
      <label class="mtt-truong">Ngân hàng ${batBuoc ? '*' : ''}<input data-nh="${k}" list="mttNhDl" value="${esc(nganHang || '')}" maxlength="80" placeholder="Gõ tên: ACB, VCB, BIDV…" autocomplete="off"></label>
      <label class="mtt-truong">Chi nhánh ngân hàng ${acb ? '<small class="mtt-nho">(ACB: không cần)</small>' : '<small class="mtt-nho">(để lập lệnh khác ngân hàng)</small>'}
        <input data-nhcn="${k}" list="mttNhCnDl_${k}" value="${esc(nhTenMa(maNh))}" placeholder="${nhom ? 'Gõ tỉnh hoặc tên chi nhánh…' : 'Chọn ngân hàng trong danh sách trước'}" autocomplete="off" ${acb || !nhom ? 'disabled' : ''}>
        <input type="hidden" data-manh="${k}" value="${esc(maNh || '')}"></label>
      <datalist id="mttNhCnDl_${k}">${nhom ? nhom[1].map(x => `<option value="${esc(nhCnTen(x))}">`).join('') : ''}</datalist></div>`;
  }
  const nhDl = () => NH ? `<datalist id="mttNhDl">${NH.nh.map(n => `<option value="${esc(n[0])}">`).join('')}</datalist>` : '';
  /** change trên ô ngân hàng / chi nhánh NH → cập nhật mã ngân hàng ẩn. Trả {k, nganHang, maNh} hoặc null. */
  function nhDoi(t) {
    const k = t.dataset.nh || t.dataset.nhcn; if (!k) return null;
    const box = t.closest('[data-nhk]'), oNh = box.querySelector('[data-nh]'), oCn = box.querySelector('[data-nhcn]'), oMa = box.querySelector('[data-manh]');
    if (t.dataset.nh != null) {
      const nhom = nhNhom(oNh.value);
      oMa.value = ''; oCn.value = '';
      oCn.disabled = !nhom || laAcb(oNh.value);
      oCn.placeholder = nhom ? 'Gõ tỉnh hoặc tên chi nhánh…' : 'Chọn ngân hàng trong danh sách trước';
      box.querySelector('datalist').innerHTML = nhom ? nhom[1].map(x => `<option value="${esc(nhCnTen(x))}">`).join('') : '';
    } else {
      const nhom = nhNhom(oNh.value), x = nhom && nhom[1].find(y => nhCnTen(y) === oCn.value.trim());
      oMa.value = x ? x[0] : '';
      if (oCn.value.trim() && !x) { oCn.value = ''; C.toast('Chọn chi nhánh trong danh sách gợi ý.', 'bad'); }
    }
    return { k, nganHang: oNh.value.trim(), maNh: oMa.value };
  }

  /* ───────── QR kiểm tra tài khoản (VietQR / chuyển nhanh Napas 247, 16/12) ─────────
     Chỉ để người nhập tự kiểm: quét bằng app ngân hàng, app hiện TÊN CHỦ TÀI KHOẢN → đối chiếu với tên đã điền. Không có số tiền.
     Mã QR vẽ ngay trên máy (không gọi dịch vụ ngoài) nên số tài khoản không rời khỏi trình duyệt. Mã ngân hàng theo danh sách BIN Napas. */
  const NH_BIN = [
    [/\bACB\b|A CHAU/, '970416'], [/HDBANK|HD BANK|PHAT TRIEN TP/, '970437'], [/SAIGON ?BANK|SAI GON CONG THUONG|\bSGB\b/, '970400'],
    [/VIETINBANK|^NH CONG THUONG|\bICB\b/, '970415'], [/BIDV|DAU TU VA PHAT TRIEN/, '970418'], [/VCBNEO|CBBANK|MOT THANH VIEN NGOAI THUONG/, '970444'],
    [/\bVCB\b|VIETCOMBANK|NGOAI THUONG/, '970436'], [/AGRIBANK|NONG NGHIEP/, '970405'], [/TECHCOMBANK|KY THUONG|\bTCB\b/, '970407'],
    [/SACOMBANK|SAI GON THUONG TIN|\bSTB\b/, '970403'], [/EXIMBANK|XUAT NHAP KHAU/, '970431'], [/ABBANK|AN BINH/, '970425'], [/VIKKI/, '963311'],
    [/\bMSB\b|HANG HAI|MARITIME/, '970426'], [/\bOCB\b|PHUONG DONG/, '970448'], [/\bMBV\b|VIET NAM HIEN DAI|OCEANBANK/, '970414'],
    [/\(MB\)|QUAN DOI|MB BANK|^MB$|MBBANK/, '970422'], [/\bVIB\b/, '970441'], [/\bSHB\b|SAI GON - HA NOI|SAI GON HA NOI/, '970443'],
    [/STANDARD CHARTERED/, '970410'], [/\bSCB\b|\(SCB\)/, '970429'], [/PG ?BANK|THINH VUONG VA PHAT TRIEN/, '970430'],
    [/VPBANK|\bVPB\b|VIET NAM THINH VUONG/, '970432'], [/VIETABANK|VIET A\b/, '970427'], [/VIETBANK|VIET NAM THUONG TIN/, '970433'],
    [/BAC A\b|BACABANK/, '970409'], [/BAN VIET|VIET CAPITAL|BVBANK/, '970454'], [/BAO VIET/, '970438'], [/PVCOMBANK|DAI CHUNG/, '970412'],
    [/GP\.? ?BANK|DAU KHI TOAN CAU/, '970408'], [/SEA ?BANK|DONG NAM A/, '970440'], [/KIEN ?LONG|\bKLB\b/, '970452'],
    [/LPBANK|LOC PHAT/, '970449'], [/NAM A\b|NAMABANK/, '970428'], [/\bNCB\b|QUOC DAN/, '970419'], [/TPBANK|TIEN PHONG/, '970423'],
    [/DONG A BANK|DONGABANK/, '970406'], [/HONG LEONG/, '970442'], [/WOORI/, '970457'], [/PUBLIC BANK/, '970439'], [/SHINHAN/, '970424'],
    [/INDOVINA/, '970434'], [/UNITED OVERSEAS|\bUOB\b/, '970458'], [/CIMB/, '422589'], [/\bDBS\b/, '796500'], [/HSBC/, '458761'],
    [/HOP TAC|CO-?OP ?BANK/, '970446'], [/CHINH SACH XA HOI|\bVBSP\b/, '999888'], [/KASIKORN/, '668888'], [/BNP PARIBAS/, '963666'],
    [/CITI ?BANK/, '533948'], [/CATHAY/, '168999'], [/BANK OF CHINA \(HONG KONG\)/, '963688']
  ];
  const nhBin = t => { const c = nhChuan(t); for (const [re, bin] of NH_BIN) if (re.test(c)) return bin; return ''; };
  function crc16(str) { let c = 0xFFFF; for (let i = 0; i < str.length; i++) { c ^= str.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
  /** Chuỗi VietQR theo chuẩn EMVCo: ngân hàng thụ hưởng + số tài khoản, dịch vụ QRIBFTTA (chuyển nhanh đến tài khoản).
   *  Có `tien` / `nd` thì app ngân hàng điền sẵn số tiền và nội dung chuyển khoản. */
  function vietQrChuoi(bin, stk, tien, nd) {
    const f = (id, v) => id + String(v.length).padStart(2, '0') + v;
    const nh = f('00', 'A000000727') + f('01', f('00', bin) + f('01', stk)) + f('02', 'QRIBFTTA');
    const st = '000201' + (tien > 0 ? '010212' : '010211') + f('38', nh) + '5303704' + (tien > 0 ? f('54', String(Math.round(tien))) : '') + '5802VN'
      + (nd ? f('62', f('08', nhChuan(nd).replace(/[^A-Z0-9 -]/g, '').slice(0, 25))) : '') + '6304';
    return st + crc16(st);
  }
  let QR_TAI = null;
  const napQR = () => window.qrcode ? Promise.resolve() : (QR_TAI = QR_TAI || new Promise((ok, loi) => {
    const sc = document.createElement('script'); sc.src = 'dg/qrcode.js?v=' + encodeURIComponent((document.querySelector('meta[name="bmb-phien-ban"]') || {}).content || '');
    sc.onload = () => ok(); sc.onerror = () => { QR_TAI = null; loi(new Error('QR_LIB')); }; document.head.appendChild(sc);
  }));
  async function moQR(nganHang, stk, ten) {
    await napNH();
    const so = String(stk || '').replace(/[\s.\-]/g, ''), bin = nhBin(nganHang);
    let thanThan;
    if (!String(nganHang || '').trim()) thanThan = '<div class="mtt-trong">Chưa chọn ngân hàng. Chọn ngân hàng rồi bấm lại.</div>';
    else if (!/^[0-9A-Za-z]{4,19}$/.test(so)) thanThan = '<div class="mtt-trong">' + (/[•*]/.test(so) ? 'Số tài khoản đang bị ẩn (chỉ hiện vài số cuối). Nhập lại đủ số để tạo QR.' : 'Chưa có số tài khoản hợp lệ (4–19 ký tự chữ/số, không dấu). Nhập số tài khoản rồi bấm lại.') + '</div>';
    else if (!bin) thanThan = '<div class="mtt-trong">Ngân hàng này chưa hỗ trợ QR kiểm tra (QR chỉ dùng cho ngân hàng trong mạng chuyển nhanh Napas). Hãy kiểm tra số tài khoản bằng cách khác.</div>';
    else {
      try { await napQR(); } catch (e) { return C.toast('Không tải được thư viện QR. Thử lại.', 'bad'); }
      const q = window.qrcode(0, 'M'); q.addData(vietQrChuoi(bin, so.toUpperCase())); q.make();
      thanThan = `<div class="mtt-qr"><img alt="QR kiểm tra tài khoản" src="${q.createDataURL(6, 10)}">
        <div style="margin:8px 0;font-size:14px"><b>${esc(nganHang)}</b><br>Số tài khoản: <b>${esc(so)}</b>${ten ? '<br>Chủ tài khoản đã điền: <b>' + esc(ten) + '</b>' : ''}</div>
        <ol class="mtt-nho" style="text-align:left;margin:6px 0 0;padding-left:20px;line-height:1.5"><li>Mở app ngân hàng của bạn, chọn <b>Quét QR</b>.</li><li>Quét mã này: app sẽ hiện <b>tên chủ tài khoản</b> thật.</li>
          <li>So với tên đã điền${ten ? ' (' + esc(ten) + ')' : ''}. <b>Khớp</b> là nhập đúng; <b>lệch</b> thì quay lại sửa số tài khoản hoặc ngân hàng.</li><li>Không cần chuyển tiền, thoát ra là xong. Mã này không có số tiền.</li></ol></div>`;
    }
    moLop(`<div class="mtt-dau"><h4>📷 QR kiểm tra tài khoản</h4><button type="button" data-act="dong">✕</button></div><div class="mtt-than" style="padding-bottom:16px">${thanThan}</div>`, 'qr');
  }
  /* ───────── QR nộp lại tiền tạm ứng dư: sẵn tài khoản công ty, số tiền, nội dung ───────── */
  let QR_ANH = null;   // ảnh vừa vẽ, để lưu hoặc chia sẻ ngay trong một lần bấm
  async function moQRNop(tienNop, ma) {
    const c = DM.caiDat || {};
    await napNH();
    const so = String(c.tt_ct_tk || '').replace(/[\s.\-]/g, ''), bin = nhBin(c.tt_ct_nh), nd = 'HOAN UNG ' + ma;
    if (!/^[0-9A-Za-z]{4,19}$/.test(so) || !bin) return C.toast('Chưa tạo được mã QR: kế toán trưởng kiểm tra lại số tài khoản công ty trong Cài đặt.', 'bad');
    try { await napQR(); } catch (e) { return C.toast('Không tải được thư viện QR. Thử lại.', 'bad'); }
    const q = window.qrcode(0, 'M'); q.addData(vietQrChuoi(bin, so.toUpperCase(), tienNop, nd)); q.make();
    // một ảnh có đủ mã và chữ: lưu về hay gửi qua Zalo vẫn biết chuyển cho ai, bao nhiêu
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), rong = 720, n = q.getModuleCount(), o = Math.floor(600 / n), le = Math.floor((rong - o * n) / 2);
    cv.width = rong; cv.height = 80 + o * n + 96 + (tienNop > 0 ? 52 : 0) + (c.tt_ct_ten ? 42 : 0) + 34;
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.textAlign = 'center';
    const chu = (t, y, co, mau, dam) => { x.fillStyle = mau; let k = co; do x.font = (dam ? '700 ' : '') + k-- + 'px system-ui, sans-serif'; while (k > 14 && x.measureText(t).width > rong - 40); x.fillText(t, rong / 2, y); };
    chu('Nộp lại tiền tạm ứng', 56, 40, '#4B1272', true);
    x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(le + k * o, 80 + r * o, o, o);
    let y = 80 + o * n + 56;
    if (tienNop > 0) { chu(tien(tienNop), y, 52, '#C2410C', true); y += 52; }
    chu(c.tt_ct_nh + ' · ' + so, y, 38, '#111', true); y += 44;
    if (c.tt_ct_ten) { chu(c.tt_ct_ten, y, 28, '#111'); y += 42; }
    chu('Nội dung: ' + nd, y, 30, '#111', true);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    QR_ANH = { blob, ten: 'QR-' + nd.replace(/ /g, '-') + '.png' };
    let chiaSe = false;
    try { chiaSe = !!navigator.canShare && navigator.canShare({ files: [new File([blob], QR_ANH.ten, { type: 'image/png' })] }); } catch (e) { /* máy không hỗ trợ */ }
    moLop(`<div class="mtt-dau"><h4>🏦 Chuyển lại tiền tạm ứng</h4><button type="button" data-act="dong">✕</button></div><div class="mtt-than" style="padding-bottom:16px">
      <div class="mtt-qr mtt-qr-nop"><img alt="QR chuyển lại tiền" src="${cv.toDataURL('image/png')}"></div>
      <div class="mtt-qr-nut">${chiaSe ? '<button type="button" class="btn btn-y" data-act="qrChiaSe">📤 Gửi sang app khác</button>' : ''}
        <button type="button" class="btn ${chiaSe ? 'btn-ghost' : 'btn-y'}" data-act="qrLuu">💾 Lưu ảnh QR</button></div>
      <ol class="mtt-nho" style="margin:12px 0 0;padding-left:20px;line-height:1.7"><li>Chuyển bằng chính điện thoại này: bấm <b>Lưu ảnh QR</b>, mở app ngân hàng, chọn <b>Quét QR</b> rồi chọn ảnh vừa lưu.</li>
        <li>Hoặc lấy điện thoại khác quét mã trên màn hình.</li><li>Kiểm tra tên người nhận, số tiền và nội dung trước khi bấm chuyển.</li></ol></div>`, 'qrnop');
  }
  function qrLuu() {
    if (!QR_ANH) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(QR_ANH.blob); a.download = QR_ANH.ten;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    C.toast('Đã lưu ảnh QR. Mở app ngân hàng, Quét QR, chọn ảnh này.', 'ok');
  }
  async function qrChiaSe() {
    if (!QR_ANH) return;
    try { await navigator.share({ files: [new File([QR_ANH.blob], QR_ANH.ten, { type: 'image/png' })] }); }
    catch (e) { if (e && e.name !== 'AbortError') qrLuu(); }   // không chia sẻ được thì lưu ảnh
  }
  /** Nút trong form: đọc ngân hàng / số tài khoản / tên chủ trong cùng khung đang mở. */
  function qrTuForm(nut) {
    const sc = nut.closest('[data-ntk]') || nut.closest('.mtt-tam') || document;
    const v = sel => { const e = sc.querySelector(sel); return e ? e.value.trim() : ''; };
    return moQR(v('[data-nh]'), v('[data-f="nhanStk"], #mttNStk, [data-n="soTk"]'), v('[data-f="nhanTen"], #mttNChu, [data-n="chuTk"]'));
  }
  const nutQR = (nh, stk, ten) => /^[0-9A-Za-z]{4,19}$/.test(String(stk || '').replace(/[\s.\-]/g, '')) && nh
    ? ` <button type="button" class="btn btn-ghost btn-sm" data-act="qrXem" data-nh="${esc(nh)}" data-stk="${esc(stk)}" data-ten="${esc(ten || '')}" title="QR kiểm tra tài khoản">📷 QR</button>` : '';
  const nutQRForm = '<button type="button" class="btn btn-ghost btn-sm" data-act="qrForm" style="grid-column:1/-1;justify-self:start">📷 Tạo QR kiểm tra</button>';
  function cnTao(bp) {
    if (bp === 'phong_ban') return [{ id: 'VP', ten: 'Văn phòng' }];   // chi phí của phòng ban, chi nhánh hưởng ghi ở từng dòng
    const tt = bp === 'truc_tiep', q = DM.quyen[tt ? 'TT' : 'TAO']; const ds = C.chiNhanh() || [];
    if (!q) return [];
    const ra = q === 'TATCA' ? ds : ds.filter(c => (q || []).includes(c.id));
    return tt ? [{ id: 'VP', ten: 'Văn phòng' }, ...ra] : ra;   // trực tiếp: chi nhánh chịu chi phí hoặc Văn phòng
  }
  /** Trang người lập đã kẹp cho dòng (không gồm phiếu nhập do kế toán kho chọn). */
  const kepCuaDong = (d, id) => { const k = (d.chungTu || []).filter(f => !f.an && !['phieu_nhap', 'unc'].includes(f.loai) && (f.kep || []).some(y => y.dongId === id && !y.loai)).map(f => 's' + f.id); return { kep: k, kepCu: k.map(x => +x.slice(1)) }; };
  /** Phiếu mới điền sẵn tài khoản nhận tiền của lần gần nhất (trước đây máy chủ điền nhưng ô trống trên form ghi đè mất). */
  function tkCuaToi() {
    const p = DS.filter(x => x.nguoiTao === DM.toi && x.nhanStk).sort((a, b) => String(b.taoLuc).localeCompare(String(a.taoLuc)))[0] || {};
    return { nhanTen: p.nhanTen || '', nhanNganHang: p.nhanNganHang || '', nhanMaNh: p.nhanMaNh || '', nhanStk: p.nhanStk || '' };
  }
  function moSua(d, them) {
    const bpMoi = bpDau(), cn = cnTao(bpMoi);
    SUA = d ? { ma: d.ma, loai: d.loai, muaNcc: !!d.muaNcc, boPhan: d.boPhan, bgdDuyet: d.bgdDuyet || '', chiNhanhId: d.chiNhanhId, gap: !!d.gap, lyDoGap: d.lyDoGap || '', noiDung: d.noiDung, hanThanhToan: d.hanThanhToan, nhanTen: d.nhanTen, nhanNganHang: d.nhanNganHang, nhanMaNh: d.nhanMaNh || '', nhanStk: d.nhanStk,
      dong: d.dong.map(x => Object.assign({}, x, { soTienChungTu: x.soTienChungTu == null ? '' : x.soTienChungTu }, kepCuaDong(d, x.id))),
      files: (d.chungTu || []).filter(f => !f.an && !['phieu_nhap', 'unc'].includes(f.loai)).map(mucCT),
      // phiếu hoàn tiền đã lưu: giữ đúng khoản ứng đã tích; loại khác chuyển sang hoàn tiền thì tích sẵn như phiếu mới
      ung: d.loai === 'hoan_tien' ? (d.ung || []).map(u => u.ma) : undefined }
      : { ma: '', loai: bpMoi === 'mua_hang' ? 'tra_ncc' : 'hoan_tien', muaNcc: bpMoi === 'mua_hang', boPhan: bpMoi, bgdDuyet: '', chiNhanhId: cn.length === 1 ? cn[0].id : '', gap: false, lyDoGap: '', noiDung: '', hanThanhToan: '', ...tkCuaToi(), dong: [dongMoi()], files: [] };
    if (them) Object.assign(SUA, them);   // mở từ nút "quyết toán khoản này"
    SUA.goc = dauSua(SUA);
    const cu = lopTen('sua');
    if (!NH) napNH().then(() => veLaiSua());
    if (cu) cu.querySelector('.mtt-tam').innerHTML = htmlSua(); else moLop(htmlSua(), 'sua');
    tinhTong(); napNho(); napUng();
  }
  /* ── tạm ứng ── khoản còn trừ được của chính người lập; phiếu này quyết toán khoản nào thì tích khoản đó */
  async function napUng() {
    const s = SUA; if (!s) return;
    try { s.ungCo = (await goi('tt_ung_list', { che: 'chon', ma: s.ma })).data; } catch (e) { return; }   // máy chủ cũ chưa có tạm ứng
    if (s.ung === undefined) s.ung = [];   // không tích sẵn: khoản chi không liên quan tới tiền ứng thì thanh toán như thường
    s.ung = s.ung.filter(ma => s.ungCo.some(u => u.ma === ma));
    if (SUA === s) veUngSua();
  }
  function ungSuaHtml(s) {
    if (s.loai !== 'hoan_tien' || !s.ungCo || !s.ungCo.length) return '';
    return `<div class="mtt-box mtt-ung" data-hd="tt-tru-ung"><h5>➖ Quyết toán tiền đã tạm ứng</h5><div class="mtt-nho" style="margin-bottom:6px">Bạn đang giữ tiền tạm ứng. Phiếu này chi từ khoản nào thì <b>tích khoản đó</b>. Không liên quan thì để trống.</div>
      ${s.ungCo.map(u => `<label class="mtt-ung-o"><input type="checkbox" data-ung="${esc(u.ma)}" ${(s.ung || []).includes(u.ma) ? 'checked' : ''}> <span><b>${esc(u.ma)}</b> · chi ngày ${dmy(u.ngayChi)}<small>${esc(u.noiDung)}</small></span><b class="st">${tien(u.conChon)}</b></label>`).join('')}
      <div id="mttConLai"></div></div>`;
  }
  /** Tài khoản công ty nhận tiền tạm ứng nộp lại, kèm nội dung chuyển khoản để kế toán dò. tienNop = 0: khoản chưa dùng tới, chưa biết số. */
  function noiNop(tienNop, ma, soTienQr) {
    const c = DM.caiDat || {};
    return `<div class="mtt-nop"><div class="mtt-nho">🏦 ${tienNop ? 'Chuyển lại <b>' + tien(tienNop) + '</b>' : 'Tiền không dùng tới thì chuyển lại'} vào tài khoản công ty:</div>
      ${c.tt_ct_tk ? `<div class="mtt-nop-so">${esc(c.tt_ct_nh)} · <b>${esc(c.tt_ct_tk)}</b></div>${c.tt_ct_ten ? '<div>' + esc(c.tt_ct_ten) + '</div>' : ''}` : '<div class="mtt-nop-so">' + esc(c.tt_ct_nh || 'ACB') + ' · hỏi kế toán số tài khoản</div>'}
      <div>Nội dung chuyển khoản: <b>HOAN UNG ${esc(ma)}</b></div>
      ${c.tt_ct_tk && nhBin(c.tt_ct_nh) ? `<button type="button" class="btn btn-y" style="width:100%;margin-top:8px" data-act="qrNop" data-tien="${tienNop || soTienQr || 0}" data-ma="${esc(ma)}">📷 Mã QR để chuyển</button>` : ''}</div>`;
  }
  /** Dòng kết quả sau khi trừ: còn được nhận / phải nộp lại / vừa đủ. */
  const ketQuaTru = (tong, tru, toi) => tong - tru > 0 ? `<div class="mtt-kq nhan"><span>${toi ? 'Bạn còn được nhận' : 'Công ty còn chi'}</span><b>${tien(tong - tru)}</b></div>`
    : tong - tru < 0 ? `<div class="mtt-kq nop"><span>${toi ? 'Bạn phải nộp lại kế toán' : 'Người lập phải nộp lại'}</span><b>${tien(tru - tong)}</b></div>`
      : '<div class="mtt-kq du"><span>Vừa đủ, không phải chuyển thêm tiền</span><b>0đ</b></div>';
  function veUngSua() { const o = $('mttUng'); if (o) { o.innerHTML = ungSuaHtml(SUA); tinhTong(); } }
  /** Bộ phận chọn được: phiếu mua tập trung (văn phòng) không đổi qua lại với Vận hành/QC; phiếu mới tuỳ quyền. */
  function bpChon(s) {
    if (s.ma) return ['mua_hang', 'truc_tiep', 'phong_ban'].includes(s.boPhan) ? [s.boPhan] : ['van_hanh', 'qc'];
    return [...(coQ('TAO') ? ['van_hanh', 'qc'] : []), ...(coQ('MUA') ? ['mua_hang'] : []), ...(coQ('PB') ? ['phong_ban'] : []), ...(coQ('TT') ? ['truc_tiep'] : [])];
  }
  /** 3 kiểu mua (BMB 25/12): mua lẻ · mua từ NCC đã trả trước · mua từ NCC còn nợ. Bộ phận Mua hàng chỉ mua từ NCC. */
  const kieuMua = s => s.loai === 'tam_ung' ? 'ung' : s.loai === 'tra_ncc' ? 'no' : s.muaNcc ? 'tra' : 'le';
  const KIEU_MUA = [['le', '🧾 Mua lẻ, hoàn tiền cho tôi', 'Mua ngoài (hàng hoặc dịch vụ), tôi đã trả tiền'],
    ['tra', '💵 Mua từ nhà cung cấp, tôi đã trả', 'Xin hoàn lại tiền cho tôi'],
    ['no', '🏪 Mua từ nhà cung cấp, còn nợ', 'Công ty chuyển thẳng cho nhà cung cấp'],
    ['ung', '💰 Xin tạm ứng', 'Chưa mua: nhận tiền trước, mua xong làm thanh toán để trừ']];
  /** Phiếu còn nợ: công ty chuyển thẳng cho nhà cung cấp → hiện tài khoản của từng NCC trên phiếu; NCC chưa có thì điền tại đây. */
  const duTk = n => !!(n.soTk && n.nganHang && n.chuTk);
  function tkNccHtml(s) {
    const ds = dsNccDong(s).map(ma => (DM.ncc || []).find(n => n.ma === ma)).filter(Boolean);
    const suaDuoc = coQ('MUA') || coQ('DM');   // sửa số đã có: Mua hàng và người giữ danh mục (28/12)
    const o = n => {
      const v = (s.nccTk || {})[n.ma] || {};
      if (duTk(n) && !v.sua) return `<div class="mtt-ntk"><b>🏪 ${esc(n.ten)}</b><div>${esc(n.nganHang || '—')} · ${esc(n.soTk)}${n.chuTk ? ' · ' + esc(n.chuTk) : ''}</div>${suaDuoc
        ? `<button type="button" class="btn btn-ghost btn-sm" data-act="suaNtk" data-ma="${esc(n.ma)}" style="margin-top:6px">✏️ Sửa số tài khoản</button>` : '<div class="mtt-nho">Sai số thì nhờ Mua hàng hoặc kế toán sửa.</div>'}</div>`;
      return `<div class="mtt-ntk" data-ntk="${esc(n.ma)}"><b>🏪 ${esc(n.ten)}</b> <span class="mtt-nho">${duTk(n) ? 'đang sửa, số hiện tại ' + esc(n.soTk) : n.soTk ? 'thiếu ' + (n.chuTk ? 'ngân hàng' : 'tên chủ tài khoản') + ', nhập lại cho đủ' : 'chưa có số tài khoản'}</span>${duTk(n)
        ? ` <button type="button" class="btn btn-ghost btn-sm" data-act="boNtk" data-ma="${esc(n.ma)}">Bỏ sửa</button>` : ''}<div class="mtt-hai" style="margin-top:6px">
        ${nhHtml('ntk_' + n.ma, v.nganHang, v.maNh)}
        <label class="mtt-truong">Số tài khoản *<input data-o="soTk" data-n="soTk" value="${esc(v.soTk || '')}" maxlength="30" inputmode="numeric"></label>
        <label class="mtt-truong">Chủ tài khoản *<input data-o="chuTk" data-n="chuTk" value="${esc(v.chuTk || '')}" maxlength="80" placeholder="Đúng tên ngân hàng"></label>${nutQRForm}</div></div>`;
    };
    return `<div class="mtt-box"><h5>🏦 Tài khoản nhà cung cấp</h5>${ds.length ? ds.map(o).join('') + (ds.some(n => !duTk(n)) ? '<div class="mtt-nho" style="margin-top:8px">Nhập một lần, lần sau tự có. Đủ ngân hàng, số và tên chủ tài khoản mới gửi duyệt được.</div>' : '')
      : '<div class="mtt-nho">Chọn nhà cung cấp ở dòng bên dưới, tài khoản sẽ hiện ở đây.</div>'}</div>`;
  }
  const ghiTkNcc = (ma, o) => { const t = SUA.nccTk || (SUA.nccTk = {}); Object.assign(t[ma] || (t[ma] = {}), o); };
  const dsNccDong = s => [...new Set(s.dong.map(d => d.nccMa).filter(Boolean))];
  // Chỉ vẽ lại khi danh sách nhà cung cấp trên phiếu đổi — không thì người đang bấm vào ô số tài khoản bị mất con trỏ
  const veTkNcc = () => { const o = $('mttTkNcc'), k = dsNccDong(SUA).join(); if (o && o.dataset.ds !== k) { o.dataset.ds = k; o.innerHTML = tkNccHtml(SUA); } };
  function htmlSua() {
    const s = SUA; if (s.boPhan === 'mua_hang' && s.loai !== 'tam_ung') s.muaNcc = true;
    const ung = s.loai === 'tam_ung';
    const tt = s.boPhan === 'truc_tiep', kieu = kieuMua(s), cn = cnTao(s.boPhan), cuaCN = nccCuaCN(s.chiNhanhId);
    const themHm = !tt && (coQ('DM') || coQ('MUA'));   // thêm hạng mục mới ngay trên phiếu   // nhà cung cấp riêng của chi nhánh đứng đầu danh sách
    const noiDl = '<datalist id="mttNoiNhanDl"><option value="Kho tổng"></option>' + (C.chiNhanh() || []).map(c => `<option value="${esc(c.ten)}"></option>`).join('') + '</datalist>';
    const nccDl = noiDl + '<datalist id="mttNccDl">' + [...new Set([...cuaCN, ...(DM.ncc || []).filter(n => n.hoatDong)])].map(n => `<option value="${esc(nccNhan(n))}"></option>`).join('') + '</datalist>';
    const hmOpt = v => `<option value="">${tt ? '— Chọn hạng mục được giao —' : '— Hạng mục (không bắt buộc) —'}</option>` + (DM.hangMuc || []).filter(h => h.ma === v || (h.hoatDong && (!tt || (DM.hmGiao || []).includes(h.ma)))).map(h => `<option value="${esc(h.ma)}" data-tim="${esc(h.ma + ' ' + (h.maKeToan || ''))}" ${h.ma === v ? 'selected' : ''}>${esc(h.ten)}</option>`).join('');
    const ctOpt = v => Object.entries(DM.loaiChungTu).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const dongHtml = s.dong.map((x, i) => ung ? `<div class="mtt-sd" data-i="${i}" data-hd="tt-dong">
      <div class="so"><b>Khoản ${i + 1}</b>${s.dong.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-act="xoaDong" aria-label="Xoá dòng">🗑</button>' : ''}</div>
      <div class="mtt-hai">
        <label class="mtt-truong" style="grid-column:1/-1">Ứng để làm gì *<input data-k="noiDung" value="${esc(x.noiDung)}" maxlength="300" placeholder="vd: Mua đèn LED thay cho phòng 5, 6, 7"></label>
        <label class="mtt-truong">Số tiền xin ứng *<input data-k="soTien" inputmode="numeric" value="${x.soTien === '' ? '' : (Number(x.soTien) || 0).toLocaleString('vi-VN')}" placeholder="0"></label>
        <label class="mtt-truong">Hạng mục${tt ? ' *' : ''}<select data-tim data-k="hangMucMa">${hmOpt(x.hangMucMa)}</select></label>
      </div></div>` : `<div class="mtt-sd" data-i="${i}" data-hd="tt-dong">
      <div class="so"><b>Dòng ${i + 1}</b><div class="mtt-seg ${x.luong ? '' : 'can'}" data-hd="tt-luong" style="flex:1;max-width:330px"><button type="button" data-luong="dichvu" class="${x.luong === 'dichvu' ? 'on' : ''}">🔧 Dịch vụ</button><button type="button" data-luong="kho" class="${x.luong === 'kho' ? 'on' : ''}">📦 Hàng nhập kho</button></div>
        ${s.dong.length > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-act="xoaDong" aria-label="Xoá dòng">🗑</button>' : ''}</div>
      <div class="mtt-hai">
        <label class="mtt-truong" style="grid-column:1/-1">Nội dung *<input data-k="noiDung" value="${esc(x.noiDung)}" maxlength="300" placeholder="vd: Mua 2 bóng đèn LED phòng 5"></label>
        <label class="mtt-truong">Số tiền đề nghị *<input data-k="soTien" inputmode="numeric" value="${x.soTien === '' ? '' : (Number(x.soTien) || 0).toLocaleString('vi-VN')}" placeholder="0"></label>
        <label class="mtt-truong">Số tiền trên chứng từ<input data-k="soTienChungTu" inputmode="numeric" value="${x.soTienChungTu === '' || x.soTienChungTu == null ? '' : Number(x.soTienChungTu).toLocaleString('vi-VN')}" placeholder="nếu làm tròn"></label>
        <label class="mtt-truong mtt-c3">Nhà cung cấp ${kieu !== 'le' ? '*' : ''}<span style="display:flex;gap:6px"><input data-k="nccTim" list="mttNccDl" autocomplete="off" value="${esc(x.nccMa ? nccNhanMa(x.nccMa) : '')}" placeholder="Gõ tên hoặc mã MIS để tìm…" style="flex:1;min-width:0"><button type="button" class="btn btn-ghost btn-sm" data-act="nccNhanh" data-i="${i}" title="Thêm nhà cung cấp mới">➕ Mới</button></span>${cuaCN.length && !x.nccMa ? `<span class="mtt-goi-ncc">Của chi nhánh: ${cuaCN.slice(0, 4).map(n => `<button type="button" class="mtt-uq-chip" data-act="nccGoi" data-ma="${esc(n.ma)}">${esc(nccNhan(n))}</button>`).join('')}</span>` : ''}</label>
        <label class="mtt-truong mtt-c3">Hạng mục${tt ? ' *' : ''}<span style="display:flex;gap:6px"><select data-tim data-k="hangMucMa" style="flex:1;min-width:0">${hmOpt(x.hangMucMa)}</select>${themHm ? `<button type="button" class="btn btn-ghost btn-sm" data-act="hmNhanh" data-i="${i}">➕ Mới</button>` : ''}</span></label>
        <label class="mtt-truong">Loại chứng từ<select data-k="loaiChungTu">${ctOpt(x.loaiChungTu)}</select></label>
        <label class="mtt-truong">Số hoá đơn / chứng từ<input data-k="soHoaDon" value="${esc(x.soHoaDon)}" maxlength="40"></label>
        <label class="mtt-truong">Ngày chứng từ<input data-k="ngayChungTu" type="date" value="${esc(x.ngayChungTu)}"></label>
        ${s.boPhan === 'mua_hang' || s.boPhan === 'phong_ban' ? `<label class="mtt-truong">${s.boPhan === 'mua_hang' ? 'Nơi nhận hàng / chi nhánh chịu chi phí' : 'Chi nhánh chịu chi phí (nếu có)'}<input data-k="noiNhan" list="mttNoiNhanDl" value="${esc(x.noiNhan)}" maxlength="80" placeholder="${s.boPhan === 'mua_hang' ? 'Kho tổng hoặc tên chi nhánh' : 'Chi cho phòng mình thì để trống'}"></label>` : ''}
        <label class="mtt-truong">Mã sự cố bảo trì (nếu có)<input data-k="maSuCo" value="${esc(x.maSuCo)}" maxlength="20"></label>
      </div>${x.luong ? '' : '<div class="mtt-nho" style="margin-top:8px;color:var(--warn)">Chọn <b>Hàng nhập kho</b> nếu hàng đã vào kho chi nhánh (bia, nước, vật tư), chọn <b>Dịch vụ</b> nếu là công sửa, phí, đồ không qua kho.</div>'}${kepHtmlSua(x, i)}${x.kiem === 'tra_ve' ? `<div class="mtt-canh" style="margin:8px 0 0">❌ Kế toán ghi: ${esc(x.kiemGhiChu || 'sai / thiếu')}</div>` : ''}</div>`).join('');
    return nccDl + nhDl() + `<div class="mtt-dau"><h4>${s.ma ? '✏️ Sửa ' + esc(s.ma) : ung ? '💰 Xin tạm ứng' : '➕ Lập đề nghị thanh toán'}</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
      <div class="mtt-than">
        <div class="mtt-loai" data-hd="tt-kieu">${KIEU_MUA.filter(k => k[0] !== 'le' || s.boPhan !== 'mua_hang').map(k => `<button type="button" data-kieumua="${k[0]}" aria-pressed="${kieu === k[0]}" class="${kieu === k[0] ? 'on' : ''}"><b>${k[1]}</b><small>${k[2]}</small></button>`).join('')}</div>
        ${kieu !== 'le' && !ung ? `<div class="mtt-nho mtt-ai-lap">🤝 Ai đặt hàng thì người đó lập phiếu${s.boPhan === 'mua_hang' ? ', chi nhánh không lập lại.' : '. Hàng do bộ phận Mua hàng đặt thì chi nhánh không lập nữa.'}</div>` : ''}
        <div class="mtt-box" data-hd="tt-chung"><div class="mtt-hai">
          ${s.boPhan === 'mua_hang' ? `<div class="mtt-truong">Chi nhánh<b style="padding:9px 0">🛒 Văn phòng (mua tập trung)</b></div>` : cn.length > 1 && !s.ma ? `<label class="mtt-truong">${tt ? 'Chi nhánh chịu chi phí' : 'Chi nhánh'} *<select data-f="chiNhanhId"><option value="">— Chọn —</option>${cn.map(c => `<option value="${esc(c.id)}" ${c.id === s.chiNhanhId ? 'selected' : ''}>${esc(c.ten)}</option>`).join('')}</select></label>` : `<div class="mtt-truong">Chi nhánh<b style="padding:9px 0">${esc(tenCN(s.chiNhanhId) || '—')}</b></div>`}
          ${bpChon(s).length > 1 ? `<label class="mtt-truong">Bộ phận<select data-f="boPhan">${bpChon(s).map(k => `<option value="${k}" ${k === s.boPhan ? 'selected' : ''}>${esc(DM.boPhan[k])}</option>`).join('')}</select></label>` : `<div class="mtt-truong">Bộ phận<b style="padding:9px 0">${esc(DM.boPhan[s.boPhan] || '')}</b></div>`}
          ${s.boPhan === 'phong_ban' ? '<div class="mtt-nho" style="grid-column:1/-1">🏢 Trưởng bộ phận của bạn duyệt nhu cầu trước, sau đó tới kế toán.</div>' : ''}
          ${tt ? `<label class="mtt-truong" style="grid-column:1/-1">Ban Giám đốc đã duyệt (nếu có)<input data-f="bgdDuyet" value="${esc(s.bgdDuyet || '')}" maxlength="300" placeholder="Ai duyệt, ngày nào. Khoản cố định hằng tháng thì để trống."><span class="mtt-nho">Có ảnh tin nhắn duyệt thì kẹp thêm ở ô Chứng từ.</span></label>` : ''}
          <label class="mtt-gap-o"><input type="checkbox" data-f="gap" ${s.gap ? 'checked' : ''}> ⚡ Chi gấp (ngoài lịch Thứ 5, Tổng Giám đốc duyệt)</label>
          ${s.gap ? `<label class="mtt-truong" style="grid-column:1/-1">Lý do gấp *<input data-f="lyDoGap" value="${esc(s.lyDoGap)}" maxlength="300" placeholder="vd: phòng VIP hỏng lạnh, tối nay có khách đặt"></label>` : ''}
          <label class="mtt-truong" style="grid-column:1/-1">Nội dung chung<input data-f="noiDung" value="${esc(s.noiDung)}" maxlength="300" placeholder="vd: Chi phí sửa chữa tuần 2 tháng 12"></label>
          <label class="mtt-truong">Hạn thanh toán<input data-f="hanThanhToan" type="date" value="${esc(s.hanThanhToan)}"></label>
        </div></div>
        ${s.loai !== 'tra_ncc' ? `<div class="mtt-box" data-hd="tt-tk"><h5>🏦 Tài khoản nhận tiền ${ung ? 'ứng' : 'hoàn'}</h5><div class="mtt-hai">
          <label class="mtt-truong">Tên chủ tài khoản *<input data-f="nhanTen" value="${esc(s.nhanTen)}" maxlength="80"></label>
          ${nhHtml('sua', s.nhanNganHang, s.nhanMaNh, true)}
          <label class="mtt-truong">Số tài khoản *<input data-f="nhanStk" value="${esc(s.nhanStk)}" maxlength="30" inputmode="numeric"></label>${nutQRForm}</div>
          <div class="mtt-nho" style="margin-top:6px">Lần sau app tự điền lại tài khoản này.</div></div>` : `<div id="mttTkNcc" data-hd="tt-tk" data-ds="${esc(dsNccDong(s).join())}">${tkNccHtml(s)}</div>`}
        <div class="mtt-box" data-hd="tt-ct"><h5>📎 ${ung ? 'Báo giá, ảnh tin nhắn (không bắt buộc)' : 'Chứng từ của phiếu'} <button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="suaThemFile">📄 Chọn PDF / ảnh</button><button type="button" class="btn btn-ghost btn-sm" data-act="suaChup">📷 Chụp</button></h5>
          ${fileHtmlSua()}
          <div class="mtt-cho-anh" id="mttSuaCamBox"></div><div id="mttSuaCamLuu"></div></div>
        <div class="mtt-tong"><span>${ung ? 'Tổng xin ứng' : 'Tổng đề nghị'}</span><b id="mttTong">0đ</b></div>
        <div id="mttUng">${ungSuaHtml(s)}</div>
        ${dongHtml}
        <button type="button" class="btn btn-ghost" data-act="themDong" data-hd="tt-them-dong" style="width:100%;margin-bottom:12px">➕ Thêm dòng</button>
        <div class="mtt-hanh"><button type="button" class="btn btn-ghost" data-act="luuNhap">💾 Lưu nháp</button><button type="button" class="btn btn-y" data-act="luuGui" data-hd="tt-gui">📤 Lưu và gửi duyệt</button></div>
      </div>`;
  }
  function tinhTong() { if (!SUA) return; const t = SUA.dong.reduce((a, d) => a + soTien(d.soTien), 0); const el = $('mttTong'); if (el) el.textContent = tien(t);
    const kq = $('mttConLai'); if (!kq) return; const tru = (SUA.ungCo || []).filter(u => (SUA.ung || []).includes(u.ma)).reduce((a, u) => a + u.conChon, 0);
    kq.innerHTML = tru ? ketQuaTru(t, tru, true) : ''; }
  function veLaiSua() { const l = lopTen('sua'); if (!l) return; const tam = l.querySelector('.mtt-tam'), y = tam.scrollTop; tam.innerHTML = htmlSua(); tam.scrollTop = y; tinhTong(); napNho(); }
  function themHmNhanh(i) {
    const d = moLop(`<div class="mtt-dau"><h4>➕ Hạng mục mới</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-hai">
      <label class="mtt-truong" style="grid-column:1/-1">Tên hạng mục *<input id="mttHTen" maxlength="80"></label>
      <label class="mtt-truong">Loại hàng<select id="mttHLuong">${Object.entries(DM.luong).map(([k, t]) => `<option value="${k}" ${k === ((SUA && SUA.dong[i] && SUA.dong[i].luong) || 'dichvu') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="mtt-truong">Mã phí bên MIS<input id="mttHMa" maxlength="40" autocomplete="off" placeholder="Để trống nếu chưa biết"></label></div>
      <div class="mtt-nho" style="margin:8px 0">Tìm trong danh sách trước, chưa có mới thêm. Mã phí chưa biết thì kế toán bổ sung sau.</div>
      <button type="button" class="btn btn-y" id="mttHOk">Lưu hạng mục</button></div>`, 'hm');
    d.querySelector('#mttHOk').onclick = () => lamRoi(async () => {
      const g = id => d.querySelector(id).value.trim();
      const j = await goi('tt_hm_luu', { ten: g('#mttHTen'), luongGoiY: g('#mttHLuong'), maKeToan: g('#mttHMa') });
      await taiDM(); dongDung(d);
      if (SUA && SUA.dong[i]) SUA.dong[i].hangMucMa = j.ma;
      veLaiSua(); C.toast('Đã thêm hạng mục ' + j.ma, 'ok');
    }, d.querySelector('#mttHOk'));
  }
  async function themNccNhanh(i) {
    await napNH();
    const d = moLop(nhDl() + `<div class="mtt-dau"><h4>➕ Nhà cung cấp mới</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-hai">
      <label class="mtt-truong" style="grid-column:1/-1">Tên nhà cung cấp *<input id="mttNTen" maxlength="120"></label>
      <label class="mtt-truong">Mã số thuế<input id="mttNMst" maxlength="20" inputmode="numeric"></label>
      <label class="mtt-truong">Số điện thoại<input id="mttNSdt" maxlength="20" inputmode="tel"></label>
 ${nhHtml('nhanh', '', '')}
      <label class="mtt-truong">Số tài khoản<input id="mttNStk" maxlength="30" inputmode="numeric"></label>
      <label class="mtt-truong">Chủ tài khoản<input id="mttNChu" maxlength="80"></label>${nutQRForm}
      <label class="mtt-truong" style="grid-column:1/-1">Mã NCC bên MIS<input id="mttNMa" maxlength="40" autocomplete="off" placeholder="Điền tay cho khớp MIS, để trống nếu chưa có"></label></div>
      <div class="mtt-nho" style="margin:8px 0">Nhà cung cấp đã có bên MIS thì điền đúng mã đó. Một mã chỉ gán cho một nhà cung cấp. Chưa có mã thì để trống, kế toán sẽ bổ sung sau.</div>
      <button type="button" class="btn btn-y" id="mttNOk">Lưu nhà cung cấp</button></div>`, 'ncc');
    d.querySelector('#mttNOk').onclick = () => lamRoi(async () => {
      const g = id => d.querySelector(id).value.trim();
      const j = await goi('tt_ncc_luu', { ten: g('#mttNTen'), mst: g('#mttNMst'), sdt: g('#mttNSdt'), nganHang: g('[data-nh]'), maNh: g('[data-manh]'), soTk: g('#mttNStk'), chuTk: g('#mttNChu'), maKeToan: g('#mttNMa') });
      await taiDM(); dongDung(d);
      if (SUA && SUA.dong[i]) SUA.dong[i].nccMa = j.ma;
      veLaiSua(); C.toast('Đã thêm nhà cung cấp ' + j.ma, 'ok');
    }, d.querySelector('#mttNOk'));
  }
  async function luuSua(gui, nut) {
    const s = SUA;
    if (!s.chiNhanhId && !s.ma && s.boPhan !== 'mua_hang') return C.toast('Chọn chi nhánh.', 'bad');
    if (gui && s.boPhan === 'truc_tiep') { const k = s.dong.findIndex(d => !d.hangMucMa); if (k >= 0) return C.toast(LOI.CAN_HANG_MUC.replace('{dong}', k + 1), 'bad'); }
    const thieu = s.loai === 'tam_ung' ? -1 : s.dong.findIndex(d => !d.luong);
    if (thieu >= 0) { C.toast(LOI.CAN_LUONG.replace('{dong}', thieu + 1), 'bad'); const o = lopTen('sua').querySelector('.mtt-sd[data-i="' + thieu + '"]'); if (o) o.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    s.dangLuu = true;
    await lamRoi(async () => {
      if (s.loai === 'hoan_tien' && !s.ungCo) await napUng();
      let ma = s.ma;
      if (!ma) { ma = (await goi('tt_tao', { loai: s.loai, muaNcc: !!s.muaNcc, boPhan: s.boPhan, chiNhanhId: s.chiNhanhId })).ma; s.ma = ma; }
      const dong = s.dong.map(d => Object.assign({}, d, { soTien: soTien(d.soTien), soTienChungTu: d.soTienChungTu === '' || d.soTienChungTu == null ? '' : soTien(d.soTienChungTu) }));
      const nccTk = Object.entries(s.nccTk || {}).filter(([k, v]) => ((v.soTk || '') + (v.nganHang || '') + (v.chuTk || '')).trim() && s.dong.some(d => d.nccMa === k)).map(([k, v]) => Object.assign({ ma: k }, v));
      const luu = await goi('tt_sua', { nccTk, ung: s.loai === 'hoan_tien' ? s.ung : undefined, ma, loai: s.loai, muaNcc: !!s.muaNcc, boPhan: s.boPhan, bgdDuyet: s.bgdDuyet || '', gap: !!s.gap, lyDoGap: s.lyDoGap, noiDung: s.noiDung, hanThanhToan: s.hanThanhToan, nhanTen: s.nhanTen, nhanNganHang: s.nhanNganHang, nhanMaNh: s.nhanMaNh || '', nhanStk: s.nhanStk, dong: dong.map(d => Object.assign({}, d, { kep: undefined, kepCu: undefined })) });
      if (nccTk.length) { s.nccTk = {}; await taiDM(); const o = $('mttTkNcc'); if (o) o.innerHTML = tkNccHtml(s); }
      s.dong.forEach((d, i) => { d.id = luu.dongIds[i]; });   // bấm lưu lại (vd mạng rớt giữa chừng) thì cập nhật đúng dòng, không tạo dòng mới
      const con = await taiLenMuc(ma, s.files);
      for (const d of s.dong) {
        const moi = (d.kep || []).map(k => (s.files.find(m => m.k === k) || {}).id).filter(Boolean), cu = d.kepCu || [];
        const them = moi.filter(x => !cu.includes(x)), bo = cu.filter(x => !moi.includes(x));
        if (them.length || bo.length) { await goi('tt_ct_kep', { ma, dongId: d.id, them, bo }); d.kepCu = moi; }
      }
      if (con) throw Object.assign(new Error('TAI_LEN_LOI'), { j: { con } });
      let tb = 'Đã lưu nháp ' + ma;
      if (gui) {
        const g = await goi('tt_gui', { ma });
        tb = 'Đã gửi ' + ma + ' → ' + tenBuoc(g.buoc);
        if (coTrung(g.trung)) C.toast('⚠️ Phiếu có dấu hiệu trùng — kế toán sẽ kiểm tra.', 'bad');
      }
      const l = lopTen('sua'); while (l && LOP.includes(l)) dongLop();   // có lớp nào mở thêm trong lúc lưu thì đóng cùng
      C.toast(tb, 'ok');
      await moChiTiet(ma);
      taiDS(true);
    }, nut);
    s.dangLuu = false;
  }

  /* ───────── danh mục / cài đặt ───────── */
  let AX = null, DANH_MUC_Q = '', HM_Q = '', AX_Q = '';
  const AX_COT = [['chi_nhanh', 'Bộ phận'], ['tien_mat', 'TK quỹ tiền mặt'], ['kho', 'Mã kho hàng'], ['kho_ccdc', 'Mã kho CCDC']];
  async function veDanhMuc() {
    const noi = $('mttNoi');
    if (coQ('DM') && !AX) { try { AX = (await goi('tt_anh_xa', {})).data; } catch (e) { AX = []; } }
    const ma = (loai, id) => ((AX || []).find(x => x.loai === loai && x.maNoiBo === id) || {}).maKeToan || '';
    const sua = coQ('DM');
    const cuonCu = [...noi.querySelectorAll('.mtt-khung')].map(e => e.scrollTop);   // lưu xong vẽ lại vẫn giữ chỗ đang xem
    noi.innerHTML = `${toanChuoi('DM') ? `<div class="mtt-box" style="border-color:#0EA5A4"><h5>📥 Nhập danh mục từ MIS</h5>
      <div class="mtt-nho" style="margin-bottom:8px">Chọn file Excel xuất từ MIS (có các trang Nhà cung cấp, Mã phí, Bộ phận). Mã đã có thì bỏ qua, không ghi đè phần kế toán đã sửa.</div>
      <button type="button" class="btn btn-sm" style="background:#0EA5A4;color:#fff" data-act="nhapMis">📂 Chọn file Excel MIS</button>
      <input type="file" id="mttMisFile" accept=".xlsx,.xls" hidden></div>` : ''}
      <div class="mtt-box"><h5>🏪 Nhà cung cấp <span class="mtt-nho" data-dem></span>${sua ? '<button type="button" class="btn btn-y btn-sm" data-act="nccMoi">➕ Thêm</button>' : ''}</h5>
      <input id="mttDmQ" class="mtt-tim" type="search" value="${esc(DANH_MUC_Q)}" placeholder="🔎 Tìm nhà cung cấp theo tên, mã, mã MIS…" autocomplete="off">
      <div class="mtt-cuon mtt-khung"><table class="mtt-bang"><thead><tr><th>Mã</th><th>Tên</th><th>MST</th><th>Ngân hàng · STK</th><th>Mã MIS</th><th></th></tr></thead><tbody>
      ${(DM.ncc || []).map(n => `<tr data-tim="${esc(boDauTim(n.ten + ' ' + n.ma + ' ' + n.maKeToan))}" style="${n.hoatDong ? '' : 'opacity:.5'}"><td>${esc(n.ma)}</td><td>${esc(n.ten)}</td><td>${esc(n.mst)}</td><td>${esc(n.nganHang)} ${esc(n.soTk)}</td><td>${n.maKeToan ? esc(n.maKeToan) : '<span style="color:var(--warn)">chưa có</span>'}</td><td>${sua ? `<button type="button" class="btn btn-ghost btn-sm" data-act="nccSua" data-ma="${esc(n.ma)}">✏️</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mtt-nho">Chưa có nhà cung cấp.</td></tr>'}
      </tbody></table><div class="mtt-nho mtt-khongkhop" data-khong hidden>Không có dòng nào khớp.</div></div></div>
      ${sua ? `<div class="mtt-box"><h5>🏷 Hạng mục chi phí <span class="mtt-nho" data-dem></span><button type="button" class="btn btn-y btn-sm" data-act="hmMoi">➕ Thêm</button></h5>
      <input id="mttHmQ" class="mtt-tim" type="search" value="${esc(HM_Q)}" placeholder="🔎 Tìm hạng mục theo tên hoặc mã phí…" autocomplete="off">
      <div class="mtt-cuon mtt-khung"><table class="mtt-bang"><thead><tr><th>Mã</th><th>Tên</th><th>Luồng gợi ý</th><th>Mã MIS</th><th></th></tr></thead><tbody>
      ${(DM.hangMuc || []).map(h => `<tr data-tim="${esc(boDauTim(h.ten + ' ' + h.ma + ' ' + h.maKeToan))}" style="${h.hoatDong ? '' : 'opacity:.5'}"><td>${esc(h.ma)}</td><td>${esc(h.ten)}</td><td>${esc(DM.luong[h.luongGoiY] || '')}</td><td>${esc(h.maKeToan)}</td><td><button type="button" class="btn btn-ghost btn-sm" data-act="hmSua" data-ma="${esc(h.ma)}">✏️</button></td></tr>`).join('') || '<tr><td colspan="5" class="mtt-nho">Chưa có hạng mục.</td></tr>'}
      </tbody></table><div class="mtt-nho mtt-khongkhop" data-khong hidden>Không có dòng nào khớp.</div></div></div>
      <div class="mtt-box"><h5>🔗 Mã bên MIS của từng chi nhánh</h5><div class="mtt-nho" style="margin-bottom:8px">Dùng khi xuất UNC, phiếu chi, phiếu nhập kho. Ô nào sai thì sửa rồi bấm Lưu.</div>
      <input id="mttAxQ" class="mtt-tim" type="search" value="${esc(AX_Q)}" placeholder="🔎 Gõ tên chi nhánh hoặc mã, dòng khớp sẽ sáng lên…" autocomplete="off">
      <div class="mtt-nho" id="mttAxKq" style="margin:-4px 0 6px" aria-live="polite"></div>
      <div class="mtt-cuon mtt-khung"><table class="mtt-bang mtt-ax"><thead><tr><th>Chi nhánh</th>${AX_COT.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>
      ${[...(C.chiNhanh() || []), { id: 'VP', ten: 'Văn phòng (mua tập trung)' }].map(c => `<tr><td>${esc(c.ten)}</td>${AX_COT.map(k => `<td><input data-ax="${esc(c.id)}" data-loai="${k[0]}" value="${esc(ma(k[0], c.id))}" maxlength="40" aria-label="${esc(k[1] + ' ' + c.ten)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <button type="button" class="btn btn-y btn-sm" data-act="luuAx" style="margin-top:10px">💾 Lưu mã MIS</button></div>` : ''}`;
    noi.querySelectorAll('.mtt-khung').forEach((e, i) => { e.scrollTop = cuonCu[i] || 0; });
    for (const id of ['mttDmQ', 'mttHmQ']) if ($(id)) locBang($(id));
    if ($('mttAxQ') && AX_Q) sangChiNhanh($('mttAxQ'), true);
  }
  const boDauTim = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim();
  /** Lọc bảng danh mục ngay trên trang (không tải lại, không mất con trỏ đang gõ). */
  function locBang(o) {
    const hop = o.closest('.mtt-box'), q = boDauTim(o.value), dong = [...hop.querySelectorAll('tbody tr[data-tim]')];
    let n = 0;
    for (const tr of dong) { tr.hidden = !!q && !tr.dataset.tim.includes(q); if (!tr.hidden) n++; }
    hop.querySelector('[data-dem]').textContent = q ? '(' + n + ' khớp / ' + dong.length + ')' : '(' + dong.length + ')';
    hop.querySelector('[data-khong]').hidden = n > 0 || !dong.length;
  }
  /** Bảng mã MIS: không ẩn dòng nào, gõ tới đâu chi nhánh khớp sáng lên và khung tự cuộn tới dòng đầu tiên. */
  function sangChiNhanh(o, giuCho) {
    const hop = o.closest('.mtt-box'), khung = hop.querySelector('.mtt-khung'), q = boDauTim(o.value);
    let dau = null; const ten = [];
    for (const tr of hop.querySelectorAll('tbody tr')) {
      const khop = !!q && boDauTim(tr.cells[0].textContent + ' | ' + [...tr.querySelectorAll('input')].map(i => i.value).join(' | ')).includes(q);
      tr.classList.toggle('mtt-sang', khop);
      if (khop) { dau = dau || tr; ten.push(tr.cells[0].textContent); }
    }
    $('mttAxKq').textContent = !q ? '' : !ten.length ? 'Không thấy chi nhánh nào khớp.' : 'Đang sáng ' + ten.length + ' chi nhánh' + (ten.length <= 3 ? ': ' + ten.join(', ') : '') + '.';
    if (dau && !giuCho) { khung.scrollTop = Math.max(0, dau.offsetTop - khung.querySelector('thead').offsetHeight - 4); khung.scrollLeft = 0; }
  }
  async function moNccForm(n) {
    n = n || { ma: '', ten: '', mst: '', diaChi: '', sdt: '', nganHang: '', maNh: '', soTk: '', chuTk: '', maKeToan: '', ghiChu: '', hoatDong: true };
    await napNH();
    const d = moLop(nhDl() + `<div class="mtt-dau"><h4>${n.ma ? '✏️ ' + esc(n.ma) : '➕ Nhà cung cấp mới'}</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-hai">
      ${[['ten', 'Tên *', 120], ['mst', 'Mã số thuế', 20], ['diaChi', 'Địa chỉ', 200], ['sdt', 'Số điện thoại', 20]]
        .map(f => `<label class="mtt-truong">${f[1]}<input data-n="${f[0]}" value="${esc(n[f[0]])}" maxlength="${f[2]}"></label>`).join('')}
      ${nhHtml('dm', n.nganHang, n.maNh)}
      ${[['soTk', 'Số tài khoản', 30], ['chuTk', 'Chủ tài khoản (đúng tên ngân hàng)', 80]]
        .map(f => `<label class="mtt-truong">${f[1]}<input data-n="${f[0]}" value="${esc(n[f[0]])}" maxlength="${f[2]}"></label>`).join('')}
      ${nutQRForm}
      ${[['maKeToan', 'Mã NCC bên MIS', 40], ['ghiChu', 'Ghi chú', 200]]
        .map(f => `<label class="mtt-truong">${f[1]}<input data-n="${f[0]}" value="${esc(n[f[0]])}" maxlength="${f[2]}"></label>`).join('')}
      <label class="mtt-truong" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-n="hoatDong" ${n.hoatDong ? 'checked' : ''} style="width:20px;min-height:20px"> Đang dùng</label></div>
      <button type="button" class="btn btn-y" id="mttNccOk" style="margin-top:12px">Lưu</button></div>`, 'nccdm');
    d.querySelector('#mttNccOk').onclick = () => lamRoi(async () => {
      const b = { ma: n.ma || undefined };
      d.querySelectorAll('[data-n]').forEach(el => { b[el.dataset.n] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      b.nganHang = d.querySelector('[data-nh]').value.trim(); b.maNh = d.querySelector('[data-manh]').value;
      await goi('tt_ncc_luu', b); await taiDM(); dongDung(d); veDanhMuc(); C.toast('Đã lưu nhà cung cấp.', 'ok');
    }, d.querySelector('#mttNccOk'));
  }
  function moHmForm(h) {
    h = h || { ma: '', ten: '', luongGoiY: 'dichvu', maKeToan: '', hoatDong: true, thuTu: 0 };
    const d = moLop(`<div class="mtt-dau"><h4>${h.ma ? '✏️ ' + esc(h.ma) : '➕ Hạng mục mới'}</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-hai">
      <label class="mtt-truong">Tên *<input data-h="ten" value="${esc(h.ten)}" maxlength="80"></label>
      <label class="mtt-truong">Luồng gợi ý<select data-h="luongGoiY">${Object.entries(DM.luong).map(([k, t]) => `<option value="${k}" ${k === h.luongGoiY ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="mtt-truong">Mã bên MIS (tài khoản / hàng hoá)<input data-h="maKeToan" value="${esc(h.maKeToan)}" maxlength="40"></label>
      <label class="mtt-truong">Thứ tự<input data-h="thuTu" type="number" value="${Number(h.thuTu) || 0}"></label>
      <label class="mtt-truong" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" data-h="hoatDong" ${h.hoatDong ? 'checked' : ''} style="width:20px;min-height:20px"> Đang dùng</label></div>
      <button type="button" class="btn btn-y" id="mttHmOk" style="margin-top:12px">Lưu</button></div>`, 'hm');
    d.querySelector('#mttHmOk').onclick = () => lamRoi(async () => {
      const b = { ma: h.ma || undefined };
      d.querySelectorAll('[data-h]').forEach(el => { b[el.dataset.h] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      await goi('tt_hm_luu', b); await taiDM(); dongDung(d); veDanhMuc(); C.toast('Đã lưu hạng mục.', 'ok');
    }, d.querySelector('#mttHmOk'));
  }
  /* ───────── nhập danh mục từ file Excel của MIS ───────── */
  const boDau = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const khoaTen = x => boDau(x).replace(/boom\s*music\s*box|nooki/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  /** Ghép chi nhánh của app với mã bộ phận MIS theo tên; trùng nghĩa (vd Lê Đức Thọ Basic / Premium) thì để kế toán chọn tay. */
  function ghepBoPhan(boPhan) {
    const kq = [], chua = [];
    for (const c of (C.chiNhanh() || [])) {
      const k = khoaTen(c.ten).replace(/\s*\d+$/, '');
      let ds = boPhan.filter(b => khoaTen(b.ten) === k);
      if (ds.length !== 1) ds = ds.length ? ds : boPhan.filter(b => k && khoaTen(b.ten).startsWith(k));
      if (ds.length === 1) kq.push({ chiNhanhId: c.id, ten: c.ten, ma: ds[0].ma, tenMis: ds[0].ten }); else chua.push({ chiNhanhId: c.id, ten: c.ten, soUngVien: ds.length });
    }
    // Phiếu mua tập trung thuộc Văn phòng → mã bộ phận "Văn phòng" của MIS
    const vp = boPhan.filter(b => khoaTen(b.ten) === 'van phong');
    if (vp.length === 1) kq.push({ chiNhanhId: 'VP', ten: 'Văn phòng (mua tập trung)', ma: vp[0].ma, tenMis: vp[0].ten });
    return { kq, chua };
  }
  async function docFileMis(file) {
    await lamRoi(async () => {
      await C.napXLSX();
      const wb = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const bang = { ncc: null, hm: null, bp: null };
      for (const ten of wb.SheetNames) {
        const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[ten], { header: 1, defval: '', raw: true });
        const hi = rows.findIndex(r => r.some(c => ['mã khách/ncc', 'mã phí', 'mã bộ phận'].includes(String(c).trim().toLowerCase())));
        if (hi < 0) continue;
        const h = rows[hi].map(c => String(c).trim().toLowerCase()), co = t => h.indexOf(t);
        const dong = rows.slice(hi + 1).filter(r => r.some(c => String(c).trim() !== ''));
        if (co('mã khách/ncc') >= 0) bang.ncc = { h, dong, co };
        else if (co('mã phí') >= 0) bang.hm = { h, dong, co };
        else if (co('mã bộ phận') >= 0) bang.bp = { h, dong, co };
      }
      if (!bang.ncc && !bang.hm && !bang.bp) throw new Error('FILE_MIS_SAI');
      const g = (r, i) => (i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim());
      const ncc = [], hangMuc = [], boPhan = [];
      if (bang.ncc) { const b = bang.ncc, c = b.co; for (const r of b.dong) {
        if (g(r, c('nhà cung cấp')) !== '1' || g(r, c('nhân viên')) === '1' || g(r, c('sử dụng')) === '0') continue;
        ncc.push({ ma: g(r, c('mã khách/ncc')), ten: g(r, c('tên khách hàng/ncc')), diaChi: g(r, c('địa chỉ')), mst: g(r, c('mã số thuế')) }); } }
      if (bang.hm) { const b = bang.hm, c = b.co; for (const r of b.dong) { if (g(r, c('sử dụng')) === '0') continue; hangMuc.push({ ma: g(r, c('mã phí')), ten: g(r, c('tên phí')) }); } }
      if (bang.bp) { const b = bang.bp, c = b.co; for (const r of b.dong) { if (g(r, c('sử dụng')) === '0') continue; boPhan.push({ ma: g(r, c('mã bộ phận')), ten: g(r, c('tên bộ phận')) }); } }
      const { kq: ghep, chua } = ghepBoPhan(boPhan);
      const body = { ncc, hangMuc, boPhan: ghep.map(x => ({ chiNhanhId: x.chiNhanhId, ma: x.ma })) };
      const tr = await goi('tt_nhap_mis', Object.assign({ xemTruoc: true }, body));
      const d = moLop(`<div class="mtt-dau"><h4>📥 Nhập danh mục từ MIS</h4><button type="button" data-act="dong">✕</button></div>
        <div class="mtt-than" style="padding-bottom:16px">
        <div class="mtt-box"><h5>Sẽ nhập</h5><ul style="margin:0 0 0 18px;padding:0;line-height:1.7">
          <li>🏪 Nhà cung cấp: <b>${tr.ncc.moi}</b> mới${tr.ncc.daCo ? `, ${tr.ncc.daCo} đã có (bỏ qua)` : ''}${tr.ncc.trungTen ? `, ${tr.ncc.trungTen} trùng tên với NCC đang có (bỏ qua)` : ''}</li>
          <li>🏷 Hạng mục (mã phí): <b>${tr.hangMuc.moi}</b> mới${tr.hangMuc.daCo ? `, ${tr.hangMuc.daCo} đã có (bỏ qua)` : ''}</li>
          <li>🔗 Mã bộ phận ghép được cho <b>${ghep.length}</b> chi nhánh</li></ul></div>
        <div class="mtt-box"><h5>🔗 Ghép chi nhánh ↔ bộ phận MIS</h5><div class="mtt-cuon"><table class="mtt-bang"><tbody>
          ${ghep.map(x => `<tr><td>${esc(x.ten)}</td><td>${esc(x.ma)}</td><td class="mtt-nho">${esc(x.tenMis)}</td></tr>`).join('')}</tbody></table></div>
          ${chua.length ? `<div class="mtt-canh" style="margin-top:8px">⚠️ Chưa ghép được (nhập tay ở mục "Mã bên MIS của từng chi nhánh" bên dưới): <b>${chua.map(x => esc(x.ten)).join(', ')}</b></div>` : ''}</div>
        <button type="button" class="btn btn-y" id="mttMisOk">✅ Nhập vào hệ thống</button></div>`, 'mis');
      d.querySelector('#mttMisOk').onclick = () => lamRoi(async () => {
        const r = await goi('tt_nhap_mis', body);
        await taiDM(); AX = null; dongDung(d); veDanhMuc();
        C.toast('Đã nhập ' + r.ncc.moi + ' nhà cung cấp, ' + r.hangMuc.moi + ' hạng mục, ' + r.boPhan.luu + ' mã bộ phận.', 'ok');
      }, d.querySelector('#mttMisOk'));
    });
  }
  /** Tài khoản công ty nhận tiền nộp lại: chỉ kế toán trưởng đổi (người khác xem). */
  function oTkCongTy(c) {
    const sua = coQ('KTT'), o = (k, t, max, them) => `<label class="mtt-truong">${t}<input data-ct="${k}" ${sua ? 'data-cd="' + k + '" data-chu="1"' : 'disabled'} value="${esc(c[k] || '')}" maxlength="${max}"${them || ''}></label>`;
    return `<h5 style="margin-top:16px">🏦 Tài khoản công ty nhận tiền tạm ứng nộp lại</h5><div class="mtt-nho" style="margin-bottom:8px">Người ứng thấy số này trên phiếu để chuyển tiền dư. ${sua ? '' : 'Chỉ kế toán trưởng đổi được.'}</div><div class="mtt-hai">
      ${o('tt_ct_tk', 'Số tài khoản', 20, ' inputmode="numeric" autocomplete="off"')}${o('tt_ct_nh', 'Ngân hàng', 20)}${o('tt_ct_ten', 'Tên chủ tài khoản', 80)}<button type="button" class="btn btn-ghost btn-sm" data-act="qrCongTy" style="grid-column:1/-1;justify-self:start">📷 Tạo QR kiểm tra</button></div>`;
  }
  function veCaiDat() {
    const c = DM.caiDat;
    const o = (k, t, mo) => `<label class="mtt-truong">${t}<input data-cd="${k}" inputmode="numeric" value="${Number(c[k]).toLocaleString('vi-VN')}"><span class="mtt-nho" style="font-weight:500">${mo}</span></label>`;
    const thu = (k, t) => `<label class="mtt-truong">${t}<select data-cd="${k}">${THU_DAI.map((x, i) => `<option value="${i}" ${Number(c[k]) === i ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`;
    const yn = (k, t) => (DM.khoaCung || []).includes(k) ? `<div class="mtt-truong" data-khoa="${k}">${t}<b style="padding:9px 0">🔒 Luôn bật</b></div>` : `<label class="mtt-truong">${t}<select data-cd="${k}"><option value="Y" ${c[k] === 'Y' ? 'selected' : ''}>Bật</option><option value="N" ${c[k] === 'N' ? 'selected' : ''}>Tắt</option></select></label>`;
    $('mttNoi').innerHTML = `<div class="mtt-box"><h5>⚙️ Ngưỡng duyệt và lịch tuần (áp cho phiếu gửi từ bây giờ — phiếu đang chạy giữ lộ trình cũ)</h5><div class="mtt-hai">
      ${yn('tt_nhu_cau_bat', 'Bước duyệt nhu cầu')}
      <div class="mtt-truong mtt-co-dinh" style="grid-column:1/-1">Ai duyệt tiền (cố định, không đổi trên app)<b style="padding:6px 0">Từ 20 triệu trở xuống: Kế toán trưởng · Trên 20 triệu: thêm Tổng Giám đốc</b><span class="mtt-nho" style="font-weight:500">Vận hành và QC chỉ duyệt nhu cầu, không giới hạn số tiền.</span></div>
      ${o('tt_lam_tron', 'Chênh lệch tối đa với chứng từ (làm tròn)', 'BMB: dưới 500đ')}
      ${thu('tt_han_nop_thu', 'Hạn nộp hồ sơ: thứ')}
      ${o('tt_han_nop_gio', 'Hạn nộp hồ sơ: giờ', 'BMB: 12 giờ Thứ 2')}
      ${o('tt_phan_hoi_ngay', 'Kế toán báo hồ sơ sai trong (ngày làm việc)', 'BMB: 2 ngày, không tính Thứ 7, Chủ nhật')}
      ${thu('tt_ngay_chi_thu', 'Ngày chi tiền: thứ')}
      ${o('tt_han_duyet_gio', 'Kế toán trưởng / TGĐ duyệt xong trước (giờ, ngày chi)', 'sau mốc này nhắc người duyệt')}
      ${yn('tt_nhac_nop', 'Sáng ngày hạn nộp nhắc người còn phiếu chưa gửi')}
      ${o('tt_sla_gio', 'Phiếu vào bước sau hạn của đợt: cho thêm (giờ)', 'không nhắc trong giờ yên lặng ban đêm')}
      ${yn('tt_tach_nhiem_vu', 'Tách nhiệm vụ (1 người không làm 2 bước của cùng phiếu)')}
      ${yn('tt_kiem_chi_cung_nguoi', 'Cho phép một người vừa kiểm chứng từ vừa chi tiền (KT thu chi kiêm KT thanh toán)')}
      <label class="mtt-truong">Tài khoản Nợ khi xuất UNC<input data-cd="tt_tk_no" value="${esc(c.tt_tk_no)}" maxlength="20" data-chu="1"></label>
      <label class="mtt-truong">Tài khoản Có khi xuất UNC<input data-cd="tt_tk_co" value="${esc(c.tt_tk_co)}" maxlength="20" data-chu="1"></label>
      <label class="mtt-truong">Tài khoản tạm ứng<input data-cd="tt_tk_ung" value="${esc(c.tt_tk_ung || '')}" maxlength="20" data-chu="1"><span class="mtt-nho" style="font-weight:500">Nợ khi chi tạm ứng, Có khi cấn trừ</span></label>
      </div>${oTkCongTy(c)}<button type="button" class="btn btn-y" data-act="luuCd" style="margin-top:12px">💾 Lưu cài đặt</button></div>`;
  }

  /* ───────── xuất Excel theo mẫu import MIS 11 cột của kế toán BMB: UNC, phiếu chi tiền mặt, phiếu nhập kho ───────── */
  /** cotSo = cột duy nhất là số (Tiền); mọi mã (số CT, mã NCC, TK, kho, bộ phận, phí) giữ dạng CHỮ. rong = độ rộng cột; cotChu = cột chữ dài (xuống dòng). */
  async function ghiExcelMis(j, tenSheet, tenFile, cotSo, rong, cotChu) {
    await C.napXLSX();
    const XL = window.XLSX, ws = {}, nen = { fgColor: { rgb: '4B1272' } };
    const vien = { top: { style: 'thin', color: { rgb: 'D9CCEB' } }, bottom: { style: 'thin', color: { rgb: 'D9CCEB' } }, left: { style: 'thin', color: { rgb: 'D9CCEB' } }, right: { style: 'thin', color: { rgb: 'D9CCEB' } } };
    j.cot.forEach((t, c) => { ws[XL.utils.encode_cell({ r: 0, c })] = { t: 's', v: t, s: { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: nen, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: vien } }; });
    j.hang.forEach((h, r) => h.forEach((v, c) => {
      ws[XL.utils.encode_cell({ r: r + 1, c })] = c === cotSo && typeof v === 'number' ? { t: 'n', v, z: '#,##0', s: { border: vien } }
        : { t: 's', v: String(v == null ? '' : v), s: { border: vien, alignment: { vertical: 'top', wrapText: cotChu.includes(c) } } };
    }));
    ws['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: j.hang.length, c: j.cot.length - 1 } });
    ws['!cols'] = rong.map(w => ({ wch: w }));
    ws['!rows'] = [{ hpx: 30 }].concat(j.hang.map(h => ({ hpx: Math.min(6, Math.max(1, ...cotChu.map(c => Math.ceil(String(h[c] || '').length / (rong[c] - 2))))) * 15 + 6 })));   // tối đa ~6 dòng
    const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, tenSheet);
    if (j.canTru) {   // phần trừ tạm ứng không nằm trong file UNC → trang riêng cho kế toán hạch toán
      const t = XL.utils.aoa_to_sheet([j.canTru.cot, ...j.canTru.hang]);
      j.canTru.cot.forEach((v, c) => { t[XL.utils.encode_cell({ r: 0, c })].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: nen, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: vien }; });
      j.canTru.hang.forEach((h, r) => h.forEach((v, c) => { const o = t[XL.utils.encode_cell({ r: r + 1, c })]; if (o) { o.s = { border: vien, alignment: { vertical: 'top', wrapText: c === 1 } }; if (typeof v === 'number') o.z = '#,##0'; } }));
      t['!cols'] = [16, 30, 22, 12, 14, 18, 16, 14, 14, 14].map(w => ({ wch: w }));
      t['!rows'] = [{ hpx: 30 }].concat(j.canTru.hang.map(h => ({ hpx: Math.min(6, Math.max(1, Math.ceil(String(h[1]).length / 28))) * 15 + 6 })));
      XL.utils.book_append_sheet(wb, t, 'Can tru tam ung');
    }
    XL.writeFile(wb, tenFile + '_' + (typeof window.dauGioFile === 'function' ? window.dauGioFile() : homNay()) + '.xlsx');
  }
  async function xuatUnc(nut, mau) {
    await lamRoi(async () => {
      const chi = mau === 'chi';
      const j = await goi('tt_xuat_unc', { ma: [...CHON], mau: chi ? 'chi' : 'unc' });
      if (!j.hang.length && !j.canTru) return C.toast('Các phiếu đã chọn chưa tới bước chi.', 'bad');
      await ghiExcelMis(j, chi ? 'phieu chi' : 'UNC', chi ? 'BMB-Phieu-chi-MIS' : 'BMB-UNC-MIS', 8, [14, 12, 14, 34, 10, 10, 14, 40, 14, 12, 8], [3, 7]);
      const thieuQuy = chi && j.hang.some(h => !h[4]);
      C.toast('Đã xuất ' + j.hang.length + ' dòng ' + (chi ? 'phiếu chi' : 'UNC') + '.' + (j.canTru ? ' Có trừ tạm ứng: xem trang "Can tru tam ung".' : '') + (thieuQuy ? ' Có dòng chưa có tài khoản quỹ tiền mặt (Tk có), điền ở tab Danh mục.' : ''), thieuQuy ? 'bad' : 'ok');
    }, nut);
  }
  async function xuatNk(nut) {
    await lamRoi(async () => {
      const j = await goi('tt_xuat_nk', { ma: CT.ma });
      await ghiExcelMis(j, 'Sheet1', 'BMB-Phieu-nhap-kho-MIS', 9, [14, 12, 14, 40, 12, 8, 14, 10, 12, 14, 12], [3]);
      C.toast('Đã xuất ' + j.hang.length + ' dòng phiếu nhập kho. Điền thêm Mã hàng, Đvt, Số lượng, Giá mua trước khi nhập MIS.' + (j.boQua ? ' Bỏ qua ' + j.boQua + ' dòng đã có phiếu từ MIS.' : ''), 'ok');
    }, nut);
  }

  /* ───────── lập lệnh chuyển tiền: 2 file theo mẫu "Chuyển khoản theo danh sách" của ACB ONE (BMB gửi 15/12) ─────────
     File ACB (người nhận có TK ACB, 8 cột) và file khác ngân hàng (12 cột, có Mã ngân hàng). Chữ không dấu (máy chủ đã chuẩn hoá).
     Số tài khoản giữ dạng CHỮ để không mất số 0 đầu; số tiền và mã ngân hàng là số như file mẫu. */
  async function xuatCk(ds, nut) {
    if (!ds.length) return C.toast(LOI.CAN_PHIEU, 'bad');
    await lamRoi(async () => {
      let j;
      try { j = await goi('tt_xuat_ck', { ma: ds }); }
      catch (e) {
        if (e.message !== 'DA_LAP_LENH') throw e;
        const ds2 = (e.j.ds || []).map(x => x.ma + ' (' + gio(x.luc) + ' · ' + x.boi + ')').join(', ');
        const ok = await hoi('⚠️ Đã lập lệnh trước đó', 'Các phiếu ' + ds2 + ' đã có file chuyển khoản. Lập lại có thể làm CHUYỂN TIỀN 2 LẦN nếu file cũ đã tải lên ngân hàng. Ghi chú lý do lập lại:', true);
        if (ok == null) return;
        j = await goi('tt_xuat_ck', { ma: ds, lapLai: true });
      }
      if (!j.acb.length && !j.khac.length) { C.toast('Không có dòng nào để chuyển.', 'bad'); return moKetQuaCk(j, []); }
      await C.napXLSX();
      const XL = window.XLSX, dau = typeof window.dauGioFile === 'function' ? window.dauGioFile() : homNay(), file = [];
      const tieuDe = 'BOOM THANH TOAN ' + dmy(homNay());
      const ghi = (hang, ten, sheet, rong) => {
        const ws = XL.utils.aoa_to_sheet(hang);
        ws['!cols'] = rong.map(w => ({ wch: w }));
        const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, sheet);
        XL.writeFile(wb, ten, { bookType: 'xls' }); file.push(ten);
      };
      const soNh = v => /^\d+$/.test(v) ? Number(v) : v;
      if (j.acb.length) ghi([[tieuDe], ['STT', 'Tên NV', 'Số tài khoản', 'Số tiền', 'Nội dung giao dịch ', 'Số CMND', 'Mã NV', 'Chức danh'],
        ...j.acb.map((x, i) => [i + 1, x.ten, String(x.stk), x.tien, x.nd, '', '', ''])], 'BMB-CK-ACB_' + dau + '.xls', 'Sheet 1', [5, 34, 18, 14, 60, 12, 10, 12]);
      if (j.khac.length) ghi([[tieuDe], ['STT', 'Tên NV', 'Mã NV', 'Chức danh', 'Số tiền', 'Mã ngân hàng', 'Số tài khoản', 'Số CMND', 'Ngày cấp CMND', 'Nơi cấp CMND', 'Nội dung giao dịch ', ''],
        ...j.khac.map((x, i) => [i + 1, x.ten, '', '', x.tien, soNh(x.maNh), String(x.stk), '', '', '', x.nd, ''])], 'BMB-CK-KHAC-NH_' + dau + '.xls', 'Dán giá trị vào đây để TT', [5, 34, 8, 8, 14, 12, 18, 10, 10, 10, 60, 4]);
      moKetQuaCk(j, file);
      CHON.clear(); if (CT && ds.length === 1) await moChiTiet(CT.ma); taiDS(true);
    }, nut);
  }
  function moKetQuaCk(j, file) {
    const nang = j.thieu.filter(x => !x.nhe), nhe = j.thieu.filter(x => x.nhe);
    const tong = a => a.reduce((s, x) => s + x.tien, 0);
    moLop(`<div class="mtt-dau"><h4>🏦 Lập lệnh chuyển tiền</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px">
        <div class="mtt-ck-tom">
          <div style="background:linear-gradient(135deg,#0EA5A4,#0E7C7B)"><b>${j.soPhieu}</b>phiếu đã lập lệnh</div>
          <div style="background:linear-gradient(135deg,#2563EB,#1E40AF)"><b>${j.acb.length}</b>dòng ACB · ${tien(tong(j.acb))}</div>
          <div style="background:linear-gradient(135deg,#7C3AED,#5B21B6)"><b>${j.khac.length}</b>dòng khác NH · ${tien(tong(j.khac))}</div>
          <div style="background:linear-gradient(135deg,#C2410C,#9A3412)"><b>${tien(j.tong)}</b>tổng chuyển</div>
        </div>
        ${file.length ? `<div class="mtt-nho" style="margin-bottom:10px">📥 Đã tải: ${file.map(esc).join(', ')}. Tải lên ACB ONE → Chuyển khoản theo danh sách. <b>Tải lên 1 lần</b>; lập lại sẽ được hỏi xác nhận.</div>` : ''}
        ${nang.length ? `<div class="mtt-canh" style="color:var(--bad);border-color:var(--bad);background:var(--bad-bg)">⛔ <b>Chưa lập lệnh:</b><br>${nang.map(x => '• ' + esc(x.ma) + ' · ' + (x.loi ? esc(loiTxt({ message: x.loi, j: x })) : esc(x.ten) + ': ' + esc(x.lyDo))).join('<br>')}<br><small>Xử lý xong thì lập lệnh lại cho các phiếu này.</small></div>` : ''}
        ${nhe.length ? `<div class="mtt-canh">⚠️ <b>Chưa có Mã ngân hàng</b> (điền tay trong file trước khi tải lên):<br>${nhe.map(x => '• ' + esc(x.ma) + ' · ' + esc(x.ten)).join('<br>')}</div>` : ''}
        ${j.boQua.length ? `<div class="mtt-nho">Bỏ qua: ${j.boQua.map(x => esc(x.ma) + ' (' + esc(x.lyDo) + ')').join(', ')}</div>` : ''}
        <div style="margin-top:12px"><button type="button" class="btn btn-y" data-act="dong">Xong</button></div></div>`, 'ck');
  }

  /* ───────── uỷ quyền (trưởng phòng kế toán, không cần admin) ───────── */
  let UQ = null;
  async function veUyQuyen() {
    const noi = $('mttNoi');
    const dangO = !!noi.querySelector('#mttUqDoi');   // đang ở sẵn tab Phân quyền (vd vừa lưu) hay mới chuyển sang: phải xét TRƯỚC khi xoá nội dung
    noi.innerHTML = '<div class="mtt-trong">⏳ Đang tải…</div>';
    try { UQ = await goi('tt_uq_list', {}); } catch (e) { noi.innerHTML = ''; return baoLoi(e); }
    if (!dangO || UQ_MO_LUC == null) UQ_MO_LUC = UQ.luc;
    const mai = new Date(Date.now() + 7 * 3600e3 + 7 * 86400e3).toISOString().slice(0, 10), max = new Date(Date.now() + 7 * 3600e3 + UQ.maxNgay * 86400e3).toISOString().slice(0, 10);
    const theo = new Map(); UQ.dangCo.forEach(r => { if (!theo.has(r.taiKhoan)) theo.set(r.taiKhoan, []); theo.get(r.taiKhoan).push(r); });
    const bloc = (ten, mau, ds) => `<div class="mtt-uq-nhom" style="--mau:${mau}"><div class="mtt-uq-nt">${ten}</div><div class="mtt-uq-q">${ds.map(k => `<label><input type="checkbox" data-uqq="${esc(k)}"><span>${esc(UQ.quyenDuocCap[k])}<em class="mtt-uq-dem" data-dem="${esc(k)}"></em></span></label>`).join('')}</div></div>`;
    const coKeys = Object.keys(UQ.quyenDuocCap), daDung = new Set();
    const nhomHtml = UQ_NHOM.map(([ten, mau, ks]) => { const ds = ks.filter(k => coKeys.includes(k)); ds.forEach(k => daDung.add(k)); return ds.length ? bloc(ten, mau, ds) : ''; }).join('')
      + (coKeys.filter(k => !daDung.has(k)).length ? bloc('Khác', '#6B7280', coKeys.filter(k => !daDung.has(k))) : '');
    noi.innerHTML = `<div class="mtt-box" style="border-color:#7C3AED"><h5>🔑 Phân quyền Thanh toán</h5>
      <div class="mtt-nho" style="margin-bottom:8px">Làm 3 bước: <b>① chọn người và phạm vi</b> (gõ để tìm, chọn được nhiều), <b>② tick quyền</b>, <b>③ bấm Lưu thay đổi</b>. Ô quyền luôn cho thấy quyền <b>đang có</b> của những người và phạm vi đang chọn. Tick thêm là cấp, bỏ tick là thu hồi, và <b>chỉ lưu khi bấm Lưu thay đổi</b> (dòng màu xanh/đỏ chỉ là xem trước). Mọi thay đổi đều lưu lịch sử.</div>
      <div class="mtt-nho" style="margin-bottom:8px"><span class="mtt-uq-khoa">🔒 Admin quản</span> Ở đây chỉ phân quyền <b>nghiệp vụ kế toán</b>. Quyền lập đề nghị, trưởng Vận hành, trưởng QC, kế toán trưởng, Tổng Giám đốc và tạo tài khoản mới là việc của admin: những người đang giữ các quyền đó chỉ xem được, không sửa. Riêng người <b>đề nghị trực tiếp</b> thì thêm bớt được hạng mục bằng nút 🏷️ ở danh sách bên dưới.</div>
      <div class="mtt-uq-b" style="--mau:#2563EB"><div class="mtt-uq-bt">① Chọn người và phạm vi</div>
      <div class="mtt-hai">
        <div class="mtt-truong mtt-uq-pick"><span>Người được cấp * <span class="mtt-nho" id="mttUqTkDem"></span></span>
          <input id="mttUqTkTim" type="search" class="mtt-uq-tim" placeholder="🔎 Gõ tên hoặc tài khoản để tìm…" autocomplete="off">
          <div class="mtt-uq-ds" id="mttUqTkDs">${UQ.taiKhoan.filter(t => t.username !== UQ.toi).map(t => `<label${t.adminQuan ? ' class="is-khoa" title="' + esc(LOI.ADMIN_QUAN) + '"' : ''} data-q="${esc(norm(t.hoTen + ' ' + t.username + ' ' + (t.chiNhanh || '')))}"><input type="checkbox" data-uqtk="${esc(t.username)}"${t.adminQuan ? ' disabled' : ''}><span>${esc(t.hoTen)}${t.chiNhanh ? ' · ' + esc(t.chiNhanh) : ''} <i class="mtt-nho">(${esc(t.username)})</i></span>${t.adminQuan ? '<span class="mtt-uq-khoa">🔒 Admin quản</span>' : ''}</label>`).join('')}</div>
          <div class="mtt-uq-lenh"><button type="button" class="btn btn-ghost btn-sm" data-act="uqChonHet" data-k="tk">Chọn các mục đang hiện</button><button type="button" class="btn btn-ghost btn-sm" data-act="uqBoHet" data-k="tk">Bỏ chọn hết</button></div>
          <div class="mtt-uq-chips" id="mttUqTkChip"></div></div>
        <div class="mtt-truong mtt-uq-pick"><span>Phạm vi (chọn một hoặc nhiều) <span class="mtt-nho" id="mttUqPvDem"></span></span>
          <input id="mttUqPvTim" type="search" class="mtt-uq-tim" placeholder="🔎 Gõ tên chi nhánh để tìm…" autocomplete="off">
          <div class="mtt-uq-ds" id="mttUqPvDs">${UQ.phamVi.map(p => `<label data-q="${esc(norm(p.ten))}"><input type="checkbox" data-uqpv="${esc(p.id)}"><span>${esc(p.ten)}</span></label>`).join('')}</div>
          <div class="mtt-uq-lenh"><button type="button" class="btn btn-ghost btn-sm" data-act="uqChonHet" data-k="pv">Chọn các mục đang hiện</button><button type="button" class="btn btn-ghost btn-sm" data-act="uqBoHet" data-k="pv">Bỏ chọn hết</button></div>
          <div class="mtt-uq-chips" id="mttUqPvChip"></div></div>
      </div></div>
      <div class="mtt-uq-b" style="--mau:#7C3AED"><div class="mtt-uq-bt">② Tick quyền</div>
        <div class="mtt-nho" style="margin-bottom:6px">Ô tick tự tính lại mỗi khi đổi người hoặc phạm vi: <span class="mtt-uq-kh">☑ tất cả đang có</span> <span class="mtt-uq-kh">▣ một số đang có (bấm để cấp cho tất cả)</span> <span class="mtt-uq-kh">☐ chưa ai có</span></div>
        <div id="mttUqHienCo" class="mtt-nho" style="margin:4px 0 8px"></div>
        ${nhomHtml}</div>
      <div class="mtt-uq-b" style="--mau:#15803D"><div class="mtt-uq-bt">③ Thời hạn, lý do và lưu</div>
      <div class="mtt-hai">
        <label class="mtt-truong">Thời hạn (áp cho quyền mới tick)<select id="mttUqKieu"><option value="co_dinh">Cố định (làm lâu dài)</option><option value="co_han">Có hạn (uỷ quyền làm thay)</option></select></label>
        <label class="mtt-truong" id="mttUqDenO" style="display:none">Đến hết ngày *<input id="mttUqDen" type="date" value="${mai}" min="${homNay()}" max="${max}"></label>
        <label class="mtt-truong">Lý do<input id="mttUqLy" maxlength="200" placeholder="vd: nghỉ phép 3 ngày / đổi việc"></label>
      </div>
      <div id="mttUqDoi" class="mtt-nho" style="margin:8px 0"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-y" data-act="uqCap">💾 Lưu thay đổi</button>
      <button type="button" class="btn btn-ghost" data-act="uqXem">🔄 Xem quyền hiện tại</button>
      <button type="button" class="btn btn-ghost" data-act="uqLs">📜 Lịch sử thay đổi</button>
      <button type="button" class="btn btn-ghost" data-act="uqKp">🛟 Khôi phục về mốc cũ…</button>
      <button type="button" class="btn btn-ghost" data-act="uqXls">📥 Tải Excel danh sách quyền</button></div></div></div>
      <div id="mttUqLsBox"></div>
      <div id="mttUqKpBox"></div>
      <div class="mtt-box" id="mttUqDsBox"><h5>👥 Đang có quyền Thanh toán <span class="mtt-nho" id="mttUqDsDem"></span></h5>
        <div class="mtt-hai mtt-uq-loc">
          <label class="mtt-truong">Tìm họ tên / tài khoản<input id="mttUqLQ" type="search" value="${esc(UQ_L.q)}" placeholder="🔎 vd: mai phuong" autocomplete="off"></label>
          <label class="mtt-truong">Phạm vi<input id="mttUqLPv" type="search" list="mttUqLPvDl" value="${esc(UQ_L.pv)}" placeholder="🔎 Toàn chuỗi hoặc tên chi nhánh" autocomplete="off"><datalist id="mttUqLPvDl">${UQ.phamVi.map(p => `<option value="${esc(p.ten)}">`).join('')}</datalist></label>
          <label class="mtt-truong">Thời hạn<select id="mttUqLHan"><option value="">Tất cả</option><option value="co_dinh">Cố định</option><option value="co_han">Có hạn</option><option value="sap_het">Có hạn, sắp hết (30 ngày)</option></select></label>
          <label class="mtt-truong">Quyền<select id="mttUqLQuyen"><option value="">Tất cả quyền</option><option value="NHAY">⚠️ Quyền nhạy cảm (chi tiền, lập lệnh, xem STK, Tổng GĐ)</option>${Object.entries(uqQuyenLoc()).map(([k, v]) => `<option value="${esc(k)}">${esc(v.split(':')[0])}</option>`).join('')}</select></label>
        </div>
        <div id="mttUqDsList"></div></div>`;
    $('mttUqLHan').value = UQ_L.han; $('mttUqLQuyen').value = UQ_L.quyen;
    uqVeDs();
    uqTickHienCo();
  }
  const UQ_NHOM = [
    ['📝 Lập phiếu và xem', '#2563EB', ['THANHTOAN.TAO', 'THANHTOAN.TAO_MUA', 'THANHTOAN.TAO_PB', 'THANHTOAN.TAO_TT', 'THANHTOAN.XEM']],
    ['✅ Duyệt nhu cầu', '#7C3AED', ['THANHTOAN.NHU_CAU', 'THANHTOAN.NHU_CAU_QC']],
    ['🧾 Kế toán', '#0D9488', ['THANHTOAN.KT_THUCHI', 'THANHTOAN.KT_KHO', 'THANHTOAN.LAP_LENH', 'THANHTOAN.CHI', 'THANHTOAN.XEM_STK']],
    ['🏛️ Duyệt cấp cao', '#B45309', ['THANHTOAN.DUYET', 'THANHTOAN.DUYET_CAO']],
    ['📚 Danh mục và báo cáo', '#DB2777', ['THANHTOAN.DANHMUC', 'THANHTOAN.BAOCAO']]
  ];
  let UQ_Y = new Map();            // quyền → 'them' | 'bo': điều người dùng vừa tick/bỏ tick, CHƯA lưu; xoá mỗi khi đổi người/phạm vi
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const uqTkChon = () => [...document.querySelectorAll('[data-uqtk]:checked')].map(x => x.dataset.uqtk);
  const uqPvChon = () => [...document.querySelectorAll('[data-uqpv]:checked')].map(x => x.dataset.uqpv);
  const uqPvTen = id => id === 'TATCA' ? 'TATCA' : 'CN:' + id;
  const uqTenNguoi = u => ((UQ && UQ.taiKhoan.find(t => t.username === u)) || {}).hoTen || u;
  const uqTenPv = id => ((UQ && UQ.phamVi.find(p => p.id === id)) || {}).ten || id;
  /** Quyền để lọc danh sách: quyền được cấp + quyền admin quản mà đang có người giữ. */
  const uqQuyenLoc = () => UQ.dangCo.reduce((o, r) => (o[r.quyen] || (o[r.quyen] = r.quyenTen), o), Object.assign({}, UQ.quyenDuocCap));
  const uqTenQ = k => ((UQ && UQ.quyenDuocCap[k]) || k).split(':')[0];
  const uqCap_ = (u, pv) => new Set(UQ.dangCo.filter(r => r.taiKhoan === u && r.phamVi === uqPvTen(pv)).map(r => r.quyen));
  function uqCapDoi() {            // mọi cặp người × phạm vi đang chọn, kèm bộ quyền hiện có
    const cap = []; for (const u of uqTkChon()) for (const pv of uqPvChon()) cap.push({ u, pv, cu: uqCap_(u, pv) });
    return cap;
  }
  /** Lọc danh sách theo chữ gõ; giữ nguyên ô đã tick. */
  function uqLoc(tim, ds) {
    const q = norm(tim).trim();
    ds.querySelectorAll('[data-q]').forEach(l => { l.style.display = (!q || norm(l.dataset.q).includes(q)) ? '' : 'none'; });
  }
  /** Tính lại toàn bộ ô quyền theo người/phạm vi đang chọn (+ điều vừa tick chưa lưu). */
  function uqVeTick() {
    const cap = uqCapDoi();
    document.querySelectorAll('[data-uqq]').forEach(x => {
      const k = x.dataset.uqq, n = cap.filter(c => c.cu.has(k)).length;
      const d = !cap.length || n === 0 ? 'none' : n === cap.length ? 'all' : 'some', y = UQ_Y.get(k);
      x.checked = y === 'them' ? true : y === 'bo' ? false : d === 'all';
      x.indeterminate = !y && d === 'some';
      const lb = x.closest('label');
      lb.className = y ? (y === 'them' ? 'is-them' : 'is-bo') : d === 'all' ? 'is-all' : d === 'some' ? 'is-some' : '';
      const em = lb.querySelector('[data-dem]');
      em.textContent = y === 'them' ? ' · sẽ cấp' : y === 'bo' ? ' · sẽ thu hồi' : (cap.length > 1 && n ? ' · đang có ' + n + '/' + cap.length : (cap.length === 1 && n ? ' · đang có' : ''));
    });
  }
  /** Đổi lựa chọn người/phạm vi: bỏ điều chưa lưu, tính lại tick, chip, bảng quyền hiện có. */
  function uqTickHienCo() {
    if (!UQ || !$('mttUqDoi')) return;
    UQ_Y = new Map();
    const tks = uqTkChon(), pvs = uqPvChon();
    $('mttUqTkDem').textContent = tks.length ? '· đã chọn ' + tks.length : '';
    $('mttUqPvDem').textContent = pvs.length ? '· đã chọn ' + pvs.length : '';
    const chip = (k, v, t) => '<button type="button" class="mtt-uq-chip" data-act="uqBo" data-k="' + k + '" data-v="' + esc(v) + '" title="Bỏ chọn">' + esc(t) + ' ✕</button>';
    $('mttUqTkChip').innerHTML = tks.map(u => chip('tk', u, uqTenNguoi(u))).join('');
    $('mttUqPvChip').innerHTML = pvs.map(p => chip('pv', p, uqTenPv(p))).join('');
    const cap = uqCapDoi();
    $('mttUqHienCo').innerHTML = !cap.length ? '<i>Chọn ít nhất một người và một phạm vi ở bước ①.</i>'
      : '<b>Đang có:</b>' + cap.slice(0, 12).map(c => '<div>' + esc(uqTenNguoi(c.u)) + ' · ' + esc(uqTenPv(c.pv)) + ': ' + (c.cu.size ? [...c.cu].map(k => '<span class="mtt-pill" style="--mau:#15803D">' + esc(uqTenQ(k)) + '</span>').join(' ') : '<span class="mtt-nho">chưa có quyền Thanh toán ở phạm vi này</span>') + '</div>').join('')
        + (cap.length > 12 ? '<div class="mtt-nho">… và ' + (cap.length - 12) + ' cặp nữa</div>' : '');
    uqVeTick(); uqTomTat();
  }
  /** Bấm một ô quyền: đổi ý định (chưa lưu). Ô "một số có": bấm 1 lần = cấp cho tất cả, 2 lần = thu hồi tất cả, 3 lần = để nguyên. */
  function uqBamQuyen(k) {
    const cap = uqCapDoi();
    if (!cap.length) { C.toast('Chọn ít nhất một người và một phạm vi trước.', 'bad'); uqVeTick(); return; }
    const n = cap.filter(c => c.cu.has(k)).length, d = n === 0 ? 'none' : n === cap.length ? 'all' : 'some';
    const chuoi = d === 'all' ? [undefined, 'bo'] : d === 'none' ? [undefined, 'them'] : [undefined, 'them', 'bo'];
    const nx = chuoi[(chuoi.indexOf(UQ_Y.get(k)) + 1) % chuoi.length];
    if (nx) UQ_Y.set(k, nx); else UQ_Y.delete(k);
    uqVeTick(); uqTomTat();
  }
  /** Xem trước: từng cặp người × phạm vi sẽ được cấp / thu hồi gì. */
  function uqTomTat() {
    if (!UQ || !$('mttUqDoi')) return;
    const cap = uqCapDoi();
    UQ_DK = { nBo: 0, nCap: 0, cap: [] };
    if (!cap.length) { $('mttUqDoi').textContent = 'Chọn ít nhất một người và một phạm vi.'; return; }
    const dong = [];
    for (const c of cap) {
      const them = [...UQ_Y].filter(([k, v]) => v === 'them' && !c.cu.has(k)).map(([k]) => k);
      const bo = [...UQ_Y].filter(([k, v]) => v === 'bo' && c.cu.has(k)).map(([k]) => k);
      UQ_DK.nCap += them.length; UQ_DK.nBo += bo.length;
      if (them.length || bo.length) {
        UQ_DK.cap.push({ u: c.u, pv: c.pv, quyen: [...c.cu].filter(k => !bo.includes(k)).concat(them) });
        dong.push('<div>' + esc(uqTenNguoi(c.u)) + ' · ' + esc(uqTenPv(c.pv)) + ': '
          + (them.length ? '<span style="color:#15803D">cấp ' + them.map(uqTenQ).map(esc).join(', ') + '</span>' : '')
          + (them.length && bo.length ? ' · ' : '')
          + (bo.length ? '<span style="color:var(--bad)">thu hồi ' + bo.map(uqTenQ).map(esc).join(', ') + '</span>' : '') + '</div>');
      }
    }
    $('mttUqDoi').innerHTML = dong.length
      ? '<b>Chưa lưu. Sẽ lưu khi bấm Lưu thay đổi (' + UQ_DK.cap.length + ' cặp người × phạm vi):</b>' + dong.join('')
      : 'Chưa có thay đổi nào so với quyền hiện tại.';
  }
  let UQ_DK = { nBo: 0, nCap: 0, cap: [] };
  document.addEventListener('change', e => {
    const t = e.target; if (!t) return;
    if (t.matches && (t.matches('[data-uqtk]') || t.matches('[data-uqpv]'))) uqTickHienCo();
    else if (t.id === 'mttUqKieu' && $('mttUqDenO')) $('mttUqDenO').style.display = t.value === 'co_han' ? '' : 'none';
    else if (t.matches && t.matches('[data-uqq]')) uqBamQuyen(t.dataset.uqq);
  });
  document.addEventListener('input', e => {
    const t = e.target; if (!t) return;
    if (t.id === 'mttUqTkTim') uqLoc(t.value, $('mttUqTkDs'));
    else if (t.id === 'mttUqPvTim') uqLoc(t.value, $('mttUqPvDs'));
  });
  /** Nút: chọn các mục đang hiện / bỏ chọn hết / bỏ một chip. */
  function uqLenh(act, a) {
    const sel = a.dataset.k === 'tk' ? '[data-uqtk]' : '[data-uqpv]';
    if (act === 'uqBo') { const x = document.querySelector(sel.replace(']', '="' + a.dataset.v + '"]')); if (x) x.checked = false; }
    else if (act === 'uqBoHet') document.querySelectorAll(sel).forEach(x => { x.checked = false; });
    else document.querySelectorAll(sel).forEach(x => { if (!x.disabled && x.closest('label').style.display !== 'none') x.checked = true; });
    uqTickHienCo();
  }
  async function uqCap(nut) {
    const tks = uqTkChon(), pvs = uqPvChon();
    if (!tks.length) return C.toast(LOI.KHONG_CO_TAI_KHOAN, 'bad');
    if (!pvs.length) return C.toast('Chọn ít nhất một phạm vi.', 'bad');
    if ($('mttUqKieu').value === 'co_han' && !$('mttUqDen').value) return C.toast(LOI.CAN_NGAY_HET_HAN, 'bad');
    uqTomTat();
    const doi = UQ_DK.cap;
    if (!doi.length) return C.toast(LOI.KHONG_THAY_DOI, 'bad');
    if (doi.length > 1) {
      const ok = await hoi('Xác nhận lưu ' + doi.length + ' cặp', 'Sẽ cấp ' + UQ_DK.nCap + ' quyền và thu hồi ' + UQ_DK.nBo + ' quyền cho ' + doi.length + ' cặp người × phạm vi. Ghi chú (không bắt buộc):', false);
      if (ok == null) return;
    }
    const den = $('mttUqKieu').value === 'co_han' ? $('mttUqDen').value : '', ly = $('mttUqLy').value.trim();
    await lamRoi(async () => {
      let them = 0, bo = 0;
      for (const c of doi) {
        const j = await goi('tt_uq_dat', { taikhoan: c.u, quyen: c.quyen, phamVi: c.pv, den, lyDo: ly });
        them += j.them; bo += j.bo;
      }
      C.toast('Đã lưu ' + doi.length + ' cặp: cấp ' + them + ', thu hồi ' + bo + ' quyền.', 'ok');
      await veUyQuyen();
      document.querySelectorAll('[data-uqtk]').forEach(x => { x.checked = tks.includes(x.dataset.uqtk); });
      document.querySelectorAll('[data-uqpv]').forEach(x => { x.checked = pvs.includes(x.dataset.uqpv); });
      uqTickHienCo();
    }, nut);
  }
  /* ───── danh sách "Đang có quyền": gom theo người, lọc, xem thêm ───── */
  let UQ_L = { q: '', pv: '', han: '', quyen: '', hien: 5 }, UQ_MO_LUC = null, UQ_KP = null;
  const UQ_NHAY = new Set(['THANHTOAN.CHI', 'THANHTOAN.LAP_LENH', 'THANHTOAN.XEM_STK', 'THANHTOAN.DUYET_CAO']);
  const uqLocBat = () => !!(UQ_L.pv || UQ_L.han || UQ_L.quyen);
  function uqHopLoc(r) {
    const L = UQ_L;
    if (L.pv && !norm(r.phamViTen).includes(norm(L.pv))) return false;
    if (L.han === 'co_dinh' && r.denLuc) return false;
    if (L.han === 'co_han' && !r.denLuc) return false;
    if (L.han === 'sap_het' && !(r.denLuc && Date.parse(r.denLuc) - UQ.luc <= 30 * 86400e3)) return false;
    if (L.quyen === 'NHAY' ? !UQ_NHAY.has(r.quyen) : (L.quyen && r.quyen !== L.quyen)) return false;
    return true;
  }
  function uqVeDs() {
    const lst = $('mttUqDsList'); if (!lst || !UQ) return;
    const theo = new Map(); UQ.dangCo.forEach(r => { if (!theo.has(r.taiKhoan)) theo.set(r.taiKhoan, []); theo.get(r.taiKhoan).push(r); });
    const L = UQ_L, kq = [...theo.entries()].filter(([u, ds]) => (!L.q || norm(ds[0].hoTen + ' ' + u).includes(norm(L.q))) && (!uqLocBat() || ds.some(uqHopLoc)));
    const thay = kq.slice(0, L.hien);
    const gom = ds => { const g = new Map(); ds.forEach(r => { const k = r.phamVi + '|' + (r.denLuc || ''); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }); return [...g.values()]; };
    const the = ([u, ds], i) => `<div class="mtt-uq-the" style="animation-delay:${Math.min(i, 8) * 25}ms"><div class="gt"><div><b>${esc(ds[0].hoTen)}</b> <span class="mtt-nho">${esc(u)}</span>${ds[0].adminQuan ? ' <span class="mtt-uq-khoa">🔒 Admin quản</span>' : ''}</div>
      ${gom(ds).map(g => `<div class="mtt-uq-gd"><div class="mtt-nho">📍 ${esc(g[0].phamViTen)} · ${g[0].denLuc ? '⏳ đến ' + dmy(g[0].denLuc) : '🔒 cố định'} · cấp bởi ${esc([...new Set(g.map(x => x.nguoiCap))].join(', '))}</div>
        <div class="mtt-uq-pills">${g.map(r => `<span class="mtt-pill${uqLocBat() && uqHopLoc(r) ? ' hit' : ''}" style="--mau:${UQ_NHAY.has(r.quyen) ? '#EA580C' : r.denLuc ? '#7C3AED' : '#15803D'}" title="${esc(r.lyDo || '')}">${UQ_NHAY.has(r.quyen) ? '⚠️ ' : ''}${esc(r.quyenTen.split(':')[0])}${r.adminQuan ? '' : `<button type="button" class="mtt-uq-x" data-act="uqThu" data-id="${r.id}" data-ten="${esc(r.hoTen + ': ' + r.quyenTen)}" title="Thu hồi quyền này">✕</button>`}</span>`).join('')}</div></div>`).join('')}</div>
      ${u !== UQ.toi && ds.some(r => r.quyen === 'THANHTOAN.TAO_TT') ? `<div class="mtt-uq-hd"><button type="button" class="btn btn-ghost btn-sm" data-act="uqHm" data-u="${esc(u)}">🏷️ Hạng mục được đề nghị (${(UQ.soHm || {})[u] || 0})</button></div>` : ''}
      ${ds[0].adminQuan ? '' : `<div class="mtt-uq-hd"><button type="button" class="btn btn-ghost btn-sm" data-act="uqSua" data-u="${esc(u)}">✏️ Sửa quyền</button><button type="button" class="btn btn-ghost btn-sm" style="color:var(--bad)" data-act="uqThuHet" data-u="${esc(u)}">🗑 Thu hồi hết</button></div>`}</div>`;
    $('mttUqDsDem').textContent = '(' + (kq.length === theo.size ? theo.size + ' người' : kq.length + '/' + theo.size + ' người khớp bộ lọc') + ')';
    lst.innerHTML = (thay.map(the).join('') || '<div class="mtt-nho">' + (theo.size ? 'Không có ai khớp bộ lọc.' : 'Chưa ai có quyền.') + '</div>')
      + (kq.length > thay.length ? `<button type="button" class="btn btn-ghost" data-act="uqLXem">⬇️ Xem thêm (còn ${kq.length - thay.length} người)</button>` : '')
      + (L.hien > 5 && kq.length > 5 ? ' <button type="button" class="btn btn-ghost" data-act="uqLGon">⬆️ Thu gọn</button>' : '');
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t) return;
    if (t.id === 'mttUqLQ') { UQ_L.q = t.value; UQ_L.hien = 5; uqVeDs(); }
    else if (t.id === 'mttUqLPv') { UQ_L.pv = t.value; UQ_L.hien = 5; uqVeDs(); }
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t) return;
    if (t.id === 'mttUqLHan') { UQ_L.han = t.value; UQ_L.hien = 5; uqVeDs(); }
    else if (t.id === 'mttUqLQuyen') { UQ_L.quyen = t.value; UQ_L.hien = 5; uqVeDs(); }
  });
  /** "Sửa quyền": chọn sẵn người đó và các phạm vi họ đang có ở bước ①, rồi cuộn lên. */
  function uqSua(a) {
    const u = a.dataset.u, ds = UQ.dangCo.filter(r => r.taiKhoan === u), pvs = new Set(ds.map(r => r.phamVi === 'TATCA' ? 'TATCA' : r.phamVi.replace(/^CN:/, '')));
    document.querySelectorAll('[data-uqtk]').forEach(x => { x.checked = x.dataset.uqtk === u; });
    document.querySelectorAll('[data-uqpv]').forEach(x => { x.checked = pvs.has(x.dataset.uqpv); });
    $('mttUqTkTim').value = ''; $('mttUqPvTim').value = ''; uqLoc('', $('mttUqTkDs')); uqLoc('', $('mttUqPvDs'));
    uqTickHienCo();
    $('mttUqTkTim').closest('.mtt-uq-b').scrollIntoView({ behavior: 'smooth', block: 'start' });
    C.toast('Đã chọn ' + ((ds[0] || {}).hoTen || u) + ' (' + pvs.size + ' phạm vi). Tick quyền ở bước ② rồi bấm Lưu thay đổi.', 'ok');
  }
  /** Hạng mục mà người "đề nghị trực tiếp" được chọn: kế toán trưởng tự thêm bớt (29/12/2026); quyền lập phiếu vẫn do admin cấp. */
  async function uqHm(a) {
    const u = a.dataset.u, ten = (UQ.dangCo.find(r => r.taiKhoan === u) || {}).hoTen || u;
    await lamRoi(async () => {
      const j = await goi('tt_hm_giao', { taikhoan: u }), co = new Set(j.giao);
      const d = moLop(`<div class="mtt-dau"><h4>🏷️ Hạng mục của ${esc(ten)}</h4><button type="button" data-act="dong" aria-label="Đóng">✕</button></div>
        <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-nho" style="margin-bottom:8px">Khi lập đề nghị trực tiếp, người này chỉ chọn được các hạng mục có tick. Phiếu đã lập trước đó giữ nguyên.</div>
        <div class="mtt-truong mtt-uq-pick"><span>Đang chọn <b id="mttHmDem"></b></span>
          <input id="mttHmTim" type="search" class="mtt-uq-tim" placeholder="🔎 Gõ tên hạng mục, không cần dấu…" autocomplete="off">
          <div class="mtt-uq-ds" id="mttHmDs" style="max-height:46vh">${j.hangMuc.map(h => `<label data-q="${esc(norm(h.ten + ' ' + h.ma))}"><input type="checkbox" value="${esc(h.ma)}"${co.has(h.ma) ? ' checked' : ''}><span>${esc(h.ten)}</span></label>`).join('')}</div>
          <div class="mtt-uq-lenh"><button type="button" class="btn btn-ghost btn-sm" id="mttHmHet">Chọn các mục đang hiện</button><button type="button" class="btn btn-ghost btn-sm" id="mttHmBo">Bỏ các mục đang hiện</button></div></div>
        <div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn btn-y" id="mttHmLuu">💾 Lưu hạng mục</button><button type="button" class="btn btn-ghost" data-act="dong">Thôi</button></div></div>`, 'hm');
      const o = [...d.querySelectorAll('#mttHmDs input')], dem = () => { d.querySelector('#mttHmDem').textContent = o.filter(x => x.checked).length + '/' + o.length; };
      const dat = v => { o.forEach(x => { if (x.closest('label').offsetParent) x.checked = v; }); dem(); };
      dem(); d.querySelector('#mttHmDs').addEventListener('change', dem);
      d.querySelector('#mttHmTim').addEventListener('input', e => uqLoc(e.target.value, d.querySelector('#mttHmDs')));
      d.querySelector('#mttHmHet').onclick = () => dat(true); d.querySelector('#mttHmBo').onclick = () => dat(false);
      d.querySelector('#mttHmLuu').onclick = e => {
        const ds = o.filter(x => x.checked).map(x => x.value), an = j.giao.filter(m => !j.hangMuc.some(h => h.ma === m));   // mục đang ẩn: giữ nguyên
        if (!ds.length) return C.toast('Chọn ít nhất 1 hạng mục. Muốn ngừng hẳn quyền lập đề nghị thì báo admin.', 'bad');
        lamRoi(async () => { await goi('tt_hm_giao_luu', { taikhoan: u, ds: ds.concat(an) }); dongDung(d); UQ.soHm = Object.assign({}, UQ.soHm, { [u]: ds.length }); uqVeDs(); C.toast('Đã lưu ' + ds.length + ' hạng mục cho ' + ten + '.', 'ok'); }, e.currentTarget);
      };
    }, a);
  }
  async function uqThuHet(a) {
    const u = a.dataset.u, ds = UQ.dangCo.filter(r => r.taiKhoan === u); if (!ds.length) return;
    const pvs = [...new Set(ds.map(r => r.phamVi))];
    const ly = await hoi('Thu hồi HẾT quyền Thanh toán', ds[0].hoTen + ': thu hồi ' + ds.length + ' quyền ở ' + pvs.length + ' phạm vi. Ghi chú (không bắt buộc):', false);
    if (ly == null) return;
    await lamRoi(async () => {
      let bo = 0;
      for (const pv of pvs) { const j = await goi('tt_uq_dat', { taikhoan: u, quyen: [], phamVi: pv === 'TATCA' ? 'TATCA' : pv.replace(/^CN:/, ''), lyDo: ly || 'Thu hồi hết' }); bo += j.bo; }
      C.toast('Đã thu hồi ' + bo + ' quyền của ' + ds[0].hoTen + '.', 'ok');
      await veUyQuyen();
    }, a);
  }
  /* ───── khôi phục về một mốc (dựng lại từ lịch sử, xem trước rồi mới áp dụng) ───── */
  const uqGio = ms => { const d = new Date(ms + 7 * 3600e3).toISOString(); return d.slice(8, 10) + '/' + d.slice(5, 7) + ' ' + d.slice(11, 16); };
  async function uqKp(nut) {
    await lamRoi(async () => {
      const j = await goi('tt_uq_moc', {});
      const dauNgay = Math.floor((UQ.luc + 7 * 3600e3) / 86400e3) * 86400e3 - 7 * 3600e3;
      const mocs = [[UQ_MO_LUC, 'Lúc mở tab Phân quyền (' + uqGio(UQ_MO_LUC || 0) + ')'], [dauNgay, 'Đầu ngày hôm nay (00:00)']].filter(x => x[0] && x[0] < UQ.luc - 1000)
        .concat(j.ds.map(x => [x.luc, 'Trước lần lưu lúc ' + uqGio(Date.parse(x.thoiDiem)) + ' của ' + (x.nguoi || '?') + ' (cấp ' + x.cap + ', thu ' + x.thu + ')']));
      UQ_KP = null;
      $('mttUqKpBox').innerHTML = `<div class="mtt-box" style="border-color:#0D9488"><h5>🛟 Khôi phục quyền về một mốc cũ</h5>
        <div class="mtt-nho" style="margin-bottom:8px">Chọn mốc, bấm <b>Xem trước</b> để biết sẽ cấp lại và thu hồi những quyền nào. Chỉ khi bấm <b>Áp dụng</b> mới đổi. Việc khôi phục có ghi lịch sử và hoàn tác được bằng cách khôi phục về mốc ngay trước đó. Không động tới các quyền và những người do admin quản. Chỉ khôi phục trong 90 ngày gần đây.</div>
        <label class="mtt-truong">Mốc khôi phục<select id="mttUqKpMoc">${mocs.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('') || '<option value="">(chưa có mốc nào)</option>'}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn btn-y" data-act="uqKpXem">👁 Xem trước</button><button type="button" class="btn btn-ghost" data-act="uqKpDong">Đóng</button></div>
        <div id="mttUqKpKq" style="margin-top:8px"></div></div>`;
      $('mttUqKpBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, nut);
  }
  async function uqKpXem(nut) {
    const luc = +$('mttUqKpMoc').value; if (!luc) return C.toast('Chọn một mốc.', 'bad');
    await lamRoi(async () => {
      const j = await goi('tt_uq_khoiphuc_xem', { luc });
      UQ_KP = { luc, soCap: j.cap.length, soThu: j.thu.length };
      const dong = (x, ky, mau) => `<div style="color:${mau}">${ky} <b>${esc(x.hoTen)}</b> · ${esc(x.phamViTen)}: ${esc(x.quyenTen.split(':')[0])}${x.lyDo ? ' <i>(' + esc(x.lyDo) + ')</i>' : ''}</div>`;
      const ds = j.cap.map(x => dong(x, '➕ Cấp lại', '#15803D')).concat(j.thu.map(x => dong(x, '➖ Thu hồi', 'var(--bad)')), j.boQua.map(x => dong(x, '⏭ Bỏ qua', '#6B7280')));
      $('mttUqKpKq').innerHTML = '<b>Bản xem trước (về ' + uqGio(luc) + '):</b> cấp lại ' + j.cap.length + ', thu hồi ' + j.thu.length + (j.boQua.length ? ', bỏ qua ' + j.boQua.length : '') + '<div style="margin:6px 0">'
        + (ds.slice(0, 60).join('') || 'Không có gì khác so với mốc này.') + (ds.length > 60 ? '<div class="mtt-nho">… và ' + (ds.length - 60) + ' dòng nữa</div>' : '') + '</div>'
        + (j.cap.length + j.thu.length ? '<button type="button" class="btn btn-y" data-act="uqKpAp">✅ Áp dụng khôi phục</button>' : '');
    }, nut);
  }
  async function uqKpAp(nut) {
    if (!UQ_KP) return;
    const k = UQ_KP, ok = await hoi('Xác nhận khôi phục', 'Khôi phục quyền Thanh toán về ' + uqGio(k.luc) + ': cấp lại ' + k.soCap + ', thu hồi ' + k.soThu + ' quyền. Ghi chú (không bắt buộc):', false);
    if (ok == null) return;
    await lamRoi(async () => {
      const j = await goi('tt_uq_khoiphuc', k);
      UQ_KP = null; C.toast('Đã khôi phục: cấp lại ' + j.cap + ', thu hồi ' + j.thu + ' quyền (' + j.nguoi + ' người).', 'ok');
      await veUyQuyen();
    }, nut);
  }
  /* ───── tải Excel danh sách quyền (chỉ để xem / lưu giữ, không dùng để nạp lại) ───── */
  async function uqXls(nut) {
    await lamRoi(async () => {
      await C.napXLSX();
      const XL = window.XLSX, ws = {}, nen = { fgColor: { rgb: '4B1272' } };
      const vien = { top: { style: 'thin', color: { rgb: 'D9CCEB' } }, bottom: { style: 'thin', color: { rgb: 'D9CCEB' } }, left: { style: 'thin', color: { rgb: 'D9CCEB' } }, right: { style: 'thin', color: { rgb: 'D9CCEB' } } };
      const cot = ['STT', 'Họ tên', 'Tài khoản', 'Quyền', 'Phạm vi', 'Hiệu lực', 'Ngày cấp', 'Người cấp', 'Lý do'];
      const hang = UQ.dangCo.slice().sort((a, b) => a.hoTen.localeCompare(b.hoTen, 'vi') || a.quyenTen.localeCompare(b.quyenTen, 'vi'))
        .map((r, i) => [i + 1, r.hoTen, r.taiKhoan, r.quyenTen, r.phamViTen, r.denLuc ? 'Có hạn đến ' + dmy(r.denLuc) : 'Cố định', r.tuLuc ? dmy(r.tuLuc) : '', r.nguoiCap, r.lyDo]);
      cot.forEach((t, c) => { ws[XL.utils.encode_cell({ r: 0, c })] = { t: 's', v: t, s: { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: nen, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: vien } }; });
      hang.forEach((h, r) => h.forEach((v, c) => { ws[XL.utils.encode_cell({ r: r + 1, c })] = c === 0 ? { t: 'n', v, s: { border: vien } } : { t: 's', v: String(v == null ? '' : v), s: { border: vien, alignment: { vertical: 'top', wrapText: c === 3 || c === 8 } } }; }));
      ws['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: hang.length, c: cot.length - 1 } });
      ws['!cols'] = [6, 24, 16, 46, 22, 20, 12, 14, 36].map(w => ({ wch: w }));
      ws['!rows'] = [{ hpx: 30 }].concat(hang.map(h => ({ hpx: Math.min(6, Math.max(1, Math.ceil(String(h[3]).length / 44), Math.ceil(String(h[8] || '').length / 34))) * 15 + 6 })));   // tối đa ~6 dòng
      const wb = XL.utils.book_new(); XL.utils.book_append_sheet(wb, ws, 'Quyen Thanh toan');
      XL.writeFile(wb, 'BMB-Quyen-Thanh-toan_' + (typeof window.dauGioFile === 'function' ? window.dauGioFile() : homNay()) + '.xlsx');
      C.toast('Đã tải ' + hang.length + ' dòng quyền. File chỉ để xem và lưu giữ.', 'ok');
    }, nut);
  }
  async function uqLichSu(nut) {
    const tk = uqTkChon().length === 1 ? uqTkChon()[0] : '';
    await lamRoi(async () => {
      const j = await goi('tt_uq_lichsu', { taikhoan: tk });
      const mau = { cap: '#15803D', thu: '#DC2626', het_han: '#6B7280' }, nhan = { cap: '➕ Cấp', thu: '➖ Thu hồi', het_han: '⌛ Hết hạn' };
      const gio = v => { const d = new Date(new Date(v).getTime() + 7 * 3600e3); return isNaN(d) ? '' : d.toISOString().slice(8, 10) + '/' + d.toISOString().slice(5, 7) + '/' + d.toISOString().slice(0, 4) + ' ' + d.toISOString().slice(11, 16); };
      $('mttUqLsBox').innerHTML = `<div class="mtt-box"><h5>📜 Lịch sử thay đổi quyền ${tk ? 'của ' + esc((UQ.taiKhoan.find(t => t.username === tk) || {}).hoTen || tk) : '(tất cả)'} <span class="mtt-nho">(${j.ds.length} dòng, mới nhất trước)</span></h5>
        ${j.ds.map(r => `<div class="mtt-nho" style="padding:5px 0;border-bottom:1px dashed var(--line)"><b style="color:${mau[r.kieu]}">${nhan[r.kieu]}</b> · ${gio(r.luc)} · <b>${esc(r.hoTen)}</b> · ${esc(r.quyenTen)} · ${esc(r.phamViTen)}${r.kieu === 'cap' && r.den ? ' · đến ' + dmy(r.den) : ''}${r.nguoi ? ' · bởi ' + esc(r.nguoi) : ''}${r.lyDo ? ' · ' + esc(r.lyDo) : ''}</div>`).join('') || '<div class="mtt-nho">Chưa có thay đổi nào.</div>'}</div>`;
      $('mttUqLsBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, nut);
  }
  async function uqThu(nut) {
    const ly = await hoi('Thu hồi quyền', nut.dataset.ten + ' — ghi chú (không bắt buộc)', false);
    if (ly == null) return;
    await lamRoi(async () => { await goi('tt_uq_thu', { id: +nut.dataset.id, lyDo: ly }); C.toast('Đã thu hồi.', 'ok'); veUyQuyen(); }, nut);
  }

  /* ───────── sự kiện chung ───────── */
  async function bamChung(e) {
    const t = e.target;
    const mo2 = t.closest('[data-mo2]'); if (mo2) { e.preventDefault(); return moChiTiet(mo2.dataset.mo2); }
    if (t.matches('[data-chon]')) return;   // ô chọn xuất UNC (xử lý ở change)
    const tab = t.closest('[data-tab]'); if (tab && K.contains(tab)) { TAB = tab.dataset.tab; return veTrang(); }
    const lp = t.closest('[data-kieumua]'); if (lp && SUA) { const k = lp.dataset.kieumua; SUA.loai = k === 'no' ? 'tra_ncc' : k === 'ung' ? 'tam_ung' : 'hoan_tien'; SUA.muaNcc = k !== 'le' && k !== 'ung'; return veLaiSua(); }
    const lg = t.closest('[data-luong]'); if (lg && SUA) { const i = +lg.closest('[data-i]').dataset.i; SUA.dong[i].luong = lg.dataset.luong; return veLaiSua(); }
    const the = t.closest('[data-mo]'); if (the && !t.closest('[data-act]')) return moChiTiet(the.dataset.mo);
    const a = t.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'dong') { const l = a.closest('.mtt-lop'); if (l && LOP[LOP.length - 1] === l && !(l.dataset.ten === 'sua' && giuSua())) dongLop(); return; }
    if (act === 'lap') return moSua(null);
    if (act === 'taiLai') return taiDS();
    if (act === 'kbView') { VIEW = a.dataset.v === 'ds' ? 'ds' : 'kb'; try { localStorage.setItem('bmb_tt_view', VIEW); } catch (e2) {} return veDS(); }
    if (act === 'boChon') { CHON.clear(); return veDS(); }
    if (act === 'chonDot') { DS.filter(p => p.dotChi === a.dataset.dot && p.buocHienTai === 'CHI').forEach(p => CHON.add(p.ma)); return veDS(); }
    if (act === 'xuatUnc') return xuatUnc(a);
    if (act === 'xuatChi') return xuatUnc(a, 'chi');
    if (act === 'xuatNk') return xuatNk(a);
    if (act === 'xuatCk') return xuatCk([...CHON], a);
    if (act === 'xuatCk1') return xuatCk([CT.ma], a);
    if (act === 'doiDot') return lamRoi(async () => { const j = await goi('tt_doi_dot', { ma: CT.ma }); await sauThaoTac('Đã đưa ' + CT.ma + ' vào đợt chi ' + dotTxt(j.dotChi, true) + '.'); }, a);
    if (act === 'uqCap') return uqCap(a);
    if (act === 'uqBo' || act === 'uqBoHet' || act === 'uqChonHet') return uqLenh(act, a);
    if (act === 'uqLXem') { UQ_L.hien += 5; return uqVeDs(); }
    if (act === 'uqLGon') { UQ_L.hien = 5; return uqVeDs(); }
    if (act === 'uqSua') return uqSua(a);
    if (act === 'uqThuHet') return uqThuHet(a);
    if (act === 'uqKp') return uqKp(a);
    if (act === 'uqKpXem') return uqKpXem(a);
    if (act === 'uqKpAp') return uqKpAp(a);
    if (act === 'uqKpDong') { UQ_KP = null; $('mttUqKpBox').innerHTML = ''; return; }
    if (act === 'uqXls') return uqXls(a);
    if (act === 'uqThu') return uqThu(a);
    if (act === 'qrForm') return qrTuForm(a);
    if (act === 'qrNop') return moQRNop(Number(a.dataset.tien) || 0, a.dataset.ma);
    if (act === 'qrLuu') return qrLuu();
    if (act === 'qrChiaSe') return qrChiaSe();
    if (act === 'qrCongTy') { const v = k => { const e = document.querySelector('[data-ct="' + k + '"]'); return e ? e.value.trim() : ''; }; return moQR(v('tt_ct_nh'), v('tt_ct_tk'), v('tt_ct_ten')); }
    if (act === 'qrXem') return moQR(a.dataset.nh, a.dataset.stk, a.dataset.ten);
    if (act === 'uqHm') return uqHm(a);
    if (act === 'uqXem') { UQ && uqTickHienCo(); return C.toast('Đã nạp lại quyền hiện tại.', 'ok'); }
    if (act === 'uqLs') return uqLichSu(a);
    if (act === 'sua') return moSua(CT);
    if (act === 'gui') return lamRoi(async () => { const g = await goi('tt_gui', { ma: CT.ma }); if (coTrung(g.trung)) C.toast('⚠️ Có dấu hiệu trùng — kế toán sẽ kiểm tra.', 'bad'); await sauThaoTac('Đã gửi → ' + tenBuoc(g.buoc)); }, a);
    if (act === 'doiChieuTk') { const g = CT.nhan.ds[+a.dataset.i];
      return lamRoi(async () => { await goi('tt_doi_chieu_tk', { ma: CT.ma, nccMa: g.ncc.map(x => x.ma), soTk: g.soTk }); await sauThaoTac('Đã đối chiếu tài khoản ' + g.chuTk + '.'); const o = $('mttNhan'); if (o) o.scrollIntoView({ block: 'center' }); }, a); }
    if (act === 'duyet' && !CT.ncDuyet && CT.buocHienTai === 'KTT' && CT.nhan && CT.nhan.ds.some(g => g.canDoiChieu)) {   // đưa tới đúng tài khoản còn phải đối chiếu
      const i = CT.nhan.ds.findIndex(g => g.canDoiChieu), o = document.querySelector('#mttNhan [data-nhan="' + i + '"]');
      if (o) o.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return baoLoi(Object.assign(new Error('CAN_DOI_CHIEU_TK'), { j: { ten: CT.nhan.ds[i].ncc[0].ten } }));
    }
    if (act === 'duyet') return lamRoi(async () => { const j = await goi('tt_duyet', { ma: CT.ma, buoc: CT.ncDuyet || CT.buocHienTai }); await sauThaoTac(j.songSong ? 'Đã duyệt ' + CT.ma + '. Phiếu còn chờ kế toán kho.' : 'Đã duyệt ' + CT.ma); }, a);
    if (act === 'traVe') {
      const d = CT, den = d.traVeDen || [];
      const ve = await hoi('Trả về ' + d.ma, 'Lý do trả về (người nhận lại sẽ thấy)', true, den.length ? `<div class="mtt-nho" style="margin-bottom:6px">Trả cho ai sửa?</div><div class="mtt-ve">
        <label><input type="radio" name="mttVe" value="" checked><span>✍️ <b>Người lập</b><small>Sửa nội dung, số tiền, chứng từ của chi nhánh</small></span></label>
        ${den.map(c => `<label><input type="radio" name="mttVe" value="${c}"><span>🧾 <b>${esc(tenBuoc(c))}</b><small>${c === 'KIEM_KHO' ? 'Sửa phiếu nhập kho, kẹp lại phiếu' : c === 'KIEM' ? 'Kiểm lại chứng từ, phiếu nhập' : 'Xem và duyệt lại'}</small></span></label>`).join('')}</div>
        ${d.lenhLuc ? '<div class="mtt-canh">⚠️ Phiếu đã lập lệnh chuyển tiền. Kiểm tra chắc tiền chưa chuyển rồi hãy trả về.</div>' : ''}` : '', true);
      if (!ve) return;
      return lamRoi(async () => { await goi('tt_tra_ve', { ma: d.ma, lyDo: ve.chu, veBuoc: ve.chon || undefined }); await sauThaoTac(ve.chon ? 'Đã trả lại: ' + tenBuoc(ve.chon) + '.' : 'Đã trả về người lập.'); });
    }
    if (act === 'huy') {
      const nhap = CT.trangThai === 'nhap' && !CT.guiLuc;
      const ly = await hoi(nhap ? 'Xoá bản nháp ' + CT.ma + '?' : 'Huỷ phiếu ' + CT.ma, nhap ? 'Ghi chú (không bắt buộc)' : 'Lý do huỷ', !nhap);
      if (ly !== null) lamRoi(async () => { await goi('tt_huy', { ma: CT.ma, lyDo: ly }); await sauThaoTac(nhap ? 'Đã xoá nháp.' : 'Đã huỷ phiếu.'); });
      return;
    }
    if (act === 'kiemLai') { KIEM_LAI.add(+a.dataset.id); const l = lopTen('ct'); if (l && CT) l.querySelector('.mtt-tam').innerHTML = htmlChiTiet(CT); return; }
    if (act === 'kiemDat' || act === 'kiemSai') {
      const id = +a.dataset.id, spn = document.querySelector('[data-spn="' + id + '"]');
      let ghi = '';
      if (act === 'kiemSai') { const kho = !!a.dataset.kho; ghi = await hoi(kho ? 'Phiếu nhập sai' : 'Dòng sai / thiếu', kho ? 'Ghi rõ sai gì để kế toán kho sửa' : 'Ghi rõ sai gì để người lập sửa', true); if (!ghi) return; }
      KIEM_LAI.delete(id);
      return lamRoi(async () => {
        const j = await goi('tt_kiem', { ma: CT.ma, dong: [Object.assign({ id, dat: act === 'kiemDat', ghiChu: ghi }, spn ? { soPhieuNhap: spn.value.trim() } : {})] });
        await sauThaoTac(j.traVe ? 'Đã kiểm hết — phiếu tự trả về người lập vì có dòng sai.' : j.veKho ? 'Đã trả dòng này về kế toán kho.' : j.quaBuoc ? 'Đã kiểm đủ — phiếu chuyển bước sau.' : 'Đã ghi kết quả kiểm.');
      }, a);
    }
    if (act === 'nhapUng') return moNhapUng();
    if (act === 'quyetToan') {   // lập đề nghị với đúng khoản ứng này đã tích sẵn
      const bp = bpDau(), coCn = cnTao(bp).some(c => c.id === CT.chiNhanhId);
      return moSua(null, Object.assign({ ung: [CT.ma], noiDung: 'Quyết toán tạm ứng ' + CT.ma }, coCn ? { chiNhanhId: CT.chiNhanhId } : {}));
    }
    if (act === 'thuUng') return lamRoi(async () => {
      await goi('tt_thu_ung', { ma: CT.ma, soTien: soTien($('mttThuTien').value), soPhieu: $('mttThuSo').value.trim(), ngay: $('mttThuNgay').value });
      await sauThaoTac('Đã ghi thu lại tạm ứng ' + CT.ma);
    }, a);
    if (act === 'chi') return lamRoi(async () => {
      await goi('tt_chi', { ma: CT.ma, soUnc: $('mttSoUnc') ? $('mttSoUnc').value.trim() : '', ngayChi: $('mttNgayChi').value, nhanMaKeToan: $('mttMaNhan') ? $('mttMaNhan').value.trim() : '' });
      await sauThaoTac(CT.truUng && CT.thucTra < 0 ? 'Đã thu lại tiền dư, phiếu đóng.' : CT.truUng && !CT.thucTra ? 'Đã cấn trừ, phiếu đóng.' : 'Đã chi, phiếu đóng.');
    }, a);
    if (act === 'suaPn') {
      const moi = prompt('Số phiếu nhập MIS mới (nhiều phiếu cách nhau dấu phẩy):', a.dataset.pn || '');
      if (moi == null) return;
      return lamRoi(async () => { const j = await goi('tt_pn_sua', { ma: CT.ma, dongId: +a.dataset.id, soPhieuNhap: moi }); await sauThaoTac(j.doi ? 'Đã sửa số phiếu nhập.' : 'Số phiếu nhập không đổi.'); }, a);
    }
    if (act === 'themFile' && a.dataset.loai === 'chung_tu') return chonFile(async ds => { const ma = CT.ma, moi = await taoMuc(ds); await taiLenMuc(ma, moi); sauThaoTac('Đã thêm ' + moi.filter(m => m.id && !m.goc).length + ' file.'); });
    if (act === 'themFile') return chonFile(async ds => { const n = await taiLenFile(CT.ma, ds, a.dataset.loai); if (n) sauThaoTac('Đã thêm ' + n + ' file.'); });
    if (act === 'chup') return moChup('mttCamBox', 'mttCamLuu', async ds => { const n = await taiLenFile(CT.ma, ds, a.dataset.loai); if (n) sauThaoTac('Đã lưu ' + n + ' ảnh.'); });
    if (act === 'luuChup') return lamRoi(() => moChup.khiLuu(), a);
    if (act === 'xemFile') return xemFile(+a.dataset.id);
    if (act === 'anFile') return lamRoi(async () => { await goi('tt_ct_an', { id: +a.dataset.id }); await sauThaoTac('Đã ẩn file.'); }, a);
    if (act === 'themDong') { SUA.dong.push(dongMoi()); veLaiSua(); const l = lopTen('sua'); const ds = l && l.querySelectorAll('.mtt-sd'); if (ds && ds.length) ds[ds.length - 1].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (act === 'xoaDong') { SUA.dong.splice(+a.closest('[data-i]').dataset.i, 1); return veLaiSua(); }
    if (act === 'boPend') { boMuc(mucXoa(a.dataset.k).k); return veLaiSua(); }
    if (act === 'xoaCt') return lamRoi(() => xoaCtSua(a.dataset.k), a);
    if (act === 'xoaTrang') return lamRoi(() => xoaTrang(+a.dataset.id), a);
    if (act === 'suaThemFile') return chonFile(ds => themVaoSua(ds));
    if (act === 'suaChup') return moChup('mttSuaCamBox', 'mttSuaCamLuu', ds => themVaoSua(ds));
    if (act === 'tachSua') return lamRoi(async () => { const s = SUA, m = mucSua(a.dataset.k), moi = await tachMuc(m, s.files); s.files.push(...moi); if (SUA === s) veLaiSua(); }, a);
    if (act === 'xemMuc') return xemMuc(a.dataset.k, nhomXem(a.dataset.nhom));
    if (['kepMo', 'kepChup', 'kepAnh', 'boKep'].includes(act)) {
      const i = +a.closest('[data-i]').dataset.i;
      if (act === 'kepMo') return moKepSua(i);
      if (act === 'kepChup') return moChup('mttKepCam' + i, 'mttKepLuu' + i, ds => themVaoSua(ds, i));
      if (act === 'kepAnh') return chonFile(ds => themVaoSua(ds, i));
      SUA.dong[i].kep = SUA.dong[i].kep.filter(k => k !== a.dataset.k); return veLaiSua();
    }
    if (act === 'nccGoi') { SUA.dong[+a.closest('[data-i]').dataset.i].nccMa = a.dataset.ma; return veLaiSua(); }
    if (act === 'pnTai') return chonPhieuMis();
    if (act === 'pnXem') return xemPn(+a.dataset.id);
    if (act === 'pnKv') {
      const trongKep = !!a.closest('.mtt-lop[data-ten="kep"]');
      (trongKep ? KEP.kv : PN_KV).set(a.dataset.k, a.getAttribute('aria-expanded') !== 'true');
      return trongKep ? veKep() : vePnDs();
    }
    if (act === 'pnTick') {
      const id = +a.dataset.id, x = KEP.pnDs.find(y => y.id === id);
      if (KEP.pnChon.has(id)) KEP.pnChon.delete(id);
      else if (x && saiKho(x)) return baoSaiKho('Phiếu ' + x.soPhieu + ' là kho ' + (x.kho || '(không có)') + (x.chiNhanhTen ? ' (' + x.chiNhanhTen + ')' : '') + ', không phải kho của chi nhánh dòng này. Không kẹp được.');
      else KEP.pnChon.add(id);
      return veKep();
    }
    if (act === 'pnBo') { const x = PN.find(y => y.id === +a.dataset.id); if (await hoi('Bỏ phiếu ' + x.soPhieu + ' khỏi danh sách chờ?', 'Ghi chú (không bắt buộc)', false) === null) return; return lamRoi(async () => { await goi('tt_pn_xoa', { id: x.id }); C.toast('Đã bỏ ' + x.soPhieu + '.', 'ok'); await taiDS(true); }); }
    if (act === 'kepTick') { const k = a.dataset.k; KEP.chon.has(k) ? KEP.chon.delete(k) : KEP.chon.add(k); return veKep(); }
    if (act === 'kepThemTep') return chonFile(ds => lamRoi(() => kepThem(ds)));
    if (act === 'kepThemChup') return moChup('mttKepCamX', 'mttKepLuuX', ds => lamRoi(() => kepThem(ds)));
    if (act === 'kepXong') return lamRoi(async () => { const cau = KEP; if (await cau.xong(cau.chon) !== false && KEP === cau && LOP[LOP.length - 1] === lopTen('kep')) dongLop(); }, a);
    if (act === 'goCT') return lamRoi(() => goKep(+a.dataset.id, +a.dataset.ct, a.dataset.lk), a);
    if (act === 'kepCT') return moKepCT(+a.dataset.id, false);
    if (act === 'kepPN') return moKepCT(+a.dataset.id, true);
    if (act === 'tachCT') return lamRoi(async () => {
      const ma = CT.ma, ds = CT.chungTu.filter(f => !f.an).map(mucCT), g = ds.find(m => m.id === +a.dataset.id), moi = await tachMuc(g, ds);
      const con = await taiLenMuc(ma, [g, ...moi]); if (moi.length) await sauThaoTac(con ? '' : 'Đã tách thành ' + g.soTrang + ' trang.');
    }, a);
    if (act === 'doiLuong') {
      const x = CT.dong.find(y => y.id === +a.dataset.id), sang = x.luong === 'kho' ? 'dichvu' : 'kho';
      const ghi = await hoi('Chuyển dòng ' + x.stt + ' sang ' + DM.luong[sang] + '?', (sang === 'kho' ? 'Kế toán kho sẽ kiểm dòng này và cần phiếu nhập kho.' : 'Kế toán thu chi sẽ kiểm dòng này.') + ' Ghi chú (không bắt buộc)', false);
      if (ghi !== null) lamRoi(async () => { const j = await goi('tt_dong_luong', { ma: CT.ma, dongId: x.id, luong: sang, ghiChu: ghi }); await sauThaoTac('Đã chuyển luồng dòng ' + x.stt + (j.doiBuoc ? ', phiếu về bước ' + tenBuoc(j.buoc) : '') + '.'); });
      return;
    }
    if (act === 'luuNhap') return luuSua(false, a);
    if (act === 'luuGui') return luuSua(true, a);
    if (act === 'nccMoi') return moNccForm(null);
    if (act === 'nccSua') return moNccForm((DM.ncc || []).find(n => n.ma === a.dataset.ma));
    if (act === 'hmMoi') return moHmForm(null);
    if (act === 'nccNhanh') return themNccNhanh(+a.dataset.i);
    if (act === 'hmNhanh') return themHmNhanh(+a.dataset.i);
    if (act === 'suaNtk' || act === 'boNtk') {
      const n = (DM.ncc || []).find(x => x.ma === a.dataset.ma), o = $('mttTkNcc'); if (!n || !o || !SUA) return;
      const t = SUA.nccTk || (SUA.nccTk = {});
      if (act === 'boNtk') delete t[n.ma]; else t[n.ma] = { sua: true, nganHang: n.nganHang || '', maNh: n.maNh || '', chuTk: n.chuTk || '', soTk: '' };
      o.innerHTML = tkNccHtml(SUA);
      const i = act === 'suaNtk' && o.querySelector('[data-ntk="' + n.ma + '"] [data-o="soTk"]'); if (i) i.focus();
      return;
    }
    if (act === 'suaTk') return napNH().catch(() => {}).then(() => {   // đợi danh mục ngân hàng rồi mới mở, không thì màn vẽ lại làm mất con trỏ
      if (!CT) return;
      moSua(CT); const o = $('mttTkNcc'); if (!o) return;
      o.scrollIntoView({ block: 'start' }); const i = o.querySelector('[data-o="soTk"]'); if (i) i.focus({ preventScroll: true });
    });
    if (act === 'nhapMis') return $('mttMisFile').click();
    if (act === 'hmSua') return moHmForm((DM.hangMuc || []).find(h => h.ma === a.dataset.ma));
    if (act === 'luuAx') return lamRoi(async () => {
      for (const [loai] of AX_COT) {
        const ds = [...document.querySelectorAll('[data-ax][data-loai="' + loai + '"]')].map(el => ({ maNoiBo: el.dataset.ax, maKeToan: el.value.trim() }));
        await goi('tt_anh_xa', { luu: true, loai, ds });
      }
      AX = null; C.toast('Đã lưu mã MIS.', 'ok'); veDanhMuc();
    }, a);
    if (act === 'luuCd') return lamRoi(async () => {
      const cd = {}; document.querySelectorAll('[data-cd]').forEach(el => { cd[el.dataset.cd] = el.tagName === 'SELECT' || el.dataset.chu ? el.value.trim() : soTien(el.value); });
      await goi('tt_caidat_luu', { caiDat: cd }); await taiDM(); veCaiDat(); C.toast('Đã lưu cài đặt.', 'ok');
    }, a);
  }
  function doiChung(e) {
    const t = e.target;
    if (t.matches('[data-nh],[data-nhcn]')) {
      const r = nhDoi(t);
      if (r && r.k === 'sua' && SUA) { SUA.nhanNganHang = r.nganHang; SUA.nhanMaNh = r.maNh; }
      if (r && r.k.startsWith('ntk_') && SUA) ghiTkNcc(r.k.slice(4), { nganHang: r.nganHang, maNh: r.maNh });
      return;
    }
    if (t.matches('[data-chon]')) { t.checked ? CHON.add(t.dataset.chon) : CHON.delete(t.dataset.chon); return veDS(); }
    if (t.id === 'mttTT' || t.id === 'mttCN' || t.id === 'mttDot') return veDS();
    if (t.id === 'mttMisFile') { const f = t.files && t.files[0]; t.value = ''; return f ? docFileMis(f) : undefined; }
    if (SUA && t.closest('.mtt-lop[data-ten="sua"]')) {
      if (t.dataset.ung) { SUA.ung = (SUA.ung || []).filter(ma => ma !== t.dataset.ung); if (t.checked) SUA.ung.push(t.dataset.ung); return tinhTong(); }
      if (t.dataset.f === 'gap') { SUA.gap = t.checked; return veLaiSua(); }
      if (t.dataset.f === 'boPhan' || t.dataset.f === 'chiNhanhId') {
        SUA[t.dataset.f] = t.value;
        if (t.dataset.f === 'boPhan' && !SUA.ma) {
          if (t.value === 'phong_ban') SUA.chiNhanhId = 'VP';
          if (t.value !== 'mua_hang' && !cnTao(t.value).some(c => c.id === SUA.chiNhanhId)) SUA.chiNhanhId = '';
          if (t.value === 'truc_tiep') SUA.dong.forEach(x => { if (!(DM.hmGiao || []).includes(x.hangMucMa)) x.hangMucMa = ''; });
        }
        return veLaiSua();
      }
      if (t.dataset.f) { SUA[t.dataset.f] = t.value; return; }
      const sd = t.closest('[data-i]');
      if (sd && t.dataset.k) {
        const x = SUA.dong[+sd.dataset.i];
        if (t.dataset.k === 'nccTim') {
          const v = t.value.trim().toLowerCase();
          if (!v) { x.nccMa = ''; return veTkNcc(); }
          const kh = (DM.ncc || []).filter(n => n.hoatDong && nccNhan(n).toLowerCase() === v);
          if (kh.length === 1) { x.nccMa = kh[0].ma; return veTkNcc(); }
          t.value = x.nccMa ? nccNhanMa(x.nccMa) : '';
          return C.toast('Chọn nhà cung cấp trong danh sách gợi ý (gõ vài chữ rồi chọn). Chưa có thì bấm ➕ Mới.', 'bad');
        }
        x[t.dataset.k] = t.value;
        if (t.dataset.k === 'hangMucMa') { const h = (DM.hangMuc || []).find(y => y.ma === t.value); if (h && h.luongGoiY === 'kho' && x.luong !== 'kho') { if (!x.luong) { x.luong = 'kho'; veLaiSua(); } else C.toast('Hạng mục này thường là hàng nhập kho. Kiểm tra lại lựa chọn Dịch vụ / Hàng nhập kho của dòng.', 'bad'); } }
        if (t.dataset.k === 'loaiChungTu') veLaiSua();
        if (t.dataset.k === 'soTien' || t.dataset.k === 'soTienChungTu') { if (t.value !== '') t.value = soTien(t.value).toLocaleString('vi-VN'); }
      }
    }
  }
  function goChung(e) {
    if (e.target.id === 'mttPnQ') return vePnDs();
    if (e.target.matches('[data-pnq]') && KEP) { KEP.q = e.target.value; const vt = e.target.selectionStart; veKep(); const o = lopTen('kep').querySelector('[data-pnq]'); o.focus(); o.setSelectionRange(vt, vt); return; }
    const t = e.target;
    if (t.id === 'mttQ') return veDS();
    if (t.id === 'mttDmQ') { DANH_MUC_Q = t.value; return locBang(t); }
    if (t.id === 'mttHmQ') { HM_Q = t.value; return locBang(t); }
    if (t.id === 'mttAxQ') { AX_Q = t.value; return sangChiNhanh(t); }
    if (SUA && t.closest('.mtt-lop[data-ten="sua"]')) {
      if (t.dataset.f === 'gap' || t.dataset.ung) return;
      if (t.dataset.f) { SUA[t.dataset.f] = t.value; return; }
      if (t.dataset.o) return ghiTkNcc(t.closest('[data-ntk]').dataset.ntk, { [t.dataset.o]: t.value });
      const sd = t.closest('[data-i]');
      if (sd && t.dataset.k && t.dataset.k !== 'nccTim') { SUA.dong[+sd.dataset.i][t.dataset.k] = t.value; if (t.dataset.k === 'soTien') tinhTong(); }
    }
  }

  /** Tab Tạm ứng: ai còn giữ bao nhiêu tiền ứng (của mình; người theo dõi tiền thấy của cả phạm vi). */
  async function veUng() {
    const noi = $('mttNoi');
    if (!noi.querySelector('.mtt-ung-ds')) noi.innerHTML = (coQ('CHI') || coQ('KTT') ? '<button type="button" class="btn btn-sm" style="background:#D97706;color:#fff;margin-bottom:10px" data-act="nhapUng">📥 Nhập khoản đã ứng trước đây</button>' : '') + '<div class="mtt-ung-ds"><div class="mtt-nho">Đang tải…</div></div>';
    let ds; try { ds = (await goi('tt_ung_list', {})).data; } catch (e) { return baoLoi(e); }
    const o = noi.querySelector('.mtt-ung-ds'); if (!o || TAB !== 'ung') return;
    const tong = ds.reduce((a, u) => a + u.conNo, 0), ngay = d => Math.max(0, Math.round((Date.parse(homNay()) - Date.parse(d)) / 86400000));
    o.innerHTML = !ds.length ? '<div class="mtt-trong"><div class="big">🎉</div>Không còn khoản tạm ứng nào chưa quyết toán.</div>'
      : `<div class="mtt-tong"><span>${ds.length} khoản chưa quyết toán</span><b>${tien(tong)}</b></div><div class="mtt-ds">${ds.map((u, i) => `<div class="mtt-the" style="--mau:#B45309;animation-delay:${Math.min(i, 12) * 25}ms" data-mo="${esc(u.ma)}">
        <div class="gt"><div class="h1"><span class="ma">${esc(u.ma)}</span><span class="mtt-pill" style="--mau:#B45309">💰 ${esc(tn(u.tenNguoiTao, u.nguoiTao))}</span>${u.giu ? `<span class="mtt-pill" style="--mau:#2563EB">đang trừ ở ${esc(u.dangO.join(', '))}</span>` : ''}</div>
          <div class="nd">${esc(u.noiDung || 'Tạm ứng')}</div>
          <div class="h1">🏠 ${esc(u.chiNhanhTen)} · chi ngày ${dmy(u.ngayChi)} (${ngay(u.ngayChi)} ngày) · đã ứng ${tien(u.soTien)}${u.daTru ? ' · đã quyết toán ' + tien(u.daTru) : ''}</div></div>
        <div class="tien">${tien(u.conNo)}<small class="mtt-duoi nop">còn nợ</small></div></div>`).join('')}</div>`;
  }

  /** Kế toán nhập khoản đã đưa tiền trước khi dùng app; form giữ mở để nhập nối tiếp nhiều khoản. */
  async function moNhapUng() {
    let ds; try { ds = (await goi('tt_ung_nguoi', {})).data; } catch (e) { return baoLoi(e); }
    const d = moLop(`<div class="mtt-dau"><h4>📥 Khoản đã ứng trước đây</h4><button type="button" data-act="dong">✕</button></div>
      <div class="mtt-than" style="padding-bottom:16px"><div class="mtt-nho" style="margin-bottom:10px">Chỉ nhập tiền <b>đã đưa thật</b> mà chưa quyết toán. Người được ghi và kế toán trưởng nhận tin báo. File UNC không xuất lại các khoản này.</div><div class="mtt-hai">
      <label class="mtt-truong" style="grid-column:1/-1">Người ứng *<select id="mttUN"><option value="">— Chọn người —</option>${ds.map(x => `<option value="${esc(x.u)}">${esc(x.ten)} (${esc(x.u)})</option>`).join('')}</select></label>
      <label class="mtt-truong" style="grid-column:1/-1">Chi nhánh *<select id="mttUCN"></select></label>
      <label class="mtt-truong">Số tiền còn chưa quyết toán *<input id="mttUT" inputmode="numeric" placeholder="0"></label>
      <label class="mtt-truong">Ngày đã đưa tiền *<input id="mttUNg" type="date" max="${homNay()}"></label>
      <label class="mtt-truong" style="grid-column:1/-1">Số phiếu chi / UNC *<input id="mttUSo" maxlength="40" placeholder="vd PC-0123"></label>
      <label class="mtt-truong" style="grid-column:1/-1">Ứng để làm gì *<input id="mttUND" maxlength="300"></label></div>
      <button type="button" class="btn btn-y" id="mttUOk" style="margin-top:10px">Lưu khoản ứng</button>
      <div id="mttUXong" style="margin-top:10px"></div></div>`, 'ungcu');
    const o = id => d.querySelector(id);
    o('#mttUN').addEventListener('change', () => { const x = ds.find(y => y.u === o('#mttUN').value);
      o('#mttUCN').innerHTML = (x ? x.cns : []).map(c => `<option value="${esc(c.id)}">${esc(c.ten)}</option>`).join(''); });
    o('#mttUT').addEventListener('change', () => { const v = o('#mttUT').value; if (v) o('#mttUT').value = soTien(v).toLocaleString('vi-VN'); });
    o('#mttUOk').onclick = () => lamRoi(async () => {
      const nguoi = o('#mttUN').value, tienNhap = soTien(o('#mttUT').value);
      const j = await goi('tt_ung_nhap', { nguoi, chiNhanhId: o('#mttUCN').value, soTien: tienNhap, ngay: o('#mttUNg').value, soPhieu: o('#mttUSo').value.trim(), noiDung: o('#mttUND').value.trim() });
      o('#mttUXong').insertAdjacentHTML('afterbegin', `<div class="mtt-ung-d"><span>✅ ${esc(j.ma)} · ${esc((ds.find(y => y.u === nguoi) || {}).ten)}</span><b>${tien(tienNhap)}</b></div>`);
      for (const id of ['#mttUT', '#mttUSo', '#mttUND']) o(id).value = '';
      C.toast('Đã nhập ' + j.ma + '. Nhập tiếp được luôn.', 'ok');
      if (TAB === 'ung') veUng(); taiDS(true);
    }, o('#mttUOk'));
  }

  async function taiDM() { DM = await goi('tt_danhmuc', {}); }
  function veTrang() {
    veTabs();
    if (TAB === 'dm') return veDanhMuc();
    if (TAB === 'cd') return veCaiDat();
    if (TAB === 'uq') return veUyQuyen();
    if (TAB === 'pn') { vePn(); taiDS(true); return; }
    if (TAB === 'ung') { veUng(); taiDS(true); return; }
    $('mttNoi').innerHTML = '';
    veDS();
    taiDS(true);
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.thanhtoan = {
    mo: async function (khung, ctx, view) {
      C = ctx;
      if (K !== khung || !khung.querySelector('.mtt')) { K = khung; dung(); }
      C.baoView('');
      try {
        const j = await C.api({ action: 'tt_danhmuc' });
        if (!j || !j.ok) { $('mttNoi').innerHTML = '<div class="mtt-trong"><div class="big">🔒</div>' + esc(j && j.error === 'FORBIDDEN' ? 'Tài khoản chưa được cấp quyền Thanh toán. Nhờ quản trị tick quyền.' : loiTxt(Object.assign(new Error(j && j.error || 'SERVER_ERROR'), { j }))) + '</div>'; return; }
        DM = j;
      } catch (e) { $('mttNoi').innerHTML = '<div class="mtt-trong"><div class="big">📡</div>' + esc(loiTxt(e)) + '</div>'; return; }
      const v = String(view || '');
      if (['cho', 'cua', 'tat', 'pn', 'dm', 'cd', 'ung'].includes(v)) TAB = v;
      if (TAB === 'pn' && !coQ('KT_KHO')) TAB = 'cho';
      if (TAB === 'cua' && !coCua()) TAB = 'cho';
      // Lần mở đầu: ai thấy được phiếu của nhiều người (kế toán, duyệt, chi, xem…) vào thẳng Kanban Tất cả (anh Hưng 16/12); người chỉ lập phiếu vẫn vào như cũ
      if (MO_LAN_DAU && !['cho', 'cua', 'tat', 'pn', 'dm', 'cd', 'ung'].includes(v) && !v.startsWith('tt:') && coThayNhieu()) TAB = 'tat';
      MO_LAN_DAU = false;
      veTrang();
      await taiDS(true);
      if (TAB === 'cho' && !DS.some(p => p.toiLam) && coCua()) { TAB = 'cua'; veTabs(); veDS(); }
      if (v.startsWith('tt:')) moChiTiet(v.slice(3));
      clearInterval(NHIP);
      NHIP = setInterval(() => { if (document.hidden || !K.isConnected || K.style.display === 'none' || K.offsetParent === null || LOP.length) return; if (['cho', 'cua', 'tat', 'pn'].includes(TAB)) taiDS(true); }, 60000);
    },
    dongKhiBack: function () {
      const d = LOP[LOP.length - 1]; if (!d) return false;
      if (d._dong) { d._dong(); return true; }
      if (d.dataset.ten === 'sua' && chuaLuu()) { C.moModalCoBack(); giuSua(); return true; }   // còn phần chưa lưu: trả lại nấc vừa lùi, giữ form
      return dongLop(true);
    }
  };
})();
