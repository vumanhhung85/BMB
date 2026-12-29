/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MODULE "NHÂN SỰ & PHÂN CÔNG" — cắm vào vỏ admin.html (19/12/2026, anh Hưng chốt).
   Tài khoản đi theo NGƯỜI, quyền Bảo trì theo PHÂN CÔNG có ngày:
   - Mỗi chi nhánh đúng 1 quản lý (máy chủ + D1 chặn); 1 người quản được nhiều chi nhánh; đổi quản lý = thay thế 1 bước.
   - Phó quản lý (25/12/2026): lâu dài, xem / báo / xác nhận sự cố. Quản lý chưa có tài khoản riêng vẫn ghi được vào đây.
   - Quản lý vắng: người trực thay có hạn (chỉ sự cố); không ai trực → phó, rồi quản lý vùng (chưa có vùng → admin).
   - Nhập danh sách từ Excel của BMB: đọc file NGAY TRÊN MÁY, chỉ gửi lên tên / chi nhánh / bộ phận / chức vụ / người quản lý.
   - Tài khoản chi nhánh (quầy, BMBPlayer đóng/mở phòng) GIỮ NGUYÊN, không gắn người, không xoá.
   Quyền: NHANSU.PHANCONG (mặc định admin). Mọi id/lớp CSS bắt đầu bằng "mns".
   Đăng ký window.BMB_MOD.nhansu = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, D = null, TAB = 'cn', LOP = [], TIM = '', HIEN_NGHI = false, LS = null, TK = null, HLS = null, PH = null, HIEN_AQ = false;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const p2 = n => String(n).padStart(2, '0');
  const homNay = (cong = 0) => { const d = new Date(Date.now() + cong * 864e5); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const ngayGio = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : ''; };
  const ngayNgan = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] : ''; };
  /** Ngày cuối của khoảng (đến_lúc là đầu ngày hôm sau, giờ VN) */
  const ngayCuoi = s => { if (!s) return ''; const d = new Date(s.slice(0, 10) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - (s.slice(11, 16) === '00:00' ? 1 : 0)); return p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1); };

  const LOI = {
    FORBIDDEN: 'Tài khoản này không có quyền làm việc này.', CAN_HO_TEN: 'Nhập họ tên nhân viên.', KHONG_CO_TAI_KHOAN: 'Không thấy tài khoản đăng nhập này.',
    TAI_KHOAN_CHI_NHANH: 'Tài khoản chi nhánh / quầy / quản trị dùng chung nên không gắn cho một người. Tạo tài khoản riêng (vai Tài khoản cá nhân) ở Cài đặt → Tài khoản.',
    TAI_KHOAN_DA_GAN: 'Tài khoản này đã gắn cho nhân viên khác.', DANG_CO_PHAN_CONG: 'Người này đang có phân công. Kết thúc phân công trước rồi mới bỏ gắn tài khoản.',
    NOT_FOUND: 'Không tìm thấy (có thể vừa bị đổi). Tải lại thử.', DA_NGHI: 'Nhân viên này đã nghỉ việc.', CHUA_CO_TAI_KHOAN: 'Người trực thay phải có tài khoản đăng nhập (để nhận tin và xác nhận sự cố).',
    KHONG_TU_GIAO: 'Không tự giao việc cho chính mình — nhờ người khác giao.', DA_LA_QUAN_LY: 'Người này đang là quản lý của chi nhánh rồi.',
    DA_CO_QUAN_LY: 'Chi nhánh đã có quản lý.', DA_KET_THUC: 'Phân công này đã kết thúc.', CAN_LY_DO: 'Nhập lý do.', BAD_NGAY: 'Ngày chưa đúng (đến ngày phải sau từ ngày, chưa qua).',
    QUA_DAI: 'Vắng tối đa 31 ngày một lần. Dài hơn thì nên giao quản lý mới.', LA_QUAN_LY: 'Người trực thay phải khác quản lý của chi nhánh.',
    CHUA_CO_QUAN_LY: 'Chi nhánh chưa có quản lý theo người — chỉ đặt được người trực thay.', TRUNG_LICH: 'Trùng với lịch vắng / trực thay đã có của chi nhánh này.',
    CAN_TEN: 'Nhập tên.', BAD_BRANCH: 'Chi nhánh không hợp lệ.', THU_LAI: 'Máy chủ bận, bấm lại giúp mình.', NGAY_SAU_HOM_NAY: 'Ngày bắt đầu không được sau hôm nay.', NGAY_TRUOC_NGUOI_CU: 'Ngày nhận bị trùng vào thời gian người trước còn quản lý. Chọn ngày muộn hơn.',
    DA_LA_PHO: 'Người này đang là phó của chi nhánh rồi.', FILE_TRONG: 'File không có dòng nhân sự nào.', CAN_CHON: 'Còn chỗ chưa chọn.', DA_DOI: 'Dữ liệu vừa đổi trong lúc anh/chị đang xem. Xem lại kế hoạch mới rồi lưu.',
    ADMIN_QUAN: 'Việc này do admin làm, Phòng HRM chỉ xem được', KHONG_TU_SUA: 'Không tự sửa tài khoản, hồ sơ hay quyền của chính mình. Nhờ người khác làm.',
    VAI_KHONG_DUOC: 'HRM chỉ tạo được Tài khoản cá nhân, Kỹ thuật, Kỹ thuật mạng.', QUYEN_KHONG_DUOC: 'Quyền này ngoài danh sách HRM được tick.',
    QUA_SO_LAN: 'Hôm nay đã đặt lại mật khẩu đủ số lần cho phép. Mai làm tiếp hoặc nhờ admin.', DUP_USER: 'Tên đăng nhập này đã có.', BAD_USER: 'Tên đăng nhập cần ít nhất 3 ký tự (chữ không dấu, số, dấu chấm).',
    BAD_EMAIL: 'Địa chỉ mail chưa đúng.', MAIL_TRUNG: 'Mail này đang gắn với tài khoản khác (mỗi người một mail).', MAIL_VAI: 'Chỉ gắn mail cho tài khoản cá nhân, kỹ thuật, giám sát.',
    BAD_NAME: 'Nhập họ tên.', DA_CO_QUYEN_NAY: 'Người này đã có quyền này ở phạm vi đó.', KHONG_TIM_THAY: 'Không tìm thấy (có thể vừa bị đổi). Tải lại thử.', KHONG_CO_CHI_NHANH: 'Chi nhánh không hợp lệ.',
    TRUNG_CHI_NHANH: 'Hai tên trong file đang trỏ vào cùng một chi nhánh.', HAI_QUAN_LY: 'Một chi nhánh đang chọn 2 quản lý. Chọn lại đúng 1 người.', CHUA_HO_TRO: 'Máy chủ chưa có chức năng này (Worker chưa cập nhật).',
    CAN_TELEGRAM: 'Người này chưa nối Telegram. Mật khẩu của kế toán trưởng, Tổng giám đốc và người chi tiền chỉ gửi qua Telegram riêng của họ, nên việc này nhờ admin làm.',
    KHONG_TU_DUYET: 'Không tự duyệt phiếu của chính mình.', DA_XU_LY: 'Phiếu này đã được xử lý rồi. Tải lại để xem.'
  };
  const loiTxt = e => (LOI[e && e.message] && LOI[e.message] + (e.j && (e.j.lyDo || e.j.chiTiet || e.j.trungVoi) ? ' (' + (e.j.lyDo || e.j.chiTiet || 'đang là của ' + e.j.trungVoi) + ')' : '')) || ('Lỗi: ' + ((e && e.message) || 'không rõ'));
  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    if (j.choDuyet) { const e = new Error('CHO_DUYET'); e.choDuyet = true; e.j = j; throw e; }   // nhân viên HRM: lệnh thành phiếu chờ trưởng phòng duyệt
    return j;
  }

  const TT = {   // trạng thái chi nhánh: [màu, chữ, biểu tượng]
    nguoi: ['#15803D', 'Có quản lý', '👤'], co_truc: ['#0D9488', 'Có quản lý · có người trực', '🧭'],
    vang_co_truc: ['#0D9488', 'Quản lý vắng · có người trực', '🧭'], vang_vh: ['#C2610C', 'Quản lý vắng · quản lý vùng lo', '🏖️'],
    trong: ['#DC3B40', 'Chưa có quản lý', '🏚️'], trong_co_truc: ['#C2610C', 'Chưa có quản lý · có người trực', '🧭'],
    tk_chi_nhanh: ['#7C6A99', 'Dùng tài khoản chi nhánh', '🏪']
  };

  const CSS = `
.mns{animation:mnsLen .35s both}
@keyframes mnsLen{from{opacity:0;transform:translateY(8px)}}
.mns-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#fff;background:linear-gradient(115deg,#0F766E 0%,#6A1FA0 55%,#DB2777 100%);box-shadow:var(--shadow)}
.mns-hero::before{content:"";position:absolute;inset:-40%;background:conic-gradient(from 0deg,transparent,rgba(255,210,26,.32),transparent 30%);animation:mnsXoay 10s linear infinite;pointer-events:none}
.mns-hero::after{content:"👥";position:absolute;right:18px;top:6px;font-size:66px;opacity:.2;animation:mnsNay 4s ease-in-out infinite}
@keyframes mnsXoay{to{transform:rotate(360deg)}}
@keyframes mnsNay{50%{transform:translateY(-6px) rotate(-4deg)}}
.mns-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif}
.mns-hero p{position:relative;margin:0;opacity:.92;font-size:13.5px;max-width:720px}
.mns-kpi{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-top:14px}
.mns-kpi button{all:unset;cursor:pointer;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.28);border-radius:14px;padding:10px 12px;transition:transform .15s,background .15s}
.mns-kpi button:hover{transform:translateY(-2px);background:rgba(255,255,255,.22)}
.mns-kpi b{display:block;font:800 24px/1 'Baloo 2',sans-serif}.mns-kpi span{font-size:12px;opacity:.95}
.mns-kpi button.do{background:rgba(220,59,64,.85);border-color:#fff;animation:mnsNhip 1.6s infinite}
@keyframes mnsNhip{50%{box-shadow:0 0 0 6px rgba(255,255,255,.15)}}
.mns-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.mns-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer;transition:all .15s}
.mns-tabs button.on{background:var(--pri);color:var(--on-pri);border-color:var(--pri);box-shadow:0 6px 16px -8px var(--pri)}
.mns-tabs input{flex:1;min-width:180px;margin-left:auto}
.mns-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.mns-the{position:relative;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px 14px 12px;box-shadow:var(--shadow-sm);border-left:6px solid var(--m,#7C6A99);animation:mnsLen .3s both;transition:transform .15s}
.mns-the:hover{transform:translateY(-2px)}
.mns-the h4{margin:0 0 6px;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mns-nhan{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#7C6A99);border-radius:999px;padding:2px 9px}
.mns-dong{display:flex;gap:6px;align-items:baseline;font-size:13.5px;margin:4px 0;color:var(--txt-dim);flex-wrap:wrap}
.mns-dong b{color:var(--txt)}
.mns-chip{display:inline-flex;align-items:center;gap:4px;background:var(--sel);color:var(--txt);border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700;margin:2px 3px 2px 0}
.mns-chip.xam{background:var(--hover);color:var(--txt-mute)}
.mns-chip.cam{background:var(--warn-bg);color:var(--warn)}.mns-chip.xanh{background:var(--ok-bg);color:var(--ok)}.mns-chip.do{background:var(--bad-bg);color:var(--bad)}
.mns-chip button{all:unset;cursor:pointer;font-weight:900;padding:0 2px;opacity:.7}.mns-chip button:hover{opacity:1}
.mns-nut{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.mns-trong{text-align:center;padding:36px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mns-trong .big{font-size:42px;animation:mnsNay 3s ease-in-out infinite}
.mns-goiy{background:var(--info-bg);color:var(--info);border-radius:12px;padding:9px 12px;font-size:13px;margin-bottom:12px}
.mns-ls{display:grid;gap:8px}
.mns-ls>div{background:var(--surface);border:1px solid var(--line-soft);border-radius:14px;padding:10px 12px;font-size:13px;border-left:5px solid var(--m,#7C6A99)}
.mns-lop{position:fixed;inset:0;z-index:180;background:var(--overlay);display:flex;align-items:flex-end;justify-content:center;animation:mnsMo .18s both}
@keyframes mnsMo{from{opacity:0}}
.mns-tam{width:min(620px,100%);max-height:94vh;overflow:auto;background:var(--bg);border-radius:22px 22px 0 0;box-shadow:0 -20px 60px -20px rgba(0,0,0,.5);animation:mnsKeo .25s both}
@media(min-width:900px){.mns-lop{align-items:center}.mns-tam{width:min(1100px,94vw);border-radius:22px;max-height:94vh}}
@keyframes mnsKeo{from{transform:translateY(50px);opacity:0}}
.mns-dau{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--hdr);color:var(--hdr-txt)}
.mns-dau h4{margin:0;flex:1;font:800 17px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif}
.mns-dau button{all:unset;cursor:pointer;font-size:20px;padding:2px 8px}
.mns-than{padding:14px 16px 18px}
.mns-than label{display:block;font-weight:700;font-size:13px;margin:10px 0 4px}
.mns-than input:not([type=checkbox]):not([type=radio]),.mns-than select,.mns-than textarea{width:100%}
.mns-tabs input,.mns-than input:not([type=checkbox]):not([type=radio]),.mns-than select{box-sizing:border-box;min-height:42px;padding:8px 12px;font:inherit;font-size:14px;color:var(--txt);background:var(--surface);border:1px solid var(--line);border-radius:12px}
.mns-tabs input:focus,.mns-than input:focus,.mns-than select:focus{outline:2px solid var(--pri);outline-offset:1px}
.mns-ds{max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--surface)}
.mns-ds label{display:flex;gap:8px;align-items:center;margin:0;padding:8px 10px;border-bottom:1px solid var(--line-soft);font-weight:600;cursor:pointer}
.mns-ds label:hover{background:var(--hover)}
.mns-ds small{color:var(--txt-mute);font-weight:500}
.mns-chon{display:flex;gap:8px;flex-wrap:wrap}
.mns-chon label{display:flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:0;background:var(--surface);cursor:pointer;font-weight:700}
.mns-chon label:has(input:checked){border-color:var(--pri);background:var(--sel)}
.mns-bao{border-radius:12px;padding:10px 12px;margin-top:10px;font-size:13px;background:var(--warn-bg);color:var(--warn)}
.mns-cuoi{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
.mns-bang{width:100%;border-collapse:collapse;font-size:13px}
.mns-bang th{position:sticky;top:0;background:var(--surface2);text-align:left;padding:8px;font-size:12px;color:var(--txt-mute)}
.mns-bang td{padding:8px;border-top:1px solid var(--line-soft);vertical-align:top}
.mns-bang tr.nghi td{opacity:.55}
.mns-kq{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:12px 0}
.mns-kq div{border-radius:14px;padding:10px 12px;color:#fff;background:linear-gradient(135deg,var(--a),var(--b));animation:mnsLen .35s both}
.mns-kq b{display:block;font:800 22px/1 'Baloo 2',sans-serif}.mns-kq span{font-size:12px}
.mns-ct{border:1px solid var(--line);border-radius:14px;background:var(--surface);margin-top:8px;overflow:hidden}
.mns-ct summary{cursor:pointer;padding:10px 12px;font-weight:800;font-size:13.5px}
.mns-ct ul{margin:0;padding:0 12px 10px 28px;max-height:240px;overflow:auto;font-size:13px}.mns-ct li{margin:3px 0;overflow-wrap:anywhere}
.mns-canchon{border:2px solid var(--warn);border-radius:16px;padding:12px;background:var(--surface);margin-top:10px}
.mns-canchon>div.o{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--line-soft);font-size:13.5px}
.mns-canchon .o>div{min-width:0;overflow-wrap:anywhere}
.mns-tha{display:block;border:2px dashed var(--pri);border-radius:18px;padding:26px 14px;text-align:center;cursor:pointer;background:var(--surface);transition:background .15s}
.mns-tha:hover,.mns-tha.keo{background:var(--sel)}.mns-tha .big{font-size:40px;animation:mnsNay 3s ease-in-out infinite}
@media(max-width:560px){.mns-canchon>div.o{grid-template-columns:1fr}}
.mns-tk{max-height:68vh;overflow:auto;display:grid;gap:8px;padding:2px 4px 2px 0}
.mns-tkd{background:var(--surface);border:1px solid var(--line-soft);border-left:6px solid var(--m,#7C3AED);border-radius:14px;padding:10px 12px;display:grid;gap:4px}
.mns-tkd.khoa{opacity:.72;--m:#9CA3AF}.mns-tkd.aq{--m:#C2610C}
.mns-tkd h5{margin:0;font:800 15px/1.3 'Baloo 2','Be Vietnam Pro',sans-serif;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.mns-tkd .nut{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.mns-mk{font:800 26px/1.2 ui-monospace,Consolas,monospace;letter-spacing:2px;text-align:center;padding:14px;border-radius:14px;background:linear-gradient(115deg,#0F766E22,#DB277722);border:2px dashed var(--pri);margin:10px 0;user-select:all;overflow-wrap:anywhere}
@media(prefers-reduced-motion:reduce){.mns *,.mns-hero::before,.mns-hero::after{animation:none!important}}
`;

  /* ───────── khung ───────── */
  function dung() {
    if (!$('mnsCss')) { const st = document.createElement('style'); st.id = 'mnsCss'; st.textContent = CSS; document.head.appendChild(st); }
    K.innerHTML = `<div class="mns">
      <div class="mns-hero"><h2>👥 Nhân sự &amp; phân công</h2>
        <p>Tài khoản đi theo <b>người</b>, mỗi chi nhánh đúng <b>1 quản lý</b>. Một người quản được nhiều chi nhánh. Tài khoản chi nhánh (quầy, BMBPlayer) giữ nguyên.</p>
        <div class="mns-kpi" id="mnsKpi"></div></div>
      <div class="mns-tabs" id="mnsTabs"></div>
      <div id="mnsNoi"><div class="mns-trong"><div class="big">⏳</div>Đang tải…</div></div>
    </div>`;
    K.addEventListener('click', bam);
    K.addEventListener('input', e => { if (e.target.id === 'mnsTim') { TIM = khongDau(e.target.value); veNoi(); } });
    K.addEventListener('change', e => { if (e.target.id === 'mnsHienNghi') { HIEN_NGHI = e.target.checked; veNoi(); } });
  }
  async function tai() {
    try { D = await goi('ns_tong_quan'); LS = null; TK = null; HLS = null; PH = null; ve(); }
    catch (e) { $('mnsNoi').innerHTML = '<div class="mns-trong"><div class="big">🔒</div>' + esc(loiTxt(e)) + '</div>'; }
  }
  const nvCua = ma => (D.nhanVien || []).find(n => n.ma === ma);
  const tenCN = id => { const c = (D.chiNhanh || []).find(x => x.id === id) || (C.chiNhanh() || []).find(x => x.id === id); return c ? c.ten : id; };
  const coCN = id => C.coQCN('NHANSU.PHANCONG', id);

  function ve() {
    const cn = D.chiNhanh, dem = k => cn.filter(k).length;
    const kpi = [
      ['cn', dem(c => c.quanLy), 'Có quản lý theo người', ''],
      ['cn', dem(c => c.trangThai === 'tk_chi_nhanh'), 'Đang dùng tài khoản chi nhánh', ''],
      ['cn', dem(c => c.trucThay.some(t => t.dangHieuLuc)), 'Đang vắng / có người trực', ''],
      ['cn', dem(c => c.canVH), 'Cần quản lý vùng / admin lo', dem(c => c.canVH) ? 'do' : ''],
      ['nv', (D.nhanVien || []).filter(n => n.dangLam).length, 'Nhân viên đang làm', '']
    ];
    $('mnsKpi').innerHTML = kpi.map(k => `<button type="button" class="${k[3]}" data-tab="${k[0]}"><b>${k[1]}</b><span>${k[2]}</span></button>`).join('');
    const h = D.hrm || {};
    const tabs = [['cn', '🏠 Chi nhánh'], ['nv', '👤 Nhân viên'], ['vung', '🗺️ Vùng &amp; phòng ban'], ['ls', '🕘 Lịch sử']]
      .concat(h.tk || h.cq || h.pq ? [['tk', '🔑 Tài khoản']] : []).concat(h.nhanVien || h.pq || (h.admin && h.phieuCho) ? [['duyet', '📝 Chờ duyệt' + (h.phieuCho ? ' (' + h.phieuCho + ')' : '')]] : [])
      .concat(h.pq || h.admin ? [['hrm', '🧾 Lịch sử HRM']] : []);
    if (!tabs.some(t => t[0] === TAB)) TAB = 'cn';
    $('mnsTabs').innerHTML = tabs.map(t => `<button type="button" data-tab="${t[0]}" class="${TAB === t[0] ? 'on' : ''}">${t[1]}</button>`).join('') +
      ((D.toanChuoi && !D.chiXem) && TAB === 'nv' ? '<button type="button" data-act="nvMoi" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Thêm nhân viên</button>' : '') +
      ((D.toanChuoi && !D.chiXem) && TAB === 'vung' ? '<button type="button" data-act="vungMoi" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Thêm vùng</button><button type="button" data-act="pbMoi">➕ Thêm phòng ban</button>' : '') +
      ((D.toanChuoi && !D.chiXem) && !['ls', 'tk', 'hrm', 'duyet'].includes(TAB) ? '<button type="button" data-act="nhap">📥 Nhập từ Excel</button>' : '') +
      (h.tk && TAB === 'tk' ? '<button type="button" data-act="tkMoi" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Tạo tài khoản</button><button type="button" data-act="tkNhapMail">📥 Nhập mail từ Excel</button>' : '') +
      `<input id="mnsTim" placeholder="🔎 Tìm tên, mã, chi nhánh… (gõ không dấu được)" value="${esc($('mnsTim') ? $('mnsTim').value : '')}">`;
    veNoi();
  }
  const khop = s => !TIM || khongDau(s).includes(TIM);

  function veNoi() {
    const noi = $('mnsNoi');
    if (TAB === 'cn') noi.innerHTML = veCN();
    else if (TAB === 'nv') noi.innerHTML = veNV();
    else if (TAB === 'vung') noi.innerHTML = veVung();
    else if (TAB === 'tk') { noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang tải tài khoản…</div>'; veTK(); }
    else if (TAB === 'hrm') { noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang tải lịch sử…</div>'; veHLS(); }
    else if (TAB === 'duyet') { noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang tải phiếu…</div>'; veDuyet(); }
    else { noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang tải lịch sử…</div>'; veLS(); }
  }

  function veCN() {
    const ds = D.chiNhanh.filter(c => khop(c.ten + ' ' + c.id + ' ' + (c.quanLy ? c.quanLy.hoTen + ' ' + c.quanLy.maNv : '') + ' ' + (c.pho || []).map(p => p.hoTen).join(' ') + ' ' + (c.vung ? c.vung.ten : '')));
    if (!ds.length) return '<div class="mns-trong"><div class="big">🔍</div>Không có chi nhánh khớp.</div>';
    const goiY = D.chiNhanh.every(c => c.trangThai === 'tk_chi_nhanh')
      ? '<div class="mns-goiy">💡 Chưa chi nhánh nào giao quản lý theo người, nên mọi thứ đang chạy y như cũ. Nhanh nhất: bấm <b>📥 Nhập từ Excel</b> để đưa cả danh sách nhân sự vào một lần (xem trước rồi mới lưu). Quản lý <b>chưa có tài khoản riêng vẫn ghi được</b>, tài khoản chi nhánh vẫn dùng như cũ.</div>' : '';
    return goiY + '<div class="mns-luoi">' + ds.map(c => {
      const t = TT[c.trangThai] || TT.tk_chi_nhanh, sua = coCN(c.id);
      const ql = c.quanLy ? `<div class="mns-dong">👤 Quản lý: <b>${esc(c.quanLy.hoTen)}</b> <small>${esc(c.quanLy.maNv)} · từ ${esc(ngayGio(c.quanLy.tuLuc).slice(0, 10))}</small>${c.quanLy.coTaiKhoan ? '' : ' <span class="mns-chip xam">chưa có tài khoản riêng</span>'}</div>`
        : `<div class="mns-dong">👤 Quản lý: <span class="mns-chip ${c.trangThai === 'trong' ? 'do' : 'xam'}">${c.trangThai.startsWith('trong') ? 'Chưa có — đã kết thúc người trước' : 'Chưa giao theo người'}</span></div>`;
      const pho = (c.pho || []).length ? `<div class="mns-dong">🤝 Phó: ${c.pho.map(p => `<span class="mns-chip">${esc(p.hoTen)}${sua ? `<button type="button" data-act="ketThuc" data-id="${p.id}" title="Thôi làm phó" aria-label="Thôi làm phó">✕</button>` : ''}</span>`).join('')}</div>` : '';
      const tkcn = c.taiKhoanChiNhanh.length ? `<div class="mns-dong">🏪 Tài khoản chi nhánh: ${c.taiKhoanChiNhanh.map(x => `<span class="mns-chip xam">${esc(x.username)}</span>`).join('')}<small>giữ nguyên cho quầy / BMBPlayer</small></div>` : '';
      const truc = c.trucThay.map(x => `<span class="mns-chip ${x.vai === 'vang' ? 'cam' : 'xanh'}">${x.vai === 'vang' ? '🏖️ Vắng' : '🧭 ' + esc(x.hoTen)} ${esc(ngayNgan(x.tuLuc))}–${esc(ngayCuoi(x.denLuc))}${x.dangHieuLuc ? '' : ' (sắp tới)'}${sua ? `<button type="button" data-act="ketThuc" data-id="${x.id}" title="Kết thúc sớm" aria-label="Kết thúc sớm">✕</button>` : ''}</span>`).join('');
      const lo = c.canVH ? `<div class="mns-dong" style="color:var(--bad)">⚠️ Đang do <b style="color:var(--bad)">${c.nguoiLo === 'truong_vh' ? 'quản lý vùng ' + esc(c.vung.truongVHTen) : 'admin (quản lý vùng chưa có tài khoản, hoặc chưa gán vùng)'}</b> nhận tin và xác nhận</div>` : '';
      const vung = `<div class="mns-dong">🗺️ ${c.vung ? `<b>${esc(c.vung.ten)}</b>${c.vung.truongVHTen ? ' · quản lý vùng ' + esc(c.vung.truongVHTen) : ' · <span class="mns-chip cam">chưa có quản lý vùng</span>'}` : '<span class="mns-chip xam">Chưa gán vùng</span>'}</div>`;
      const nut = !sua ? '' : `<div class="mns-nut">
          <button type="button" class="btn btn-y btn-sm" data-act="giao" data-cn="${esc(c.id)}">${c.quanLy ? '🔁 Đổi quản lý' : '👤 Giao quản lý'}</button>
          <button type="button" class="btn btn-ghost btn-sm" data-act="pho" data-cn="${esc(c.id)}">🤝 Thêm phó</button>
          ${c.quanLy || c.trangThai.startsWith('trong') ? `<button type="button" class="btn btn-ghost btn-sm" data-act="vang" data-cn="${esc(c.id)}">🧭 Vắng / trực thay</button>` : ''}
          ${c.quanLy ? `<button type="button" class="btn btn-ghost btn-sm" data-act="ketThuc" data-id="${c.quanLy.id}" data-ql="1">⏹ Kết thúc quản lý</button>` : ''}</div>`;
      return `<article class="mns-the" style="--m:${t[0]}"><h4>${esc(c.ten)} <span class="mns-nhan">${t[2]} ${esc(t[1])}</span></h4>${ql}${pho}${truc ? '<div class="mns-dong">' + truc + '</div>' : ''}${lo}${tkcn}${vung}${nut}</article>`;
    }).join('') + '</div>';
  }

  function veNV() {
    const ds = (D.nhanVien || []).filter(n => (HIEN_NGHI || n.dangLam) && khop(n.hoTen + ' ' + n.ma + ' ' + n.username + ' ' + n.maMis + ' ' + (n.maHrm || '') + ' ' + (n.chucDanh || '') + ' ' + (n.phongBan || []).map(p => p.ten).join(' ') + ' ' + (n.pho || []).map(tenCN).join(' ') + ' ' + n.quanLy.map(tenCN).join(' ')));
    const loc = `<label style="display:inline-flex;gap:6px;align-items:center;margin-bottom:10px;font-size:13px"><input type="checkbox" id="mnsHienNghi" ${HIEN_NGHI ? 'checked' : ''}> Hiện cả người đã nghỉ</label>`;
    if (!ds.length) return loc + `<div class="mns-trong"><div class="big">👤</div>${(D.nhanVien || []).length ? 'Không có nhân viên khớp.' : 'Chưa có nhân viên nào.' + ((D.toanChuoi && !D.chiXem) ? '<br><br><button type="button" class="btn btn-y btn-sm" data-act="nvMoi">➕ Thêm nhân viên đầu tiên</button>' : '')}</div>`;
    return loc + `<div class="tblwrap"><table class="mns-bang"><thead><tr><th>Mã</th><th>Họ tên</th><th>Tài khoản</th><th>Đang phụ trách</th><th>Báo cáo cho</th><th>Mã MIS / HRM</th><th></th></tr></thead><tbody>` +
      ds.map(n => `<tr class="${n.dangLam ? '' : 'nghi'}"><td><b>${esc(n.ma)}</b></td><td><b>${esc(n.hoTen)}</b>${n.chucDanh ? `<br><small>${esc(n.chucDanh)}</small>` : ''}${n.dangLam ? '' : `<br><span class="mns-chip do">Đã nghỉ ${esc(ngayGio(n.nghiLuc).slice(0, 10))}</span>`}${n.ghiChu ? `<br><small style="color:var(--txt-mute)">${esc(n.ghiChu)}</small>` : ''}</td>
        <td>${n.username ? `<span class="mns-chip">${esc(n.username)}</span>${n.taiKhoanHoatDong ? '' : '<span class="mns-chip do">đã khoá</span>'}` : '<span class="mns-chip cam">chưa gắn</span>'}</td>
        <td>${n.quanLy.map(id => `<span class="mns-chip xanh">👤 ${esc(tenCN(id))}</span>`).join('')}${(n.pho || []).map(id => `<span class="mns-chip">🤝 phó ${esc(tenCN(id))}</span>`).join('')}${n.trucThay.map(id => `<span class="mns-chip">🧭 ${esc(tenCN(id))}</span>`).join('')}${n.truongVung.map(v => `<span class="mns-chip cam">🗺️ quản lý ${esc(((D.vung || []).find(x => x.ma === v) || {}).ten || v)}</span>`).join('')}${(n.phongBan || []).map(p => `<span class="mns-chip xam">🏢 ${p.dungDau ? 'đứng đầu ' : ''}${esc(p.ten)}</span>`).join('')}</td>
        <td>${(n.baoCaoCho || []).map(esc).join(', ')}</td><td>${[n.maMis && 'MIS ' + n.maMis, n.maHrm && 'HRM ' + n.maHrm].filter(Boolean).map(esc).join('<br>')}</td>
        <td style="white-space:nowrap">${(D.toanChuoi && !D.chiXem) && n.dangLam ? `<button type="button" class="btn btn-ghost btn-sm" data-act="nvSua" data-ma="${esc(n.ma)}">✏️ Sửa</button> <button type="button" class="btn btn-bad btn-sm" data-act="nvNghi" data-ma="${esc(n.ma)}">🚪 Nghỉ việc</button>` : ''}</td></tr>`).join('') +
      '</tbody></table></div>';
  }

  function veVung() {
    const mau = ['#7C3AED', '#0D9488', '#DB2777', '#2563EB', '#C2610C'];
    const ds = (D.vung || []).filter(v => khop(v.ten + ' ' + v.ma + ' ' + v.truongVHTen + ' ' + v.chiNhanh.map(tenCN).join(' ')));
    const pb = (D.phongBan || []).filter(p => khop(p.ten + ' ' + p.ma + ' ' + p.truongTen + ' ' + p.thanhVien.map(t => t.hoTen).join(' ')));
    const chua = D.chiNhanh.filter(c => !c.vung).length;
    const goiY = `<div class="mns-goiy">🗺️ Quản lý vùng <b>xem được</b> sự cố, đánh giá của cả vùng; khi chi nhánh vắng quản lý mà không có phó hay người trực thì quản lý vùng nhận tin và xác nhận thay. ${chua ? '<b>' + chua + '</b> chi nhánh chưa gán vùng, lúc đó tin về admin.' : 'Mọi chi nhánh đã có vùng.'}</div>`;
    const theVung = ds.map((v, i) => `<article class="mns-the" style="--m:${mau[i % 5]}">
      <h4>🗺️ ${esc(v.ten)} <span class="mns-nhan">${v.chiNhanh.length} chi nhánh</span></h4>
      <div class="mns-dong">🧑‍💼 Quản lý vùng: ${v.truongVHTen ? '<b>' + esc(v.truongVHTen) + '</b>' : '<span class="mns-chip cam">chưa có</span>'}</div>
      <div class="mns-dong">🏠 ${v.chiNhanh.length ? v.chiNhanh.map(id => `<span class="mns-chip">${esc(tenCN(id))}</span>`).join('') : '<span class="mns-chip xam">chưa có chi nhánh</span>'}</div>
      ${(D.toanChuoi && !D.chiXem) ? `<div class="mns-nut"><button type="button" class="btn btn-ghost btn-sm" data-act="vungSua" data-ma="${esc(v.ma)}">✏️ Sửa vùng</button></div>` : ''}</article>`).join('');
    const thePB = pb.map((p, i) => `<article class="mns-the" style="--m:${mau[(i + 2) % 5]}">
      <h4>🏢 ${esc(p.ten)} <span class="mns-nhan">${p.thanhVien.length + (p.truong ? 1 : 0)} người</span></h4>
      <div class="mns-dong">🧑‍💼 Đứng đầu: ${p.truongTen ? '<b>' + esc(p.truongTen) + '</b>' : '<span class="mns-chip xam">chưa ghi</span>'}</div>
      <div class="mns-dong">${p.thanhVien.map(t => `<span class="mns-chip">${esc(t.hoTen)}</span>`).join('')}</div>
      ${(D.toanChuoi && !D.chiXem) ? `<div class="mns-nut"><button type="button" class="btn btn-ghost btn-sm" data-act="pbSua" data-ma="${esc(p.ma)}">✏️ Sửa</button></div>` : ''}</article>`).join('');
    return goiY + (theVung ? '<div class="mns-luoi">' + theVung + '</div>' : `<div class="mns-trong"><div class="big">🗺️</div>${(D.vung || []).length ? 'Không có vùng khớp.' : 'Chưa có vùng nào.'}</div>`) +
      (thePB ? '<h3 style="margin:18px 0 10px;font:800 17px/1.2 \'Baloo 2\',sans-serif">🏢 Phòng ban</h3><div class="mns-luoi">' + thePB + '</div>' : '');
  }

  async function veLS() {
    try {
      if (!LS) LS = (await goi('ns_lich_su')).data;
      if (TAB !== 'ls') return;
      const ds = LS.filter(r => khop(r.hoTen + ' ' + r.maNv + ' ' + r.chiNhanh + ' ' + r.vaiTen + ' ' + r.lyDo + ' ' + r.lyDoKetThuc));
      $('mnsNoi').innerHTML = ds.length ? '<div class="mns-ls">' + ds.map(r => `<div style="--m:${r.vai === 'quan_ly' ? '#15803D' : r.vai === 'vang' ? '#C2610C' : '#0D9488'}">
        <b>${esc(r.chiNhanh)}</b> · ${esc(r.vaiTen)} · <b>${esc(r.hoTen)}</b> <small>(${esc(r.maNv)})</small><br>
        <small>Từ ${esc(ngayGio(r.tuLuc))}${r.denLuc ? ' đến ' + esc(ngayGio(r.denLuc)) : ''} · giao bởi ${esc(r.taoBoi)}${r.lyDo ? ' · ' + esc(r.lyDo) : ''}</small>
        ${r.ketThucLuc ? `<br><small style="color:var(--bad)">⏹ Kết thúc ${esc(ngayGio(r.ketThucLuc))} bởi ${esc(r.ketThucBoi)}${r.lyDoKetThuc ? ': ' + esc(r.lyDoKetThuc) : ''}</small>` : ''}</div>`).join('') + '</div>'
        : '<div class="mns-trong"><div class="big">🕘</div>Chưa có phân công nào.</div>';
    } catch (e) { $('mnsNoi').innerHTML = '<div class="mns-trong"><div class="big">📡</div>' + esc(loiTxt(e)) + '</div>'; }
  }

  /* ───────── lớp phủ (Back của điện thoại đóng lớp trên cùng) ───────── */
  function moLop(tieuDe, than) {
    const d = document.createElement('div');
    d.className = 'mns-lop';
    d.innerHTML = `<div class="mns-tam" role="dialog" aria-modal="true" aria-label="${esc(tieuDe)}"><div class="mns-dau"><h4>${esc(tieuDe)}</h4><button type="button" data-dong aria-label="Đóng">✕</button></div><div class="mns-than">${than}</div></div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-dong]')) dongLop(); });
    d.addEventListener('input', e => { const o = e.target.closest('[data-loc]'); if (o) locDS(d, o); const p = e.target.closest('[data-locsel]'); if (p) locSel(d, p); });
    document.body.appendChild(d); LOP.push(d); C.moModalCoBack(); document.body.style.overflow = 'hidden';
    return d;
  }
  function dongLop(tuBack) {
    const d = LOP.pop(); if (!d) return false;
    d.remove(); if (!tuBack) C.dongModalCoBack();
    if (!LOP.length) document.body.style.overflow = '';
    return true;
  }
  function locDS(d, o) {
    const q = khongDau(o.value);
    d.querySelectorAll('#' + o.dataset.loc + ' label').forEach(l => { l.style.display = !q || khongDau(l.textContent).includes(q) ? '' : 'none'; });
  }
  /** Danh sách chọn 1 nhân viên (radio) có ô tìm. */
  function dsNV(id, loai, boMa, canTK) {
    const ds = (D.nhanVien || []).filter(n => n.dangLam && (n.username || !canTK) && !(n.username && n.username === D.toi) && !(boMa || []).includes(n.ma));
    if (!ds.length) return '<div class="mns-bao">Chưa có nhân viên phù hợp' + (canTK ? ' (người trực thay phải có tài khoản đăng nhập)' : '') + '. Vào tab <b>Nhân viên</b> để thêm trước.</div>';
    return `<input data-loc="${id}" placeholder="🔎 Gõ tên hoặc mã để lọc">
      <div class="mns-ds" id="${id}" style="margin-top:6px">${ds.map(n => `<label><input type="radio" name="${loai}" value="${esc(n.ma)}"> ${esc(n.hoTen)} <small>${esc(n.ma)} · ${n.username ? esc(n.username) : 'chưa có tài khoản'}${n.quanLy.length ? ' · đang quản ' + n.quanLy.map(tenCN).map(esc).join(', ') : ''}</small></label>`).join('')}</div>`;
  }
  /** Ô chọn (select) có ô tìm: gõ không dấu để lọc, giữ mục đang chọn. ds: [[giá trị, chữ]] */
  function oChon(id, ds, chon, thuocTinh) {
    return `<input data-locsel="${id}" placeholder="🔎 Gõ để lọc" autocomplete="off" style="margin-bottom:4px"><select id="${id}" ${thuocTinh || ''}>${ds.map(o => `<option value="${esc(o[0])}" ${o[0] === chon ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  }
  function locSel(d, o) {
    const sel = d.querySelector('#' + o.dataset.locsel), q = khongDau(o.value);
    if (!sel._ds) sel._ds = [...sel.options].map(x => [x.value, x.textContent]);
    const cu = sel.value;
    sel.innerHTML = sel._ds.filter(x => !q || x[0] === cu || !x[0] || khongDau(x[1]).includes(q)).map(x => `<option value="${esc(x[0])}" ${x[0] === cu ? 'selected' : ''}>${esc(x[1])}</option>`).join('');
  }
  const giaTriRadio = (d, ten) => { const x = d.querySelector('input[name="' + ten + '"]:checked'); return x ? x.value : ''; };
  /** Nhân viên HRM vừa gửi phiếu: đóng mọi lớp, báo, mở tab Chờ duyệt. */
  async function daGuiPhieu() {
    while (dongLop()) { /* đóng hết */ }
    C.toast('Đã gửi phiếu, chờ trưởng phòng HRM duyệt. Duyệt xong máy làm tiếp và báo bạn qua Telegram.', 'ok');
    PH = null; TK = null; TAB = 'duyet'; try { D = await goi('ns_tong_quan'); } catch (x) { /* giữ dữ liệu cũ */ } ve();
  }
  async function chay(nut, fn) {
    if (nut.disabled) return;
    nut.disabled = true;
    try { await fn(); } catch (e) { if (e.choDuyet) return daGuiPhieu(); C.toast(loiTxt(e), 'bad'); } finally { nut.disabled = false; }
  }

  /* ───────── giao quản lý ───────── */
  function moGiao(cnId) {
    const c = D.chiNhanh.find(x => x.id === cnId);
    const d = moLop((c.quanLy ? '🔁 Đổi quản lý · ' : '👤 Giao quản lý · ') + c.ten, `
      ${c.quanLy ? `<div class="mns-bao">Đang do <b>${esc(c.quanLy.hoTen)}</b> quản lý. Mỗi chi nhánh chỉ có 1 quản lý: giao người mới thì người cũ <b>kết thúc cùng lúc</b> (phiếu thanh toán dở người cũ vẫn tự bổ sung được).</div>` : ''}
      <label>Chọn người quản lý</label>${dsNV('mnsDsGiao', 'mnsNv', c.quanLy ? [c.quanLy.maNv] : [])}
      <label for="mnsTuGiao">Nhận từ ngày</label><input type="date" id="mnsTuGiao" value="${homNay()}" max="${homNay()}">
      <small style="color:var(--txt-mute);display:block;margin-top:4px">Đã nhận từ trước thì chọn đúng ngày nhận, để số liệu theo người quản lý tính cho đúng.</small>
      <label for="mnsLyDo">Ghi chú (không bắt buộc)</label><input id="mnsLyDo" maxlength="200" placeholder="vd: Nhận chi nhánh từ ngày 20/12">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuGiao">Giao quản lý</button></div>`);
    d.querySelector('#mnsLuuGiao').onclick = e => chay(e.currentTarget, async () => {
      const maNv = giaTriRadio(d, 'mnsNv');
      if (!maNv) return C.toast('Chọn một người trước đã nhé.', 'bad');
      const body = { chiNhanhId: cnId, maNv, tu: d.querySelector('#mnsTuGiao').value, lyDo: d.querySelector('#mnsLyDo').value };
      let j;
      try { j = await goi('ns_giao_ql', body); }
      catch (err) {
        if (err.message !== 'DA_CO_QUAN_LY') throw err;
        const cu = err.j.quanLy || {}, moi = nvCua(maNv) || {};
        if (!confirm('Chi nhánh ' + c.ten + ' đang do ' + (cu.hoTen || 'người khác') + ' quản lý.\n\nThay ' + (cu.hoTen || 'người đó') + ' bằng ' + (moi.hoTen || maNv) + '?\nNgười cũ kết thúc từ ngày người mới nhận.')) return;
        j = await goi('ns_giao_ql', Object.assign(body, { thayThe: true }));
      }
      dongLop();
      C.toast('Đã giao ' + c.ten + ' cho ' + ((nvCua(maNv) || {}).hoTen || maNv) + '.', 'ok');
      if (j.quyenTTCu && j.quyenTTCu.length) setTimeout(() => C.toast('Người cũ còn ' + j.quyenTTCu.length + ' quyền Thanh toán ở chi nhánh này — đã nhắn kế toán trưởng điều chỉnh.', 'ok'), 1800);
      await tai();
    });
  }

  /* ───────── phó quản lý ───────── */
  function moPho(cnId) {
    const c = D.chiNhanh.find(x => x.id === cnId);
    const d = moLop('🤝 Thêm phó quản lý · ' + c.ten, `
      <div class="mns-goiy">Phó <b>xem, báo và xác nhận sự cố</b> của chi nhánh lâu dài (không Thanh toán, không duyệt đặt phòng). Quản lý vẫn chỉ có 1 người.</div>
      <label>Chọn người</label>${dsNV('mnsDsPho', 'mnsPho', (c.quanLy ? [c.quanLy.maNv] : []).concat((c.pho || []).map(p => p.maNv)))}
      <label for="mnsTuPho">Từ ngày</label><input type="date" id="mnsTuPho" value="${homNay()}" max="${homNay()}">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuPho">Thêm phó</button></div>`);
    d.querySelector('#mnsLuuPho').onclick = e => chay(e.currentTarget, async () => {
      const maNv = giaTriRadio(d, 'mnsPho');
      if (!maNv) return C.toast('Chọn một người trước đã nhé.', 'bad');
      await goi('ns_giao_pho', { chiNhanhId: cnId, maNv, tu: d.querySelector('#mnsTuPho').value });
      dongLop(); C.toast('Đã thêm phó quản lý ' + c.ten + '.', 'ok'); await tai();
    });
  }

  /* ───────── vắng / trực thay ───────── */
  function moVang(cnId) {
    const c = D.chiNhanh.find(x => x.id === cnId);
    const coVH = c.vung && c.vung.truongVHTen;
    const d = moLop('🧭 Vắng / trực thay · ' + c.ten, `
      <div class="mns-goiy">Người trực thay chỉ được <b>xem, báo và xác nhận sự cố</b> của chi nhánh (không Thanh toán, không đặt phòng). Hết hạn tự thu quyền. Tối đa ${D.toiDaNgayTruc} ngày.</div>
      <div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div><label for="mnsTu">Từ ngày</label><input type="date" id="mnsTu" value="${homNay()}"></div>
        <div><label for="mnsDen">Đến hết ngày</label><input type="date" id="mnsDen" value="${homNay(1)}"></div></div>
      <label>Ai lo chi nhánh trong thời gian này?</label>
      <div class="mns-chon"><label><input type="radio" name="mnsKieu" value="truc" checked> 🧭 Có người trực thay</label>
        ${c.quanLy ? `<label><input type="radio" name="mnsKieu" value="vh"> 🏖️ Không ai trực — ${(c.pho || []).length ? 'phó ' + esc(c.pho[0].hoTen) : coVH ? 'quản lý vùng ' + esc(c.vung.truongVHTen) : 'admin (chưa có quản lý vùng)'} lo</label>` : ''}</div>
      <div id="mnsKhungTruc"><label>Người trực thay</label>${dsNV('mnsDsTruc', 'mnsTruc', c.quanLy ? [c.quanLy.maNv] : [], true)}</div>
      <label for="mnsLyDoV">Lý do (không bắt buộc)</label><input id="mnsLyDoV" maxlength="200" placeholder="vd: Nghỉ phép">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuVang">Lưu</button></div>`);
    d.addEventListener('change', e => { if (e.target.name === 'mnsKieu') d.querySelector('#mnsKhungTruc').style.display = e.target.value === 'truc' ? '' : 'none'; });
    d.querySelector('#mnsLuuVang').onclick = e => chay(e.currentTarget, async () => {
      const kieu = giaTriRadio(d, 'mnsKieu'), truc = giaTriRadio(d, 'mnsTruc');
      if (kieu === 'truc' && !truc) return C.toast('Chọn người trực thay.', 'bad');
      await goi('ns_vang', { chiNhanhId: cnId, tu: d.querySelector('#mnsTu').value, den: d.querySelector('#mnsDen').value, maNvTruc: kieu === 'truc' ? truc : '', lyDo: d.querySelector('#mnsLyDoV').value });
      dongLop(); C.toast('Đã lưu lịch ' + (kieu === 'truc' ? 'trực thay' : 'vắng') + ' cho ' + c.ten + '.', 'ok'); await tai();
    });
  }

  /* ───────── kết thúc phân công ───────── */
  function moKetThuc(id, laQL) {
    const d = moLop(laQL ? '⏹ Kết thúc quản lý' : '⏹ Kết thúc sớm', `
      ${laQL ? '<div class="mns-bao">Kết thúc mà chưa giao người mới thì chi nhánh <b>tạm không có quản lý</b>: phó hoặc quản lý vùng (chưa có vùng → admin) nhận tin và xác nhận. Muốn chuyển thẳng sang người mới thì dùng <b>Đổi quản lý</b>.</div>' : ''}
      <label for="mnsLyDoK">Lý do <span style="color:var(--bad)">*</span></label><input id="mnsLyDoK" maxlength="200" placeholder="vd: Chuyển công tác">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-bad" id="mnsLuuKT">Kết thúc</button></div>`);
    d.querySelector('#mnsLuuKT').onclick = e => chay(e.currentTarget, async () => {
      const lyDo = d.querySelector('#mnsLyDoK').value.trim();
      if (!lyDo) return C.toast('Nhập lý do.', 'bad');
      await goi('ns_ket_thuc', { id, lyDo }); dongLop(); C.toast('Đã kết thúc.', 'ok'); await tai();
    });
  }

  /* ───────── nhân viên ───────── */
  function moNV(ma) {
    const n = ma ? nvCua(ma) : null;
    const tks = (D.taiKhoanGanDuoc || []).slice();
    const vaiTen = { nghiepvu: 'Cá nhân', giamsat: 'Giám sát', kythuat: 'Kỹ thuật', kythuat_mang: 'Kỹ thuật mạng' };
    const d = moLop(n ? '✏️ Sửa nhân viên ' + n.ma : '➕ Thêm nhân viên', `
      ${n ? `<div class="mns-goiy">Mã <b>${esc(n.ma)}</b> giữ cố định, không đổi, không cấp lại cho người khác.</div>` : '<div class="mns-goiy">Mã nhân viên (NS0001…) do máy tự cấp, không gắn chi nhánh. Chỉ lưu họ tên, chức danh, mã MIS / HRM, ghi chú. Không nhập SĐT, CCCD, năm sinh ở đây.</div>'}
      <label for="mnsHoTen">Họ tên <span style="color:var(--bad)">*</span></label><input id="mnsHoTen" maxlength="80" value="${esc(n ? n.hoTen : '')}">
      <label for="mnsChucDanh">Chức danh</label><input id="mnsChucDanh" maxlength="80" value="${esc(n ? n.chucDanh || '' : '')}" placeholder="vd: Quản lý chi nhánh">
      <label for="mnsGioiTinh">Giới tính (để vẽ hình người trên sơ đồ Điều hành)</label>
      <select id="mnsGioiTinh">${[['', '— Chưa ghi —'], ['nam', 'Nam'], ['nu', 'Nữ']].map(o => `<option value="${o[0]}" ${o[0] === (n ? n.gioiTinh || '' : '') ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
      <label for="mnsTk">Tài khoản đăng nhập (có thể gắn sau)</label>
      ${oChon('mnsTk', [['', '— Chưa gắn —']].concat(n && n.username ? [[n.username, n.username + ' (đang gắn)']] : [], tks.map(t => [t.username, t.username + ' · ' + (t.hoTen || '') + ' · ' + (vaiTen[t.vaiTro] || t.vaiTro)])), n ? n.username : '')}
      <small style="color:var(--txt-mute);display:block;margin-top:4px">Tạo tài khoản vai <b>Tài khoản cá nhân</b> ở Cài đặt → Tài khoản trước. Tài khoản chi nhánh / quầy / quản trị không gắn được.</small>
      <label for="mnsMis">Mã nhân viên bên MIS (nếu có)</label><input id="mnsMis" maxlength="30" value="${esc(n ? n.maMis : '')}">
      <label for="mnsHrm">Mã nhân viên bên iPOS HRM (nếu có)</label><input id="mnsHrm" maxlength="30" value="${esc(n ? n.maHrm || '' : '')}">
      <label for="mnsGhiChu">Ghi chú</label><input id="mnsGhiChu" maxlength="200" value="${esc(n ? n.ghiChu : '')}" placeholder="vd: Quản lý vùng Thủ Đức">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuNV">${n ? 'Lưu' : 'Thêm'}</button></div>`);
    d.querySelector('#mnsLuuNV').onclick = e => chay(e.currentTarget, async () => {
      const hoTen = d.querySelector('#mnsHoTen').value.trim();
      if (!hoTen) return C.toast('Nhập họ tên.', 'bad');
      const j = await goi('ns_nv_luu', { ma: n ? n.ma : '', hoTen, username: d.querySelector('#mnsTk').value, maMis: d.querySelector('#mnsMis').value, maHrm: d.querySelector('#mnsHrm').value, chucDanh: d.querySelector('#mnsChucDanh').value, gioiTinh: d.querySelector('#mnsGioiTinh').value, ghiChu: d.querySelector('#mnsGhiChu').value });
      dongLop(); C.toast((n ? 'Đã lưu ' : 'Đã thêm ') + j.ma + '.', 'ok'); await tai();
    });
  }
  function moNghi(ma) {
    const n = nvCua(ma);
    const d = moLop('🚪 Nghỉ việc · ' + n.hoTen, `
      <div class="mns-bao">Mọi phân công của <b>${esc(n.hoTen)}</b> kết thúc ngay${n.truongVung.length ? ', bỏ vị trí quản lý vùng' : ''}. Tên vẫn giữ trong lịch sử. ${n.quanLy.length ? 'Chi nhánh đang quản (' + n.quanLy.map(tenCN).map(esc).join(', ') + ') sẽ tạm không có quản lý → nhớ giao người mới.' : ''}</div>
      <label for="mnsLyDoN">Lý do <span style="color:var(--bad)">*</span></label><input id="mnsLyDoN" maxlength="200" placeholder="vd: Thôi việc từ 20/12">
      ${n.username ? `<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="mnsKhoa" checked> Khoá đăng nhập tài khoản <b>${esc(n.username)}</b> + gỡ Telegram (mở lại được ở Tài khoản)</label>` : ''}
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-bad" id="mnsLuuNghi">Xác nhận nghỉ việc</button></div>`);
    d.querySelector('#mnsLuuNghi').onclick = e => chay(e.currentTarget, async () => {
      const lyDo = d.querySelector('#mnsLyDoN').value.trim();
      if (!lyDo) return C.toast('Nhập lý do.', 'bad');
      const k = d.querySelector('#mnsKhoa');
      const j = await goi('ns_nv_nghi', { ma, lyDo, khoaTaiKhoan: k ? k.checked : false });
      dongLop();
      C.toast('Đã ghi nhận nghỉ việc' + (j.khoaTaiKhoan ? ', đã khoá tài khoản' : '') + (j.choAdmin ? '. Tài khoản này do admin quản nên đã báo admin khoá' : '') + '.', 'ok');
      if (j.phieuDo && j.phieuDo.length) setTimeout(() => C.toast('Còn ' + j.phieuDo.length + ' phiếu thanh toán dở (' + j.phieuDo.map(p => p.ma).join(', ') + ') — đã nhắn kế toán trưởng.', 'ok'), 1800);
      await tai();
    });
  }

  /* ───────── vùng ───────── */
  const nguoiDungDau = () => (D.nhanVien || []).filter(n => n.dangLam && !(n.username && n.username === D.toi));
  const mucNV = ds => [['', '— Chưa có —']].concat(ds.map(n => [n.ma, n.hoTen + ' · ' + n.ma + (n.chucDanh ? ' · ' + n.chucDanh : '')]));
  function moPB(ma) {
    const p = ma ? (D.phongBan || []).find(x => x.ma === ma) : null, tv = p ? p.thanhVien.map(t => t.ma) : [];
    const d = moLop(p ? '✏️ Sửa ' + p.ten : '➕ Thêm phòng ban', `
      <label for="mnsTenPB">Tên phòng ban <span style="color:var(--bad)">*</span></label><input id="mnsTenPB" maxlength="60" value="${esc(p ? p.ten : '')}" placeholder="vd: Phòng Kế toán">
      <label for="mnsTruongPB">Người đứng đầu</label>${oChon('mnsTruongPB', mucNV(nguoiDungDau()), p ? p.truong : '')}
      <label>Thành viên</label><input data-loc="mnsDsTV" placeholder="🔎 Lọc người">
      <div class="mns-ds" id="mnsDsTV" style="margin-top:6px">${(D.nhanVien || []).filter(n => n.dangLam).map(n => `<label><input type="checkbox" value="${esc(n.ma)}" ${tv.includes(n.ma) ? 'checked' : ''}> ${esc(n.hoTen)} <small>${esc(n.ma)}${n.chucDanh ? ' · ' + esc(n.chucDanh) : ''}</small></label>`).join('')}</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuPB">Lưu</button></div>`);
    d.querySelector('#mnsLuuPB').onclick = e => chay(e.currentTarget, async () => {
      const ten = d.querySelector('#mnsTenPB').value.trim();
      if (!ten) return C.toast('Nhập tên phòng ban.', 'bad');
      await goi('ns_don_vi_luu', { ma: p ? p.ma : '', loai: 'phong_ban', ten, truong: d.querySelector('#mnsTruongPB').value, thanhVien: [...d.querySelectorAll('#mnsDsTV input:checked')].map(x => x.value) });
      dongLop(); C.toast('Đã lưu ' + ten + '.', 'ok'); await tai();
    });
  }
  function moVung(ma) {
    const v = ma ? (D.vung || []).find(x => x.ma === ma) : null;
    const vungCua = id => { const x = (D.vung || []).find(y => y.chiNhanh.includes(id)); return x && (!v || x.ma !== v.ma) ? x.ten : ''; };
    const nvs = nguoiDungDau();
    const d = moLop(v ? '✏️ Sửa ' + v.ten : '➕ Thêm vùng', `
      <label for="mnsTenV">Tên vùng <span style="color:var(--bad)">*</span></label><input id="mnsTenV" maxlength="60" value="${esc(v ? v.ten : '')}" placeholder="vd: Vùng TP.HCM 1">
      <label for="mnsTVH">Quản lý vùng</label>
      ${oChon('mnsTVH', mucNV(nvs), v ? v.truongVH : '')}
      <label>Chi nhánh thuộc vùng <small style="color:var(--txt-mute);font-weight:500">(chọn chi nhánh đang ở vùng khác thì chuyển sang vùng này)</small></label>
      <input data-loc="mnsDsCN" placeholder="🔎 Lọc chi nhánh">
      <div class="mns-ds" id="mnsDsCN" style="margin-top:6px">${D.chiNhanh.map(c => `<label><input type="checkbox" value="${esc(c.id)}" ${v && v.chiNhanh.includes(c.id) ? 'checked' : ''}> ${esc(c.ten)}${vungCua(c.id) ? ` <small>· đang ở ${esc(vungCua(c.id))}</small>` : ''}</label>`).join('')}</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuVung">${v ? 'Lưu' : 'Thêm vùng'}</button></div>`);
    d.querySelector('#mnsLuuVung').onclick = e => chay(e.currentTarget, async () => {
      const ten = d.querySelector('#mnsTenV').value.trim();
      if (!ten) return C.toast('Nhập tên vùng.', 'bad');
      const chiNhanh = [...d.querySelectorAll('#mnsDsCN input:checked')].map(x => x.value);
      const j = await goi('ns_vung_luu', { ma: v ? v.ma : '', ten, truongVH: d.querySelector('#mnsTVH').value, chiNhanh });
      dongLop(); C.toast('Đã lưu ' + ten + ' (' + j.ma + ').', 'ok'); await tai();
    });
  }

  /* ───────── nhập danh sách từ Excel ───────── */
  /** Đọc sheet ĐANG HIỆN đầu tiên có cột Chi nhánh + Nhân viên. Sheet ẩn, SĐT, năm sinh, mail… không đọc tới, không gửi đi. */
  function docFileNS(buf) {
    const X = window.XLSX, wb = X.read(buf, { type: 'array', cellStyles: true });
    const an = i => { const m = wb.Workbook && wb.Workbook.Sheets && wb.Workbook.Sheets[i]; return !!(m && m.Hidden); };
    const COT = [['cn', /^(chi nhanh|diem|cua hang)$/], ['ten', /^(nhan vien|ho ten|ho va ten|ten nhan vien)$/], ['bp', /^(bo phan|phong ban|phong)$/], ['cv', /^(chuc vu|chuc danh)$/],
      ['ql', /^(nguoi quan ly|quan ly truc tiep|nguoi quan ly truc tiep)$/], ['vai', /^(vai|vai tro)( tai chi nhanh)?$/], ['maHrm', /^ma (nhan vien )?hrm$/], ['tk', /^tai khoan( dang nhap)?$/]];
    for (let i = 0; i < wb.SheetNames.length; i++) {
      if (an(i)) continue;
      const ws = wb.Sheets[wb.SheetNames[i]];
      if (!ws || !ws['!ref']) continue;
      const v = X.utils.decode_range(ws['!ref']), o = (r, c) => ws[X.utils.encode_cell({ r, c })];
      const chu = x => x == null ? '' : String(x.w != null && x.t !== 's' ? x.w : x.v == null ? '' : x.v).trim();
      let dau = -1, cot = {};
      for (let r = v.s.r; r <= Math.min(v.e.r, v.s.r + 14) && dau < 0; r++) {
        const k = {};
        for (let c = v.s.c; c <= Math.min(v.e.c, 60); c++) { const t = khongDau(chu(o(r, c))).replace(/[^a-z0-9]+/g, ' ').trim(), m = COT.find(x => x[1].test(t)); if (m && k[m[0]] == null) k[m[0]] = c; }
        if (k.cn != null && k.ten != null) { dau = r; cot = k; }
      }
      if (dau < 0) continue;
      const gop = (ws['!merges'] || []).filter(m => m.e.r > m.s.r);
      const lay = (r, k) => {   // ô gộp dọc: lấy chữ của ô trên cùng (riêng tên người thì không)
        if (cot[k] == null) return '';
        const c = cot[k], t = chu(o(r, c));
        if (t || k === 'ten') return t;
        const m = gop.find(g => g.s.c <= c && g.e.c >= c && g.s.r < r && g.e.r >= r);
        return m ? chu(o(m.s.r, m.s.c)) : '';
      };
      const rows = [];
      for (let r = dau + 1; r <= Math.min(v.e.r, dau + 1000); r++) {
        const x = { cn: lay(r, 'cn'), ten: lay(r, 'ten'), bp: lay(r, 'bp'), cv: lay(r, 'cv'), ql: lay(r, 'ql'), vai: lay(r, 'vai'), maHrm: lay(r, 'maHrm'), tk: cot.tk == null ? '' : chu(o(r, cot.tk)) };
        if (!x.ten && !x.cn) continue;
        const oTen = o(r, cot.ten), st = oTen && oTen.s, mau = st && (st.fgColor || (st.fill && st.fill.fgColor)), rgb = mau && String(mau.rgb || '').slice(-6).toUpperCase();
        x.mau = !!(rgb && rgb !== 'FFFFFF' && rgb !== '000000');
        rows.push(x);
      }
      return { sheet: wb.SheetNames[i], rows };
    }
    return null;
  }
  function moNhap() {
    const N = { rows: null, chon: { cn: {}, vai: {}, nguoi: {} }, kh: null, ten: '' };
    const d = moLop('📥 Nhập danh sách nhân sự từ Excel', `
      <div class="mns-goiy">Bước 1 chọn file, bước 2 xem trước và chọn chỗ chưa rõ, bước 3 bấm Lưu. <b>Chưa bấm Lưu thì chưa ghi gì.</b> Chỉ lấy cột Chi nhánh, Nhân viên, Bộ phận, Chức vụ, Người quản lý (thêm Vai, Mã HRM, Tài khoản nếu có). Số điện thoại, năm sinh, mail không gửi lên máy chủ.</div>
      <label class="mns-tha" id="mnsTha"><div class="big">📄</div><b id="mnsTenFile">Bấm để chọn file Excel</b><br><small>hoặc kéo thả file vào đây (.xlsx)</small><input type="file" id="mnsFile" accept=".xlsx,.xls" style="display:none"></label>
      <div id="mnsKeHoach"></div>`);
    const noi = d.querySelector('#mnsKeHoach');
    const doc = async f => {
      if (!f) return;
      noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang đọc file…</div>';
      try {
        await C.napXLSX();
        const kq = docFileNS(new Uint8Array(await f.arrayBuffer()));
        if (!kq || !kq.rows.length) { noi.innerHTML = '<div class="mns-bao">Không thấy bảng có cột <b>Chi nhánh</b> và <b>Nhân viên</b> trong các sheet đang hiện.</div>'; return; }
        N.rows = kq.rows; N.chon = { cn: {}, vai: {}, nguoi: {} };
        d.querySelector('#mnsTenFile').textContent = f.name + ' · sheet ' + kq.sheet + ' · ' + kq.rows.length + ' dòng';
        await xem();
      } catch (e) { noi.innerHTML = '<div class="mns-bao">' + esc(e.j ? loiTxt(e) : 'Không đọc được file này. Lưu lại dạng .xlsx rồi thử lại.') + '</div>'; }
    };
    const tha = d.querySelector('#mnsTha');
    d.querySelector('#mnsFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; doc(f); };
    tha.addEventListener('dragover', e => { e.preventDefault(); tha.classList.add('keo'); });
    tha.addEventListener('dragleave', () => tha.classList.remove('keo'));
    tha.addEventListener('drop', e => { e.preventDefault(); tha.classList.remove('keo'); doc(e.dataTransfer.files[0]); });
    const tuNgay = () => { const o = d.querySelector('#mnsTuNhap'); return o ? o.value : homNay(); };
    async function xem() { N.kh = await goi('ns_nhap', { rows: N.rows, chon: N.chon, tu: N.tu || homNay() }); veKH(); }

    function veKH() {
      const k = N.kh, muc = (ten, ds, mo) => ds.length ? `<details class="mns-ct" ${mo ? 'open' : ''}><summary>${ten} (${ds.length})</summary><ul>${ds.map(x => '<li>' + x + '</li>').join('')}</ul></details>` : '';
      const vai = { quan_ly: 'quản lý', pho: 'phó', thanh_vien: 'thành viên' };
      const dsCN = [['', '— Chọn chi nhánh trong app —'], ['bo', '✕ Không nhập điểm này']].concat(D.chiNhanh.map(c => [c.id, c.ten]));
      const o = k.canChon.map((c, i) => {
        const id = 'mnsC' + i, ts = `data-loai="${c.loai}" data-khoa="${esc(c.khoa)}"`;
        if (c.loai === 'cn') return `<div class="o"><div>🏠 File ghi <b>${esc(c.ten)}</b>, trong app là chi nhánh nào?${!c.chon && c.goiY ? ' <span class="mns-chip cam">máy gợi ý theo địa chỉ</span>' : ''}</div><div>${oChon(id, dsCN, c.chon || c.goiY, ts)}</div></div>`;
        if (c.loai === 'vai') return `<div class="o"><div>👥 <b>${esc(c.chiNhanh)}</b>: ${esc(c.ten)} là</div><div><select id="${id}" ${ts}>${[['', '— Chọn vai —'], ['quan_ly', '👤 Quản lý'], ['pho', '🤝 Phó quản lý'], ['bo', '✕ Đang bàn giao, không nhập']].map(x => `<option value="${x[0]}" ${x[0] === (c.chon || c.goiY) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></div></div>`;
        return `<div class="o"><div>👤 Có nhiều người tên <b>${esc(c.ten)}</b>, đây là ai?</div><div>${oChon(id, [['', '— Chọn —']].concat(c.ds.map(x => [x.gt, x.ten])), c.chon, ts)}</div></div>`;
      }).join('');
      const kl = k.khopQuanLy;
      noi.innerHTML = `
        <div class="mns-kq">${[[k.nhanVienMoi.length, 'người mới', '#15803D,#0D9488'], [k.nhanVienSua.length, 'người cập nhật', '#2563EB,#7C3AED'], [k.them.length, 'phân công mới', '#7C3AED,#DB2777'], [k.ketThuc.length, 'phân công kết thúc', '#C2610C,#DC3B40'], [k.vung.length, 'vùng', '#0D9488,#2563EB']]
          .map(x => `<div style="--a:${x[2].split(',')[0]};--b:${x[2].split(',')[1]}"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
        ${o ? `<div class="mns-canchon"><b>${k.conThieu ? '✋ Còn ' + k.conThieu + ' chỗ cần chọn' : '✅ Đã chọn đủ'}</b><div style="font-size:12.5px;color:var(--txt-mute);margin:2px 0 6px">Ô có sẵn là máy gợi ý, xem lại cho đúng rồi bấm Áp dụng.</div>${o}<div class="mns-cuoi"><button type="button" class="btn btn-y btn-sm" id="mnsApDung">Áp dụng lựa chọn</button></div></div>` : ''}
        <div class="mns-goiy" style="margin-top:10px">Cột “Người quản lý” trong file khớp sơ đồ <b>${kl.khop}/${kl.tong}</b> dòng.</div>
        ${muc('🔒 Cần admin làm (không lưu được tới khi bỏ khỏi file hoặc nhờ admin nhập)', (k.choAdmin || []).map(x => '<b>' + esc(x.ten) + '</b>: ' + esc(x.lyDo)), true)}
        ${muc('⚠️ Cần để ý', k.canhBao.map(esc).concat(k.trongQL.map(t => '<b>' + esc(t) + '</b>: file không ghi quản lý')), true)}
        ${muc('🔀 Người quản lý trong file khác sơ đồ', kl.lech.map(x => `<b>${esc(x.ten)}</b>: file ghi ${esc(x.file)}, sơ đồ ra ${esc(x.soDo)}`))}
        ${muc('🗺️ Vùng', k.vung.map(v => `<b>${esc(v.ten)}</b>${v.moi ? ' (mới)' : ''} · quản lý vùng ${esc(v.truong)} · ${v.chiNhanh.length} chi nhánh: ${v.chiNhanh.map(c => esc(c.ten)).join(', ')}`))}
        ${muc('➕ Người mới', k.nhanVienMoi.map(n => `<b>${esc(n.ten)}</b> · ${esc(n.ma)}${n.chucDanh ? ' · ' + esc(n.chucDanh) : ''}${n.username ? ' · tự gắn tài khoản <b>' + esc(n.username) + '</b>' : ''}${n.maMis ? ' · MIS ' + esc(n.maMis) : ''}`))}
        ${muc('✏️ Người cập nhật', k.nhanVienSua.map(n => `<b>${esc(n.ten)}</b>: ${esc(n.doi.join('; '))}`))}
        ${muc('👤 Phân công mới', k.them.map(t => `<b>${esc(t.ten)}</b> · ${esc(vai[t.vai])} ${esc(t.tenDonVi)}`))}
        ${muc('⏹ Phân công kết thúc', k.ketThuc.map(t => `<b>${esc(t.ten)}</b> · ${esc(vai[t.vai])} ${esc(t.tenDonVi)} · ${esc(t.lyDo)}`), true)}
        ${muc('🔁 Chi nhánh đổi vùng', k.doiVung.map(t => `<b>${esc(t.ten)}</b> sang ${esc(t.vung)}`), true)}
        ${muc('🙈 Có trong app nhưng không có trong file (không tự cho nghỉ)', k.vangMat.map(n => `${esc(n.ten)} · ${esc(n.ma)}`))}
        ${muc('🏠 Chi nhánh trong app không có trong file', k.cnVangMat.map(esc))}
        <label for="mnsTuNhap">Áp dụng từ ngày</label><input type="date" id="mnsTuNhap" value="${esc(N.tu || homNay())}" max="${homNay()}">
        <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Để sau</button><button type="button" class="btn btn-y" id="mnsLuuNhap" ${k.conThieu || !k.coViec ? 'disabled' : ''}>${k.conThieu ? 'Chọn đủ rồi mới lưu được' : k.coViec ? 'Lưu vào hệ thống' : 'Không có gì thay đổi'}</button></div>`;
      const ap = noi.querySelector('#mnsApDung');
      if (ap) ap.onclick = e => chay(e.currentTarget, async () => { noi.querySelectorAll('select[data-loai]').forEach(x => { N.chon[x.dataset.loai][x.dataset.khoa] = x.value; }); await xem(); });
      noi.querySelector('#mnsTuNhap').onchange = async e => { N.tu = e.target.value; try { await xem(); } catch (x) { C.toast(loiTxt(x), 'bad'); } };
      noi.querySelector('#mnsLuuNhap').onclick = e => chay(e.currentTarget, async () => {
        try { await goi('ns_nhap', { rows: N.rows, chon: N.chon, tu: tuNgay(), vanTay: k.vanTay, luu: true }); }
        catch (x) { if (x.choDuyet) throw x; if (x.message === 'DA_DOI') { C.toast(loiTxt(x), 'bad'); return xem(); } throw x; }
        dongLop(); C.toast('Đã nhập danh sách nhân sự.', 'ok'); await tai();
      });
    }
  }

  /* ───────── Tài khoản HRM (28/12/2026): chỉ tài khoản thường; "Admin quản" chỉ xem ───────── */
  const VAI_TEN = { nghiepvu: 'Tài khoản cá nhân', kythuat: 'Kỹ thuật', kythuat_mang: 'Kỹ thuật mạng', manager: 'Tài khoản chi nhánh', admin: 'Quản trị', giamsat: 'Giám sát chất lượng' };
  const tkCua = u => (TK.data || []).find(r => r.taiKhoan === u);
  async function veTK() {
    try {
      if (!TK) TK = await goi('hrm_tk_list');
      if (TAB !== 'tk') return;
      const co = TK.co || {};
      // 29/12/2026 (anh chốt): chỉ hiện tài khoản người này làm được gì đó; tài khoản admin quản ẩn đi, bấm mới hiện.
      const lamDuoc = r => !r.adminQuan || r.datLaiMk;
      const an = TK.data.filter(r => !lamDuoc(r)).length;
      const ds = TK.data.filter(r => (HIEN_AQ || lamDuoc(r)) && khop(r.hoTen + ' ' + r.taiKhoan + ' ' + (VAI_TEN[r.vaiTro] || r.vaiTro) + ' ' + r.chiNhanh + ' ' + r.maNv + ' ' + r.adminQuan + ' ' + (r.email || '')));
      const goiY = `<div class="mns-goiy">🔑 Phòng HRM tạo tài khoản cá nhân, đặt lại mật khẩu, khoá / mở${co.cq ? ', tick quyền xem' : ''}${co.pq ? ', và <b>👥 Phân quyền nhân sự</b> cho nhân viên phòng (nút ở dòng của người đó)' : ''}.
        ${an ? `Đang ẩn ${an} tài khoản do admin quản (chi nhánh, quản trị, người giữ quyền cao…). <button type="button" class="btn btn-ghost btn-sm" data-act="tkHienAQ">${HIEN_AQ ? 'Ẩn lại' : 'Hiện cả các tài khoản này'}</button>` : ''}</div>`;
      $('mnsNoi').innerHTML = goiY + (ds.length ? '<div class="mns-tk">' + ds.map(r => {
        const sua = !r.adminQuan;
        const q = r.quyen.map(x => `<span class="mns-chip">${esc(x.ten)} · ${esc(x.phamViTen)}${x.thuDuoc ? `<button type="button" data-act="quyenThu" data-id="${x.id}" title="Thu quyền" aria-label="Thu quyền ${esc(x.ten)}">✕</button>` : x.thuPQ ? `<button type="button" data-act="pqThu" data-id="${x.id}" title="Thu quyền" aria-label="Thu quyền ${esc(x.ten)}">✕</button>` : ''}</span>`).join('');
        const nut = [
          (sua || r.datLaiMk) && co.tk ? `<button type="button" class="btn btn-y btn-sm" data-act="tkMk" data-u="${esc(r.taiKhoan)}"${r.datLaiMk === 'tg' ? ' title="Chỉ gửi qua Telegram riêng của người này"' : ''}>🔑 Đặt lại mật khẩu${r.datLaiMk === 'tg' ? ' (qua Telegram)' : ''}</button>` : '',
          sua && co.tk ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkKhoa" data-u="${esc(r.taiKhoan)}" data-bat="${r.hoatDong ? '' : '1'}">${r.hoatDong ? '⏸ Khoá' : '▶️ Mở lại'}</button>` : '',
          sua && co.tk ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkSua" data-u="${esc(r.taiKhoan)}">✏️ Sửa</button>` : '',
          co.tk && r.ganMail ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkMail" data-u="${esc(r.taiKhoan)}">📧 Mail</button>` : '',
          sua && co.tk && r.hoatDong ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkMoKhoa" data-u="${esc(r.taiKhoan)}" title="Khi gõ sai mật khẩu nhiều lần bị khoá 15 phút">🔓 Mở khoá đăng nhập</button>` : '',
          sua && co.cq && r.hoatDong ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkQuyen" data-u="${esc(r.taiKhoan)}">➕ Quyền xem</button>` : '',
          sua && co.pq && r.hoatDong && r.vaiTro === 'nghiepvu' ? `<button type="button" class="btn btn-ghost btn-sm" data-act="tkPq" data-u="${esc(r.taiKhoan)}">👥 Phân quyền nhân sự</button>` : ''
        ].join('');
        return `<div class="mns-tkd ${r.hoatDong ? '' : 'khoa'} ${r.adminQuan ? 'aq' : ''}">
          <h5>${esc(r.hoTen)} <span class="mns-chip xam">${esc(r.taiKhoan)}</span> <span class="mns-chip">${esc(VAI_TEN[r.vaiTro] || r.vaiTro)}${r.chiNhanh ? ' · ' + esc(r.chiNhanh) : ''}</span>
            ${r.hoatDong ? '' : '<span class="mns-chip do">đã khoá</span>'}${r.phaiDoiMk ? '<span class="mns-chip cam">chờ đổi mật khẩu tạm</span>' : ''}${r.telegram ? '<span class="mns-chip xanh">Telegram</span>' : ''}
            ${r.email ? `<span class="mns-chip ${r.mailDung ? 'xanh' : 'xam'}" title="${r.mailDung ? 'Dùng để lấy lại mật khẩu' : 'Mail cũ nhập trước đây, chưa dùng để lấy lại mật khẩu. Bấm 📧 Mail để xác nhận.'}">📧 ${esc(r.email)}${r.mailDung ? '' : ' (chưa dùng)'}</span>` : ''}
            ${r.laToi ? '<span class="mns-chip xanh">bạn</span>' : ''}${r.adminQuan ? `<span class="mns-chip cam">🔒 Admin quản: ${esc(r.adminQuan)}</span>` : ''}</h5>
          <small style="color:var(--txt-mute)">${r.maNv ? 'Nhân viên ' + esc(r.maNv) + ' · ' : 'Chưa gắn nhân viên · '}${r.dangNhapCuoi ? 'đăng nhập ' + esc(ngayGio(r.dangNhapCuoi)) : 'chưa đăng nhập'}</small>
          ${q ? '<div>' + q + '</div>' : ''}${nut ? '<div class="nut">' + nut + '</div>' : ''}</div>`;
      }).join('') + '</div>' : '<div class="mns-trong"><div class="big">🔍</div>Không có tài khoản khớp.</div>');
    } catch (e) { $('mnsNoi').innerHTML = '<div class="mns-trong"><div class="big">🔒</div>' + esc(loiTxt(e)) + '</div>'; }
  }
  const taiLaiTK = async () => { TK = null; LS = null; HLS = null; PH = null; veNoi(); };
  function moMkTam(tk, mk, dau) {
    const d = moLop('🔑 Mật khẩu tạm · ' + tk, `<div>${dau || ''}Đưa mật khẩu tạm này cho người dùng. Lần đăng nhập đầu họ phải đặt mật khẩu riêng.</div>
      <div class="mns-mk" id="mnsMkTam">${esc(mk)}</div>
      <div class="mns-bao">Mật khẩu chỉ hiện lần này. Đóng lại là không xem lại được, quên thì đặt lại lần nữa.</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" id="mnsChepMk">📋 Chép</button><button type="button" class="btn btn-y" data-dong>Xong</button></div>`);
    d.querySelector('#mnsChepMk').onclick = async () => { try { await navigator.clipboard.writeText(mk); C.toast('Đã chép mật khẩu tạm.', 'ok'); } catch (e) { C.toast('Không chép được, chọn chữ để chép tay.', 'bad'); } };
  }
  function moTkMoi() {
    const nv = [['', '— Chưa gắn nhân viên —']].concat((TK.nhanVienChuaTK || []).map(n => [n.ma, n.hoTen + ' · ' + n.ma]));
    const d = moLop('➕ Tạo tài khoản cá nhân', `
      <label for="mnsTkTen">Tên đăng nhập</label><input id="mnsTkTen" maxlength="40" autocomplete="off" placeholder="vd: lananh (chữ không dấu, số, dấu chấm)">
      <label for="mnsTkHo">Họ tên</label><input id="mnsTkHo" maxlength="60">
      <label for="mnsTkVai">Vai</label><select id="mnsTkVai">${(TK.vai || []).map(v => `<option value="${esc(v.ma)}">${esc(v.ten)}</option>`).join('')}</select>
      <label for="mnsTkNv">Gắn với nhân viên (chưa có tài khoản)</label>${oChon('mnsTkNv', nv, '')}
      <label for="mnsTkMail">Mail công ty cấp (không bắt buộc, để tự lấy lại mật khẩu)</label><input id="mnsTkMail" type="email" inputmode="email" maxlength="80" autocomplete="off" placeholder="vd: lananh@boommusicbox.vn">
      <div class="mns-goiy" style="margin-top:10px">Máy tạo mật khẩu tạm ngẫu nhiên. Quyền đi theo phân công (giao quản lý, phó, trực thay) hoặc tick quyền xem, không đi theo vai.</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsTkLuu">Tạo tài khoản</button></div>`);
    d.querySelector('#mnsTkNv').addEventListener('change', e => { const n = (TK.nhanVienChuaTK || []).find(x => x.ma === e.target.value); const o = d.querySelector('#mnsTkHo'); if (n && !o.value) o.value = n.hoTen; });
    d.querySelector('#mnsTkLuu').onclick = e => chay(e.currentTarget, async () => {
      const j = await goi('hrm_tk_them', { taikhoan: d.querySelector('#mnsTkTen').value.trim(), hoten: d.querySelector('#mnsTkHo').value.trim(), vaitro: d.querySelector('#mnsTkVai').value, maNv: d.querySelector('#mnsTkNv').value, email: d.querySelector('#mnsTkMail').value.trim() });
      dongLop(); await taiLaiTK(); moMkTam(j.taikhoan, j.matKhauTam, 'Đã tạo tài khoản <b>' + esc(j.taikhoan) + '</b>. ' + (j.loiMail ? '<b>Mail chưa gắn được</b> (' + esc(LOI[j.loiMail] || j.loiMail) + '), bấm 📧 Mail ở dòng tài khoản để gắn lại. ' : ''));
    });
  }
  /* ───────── Mail lấy lại mật khẩu (30/12/2026): BMB cấp mail cho từng người, HRM gắn lẻ hoặc nhập từ Excel ───────── */
  const LA_MAIL = e => /^[^\s@<>"',;]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/i.test(e);
  function moTkMail(u) {
    const r = tkCua(u);
    const d = moLop('📧 Mail lấy lại mật khẩu · ' + r.hoTen, `
      <div class="mns-goiy">Mail công ty cấp cho <b>${esc(r.taiKhoan)}</b>. Khi quên mật khẩu, người này bấm <b>Quên mật khẩu?</b> ở màn đăng nhập, gõ tên đăng nhập hoặc mail này để nhận link tự đặt mật khẩu mới. Mỗi người một mail. Lưu xong, máy gửi mail báo cho người đó (và mail cũ nếu đổi).</div>
      <label for="mnsMailO">Mail</label><input id="mnsMailO" type="email" inputmode="email" maxlength="80" autocomplete="off" value="${esc(r.email || '')}" placeholder="vd: ten@boommusicbox.vn">
      ${r.email && !r.mailDung ? '<div class="mns-bao" style="margin-top:8px">Mail này nhập từ trước, chưa dùng để lấy lại mật khẩu. Đúng mail của người này thì bấm Lưu để xác nhận.</div>' : ''}
      ${r.mailTuXacMinh ? '<div class="mns-bao" style="margin-top:8px">Người này đã tự xác minh mail này. Đổi mail thì kênh thông báo của họ về lại Telegram.</div>' : ''}
      <div class="mns-cuoi">${r.email ? '<button type="button" class="btn btn-ghost" id="mnsMailGo">Gỡ mail</button>' : ''}<button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsMailLuu">Lưu</button></div>`);
    const luu = async email => {
      const j = await goi('hrm_tk_mail', { taikhoan: u, email });
      dongLop(); await taiLaiTK();
      C.toast(!j.doi ? 'Mail không đổi.' : email ? 'Đã gắn mail ' + j.email + '.' : 'Đã gỡ mail.', 'ok');
    };
    d.querySelector('#mnsMailLuu').onclick = e => chay(e.currentTarget, async () => {
      const v = d.querySelector('#mnsMailO').value.trim().toLowerCase();
      if (!v) return C.toast('Nhập mail, hoặc bấm Gỡ mail.', 'bad');
      if (!LA_MAIL(v)) return C.toast(LOI.BAD_EMAIL, 'bad');
      await luu(v);
    });
    const go = d.querySelector('#mnsMailGo');
    if (go) go.onclick = e => chay(e.currentTarget, async () => { if (confirm('Gỡ mail của ' + r.taiKhoan + '? Người này không lấy lại mật khẩu qua mail được nữa.')) await luu(''); });
  }
  /** Đọc file mail: tìm dòng tiêu đề có cột Mail và ít nhất một cột Tên đăng nhập / Mã nhân viên / Họ tên. */
  function docFileMail(buf) {
    const X = window.XLSX, wb = X.read(buf, { type: 'array' });
    const COT = [['email', /^(e ?mail|mail|dia chi mail|dia chi e ?mail|mail cong ty)$/], ['tk', /^(ten dang nhap|tai khoan|tai khoan dang nhap|username|user)$/],
      ['ma', /^(ma nv|ma nhan vien|ma so nhan vien|ma)$/], ['ten', /^(ho ten|ho va ten|ten nhan vien|nhan vien|ten)$/]];
    for (const ten of wb.SheetNames) {
      const ws = wb.Sheets[ten]; if (!ws || !ws['!ref']) continue;
      const aoa = X.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
      for (let r = 0; r < Math.min(aoa.length, 15); r++) {
        const k = {};
        (aoa[r] || []).forEach((v, c) => { const t = khongDau(String(v)).replace(/[^a-z0-9]+/g, ' ').trim(), m = COT.find(x => x[1].test(t)); if (m && k[m[0]] == null) k[m[0]] = c; });
        if (k.email == null || (k.tk == null && k.ma == null && k.ten == null)) continue;
        const rows = [];
        for (let i = r + 1; i < Math.min(aoa.length, r + 1 + 600); i++) {
          const a = aoa[i] || [], lay = c => c == null ? '' : String(a[c] == null ? '' : a[c]).trim();
          const x = { dong: i + 1, taikhoan: lay(k.tk), maNv: lay(k.ma), hoTen: lay(k.ten), email: lay(k.email) };
          if (x.taikhoan || x.maNv || x.hoTen || x.email) rows.push(x);
        }
        return { sheet: ten, rows };
      }
    }
    return null;
  }
  async function taiMauMail() {
    await C.napXLSX();
    const X = window.XLSX, ds = (TK.data || []).filter(r => r.ganMail && r.hoatDong);
    const ws = X.utils.aoa_to_sheet([['Tên đăng nhập', 'Mã nhân viên', 'Họ tên', 'Mail']].concat(ds.map(r => [r.taiKhoan, r.maNv || '', r.hoTen, r.email || ''])));
    ws['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 28 }, { wch: 34 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Mail');
    X.writeFile(wb, 'mail-tai-khoan-BMB.xlsx');
  }
  function moNhapMail() {
    const N = { rows: null, kq: null, loc: 'tat' };
    const TEN = { moi: ['Gắn mới', 'xanh'], doi: ['Đổi mail', 'cam'], xac_nhan: ['Xác nhận mail cũ', 'xanh'], giu: ['Giữ nguyên', 'xam'], loi: ['Lỗi', 'do'] };
    const d = moLop('📥 Nhập mail từ Excel', `
      <div class="mns-goiy">Bước 1: bấm <b>Tải danh sách mẫu</b> (đủ tài khoản bạn gắn được, kèm mail đang có), điền cột <b>Mail</b>. Bước 2: chọn file, xem trước từng dòng. Bước 3: bấm Lưu. <b>Chưa bấm Lưu thì chưa ghi gì.</b>
        Máy nhận người theo cột Tên đăng nhập, rồi Mã nhân viên, rồi Họ tên (chỉ khi khớp đúng 1 người). Mỗi người được gắn nhận 1 mail báo.</div>
      <div class="mns-cuoi" style="justify-content:flex-start;margin-top:8px"><button type="button" class="btn btn-ghost" id="mnsMauMail">⬇️ Tải danh sách mẫu</button></div>
      <label class="mns-tha" id="mnsThaMail"><div class="big">📄</div><b id="mnsTenFileMail">Bấm để chọn file Excel</b><br><small>hoặc kéo thả file vào đây (.xlsx)</small><input type="file" id="mnsFileMail" accept=".xlsx,.xls,.csv" hidden></label>
      <div id="mnsKqMail"></div>`);
    const noi = d.querySelector('#mnsKqMail');
    d.querySelector('#mnsMauMail').onclick = e => chay(e.currentTarget, taiMauMail);
    const ve = () => {
      const k = N.kq; if (!k) return;
      const t = k.tong, q = khongDau((d.querySelector('#mnsTimMail') || {}).value || '');
      const ds = k.rows.filter(r => (N.loc === 'tat' || r.trangThai === N.loc) && (!q || khongDau(r.taiKhoan + ' ' + r.hoTen + ' ' + r.email + ' ' + r.lyDo).includes(q)));
      const ghiDuoc = t.moi + t.doi + t.xac_nhan;
      const nutLoc = Object.entries(TEN).filter(([v]) => t[v]).map(([v, [ten]]) => `<button type="button" class="btn btn-sm ${N.loc === v ? 'btn-y' : 'btn-ghost'}" data-locmail="${v}">${ten} ${t[v]}</button>`).join('');
      const cu = d.querySelector('#mnsTimMail'), dangGo = cu && document.activeElement === cu, viTri = cu ? cu.selectionStart : 0;
      noi.innerHTML = `<div class="mns-cuoi" style="justify-content:flex-start;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn btn-sm ${N.loc === 'tat' ? 'btn-y' : 'btn-ghost'}" data-locmail="tat">Tất cả ${k.rows.length}</button>${nutLoc}</div>
        <input id="mnsTimMail" placeholder="🔎 Tìm tên, tài khoản, mail…" value="${esc(q ? d.querySelector('#mnsTimMail').value : '')}" style="margin-top:6px">
        <div class="mns-ds" style="margin-top:6px;max-height:46vh">${ds.length ? ds.map(r => `<div style="padding:8px 10px;border-bottom:1px solid var(--line-soft)">
          <span class="mns-chip ${TEN[r.trangThai][1]}">${TEN[r.trangThai][0]}</span> <b>${esc(r.hoTen || r.taiKhoan || '—')}</b> ${r.taiKhoan ? '<span class="mns-chip xam">' + esc(r.taiKhoan) + '</span>' : ''} <small style="color:var(--txt-mute)">dòng ${r.dong}</small>
          <div style="font-size:13px;margin-top:2px">${r.emailCu && r.emailCu !== r.email ? '<s style="color:var(--txt-mute)">' + esc(r.emailCu) + '</s> → ' : ''}${esc(r.email || '')}${r.lyDo ? ' <span style="color:' + (r.trangThai === 'loi' ? 'var(--bad)' : 'var(--warn)') + '">· ' + esc(r.lyDo) + '</span>' : ''}</div></div>`).join('') : '<div class="mns-trong">Không có dòng khớp.</div>'}</div>
        <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Đóng</button><button type="button" class="btn btn-y" id="mnsLuuMail" ${ghiDuoc ? '' : 'disabled'}>Lưu ${ghiDuoc} dòng</button></div>`;
      const o = d.querySelector('#mnsTimMail');
      o.oninput = () => ve();
      if (dangGo) { const o2 = d.querySelector('#mnsTimMail'); o2.focus(); try { o2.setSelectionRange(viTri, viTri); } catch (x) {} }
      noi.querySelectorAll('[data-locmail]').forEach(b => { b.onclick = () => { N.loc = b.dataset.locmail; ve(); }; });
      d.querySelector('#mnsLuuMail').onclick = e => chay(e.currentTarget, async () => {
        const j = await goi('hrm_mail_nhap', { rows: N.rows, luu: true });
        dongLop(); await taiLaiTK();
        C.toast('Đã gắn mail cho ' + j.ghi + ' người.' + (j.loiLuu && j.loiLuu.length ? ' ' + j.loiLuu.length + ' dòng chưa ghi được (mail vừa bị người khác dùng), xem lại file.' : ''), j.loiLuu && j.loiLuu.length ? 'bad' : 'ok');
      });
    };
    const doc = async f => {
      if (!f) return;
      noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang đọc file…</div>';
      try {
        await C.napXLSX();
        const kq = docFileMail(new Uint8Array(await f.arrayBuffer()));
        if (!kq || !kq.rows.length) { noi.innerHTML = '<div class="mns-bao">Không thấy bảng có cột <b>Mail</b> cùng cột <b>Tên đăng nhập</b>, <b>Mã nhân viên</b> hoặc <b>Họ tên</b>. Dùng file mẫu cho chắc.</div>'; return; }
        N.rows = kq.rows; N.loc = 'tat';
        d.querySelector('#mnsTenFileMail').textContent = f.name + ' · sheet ' + kq.sheet + ' · ' + kq.rows.length + ' dòng';
        N.kq = await goi('hrm_mail_nhap', { rows: N.rows }); ve();
      } catch (e) { noi.innerHTML = '<div class="mns-bao">' + esc(e.j ? loiTxt(e) : 'Không đọc được file này. Lưu lại dạng .xlsx rồi thử lại.') + '</div>'; }
    };
    const tha = d.querySelector('#mnsThaMail');
    d.querySelector('#mnsFileMail').onchange = e => { const f = e.target.files[0]; e.target.value = ''; doc(f); };
    tha.addEventListener('dragover', e => { e.preventDefault(); tha.classList.add('keo'); });
    tha.addEventListener('dragleave', () => tha.classList.remove('keo'));
    tha.addEventListener('drop', e => { e.preventDefault(); tha.classList.remove('keo'); doc(e.dataTransfer.files[0]); });
  }

  function moTkMk(u) {
    const r = tkCua(u);
    const d = moLop('🔑 Đặt lại mật khẩu · ' + r.hoTen, `<div class="mns-bao">Mật khẩu cũ của <b>${esc(r.taiKhoan)}</b> hết tác dụng ngay, mọi máy đang đăng nhập bị đăng xuất. ${r.datLaiMk === 'tg' ? (r.telegram ? 'Người này giữ quyền tiền hoặc đứng đầu: mật khẩu tạm chỉ gửi qua Telegram riêng của họ, không hiện cho ai.' : 'Người này giữ quyền tiền hoặc đứng đầu và chưa nối Telegram, nên chỉ admin đặt lại được.') : r.telegram ? 'Người này đã nối Telegram: mật khẩu tạm gửi thẳng cho họ, màn hình này không hiện.' : 'Người này chưa nối Telegram: nếu họ đã gắn mail, mật khẩu tạm gửi qua mail; không thì hiện một lần ở đây để bạn đưa cho họ.'}</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsMkLuu">Đặt lại mật khẩu</button></div>`);
    d.querySelector('#mnsMkLuu').onclick = e => chay(e.currentTarget, async () => { const j = await goi('hrm_tk_datlai_mk', { taikhoan: u }); dongLop(); await taiLaiTK();
      if (j.anMatKhau) C.toast('Đã đặt lại nhưng gửi Telegram lỗi. Nhờ admin đặt lại lần nữa cho người này.', 'bad');
      else if (j.guiMail) moLop('🔑 Đã đặt lại · ' + u, '<div>Người này chưa nối Telegram nên mật khẩu tạm đã gửi vào <b>mail đã xác minh của chính người dùng</b>. Bạn không cần biết mật khẩu.</div><div class="mns-cuoi"><button type="button" class="btn btn-y" data-dong>Xong</button></div>');
      else if (j.guiTelegram) moLop('🔑 Đã đặt lại · ' + u, '<div>Mật khẩu tạm đã gửi qua <b>Telegram của chính người dùng</b>. Bạn không cần biết mật khẩu; tin tự xoá sau khi họ đổi.</div><div class="mns-cuoi"><button type="button" class="btn btn-y" data-dong>Xong</button></div>');
      else moMkTam(u, j.matKhauTam); });
  }
  function moTkKhoa(u, bat) {
    const r = tkCua(u);
    const d = moLop((bat ? '▶️ Mở lại · ' : '⏸ Khoá · ') + r.hoTen, `<div class="mns-bao">${bat ? 'Người này đăng nhập lại được bằng mật khẩu đang có.' : 'Người này bị đăng xuất khỏi mọi máy và không đăng nhập được tới khi mở lại. Nghỉ việc hẳn thì dùng nút Nghỉ việc ở tab Nhân viên.'}</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn ${bat ? 'btn-y' : 'btn-bad'}" id="mnsKhoaLuu">${bat ? 'Mở lại' : 'Khoá tài khoản'}</button></div>`);
    d.querySelector('#mnsKhoaLuu').onclick = e => chay(e.currentTarget, async () => { await goi('hrm_tk_khoa', { taikhoan: u, bat }); dongLop(); C.toast(bat ? 'Đã mở lại tài khoản.' : 'Đã khoá tài khoản.', 'ok'); await taiLaiTK(); });
  }
  function moTkSua(u) {
    const r = tkCua(u);
    const d = moLop('✏️ Sửa tài khoản · ' + r.taiKhoan, `
      <label for="mnsTsHo">Họ tên</label><input id="mnsTsHo" maxlength="60" value="${esc(r.hoTen)}">
      <label for="mnsTsVai">Vai</label><select id="mnsTsVai">${(TK.vai || []).map(v => `<option value="${esc(v.ma)}" ${v.ma === r.vaiTro ? 'selected' : ''}>${esc(v.ten)}</option>`).join('')}</select>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsTsLuu">Lưu</button></div>`);
    d.querySelector('#mnsTsLuu').onclick = e => chay(e.currentTarget, async () => { await goi('hrm_tk_sua', { taikhoan: u, hoten: d.querySelector('#mnsTsHo').value.trim(), vaitro: d.querySelector('#mnsTsVai').value }); dongLop(); C.toast('Đã lưu.', 'ok'); await taiLaiTK(); });
  }
  function moTkQuyen(u) {
    const r = tkCua(u);
    const pv = [['TATCA', 'Toàn chuỗi']].concat((TK.chiNhanh || []).map(c => [c.id, c.ten]));
    const d = moLop('➕ Quyền xem · ' + r.hoTen, `
      <label>Quyền</label><div class="mns-ds">${(TK.quyenAnToan || []).map((q, i) => `<label><input type="radio" name="mnsQ" value="${esc(q.ma)}" ${i ? '' : 'checked'}> ${esc(q.ten)}</label>`).join('')}</div>
      <label for="mnsQPv">Phạm vi</label>${oChon('mnsQPv', pv, 'TATCA')}
      <div class="mns-goiy" style="margin-top:10px">Quyền nghiệp vụ khác (Thanh toán, Marketing, điều phối Bảo trì…) do trưởng phòng từng bộ phận tự chia.</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsQLuu">Cấp quyền</button></div>`);
    d.querySelector('#mnsQLuu').onclick = e => chay(e.currentTarget, async () => { await goi('hrm_quyen_cap', { taikhoan: u, quyen: giaTriRadio(d, 'mnsQ'), phamVi: d.querySelector('#mnsQPv').value }); dongLop(); C.toast('Đã cấp quyền.', 'ok'); await taiLaiTK(); });
  }
  function moTkPq(u) {
    const r = tkCua(u), bo = TK.boQuyen || {};
    const d = moLop('👥 Phân quyền nhân sự · ' + r.hoTen, `
      <div class="mns-ds">${Object.entries(bo).map(([k, v], i) => `<label><input type="radio" name="mnsBo" value="${esc(k)}" ${i ? '' : 'checked'}> ${esc(v.ten)}</label>`).join('')}</div>
      <div class="mns-goiy" style="margin-top:10px">Quyền chia quyền HRM (trưởng phòng) chỉ admin cấp. Thu từng quyền bằng dấu ✕ trên dòng tài khoản.</div>
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsBoLuu">Cấp</button></div>`);
    d.querySelector('#mnsBoLuu').onclick = e => chay(e.currentTarget, async () => { const j = await goi('hrm_pq_cap', { taikhoan: u, boQuyen: giaTriRadio(d, 'mnsBo') }); dongLop(); C.toast(j.them ? 'Đã cấp ' + j.them + ' quyền.' : 'Người này đã có đủ các quyền đó.', 'ok'); await taiLaiTK(); });
  }
  async function thuQuyen(nut, action, id) {
    await chay(nut, async () => { await goi(action, { id }); C.toast('Đã thu quyền.', 'ok'); await taiLaiTK(); });
  }
  async function veHLS() {
    try {
      if (!HLS) HLS = (await goi('hrm_lich_su')).data;
      if (TAB !== 'hrm') return;
      const ds = HLS.filter(r => khop(r.noiDung + ' ' + r.loai));
      $('mnsNoi').innerHTML = ds.length ? '<div class="mns-ls" style="max-height:68vh;overflow:auto">' + ds.map(r => `<div style="--m:${/KHOA|CHO_ADMIN/.test(r.loai) ? '#C2610C' : /DATLAI/.test(r.loai) ? '#DB2777' : '#0D9488'}">
        <small>${esc(ngayGio(r.luc))}</small> · ${esc(chuNgay(r.noiDung))}</div>`).join('') + '</div>'
        : '<div class="mns-trong"><div class="big">🧾</div>Chưa có thao tác nào trong 60 ngày.</div>';
    } catch (e) { $('mnsNoi').innerHTML = '<div class="mns-trong"><div class="big">📡</div>' + esc(loiTxt(e)) + '</div>'; }
  }

  /* ───────── phiếu chờ trưởng phòng HRM duyệt (29/12/2026) ───────── */
  const PH_TT = { cho: ['#C2610C', 'Chờ duyệt'], dang_chay: ['#7C6A99', 'Đang làm'], duyet: ['#15803D', 'Đã duyệt'], tu_choi: ['#DC3B40', 'Không duyệt'], loi: ['#DC3B40', 'Duyệt nhưng lỗi'], huy: ['#7C6A99', 'Đã rút'] };
  async function veDuyet() {
    try {
      if (!PH) PH = await goi('hrm_phieu_ds');
      if (TAB !== 'duyet') return;
      const ds = PH.data.filter(r => khop(r.tomTat + ' ' + r.nguoiLap));
      const nut = r => r.trangThai !== 'cho' ? '' : (PH.duyetDuoc && r.nguoiLap !== PH.toi
        ? `<button type="button" class="btn btn-y" data-act="phDuyet" data-id="${r.id}">✅ Duyệt</button> <button type="button" class="btn btn-ghost" data-act="phTuChoi" data-id="${r.id}">↩️ Không duyệt</button>`
        : r.nguoiLap === PH.toi ? `<button type="button" class="btn btn-ghost" data-act="phRut" data-id="${r.id}">Rút phiếu</button>` : '');
      $('mnsNoi').innerHTML = (PH.duyetDuoc ? '' : '<div class="mns-bao" style="margin-bottom:8px">Việc tạo, khoá tài khoản, phân quyền, đổi chi nhánh hay quản lý cần trưởng phòng HRM duyệt. Phiếu của bạn ở đây.</div>') +
        (ds.length ? '<div class="mns-ls" style="max-height:68vh;overflow:auto">' + ds.map(r => { const t = PH_TT[r.trangThai] || ['#7C6A99', r.trangThai];
          return `<div style="--m:${t[0]}"><b>${esc(r.tomTat)}</b><br><small>${esc(t[1])} · ${esc(r.nguoiLap)} gửi ${esc(ngayGio(r.luc))}${r.nguoiDuyet ? ' · ' + esc(r.nguoiDuyet) + ' xử lý ' + esc(ngayGio(r.duyetLuc)) : ''}${r.ghiChu ? ' · ' + esc(r.ghiChu) : ''}</small>
          ${nut(r) ? '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">' + nut(r) + '</div>' : ''}</div>`; }).join('') + '</div>'
        : '<div class="mns-trong"><div class="big">📝</div>Chưa có phiếu nào trong 60 ngày.</div>');
    } catch (e) { $('mnsNoi').innerHTML = '<div class="mns-trong"><div class="big">📡</div>' + esc(loiTxt(e)) + '</div>'; }
  }
  async function phXong(j) {
    PH = null; TK = null; LS = null; HLS = null;
    try { D = await goi('ns_tong_quan'); } catch (x) { /* giữ */ }
    ve();
    if (j && j.matKhauTam && j.taikhoan) moMkTam(j.taikhoan, j.matKhauTam, 'Đã duyệt và tạo tài khoản <b>' + esc(j.taikhoan) + '</b>. ');
    else if (j && j.matKhauTam) moMkTam('', j.matKhauTam);
  }
  function phDuyet(id, nut) {
    const r = PH.data.find(x => x.id === id);
    if (!r || !confirm('Duyệt phiếu này? Máy làm ngay việc trong phiếu bằng quyền của bạn:\n' + r.tomTat)) return;
    chay(nut, async () => { const j = await goi('hrm_phieu_duyet', { id, dongY: true }); C.toast('Đã duyệt, máy đã làm xong việc trong phiếu.', 'ok'); await phXong(j); });
  }
  function phTuChoi(id) {
    const d = moLop('↩️ Không duyệt phiếu', `<label>Lý do (người gửi nhận qua Telegram)<input id="mnsPhLy" maxlength="200" placeholder="Ví dụ: chưa đủ hồ sơ"></label><div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsPhGui">Gửi</button></div>`);
    d.querySelector('#mnsPhGui').onclick = e => chay(e.currentTarget, async () => { await goi('hrm_phieu_duyet', { id, dongY: false, ghiChu: d.querySelector('#mnsPhLy').value.trim() }); dongLop(); C.toast('Đã trả phiếu cho người gửi.', 'ok'); await phXong(); });
  }

  /* ───────── bấm ───────── */
  function bam(e) {
    const t = e.target.closest('[data-tab],[data-act]');
    if (!t || !K.contains(t)) return;
    if (t.dataset.tab) { TAB = t.dataset.tab; if (['tk', 'duyet', 'hrm'].includes(TAB)) { TK = null; PH = null; HLS = null; } ve(); return; }   // mở lại tab là tải mới (phiếu vừa duyệt ở máy khác)
    const a = t.dataset.act;
    if (a === 'giao') moGiao(t.dataset.cn);
    else if (a === 'vang') moVang(t.dataset.cn);
    else if (a === 'ketThuc') moKetThuc(Number(t.dataset.id), !!t.dataset.ql);
    else if (a === 'nvMoi') moNV('');
    else if (a === 'nvSua') moNV(t.dataset.ma);
    else if (a === 'nvNghi') moNghi(t.dataset.ma);
    else if (a === 'nhap') moNhap();
    else if (a === 'pho') moPho(t.dataset.cn);
    else if (a === 'pbMoi') moPB('');
    else if (a === 'pbSua') moPB(t.dataset.ma);
    else if (a === 'vungMoi') moVung('');
    else if (a === 'vungSua') moVung(t.dataset.ma);
    else if (a === 'tkMoi') { if (TK) moTkMoi(); }
    else if (a === 'tkMk') moTkMk(t.dataset.u);
    else if (a === 'tkMail') moTkMail(t.dataset.u);
    else if (a === 'tkNhapMail') { if (TK) moNhapMail(); }
    else if (a === 'tkHienAQ') { HIEN_AQ = !HIEN_AQ; veNoi(); }
    else if (a === 'phDuyet') phDuyet(Number(t.dataset.id), t);
    else if (a === 'phTuChoi') phTuChoi(Number(t.dataset.id));
    else if (a === 'phRut') chay(t, async () => { await goi('hrm_phieu_huy', { id: Number(t.dataset.id) }); C.toast('Đã rút phiếu.', 'ok'); await phXong(); });
    else if (a === 'tkKhoa') moTkKhoa(t.dataset.u, !!t.dataset.bat);
    else if (a === 'tkSua') moTkSua(t.dataset.u);
    else if (a === 'tkMoKhoa') chay(t, async () => { await goi('hrm_tk_mo_khoa', { taikhoan: t.dataset.u }); C.toast('Đã mở khoá đăng nhập.', 'ok'); });
    else if (a === 'tkQuyen') moTkQuyen(t.dataset.u);
    else if (a === 'tkPq') moTkPq(t.dataset.u);
    else if (a === 'quyenThu') thuQuyen(t, 'hrm_quyen_thu', Number(t.dataset.id));
    else if (a === 'pqThu') thuQuyen(t, 'hrm_pq_thu', Number(t.dataset.id));
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.nhansu = {
    mo: function (khung, ctx) {
      C = ctx;
      if (K !== khung || !khung.querySelector('.mns')) { K = khung; dung(); }
      C.baoView('');
      tai();
    },
    dongKhiBack: function () { return LOP.length ? dongLop(true) : false; }
  };
})();
