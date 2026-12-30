/* ═════════════════════════════════════════════════════════════════
   MODULE "BMB MAIL" — hộp thư kiểu Gmail cho nhân viên, cắm vào vỏ admin.html (đợt 1 + đợt 2A/2B/2C, 30/12/2026).
   Đợt 2: nhóm "Hộp thư chung" ở thanh trái (hộp chung, hộp người nghỉ việc được giao đọc tiếp), hoàn tác gửi 10 giây,
   nhãn nghi thư rác, báo thư mới lên điện thoại (Web Push, sw-mail.js), quản lý quyền hộp chung, sao lưu (chủ hệ thống).
   Đợt 2C: nhãn màu, bộ lọc thư đến, hẹn giờ gửi, tự trả lời khi vắng, phím tắt (j k o c r e # / ? …).
   Bố cục học theo Gmail cho người dùng quen tay: thanh trái (Soạn thư + thư mục), ô tìm trên cùng, danh sách hội thoại,
   khung đọc, khung soạn nổi góc dưới phải (điện thoại: toàn màn hình). Thư HTML hiện trong khung cách ly (không chạy mã,
   ảnh từ ngoài chỉ hiện khi bấm). Khung soạn TỰ LƯU NHÁP: ✕, Back, Esc đều giữ chữ đã gõ trong Thư nháp.
   Quản lý hộp thư (HRM / admin) và công tắc BMB Mail (chủ hệ thống) ở màn "Quản lý hộp thư". Máy chủ: mod/hopthu.js (Worker).
   Mọi id/lớp CSS bắt đầu bằng "mht". Đăng ký window.BMB_MOD.hopthu = { mo(khung, ctx, view), dongKhiBack() }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TOI = null, VIEW = 'hop', THU_MUC = 'den', Q = '', TRANG = 0, DS = [], CON_NUA = false, CHON = new Set();
  let HOI = null, HOI_ID = 0, CHO_ANH = new Set(), SOAN = null, QL = null, QL_LOC = '', DANG_TAI = false, NHIP = null, LOP = [];
  let NHAN = [], NHAN_LOC = 0, CON_TRO = -1;   // nhãn màu của hộp đang xem; nhãn đang lọc (0 = không); dòng đang trỏ bằng phím tắt
  let HOP_ID = 0;   // 0 = hộp thư cá nhân của mình; khác 0 = id hộp chung / hộp được giao đọc tiếp (kiểm quyền ở máy chủ cho mọi lệnh)
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const boDau = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const THU_MUC_DS = [
    ['den', 'Hộp thư đến', '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>'],
    ['sao', 'Có gắn sao', '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'],
    ['gui', 'Đã gửi', '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>'],
    ['nhap', 'Thư nháp', '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'],
    ['luu', 'Lưu trữ', '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>'],
    ['tatca', 'Tất cả thư', '<path d="M4 4h16v16H4z"/><path d="M4 9h16M9 4v16"/>'],
    ['rac', 'Thư rác', '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>'],
    ['xoa', 'Thùng rác', '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>']
  ];
  const TEN_MUC = Object.fromEntries(THU_MUC_DS.map(x => [x[0], x[1]]));
  const LOI = {
    CHUA_CO_KHO: 'BMB Mail chưa có kho lưu thư trên máy chủ. Báo IT kiểm tra.', HT_TAT: 'BMB Mail đang tắt.', CHUA_CO_HOP: 'Bạn chưa được giao hộp thư. Liên hệ Phòng HRM.',
    BAD_EMAIL: 'Có địa chỉ mail không đúng. Kiểm tra ô Tới, Cc, Bcc.', THIEU_NGUOI_NHAN: 'Chưa có người nhận.', QUA_NHIEU_NGUOI_NHAN: 'Tối đa 50 người nhận một thư.',
    QUA_TRAN_NGAY: 'Hộp thư đã gửi đủ số thư cho phép hôm nay. Mai gửi tiếp được.', TEP_QUA_LON: 'Tệp quá lớn (mỗi tệp tối đa 12 MB, cả thư tối đa 18 MB).',
    TEP_TRONG: 'Tệp trống.', TEP_KHONG_CON: 'Có tệp đính kèm không còn trên máy chủ. Bỏ tệp đó rồi đính lại.', NOT_FOUND: 'Không tìm thấy (thư có thể đã bị xoá).',
    FORBIDDEN: 'Bạn không có quyền làm việc này.', BAD_DIA_CHI: 'Tên hộp thư chỉ gồm chữ thường không dấu, số, dấu chấm, gạch ngang.',
    DIA_CHI_TRUNG: 'Địa chỉ này đã giao cho người khác.', HT_VAI: 'Chỉ giao hộp thư cho tài khoản cá nhân (không giao cho tài khoản chi nhánh, quầy).',
    ADMIN_QUAN: 'Tài khoản này do admin quản lý.', KHONG_TU_SUA: 'Không tự giao hộp thư cho chính mình.', BAD_MIEN: 'Tên miền không đúng.', BAD_TRAN: 'Số thư mỗi ngày phải từ 1 đến 2000.',
    KHONG_CO_QUYEN: 'Bạn không (còn) được giao hộp thư này.', CHI_DOC: 'Bạn chỉ có quyền đọc hộp thư này, không soạn hay gửi được.',
    HOP_KHOA_CHI_DOC: 'Hộp thư này đã khoá nên chỉ đọc được.', DA_GUI: 'Thư đã đi rồi, không hoàn tác được nữa.', THIEU_TEN: 'Cần nhập tên hộp thư.',
    CHU_HOP: 'Đây là chủ hộp thư, không cần giao thêm.', TK_KHOA: 'Tài khoản này đang bị khoá.', BAD_HOAN_TAC: 'Thời gian hoàn tác từ 0 đến 30 giây.',
    MAT_QUYEN: 'Người gửi không còn quyền gửi thay nên thư không đi.', PUSH_KHONG_HOP_LE: 'Máy này không đăng ký báo thư được.',
    BAD_MAU: 'Màu nhãn không đúng.', NHAN_TRUNG: 'Đã có nhãn tên này.', QUA_NHIEU_NHAN: 'Mỗi hộp thư tối đa 30 nhãn.', THIEU_DIEU_KIEN: 'Bộ lọc cần ít nhất một điều kiện (người gửi, tiêu đề hoặc có tệp).',
    THIEU_VIEC_LAM: 'Chọn việc bộ lọc sẽ làm (gắn nhãn, lưu trữ, đã đọc, gắn sao hoặc thư rác).', QUA_NHIEU_LOC: 'Mỗi hộp thư tối đa 30 bộ lọc.',
    BAD_HEN_GIO: 'Giờ hẹn phải từ 1 phút đến 30 ngày sau.', QUA_NHIEU_HEN: 'Đang có quá nhiều thư hẹn giờ (tối đa 50). Chờ bớt thư đi rồi hẹn tiếp.',
    BAD_NGAY: 'Ngày không đúng (ngày kết thúc phải sau ngày bắt đầu, tối đa 1 năm).', THIEU_NOI_DUNG: 'Cần nhập nội dung thư tự trả lời.',
    MAT_MANG: 'Mất mạng. Kiểm tra kết nối rồi thử lại.', QUA_HAN: 'Máy chủ phản hồi chậm. Thử lại.', CHUA_HO_TRO: 'Máy chủ chưa có BMB Mail. Có thể Worker chưa được cập nhật bản mới.'
  };
  const loiTxt = e => { const m = (e && e.message) || ''; return LOI[m] || (e && e.lyDo) || m || 'Có lỗi, thử lại.'; };
  const goi = async (action, body, tuyChon) => {
    const j = await C.api(Object.assign({ action }, body || {}), tuyChon);
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'LOI'); e.lyDo = j && j.lyDo; e.du = j; throw e; }
    return j;
  };
  /** Gọi lệnh của một hộp thư cụ thể (mặc định hộp đang mở). hop = 0 / undefined → hộp cá nhân. */
  const goiH = (action, body, tuyChon, hop) => { const h = hop === undefined ? HOP_ID : hop; return goi(action, h ? Object.assign({ hop: h }, body) : body, tuyChon); };
  const hopHienTai = () => HOP_ID && TOI && TOI.chung ? TOI.chung.find(h => h.id === HOP_ID) || null : null;
  const coGhi = () => { const h = hopHienTai(); return h ? !!h.gui : true; };
  const kichThuoc = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const ngay = (s, day) => {
    const d = s ? new Date(String(s).replace(' ', 'T') + '+07:00') : null; if (!d || isNaN(d)) return '';
    const nay = new Date(), cung = d.toDateString() === nay.toDateString();
    if (day) return d.toLocaleString('vi-VN', { weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
    if (cung) return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return d.getFullYear() === nay.getFullYear() ? d.getDate() + ' thg ' + (d.getMonth() + 1) : d.toLocaleDateString('vi-VN');
  };
  const MAU = ['#2563eb', '#0f766e', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#65a30d', '#b45309'];
  const mauTen = t => { let h = 0; for (const c of String(t || '?')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return MAU[h % MAU.length]; };
  const chuDau = t => (String(t || '?').trim().replace(/^["'<]+/, '').charAt(0) || '?').toUpperCase();
  const ICON = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    tim: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>', moi: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    caidat: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    ql: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    but: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', lui: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    luu: '<path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/>', xoa: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    rac: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>', thu: '<path d="M4 4h16v16H4z"/><path d="M22 6l-10 7L2 6"/>',
    doc: '<path d="M21.2 8.4L12 2 2.8 8.4A2 2 0 0 0 2 10v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-9a2 2 0 0 0-.8-1.6z"/><path d="M22 10l-10 7L2 10"/>',
    traloi: '<path d="M9 17l-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>', tatca: '<path d="M7 17l-5-5 5-5"/><path d="M12 17l-5-5 5-5"/><path d="M22 18v-2a4 4 0 0 0-4-4H7"/>',
    tiep: '<path d="M15 17l5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>', kep: '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
    dong: '<path d="M18 6L6 18M6 6l12 12"/>', sao: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
    khoiphuc: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', tai: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
    khoa: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    nhan: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.2"/>'
  };
  const MAU_NHAN = [['do', 'Đỏ'], ['cam', 'Cam'], ['vang', 'Vàng'], ['luc', 'Xanh lá'], ['lam', 'Xanh lơ'], ['xanh', 'Xanh dương'], ['tim', 'Tím'], ['hong', 'Hồng'], ['nau', 'Nâu'], ['xam', 'Xám']];
  const chonMau = (sel, id) => `<select ${id ? `id="${id}"` : ''} aria-label="Màu nhãn">${MAU_NHAN.map(([k, t]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const p2 = n => String(n).padStart(2, '0');
  const ngayGio = d => p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();   // dd/mm/yyyy theo quy ước của app
  const gioHen = s => { const d = s ? new Date(String(s).replace(' ', 'T') + '+07:00') : null; return d && !isNaN(d) ? ngayGio(d) : ''; };
  const nhanChip = ds => (ds || []).map(id => NHAN.find(x => x.id === id)).filter(Boolean).map(x => `<span class="mht-lab m-${esc(x.mau)}" title="Nhãn: ${esc(x.ten)}">${esc(x.ten)}</span>`).join('');
  const phimBat = () => { try { return localStorage.getItem('mhtPhim') !== '0'; } catch (e) { return true; } };

  const CSS = `
.mht,.mht-cuasoan,.mht-lop{--m1:var(--pri,#2563eb);--m2:#7c3aed;--m3:#db2777;--mn:var(--surface,#fff);--mv:var(--line-soft,#e5e7eb);--mh:color-mix(in srgb,var(--m1) 10%,var(--mn));--mt:color-mix(in srgb,var(--m1) 5%,var(--mn));color:var(--txt)}
.mht{animation:mhtLen .3s both}
.mht-cuasoan button,.mht-lop button{font:inherit;cursor:pointer}
.mht-o[hidden],.mht-goiy[hidden]{display:none}
@keyframes mhtLen{from{opacity:0;transform:translateY(6px)}}
.mht button{font:inherit;cursor:pointer}
.mht-dau{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.mht-logo{display:flex;align-items:center;gap:10px;min-width:0}
.mht-logo b{display:grid;place-items:center;width:40px;height:40px;border-radius:12px;color:#fff;background:linear-gradient(135deg,var(--m1),var(--m2) 60%,var(--m3));box-shadow:0 8px 20px -10px var(--m2)}
.mht-logo h2{margin:0;font:800 19px/1.1 'Baloo 2','Be Vietnam Pro',sans-serif}
.mht-logo small{display:block;font-size:12px;color:var(--txt-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:260px}
.mht-tim{flex:1 1 300px;max-width:760px;display:flex;align-items:center;gap:8px;height:48px;padding:0 16px;border-radius:24px;background:var(--mh);border:1.5px solid transparent;color:var(--txt-dim);transition:border .2s,background .2s,box-shadow .2s}
.mht-tim:hover{background:color-mix(in srgb,var(--m1) 14%,var(--mn))}
.mht-tim:focus-within{border-color:color-mix(in srgb,var(--m1) 45%,transparent);background:var(--mn);box-shadow:0 2px 10px -2px rgba(15,23,42,.28)}
.mht-tim input{flex:1;min-width:0;border:0;background:transparent;outline:none;color:var(--txt);font:inherit;font-size:15px}
.mht-nutt{display:inline-grid;place-items:center;width:42px;height:42px;border-radius:50%;border:0;background:transparent;color:var(--txt-dim)}
.mht-nutt[hidden]{display:none}
.mht-nutt:hover{background:var(--mh);color:var(--txt)}
.mht-than{display:grid;grid-template-columns:244px minmax(340px,.85fr) minmax(0,1.35fr);gap:14px;align-items:start}
.mht:not(.co-doc) .mht-than{grid-template-columns:244px minmax(0,1fr)}
.mht:not(.co-doc) .mht-doc{display:none}
.mht-ray{display:flex;flex-direction:column;gap:2px;position:sticky;top:8px}
.mht-soan{display:flex;align-items:center;gap:12px;height:56px;padding:0 26px 0 20px;margin:0 0 14px;border:0;border-radius:18px;font-weight:800;font-size:15px;align-self:flex-start;
  color:color-mix(in srgb,var(--m1) 88%,#000);background:linear-gradient(135deg,color-mix(in srgb,var(--m1) 42%,var(--mn)),color-mix(in srgb,var(--m3) 34%,var(--mn)));
  box-shadow:0 1px 3px rgba(15,23,42,.2),0 4px 10px -2px rgba(15,23,42,.12);transition:transform .15s,box-shadow .2s}
.mht-soan svg{width:22px;height:22px}
.mht-soan:hover{transform:translateY(-1px);box-shadow:0 2px 6px rgba(15,23,42,.24),0 10px 22px -6px color-mix(in srgb,var(--m2) 55%,transparent)}
.mht-muc{--fc:var(--m1);display:flex;align-items:center;gap:14px;height:40px;padding:0 16px 0 14px;border:0;border-radius:0 20px 20px 0;background:transparent;color:var(--txt);text-align:left;font-size:14px}
.mht-muc svg{color:var(--fc);flex:0 0 18px}
.mht-muc[data-muc=den]{--fc:#2563eb}.mht-muc[data-muc=sao]{--fc:#f59e0b}.mht-muc[data-muc=gui]{--fc:#16a34a}.mht-muc[data-muc=nhap]{--fc:#e11d48}
.mht-muc[data-muc=luu]{--fc:#0d9488}.mht-muc[data-muc=tatca]{--fc:#7c3aed}.mht-muc[data-muc=rac]{--fc:#ea580c}.mht-muc[data-muc=xoa]{--fc:#64748b}
.mht-muc:hover{background:color-mix(in srgb,var(--fc) 9%,transparent)}
.mht-muc.on{background:color-mix(in srgb,var(--fc) 17%,transparent);font-weight:800;color:var(--txt)}
.mht-muc.on svg{stroke-width:2.4}
.mht-muc span{flex:1}
.mht-muc em{font-style:normal;font-size:11.5px;font-weight:800;min-width:20px;padding:1px 7px;border-radius:999px;text-align:center;background:var(--fc);color:#fff}
.mht-muc em:empty{display:none}
.mht-ds,.mht-doc{background:var(--mn);border:1px solid var(--mv);border-radius:18px;min-width:0;box-shadow:var(--shadow-sm)}
.mht-doc{overflow:hidden}
.mht-ds{overflow:hidden}
.mht-cong{display:flex;align-items:center;gap:4px;padding:6px 12px 6px 14px;border-bottom:1px solid var(--mv);min-height:52px;flex-wrap:wrap;background:var(--mt)}
.mht-cong .ten{font-weight:800;font-size:15px;margin-right:auto;padding-left:6px}
.mht-cong label{display:inline-grid;place-items:center;width:38px;height:38px}
.mht-cuon{max-height:calc(100vh - 270px);min-height:max(360px,calc(100vh - 270px));overflow-y:auto}
.mht-dong{position:relative;display:grid;grid-template-columns:30px 26px minmax(0,1fr) auto;gap:6px;align-items:start;padding:10px 14px 10px 8px;border-bottom:1px solid var(--mv);cursor:pointer;background:var(--mt)}
.mht-dong.chua{background:var(--mn)}
.mht-dong .ai,.mht-dong .cd{color:var(--txt-dim)}
.mht-dong.chua .ai,.mht-dong.chua .cd{font-weight:800;color:var(--txt)}
.mht-dong:hover{box-shadow:inset 0 -1px 0 var(--mv),0 2px 8px -2px rgba(15,23,42,.22);z-index:1;background:color-mix(in srgb,var(--m1) 8%,var(--mn))}
.mht-dong.mo{background:color-mix(in srgb,var(--m1) 14%,var(--mn))}
.mht-dong.mo::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(var(--m1),var(--m2))}
.mht-dong input{width:18px;height:18px;margin:3px 0 0 6px;accent-color:var(--m1)}
.mht-sao{border:0;background:transparent;padding:0;color:var(--txt-dim);width:26px;height:26px;display:grid;place-items:center}
.mht-sao:hover{color:#f59e0b}
.mht-sao.on{color:#f59e0b}.mht-sao.on svg{fill:#f59e0b}
.mht-tx{min-width:0}
.mht-dong .ai{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mht-dong .ai i{font-style:normal;color:var(--txt-dim);font-weight:400;font-size:12px;margin-left:4px}
.mht-tn{min-width:0}
.mht-dong .cd{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mht-dong .tt{display:block;font-size:12.5px;color:var(--txt-dim);font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mht-dong .gio{font-size:12px;color:var(--txt-dim);white-space:nowrap;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.mht-dong.chua .gio{color:var(--m1);font-weight:800}
/* danh sách rộng (≥720px): mỗi thư một hàng như Gmail — người gửi | nhãn + tiêu đề – trích đoạn | giờ */
.mht-ds.rong .mht-dong{grid-template-columns:30px 26px 220px minmax(0,1fr) auto;align-items:center;padding-top:8px;padding-bottom:8px;gap:8px}
.mht-ds.rong .mht-dong input{margin-top:0}
.mht-ds.rong .mht-tx{display:contents}
.mht-ds.rong .mht-tn{display:flex;align-items:baseline;gap:6px;overflow:hidden}
.mht-ds.rong .mht-dong .cd{flex:0 1 auto;max-width:65%}
.mht-ds.rong .mht-dong .tt{flex:1 1 0;min-width:0}
.mht-ds.rong .mht-dong .tt:not(:empty)::before{content:"– "}
.mht-ds.rong .mht-dong .gio{flex-direction:row-reverse;align-items:center;gap:10px}
.mht-nhan{display:inline-block;font-size:11px;font-weight:800;padding:1px 8px;border-radius:999px;background:#fde7d2;color:#7a3b06;margin-right:6px}
.mht-nhan.nhap{background:#fee2e2;color:#991b1b}.mht-nhan.loi{background:#dc2626;color:#fff}.mht-nhan.cho{background:#fef3c7;color:#92400e}
.mht-trong{padding:44px 18px;text-align:center;color:var(--txt-dim)}
.mht-trong b{display:block;font-size:42px;margin-bottom:6px}
.mht-them{display:block;width:calc(100% - 24px);margin:10px 12px;height:40px;border-radius:12px;border:1.5px dashed var(--line);background:transparent;color:var(--txt);font-weight:700}
.mht-doc{padding:20px 26px;min-height:420px}
.mht-doc h1{margin:0;font:700 22px/1.35 'Be Vietnam Pro',sans-serif;flex:1 1 280px;word-break:break-word}
.mht-dau2{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.mht-cdoc{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;border-bottom:1px solid var(--mv);padding-bottom:8px}
.mht-thu{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;padding:14px 0;border-top:1px solid var(--mv)}
.mht-thu:first-of-type{border-top:0}
.mht-av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:16px}
.mht-tu{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.mht-tu b{font-size:14.5px}.mht-tu span{font-size:12.5px;color:var(--txt-dim);word-break:break-all}
.mht-tu time{margin-left:auto;font-size:12.5px;color:var(--txt-dim);white-space:nowrap}
.mht-toi{font-size:12.5px;color:var(--txt-dim);margin:2px 0 8px;word-break:break-word}
.mht-gon{cursor:pointer}.mht-gon .mht-tom{font-size:13px;color:var(--txt-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mht-canh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;padding:8px 12px;border-radius:12px;margin:0 0 10px;background:#fef3c7;color:#78350f}
.mht-canh.xanh{background:color-mix(in srgb,var(--m1) 10%,var(--mn));color:var(--txt)}
.mht-canh button{border:0;background:transparent;color:var(--m1);font-weight:800;padding:4px 6px}
.mht-khung{width:100%;border:0;min-height:80px;display:block;background:#fff;border-radius:8px}
.mht-chu{white-space:pre-wrap;word-break:break-word;font-size:14.5px;line-height:1.55}
.mht-teps{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.mht-tep{display:flex;align-items:center;gap:8px;max-width:260px;padding:8px 12px;border:1px solid var(--mv);border-radius:12px;background:var(--mn);color:var(--txt);text-align:left}
.mht-tep:hover{border-color:var(--m1)}
.mht-tep i{font-style:normal;display:grid;place-items:center;width:32px;height:32px;border-radius:8px;color:#fff;font-size:10.5px;font-weight:800;flex:0 0 32px}
.mht-tep div{min-width:0}.mht-tep div b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mht-tep small{color:var(--txt-dim);font-size:11.5px}
.mht-hd{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.mht-hd button,.mht-vien{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px;border-radius:21px;border:1.5px solid var(--line);background:var(--mn);color:var(--txt);font-weight:700}
.mht-hd button:hover,.mht-vien:hover{border-color:var(--m1);color:var(--m1);background:var(--mh)}
.mht-cuasoan{position:fixed;right:20px;bottom:0;z-index:900;width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 40px);display:flex;flex-direction:column;background:var(--mn);color:var(--txt);border-radius:16px 16px 0 0;box-shadow:0 18px 50px -10px rgba(15,23,42,.45);animation:mhtLen .2s both}
.mht-cuasoan .dau{display:flex;align-items:center;gap:6px;padding:10px 10px 10px 16px;border-radius:16px 16px 0 0;color:#fff;background:linear-gradient(120deg,var(--m1),var(--m2));font-weight:700}
.mht-cuasoan .dau span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mht-cuasoan .dau button{border:0;background:transparent;color:#fff;width:36px;height:36px;border-radius:50%;display:grid;place-items:center}
.mht-cuasoan .dau button:hover{background:rgba(255,255,255,.18)}
.mht-o{position:relative;display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid var(--mv);min-height:44px}
.mht-o>span{font-size:13.5px;color:var(--txt-dim);min-width:52px}
.mht-o input{flex:1;min-width:0;border:0;outline:none;background:transparent;color:var(--txt);font:inherit;font-size:14.5px;padding:10px 0}
.mht-o .phu{border:0;background:transparent;color:var(--txt-dim);font-size:13px;padding:6px}
.mht-goiy{position:absolute;left:60px;right:16px;top:100%;z-index:3;background:var(--mn);border:1px solid var(--mv);border-radius:12px;box-shadow:var(--shadow);max-height:240px;overflow:auto}
.mht-goiy button{display:block;width:100%;text-align:left;border:0;background:transparent;color:var(--txt);padding:8px 12px;font-size:13.5px}
.mht-goiy button:hover,.mht-goiy button.on{background:var(--mh)}
.mht-goiy small{color:var(--txt-dim)}
.mht-cuasoan textarea{flex:1;min-height:220px;border:0;outline:none;resize:none;padding:12px 16px;background:transparent;color:var(--txt);font:inherit;font-size:14.5px;line-height:1.55}
.mht-cuasoan .teps{display:flex;gap:6px;flex-wrap:wrap;padding:0 16px}
.mht-cuasoan .teps span{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:999px;background:var(--mh);font-size:12.5px;max-width:100%}
.mht-cuasoan .teps span.lon{background:color-mix(in srgb,var(--pri,#7c3aed) 14%,var(--mh))}
.mht-hanmuc{padding:6px 14px 10px;font-size:12.5px;color:#b45309}
.mht-goiy button.nhom{font-weight:600}
.mht-cuasoan .teps span b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px}
.mht-cuasoan .teps button{border:0;background:transparent;color:var(--txt-dim);width:24px;height:24px;border-radius:50%}
.mht-cuasoan .cuoi{display:flex;align-items:center;gap:8px;padding:10px 12px 12px 16px;flex-wrap:wrap}
.mht-gui{height:42px;padding:0 26px;border:0;border-radius:21px;color:#fff;font-weight:800;background:linear-gradient(120deg,var(--m1),var(--m2));box-shadow:0 8px 18px -10px var(--m2)}
.mht-gui:disabled{opacity:.6}
.mht-cuasoan .trangthai{flex:1;font-size:12px;color:var(--txt-dim)}
.mht-lop{position:fixed;inset:0;z-index:950;display:grid;place-items:center;padding:16px;background:rgba(15,23,42,.5)}
.mht-tam{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;background:var(--mn);color:var(--txt);border-radius:18px;box-shadow:var(--shadow)}
.mht-tam .mht-ldau{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--mv)}
.mht-tam .mht-ldau h3{flex:1;margin:0;font:800 17px 'Be Vietnam Pro',sans-serif}
.mht-tam .mht-ldau button{border:0;background:transparent;width:38px;height:38px;border-radius:50%;color:var(--txt)}
.mht-tam .mht-lthan{padding:14px 16px;display:flex;flex-direction:column;gap:12px}
.mht-tam label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700}
.mht-tam label.ngang{flex-direction:row;align-items:center;gap:8px;font-weight:600}
.mht-tam input[type=text],.mht-tam input[type=number],.mht-tam textarea,.mht-ql input[type=text],.mht-ql input[type=search]{padding:9px 11px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--mn));color:var(--txt);font:inherit;font-size:14px}
.mht-tam textarea{min-height:90px;resize:vertical}
.mht-tam .mht-lcuoi{display:flex;justify-content:flex-end;gap:8px;padding:12px 16px;border-top:1px solid var(--mv)}
.mht-anh{max-width:min(92vw,1100px);max-height:80vh;border-radius:12px;background:#fff}
.mht-ql .the{background:var(--mn);border:1px solid var(--mv);border-radius:18px;padding:14px 16px;margin-bottom:12px;box-shadow:var(--shadow-sm)}
.mht-ql h3{margin:0 0 8px;font:800 16px 'Be Vietnam Pro',sans-serif}
.mht-ql .luoi{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;align-items:end}
.mht-ql label{display:flex;flex-direction:column;gap:5px;font-size:12.5px;font-weight:700}
.mht-ql .bang{max-height:60vh;overflow:auto;border:1px solid var(--mv);border-radius:12px}
.mht-ql table{width:100%;border-collapse:collapse;font-size:13.5px}
.mht-ql th{position:sticky;top:0;background:var(--mh);text-align:left;padding:8px 10px;font-size:12.5px;z-index:1}
.mht-ql td{padding:8px 10px;border-top:1px solid var(--mv);vertical-align:middle}
.mht-ql .dc{display:flex;align-items:center;gap:4px;min-width:220px}
.mht-ql .dc input{width:140px;min-width:0;flex:1}
.mht-chip{display:inline-block;font-size:11.5px;font-weight:800;padding:2px 9px;border-radius:999px;background:#dcfce7;color:#166534;white-space:nowrap}
.mht-chip.khoa{background:#fee2e2;color:#991b1b}.mht-chip.chua{background:var(--mh);color:var(--txt-dim)}
.mht-cong2{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.mht-nho{font-size:12.5px;color:var(--txt-dim);margin:6px 0 0}
/* đợt 2: nhóm hộp thư, nhãn nghi rác, hoàn tác gửi, thành viên hộp chung */
.mht-nhom{margin:10px 0 2px;padding:0 14px;font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--txt-dim)}
.mht-hop{display:flex;align-items:center;gap:10px;min-height:40px;padding:4px 12px 4px 10px;border:0;border-radius:0 20px 20px 0;background:transparent;color:var(--txt);text-align:left;font-size:13.5px}
.mht-hop:hover{background:var(--mh)}
.mht-hop.on{background:color-mix(in srgb,var(--m2) 16%,transparent);font-weight:800}
.mht-hop b{flex:0 0 28px;height:28px;border-radius:9px;display:grid;place-items:center;color:#fff;font-size:13px;background:linear-gradient(135deg,var(--m1),var(--m2))}
.mht-hop.chung b{background:linear-gradient(135deg,#0f766e,#2563eb)}.mht-hop.nghi b{background:linear-gradient(135deg,#64748b,#94a3b8)}
.mht-hop span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mht-hop small{display:block;font-weight:400;font-size:11.5px;color:var(--txt-dim);overflow:hidden;text-overflow:ellipsis}
.mht-hop em{font-style:normal;font-size:12px;font-weight:800;color:var(--m1)}
.mht-soan:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.mht-nhan.rac{background:#fee2e2;color:#991b1b}
.mht-canh.do{background:#fee2e2;color:#991b1b}
.mht-hoantac{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:960;display:flex;align-items:center;gap:14px;overflow:hidden;padding:12px 8px 14px 20px;border-radius:14px;background:#1f2937;color:#fff;box-shadow:0 14px 36px -10px rgba(15,23,42,.6);animation:mhtLen .2s both}
.mht-hoantac button{border:0;background:transparent;color:#93c5fd;font-weight:800;padding:8px 14px;border-radius:10px;cursor:pointer;font:inherit}
.mht-hoantac button:hover{background:rgba(255,255,255,.12)}
.mht-hoantac i{position:absolute;left:0;bottom:0;height:4px;width:100%;background:linear-gradient(90deg,var(--m1),var(--m3));transform-origin:left;animation:mhtDem linear forwards}
@keyframes mhtDem{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.mht-tv{display:inline-flex;align-items:center;gap:4px;margin:2px 6px 2px 0;padding:3px 4px 3px 10px;border-radius:999px;background:var(--mh);font-size:12.5px}
.mht-tv i{font-style:normal;font-size:11px;font-weight:800;color:var(--m1)}
.mht-tv button{border:0;background:transparent;color:var(--txt-dim);width:22px;height:22px;border-radius:50%;cursor:pointer}
.mht-tv button:hover{background:#fee2e2;color:#991b1b}
.mht-them-tv{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}
.mht-them-tv input[type=text]{flex:1 1 200px}
@media (max-width:760px){.mht-nhom{display:none}.mht-hop{flex:0 0 auto;border-radius:999px;border:1px solid var(--mv);min-height:36px;padding:2px 12px 2px 6px}.mht-hop small{display:none}.mht-hoantac{width:calc(100vw - 24px);justify-content:space-between}}
/* khung thư hẹp (JS gắn .nar khi bề ngang < 1060px, kể cả khi có thanh bên admin): hai cột, mở thư thì ẩn danh sách */
.mht.nar .mht-than,.mht.nar:not(.co-doc) .mht-than{grid-template-columns:208px minmax(0,1fr)}.mht.nar .mht-doc{grid-column:2}.mht.nar:not(.co-doc) .mht-doc{display:none}.mht.nar.co-doc .mht-ds{display:none}
@media (max-width:760px){
  .mht .mht-than,.mht.nar .mht-than,.mht.nar:not(.co-doc) .mht-than{grid-template-columns:minmax(0,1fr)}.mht-doc,.mht.nar .mht-doc{grid-column:1}
  .mht-ds,.mht-doc{border-radius:0;border-left:0;border-right:0;box-shadow:none}
  .mht-dau,.mht-ray{padding-inline:12px}
  .mht-ray{flex-direction:row;overflow-x:auto;position:static;gap:6px;padding-bottom:4px;scrollbar-width:none}
  .mht-ray::-webkit-scrollbar{display:none}
  .mht-soan{flex:0 0 auto;margin:0;height:36px;padding:0 14px;border-radius:999px;font-size:14px;gap:6px}
  .mht-soan svg{width:16px;height:16px}
  .mht-logo{flex:1 1 100%}.mht-tim{flex:1 1 120px;height:42px}.mht-tim input{width:60px}.mht-dau{gap:6px}
  .mht-muc{flex:0 0 auto;border-radius:999px;border:1px solid var(--mv);height:36px;padding:0 12px;gap:6px}
  .mht-muc svg{display:none}
  .mht-cuon{max-height:none;min-height:0}
  .mht-doc{padding:14px}
  .mht-cuasoan{right:0;left:0;bottom:0;top:0;width:auto;max-height:none;border-radius:0}
  .mht-cuasoan .dau{border-radius:0}
  .mht-logo small{max-width:150px}
}
/* đợt 2C */
.m-do{--c:#dc2626;--ct:#fff}.m-cam{--c:#c2410c;--ct:#fff}.m-vang{--c:#eab308;--ct:#3b2a00}.m-luc{--c:#15803d;--ct:#fff}.m-lam{--c:#0e7490;--ct:#fff}.m-xanh{--c:#2563eb;--ct:#fff}.m-tim{--c:#7c3aed;--ct:#fff}.m-hong{--c:#be185d;--ct:#fff}.m-nau{--c:#92400e;--ct:#fff}.m-xam{--c:#475569;--ct:#fff}
.mht-lab{display:inline-flex;align-items:center;gap:4px;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:800;line-height:1.5;padding:1px 9px;margin-right:5px;border-radius:6px;background:var(--c);color:var(--ct,#fff);vertical-align:1px;box-shadow:0 1px 2px color-mix(in srgb,var(--c) 40%,transparent)}
.mht-cham{flex:0 0 18px;width:18px;height:14px;background:var(--c);clip-path:polygon(0 0,70% 0,100% 50%,70% 100%,0 100%);border-radius:2px 0 0 2px}
.mht-nl{height:34px}.mht-nl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mht-nl.on{background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--txt)}
.mht-nhom button{float:right;border:0;background:transparent;color:var(--txt-dim);cursor:pointer;font-size:14px;line-height:1;padding:0 4px}
.mht-dong.tro{outline:2px solid var(--m1);outline-offset:-2px}
.mht-nhanhang{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px;align-items:center}
.mht-hang{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--mv)}
.mht-hang>span{flex:1;min-width:0;font-size:13.5px}.mht-hang small{display:block;color:var(--txt-dim);font-size:12px}
.mht-hang select,.mht-tam select{padding:7px 8px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--mn));color:var(--txt);font:inherit;font-size:13.5px}
.mht-hang input[type=text]{flex:1;min-width:0}
.mht-hang button.x{border:0;background:transparent;color:var(--txt-dim);width:30px;height:30px;border-radius:50%;cursor:pointer}.mht-hang button.x:hover{background:#fee2e2;color:#991b1b}
.mht-luoi2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mht-nuthen{display:flex;flex-direction:column;gap:8px}
.mht-nuthen button{display:flex;justify-content:space-between;align-items:center;gap:10px;height:46px;padding:0 16px;border-radius:12px;border:1.5px solid var(--line);background:var(--mn);color:var(--txt);font-weight:700;cursor:pointer}
.mht-nuthen button:hover{border-color:var(--m1);color:var(--m1)}.mht-nuthen small{font-weight:400;color:var(--txt-dim)}
.mht-phim{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13.5px;align-items:center}
.mht-phim kbd{display:inline-block;min-width:22px;text-align:center;padding:2px 7px;border-radius:6px;border:1px solid var(--line);border-bottom-width:2px;background:var(--bg,var(--mn));font:700 12.5px ui-monospace,Menlo,Consolas,monospace}
.mht-phim h4{grid-column:1/-1;margin:8px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--txt-dim)}
.mht-cuasoan .mht-hen{height:42px;width:42px;border-radius:50%;border:1.5px solid var(--line);background:var(--mn);color:var(--txt);display:inline-grid;place-items:center}
@media (max-width:760px){#mhtPhim{display:none}.mht-luoi2{grid-template-columns:minmax(0,1fr)}}
.mht-vien[hidden],.mht-gui[hidden]{display:none}
@media (prefers-reduced-motion:reduce){.mht,.mht-cuasoan{animation:none}.mht-soan{transition:none}}
`;

  /* ─────────── khung nổi (cài đặt, xem ảnh, xác nhận) — đi qua lớp giữ chữ của vỏ ─────────── */
  function moLop(tieuDe, than, cuoi, rong) {
    const d = document.createElement('div');
    d.className = 'mht-lop';
    d.innerHTML = `<div class="mht-tam" role="dialog" aria-modal="true" aria-label="${esc(tieuDe)}" style="${rong ? 'width:auto;max-width:96vw;background:transparent;box-shadow:none' : ''}">
      ${rong ? '' : `<div class="mht-ldau"><h3>${esc(tieuDe)}</h3><button type="button" data-dong aria-label="Đóng">${ICON(I.dong)}</button></div>`}
      <div class="${rong ? '' : 'mht-lthan'}">${than}</div>${cuoi ? `<div class="mht-lcuoi">${cuoi}</div>` : ''}</div>`;
    d.addEventListener('click', e => { if (e.target.closest('[data-dong]')) dongLop(); });
    let xuong = null;
    d.addEventListener('pointerdown', e => { xuong = e.target; });
    d.addEventListener('click', e => { if (rong && e.target === d && xuong === d) dongLop(); });
    document.body.appendChild(d);
    LOP.push(d);
    C.moModalCoBack && C.moModalCoBack();
    return d;
  }
  function dongLop(tuBack) {
    const d = LOP.pop(); if (!d) return false;
    if (d._dong) { try { d._dong(); } catch (e) {} }
    d.remove();
    if (!tuBack && C.dongModalCoBack) C.dongModalCoBack();
    return true;
  }
  const nutBan = async (btn, fn) => { if (!btn || btn.disabled) return fn(); const cu = btn.innerHTML; btn.disabled = true; try { await fn(); } catch (e) { C.toast(loiTxt(e), 'bad'); } finally { btn.disabled = false; btn.innerHTML = cu; } };

  /* ─────────── dựng khung ─────────── */
  function dungVo() {
    if (!$('mhtCss')) { const st = document.createElement('style'); st.id = 'mhtCss'; st.textContent = CSS; document.head.appendChild(st); }
    K.innerHTML = `<div class="mht" id="mhtGoc">
      <div class="mht-dau">
        <div class="mht-logo"><b>${ICON(I.thu)}</b><div><h2>BMB Mail</h2><small id="mhtDiaChi"></small></div></div>
        <label class="mht-tim" id="mhtTimO"><span aria-hidden="true">${ICON(I.tim)}</span><span style="position:absolute;left:-9999px">Tìm trong thư</span>
          <input type="search" id="mhtTim" placeholder="Tìm thư, người gửi, tên tệp (gõ không dấu cũng được)" autocomplete="off"></label>
        <button type="button" class="mht-nutt" id="mhtMoi" aria-label="Tải lại hộp thư" title="Tải lại">${ICON(I.moi)}</button>
        <button type="button" class="mht-nutt" id="mhtPhim" aria-label="Phím tắt" title="Phím tắt (bấm ?)">⌨️</button>
        <button type="button" class="mht-nutt" id="mhtCaiDat" aria-label="Cài đặt hộp thư của tôi" title="Tên, chữ ký, nhãn, bộ lọc, tự trả lời">${ICON(I.caidat)}</button>
        <button type="button" class="mht-nutt" id="mhtQlNut" aria-label="Quản lý hộp thư" title="Quản lý hộp thư" hidden>${ICON(I.ql)}</button>
      </div>
      <div id="mhtNoi"></div>
    </div>`;
    quanSatNgang();
    $('mhtMoi').onclick = () => { if (VIEW === 'ql') veQl(); else taiDs(true); };
    $('mhtCaiDat').onclick = moCaiDat; $('mhtPhim').onclick = moPhim;
    $('mhtQlNut').onclick = () => { if (VIEW === 'ql') { VIEW = 'hop'; veHop(); } else moQl(); };
    let hen = null;
    $('mhtTim').addEventListener('input', () => { clearTimeout(hen); hen = setTimeout(() => { Q = $('mhtTim').value.trim(); TRANG = 0; CHON.clear(); taiDs(); }, 350); });
    $('mhtTim').addEventListener('keydown', e => { if (e.key === 'Escape' && $('mhtTim').value) { e.stopPropagation(); $('mhtTim').value = ''; Q = ''; taiDs(); } });
  }
  /** Bố cục theo bề ngang THẬT của khung thư (không theo màn hình, vì thanh bên admin chiếm chỗ):
   *  khung < 1060px → 2 cột (.nar); danh sách ≥ 720px → mỗi thư một hàng như Gmail (.rong). Có độ trễ nhỏ để không nhấp nháy. */
  let RO_GOC = null, RO_DS = null;
  function quanSatNgang() {
    if (typeof ResizeObserver === 'undefined') return;
    const goc = $('mhtGoc'); if (!goc) return;
    if (RO_GOC) RO_GOC.disconnect();
    RO_GOC = new ResizeObserver(() => { const w = goc.clientWidth; if (w) goc.classList.toggle('nar', goc.classList.contains('nar') ? w < 1090 : w < 1060); });
    RO_GOC.observe(goc);
  }
  function quanSatDs() {
    if (typeof ResizeObserver === 'undefined') return;
    const ds = document.querySelector('#mhtNoi .mht-ds'); if (!ds) return;
    if (RO_DS) RO_DS.disconnect();
    RO_DS = new ResizeObserver(() => { const w = ds.clientWidth; if (w) ds.classList.toggle('rong', ds.classList.contains('rong') ? w >= 680 : w >= 720); });
    RO_DS.observe(ds);
  }
  function capNhatDau() {
    const hc = hopHienTai(), h = hc ? { diaChi: hc.diaChi } : TOI && TOI.hop;
    $('mhtDiaChi').textContent = h ? h.diaChi : (TOI && TOI.quanLy ? 'Quản lý hộp thư' : '');
    $('mhtQlNut').hidden = !(TOI && (TOI.quanLy || TOI.chuHT));
    $('mhtCaiDat').hidden = !h; $('mhtPhim').hidden = !h; $('mhtTimO').style.display = h && VIEW === 'hop' ? '' : 'none';
    if (C.baoHopThu) C.baoHopThu(TOI);
  }

  /** Chọn hộp thư đang xem. Hộp không còn trong danh sách được giao (bị rút quyền, bị xoá) thì quay về hộp cá nhân / hộp đầu tiên. */
  function chonHopHopLe() {
    const chung = (TOI && TOI.chung) || [];
    if (HOP_ID && !chung.some(h => h.id === HOP_ID)) { HOP_ID = 0; THU_MUC = 'den'; Q = ''; DS = []; dongHoi(true); C.toast && C.toast('Bạn không còn được giao hộp thư đó.', 'bad'); }
    if (!HOP_ID && !(TOI && TOI.hop) && chung.length) HOP_ID = chung[0].id;
  }
  function chonHop(id) {
    if (id === HOP_ID) return;
    HOP_ID = id; THU_MUC = 'den'; Q = ''; TRANG = 0; DS = []; NHAN = []; NHAN_LOC = 0; CON_TRO = -1; CHON.clear(); dongHoi(true);
    veHop(); taiDs(true);
  }
  function nhomHopHtml() {
    const chung = (TOI && TOI.chung) || [], co = TOI && TOI.hop;
    if (!chung.length) return '';
    const mot = (id, ten, dc, chua, loai, chu) => `<button type="button" class="mht-hop${loai ? ' ' + loai : ''}${id === HOP_ID ? ' on' : ''}" data-hop="${id}" ${id === HOP_ID ? 'aria-current="true"' : ''} title="${esc(dc)}">
      <b>${esc(chuDau(chu || ten))}</b><span>${esc(ten)}<small>${esc(dc)}</small></span>${chua ? `<em>${chua}</em>` : ''}</button>`;
    return (co ? `<div class="mht-nhom">Hộp thư của tôi</div>${mot(0, TOI.hop.ten || 'Hộp thư của tôi', TOI.hop.diaChi, TOI.chuaDoc, '', TOI.hop.ten || 'T')}` : '') +
      `<div class="mht-nhom">Hộp thư chung</div>` + chung.map(h => mot(h.id, h.ten || h.diaChi, h.diaChi + (h.keNhiem ? ' · người nghỉ việc' : '') + (h.gui ? '' : ' · chỉ đọc'), h.chuaDoc, h.keNhiem ? 'nghi' : 'chung', h.ten || h.diaChi)).join('');
  }
  function veHop() {
    const n = $('mhtNoi'); if (!n) return;
    chonHopHopLe();
    $('mhtGoc').classList.toggle('co-doc', !!HOI_ID);
    capNhatDau();
    const hc = hopHienTai(), ghi = coGhi();
    n.innerHTML = `<div class="mht-than">
      <nav class="mht-ray" aria-label="Thư mục">
        <button type="button" class="mht-soan" id="mhtSoan" ${ghi ? '' : 'disabled title="Bạn chỉ có quyền đọc hộp thư này"'}>${ICON(I.but)}Soạn thư</button>
        ${nhomHopHtml()}${nhomHopHtml() ? '<div class="mht-nhom">Thư mục</div>' : ''}
        ${THU_MUC_DS.map(([k, ten, p]) => `<button type="button" class="mht-muc${k === THU_MUC && !Q && !NHAN_LOC ? ' on' : ''}" data-muc="${k}" ${k === THU_MUC && !Q && !NHAN_LOC ? 'aria-current="page"' : ''}>
          ${ICON(p)}<span>${ten}</span><em id="mhtDem_${k}"></em></button>`).join('')}
        <div id="mhtNhanNav"></div>
      </nav>
      <section class="mht-ds" aria-label="Danh sách thư"><div id="mhtDs"></div></section>
      <article class="mht-doc" aria-label="Nội dung thư" id="mhtDoc"></article>
    </div>`;
    $('mhtSoan').onclick = () => { if (coGhi()) moSoan({}); };
    n.querySelectorAll('[data-hop]').forEach(b => b.onclick = () => chonHop(Number(b.dataset.hop)));
    n.querySelectorAll('[data-muc]').forEach(b => b.onclick = () => {
      THU_MUC = b.dataset.muc; NHAN_LOC = 0; CON_TRO = -1; Q = ''; $('mhtTim').value = ''; TRANG = 0; CHON.clear(); dongHoi(true); veHop(); taiDs();
    });
    veDem(); veDs(); veDoc(); veNhanNav(); quanSatDs();
  }
  /** Nhãn màu của hộp thư ở thanh trái: bấm để lọc theo nhãn, bấm lại để bỏ lọc. */
  function veNhanNav() {
    const n = $('mhtNhanNav'); if (!n) return;
    const ghi = coGhi();
    n.innerHTML = (NHAN.length || ghi ? `<div class="mht-nhom">Nhãn${ghi ? '<button type="button" id="mhtNhanSua" title="Tạo, đổi tên, đổi màu, xoá nhãn" aria-label="Sửa nhãn">✎</button>' : ''}</div>` : '') +
      NHAN.map(x => `<button type="button" class="mht-muc mht-nl m-${esc(x.mau)}${x.id === NHAN_LOC ? ' on' : ''}" data-nhan="${x.id}" ${x.id === NHAN_LOC ? 'aria-current="true"' : ''}><i class="mht-cham"></i><span>${esc(x.ten)}</span></button>`).join('');
    n.querySelectorAll('[data-nhan]').forEach(b => b.onclick = () => {
      const id = Number(b.dataset.nhan); NHAN_LOC = NHAN_LOC === id ? 0 : id; THU_MUC = NHAN_LOC ? 'tatca' : 'den';
      Q = ''; $('mhtTim').value = ''; TRANG = 0; CON_TRO = -1; CHON.clear(); dongHoi(true); veHop(); taiDs(true);
    });
    const sua = $('mhtNhanSua'); if (sua) sua.onclick = moNhan;
  }
  function veDem() {
    const e1 = $('mhtDem_den'), e2 = $('mhtDem_nhap'), hc = hopHienTai();
    const chua = hc ? hc.chuaDoc : TOI && TOI.chuaDoc, nhap = hc ? hc.nhap : TOI && TOI.nhap;
    if (e1) e1.textContent = chua ? String(chua) : '';
    if (e2) e2.textContent = nhap ? String(nhap) : '';
    document.querySelectorAll('.mht-hop[data-hop]').forEach(b => { const id = Number(b.dataset.hop); const h = id ? (TOI.chung || []).find(x => x.id === id) : null; const c = id ? (h ? h.chuaDoc : 0) : TOI.chuaDoc;
      let em = b.querySelector('em'); if (c) { if (!em) { em = document.createElement('em'); b.appendChild(em); } em.textContent = c; } else if (em) em.remove(); });
  }

  /* ─────────── danh sách ─────────── */
  async function taiDs(tay) {
    if (DANG_TAI && !tay) return;
    DANG_TAI = true;
    const muc = THU_MUC, q = Q, trang = TRANG, nl = NHAN_LOC;
    if (!trang && $('mhtDs') && !DS.length) $('mhtDs').innerHTML = '<div class="mht-trong"><b>⏳</b>Đang tải thư…</div>';
    try {
      const j = await goiH('ht_ds', { thuMuc: muc, q, trang, nhan: nl || undefined }, tay ? undefined : { nen: !tay && !!DS.length });
      if (muc !== THU_MUC || q !== Q || nl !== NHAN_LOC) return;
      if (j.nhan) NHAN = j.nhan;
      if (NHAN_LOC && !NHAN.some(x => x.id === NHAN_LOC)) { NHAN_LOC = 0; THU_MUC = 'den'; TRANG = 0; DS = []; setTimeout(() => { veHop(); taiDs(true); }, 0); return; }   // nhãn vừa bị xoá
      DS = trang ? DS.concat(j.data) : j.data; CON_NUA = j.conNua; if (!trang) CON_TRO = -1;
      veDs(); veNhanNav();
      napToi(true);
    } catch (e) {
      if ($('mhtDs')) $('mhtDs').innerHTML = `<div class="mht-trong"><b>📡</b>${esc(loiTxt(e))}</div>`;
      if (e.message === 'KHONG_CO_QUYEN' || e.message === 'CHUA_CO_HOP') napToi(true);   // vừa bị rút quyền: cập nhật danh sách hộp được giao
    } finally { DANG_TAI = false; }
  }
  function veDs() {
    const n = $('mhtDs'); if (!n) return;
    const chonHet = DS.length && DS.every(r => CHON.has(r.hoi));
    const muc = THU_MUC, trongXoa = muc === 'xoa';
    const ghi = coGhi();
    const cong = CHON.size ? `${ghi ? `
      <button type="button" class="mht-nutt" data-cong="${trongXoa ? 'khoiphuc' : muc === 'luu' || muc === 'rac' ? 'den' : 'luu'}" title="${trongXoa ? 'Khôi phục' : muc === 'luu' || muc === 'rac' ? 'Chuyển vào Hộp thư đến' : 'Lưu trữ'}" aria-label="${trongXoa ? 'Khôi phục' : 'Lưu trữ'}">${ICON(trongXoa ? I.khoiphuc : I.luu)}</button>
      ${trongXoa ? `<button type="button" class="mht-nutt" data-cong="xoahan" title="Xoá vĩnh viễn" aria-label="Xoá vĩnh viễn" style="color:#dc2626">${ICON(I.xoa)}</button>`
        : `<button type="button" class="mht-nutt" data-cong="xoa" title="Xoá" aria-label="Xoá">${ICON(I.xoa)}</button>`}
      ${muc !== 'rac' && !trongXoa ? `<button type="button" class="mht-nutt" data-cong="rac" title="Báo cáo thư rác" aria-label="Thư rác">${ICON(I.rac)}</button>` : ''}` : ''}
      ${ghi && !trongXoa ? `<button type="button" class="mht-nutt" data-cong="nhan" title="Gắn nhãn màu" aria-label="Gắn nhãn">${ICON(I.nhan)}</button>` : ''}
      <button type="button" class="mht-nutt" data-cong="doc" title="Đánh dấu đã đọc" aria-label="Đánh dấu đã đọc">${ICON(I.doc)}</button>
      <button type="button" class="mht-nutt" data-cong="chuadoc" title="Đánh dấu chưa đọc" aria-label="Đánh dấu chưa đọc">${ICON(I.thu)}</button>` : '';
    n.innerHTML = `<div class="mht-cong">
        <label title="Chọn tất cả"><input type="checkbox" id="mhtChonHet" aria-label="Chọn tất cả thư trong trang" ${chonHet ? 'checked' : ''}></label>
        ${CHON.size ? `<span style="font-size:13px;font-weight:700;margin:0 4px">${CHON.size} đã chọn</span>` : `<span class="ten">${Q ? 'Kết quả tìm “' + esc(Q) + '”' : NHAN_LOC ? 'Nhãn: ' + esc((NHAN.find(x => x.id === NHAN_LOC) || {}).ten || '') : esc(TEN_MUC[muc])}</span>`}${cong}
      </div>
      ${!ghi ? `<div class="mht-canh xanh" style="margin:8px 10px 0">🔒 ${hopHienTai() && hopHienTai().khoa ? 'Hộp thư đã khoá (người nghỉ việc hoặc khoá tay): chỉ đọc.' : 'Bạn chỉ có quyền đọc hộp thư này.'}</div>` : ''}
      <div class="mht-cuon" id="mhtCuon">${DS.length ? DS.map((r, i) => dongHtml(r, i)).join('') :
        `<div class="mht-trong"><b>${Q ? '🔎' : muc === 'den' ? '📭' : '🗂️'}</b>${Q ? 'Không có thư nào khớp. Thử từ khác hoặc gõ không dấu.' : NHAN_LOC ? 'Chưa có thư nào gắn nhãn này.' : muc === 'den' ? 'Hộp thư đến đang trống.' : 'Chưa có thư nào ở ' + esc(TEN_MUC[muc]) + '.'}</div>`}
        ${CON_NUA ? '<button type="button" class="mht-them" id="mhtThem">Xem thư cũ hơn</button>' : ''}
        ${trongXoa && DS.length ? '<p class="mht-nho" style="padding:0 14px 12px">Thư trong Thùng rác tự xoá vĩnh viễn sau 30 ngày.</p>' : ''}</div>`;
    $('mhtChonHet').onchange = e => { if (e.target.checked) DS.forEach(r => CHON.add(r.hoi)); else CHON.clear(); veDs(); };
    n.querySelectorAll('[data-cong]').forEach(b => b.onclick = () => nutBan(b, () => thaoTac(b.dataset.cong, [...CHON])));
    const t = $('mhtThem'); if (t) t.onclick = () => { TRANG++; taiDs(true); };
    n.querySelectorAll('.mht-dong').forEach(d => {
      const hoi = Number(d.dataset.hoi);
      d.onclick = e => { if (e.target.closest('input,.mht-sao')) return; moDong(hoi); };
      d.onkeydown = e => { if (e.key === 'Enter' && e.target === d) moDong(hoi); };
      d.querySelector('input').onchange = e => { if (e.target.checked) CHON.add(hoi); else CHON.delete(hoi); veDs(); };
      d.querySelector('.mht-sao').onclick = async e => {
        const r = DS.find(x => x.hoi === hoi); if (!r) return;
        r.sao = !r.sao; veDs();
        try { await goiH('ht_danh_dau', { hoi: [hoi], sao: r.sao }); if (THU_MUC === 'sao' && !r.sao) { DS = DS.filter(x => x.hoi !== hoi); veDs(); } }
        catch (er) { r.sao = !r.sao; veDs(); C.toast(loiTxt(er), 'bad'); }
      };
    });
  }
  function dongHtml(r, idx) {
    const nhan = r.guiTt === 'hen' ? `<span class="mht-nhan cho" title="Thư sẽ tự gửi đúng giờ hẹn">⏰ Hẹn ${esc(gioHen(r.henLuc))}</span>` : r.nhap ? '<span class="mht-nhan nhap">Nháp</span>' : r.guiTt === 'loi' ? '<span class="mht-nhan loi">Gửi lỗi</span>'
      : r.guiTt === 'cho_lai' || r.guiTt === 'cho' || r.guiTt === 'cho_gui' || r.guiTt === 'dang_gui' ? '<span class="mht-nhan cho">Đang chờ gửi</span>' : r.nghi ? '<span class="mht-nhan rac" title="Hệ thống nghi đây là thư rác hoặc lừa đảo">⚠️ Nghi thư rác</span>' : '';
    return `<div class="mht-dong${r.chua ? ' chua' : ''}${r.hoi === HOI_ID ? ' mo' : ''}${idx === CON_TRO ? ' tro' : ''}" data-hoi="${r.hoi}" tabindex="0" role="button" aria-label="${esc((r.chua ? 'Chưa đọc. ' : '') + r.tu + '. ' + r.chuDe)}">
      <input type="checkbox" aria-label="Chọn thư" ${CHON.has(r.hoi) ? 'checked' : ''}>
      <button type="button" class="mht-sao${r.sao ? ' on' : ''}" aria-label="${r.sao ? 'Bỏ gắn sao' : 'Gắn sao'}" aria-pressed="${r.sao}">${ICON(I.sao)}</button>
      <div class="mht-tx"><div class="ai">${esc(r.tu || '(không rõ)')}${r.n > 1 ? `<i>${r.n}</i>` : ''}</div>
        <div class="mht-tn"><span class="cd">${nhan}${nhanChip(r.nhan)}${esc(r.chuDe)}</span><span class="tt">${esc(r.tomTat)}</span></div></div>
      <div class="gio"><span>${esc(ngay(r.luc))}</span>${r.tep ? `<span title="Có tệp đính kèm">${ICON(I.kep)}</span>` : ''}</div>
    </div>`;
  }
  async function thaoTac(lenh, hoi) {
    if (!hoi.length) return;
    if (lenh === 'nhan') return moGanNhan(hoi);
    if (lenh === 'xoahan') {
      if (!confirm('Xoá vĩnh viễn ' + hoi.length + ' hội thoại? Không lấy lại được.')) return;
      await goiH('ht_xoa_han', { hoi });
      C.toast('Đã xoá vĩnh viễn', 'ok');
    } else {
      const body = { hoi };
      if (lenh === 'doc') body.doc = true; else if (lenh === 'chuadoc') body.doc = false; else body.chuyen = lenh;
      const jd = await goiH('ht_danh_dau', body);
      if (lenh === 'rac' && jd && jd.chan && jd.chan.length) C.toast('Đã chuyển vào Thư rác. Thư sau của ' + (jd.chan.length === 1 ? jd.chan[0] : jd.chan.length + ' người gửi này') + ' sẽ vào thẳng Thư rác.', 'ok');
      else if (lenh === 'den' && jd && jd.boChan && jd.boChan.length) C.toast('Đã chuyển vào Hộp thư đến và bỏ chặn ' + (jd.boChan.length === 1 ? jd.boChan[0] : jd.boChan.length + ' người gửi'), 'ok');
      else C.toast({ luu: 'Đã lưu trữ', xoa: 'Đã chuyển vào Thùng rác', rac: 'Đã chuyển vào Thư rác', den: 'Đã chuyển vào Hộp thư đến', khoiphuc: 'Đã khôi phục', doc: 'Đã đánh dấu đã đọc', chuadoc: 'Đã đánh dấu chưa đọc' }[lenh] || 'Xong', 'ok');
    }
    CHON.clear();
    if (hoi.includes(HOI_ID) && lenh !== 'doc') dongHoi(true);
    TRANG = 0; await taiDs(true);
    if (HOI_ID && lenh === 'chuadoc') { dongHoi(true); veHop(); }
  }

  /* ─────────── đọc hội thoại ─────────── */
  async function moDong(hoi) {
    const r = DS.find(x => x.hoi === hoi);
    if (r && r.nhap && THU_MUC === 'nhap') return moNhapTuHoi(hoi);
    const daMo = !!HOI_ID;
    HOI_ID = hoi; HOI = null; CHO_ANH.clear();
    if (r) r.chua = false;
    if (!daMo && window.matchMedia('(max-width:1180px)').matches && C.moModalCoBack) { C.moModalCoBack(); HOI_BACK = true; }   // điện thoại: Back của máy đóng thư, về danh sách
    $('mhtGoc').classList.add('co-doc'); veDs(); veDoc();
    try {
      const j = await goiH('ht_hoi', { id: hoi, thuMuc: THU_MUC });
      if (HOI_ID !== hoi) return;
      HOI = j; veDoc(); napToi(true);
    } catch (e) { if (HOI_ID === hoi && $('mhtDoc')) $('mhtDoc').innerHTML = `<div class="mht-trong"><b>📡</b>${esc(loiTxt(e))}</div>`; }
  }
  let HOI_BACK = false;
  function dongHoi(khongVe, tuBack) {
    if (!HOI_ID) return false;
    HOI_ID = 0; HOI = null;
    if (HOI_BACK) { HOI_BACK = false; if (!tuBack && C.dongModalCoBack) C.dongModalCoBack(); }
    if (!khongVe) { $('mhtGoc').classList.remove('co-doc'); veDs(); veDoc(); }
    return true;
  }
  const loaiTep = t => {
    const l = String(t.loai || ''), ten = String(t.ten || '').toLowerCase();
    if (/pdf/.test(l) || /\.pdf$/.test(ten)) return ['PDF', '#dc2626'];
    if (/sheet|excel|csv/.test(l) || /\.(xlsx?|csv)$/.test(ten)) return ['XLS', '#16a34a'];
    if (/word|document/.test(l) || /\.docx?$/.test(ten)) return ['DOC', '#2563eb'];
    if (/^image\//.test(l)) return ['ẢNH', '#7c3aed'];
    if (/zip|rar|7z|compressed/.test(l)) return ['ZIP', '#b45309'];
    return ['TỆP', '#64748b'];
  };
  function veDoc() {
    const n = $('mhtDoc'); if (!n) return;
    if (!HOI_ID) {
      n.innerHTML = `<div class="mht-trong" style="padding-top:90px"><b>✉️</b>Chọn một thư để đọc.<br><span class="mht-nho">Mẹo: gõ vào ô tìm kiếm không cần dấu, ví dụ “bao gia”.</span></div>`;
      return;
    }
    if (!HOI) { n.innerHTML = '<div class="mht-trong" style="padding-top:90px"><b>⏳</b>Đang mở thư…</div>'; return; }
    const ds = HOI.thu, cuoi = ds[ds.length - 1], trongXoa = THU_MUC === 'xoa', trongRac = ds.every(t => t.thuMuc === 'rac');
    n.innerHTML = `<div class="mht-cdoc">
        <button type="button" class="mht-nutt" id="mhtLui" aria-label="Quay lại danh sách" title="Quay lại">${ICON(I.lui)}</button>
        ${!coGhi() ? `<button type="button" class="mht-nutt" data-hoi-cong="chuadoc" title="Đánh dấu chưa đọc" aria-label="Đánh dấu chưa đọc">${ICON(I.thu)}</button>` : trongXoa ? `<button type="button" class="mht-nutt" data-hoi-cong="khoiphuc" title="Khôi phục" aria-label="Khôi phục">${ICON(I.khoiphuc)}</button>
          <button type="button" class="mht-nutt" data-hoi-cong="xoahan" title="Xoá vĩnh viễn" aria-label="Xoá vĩnh viễn" style="color:#dc2626">${ICON(I.xoa)}</button>`
        : `<button type="button" class="mht-nutt" data-hoi-cong="${trongRac || THU_MUC === 'luu' ? 'den' : 'luu'}" title="${trongRac ? 'Không phải thư rác' : THU_MUC === 'luu' ? 'Chuyển vào Hộp thư đến' : 'Lưu trữ'}" aria-label="Lưu trữ">${ICON(trongRac ? I.khoiphuc : I.luu)}</button>
          <button type="button" class="mht-nutt" data-hoi-cong="xoa" title="Xoá" aria-label="Xoá">${ICON(I.xoa)}</button>
          ${trongRac ? '' : `<button type="button" class="mht-nutt" data-hoi-cong="rac" title="Báo cáo thư rác" aria-label="Thư rác">${ICON(I.rac)}</button>`}
          <button type="button" class="mht-nutt" data-hoi-cong="nhan" title="Gắn nhãn màu (phím L)" aria-label="Gắn nhãn">${ICON(I.nhan)}</button>
          <button type="button" class="mht-nutt" data-hoi-cong="chuadoc" title="Đánh dấu chưa đọc" aria-label="Đánh dấu chưa đọc">${ICON(I.thu)}</button>`}
      </div>
      <div class="mht-dau2"><h1>${esc(HOI.hoi.chuDe)}</h1></div>
      ${HOI.nhan && HOI.nhan.length ? `<div class="mht-nhanhang">${nhanChip(HOI.nhan.map(x => x.id))}</div>` : ''}
      ${ds.map((t, i) => thuHtml(t, i === ds.length - 1 || ds.length <= 2 || t.thuMuc === 'nhap')).join('')}
      ${trongXoa || !coGhi() ? '' : `<div class="mht-hd">
        <button type="button" data-tl="1">${ICON(I.traloi)}Trả lời</button>
        ${(cuoi.den.length + cuoi.cc.length) > 1 ? `<button type="button" data-tl="2">${ICON(I.tatca)}Trả lời tất cả</button>` : ''}
        <button type="button" data-tl="3">${ICON(I.tiep)}Chuyển tiếp</button></div>`}`;
    $('mhtLui').onclick = () => dongHoi();
    n.querySelectorAll('[data-huy-hen]').forEach(b => b.onclick = () => nutBan(b, async () => {
      const r = await goiH('ht_gui_huy', { id: Number(b.dataset.huyHen) });
      C.toast('Đã huỷ hẹn giờ, thư quay lại khung soạn', 'ok'); dongHoi(); moSoan(Object.assign({}, r.soan, { tieuDe: 'Thư nháp' })); napToi(true); taiDs(true);
    }));
    n.querySelectorAll('[data-hoi-cong]').forEach(b => b.onclick = () => nutBan(b, () => thaoTac(b.dataset.hoiCong, [HOI_ID])));
    n.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => traLoi(cuoi, b.dataset.tl));
    n.querySelectorAll('.mht-gon').forEach(g => g.onclick = () => { const t = ds.find(x => x.id === Number(g.dataset.thu)); g.outerHTML = thuHtml(t, true); ganKhung(n); ganNut(n); });
    ganKhung(n); ganNut(n);
  }
  function thuHtml(t, mo) {
    const toi = HOI && HOI.toi, laToi = t.tu === toi;
    const tenHien = laToi ? 'Tôi' : (t.tuTen || t.tu), nguoiNhan = [...t.den, ...t.cc].map(d => d.e === toi ? 'tôi' : (d.t || d.e)).join(', ');
    if (!mo) return `<div class="mht-thu mht-gon" data-thu="${t.id}" role="button" tabindex="0" aria-label="Mở thư của ${esc(tenHien)}">
      <div class="mht-av" style="background:${mauTen(t.tu)}">${esc(chuDau(t.tuTen || t.tu))}</div>
      <div style="min-width:0"><div class="mht-tu"><b>${esc(tenHien)}</b><time>${esc(ngay(t.luc))}</time></div><div class="mht-tom">${esc((t.thuan || '').replace(/\s+/g, ' ').slice(0, 160))}</div></div></div>`;
    const coAnhNgoai = t.html && /<img[^>]+src\s*=\s*["']?\s*https?:/i.test(t.html);
    return `<div class="mht-thu" data-thu="${t.id}">
      <div class="mht-av" style="background:${mauTen(t.tu)}">${esc(chuDau(t.tuTen || t.tu))}</div>
      <div style="min-width:0">
        <div class="mht-tu"><b>${esc(tenHien)}</b><span>&lt;${esc(t.tu)}&gt;</span><time>${esc(ngay(t.luc, true))}</time></div>
        <div class="mht-toi">tới ${esc(nguoiNhan || '(không có)')}${t.bcc && t.bcc.length ? ' · bcc: ' + esc(t.bcc.map(d => d.t || d.e).join(', ')) : ''}</div>
        ${t.thuMuc === 'nhap' ? `<div class="mht-canh xanh">📝 Thư nháp chưa gửi.${coGhi() ? `<button type="button" data-nhap="${t.id}">Soạn tiếp</button>` : ''}</div>` : ''}
        ${t.guiTt === 'loi' ? `<div class="mht-canh" style="background:#fee2e2;color:#991b1b">⚠️ Thư chưa gửi được: ${esc(t.guiLoi || '')}. Kiểm tra địa chỉ rồi gửi lại.</div>` : ''}
        ${t.guiTt === 'hen' ? `<div class="mht-canh">⏰ Thư hẹn gửi lúc <b>${esc(gioHen(t.henLuc))}</b>.${coGhi() ? `<button type="button" data-huy-hen="${t.id}">Huỷ hẹn giờ và sửa</button>` : ''}</div>` : ''}
        ${t.guiTt === 'cho_gui' || t.guiTt === 'dang_gui' ? `<div class="mht-canh">⏳ Thư đang chờ gửi, vài giây nữa sẽ đi.</div>` : ''}
        ${t.guiTt === 'cho_lai' || t.guiTt === 'cho' ? `<div class="mht-canh">⏳ Đang chờ gửi lại, máy chủ tự thử lại sau vài phút.</div>` : ''}
        ${t.nghi ? `<div class="mht-canh do">⚠️ Nghi là thư rác hoặc lừa đảo${t.nghiLyDo ? ': ' + esc(t.nghiLyDo) : ''}. Chưa chắc thì đừng bấm link, mở tệp hay chuyển tiền. Thư vẫn nằm ở đây, chưa bị xoá.</div>` : ''}
        ${t.guiBoi && (hopHienTai() || t.thuMuc === 'gui') ? `<div class="mht-toi" style="margin-top:-4px">Gửi bởi <b>${esc(t.guiBoi)}</b>${hopHienTai() ? ' (gửi thay)' : ''}</div>` : ''}
        ${t.ngoai ? `<div class="mht-canh">🛡️ Thư từ ngoài công ty. Cẩn thận với link, tệp đính kèm và yêu cầu chuyển tiền.</div>` : ''}
        ${coAnhNgoai && !CHO_ANH.has(t.id) ? `<div class="mht-canh xanh">🖼️ Ảnh từ bên ngoài đang ẩn để bảo vệ bạn.<button type="button" data-anh="${t.id}">Hiện ảnh</button></div>` : ''}
        ${t.html ? `<iframe class="mht-khung" data-khung="${t.id}" title="Nội dung thư" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe>`
          : `<div class="mht-chu">${esc(t.thuan || '')}</div>`}
        ${t.tep.length ? `<div class="mht-teps">${t.tep.map(x => { const [nhan, mau] = loaiTep(x);
          return `<button type="button" class="mht-tep" data-tep="${x.id}" data-loai="${esc(x.loai)}" title="${esc(x.ten)}"><i style="background:${mau}">${nhan}</i><div><b>${esc(x.ten)}</b><small>${kichThuoc(x.kichThuoc)}</small></div></button>`; }).join('')}</div>` : ''}
      </div></div>`;
  }
  function ganKhung(n) {
    n.querySelectorAll('iframe[data-khung]').forEach(f => {
      if (f._ok) return; f._ok = true;
      const t = HOI.thu.find(x => x.id === Number(f.dataset.khung)); if (!t) return;
      const anh = CHO_ANH.has(t.id) ? ' https: http:' : '';
      f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:${anh}; style-src 'unsafe-inline'; font-src data:">` +
        `<base target="_blank"><style>html,body{margin:0;padding:0}body{font:14px/1.5 Arial,Helvetica,sans-serif;color:#1f2937;background:#fff;word-wrap:break-word;overflow-wrap:anywhere;padding:2px}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${t.html}</body></html>`;
      const doCao = () => { try { const b = f.contentDocument && f.contentDocument.documentElement; if (b) f.style.height = Math.min(Math.max(b.scrollHeight + 4, 60), 20000) + 'px'; } catch (e) {} };
      f.onload = () => { doCao(); setTimeout(doCao, 400); setTimeout(doCao, 1500); };
    });
  }
  function ganNut(n) {
    n.querySelectorAll('[data-anh]').forEach(b => b.onclick = () => { CHO_ANH.add(Number(b.dataset.anh)); veDoc(); });
    n.querySelectorAll('[data-tep]').forEach(b => b.onclick = () => nutBan(b, () => moTep(Number(b.dataset.tep), b.dataset.loai, b.title)));
    n.querySelectorAll('[data-nhap]').forEach(b => b.onclick = () => moNhap(HOI.thu.find(t => t.id === Number(b.dataset.nhap))));
  }
  async function moTep(id, loai, ten) {
    const j = await goiH('ht_tep_link', { id, tai: !/^image\/(png|jpe?g|gif|webp)$/i.test(loai) });
    const r = await fetch(j.url); if (!r.ok) throw new Error(r.status === 410 ? 'Link đã hết hạn, bấm lại.' : 'Không tải được tệp.');
    const blob = await r.blob(), url = URL.createObjectURL(blob);
    if (/^image\/(png|jpe?g|gif|webp)$/i.test(loai)) {
      const d = moLop(ten, `<img class="mht-anh" src="${url}" alt="${esc(ten)}"><div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
        <a class="mht-vien" href="${url}" download="${esc(ten)}">${ICON(I.tai)}Tải về</a><button type="button" class="mht-vien" data-dong>Đóng</button></div>`, '', true);
      d._dong = () => setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const a = document.createElement('a'); a.href = url; a.download = ten || 'tep'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* ─────────── soạn thư (tự lưu nháp) ─────────── */
  const coRe = (cd, tien) => new RegExp('^' + tien + '\\s*:', 'i').test(cd || '') ? cd : tien + ': ' + (cd || '');
  function traLoi(t, kieu) {
    const toi = HOI.toi, laToi = t.tu === toi;
    if (kieu === '3') return moSoan({ chuDe: coRe(t.chuDe, 'Fwd'), traLoi: t.id, chuyenTiep: true, tep: t.tep.map(x => ({ ...x })), tieuDe: 'Chuyển tiếp' });
    let den = laToi ? t.den : [{ e: t.tu, t: t.tuTen }], cc = [];
    if (kieu === '2') { cc = [...(laToi ? [] : t.den), ...t.cc].filter(d => d.e !== toi && !den.some(x => x.e === d.e)); }
    moSoan({ den: den.map(d => d.t ? d.t + ' <' + d.e + '>' : d.e).join(', '), cc: cc.map(d => d.t ? d.t + ' <' + d.e + '>' : d.e).join(', '),
      chuDe: coRe(t.chuDe, 'Re'), traLoi: t.id, tieuDe: 'Trả lời' });
  }
  async function moNhapTuHoi(hoi) {
    try { const j = await goiH('ht_hoi', { id: hoi, thuMuc: 'nhap' }); const t = j.thu.filter(x => x.thuMuc === 'nhap').pop(); if (t) moNhap(t); }
    catch (e) { C.toast(loiTxt(e), 'bad'); }
  }
  function moNhap(t) {
    if (!t) return;
    const ds = a => a.map(d => d.t ? d.t + ' <' + d.e + '>' : d.e).join(', ');
    moSoan({ nhapId: t.id, traLoi: t.traLoi || 0, chuyenTiep: !!t.chuyenTiep, den: ds(t.den), cc: ds(t.cc), bcc: ds(t.bcc), chuDe: t.chuDe, noiDung: t.thuan, tep: t.tep.map(x => ({ ...x })), tieuDe: 'Thư nháp' });
  }
  /** Nhắc hạn mức gửi mỗi ngày khi hộp cá nhân đã dùng từ 80%. */
  function hanMucChu(hop) {
    if (hop || !TOI || !TOI.tranNgay) return '';
    const n = TOI.guiHomNay || 0, t = TOI.tranNgay;
    if (n < Math.ceil(t * 0.8)) return '';
    return n >= t ? 'Hôm nay hộp thư của bạn đã gửi đủ ' + t + ' thư, mai mới gửi tiếp được.' : 'Hôm nay hộp thư của bạn đã gửi ' + n + '/' + t + ' thư.';
  }
  async function moSoan(o) {
    if (SOAN) { await dongSoan(); }
    SOAN = { hop: o.hop === undefined ? HOP_ID : o.hop, nhapId: o.nhapId || 0, traLoi: o.traLoi || 0, chuyenTiep: !!o.chuyenTiep, tep: o.tep || [], dangTai: 0, hen: null, ban: '', moCc: !!(o.cc || o.bcc), luu: Promise.resolve() };
    const d = document.createElement('div');
    d.className = 'mht-cuasoan'; d.id = 'mhtCuaSoan'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Soạn thư');
    d.dataset.giuBo = '1';   // khung tự lưu nháp: lớp giữ chữ của vỏ không cần hỏi
    d.innerHTML = `<div class="dau"><span id="mhtSoanTd">${esc(o.tieuDe || 'Thư mới')}</span>
        <button type="button" id="mhtSoanBo" aria-label="Bỏ thư này" title="Bỏ thư (xoá nháp)">${ICON(I.xoa)}</button>
        <button type="button" id="mhtSoanDong" aria-label="Đóng, giữ trong Thư nháp" title="Đóng (giữ trong Thư nháp)">${ICON(I.dong)}</button></div>
      <div class="mht-o"><span>Tới</span><input type="text" id="mhtDen" autocomplete="off" spellcheck="false" aria-label="Người nhận" value="${esc(o.den || '')}">
        <button type="button" class="phu" id="mhtCcNut" ${SOAN.moCc ? 'hidden' : ''}>Cc Bcc</button><div class="mht-goiy" id="mhtGoiY" hidden role="listbox"></div></div>
      <div class="mht-o" id="mhtCcO" ${SOAN.moCc ? '' : 'hidden'}><span>Cc</span><input type="text" id="mhtCc" autocomplete="off" spellcheck="false" aria-label="Cc" value="${esc(o.cc || '')}"></div>
      <div class="mht-o" id="mhtBccO" ${SOAN.moCc ? '' : 'hidden'}><span>Bcc</span><input type="text" id="mhtBcc" autocomplete="off" spellcheck="false" aria-label="Bcc" value="${esc(o.bcc || '')}"></div>
      <div class="mht-o"><span>Tiêu đề</span><input type="text" id="mhtCd" aria-label="Tiêu đề" maxlength="250" value="${esc(o.chuDe || '')}"></div>
      <textarea id="mhtNd" aria-label="Nội dung thư" placeholder="Viết thư…">${esc(o.noiDung || '')}</textarea>
      <div class="teps" id="mhtTeps"></div>
      <div class="cuoi"><button type="button" class="mht-gui" id="mhtGui">Gửi</button>
        <button type="button" class="mht-hen" id="mhtHen" title="Hẹn giờ gửi" aria-label="Hẹn giờ gửi">⏰</button>
        <label class="mht-nutt" title="Đính kèm tệp (tệp lớn hơn 12 MB, tối đa 200 MB, sẽ gửi bằng link tải)" style="cursor:pointer">${ICON(I.kep)}<input type="file" id="mhtFile" multiple hidden aria-label="Đính kèm tệp"></label>
        <span class="trangthai" id="mhtTT">${o.traLoi && !o.chuyenTiep ? 'Thư cũ được trích kèm bên dưới khi gửi.' : o.chuyenTiep ? 'Nội dung thư gốc và tệp được gửi kèm.' : ''}</span></div>
      ${hanMucChu(SOAN.hop) ? `<div class="mht-hanmuc" id="mhtHanMuc">${esc(hanMucChu(SOAN.hop))}</div>` : ''}`;
    document.body.appendChild(d);
    SOAN.goc = d;
    C.moModalCoBack && C.moModalCoBack();
    veTepSoan();
    const doi = () => { SOAN.ban = 'doi'; $('mhtTT').textContent = ''; clearTimeout(SOAN.hen); SOAN.hen = setTimeout(() => luuNhap(), 2500); };
    ['mhtDen', 'mhtCc', 'mhtBcc', 'mhtCd', 'mhtNd'].forEach(id => $(id).addEventListener('input', doi));
    $('mhtCcNut').onclick = () => { $('mhtCcO').hidden = false; $('mhtBccO').hidden = false; $('mhtCcNut').hidden = true; $('mhtCc').focus(); };
    $('mhtSoanDong').onclick = () => dongSoan();
    $('mhtSoanBo').onclick = () => boSoan();
    $('mhtGui').onclick = () => guiSoan();
    $('mhtHen').onclick = () => moHen();
    $('mhtFile').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; fs.forEach(taiTep); };
    d.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !$('mhtGoiY').hidden) { e.stopPropagation(); $('mhtGoiY').hidden = true; return; }
      if (e.key === 'Escape') { e.stopPropagation(); dongSoan(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); guiSoan(); }
    });
    ganGoiY();
    setTimeout(() => (o.den ? $('mhtNd') : $('mhtDen')).focus(), 30);
  }
  function veTepSoan() {
    const n = $('mhtTeps'); if (!n || !SOAN) return;
    n.innerHTML = SOAN.tep.map((t, i) => `<span${t.lon ? ' class="lon" title="Tệp lớn: gửi bằng link tải 30 ngày trong thư"' : ''}>${t.dang ? '⏳' : t.lon ? '🔗' : '📎'}<b title="${esc(t.ten)}">${esc(t.ten)}</b><small>${t.dang ? 'đang tải' + (t.lon ? ' ' + (t.phanTram || 0) + '%' : '') : kichThuoc(t.kichThuoc) + (t.lon ? ' · gửi bằng link' : '')}</small>
      <button type="button" data-bo-tep="${i}" aria-label="Bỏ tệp ${esc(t.ten)}">${ICON(I.dong)}</button></span>`).join('');
    n.querySelectorAll('[data-bo-tep]').forEach(b => b.onclick = () => { SOAN.tep.splice(Number(b.dataset.boTep), 1); veTepSoan(); SOAN.ban = 'doi'; luuNhapSau(); });
  }
  const luuNhapSau = () => { if (!SOAN) return; clearTimeout(SOAN.hen); SOAN.hen = setTimeout(() => luuNhap(), 1500); };
  const TEP_THUONG = 12 * 1024 * 1024, TEP_LON = 200 * 1024 * 1024;
  const docB64 = blob => new Promise((ok, loi) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => loi(new Error('Không đọc được tệp')); r.readAsDataURL(blob); });
  /** Tệp lớn (> 12 MB, tối đa 200 MB): tải lên từng khúc, khi gửi thư sẽ thành link tải 30 ngày trong nội dung thư. */
  async function taiTepLon(f) {
    if (f.size > TEP_LON) { C.toast('“' + f.name + '” quá 200 MB, chưa gửi được qua BMB Mail.', 'bad'); return; }
    const muc = { ten: f.name, kichThuoc: f.size, dang: true, lon: true, phanTram: 0 }; const s = SOAN; s.tep.push(muc); s.dangTai++; veTepSoan();
    try {
      const bat = await (C.apiTep || C.api)(Object.assign({ action: 'ht_tep_lon_bat', ten: f.name, loai: f.type || 'application/octet-stream', kichThuoc: f.size }, s.hop ? { hop: s.hop } : {}));
      if (!bat || !bat.ok) throw new Error((bat && bat.error) || 'LOI');
      const KHUC = Math.min(bat.khucToiDa || 8 * 1024 * 1024, 6 * 1024 * 1024), phan = [];
      for (let i = 0, so = 1; i < f.size; i += KHUC, so++) {
        if (!s.tep.includes(muc)) return;   // người dùng bỏ tệp giữa chừng
        const duLieu = await docB64(f.slice(i, Math.min(f.size, i + KHUC)));
        let j = null;
        for (let lan = 0; lan < 3 && !(j && j.ok); lan++) { try { j = await (C.apiTep || C.api)({ action: 'ht_tep_lon_phan', phien: bat.phien, so, duLieu }); } catch (e) { if (lan === 2) throw e; } }
        if (!j || !j.ok) throw new Error((j && j.error) || 'LOI');
        phan.push({ so: j.so, etag: j.etag });
        muc.phanTram = Math.min(99, Math.round((i + KHUC) / f.size * 100)); if (SOAN === s) veTepSoan();
      }
      const xong = await (C.apiTep || C.api)({ action: 'ht_tep_lon_xong', phien: bat.phien, phan });
      if (!xong || !xong.ok) throw new Error((xong && xong.error) || 'LOI');
      Object.assign(muc, xong.tep, { dang: false, lon: true });
      if (SOAN === s) { veTepSoan(); s.ban = 'doi'; luuNhapSau(); }
    } catch (e) {
      s.tep = s.tep.filter(x => x !== muc); if (SOAN === s) veTepSoan();
      C.toast('Không tải được “' + f.name + '”: ' + loiTxt(e), 'bad');
    } finally { s.dangTai--; }
  }
  async function taiTep(f) {
    if (!SOAN) return;
    if (f.size > TEP_THUONG) return taiTepLon(f);
    const tong = SOAN.tep.filter(t => !t.lon).reduce((a, t) => a + (t.kichThuoc || 0), 0) + f.size;
    if (tong > 18 * 1024 * 1024) return taiTepLon(f);   // quá 18 MB đính kèm thì tệp này đi bằng link tải
    const muc = { ten: f.name, kichThuoc: f.size, dang: true }; const s = SOAN; s.tep.push(muc); s.dangTai++; veTepSoan();
    try {
      const duLieu = await docB64(f);
      const j = await (C.apiTep || C.api)(Object.assign({ action: 'ht_tep_tai', ten: f.name, loai: f.type || 'application/octet-stream', duLieu }, s.hop ? { hop: s.hop } : {}));
      if (!j || !j.ok) throw new Error((j && j.error) || 'LOI');
      Object.assign(muc, j.tep, { dang: false });
      if (SOAN === s) { veTepSoan(); s.ban = 'doi'; luuNhapSau(); }
    } catch (e) {
      s.tep = s.tep.filter(x => x !== muc); if (SOAN === s) veTepSoan();
      C.toast('Không đính được “' + f.name + '”: ' + loiTxt(e), 'bad');
    } finally { s.dangTai--; }
  }
  const docSoan = () => ({ den: $('mhtDen').value, cc: $('mhtCc').value, bcc: $('mhtBcc').value, chuDe: $('mhtCd').value, noiDung: $('mhtNd').value,
    traLoi: SOAN.traLoi || undefined, tep: SOAN.tep.filter(t => t.id && !t.dang).map(t => t.id) });
  const coNoiDung = () => SOAN && !!(docSoan().den.trim() || docSoan().chuDe.trim() || docSoan().noiDung.trim() || SOAN.tep.length);
  function luuNhap() {
    const s = SOAN; if (!s || s.ban !== 'doi' || s.daGui) return s ? s.luu : Promise.resolve();
    clearTimeout(s.hen);
    if (!coNoiDung()) return s.luu;
    const body = docSoan(); s.ban = 'dang';
    s.luu = s.luu.then(async () => {
      try {
        const j = await goiH('ht_nhap_luu', Object.assign(body, { id: s.nhapId || undefined, chuyenTiep: s.chuyenTiep || undefined }), { nen: true }, s.hop);
        s.nhapId = j.id; if (s.ban === 'dang') s.ban = '';
        if (SOAN === s && $('mhtTT')) $('mhtTT').textContent = 'Đã lưu nháp ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
      } catch (e) { if (s.ban === 'dang') s.ban = 'doi'; if (SOAN === s && $('mhtTT')) $('mhtTT').textContent = 'Chưa lưu được nháp (' + loiTxt(e) + '). Chữ vẫn còn ở đây.'; }
    });
    return s.luu;
  }
  /** Đóng khung soạn: lưu nháp xong mới đóng (✕, Esc, Back). Lưu không được thì giữ khung mở để không mất chữ. */
  async function dongSoan(tuBack) {
    const s = SOAN; if (!s) return false;
    if (s.ban === 'doi' && coNoiDung()) { s.ban = 'doi'; await luuNhap(); }
    else await s.luu;
    if (s.ban === 'doi' && coNoiDung() && !s.daGui) {   // lưu nháp hỏng → không đóng
      C.toast('Chưa lưu được nháp. Khung soạn vẫn mở để không mất chữ.', 'bad');
      if (tuBack) { C.moModalCoBack && C.moModalCoBack(); }
      return true;
    }
    SOAN = null; s.goc.remove();
    if (!tuBack && C.dongModalCoBack) C.dongModalCoBack();
    if (s.nhapId && !s.daGui) { C.toast('Đã lưu vào Thư nháp', 'ok'); napToi(true); if (THU_MUC === 'nhap') taiDs(true); }
    return true;
  }
  async function boSoan() {
    const s = SOAN; if (!s) return;
    if (coNoiDung() && !confirm('Bỏ thư đang soạn? Nội dung và nháp sẽ bị xoá.')) return;
    clearTimeout(s.hen); s.daGui = true; await s.luu;
    if (s.nhapId) { try { await goiH('ht_nhap_xoa', { id: s.nhapId }, undefined, s.hop); } catch (e) {} }
    SOAN = null; s.goc.remove(); C.dongModalCoBack && C.dongModalCoBack();
    napToi(true); if (THU_MUC === 'nhap') taiDs(true);
  }
  async function guiSoan(hen) {
    const s = SOAN; if (!s || s.daGui) return;
    if (s.dangTai) { C.toast('Đợi tệp đính kèm tải xong rồi gửi.', 'bad'); return; }
    const body = docSoan();
    if (!body.den.trim() && !body.cc.trim() && !body.bcc.trim()) { C.toast(LOI.THIEU_NGUOI_NHAN, 'bad'); $('mhtDen').focus(); return; }
    if (!body.chuDe.trim() && !confirm('Gửi thư không có tiêu đề?')) return;
    const nut = $('mhtGui'); nut.disabled = true; nut.textContent = 'Đang gửi…';
    clearTimeout(s.hen); await s.luu;
    try {
      if (hen) body.henGio = new Date(hen).toISOString();
      const j = await goiH('ht_gui', Object.assign(body, { nhapId: s.nhapId || undefined, chuyenTiep: s.chuyenTiep || undefined }), undefined, s.hop);
      s.daGui = true;
      if (!s.hop && TOI && j.guiHomNay) TOI.guiHomNay = j.guiHomNay;
      SOAN = null; s.goc.remove(); C.dongModalCoBack && C.dongModalCoBack();
      if (j.guiTt === 'hen') C.toast('Đã hẹn gửi lúc ' + ngayGio(new Date(hen)) + '. Xem ở mục Đã gửi, huỷ hẹn được trước giờ đó.', 'ok');
      else if (j.guiTt === 'cho_gui') baoHoanTac(j, s.hop);
      else if (j.guiTt === 'ok') C.toast('Đã gửi thư', 'ok');
      else if (j.guiTt === 'cho_lai') C.toast('Chưa gửi được ngay. Máy chủ sẽ tự gửi lại sau vài phút (xem ở Đã gửi).', 'bad');
      else C.toast('Thư chưa gửi được (' + (j.loi || 'lỗi') + '). Thư nằm ở Đã gửi để anh chị kiểm tra.', 'bad');
      napToi(true);
      if (HOI_ID && j.hoi === HOI_ID) moDong(HOI_ID); else if (THU_MUC === 'gui' || THU_MUC === 'nhap') taiDs(true);
    } catch (e) {
      nut.disabled = false; nut.textContent = 'Gửi';
      C.toast(loiTxt(e), 'bad');
    }
  }
  /** Hoàn tác gửi: thư nằm chờ ở máy chủ vài giây. Bấm Hoàn tác → thư về khung soạn (giữ tệp); hết giờ → máy khách báo máy chủ gửi thật.
   *  Đóng trang giữa chừng thì máy chủ tự gửi nốt trong vòng ~5 phút (cron). */
  function baoHoanTac(j, hop) {
    const giay = Math.max(1, j.hoanTacGiay || 10);
    const el = document.createElement('div');
    el.className = 'mht-hoantac'; el.setAttribute('role', 'status');
    el.innerHTML = `<span>Đang gửi thư…</span><button type="button">Hoàn tác</button><i style="animation-duration:${giay}s"></i>`;
    document.body.appendChild(el);
    let xong = false, hen = null;
    const lamMoi = () => { napToi(true); if (THU_MUC === 'gui' || (HOI_ID && j.hoi === HOI_ID)) { if (HOI_ID && j.hoi === HOI_ID) moDong(HOI_ID); else taiDs(true); } };
    const guiThat = async () => {
      if (xong) return; xong = true; el.remove();
      try {
        let r = await goiH('ht_gui_di', { id: j.id }, undefined, hop);
        if (r.doiMs) { await new Promise(ok => setTimeout(ok, Math.min(r.doiMs + 200, 12000))); r = await goiH('ht_gui_di', { id: j.id }, undefined, hop); }
        if (r.guiTt === 'ok') C.toast('Đã gửi thư', 'ok');
        else if (r.guiTt === 'cho_lai' || r.guiTt === 'cho') C.toast('Chưa gửi được ngay. Máy chủ sẽ tự gửi lại sau vài phút (xem ở Đã gửi).', 'bad');
        else C.toast('Thư chưa gửi được (' + (loiTxt({ message: r.loi }) || 'lỗi') + '). Thư nằm ở Đã gửi để anh chị kiểm tra.', 'bad');
      } catch (e) { C.toast('Thư đã nằm ở Đã gửi nhưng chưa xác nhận được là đã đi (' + loiTxt(e) + ').', 'bad'); }
      lamMoi();
    };
    el.querySelector('button').onclick = async () => {
      if (xong) return; xong = true; clearTimeout(hen); el.remove();
      try {
        const r = await goiH('ht_gui_huy', { id: j.id }, undefined, hop);
        C.toast('Đã hoàn tác, thư quay lại khung soạn', 'ok');
        moSoan(Object.assign({}, r.soan, { hop, tieuDe: 'Thư nháp' }));
        napToi(true); if (THU_MUC === 'gui') taiDs(true);
      } catch (e) { C.toast(loiTxt(e), 'bad'); lamMoi(); }
    };
    hen = setTimeout(guiThat, giay * 1000 + 300);
  }
  /** Gợi ý người nhận theo đoạn đang gõ sau dấu phẩy cuối. */
  function ganGoiY() {
    const ds = $('mhtGoiY'); let hen = null, chon = -1, ketQua = [], oDang = null, nhom = null;
    const s0 = SOAN;
    goiH('ht_nhom', {}, { nen: true }, s0 && s0.hop).then(j => { nhom = (j && j.data) || []; }).catch(() => { nhom = []; });
    const timNhom = q => { const k = boDau(q); return k.length < 2 || !nhom ? [] : nhom.filter(g => boDau(g.ten).includes(k) || (k.length >= 3 && 'nhom'.startsWith(k.slice(0, 4)))).slice(0, 5); };
    const ve = () => { ds.hidden = !ketQua.length; ds.innerHTML = ketQua.map((x, i) => x.g ? `<button type="button" role="option" class="nhom ${i === chon ? 'on' : ''}" data-i="${i}">👥 ${esc(x.g.ten)} <small>${x.g.so} người${x.g.quaNhieu ? ' · quá ' + 50 + ' người một thư' : ''}</small></button>`
      : `<button type="button" role="option" class="${i === chon ? 'on' : ''}" data-i="${i}">${esc(x.t || x.e)}${x.t ? ` <small>${esc(x.e)}</small>` : ''}</button>`).join('');
      ds.querySelectorAll('[data-i]').forEach(b => b.onmousedown = e => { e.preventDefault(); lay(Number(b.dataset.i)); }); };
    const lay = i => { const x = ketQua[i]; if (!x || !oDang) return;
      if (x.g) {   // nhóm: điền đủ địa chỉ của nhóm (bỏ trùng với địa chỉ đã có), người dùng vẫn sửa được trước khi gửi
        if (x.g.quaNhieu) { C.toast('Nhóm “' + x.g.ten + '” có ' + x.g.so + ' người, một thư tối đa 50 người. Chia thành nhiều thư nhỏ hơn.', 'bad'); return; }
        const ph = oDang.value.split(','); ph.pop();
        const co = new Set([$('mhtDen').value, $('mhtCc').value, $('mhtBcc').value].join(',').toLowerCase().match(/[^\s<>,;]+@[^\s<>,;]+/g) || []);
        const moi = x.g.ds.filter(d => !co.has(d.e)).map(d => d.t ? d.t + ' <' + d.e + '>' : d.e);
        oDang.value = [...ph.map(p => p.trim()).filter(Boolean), ...moi].join(', ') + ', ';
        ketQua = []; ve(); oDang.focus(); oDang.dispatchEvent(new Event('input'));
        C.toast('Đã thêm ' + moi.length + ' người của “' + x.g.ten + '”', 'ok'); return;
      }
      const ph = oDang.value.split(','); ph[ph.length - 1] = ' ' + (x.t ? x.t + ' <' + x.e + '>' : x.e);
      oDang.value = ph.join(',').replace(/^\s+/, '') + ', '; ketQua = []; ve(); oDang.focus(); oDang.dispatchEvent(new Event('input')); };
    ['mhtDen', 'mhtCc', 'mhtBcc'].forEach(id => {
      const o = $(id);
      o.addEventListener('input', () => {
        oDang = o; const q = o.value.split(',').pop().trim(); clearTimeout(hen);
        if (q.length < 1 || /@.+\./.test(q) && /\s$/.test(o.value)) { ketQua = []; ve(); return; }
        hen = setTimeout(async () => { try { const j = await goiH('ht_goi_y', { q }, { nen: true }, SOAN && SOAN.hop); if (oDang === o) { ketQua = [...timNhom(q).map(g => ({ g })), ...j.data]; chon = -1;
          ds.style.top = (o.closest('.mht-o').offsetTop + o.closest('.mht-o').offsetHeight) + 'px'; ve(); } } catch (e) {} }, 220);
      });
      o.addEventListener('keydown', e => {
        if (ds.hidden || !ketQua.length) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); chon = (chon + 1) % ketQua.length; ve(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); chon = (chon - 1 + ketQua.length) % ketQua.length; ve(); }
        else if (e.key === 'Enter' && chon >= 0) { e.preventDefault(); lay(chon); }
      });
      o.addEventListener('blur', () => setTimeout(() => { if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#mhtGoiY')) return; ketQua = []; ve(); }, 150));
    });
    // gợi ý nằm dưới ô Tới; Cc/Bcc dùng chung khung, đặt lại vị trí theo ô đang gõ
    SOAN.goc.appendChild(ds);
  }

  /* ─────────── cài đặt của tôi + báo thư lên điện thoại ─────────── */
  const u8Tu = b64u => { const x = String(b64u).replace(/-/g, '+').replace(/_/g, '/'); const r = atob(x + '='.repeat((4 - x.length % 4) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)); };
  const coPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function layDangKyPush() {
    if (!coPush()) return null;
    try { const reg = await navigator.serviceWorker.register('sw-mail.js'); await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); } catch (e) { return null; }
  }
  async function batPush() {
    if (!coPush()) throw new Error('Máy này chưa hỗ trợ báo thông báo. Trên iPhone: bấm Chia sẻ → Thêm vào MH chính rồi mở từ biểu tượng đó.');
    const quyen = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;   // phải gọi ngay trong lúc bấm nút
    if (quyen !== 'granted') throw new Error('Bạn chưa cho phép thông báo. Mở cài đặt trình duyệt của trang này để cho phép.');
    const reg = await navigator.serviceWorker.register('sw-mail.js'); await navigator.serviceWorker.ready;
    const k = await goi('ht_push_khoa', {});
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8Tu(k.khoa) });
    const j = sub.toJSON();
    await goi('ht_push_dang_ky', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  }
  async function tatPush() {
    const sub = await layDangKyPush(); if (!sub) return;
    const ep = sub.endpoint; try { await sub.unsubscribe(); } catch (e) {}
    try { await goi('ht_push_huy', { endpoint: ep }); } catch (e) {}
  }
  async function moCaiDat() {
    const hc = hopHienTai(), h = hc ? { diaChi: hc.diaChi, ten: hc.ten, chuKy: hc.chuKy || '', baoTg: hc.bao } : TOI && TOI.hop; if (!h) return;
    const suaChung = !hc || (hc.gui && !hc.keNhiem);   // hộp chung: người được gửi thay sửa tên + chữ ký chung; hộp người nghỉ việc / chỉ đọc: chỉ chọn báo hay không
    const sub = await layDangKyPush();
    const d = moLop(hc ? 'Hộp thư chung: ' + hc.diaChi : 'Hộp thư của tôi', `
      <p class="mht-nho" style="margin:0">Địa chỉ: <b>${esc(h.diaChi)}</b>.${hc ? ' Do Phòng HRM giao quyền.' : ' Muốn đổi địa chỉ thì nhờ Phòng HRM.'}</p>
      ${suaChung ? `<label>Tên hiển thị khi gửi thư<input type="text" id="mhtCdTen" maxlength="80" value="${esc(h.ten)}"></label>
      <label>Chữ ký (tự thêm cuối thư gửi đi${hc ? ', dùng chung cả nhóm' : ''})<textarea id="mhtCdKy" maxlength="1000" placeholder="Ví dụ: Phòng Kế toán · Boom Music Box">${esc(h.chuKy || '')}</textarea></label>` : ''}
      <label class="ngang"><input type="checkbox" id="mhtCdTg" ${h.baoTg ? 'checked' : ''}> Báo thư mới qua Telegram riêng (nếu đã kết nối Telegram)</label>
      <div class="mht-nuthen"><button type="button" data-cd="nhan">🏷️ Nhãn màu<small>${NHAN.length} nhãn</small></button>
        <button type="button" data-cd="loc">🧹 Bộ lọc thư đến<small>tự xếp thư mới</small></button>
        <button type="button" data-cd="tl">🌴 Tự trả lời khi vắng<small>nghỉ phép, đi công tác</small></button>
        <button type="button" data-cd="chan">🚫 Người gửi đã chặn<small>bấm Thư rác là chặn</small></button></div>
      <div class="mht-canh xanh" style="margin:0"><span id="mhtPushTt" style="flex:1">${sub ? '🔔 Điện thoại / máy này đang nhận báo thư mới.' : coPush() ? '🔕 Máy này chưa nhận báo thư mới. Ban đêm (23:00–07:00) hệ thống không báo.' : 'Máy này chưa hỗ trợ báo thông báo (iPhone: thêm trang vào Màn hình chính trước).'}</span>
        ${coPush() ? `<button type="button" id="mhtPushNut">${sub ? 'Tắt báo' : 'Bật báo'}</button>` : ''}</div>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button><button type="button" class="mht-gui" id="mhtCdLuu">Lưu</button>`);
    if (hc && !suaChung) d.querySelector('#mhtCdLuu').textContent = 'Lưu';
    d.querySelectorAll('[data-cd]').forEach(b => b.onclick = () => { const k = b.dataset.cd; dongLop(); (k === 'nhan' ? moNhan : k === 'loc' ? moLoc : k === 'chan' ? moChan : moTraLoi)(); });
    const nutPush = d.querySelector('#mhtPushNut');
    if (nutPush) nutPush.onclick = () => nutBan(nutPush, async () => {
      const dang = !!(await layDangKyPush());
      if (dang) await tatPush(); else await batPush();
      const moi = !!(await layDangKyPush());
      d.querySelector('#mhtPushTt').textContent = moi ? '🔔 Điện thoại / máy này đang nhận báo thư mới.' : '🔕 Máy này chưa nhận báo thư mới.';
      nutPush.textContent = moi ? 'Tắt báo' : 'Bật báo';
      C.toast(moi ? 'Đã bật báo thư mới trên máy này' : 'Đã tắt báo trên máy này', 'ok');
    });
    d.querySelector('#mhtCdLuu').onclick = e => nutBan(e.currentTarget, async () => {
      const body = { baoTg: $('mhtCdTg').checked };
      if (suaChung) { body.ten = $('mhtCdTen').value; body.chuKy = $('mhtCdKy').value; }
      await goiH('ht_cai_dat_toi', body);
      C.toast('Đã lưu', 'ok'); dongLop(); napToi(true);
    });
  }

  /** Người gửi đã chặn: có ô tìm + khung cuộn, bỏ chặn từng người. */
  async function moChan() {
    let ds = [], loc = '';
    const d = moLop('Người gửi đã chặn', `<p class="mht-nho" style="margin:0">Bấm <b>Thư rác</b> trên thư của người ngoài công ty là chặn luôn người đó: thư sau vào thẳng Thư rác, không báo. Đưa thư ra khỏi Thư rác là bỏ chặn.</p>
      <input type="text" id="mhtChanTim" placeholder="Tìm địa chỉ…" aria-label="Tìm người gửi đã chặn" spellcheck="false">
      <div class="mht-chands" id="mhtChanDs" style="max-height:min(50vh,360px);overflow:auto;border:1px solid var(--mv);border-radius:10px"><div class="mht-trong">Đang tải…</div></div>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button>`);
    const ve = () => {
      const q = boDau(loc.trim()), x = ds.filter(r => !q || boDau(r.diaChi).includes(q));
      $('mhtChanDs').innerHTML = x.length ? x.map(r => `<div class="mht-hang" style="padding:8px 10px;border-bottom:1px solid var(--mv)"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${esc(r.diaChi)}</b><br><span class="mht-nho" style="margin:0">Chặn lúc ${esc(ngayGio(new Date(r.luc)))}</span></span>
        <button type="button" class="mht-vien" data-bo="${esc(r.diaChi)}" style="height:34px;padding:0 12px">Bỏ chặn</button></div>`).join('')
        : `<div class="mht-trong">${ds.length ? 'Không có địa chỉ nào khớp.' : 'Chưa chặn ai.'}</div>`;
      $('mhtChanDs').querySelectorAll('[data-bo]').forEach(b => b.onclick = () => nutBan(b, async () => {
        await goiH('ht_chan_xoa', { diaChi: b.dataset.bo }); ds = ds.filter(r => r.diaChi !== b.dataset.bo); ve(); C.toast('Đã bỏ chặn ' + b.dataset.bo, 'ok');
      }));
    };
    $('mhtChanTim').addEventListener('input', e => { loc = e.target.value; ve(); });
    try { ds = (await goiH('ht_chan_ds', {})).data || []; ve(); } catch (e) { $('mhtChanDs').innerHTML = `<div class="mht-trong">${esc(loiTxt(e))}</div>`; }
    return d;
  }

  /* ─────────── đợt 2C: hẹn giờ gửi, nhãn màu, bộ lọc, tự trả lời, phím tắt ─────────── */
  function moHen() {
    if (!SOAN) return;
    const b = docSoan();
    if (!b.den.trim() && !b.cc.trim() && !b.bcc.trim()) { C.toast(LOI.THIEU_NGUOI_NHAN, 'bad'); $('mhtDen').focus(); return; }
    const bay = new Date(), at = (d, h) => { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; };
    const ds = [];
    if (bay.getHours() < 13) ds.push(['Chiều nay', at(bay, 14)]);
    const mai = new Date(bay.getTime() + 864e5); ds.push(['Sáng mai', at(mai, 8)]);
    const t2 = new Date(bay); do { t2.setDate(t2.getDate() + 1); } while (t2.getDay() !== 1);
    if (t2.toDateString() !== mai.toDateString()) ds.push(['Sáng thứ Hai', at(t2, 8)]);
    const d = moLop('Hẹn giờ gửi', `<div class="mht-nuthen">${ds.map(([t, g], i) => `<button type="button" data-hen="${i}">${t}<small>${esc(ngayGio(g))}</small></button>`).join('')}</div>
      <label>Hoặc chọn ngày giờ khác<input type="datetime-local" id="mhtHenTuy"></label>
      <p class="mht-nho" style="margin:0">Thư nằm ở mục Đã gửi với nhãn “Hẹn”, huỷ hẹn được trước giờ gửi. Hẹn từ 1 phút đến 30 ngày.</p>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button><button type="button" class="mht-gui" id="mhtHenOk">Hẹn giờ này</button>`);
    d.querySelectorAll('[data-hen]').forEach(x => x.onclick = () => { const g = ds[Number(x.dataset.hen)][1]; dongLop(); guiSoan(g.getTime()); });
    $('mhtHenOk').onclick = () => {
      const v = $('mhtHenTuy').value, g = v ? new Date(v) : null;
      if (!g || isNaN(g)) { C.toast('Chọn ngày giờ muốn gửi.', 'bad'); return; }
      if (g.getTime() < Date.now() + 60e3 || g.getTime() > Date.now() + 30 * 864e5) { C.toast(LOI.BAD_HEN_GIO, 'bad'); return; }
      dongLop(); guiSoan(g.getTime());
    };
  }

  /** Gắn / bỏ nhãn màu cho các hội thoại. Ô lưng chừng = một phần thư đã có nhãn đó, không đụng tới nếu không bấm. */
  function moGanNhan(hoi) {
    if (!coGhi()) { C.toast(LOI.CHI_DOC, 'bad'); return; }
    const dong = hoi.map(id => id === HOI_ID && HOI && HOI.nhan ? { nhan: HOI.nhan.map(x => x.id) } : (DS.find(r => r.hoi === id) || { nhan: [] }));
    const tt = id => { const c = dong.filter(r => (r.nhan || []).includes(id)).length; return c === dong.length ? 'all' : c ? 'some' : 'none'; };
    const dau = new Map(NHAN.map(x => [x.id, tt(x.id)]));
    const cur = new Map(); const luu = () => document.querySelectorAll('#mhtGanDs input[data-n]').forEach(i => cur.set(Number(i.dataset.n), { c: i.checked, m: i.indeterminate }));
    const d = moLop('Gắn nhãn' + (hoi.length > 1 ? ' cho ' + hoi.length + ' hội thoại' : ''), `<div id="mhtGanDs"></div>
      <div class="mht-hang"><input type="text" id="mhtNhanMoi" maxlength="30" placeholder="Tạo nhãn mới…" aria-label="Tên nhãn mới">${chonMau('xanh', 'mhtNhanMau')}<button type="button" class="mht-vien" id="mhtNhanThem" style="height:36px;padding:0 14px">Thêm</button></div>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button><button type="button" class="mht-gui" id="mhtGanLuu">Lưu</button>`);
    const ve = () => {
      $('mhtGanDs').innerHTML = NHAN.length ? NHAN.map(x => `<label class="ngang m-${esc(x.mau)}"><input type="checkbox" data-n="${x.id}"><i class="mht-cham"></i> ${esc(x.ten)}</label>`).join('') : '<p class="mht-nho">Chưa có nhãn nào. Tạo nhãn đầu tiên ở ô bên dưới.</p>';
      $('mhtGanDs').querySelectorAll('input[data-n]').forEach(i => {
        const id = Number(i.dataset.n), c = cur.get(id), t = dau.get(id) || 'none';
        i.checked = c ? c.c : t === 'all'; i.indeterminate = c ? c.m : t === 'some';
        i.onchange = () => { i.indeterminate = false; };
      });
    };
    ve();
    $('mhtNhanThem').onclick = e => nutBan(e.currentTarget, async () => {
      const ten = $('mhtNhanMoi').value.trim(); if (!ten) { $('mhtNhanMoi').focus(); return; }
      luu(); const r = await goiH('ht_nhan_luu', { ten, mau: $('mhtNhanMau').value });
      NHAN.push({ id: r.id, ten, mau: $('mhtNhanMau').value }); NHAN.sort((a, b) => a.ten.localeCompare(b.ten, 'vi')); cur.set(r.id, { c: true, m: false }); $('mhtNhanMoi').value = ''; ve(); veNhanNav();
    });
    $('mhtGanLuu').onclick = e => nutBan(e.currentTarget, async () => {
      luu(); const them = [], bo = [];
      for (const [id, v] of cur) { const t = dau.get(id) || 'none'; if (v.m) continue; if (v.c && t !== 'all') them.push(id); else if (!v.c && t !== 'none') bo.push(id); }
      if (!them.length && !bo.length) { dongLop(); return; }
      await goiH('ht_nhan_gan', { hoi, them, bo });
      dongLop(); C.toast('Đã cập nhật nhãn', 'ok'); CHON.clear();
      await taiDs(true);
      if (HOI_ID && hoi.includes(HOI_ID)) { try { const j = await goiH('ht_hoi', { id: HOI_ID, thuMuc: THU_MUC }); if (HOI_ID === j.hoi.id) { HOI = j; veDoc(); } } catch (er) {} }
    });
  }

  /** Quản lý nhãn: tạo, đổi tên / màu, xoá (xoá nhãn không mất thư). */
  function moNhan() {
    const sua = coGhi();
    const d = moLop('Nhãn màu', `<div id="mhtNhanDs"></div>${sua ? `<div class="mht-hang"><input type="text" id="mhtNhanMoi" maxlength="30" placeholder="Nhãn mới…" aria-label="Tên nhãn mới">${chonMau('xanh', 'mhtNhanMau')}</div>` : ''}
      <p class="mht-nho" style="margin:0">Nhãn dùng chung cho cả hộp thư. Mỗi hội thoại gắn được nhiều nhãn. Xoá nhãn không làm mất thư.</p>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button>${sua ? '<button type="button" class="mht-gui" id="mhtNhanLuu">Lưu</button>' : ''}`);
    const ve = () => {
      $('mhtNhanDs').innerHTML = NHAN.length ? NHAN.map(x => `<div class="mht-hang m-${esc(x.mau)}" data-id="${x.id}"><i class="mht-cham"></i>${sua ? `<input type="text" maxlength="30" value="${esc(x.ten)}" aria-label="Tên nhãn">${chonMau(x.mau)}<button type="button" class="x" data-xoa="${x.id}" title="Xoá nhãn" aria-label="Xoá nhãn ${esc(x.ten)}">${ICON(I.xoa)}</button>` : `<span>${esc(x.ten)}</span>`}</div>`).join('') : '<p class="mht-nho">Chưa có nhãn nào.</p>';
      $('mhtNhanDs').querySelectorAll('[data-xoa]').forEach(b => b.onclick = () => nutBan(b, async () => {
        const x = NHAN.find(n => n.id === Number(b.dataset.xoa)); if (!x || !confirm('Xoá nhãn “' + x.ten + '”? Thư vẫn còn, chỉ bỏ nhãn này.')) return;
        await goiH('ht_nhan_xoa', { id: x.id }); NHAN = NHAN.filter(n => n.id !== x.id); if (NHAN_LOC === x.id) NHAN_LOC = 0; ve(); veNhanNav(); taiDs(true);
      }));
    };
    ve();
    const nl = $('mhtNhanLuu');
    if (nl) nl.onclick = e => nutBan(e.currentTarget, async () => {
      for (const r of $('mhtNhanDs').querySelectorAll('.mht-hang[data-id]')) {
        const id = Number(r.dataset.id), x = NHAN.find(n => n.id === id), ten = r.querySelector('input').value.trim(), mau = r.querySelector('select').value;
        if (x && ten && (x.ten !== ten || x.mau !== mau)) await goiH('ht_nhan_luu', { id, ten, mau });
      }
      const moi = $('mhtNhanMoi').value.trim(); if (moi) await goiH('ht_nhan_luu', { ten: moi, mau: $('mhtNhanMau').value });
      dongLop(); C.toast('Đã lưu nhãn', 'ok'); await taiDs(true);
    });
  }

  /** Bộ lọc thư đến: chỉ áp cho thư MỚI về; không bao giờ xoá thư. */
  async function moLoc() {
    const sua = coGhi(); let ds;
    try { ds = (await goiH('ht_loc_ds', {})).data; } catch (e) { C.toast(loiTxt(e), 'bad'); return; }
    let dangSua = 0;
    const tomTat = l => 'Nếu ' + ([l.tu && 'người gửi có “' + l.tu + '”', l.chuDe && 'tiêu đề có “' + l.chuDe + '”', l.coTep && 'có tệp đính kèm'].filter(Boolean).join(' và ')) + ' → ' +
      ([l.nhan && 'gắn nhãn “' + ((NHAN.find(x => x.id === l.nhan) || {}).ten || '?') + '”', l.luu && 'lưu trữ', l.doc && 'đánh dấu đã đọc', l.sao && 'gắn sao', l.rac && 'chuyển vào Thư rác'].filter(Boolean).join(', '));
    const d = moLop('Bộ lọc thư đến', `<div id="mhtLocDs"></div>
      ${sua ? `<div id="mhtLocForm" style="display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--mv);padding-top:10px"><b id="mhtLocTd">Thêm bộ lọc</b>
        <div class="mht-luoi2"><label>Người gửi có chứa<input type="text" id="mhtLocTu" maxlength="80" placeholder="vd: vcb.com.vn"></label><label>Tiêu đề có chứa<input type="text" id="mhtLocCd" maxlength="80" placeholder="vd: hoá đơn"></label></div>
        <label class="ngang"><input type="checkbox" id="mhtLocTep"> Chỉ thư có tệp đính kèm</label>
        <label>Gắn nhãn<select id="mhtLocNhan"><option value="0">— không gắn —</option>${NHAN.map(x => `<option value="${x.id}">${esc(x.ten)}</option>`).join('')}</select></label>
        <div class="mht-luoi2"><label class="ngang"><input type="checkbox" id="mhtLocLuu"> Lưu trữ (bỏ khỏi Hộp thư đến)</label><label class="ngang"><input type="checkbox" id="mhtLocDoc"> Đánh dấu đã đọc</label>
        <label class="ngang"><input type="checkbox" id="mhtLocSao"> Gắn sao</label><label class="ngang"><input type="checkbox" id="mhtLocRac"> Chuyển vào Thư rác</label></div>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="mht-vien" id="mhtLocHuy" hidden>Bỏ sửa</button><button type="button" class="mht-gui" id="mhtLocLuuNut">Thêm bộ lọc</button></div></div>` : ''}
      <p class="mht-nho" style="margin:0">Bộ lọc chỉ áp cho thư mới về sau khi tạo, và không bao giờ tự xoá thư. Thư lưu trữ nằm ở mục Lưu trữ, thư vào Thư rác tự xoá sau 30 ngày như thường.</p>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button>`);
    const dat = l => { dangSua = l ? l.id : 0; $('mhtLocTd').textContent = l ? 'Sửa bộ lọc' : 'Thêm bộ lọc'; $('mhtLocLuuNut').textContent = l ? 'Lưu bộ lọc' : 'Thêm bộ lọc'; $('mhtLocHuy').hidden = !l;
      $('mhtLocTu').value = l ? l.tu : ''; $('mhtLocCd').value = l ? l.chuDe : ''; $('mhtLocTep').checked = !!(l && l.coTep); $('mhtLocNhan').value = String(l ? l.nhan : 0);
      $('mhtLocLuu').checked = !!(l && l.luu); $('mhtLocDoc').checked = !!(l && l.doc); $('mhtLocSao').checked = !!(l && l.sao); $('mhtLocRac').checked = !!(l && l.rac); };
    const body = (l, bat) => ({ id: l.id, ten: l.ten, tu: l.tu, chuDe: l.chuDe, coTep: l.coTep, nhan: l.nhan, luu: l.luu, doc: l.doc, sao: l.sao, rac: l.rac, bat });
    const ve = () => {
      $('mhtLocDs').innerHTML = ds.length ? ds.map(l => `<div class="mht-hang" data-id="${l.id}"><span>${esc(tomTat(l))}${l.bat ? '' : '<small>Đang tắt</small>'}</span>${sua ? `<label class="ngang" style="font-weight:600"><input type="checkbox" data-bat ${l.bat ? 'checked' : ''}> Bật</label><button type="button" class="x" data-sua title="Sửa" aria-label="Sửa bộ lọc">${ICON(I.but)}</button><button type="button" class="x" data-xoa title="Xoá" aria-label="Xoá bộ lọc">${ICON(I.xoa)}</button>` : ''}</div>`).join('') : '<p class="mht-nho">Chưa có bộ lọc nào.</p>';
      $('mhtLocDs').querySelectorAll('.mht-hang[data-id]').forEach(r => {
        const l = ds.find(x => x.id === Number(r.dataset.id));
        const bat = r.querySelector('[data-bat]'); if (bat) bat.onchange = async () => { try { await goiH('ht_loc_luu', body(l, bat.checked)); l.bat = bat.checked; ve(); } catch (e) { bat.checked = !bat.checked; C.toast(loiTxt(e), 'bad'); } };
        const sb = r.querySelector('[data-sua]'); if (sb) sb.onclick = () => { dat(l); $('mhtLocTu').focus(); };
        const xb = r.querySelector('[data-xoa]'); if (xb) xb.onclick = () => nutBan(xb, async () => { if (!confirm('Xoá bộ lọc này? Thư đã xếp rồi giữ nguyên.')) return; await goiH('ht_loc_xoa', { id: l.id }); ds = ds.filter(x => x.id !== l.id); if (dangSua === l.id) dat(null); ve(); });
      });
    };
    ve();
    if (sua) {
      $('mhtLocHuy').onclick = () => dat(null);
      $('mhtLocLuuNut').onclick = e => nutBan(e.currentTarget, async () => {
        const b = { tu: $('mhtLocTu').value, chuDe: $('mhtLocCd').value, coTep: $('mhtLocTep').checked, nhan: Number($('mhtLocNhan').value) || 0, luu: $('mhtLocLuu').checked, doc: $('mhtLocDoc').checked, sao: $('mhtLocSao').checked, rac: $('mhtLocRac').checked };
        if (dangSua) b.id = dangSua;
        await goiH('ht_loc_luu', b); ds = (await goiH('ht_loc_ds', {})).data; dat(null); ve(); C.toast('Đã lưu bộ lọc', 'ok');
      });
    }
  }

  /** Tự trả lời khi vắng: mỗi người gửi nhận 1 thư / 4 ngày, bỏ qua thư tự động, thư hàng loạt, thư nghi rác. */
  async function moTraLoi() {
    let r; try { r = await goiH('ht_tra_loi_xem', {}); } catch (e) { C.toast(loiTxt(e), 'bad'); return; }
    const ngayHt = s => s ? s.split('-').reverse().join('/') : '';
    const trangThai = r.bat ? (r.dang ? '🌴 Đang tự trả lời.' : '⏸️ Đã bật nhưng chưa tới (hoặc đã qua) khoảng ngày đã chọn.') : 'Đang tắt.';
    const d = moLop('Tự trả lời khi vắng', r.sua ? `<div class="mht-canh xanh" style="margin:0"><span id="mhtTlTt" style="flex:1">${trangThai}</span></div>
      <label class="ngang"><input type="checkbox" id="mhtTlBat" ${r.bat ? 'checked' : ''}> Bật tự trả lời</label>
      <div class="mht-luoi2"><label>Từ ngày (trống = ngay)<input type="date" id="mhtTlTu" value="${esc(r.tuNgay)}"></label><label>Đến hết ngày (trống = đến khi tắt)<input type="date" id="mhtTlDen" value="${esc(r.denNgay)}"></label></div>
      <label>Tiêu đề thư trả lời<input type="text" id="mhtTlCd" maxlength="120" value="${esc(r.chuDe)}" placeholder="Tự động trả lời"></label>
      <label>Nội dung<textarea id="mhtTlNd" maxlength="1000" placeholder="Ví dụ: Mình đang nghỉ phép đến hết 05/01/2027. Việc gấp vui lòng liên hệ hotline.">${esc(r.noiDung)}</textarea></label>
      <p class="mht-nho" style="margin:0">Mỗi người gửi nhận tối đa 1 thư trả lời mỗi 4 ngày. Không trả lời thư tự động, thư hàng loạt, thư nghi là rác. Thư trả lời không hiện trong mục Đã gửi.</p>`
      : `<p style="margin:0">${trangThai}</p>${r.noiDung ? `<div class="mht-canh xanh" style="margin:0;white-space:pre-wrap">${esc(r.noiDung)}</div>` : ''}${r.tuNgay || r.denNgay ? `<p class="mht-nho" style="margin:0">Từ ${esc(ngayHt(r.tuNgay) || 'bây giờ')} đến hết ${esc(ngayHt(r.denNgay) || 'khi tắt')}.</p>` : ''}<p class="mht-nho" style="margin:0">Bạn chỉ có quyền đọc hộp thư này nên không sửa được.</p>`,
      `<button type="button" class="mht-vien" data-dong>Đóng</button>${r.sua ? '<button type="button" class="mht-gui" id="mhtTlLuu">Lưu</button>' : ''}`);
    const nut = d.querySelector('#mhtTlLuu');
    if (nut) nut.onclick = e => nutBan(e.currentTarget, async () => {
      await goiH('ht_tra_loi_dat', { bat: $('mhtTlBat').checked, tuNgay: $('mhtTlTu').value, denNgay: $('mhtTlDen').value, chuDe: $('mhtTlCd').value, noiDung: $('mhtTlNd').value });
      dongLop(); C.toast($('mhtTlBat') ? 'Đã lưu tự trả lời' : 'Đã lưu', 'ok');
    });
  }

  /* ─────────── phím tắt (máy tính) ─────────── */
  function moPhim() {
    const h = (t, ds) => `<h4>${t}</h4>${ds.map(([k, m]) => `<span>${k.split(' ').map(x => `<kbd>${esc(x)}</kbd>`).join(' ')}</span><span>${esc(m)}</span>`).join('')}`;
    moLop('Phím tắt', `<div class="mht-phim">${h('Di chuyển', [['j', 'Thư kế tiếp'], ['k', 'Thư trước đó'], ['o', 'Mở thư đang trỏ'], ['u', 'Về danh sách'], ['/', 'Tìm kiếm'], ['g i', 'Hộp thư đến'], ['g s', 'Có gắn sao'], ['g t', 'Đã gửi'], ['g d', 'Thư nháp'], ['g l', 'Lưu trữ'], ['g a', 'Tất cả thư']])}
      ${h('Thao tác', [['x', 'Chọn / bỏ chọn thư'], ['s', 'Gắn / bỏ sao'], ['e', 'Lưu trữ'], ['#', 'Xoá (vào Thùng rác)'], ['!', 'Báo thư rác'], ['l', 'Gắn nhãn màu'], ['Shift+I', 'Đánh dấu đã đọc'], ['Shift+U', 'Đánh dấu chưa đọc']])}
      ${h('Soạn thư', [['c', 'Thư mới'], ['r', 'Trả lời'], ['a', 'Trả lời tất cả'], ['f', 'Chuyển tiếp'], ['Ctrl+Enter', 'Gửi (trong khung soạn)']])}
      ${h('Khác', [['?', 'Bảng này']])}</div>
      <label class="ngang"><input type="checkbox" id="mhtPhimBat" ${phimBat() ? 'checked' : ''}> Bật phím tắt</label>
      <p class="mht-nho" style="margin:0">Phím tắt không hoạt động khi đang gõ chữ trong ô nhập.</p>`, `<button type="button" class="mht-vien" data-dong>Đóng</button>`);
    $('mhtPhimBat').onchange = e => { try { localStorage.setItem('mhtPhim', e.target.checked ? '1' : '0'); } catch (er) {} };
  }
  let G_LUC = 0;
  const mucTieu = () => CHON.size ? [...CHON] : HOI_ID ? [HOI_ID] : (DS[CON_TRO] ? [DS[CON_TRO].hoi] : []);
  function troDen(i) {
    if (!DS.length) return;
    CON_TRO = Math.max(0, Math.min(DS.length - 1, i));
    document.querySelectorAll('.mht-dong.tro').forEach(x => x.classList.remove('tro'));
    const el = document.querySelector('.mht-dong[data-hoi="' + DS[CON_TRO].hoi + '"]'); if (el) { el.classList.add('tro'); el.scrollIntoView({ block: 'nearest' }); }
  }
  function phimTat(e) {
    if (!K || !K.isConnected || !K.offsetParent || VIEW !== 'hop' || !$('mhtNoi') || !phimBat()) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || LOP.length || SOAN) return;
    const t = e.target; if (t && t.closest && t.closest('input,textarea,select,button,a,iframe,[contenteditable="true"],[role="dialog"]')) return;
    const k = e.key, ghi = () => { if (coGhi()) return true; C.toast(LOI.CHI_DOC, 'bad'); return false; };
    const lam = (lenh, ids) => { if (ids.length) thaoTac(lenh, ids).catch(er => C.toast(loiTxt(er), 'bad')); };
    if (G_LUC && Date.now() - G_LUC < 1500) {
      G_LUC = 0; const m = { i: 'den', s: 'sao', t: 'gui', d: 'nhap', l: 'luu', a: 'tatca' }[k];
      if (m) { e.preventDefault(); THU_MUC = m; NHAN_LOC = 0; CON_TRO = -1; Q = ''; $('mhtTim').value = ''; TRANG = 0; DS = []; CHON.clear(); dongHoi(true); veHop(); taiDs(); }
      return;
    }
    const cuoi = HOI && HOI.thu && HOI.thu.length ? HOI.thu[HOI.thu.length - 1] : null;
    switch (k) {
      case 'g': G_LUC = Date.now(); return;
      case 'j': e.preventDefault(); troDen(CON_TRO < 0 ? 0 : CON_TRO + 1); return;
      case 'k': e.preventDefault(); troDen(CON_TRO < 0 ? 0 : CON_TRO - 1); return;
      case 'o': if (DS[CON_TRO]) { e.preventDefault(); moDong(DS[CON_TRO].hoi); } return;
      case 'u': if (HOI_ID) { e.preventDefault(); dongHoi(); } return;
      case 'x': if (DS[CON_TRO]) { e.preventDefault(); const h = DS[CON_TRO].hoi; if (CHON.has(h)) CHON.delete(h); else CHON.add(h); veDs(); troDen(CON_TRO); } return;
      case 's': { const h = mucTieu()[0], b = h && document.querySelector('.mht-dong[data-hoi="' + h + '"] .mht-sao'); if (b) { e.preventDefault(); b.click(); } return; }
      case 'e': if (mucTieu().length && ghi()) { e.preventDefault(); lam(THU_MUC === 'luu' || THU_MUC === 'rac' ? 'den' : 'luu', mucTieu()); } return;
      case '#': if (mucTieu().length && ghi()) { e.preventDefault(); lam('xoa', mucTieu()); } return;
      case '!': if (mucTieu().length && ghi()) { e.preventDefault(); lam('rac', mucTieu()); } return;
      case 'I': if (mucTieu().length) { e.preventDefault(); lam('doc', mucTieu()); } return;
      case 'U': if (mucTieu().length) { e.preventDefault(); lam('chuadoc', mucTieu()); } return;
      case 'l': if (mucTieu().length && ghi()) { e.preventDefault(); moGanNhan(mucTieu()); } return;
      case 'c': if (ghi()) { e.preventDefault(); moSoan({}); } return;
      case 'r': case 'a': case 'f': if (cuoi && ghi()) { e.preventDefault(); traLoi(cuoi, k === 'r' ? '1' : k === 'a' ? '2' : '3'); } return;
      case '/': e.preventDefault(); $('mhtTim').focus(); return;
      case '?': e.preventDefault(); moPhim(); return;
    }
  }

  /* ─────────── quản lý hộp thư (HRM / admin / chủ hệ thống) ─────────── */
  async function moQl() {
    if (SOAN) await dongSoan();
    VIEW = 'ql'; dongHoi(true); capNhatDau();
    $('mhtNoi').innerHTML = '<div class="mht-trong"><b>⏳</b>Đang tải…</div>';
    await veQl();
  }
  async function veQl() {
    try { QL = await goi('ht_ql_ds', {}); }
    catch (e) {
      if (e.message === 'CHUA_CO_KHO' && TOI && TOI.chuHT) { QL = { caiDat: { bat: TOI.bat, mien: TOI.mien, tranNgay: 300, hoanTac: 10 }, chuHT: true, tk: [], chung: [], hopKhac: [], khongKho: true }; }
      else { $('mhtNoi').innerHTML = `<div class="mht-trong"><b>📡</b>${esc(loiTxt(e))}</div>`; return; }
    }
    capNhatDau();
    const c = QL.caiDat;
    $('mhtNoi').innerHTML = `<div class="mht-ql">
      <div class="mht-cong2">${TOI && TOI.hop ? `<button type="button" class="mht-vien" id="mhtVeHop">${ICON(I.lui)}Về hộp thư</button>` : ''}<h3 style="margin:0">Quản lý hộp thư BMB Mail</h3></div>
      ${QL.chuHT ? `<div class="the"><h3>Cài đặt chung (chỉ chủ hệ thống)</h3>
        ${QL.khongKho ? '<p class="mht-canh">⚠️ Máy chủ chưa có kho lưu thư (D1 bmb_mail, R2 bmb-mail). Cần tạo kho và cập nhật Worker trước.</p>' : ''}
        ${QL.coBinding === false ? '<p class="mht-canh">⚠️ Worker chưa có quyền gửi mail (binding MAIL).</p>' : ''}
        <div class="luoi">
          <label class="ngang" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="mhtQlBat" ${c.bat ? 'checked' : ''}> Bật BMB Mail</label>
          <label>Tên miền hộp thư<input type="text" id="mhtQlMien" value="${esc(c.mien)}" placeholder="bmb.id.vn"></label>
          <label>Mỗi hộp thư gửi tối đa / ngày<input type="text" inputmode="numeric" id="mhtQlTran" value="${esc(c.tranNgay)}"></label>
          <label>Hoàn tác gửi (giây, 0 = gửi ngay)<input type="text" inputmode="numeric" id="mhtQlHoan" value="${esc(c.hoanTac == null ? 10 : c.hoanTac)}"></label>
          <button type="button" class="mht-gui" id="mhtQlLuu">Lưu cài đặt</button>
        </div>
        <p class="mht-nho">Tên miền phải đã Onboard ở Email Sending và có Email Routing (Catch-all → Worker). Đổi tên miền không đổi địa chỉ đã giao.</p>
        <p class="mht-nho" id="mhtQlHomNay">Hôm nay cả hệ thống đã gửi <b>${esc(QL.tongGuiHomNay || 0)}</b> thư. Hộp nào gửi tới 80% hạn mức thì chủ hệ thống nhận tin Telegram.</p>
        <div class="mht-canh xanh" style="margin:10px 0 0" id="mhtSaoLuu">Đang xem tình trạng sao lưu…</div></div>` : ''}
      <div class="the"><h3>Hộp thư chung</h3>
        <p class="mht-nho" style="margin:0 0 8px">Ví dụ ketoan@, datphong@, cskh@. Mỗi hộp chọn ai được <b>đọc</b>, ai được <b>gửi thay</b> (thư đi từ địa chỉ chung, hệ thống ghi lại ai bấm gửi). Rút quyền là mất ngay.</p>
        <div class="mht-cong2"><input type="text" id="mhtChungDau" placeholder="tên hộp, ví dụ ketoan" style="width:170px" maxlength="40" spellcheck="false" data-giu-bo>
          <span class="mht-nho" style="margin:0">@${esc(c.mien)}</span>
          <input type="text" id="mhtChungTen" placeholder="Tên hiển thị, ví dụ Phòng Kế toán" style="flex:1 1 220px" maxlength="80" data-giu-bo>
          <button type="button" class="mht-gui" id="mhtChungTao" style="height:38px;padding:0 18px">Tạo hộp chung</button></div>
        <div id="mhtChungDs"></div></div>
      <div class="the"><h3>Người nghỉ việc: giao người đọc tiếp</h3>
        <p class="mht-nho" style="margin:0 0 8px">Khoá tài khoản thì hộp thư khoá theo (không gửi được, thư cũ giữ nguyên). Giao người kế nhiệm đọc tiếp để thư của khách vẫn có người xem; hộp khoá chỉ đọc được. Mọi lần mở thư đều có nhật ký.</p>
        <div id="mhtKeNhiemDs"></div></div>
      <div class="the"><h3>Giao hộp thư cho nhân viên</h3>
        <div class="mht-cong2"><input type="search" id="mhtQlTim" placeholder="Tìm theo họ tên, tài khoản, địa chỉ" style="flex:1 1 260px" value="${esc(QL_LOC)}" aria-label="Tìm nhân viên">
          <span class="mht-nho" id="mhtQlDem" style="margin:0"></span></div>
        <div class="bang"><table><thead><tr><th>Nhân viên</th><th>Hộp thư</th><th>Trạng thái</th><th></th></tr></thead><tbody id="mhtQlBang"></tbody></table></div>
        <p class="mht-nho">Mỗi người một địa chỉ ${'<tên>@' + esc(c.mien)}. Nghỉ việc: khoá tài khoản là hộp thư tự khoá (không gửi, thư cũ giữ nguyên); giao người đọc tiếp ở phần "Người nghỉ việc" bên dưới.</p></div>
    </div>`;
    if ($('mhtVeHop')) $('mhtVeHop').onclick = () => { VIEW = 'hop'; veHop(); taiDs(true); };
    if ($('mhtQlLuu')) $('mhtQlLuu').onclick = e => nutBan(e.currentTarget, async () => {
      await goi('ht_cd_luu', { bat: $('mhtQlBat').checked, mien: $('mhtQlMien').value.trim(), tranNgay: $('mhtQlTran').value.trim(), hoanTac: $('mhtQlHoan').value.trim() });
      C.toast('Đã lưu cài đặt BMB Mail', 'ok'); await napToi(); await veQl();
    });
    $('mhtQlTim').oninput = e => { QL_LOC = e.target.value; veQlBang(); };
    veQlBang(); veChung(); veKeNhiem();
    $('mhtChungTao').onclick = e => nutBan(e.currentTarget, async () => {
      const j = await goi('ht_ql_tao_chung', { phanDau: $('mhtChungDau').value.trim().toLowerCase(), ten: $('mhtChungTen').value.trim() });
      C.toast('Đã tạo hộp thư chung ' + j.diaChi + '. Giờ chọn người đọc / gửi thay.', 'ok'); await veQl(); napToi(true);
    });
    if (QL.chuHT && $('mhtSaoLuu')) veSaoLuu();
  }
  /** Danh sách thành viên một hộp + ô thêm người. toiDa: các tài khoản có thể thêm. */
  function thanhVienHtml(hopId, tv, chu) {
    const da = new Set((tv || []).map(x => x.taikhoan));
    const ung = QL.tk.filter(t => t.hoatDong && !da.has(t.taikhoan) && t.taikhoan !== chu);
    return `<div>${(tv || []).map(x => `<span class="mht-tv" title="${esc(x.taikhoan)}${x.hoatDong ? '' : ' (tài khoản đã khoá)'}">${esc(x.hoTen)}<i>${x.gui ? 'đọc + gửi thay' : 'chỉ đọc'}</i>
        <button type="button" data-tv-bo="${esc(x.taikhoan)}" data-hop="${hopId}" aria-label="Thu quyền của ${esc(x.hoTen)}" title="Thu quyền">${ICON(I.dong)}</button></span>`).join('') || '<span class="mht-nho">Chưa giao cho ai.</span>'}</div>
      <div class="mht-them-tv"><input type="text" list="mhtDsNv" placeholder="Gõ tên hoặc tài khoản để thêm người" data-tv-chon="${hopId}" data-giu-bo autocomplete="off" aria-label="Thêm người">
        <label class="ngang" style="flex-direction:row;display:flex;align-items:center;gap:6px;font-size:12.5px"><input type="checkbox" data-tv-gui="${hopId}"> được gửi thay</label>
        <button type="button" class="mht-vien" data-tv-them="${hopId}" style="height:36px;padding:0 14px">Thêm</button></div>`;
  }
  function ganThanhVien(goc) {
    goc.querySelectorAll('[data-tv-bo]').forEach(b => b.onclick = () => nutBan(b, async () => {
      await goi('ht_ql_quyen', { hop: Number(b.dataset.hop), taikhoan: b.dataset.tvBo, bo: true }); C.toast('Đã thu quyền, có hiệu lực ngay', 'ok'); await veQl(); napToi(true); }));
    goc.querySelectorAll('[data-tv-them]').forEach(b => b.onclick = () => nutBan(b, async () => {
      const id = b.dataset.tvThem, o = goc.querySelector(`[data-tv-chon="${id}"]`), g = goc.querySelector(`[data-tv-gui="${id}"]`);
      const tk = String(o.value).split('·').pop().trim().toLowerCase();
      if (!QL.tk.some(t => t.taikhoan === tk)) { C.toast('Chưa chọn đúng người. Gõ tên rồi chọn trong gợi ý.', 'bad'); o.focus(); return; }
      await goi('ht_ql_quyen', { hop: Number(id), taikhoan: tk, gui: g.checked }); C.toast('Đã giao quyền, có hiệu lực ngay', 'ok'); await veQl(); napToi(true); }));
  }
  function datalistNv() {
    return `<datalist id="mhtDsNv">${QL.tk.filter(t => t.hoatDong).map(t => `<option value="${esc((t.hoTen || t.taikhoan) + ' · ' + t.taikhoan)}"></option>`).join('')}</datalist>`;
  }
  function veChung() {
    const n = $('mhtChungDs'); if (!n) return;
    n.innerHTML = datalistNv() + (QL.chung.length ? QL.chung.map(h => `<div style="border-top:1px solid var(--mv);padding:10px 0">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(h.ten)}</b><span class="mht-nho" style="margin:0">${esc(h.diaChi)} · ${h.soThu} thư · ${kichThuoc(h.dungLuong || 0)}</span>
          ${h.trangThai === 'mo' ? '<span class="mht-chip">Đang dùng</span>' : '<span class="mht-chip khoa">Đã khoá</span>'}
          <span style="flex:1"></span><button type="button" class="mht-vien" data-chung-khoa="${h.id}" data-khoa="${h.trangThai === 'mo' ? 1 : 0}" style="height:34px;padding:0 12px">${h.trangThai === 'mo' ? 'Khoá' : 'Mở'}</button></div>
        ${thanhVienHtml(h.id, h.thanhVien, '')}</div>`).join('') : '<p class="mht-nho">Chưa có hộp thư chung nào. Tạo ở ô phía trên khi BMB chốt danh sách hộp chung và người phụ trách.</p>');
    n.querySelectorAll('[data-chung-khoa]').forEach(b => b.onclick = () => nutBan(b, async () => {
      const khoa = b.dataset.khoa === '1';
      if (khoa && !confirm('Khoá hộp thư chung này? Không ai gửi được nữa; người được giao chỉ đọc.')) return;
      await goi('ht_ql_khoa', { hop: Number(b.dataset.chungKhoa), khoa }); await veQl(); }));
    ganThanhVien(n);
  }
  function veKeNhiem() {
    const n = $('mhtKeNhiemDs'); if (!n) return;
    const ds = QL.tk.filter(t => t.hop && (!t.hoatDong || t.hop.trangThai !== 'mo' || (t.hop.keNhiem && t.hop.keNhiem.length)));
    n.innerHTML = datalistNv() + (ds.length ? ds.map(t => `<div style="border-top:1px solid var(--mv);padding:10px 0">
        <div><b>${esc(t.hoTen || t.taikhoan)}</b> <span class="mht-nho" style="margin:0">${esc(t.hop.diaChi)} · ${t.hop.soThu} thư · ${t.hoatDong ? '' : 'tài khoản đã khoá · '}${t.hop.trangThai === 'mo' ? 'hộp đang mở' : 'hộp đã khoá'}</span></div>
        ${thanhVienHtml(t.hop.id, t.hop.keNhiem, t.taikhoan)}</div>`).join('') : '<p class="mht-nho">Chưa có hộp thư nào của người nghỉ việc. Khi khoá tài khoản một người đã có hộp thư, hộp đó hiện ở đây để giao người đọc tiếp.</p>');
    ganThanhVien(n);
  }
  /** Sao lưu đêm (chỉ chủ hệ thống thấy): tình trạng + nút chạy ngay. */
  async function veSaoLuu() {
    const n = $('mhtSaoLuu'); if (!n) return;
    try {
      const j = await goi('ht_sao_luu_tt', {});
      if (!j.coKho) { n.textContent = 'Chưa có kho để sao lưu.'; return; }
      const g = j.gannhat, ngay = (j.ngay || [])[0];
      n.innerHTML = `<span style="flex:1">💾 Sao lưu mỗi đêm (sau 2 giờ sáng), giữ 14 ngày, lưu ở ${esc(j.kho)}. ${ngay ? 'Bản gần nhất xong: <b>' + esc(ngay) + '</b>' : '<b>Chưa có bản nào xong.</b>'}${g && !g.xong ? ' · đang làm dở ngày ' + esc(g.ngay) : ''}. Đang có ${(j.ngay || []).length} bản.</span>
        <button type="button" id="mhtSaoLuuChay">Chạy ngay</button>`;
      $('mhtSaoLuuChay').onclick = e => nutBan(e.currentTarget, async () => {
        let r, vong = 0; do { r = await goi('ht_sao_luu_chay', {}); vong++; n.firstElementChild.textContent = '💾 Đang sao lưu… ' + Object.values(r.dong || {}).reduce((a, b) => a + b, 0) + ' dòng'; } while (!r.xong && vong < 60);
        C.toast(r.xong ? 'Đã sao lưu xong' : 'Chưa xong, bấm tiếp', r.xong ? 'ok' : 'bad'); veSaoLuu();
      });
    } catch (e) { n.textContent = 'Chưa xem được tình trạng sao lưu: ' + loiTxt(e); }
  }
  function veQlBang() {
    const tb = $('mhtQlBang'); if (!tb || !QL) return;
    const q = boDau(QL_LOC.trim()), mien = QL.caiDat.mien;
    const ds = QL.tk.filter(t => !q || boDau(t.hoTen + ' ' + t.taikhoan + ' ' + (t.hop ? t.hop.diaChi : '')).includes(q));
    $('mhtQlDem').textContent = ds.length + ' / ' + QL.tk.length + ' người · ' + QL.tk.filter(t => t.hop).length + ' đã có hộp thư';
    tb.innerHTML = ds.length ? ds.map(t => {
      const h = t.hop, dau = h ? h.diaChi.split('@')[0] : t.taikhoan.replace(/[^a-z0-9._-]/g, '');
      return `<tr data-tk="${esc(t.taikhoan)}"><td><b>${esc(t.hoTen || t.taikhoan)}</b><br><span class="mht-nho">${esc(t.taikhoan)}${t.hoatDong ? '' : ' · đã khoá tài khoản'}</span></td>
        <td><div class="dc"><input type="text" value="${esc(dau)}" aria-label="Tên hộp thư của ${esc(t.hoTen)}" spellcheck="false" data-giu-bo><span class="mht-nho" style="margin:0">@${esc(h ? h.diaChi.split('@')[1] : mien)}</span></div></td>
        <td>${h ? (h.trangThai === 'mo' ? `<span class="mht-chip">Đang dùng</span><br><span class="mht-nho">${h.soThu} thư · ${kichThuoc(h.dungLuong || 0)}${h.guiHomNay ? ' · hôm nay gửi ' + h.guiHomNay + '/' + QL.caiDat.tranNgay : ''}</span>${h.guiHomNay >= Math.ceil(QL.caiDat.tranNgay * 0.8) ? '<br><span class="mht-chip khoa">Gần chạm hạn mức</span>' : ''}` : h.trangThai === 'khoa_tai_khoan' ? '<span class="mht-chip khoa">Khoá theo tài khoản</span><br><span class="mht-nho">Giao người đọc tiếp ở phần dưới</span>' : '<span class="mht-chip khoa">Đã khoá</span>') : '<span class="mht-chip chua">Chưa có</span>'}</td>
        <td style="white-space:nowrap"><button type="button" class="mht-vien" data-gan style="height:36px;padding:0 12px">${h ? 'Lưu' : 'Giao'}</button>
          ${h && h.trangThai !== 'khoa_tai_khoan' ? `<button type="button" class="mht-vien" data-khoa="${h.trangThai === 'mo' ? 1 : 0}" style="height:36px;padding:0 12px">${h.trangThai === 'mo' ? 'Khoá' : 'Mở'}</button>` : ''}</td></tr>`;
    }).join('') : '<tr><td colspan="4" class="mht-trong">Không có nhân viên nào khớp.</td></tr>';
    tb.querySelectorAll('[data-gan]').forEach(b => b.onclick = () => nutBan(b, async () => {
      const tr = b.closest('tr'), tk = tr.dataset.tk, t = QL.tk.find(x => x.taikhoan === tk), dau = tr.querySelector('input').value.trim().toLowerCase();
      if (t.hop && t.hop.diaChi.split('@')[0] === dau) { C.toast('Không có gì thay đổi'); return; }
      if (t.hop && !confirm('Đổi địa chỉ ' + t.hop.diaChi + ' thành ' + dau + '@' + QL.caiDat.mien + '? Địa chỉ cũ sẽ thôi nhận thư.')) return;
      const j = await goi('ht_ql_gan', { taikhoan: tk, phanDau: dau });
      C.toast((j.doi ? 'Đã đổi thành ' : 'Đã giao ') + j.diaChi, 'ok'); await veQl(); napToi(true);
    }));
    tb.querySelectorAll('[data-khoa]').forEach(b => b.onclick = () => nutBan(b, async () => {
      const tk = b.closest('tr').dataset.tk, khoa = b.dataset.khoa === '1';
      if (khoa && !confirm('Khoá hộp thư của ' + tk + '? Hộp thư sẽ không nhận và gửi thư nữa (thư cũ vẫn giữ).')) return;
      await goi('ht_ql_khoa', { taikhoan: tk, khoa }); C.toast(khoa ? 'Đã khoá hộp thư' : 'Đã mở lại hộp thư', 'ok'); await veQl();
    }));
  }

  /* ─────────── vào module ─────────── */
  async function napToi(nen) {
    try {
      const j = await goi('ht_toi', {}, nen ? { nen: true } : undefined); TOI = j;
      if (VIEW === 'hop' && $('mhtNoi') && HOP_ID && !(j.chung || []).some(h => h.id === HOP_ID)) {   // vừa bị rút quyền: rời hộp đó ngay
        if (!j.hop && !(j.chung || []).length) {   // không còn hộp nào: không để lại thư cũ trên màn hình
          HOP_ID = 0; dongHoi(true); DS = [];
          if (!(j.quanLy || j.chuHT)) { $('mhtNoi').innerHTML = `<div class="mht-trong"><b>📭</b>${esc(LOI.KHONG_CO_QUYEN)}</div>`; capNhatDau(); return; }
        }
        chonHopHopLe(); veHop(); taiDs(true);
      }
      capNhatDau(); veDem();
    } catch (e) { if (!nen) throw e; }
  }
  async function mo(khung, ctx, view) {
    C = ctx; K = khung;
    if (!K.querySelector('#mhtGoc')) dungVo();
    try { await napToi(); }
    catch (e) { $('mhtNoi').innerHTML = `<div class="mht-trong"><b>📡</b>${esc(loiTxt(e))}</div>`; return; }
    if (view === 'ql' || !(TOI.hop || (TOI.chung && TOI.chung.length)) || !TOI.bat) {
      if (TOI.quanLy || TOI.chuHT) return moQl();
      $('mhtNoi').innerHTML = `<div class="mht-trong"><b>📭</b>${esc(!TOI.coKho ? LOI.CHUA_CO_KHO : !TOI.bat ? LOI.HT_TAT : LOI.CHUA_CO_HOP)}</div>`;
      return;
    }
    if (VIEW === 'ql') return veQl();
    veHop(); taiDs();
    if (!mo._phim) { mo._phim = true; document.addEventListener('keydown', phimTat); }
    clearInterval(NHIP);
    if (!mo._sw && 'serviceWorker' in navigator) {   // bấm thông báo trên điện thoại → mở đúng hộp, đúng thư
      mo._sw = true;
      navigator.serviceWorker.addEventListener('message', e => {
        const d = e.data || {}; if (d.t !== 'hopthu' || !K || !K.querySelector('#mhtGoc')) return;
        const dich = d.hop && (TOI.chung || []).some(h => h.id === d.hop) ? d.hop : (TOI.hop ? 0 : HOP_ID);
        if (dich !== HOP_ID) { HOP_ID = dich; THU_MUC = 'den'; Q = ''; DS = []; }
        VIEW = 'hop'; veHop(); taiDs(true).then(() => { if (d.hoi) moDong(d.hoi); });
      });
    }
    moSong();   // báo thư mới tức thì khi máy chủ có Durable Object; nhịp 60 giây dưới đây vẫn chạy làm dự phòng
    NHIP = setInterval(() => {   // mỗi phút: số chưa đọc; đang ở Hộp thư đến trang đầu, không chọn gì thì làm mới danh sách
      if (!K || !K.offsetParent || document.hidden || VIEW !== 'hop') return;
      if (THU_MUC === 'den' && !Q && !TRANG && !CHON.size) taiDs(); else napToi(true);
    }, 60000);
  }

  /* ─────────── báo thư mới tức thì (Durable Object) ─────────── */
  let SONG = null, SONG_HEN = null, SONG_LAN = 0, SONG_PING = null, SONG_U = '';
  function lamMoiTuSong(d) {
    if (!K || !TOI) return;
    if (d.loai === 'thu' && !d.yen) {
      const dangXem = K.offsetParent && !document.hidden && VIEW === 'hop' && THU_MUC === 'den' && (d.hop === HOP_ID || (!HOP_ID && TOI.hop && TOI.hop.id === d.hop));
      if (!dangXem && C.toast) C.toast('📧 Thư mới' + (d.tu ? ' từ ' + d.tu : '') + (d.chuDe ? ': ' + d.chuDe : ''), 'ok');
    }
    napToi(true);
    const hopDang = HOP_ID || (TOI.hop && TOI.hop.id);
    if (VIEW === 'hop' && d.hop === hopDang && !Q && !TRANG && !CHON.size && (THU_MUC === (d.loai === 'gui' ? 'gui' : 'den') || THU_MUC === 'tatca')) taiDs();
  }
  async function moSong() {
    if (typeof WebSocket !== 'function') return;
    const ph = C.phien && C.phien(), user = (ph && ph.user) || '';
    if (!user) return;
    if (SONG && SONG_U === user && (SONG.readyState === 0 || SONG.readyState === 1)) return;
    dongSong();
    SONG_U = user;
    let ve = '';
    try { ve = (await goi('ht_song_ve', {}, { nen: true })).ve || ''; } catch (e) {}
    if (!ve) { SONG_HEN = setTimeout(moSong, 5 * 60e3); return; }   // máy chủ chưa có Durable Object: vẫn tự hỏi mỗi phút như trước
    const goc = (typeof CFG !== 'undefined' && CFG.API) || '';
    if (!/^https?:/.test(goc)) return;
    let ws;
    try { ws = new WebSocket(goc.replace(/^http/, 'ws') + '/ht-song?v=' + encodeURIComponent(ve)); } catch (e) { return henMoLai(); }
    SONG = ws;
    ws.onopen = () => { SONG_LAN = 0; if (K) K.dataset.song = 'mo'; clearInterval(SONG_PING); SONG_PING = setInterval(() => { try { ws.readyState === 1 && ws.send('ping'); } catch (e) {} }, 45000); };
    ws.onmessage = e => { if (e.data === 'pong') return; let d; try { d = JSON.parse(e.data); } catch (x) { return; } if (d && d.loai) lamMoiTuSong(d); };
    ws.onclose = () => { if (SONG !== ws) return; SONG = null; if (K) K.dataset.song = ''; clearInterval(SONG_PING); henMoLai(); };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }
  function henMoLai() { clearTimeout(SONG_HEN); SONG_LAN = Math.min(SONG_LAN + 1, 6); SONG_HEN = setTimeout(moSong, Math.min(60e3, 2000 * 2 ** SONG_LAN)); }
  function dongSong() { clearTimeout(SONG_HEN); clearInterval(SONG_PING); const w = SONG; SONG = null; if (w) { try { w.close(1000); } catch (e) {} } }
  // máy ngủ dậy / mở lại tab: kết nối lại ngay
  document.addEventListener('visibilitychange', () => { if (!document.hidden && K && TOI && (!SONG || SONG.readyState > 1)) { clearTimeout(SONG_HEN); moSong(); } });

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.hopthu = {
    mo,
    dongKhiBack: function () {
      if (LOP.length) return dongLop(true);
      if (SOAN) { dongSoan(true); return true; }
      if (HOI_ID && HOI_BACK) { dongHoi(false, true); return true; }
      return false;
    },
    // vỏ hỏi trước khi rời trang khi còn thư đang soạn chưa lưu
    dangSoanDo: () => !!(SOAN && SOAN.ban === 'doi' && coNoiDung())
  };
})();
