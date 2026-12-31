/* ═════════════════════════════════════════════════════════════════
   MODULE "TRÒ CHUYỆN NỘI BỘ" — khung chat trong app quản lý (đợt 1, 31/12/2026). Module PHỤ (không phải tab): vỏ admin.html giữ bong bóng + số chưa đọc +
   kết nối tức thì (nhẹ), còn toàn bộ giao diện chat nằm ở đây và chỉ được tải khi bấm bong bóng lần đầu.
   Máy tính: khung dính bên phải, thu gọn được. Điện thoại: toàn màn hình, nút Back đóng từng lớp.
   Nền khung ĐẶC (không làm mờ), chuyển động chỉ khi có tin mới, nên không nặng máy yếu.
   Máy chủ: mod/trochuyen.js (Worker). Mọi id / lớp CSS bắt đầu bằng "tc". Đăng ký window.BMB_MOD.trochuyen = { mo, nhan, dangXem, dongKhiBack }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TOI = null, VIEW = 'ds', DS = [], DS_LOC = '', CUOC = null, TIN = [], CON_NUA = false, DANG_TAI = false, DRAFT = {}, CHO_TEP = null;
  let NGUOI = null, MOI = { loai: 'dm', chon: new Set(), ten: '', loc: '' }, CD = null, DAY = null, DANG_GUI = false, MO_LUC = 0;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const boDau = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const p2 = n => String(n).padStart(2, '0');
  const LOI = {
    CHAT_CHUA_BAT: 'Trò chuyện chưa được bật cho bạn.', KHONG_CO_QUYEN: 'Bạn không (còn) ở trong cuộc trò chuyện này.', TIN_TRONG: 'Chưa có nội dung.',
    GUI_QUA_NHANH: 'Bạn gửi hơi nhanh, chờ một chút rồi gửi tiếp nhé.', TEP_QUA_LON: 'Tệp quá lớn (tối đa 20 MB).', TEP_TRONG: 'Tệp trống.', TEP_KHONG_CO: 'Tệp đính kèm không còn, hãy đính lại.',
    GHIM_QUA_NHIEU: 'Mỗi cuộc trò chuyện ghim tối đa 50 tệp.', THIEU_TEN: 'Nhóm cần có tên.', NHOM_CAN_NGUOI: 'Chọn ít nhất 1 người cho nhóm.', NHOM_QUA_DONG: 'Nhóm tối đa 100 người.',
    NGUOI_KHONG_DUNG_DUOC_CHAT: 'Có người chưa dùng được Trò chuyện.', CHU_NHOM_KHONG_ROI: 'Người lập nhóm không rời nhóm được.', PHIEN_HET_HAN: 'Phiên tải tệp đã hết hạn, hãy đính lại.',
    TAI_LEN_LOI: 'Tải tệp lỗi, thử lại.', CHUA_CO_KHO: 'Máy chủ chưa có kho lưu tệp. Báo IT kiểm tra.', KHUC_SAI: 'Tải tệp lỗi, thử lại.'
  };
  const tenLoi = j => LOI[j && j.error] || ('Chưa làm được (' + ((j && j.error) || 'lỗi mạng') + '). Thử lại nhé.');
  const goi = (action, body, tuyChon) => C.api(Object.assign({ action }, body || {}), tuyChon);
  const toi = () => ((C.phien() || {}).user || '').toLowerCase();
  /* Tên hiển thị (vd Sếp Hoài, 31/12/2026): chỉ đổi chữ trên màn hình; tìm kiếm gõ tên thật hay tên hiển thị đều ra. Dữ liệu chat vẫn lưu theo tài khoản. */
  const tn = (ten, u) => window.tenHT ? window.tenHT(ten, u) : ten;
  const tnTim = ten => window.tenTim ? window.tenTim(ten) : ten;
  const MAU = [['#7c3aed', '#ec4899'], ['#0ea5e9', '#6366f1'], ['#10b981', '#14b8a6'], ['#f59e0b', '#ef4444'], ['#ec4899', '#f97316'], ['#8b5cf6', '#0ea5e9'], ['#14b8a6', '#84cc16'], ['#e11d48', '#a855f7']];
  const mauCua = k => { let h = 0; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return MAU[h % MAU.length]; };
  const chuDau = t => { const w = String(t || '?').trim().split(/\s+/); return (w.length > 1 ? w[w.length - 1][0] + w[0][0] : w[0].slice(0, 2)).toUpperCase(); };
  function avatar(c, kich) {
    const bieuTuong = { cn: '🏢', dv: '👥', nm: '⭐' }[c.loai || c.kieu];
    const [a, b] = c.loai === 'cn' ? ['#14b8a6', '#0ea5e9'] : c.loai === 'dv' ? ['#f59e0b', '#ef4444'] : c.loai === 'nm' ? ['#ec4899', '#8b5cf6'] : mauCua(c.u || c.ten || c.id);
    return `<span class="tc-av" style="--a:${a};--b:${b};${kich ? 'width:' + kich + 'px;height:' + kich + 'px;font-size:' + Math.round(kich * 0.4) + 'px' : ''}">${bieuTuong || esc(chuDau(tn(c.ten, c.u)))}</span>`;
  }
  const gioPhut = t => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const ngayChu = t => { const d = new Date(t); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); };
  function thoiGian(t) {
    if (!t) return '';
    const hn = new Date(), d = new Date(t), dauHn = new Date(hn.getFullYear(), hn.getMonth(), hn.getDate()).getTime();
    if (t >= dauHn) return gioPhut(t);
    if (t >= dauHn - 864e5) return 'Hôm qua';
    return p2(d.getDate()) + '/' + p2(d.getMonth() + 1);
  }
  const dungLuong = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const goc = () => (typeof CFG !== 'undefined' && CFG.API) || '';
  const duongTep = u => new URL(u, goc()).href;
  function noiDungHtml(t) {
    return esc(t).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g, u => '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>');
  }
  const bieuTuongTep = ten => /\.(pdf)$/i.test(ten) ? '📕' : /\.(docx?|rtf)$/i.test(ten) ? '📘' : /\.(xlsx?|csv)$/i.test(ten) ? '📗' : /\.(pptx?)$/i.test(ten) ? '📙' : /\.(zip|rar|7z)$/i.test(ten) ? '🗜️' : /\.(mp4|mov|avi|mkv)$/i.test(ten) ? '🎬' : /\.(mp3|wav|m4a)$/i.test(ten) ? '🎵' : '📄';
  const laAnh = t => /^image\/(png|jpe?g|gif|webp)$/i.test(t.loai || '');

  /* ─────────────── Khung ─────────────── */
  const CSS = `
  #tcKhung{--tcA:#7c3aed;--tcB:#ec4899}
  #tcKhung .tc-goc{position:relative;display:flex;flex-direction:column;height:100%;background:var(--surface);color:var(--txt);min-height:0}
  #tcKhung .tc-dau{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top,0px)) 10px 10px 12px;background:linear-gradient(110deg,var(--tcA),var(--tcB));color:#fff;flex:none}
  #tcKhung .tc-dau h2{margin:0;font-size:16px;font-weight:800;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff}
  #tcKhung .tc-dau small{display:block;font-size:11px;font-weight:600;opacity:.85;margin-top:1px}
  #tcKhung .tc-nut{border:0;background:rgba(255,255,255,.2);color:#fff;width:34px;height:34px;border-radius:11px;font-size:16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0}
  #tcKhung .tc-nut:hover{background:rgba(255,255,255,.34)}
  #tcKhung .tc-nut.on{background:#fff;color:var(--tcA)}
  #tcKhung .tc-av{--a:#7c3aed;--b:#ec4899;width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--a),var(--b));color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;flex:none;box-shadow:0 4px 10px -4px rgba(0,0,0,.4)}
  #tcKhung .tc-tim{padding:10px 12px 6px;flex:none}
  #tcKhung input[type=search],#tcKhung .tc-o{width:100%;box-sizing:border-box;border:1.5px solid var(--line);background:var(--input-bg);color:var(--txt);border-radius:12px;padding:10px 12px;font:inherit;font-size:14px}
  #tcKhung .tc-ds{flex:1;overflow-y:auto;min-height:0;-webkit-overflow-scrolling:touch}
  #tcKhung .tc-dong{display:flex;gap:11px;align-items:center;padding:10px 12px;cursor:pointer;border-bottom:1px solid var(--line-soft);border-left:4px solid transparent;width:100%;box-sizing:border-box;text-align:left;background:none;border-top:0;border-right:0;color:inherit;font:inherit}
  #tcKhung .tc-dong:hover{background:var(--hover)}
  #tcKhung .tc-dong.chua{border-left-color:var(--tcB);background:linear-gradient(90deg,rgba(236,72,153,.1),transparent 60%)}
  #tcKhung .tc-dong .tc-gt{flex:1;min-width:0}
  #tcKhung .tc-dong b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #tcKhung .tc-dong span.tc-cuoi{display:block;font-size:12.5px;color:var(--txt-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
  #tcKhung .tc-dong.chua .tc-cuoi{color:var(--txt);font-weight:700}
  #tcKhung .tc-ph{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:11px;color:var(--txt-mute);flex:none}
  #tcKhung .tc-so{min-width:20px;height:20px;border-radius:10px;padding:0 6px;background:linear-gradient(135deg,var(--tcA),var(--tcB));color:#fff;font-weight:800;font-size:11px;display:inline-flex;align-items:center;justify-content:center}
  #tcKhung .tc-nhom-t{padding:8px 14px 4px;font-size:11px;font-weight:800;letter-spacing:.04em;color:var(--txt-mute);text-transform:uppercase}
  #tcKhung .tc-rong{padding:36px 22px;text-align:center;color:var(--txt-mute);font-size:14px;line-height:1.5}
  #tcKhung .tc-rong .big{font-size:42px;margin-bottom:8px}
  #tcKhung .tc-tin{flex:1;overflow-y:auto;padding:12px 10px 6px;min-height:0;background:var(--bg);-webkit-overflow-scrolling:touch;position:relative}
  #tcKhung .tc-ngay{text-align:center;margin:10px 0 6px}
  #tcKhung .tc-ngay span{font-size:11px;font-weight:700;color:var(--txt-mute);background:var(--surface);border:1px solid var(--line-soft);border-radius:10px;padding:2px 10px}
  #tcKhung .tc-m{display:flex;gap:7px;margin:3px 0;align-items:flex-end}
  #tcKhung .tc-m.toi{flex-direction:row-reverse}
  #tcKhung .tc-m .tc-av{width:28px;height:28px;font-size:11px}
  #tcKhung .tc-bb{max-width:80%;border-radius:16px 16px 16px 5px;padding:7px 11px;background:var(--surface);border:1px solid var(--line);font-size:14px;line-height:1.42;word-wrap:break-word;overflow-wrap:anywhere;box-shadow:0 1px 2px rgba(45,20,80,.06)}
  #tcKhung .tc-m.toi .tc-bb{border-radius:16px 16px 5px 16px;background:linear-gradient(135deg,var(--tcA),var(--tcB));color:#fff;border-color:transparent}
  #tcKhung .tc-m.toi .tc-bb a{color:#fff;text-decoration:underline}
  #tcKhung .tc-bb a{color:var(--info)}
  #tcKhung .tc-ten{display:block;font-size:11.5px;font-weight:800;margin-bottom:2px;color:var(--tcA)}
  #tcKhung .tc-gio{display:block;font-size:10.5px;opacity:.7;margin-top:3px;text-align:right}
  #tcKhung .tc-thu-hoi{font-style:italic;opacity:.65;font-size:13px}
  #tcKhung .tc-nutnho{border:0;background:none;color:inherit;opacity:.65;font-size:11px;cursor:pointer;padding:2px 0 0;margin-left:8px;text-decoration:underline}
  #tcKhung .tc-nutnho:hover{opacity:1}
  #tcKhung .tc-tep{display:flex;gap:10px;align-items:center;margin:2px 0 5px;padding:8px 10px;border-radius:12px;background:rgba(124,58,237,.1);border:1px solid rgba(124,58,237,.25);color:var(--txt);text-decoration:none!important;min-width:190px}
  #tcKhung .tc-m.toi .tc-tep{background:rgba(255,255,255,.2);border-color:rgba(255,255,255,.45);color:#fff}
  #tcKhung .tc-tep .ic{font-size:26px;flex:none}
  #tcKhung .tc-tep .gt{min-width:0;flex:1}
  #tcKhung .tc-tep b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #tcKhung .tc-tep small{display:block;font-size:11px;opacity:.8}
  #tcKhung .tc-tep.het{opacity:.6}
  #tcKhung .tc-anh{display:block;max-width:100%;max-height:220px;border-radius:12px;margin:2px 0 5px;cursor:zoom-in;background:var(--hover)}
  #tcKhung .tc-han{display:inline-block;font-size:10.5px;font-weight:800;border-radius:8px;padding:1px 7px;background:rgba(0,0,0,.12)}
  #tcKhung .tc-han.sap{background:#f59e0b;color:#2a1700}
  #tcKhung .tc-han.ghim{background:#fbbf24;color:#2a1700}
  #tcKhung .tc-ghim{border:0;background:rgba(0,0,0,.12);border-radius:8px;padding:2px 8px;font-size:12px;cursor:pointer;color:inherit;margin-left:6px}
  #tcKhung .tc-soan{flex:none;display:flex;gap:6px;align-items:flex-end;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:var(--surface)}
  #tcKhung .tc-soan textarea{flex:1;resize:none;max-height:130px;min-height:40px;border:1.5px solid var(--line);background:var(--input-bg);color:var(--txt);border-radius:14px;padding:9px 12px;font:inherit;font-size:14px;line-height:1.35;box-sizing:border-box}
  #tcKhung .tc-soan .tc-nutrong{width:40px;height:40px;border-radius:50%;border:0;cursor:pointer;font-size:18px;display:inline-flex;align-items:center;justify-content:center;background:var(--sel);color:var(--tcA);flex:none}
  #tcKhung .tc-soan .tc-gui{background:linear-gradient(135deg,var(--tcA),var(--tcB));color:#fff;box-shadow:0 6px 14px -6px rgba(124,58,237,.8)}
  #tcKhung .tc-soan .tc-gui:disabled{opacity:.45;box-shadow:none}
  #tcKhung .tc-cho{display:flex;gap:8px;align-items:center;margin:0 10px 6px;padding:7px 10px;border-radius:12px;background:var(--sel);font-size:13px;flex:none}
  #tcKhung .tc-cho b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #tcKhung .tc-cho .tc-tiendo{height:5px;border-radius:3px;background:var(--line);flex:0 0 70px;overflow:hidden}
  #tcKhung .tc-cho .tc-tiendo i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--tcA),var(--tcB));transition:width .2s}
  #tcKhung .tc-moi{position:absolute;left:50%;transform:translateX(-50%);bottom:8px;border:0;border-radius:16px;padding:6px 14px;background:var(--tcA);color:#fff;font-weight:800;font-size:12px;cursor:pointer;box-shadow:0 8px 18px -8px rgba(0,0,0,.6)}
  #tcKhung .tc-chinhsach{margin:6px 12px;padding:8px 10px;border-radius:10px;background:var(--info-bg);color:var(--info);font-size:12px;line-height:1.45}
  #tcKhung .tc-the{padding:10px 14px;border-bottom:1px solid var(--line-soft)}
  #tcKhung .tc-the h3{margin:0 0 6px;font-size:13px}
  #tcKhung .tc-hang{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line-soft);cursor:pointer}
  #tcKhung .tc-hang input[type=checkbox]{width:18px;height:18px;accent-color:var(--tcA)}
  #tcKhung .tc-nutchinh{border:0;border-radius:12px;padding:10px 16px;font-weight:800;font-size:14px;cursor:pointer;background:linear-gradient(135deg,var(--tcA),var(--tcB));color:#fff}
  #tcKhung .tc-nutchinh:disabled{opacity:.5}
  #tcKhung .tc-nutphu{border:1.5px solid var(--line);border-radius:12px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer;background:var(--surface);color:var(--txt)}
  #tcKhung .tc-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:14px;background:var(--sel);font-size:12.5px;font-weight:700;margin:2px}
  #tcKhung .tc-chip button{border:0;background:none;cursor:pointer;color:inherit;font-size:13px;padding:0}
  #tcKhung .tc-thanhphan{display:flex;gap:6px;padding:8px 12px;flex:none}
  #tcKhung .tc-thanhphan button{flex:1;border:1.5px solid var(--line);background:var(--surface);color:var(--txt);border-radius:12px;padding:8px;font-weight:800;font-size:13px;cursor:pointer}
  #tcKhung .tc-thanhphan button.on{background:linear-gradient(135deg,var(--tcA),var(--tcB));color:#fff;border-color:transparent}
  @keyframes tcNay{0%,100%{transform:scale(1)}30%{transform:scale(1.18) rotate(-8deg)}60%{transform:scale(1.1) rotate(6deg)}}
  @media (prefers-reduced-motion:reduce){#tcBong.co-tin{animation:none!important}}`;

  function dung() {
    if (!$('tcCss')) { const st = document.createElement('style'); st.id = 'tcCss'; st.textContent = CSS; document.head.appendChild(st); }
    K = $('tcKhung');
  }
  function ve(html) { K.innerHTML = '<div class="tc-goc">' + html + '</div>'; }
  const nutDong = '<button type="button" class="tc-nut" data-tc="dong" title="Thu gọn">✕</button>';

  /* ─────────────── Danh sách ─────────────── */
  async function taiDs(yen) {
    try {
      const j = await goi('tc_ds', {}, { nen: true });
      if (!j || !j.ok) { if (!yen) C.toast(tenLoi(j), 'bad'); return; }
      DS = j.data || [];
    } catch (e) { if (!yen) C.toast('Chưa tải được danh sách. Kiểm tra mạng rồi thử lại.', 'bad'); }
    if (VIEW === 'ds') veDs();
  }
  function veDs() {
    VIEW = 'ds'; CUOC = null;
    const q = boDau(DS_LOC), ds = DS.filter(c => !q || boDau(tnTim(c.ten)).includes(q));
    const nhomTen = { dm: 'Tin nhắn riêng', cn: 'Chi nhánh', dv: 'Phòng ban / vùng', nm: 'Nhóm của bạn' };
    let h = '';
    for (const loai of ['nm', 'dv', 'cn', 'dm']) {
      const x = ds.filter(c => c.loai === loai); if (!x.length) continue;
      h += '<div class="tc-nhom-t">' + nhomTen[loai] + '</div>' + x.map(c =>
        `<button type="button" class="tc-dong${c.chuaDoc ? ' chua' : ''}" data-tc="vao" data-id="${esc(c.id)}">${avatar(c, 44)}<span class="tc-gt"><b>${esc(tn(c.ten))}</b><span class="tc-cuoi">${c.cuoi ? (c.loai !== 'dm' && c.cuoi.tu !== toi() ? esc(tn(c.cuoi.tuTen, c.cuoi.tu)) + ': ' : c.cuoi.tu === toi() ? 'Bạn: ' : '') + esc(c.cuoi.nd) : 'Chưa có tin nhắn'}</span></span>
          <span class="tc-ph"><span>${thoiGian(c.luc)}</span>${c.chuaDoc ? '<span class="tc-so">' + (c.chuaDoc > 99 ? '99+' : c.chuaDoc) + '</span>' : ''}</span></button>`).join('');
    }
    if (!h) h = '<div class="tc-rong"><div class="big">💬</div>' + (DS_LOC ? 'Không có cuộc trò chuyện nào khớp.' : 'Chưa có cuộc trò chuyện nào.<br>Bấm <b>＋</b> để nhắn cho đồng nghiệp.') + '</div>';
    ve(`<div class="tc-dau"><h2>💬 Trò chuyện<small>Nội bộ BMB</small></h2>
      <button type="button" class="tc-nut" data-tc="moi" title="Cuộc trò chuyện mới">＋</button>
      <button type="button" class="tc-nut" data-tc="day" title="Báo tin khi đóng app">🔔</button>
      ${TOI && TOI.quanLy ? '<button type="button" class="tc-nut" data-tc="cd" title="Cài đặt (admin)">⚙</button>' : ''}${nutDong}</div>
      <div class="tc-tim"><input type="search" id="tcTim" placeholder="Tìm cuộc trò chuyện…" value="${esc(DS_LOC)}" autocomplete="off"></div>
      <div class="tc-ds">${h}${TOI && TOI.chinhSach ? `<div class="tc-chinhsach">🔒 Chỉ người trong cuộc trò chuyện đọc được, quản trị hệ thống không có chức năng xem. Tin chữ giữ ${TOI.chinhSach.tinThang} tháng; tệp tối đa ${TOI.chinhSach.tepMb} MB giữ ${TOI.chinhSach.tepNgay} ngày, <b>ghim 📌 thì giữ mãi</b>. Chứng từ, hóa đơn hãy đính vào phiếu, đừng để trong chat.</div>` : ''}</div>`);
    const o = $('tcTim'); if (o) o.oninput = () => { DS_LOC = o.value; const pos = o.selectionStart; veDs(); const n = $('tcTim'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
  }

  /* ─────────────── Cuộc trò chuyện ─────────────── */
  async function vaoCuoc(id, tenGoi) {
    const c = DS.find(x => x.id === id) || { id, ten: tenGoi || 'Trò chuyện', loai: id.split(':')[0] };
    if (CUOC && CUOC.id === id && VIEW === 'cuoc') return;
    luuNhap();
    CUOC = Object.assign({ thanhVien: [], suaDuoc: false, soGhim: 0 }, c); TIN = []; CON_NUA = false; VIEW = 'cuoc';
    C.moModalCoBack();
    veCuoc();
    try {
      const j = await goi('tc_tin_ds', { cuoc: id });
      if (!j || !j.ok) { C.toast(tenLoi(j), 'bad'); veLaiDs(false); return; }
      if (!CUOC || CUOC.id !== id) return;
      TIN = j.data; CON_NUA = !!j.conNua; Object.assign(CUOC, { thanhVien: j.thanhVien || [], soThanhVien: j.soThanhVien, suaDuoc: !!j.suaDuoc, soGhim: j.soGhim || 0 });
      veTin(true); veDauCuoc(); danhDauDoc();
    } catch (e) { C.toast('Chưa mở được cuộc trò chuyện. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }
  function veLaiDs(khongBack) { luuNhap(); if (!khongBack) C.dongModalCoBack(); VIEW = 'ds'; CUOC = null; taiDs(true); veDs(); }
  function luuNhap() { const o = $('tcSoan'); if (o && CUOC) DRAFT[CUOC.id] = o.value; }
  function veDauCuoc() {
    const d = $('tcDauCuoc'); if (!d || !CUOC) return;
    const sub = CUOC.loai === 'dm' ? '' : (CUOC.soThanhVien || (CUOC.thanhVien || []).length) + ' thành viên';
    d.innerHTML = `<button type="button" class="tc-nut" data-tc="ve" title="Quay lại">←</button>${avatar(CUOC, 36)}<h2>${esc(tn(CUOC.ten))}${sub ? '<small>' + sub + '</small>' : ''}</h2>
      <button type="button" class="tc-nut" data-tc="tep" title="Tệp đã gửi / ghim">📎${CUOC.soGhim ? '<sup style="font-size:9px">' + CUOC.soGhim + '</sup>' : ''}</button>
      ${CUOC.loai !== 'dm' ? '<button type="button" class="tc-nut" data-tc="tv" title="Thành viên">👥</button>' : ''}${nutDong}`;
  }
  function veCuoc() {
    ve(`<div class="tc-dau" id="tcDauCuoc"></div>
      <div class="tc-tin" id="tcTin"><div class="tc-rong"><div class="big">⏳</div>Đang tải…</div></div>
      <div id="tcCho"></div>
      <div class="tc-soan"><button type="button" class="tc-nutrong" data-tc="dinh" title="Đính tệp (tối đa 20 MB)">📎</button>
        <textarea id="tcSoan" rows="1" placeholder="Nhập tin nhắn…" maxlength="4000"></textarea>
        <button type="button" class="tc-nutrong tc-gui" id="tcGui" data-tc="gui" title="Gửi">➤</button></div>
      <input type="file" id="tcFile" style="display:none">`);
    veDauCuoc();
    const o = $('tcSoan'); o.value = DRAFT[CUOC.id] || '';
    const nho = () => { o.style.height = 'auto'; o.style.height = Math.min(130, o.scrollHeight) + 'px'; capNhatNutGui(); };
    o.oninput = nho; setTimeout(nho, 0);
    o.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(min-width:768px)').matches) { e.preventDefault(); gui(); } };
    $('tcFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) chonTep(f); };
    $('tcTin').onscroll = () => { const t = $('tcTin'); if (t.scrollTop < 60 && CON_NUA && !DANG_TAI) taiThem(); const m = $('tcMoi'); if (m && gan(t)) m.remove(); };
    veCho(); if (window.matchMedia('(min-width:768px)').matches) setTimeout(() => o.focus(), 60);
  }
  const gan = t => t.scrollHeight - t.scrollTop - t.clientHeight < 120;
  function capNhatNutGui() { const b = $('tcGui'), o = $('tcSoan'); if (b && o) b.disabled = DANG_GUI || (!o.value.trim() && !(CHO_TEP && CHO_TEP.xong)); }
  function veCho() {
    const k = $('tcCho'); if (!k) return;
    if (!CHO_TEP || CHO_TEP.cuoc !== (CUOC && CUOC.id)) { k.innerHTML = ''; capNhatNutGui(); return; }
    const t = CHO_TEP;
    k.innerHTML = `<div class="tc-cho"><span>${bieuTuongTep(t.ten)}</span><b>${esc(t.ten)} · ${dungLuong(t.kt)}</b>${t.xong ? '<span>✅ Sẵn sàng</span>' : '<span class="tc-tiendo"><i style="width:' + t.tiLe + '%"></i></span>'}<button type="button" class="tc-chip" style="border:0;cursor:pointer" data-tc="boTep">✕</button></div>`;
    capNhatNutGui();
  }
  function veTin(cuoiCung) {
    const t = $('tcTin'); if (!t) return;
    if (!TIN.length) { t.innerHTML = '<div class="tc-rong"><div class="big">👋</div>Chưa có tin nhắn. Hãy nhắn câu đầu tiên nhé.</div>'; return; }
    const cao = t.scrollHeight, top = t.scrollTop;
    let h = CON_NUA ? '<div class="tc-ngay"><span>Kéo lên để xem tin cũ hơn</span></div>' : '', ngayCu = '', nhom = CUOC.loai !== 'dm', me = toi();
    TIN.forEach((m, i) => {
      const nd = ngayChu(m.luc); if (nd !== ngayCu) { ngayCu = nd; h += '<div class="tc-ngay"><span>' + (nd === ngayChu(Date.now()) ? 'Hôm nay' : nd) + '</span></div>'; }
      const mine = m.tu === me, truoc = TIN[i - 1], hienTen = nhom && !mine && !(truoc && truoc.tu === m.tu && ngayChu(truoc.luc) === nd);
      const sau = TIN[i + 1], hienAv = !mine && !(sau && sau.tu === m.tu && ngayChu(sau.luc) === nd);
      h += `<div class="tc-m${mine ? ' toi' : ''}" data-id="${m.id}">${mine ? '' : (hienAv ? avatar({ u: m.tu, ten: m.tuTen }, 28) : '<span style="width:28px;flex:none"></span>')}
        <div class="tc-bb">${hienTen ? '<span class="tc-ten">' + esc(tn(m.tuTen, m.tu)) + '</span>' : ''}${m.thuHoi ? '<span class="tc-thu-hoi">Tin nhắn đã thu hồi</span>' : tepHtml(m.tep) + (m.nd ? '<div>' + noiDungHtml(m.nd) + '</div>' : '')}
        <span class="tc-gio">${gioPhut(m.luc)}${mine && !m.thuHoi ? '<button type="button" class="tc-nutnho" data-tc="thuhoi" data-id="' + m.id + '">Thu hồi</button>' : ''}</span></div></div>`;
    });
    t.innerHTML = h;
    if (cuoiCung) t.scrollTop = t.scrollHeight; else t.scrollTop = t.scrollHeight - cao + top;
  }
  function hanHtml(f) {
    if (f.daXoa) return '';
    if (f.ghim) return '<span class="tc-han ghim">📌 Ghim — giữ mãi</span>';
    const sap = f.conNgay != null && f.conNgay <= 3;
    return '<span class="tc-han' + (sap ? ' sap' : '') + '">' + (f.conNgay <= 0 ? 'Hết hạn hôm nay' : 'Còn ' + f.conNgay + ' ngày') + (sap ? ' · ghim để giữ' : '') + '</span>';
  }
  function tepHtml(f) {
    if (!f) return '';
    if (f.daXoa) return `<div class="tc-tep het"><span class="ic">🕓</span><span class="gt"><b>${esc(f.ten)}</b><small>Tệp đã hết hạn lưu (nhờ người gửi gửi lại)</small></span></div>`;
    const u = f.url ? duongTep(f.url) : '';
    const ghim = `<button type="button" class="tc-ghim" data-tc="ghim" data-tep="${f.id}" data-g="${f.ghim ? 0 : 1}" title="${f.ghim ? 'Bỏ ghim' : 'Ghim để giữ mãi'}">${f.ghim ? '📌' : '📍'}</button>`;
    if (laAnh(f) && u) return `<img class="tc-anh" src="${esc(u)}" alt="${esc(f.ten)}" loading="lazy" data-tc="anh" data-u="${esc(u)}"><div style="font-size:11px;opacity:.85">${hanHtml(f)}${ghim}</div>`;
    return `<a class="tc-tep" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><span class="ic">${bieuTuongTep(f.ten)}</span><span class="gt"><b>${esc(f.ten)}</b><small>${dungLuong(f.kt)} · ${hanHtml(f)}</small></span></a><div style="text-align:right">${ghim}</div>`;
  }
  async function taiThem() {
    if (!CON_NUA || DANG_TAI || !TIN.length) return; DANG_TAI = true;
    try {
      const j = await goi('tc_tin_ds', { cuoc: CUOC.id, truoc: TIN[0].id });
      if (j && j.ok) { TIN = j.data.concat(TIN); CON_NUA = !!j.conNua; veTin(false); }
    } catch (e) {} finally { DANG_TAI = false; }
  }
  let HEN_DOC = null;
  function danhDauDoc() {
    clearTimeout(HEN_DOC);
    HEN_DOC = setTimeout(() => {
      if (!CUOC || VIEW !== 'cuoc' || document.hidden || !hien() || !TIN.length) return;
      const cuoi = TIN[TIN.length - 1].id;
      if (CUOC._doc === cuoi) return; CUOC._doc = cuoi;
      goi('tc_doc', { cuoc: CUOC.id, tin: cuoi }, { nen: true }).then(() => { const c = DS.find(x => x.id === CUOC.id); if (c) c.chuaDoc = 0; }).catch(() => {});
    }, 400);
  }
  async function gui() {
    if (!CUOC || DANG_GUI) return;
    const o = $('tcSoan'), nd = o.value.trim(), tep = CHO_TEP && CHO_TEP.cuoc === CUOC.id && CHO_TEP.xong ? CHO_TEP.id : 0;
    if (!nd && !tep) return;
    DANG_GUI = true; capNhatNutGui();
    try {
      const j = await goi('tc_gui', { cuoc: CUOC.id, nd, tep }, { nen: true });
      if (!j || !j.ok) { C.toast(tenLoi(j), 'bad'); return; }
      o.value = ''; delete DRAFT[CUOC.id]; o.style.height = 'auto'; if (tep) { CHO_TEP = null; veCho(); }
      // tin của mình hiện ngay khi máy chủ báo lại qua kết nối tức thì; nếu chưa có kết nối thì tự tải bù sau nửa giây
      setTimeout(() => { if (CUOC && !TIN.some(m => m.id === j.id)) taiMoiNhat(); }, 700);
    } catch (e) { C.toast('Chưa gửi được (mất mạng?). Tin vẫn còn trong ô nhập, bấm gửi lại nhé.', 'bad'); }
    finally { DANG_GUI = false; capNhatNutGui(); if (window.matchMedia('(min-width:768px)').matches) o.focus(); }
  }
  async function taiMoiNhat() {
    if (!CUOC) return; const id = CUOC.id;
    try {
      const j = await goi('tc_tin_ds', { cuoc: id }, { nen: true });
      if (j && j.ok && CUOC && CUOC.id === id) { const dau = TIN.length ? TIN[0].id : 0; const cu = TIN.filter(m => m.id < (j.data[0] ? j.data[0].id : 1e12) && m.id >= dau); TIN = cu.concat(j.data); veTin(true); danhDauDoc(); }
    } catch (e) {}
  }

  /* ─────────────── Tin tức thì từ vỏ ─────────────── */
  function nhan(d) {
    if (!K || !d) return;
    if (d.loai === 'tin') {
      const c = DS.find(x => x.id === d.cuoc), dangCuoc = CUOC && CUOC.id === d.cuoc && VIEW === 'cuoc', xemThat = dangXem(d.cuoc);
      if (!c) { taiDs(true); }
      else { c.luc = d.luc; c.cuoi = { tu: d.tu, tuTen: d.tuTen, nd: d.nd || (d.tep ? '📎 Tệp đính kèm' : '') }; if (!xemThat && d.tu !== toi()) c.chuaDoc = (c.chuaDoc || 0) + 1; DS.sort((a, b) => b.luc - a.luc); }
      if (dangCuoc) {
        if (!TIN.some(m => m.id === d.id)) {
          const t = $('tcTin'), cuoiTrang = t ? gan(t) : true;
          TIN.push({ id: d.id, tu: d.tu, tuTen: d.tuTen, nd: d.nd, luc: d.luc, thuHoi: false, tep: d.tep ? Object.assign({ url: '' }, d.tep) : null });
          if (d.tep) { taiMoiNhat(); } else { veTin(cuoiCung(d, cuoiTrang)); }
          if (!cuoiTrang && d.tu !== toi() && t && !$('tcMoi')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'tcMoi'; b.className = 'tc-moi'; b.textContent = '↓ Tin mới'; b.onclick = () => { t.scrollTop = t.scrollHeight; b.remove(); }; t.parentNode.insertBefore(b, t.nextSibling); b.style.bottom = '78px'; }
        }
        if (xemThat) danhDauDoc();
      } else if (VIEW === 'ds' && hien()) veDs();
    } else if (d.loai === 'thu_hoi') {
      const m = TIN.find(x => x.id === d.id); if (m) { m.thuHoi = true; m.nd = ''; m.tep = null; if (VIEW === 'cuoc') veTin(false); }
      taiDs(true);
    } else if (d.loai === 'ghim') {
      if (CUOC && CUOC.id === d.cuoc) {
        let doi = false;
        for (const m of TIN) if (m.tep && m.tep.id === d.tep && !!m.tep.ghim !== !!d.ghim) { m.tep.ghim = !!d.ghim; if (!d.ghim) m.tep.conNgay = 30; doi = true; }
        if (doi) CUOC.soGhim = Math.max(0, (CUOC.soGhim || 0) + (d.ghim ? 1 : -1));
        if (VIEW === 'cuoc') { veTin(false); veDauCuoc(); } else if (VIEW === 'tep') taiTep();
      }
    } else if (d.loai === 'ds') taiDs(true);
  }
  const cuoiCung = (d, cuoiTrang) => cuoiTrang || d.tu === toi();
  const hien = () => !!(K && K.getClientRects().length);
  const dangXem = id => !!(hien() && !document.hidden && CUOC && CUOC.id === id && VIEW === 'cuoc');

  /* ─────────────── Tệp ─────────────── */
  async function chonTep(f) {
    if (!CUOC) return;
    if (f.size > 20 * 1024 * 1024) return C.toast('Tệp quá lớn (tối đa 20 MB).', 'bad');
    if (!f.size) return C.toast('Tệp trống.', 'bad');
    if (CHO_TEP && !CHO_TEP.xong) return C.toast('Đang tải tệp trước, chờ chút nhé.', 'bad');
    const t = CHO_TEP = { cuoc: CUOC.id, ten: f.name, kt: f.size, tiLe: 3, xong: false, id: 0, huy: false };
    veCho();
    const docB64 = blob => new Promise((ok, loi) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = loi; r.readAsDataURL(blob); });
    try {
      const loai = f.type || 'application/octet-stream';
      if (f.size <= 8 * 1024 * 1024) {
        const j = await C.apiTep({ action: 'tc_tep_tai', cuoc: t.cuoc, ten: f.name, loai, duLieu: await docB64(f) });
        if (t.huy) return;
        if (!j || !j.ok) throw j; t.id = j.tep.id;
      } else {
        const b = await C.apiTep({ action: 'tc_tep_lon_bat', cuoc: t.cuoc, ten: f.name, loai, kichThuoc: f.size });
        if (!b || !b.ok) throw b;
        const KHUC = 6 * 1024 * 1024, phan = [];
        for (let o = 0, so = 1; o < f.size; o += KHUC, so++) {
          if (t.huy) return;
          const p = await C.apiTep({ action: 'tc_tep_lon_phan', phien: b.phien, so, duLieu: await docB64(f.slice(o, o + KHUC)) });
          if (!p || !p.ok) throw p; phan.push({ so: p.so, etag: p.etag }); t.tiLe = Math.min(95, Math.round((o + KHUC) / f.size * 100)); veCho();
        }
        const x = await C.apiTep({ action: 'tc_tep_lon_xong', phien: b.phien, phan });
        if (!x || !x.ok) throw x; t.id = x.tep.id;
      }
      if (t.huy) return;
      t.xong = true; t.tiLe = 100; veCho();
    } catch (e) { CHO_TEP = null; veCho(); C.toast(e && e.error ? tenLoi(e) : 'Chưa tải được tệp. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }
  async function veTep() {
    VIEW = 'tep'; C.moModalCoBack();
    ve(`<div class="tc-dau"><button type="button" class="tc-nut" data-tc="veCuoc" title="Quay lại">←</button><h2>📎 Tệp của ${esc(tn(CUOC.ten))}<small>📌 ghim giữ mãi · tệp thường giữ 30 ngày</small></h2>${nutDong}</div><div class="tc-ds" id="tcDsTep"><div class="tc-rong"><div class="big">⏳</div>Đang tải…</div></div>`);
    taiTep();
  }
  async function taiTep() {
    try {
      const j = await goi('tc_tep_ds', { cuoc: CUOC.id }); const k = $('tcDsTep'); if (!k) return;
      if (!j || !j.ok) { k.innerHTML = '<div class="tc-rong">' + esc(tenLoi(j)) + '</div>'; return; }
      k.innerHTML = j.data.length ? j.data.map(f => `<div class="tc-hang" style="cursor:default"><span style="font-size:28px">${bieuTuongTep(f.ten)}</span>
        <span style="flex:1;min-width:0"><a href="${esc(duongTep(f.url))}" target="_blank" rel="noopener noreferrer" style="color:var(--txt);font-weight:700;font-size:13.5px;word-break:break-all">${esc(f.ten)}</a>
        <small style="display:block;color:var(--txt-mute)">${esc(f.tuTen)} · ${ngayChu(f.luc)} · ${dungLuong(f.kt)}</small><span style="display:block;margin-top:3px">${hanHtml(f)}</span></span>
        <button type="button" class="tc-nutphu" data-tc="ghim" data-tep="${f.id}" data-g="${f.ghim ? 0 : 1}">${f.ghim ? '📌 Bỏ ghim' : '📍 Ghim'}</button></div>`).join('')
        : '<div class="tc-rong"><div class="big">📎</div>Chưa có tệp nào còn lưu trong cuộc trò chuyện này.</div>';
    } catch (e) { const k = $('tcDsTep'); if (k) k.innerHTML = '<div class="tc-rong">Chưa tải được. Kiểm tra mạng rồi thử lại.</div>'; }
  }
  async function ghim(id, g) {
    try {
      const j = await goi('tc_ghim', { tep: id, ghim: !!g });
      if (!j || !j.ok) return C.toast(tenLoi(j), 'bad');
      C.toast(g ? '📌 Đã ghim — tệp được giữ đến khi bỏ ghim' : 'Đã bỏ ghim — tệp giữ thêm 30 ngày', 'ok');
      if (CUOC) nhan({ loai: 'ghim', cuoc: CUOC.id, tep: id, ghim: !!g });   // cập nhật ngay (không chờ kết nối tức thì); tin báo về sau không cộng trùng
    } catch (e) { C.toast('Chưa làm được. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }

  /* ─────────────── Cuộc mới / nhóm / thành viên ─────────────── */
  async function taiNguoi() {
    if (NGUOI) return NGUOI;
    const j = await goi('tc_nguoi', {}); if (!j || !j.ok) throw j; return (NGUOI = j.data);
  }
  async function veMoi() {
    VIEW = 'moi'; C.moModalCoBack(); MOI = { loai: 'dm', chon: new Set(), ten: '', loc: '' };
    ve(`<div class="tc-dau"><button type="button" class="tc-nut" data-tc="veDs" title="Quay lại">←</button><h2>Cuộc trò chuyện mới</h2>${nutDong}</div><div id="tcMoiNd" class="tc-ds"><div class="tc-rong"><div class="big">⏳</div>Đang tải danh bạ…</div></div>`);
    try { await taiNguoi(); } catch (e) { $('tcMoiNd').innerHTML = '<div class="tc-rong">' + esc(tenLoi(e)) + '</div>'; return; }
    veMoiNd(true);
  }
  function veMoiNd(dau) {
    const k = $('tcMoiNd'); if (!k) return;
    const q = boDau(MOI.loc), ds = NGUOI.filter(x => !q || boDau(tnTim(x.ten) + ' ' + x.cn + ' ' + x.u).includes(q)).slice(0, 120);
    const nhom = MOI.loai === 'nhom';
    if (dau) k.outerHTML = `<div id="tcMoiNd" class="tc-ds" style="display:flex;flex-direction:column;min-height:0;flex:1"></div>`;
    const kk = $('tcMoiNd');
    if (dau) kk.innerHTML = `${TOI && TOI.laTruong ? '<div class="tc-thanhphan"><button type="button" data-tc="loai" data-l="dm" id="tcLDm">💬 Nhắn riêng</button><button type="button" data-tc="loai" data-l="nhom" id="tcLNhom">⭐ Tạo nhóm</button></div>' : ''}
      <div id="tcNhomDau"></div><div class="tc-tim"><input type="search" id="tcLoc" placeholder="Tìm tên hoặc chi nhánh…" autocomplete="off"></div><div id="tcDsNg" style="flex:1;overflow-y:auto;min-height:0"></div><div id="tcMoiCuoi"></div>`;
    $('tcLDm') && $('tcLDm').classList.toggle('on', !nhom); $('tcLNhom') && $('tcLNhom').classList.toggle('on', nhom);
    $('tcNhomDau').innerHTML = nhom ? `<div class="tc-tim" style="padding-bottom:0"><input class="tc-o" id="tcTenNhom" placeholder="Tên nhóm (vd: Dự án karaoke Q7)" maxlength="60" value="${esc(MOI.ten)}"></div>
      <div style="padding:6px 12px 0">${[...MOI.chon].map(u => { const x = NGUOI.find(y => y.u === u); return '<span class="tc-chip">' + esc(x ? tn(x.ten, u) : u) + '<button type="button" data-tc="bo" data-u="' + esc(u) + '">✕</button></span>'; }).join('')}</div>` : '';
    const tn = $('tcTenNhom'); if (tn) tn.oninput = () => { MOI.ten = tn.value; };
    $('tcDsNg').innerHTML = ds.length ? ds.map(x => `<div class="tc-hang" data-tc="${nhom ? 'chon' : 'dm'}" data-u="${esc(x.u)}">${nhom ? '<input type="checkbox"' + (MOI.chon.has(x.u) ? ' checked' : '') + ' tabindex="-1">' : ''}${avatar({ u: x.u, ten: x.ten }, 36)}<span style="flex:1;min-width:0"><b style="font-size:14px">${esc(tn(x.ten, x.u))}</b><small style="display:block;color:var(--txt-mute)">${esc(x.cn || 'Văn phòng')}</small></span></div>`).join('')
      : '<div class="tc-rong">Không có ai khớp. Chỉ người đã được bật Trò chuyện mới hiện ở đây.</div>';
    $('tcMoiCuoi').innerHTML = nhom ? `<div style="padding:10px 12px;border-top:1px solid var(--line)"><button type="button" class="tc-nutchinh" style="width:100%" data-tc="taoNhom" ${MOI.chon.size ? '' : 'disabled'}>Tạo nhóm (${MOI.chon.size + 1} người)</button></div>` : '';
    const loc = $('tcLoc'); if (loc && dau) loc.oninput = () => { MOI.loc = loc.value; veMoiNd(false); };
  }
  async function moDm(u) {
    try { const j = await goi('tc_mo_dm', { u }); if (!j || !j.ok) return C.toast(tenLoi(j), 'bad'); C.dongModalCoBack(); VIEW = 'ds'; if (!DS.some(c => c.id === j.id)) DS.unshift({ id: j.id, loai: 'dm', ten: j.ten, chuaDoc: 0, luc: 0, cuoi: null }); await vaoCuoc(j.id, j.ten); }
    catch (e) { C.toast('Chưa mở được. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }
  async function taoNhom() {
    const ten = MOI.ten.trim(); if (!ten) return C.toast('Nhóm cần có tên.', 'bad');
    try { const j = await goi('tc_nhom_tao', { ten, thanhVien: [...MOI.chon] }); if (!j || !j.ok) return C.toast(tenLoi(j), 'bad');
      C.dongModalCoBack(); VIEW = 'ds'; DS.unshift({ id: j.id, loai: 'nm', ten, chuaDoc: 0, luc: Date.now(), cuoi: null }); C.toast('Đã tạo nhóm "' + ten + '"', 'ok'); await vaoCuoc(j.id, ten); }
    catch (e) { C.toast('Chưa tạo được nhóm. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }
  async function veThanhVien() {
    VIEW = 'tv'; C.moModalCoBack();
    const sua = CUOC.suaDuoc, tv = CUOC.thanhVien || [];
    ve(`<div class="tc-dau"><button type="button" class="tc-nut" data-tc="veCuoc" title="Quay lại">←</button><h2>${esc(tn(CUOC.ten))}<small>${CUOC.soThanhVien || tv.length} thành viên${CUOC.loai !== 'nm' ? ' · tự cập nhật theo nhân sự' : ''}</small></h2>${nutDong}</div>
      <div class="tc-ds">${sua ? `<div class="tc-the"><h3>Tên nhóm</h3><div style="display:flex;gap:6px"><input class="tc-o" id="tcTenMoi" value="${esc(CUOC.ten)}" maxlength="60"><button type="button" class="tc-nutphu" data-tc="doiTen">Lưu</button></div>
        <h3 style="margin-top:12px">Thêm người</h3><button type="button" class="tc-nutphu" data-tc="themNguoi">＋ Chọn người để thêm</button></div>` : ''}
        ${tv.map(x => `<div class="tc-hang" style="cursor:default">${avatar({ u: x.u, ten: x.ten }, 36)}<span style="flex:1"><b style="font-size:14px">${esc(tn(x.ten, x.u))}</b>${x.u === toi() ? ' <small>(bạn)</small>' : ''}</span>${sua && x.u !== toi() ? '<button type="button" class="tc-nutphu" data-tc="botNguoi" data-u="' + esc(x.u) + '">Bớt</button>' : ''}</div>`).join('')}
        ${CUOC.loai === 'nm' && !sua ? '<div class="tc-the"><button type="button" class="tc-nutphu" data-tc="roi">Rời nhóm</button></div>' : ''}</div>`);
  }
  async function suaNhom(body) {
    try { const j = await goi('tc_nhom_sua', Object.assign({ cuoc: CUOC.id }, body)); if (!j || !j.ok) return C.toast(tenLoi(j), 'bad'); C.toast('Đã cập nhật nhóm', 'ok');
      if (body.ten) { CUOC.ten = body.ten; const c = DS.find(x => x.id === CUOC.id); if (c) c.ten = body.ten; }
      const t = await goi('tc_tin_ds', { cuoc: CUOC.id }); if (t && t.ok) Object.assign(CUOC, { thanhVien: t.thanhVien, soThanhVien: t.soThanhVien }); veThanhVien(); }
    catch (e) { C.toast('Chưa làm được. Kiểm tra mạng rồi thử lại.', 'bad'); }
  }
  async function themNguoi() {
    try { await taiNguoi(); } catch (e) { return C.toast(tenLoi(e), 'bad'); }
    const co = new Set((CUOC.thanhVien || []).map(x => x.u)), ds = NGUOI.filter(x => !co.has(x.u)).slice(0, 200); MOI.chon = new Set(); MOI.loc = '';
    VIEW = 'them'; C.moModalCoBack();
    ve(`<div class="tc-dau"><button type="button" class="tc-nut" data-tc="veTv" title="Quay lại">←</button><h2>Thêm vào nhóm</h2>${nutDong}</div><div class="tc-tim"><input type="search" id="tcLoc2" placeholder="Tìm tên…" autocomplete="off"></div><div class="tc-ds" id="tcDsThem"></div>
      <div style="padding:10px 12px;border-top:1px solid var(--line)"><button type="button" class="tc-nutchinh" style="width:100%" id="tcThemXong" data-tc="themXong" disabled>Thêm</button></div>`);
    const v = () => { const q = boDau($('tcLoc2').value); $('tcDsThem').innerHTML = ds.filter(x => !q || boDau(tnTim(x.ten) + ' ' + x.cn).includes(q)).map(x => `<div class="tc-hang" data-tc="chon2" data-u="${esc(x.u)}"><input type="checkbox"${MOI.chon.has(x.u) ? ' checked' : ''} tabindex="-1">${avatar({ u: x.u, ten: x.ten }, 36)}<span style="flex:1"><b style="font-size:14px">${esc(tn(x.ten, x.u))}</b><small style="display:block;color:var(--txt-mute)">${esc(x.cn || 'Văn phòng')}</small></span></div>`).join('') || '<div class="tc-rong">Không còn ai để thêm.</div>'; $('tcThemXong').disabled = !MOI.chon.size; $('tcThemXong').textContent = 'Thêm ' + (MOI.chon.size || ''); };
    $('tcLoc2').oninput = v; DAY = v; v();
  }

  /* ─────────────── Báo tin khi đóng app (Web Push, dùng lại đăng ký máy của BMB Mail) ─────────────── */
  const u8Tu = b => { const s = atob((b + '='.repeat((4 - b.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
  const coPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  async function bamChuong() {
    if (!coPush()) return C.toast('Máy này chưa hỗ trợ thông báo đẩy. Trên iPhone: Thêm vào Màn hình chính rồi mở từ biểu tượng đó.', 'bad');
    try {
      const reg = await navigator.serviceWorker.register('sw-mail.js'); await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub) { const j = sub.toJSON(); await goi('ht_push_huy', { endpoint: j.endpoint }, { nen: true }); await sub.unsubscribe(); return C.toast('Đã tắt báo tin trên máy này (cả báo thư BMB Mail).', 'ok'); }
      const q = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      if (q !== 'granted') return C.toast('Bạn chưa cho phép thông báo. Vào cài đặt trình duyệt để bật lại.', 'bad');
      const k = await goi('ht_push_khoa', {}); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8Tu(k.khoa) });
      const j = sub.toJSON(); await goi('ht_push_dang_ky', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
      C.toast('🔔 Đã bật: khi đóng app, tin mới sẽ báo lên máy này (im lặng 23:00–07:00).', 'ok');
    } catch (e) { C.toast('Chưa bật được thông báo. Thử lại sau nhé.', 'bad'); }
  }

  /* ─────────────── Cài đặt (admin) ─────────────── */
  async function veCaiDat() {
    VIEW = 'cd'; C.moModalCoBack();
    ve(`<div class="tc-dau"><button type="button" class="tc-nut" data-tc="veDs" title="Quay lại">←</button><h2>⚙ Cài đặt Trò chuyện</h2>${nutDong}</div><div class="tc-ds" id="tcCdNd"><div class="tc-rong"><div class="big">⏳</div>Đang tải…</div></div>`);
    try { const j = await goi('tc_cai_dat_xem', {}); if (!j || !j.ok) { $('tcCdNd').innerHTML = '<div class="tc-rong">' + esc(tenLoi(j)) + '</div>'; return; } CD = j; veCdNd(); }
    catch (e) { $('tcCdNd').innerHTML = '<div class="tc-rong">Chưa tải được.</div>'; }
  }
  function veCdNd() {
    const k = $('tcCdNd'); if (!k) return;
    k.innerHTML = `<div class="tc-the"><h3>Ai được dùng Trò chuyện?</h3>
      ${[['', '🚫 Tắt', 'Không ai thấy bong bóng chat.'], ['thu', '🧪 Chạy thử', 'Chỉ những người / phòng ban liệt kê bên dưới.'], ['tat_ca', '✅ Tất cả tài khoản', 'Mọi tài khoản đang hoạt động.']].map(([v, ten, ct]) => `<label class="tc-hang" style="padding:8px 0"><input type="radio" name="tcBat" value="${v}"${CD.bat === v ? ' checked' : ''}><span><b>${ten}</b><small style="display:block;color:var(--txt-mute)">${ct}</small></span></label>`).join('')}</div>
      <div class="tc-the"><h3>Danh sách chạy thử</h3><small style="color:var(--txt-mute);display:block;margin-bottom:6px">Gõ tên đăng nhập, cách nhau bằng dấu phẩy. Muốn cả phòng thì ghi <b>dv:</b> + mã đơn vị.</small>
      <textarea class="tc-o" id="tcCdDs" rows="3" placeholder="vd: nv1, nv2, dv:PB01">${esc(CD.ds)}</textarea>
      ${(CD.donVi || []).length ? '<div style="margin-top:6px;font-size:12px;color:var(--txt-mute)">Mã đơn vị: ' + CD.donVi.map(d => '<span class="tc-chip" style="cursor:pointer" data-tc="chenDv" data-ma="' + esc(d.ma) + '">' + esc(d.ma) + ' · ' + esc(d.ten) + '</span>').join('') + '</div>' : ''}</div>
      <div class="tc-the"><button type="button" class="tc-nutchinh" data-tc="luuCd">Lưu cài đặt</button></div>
      <div class="tc-chinhsach">Ai được xem lại nội dung chat của nhân viên chưa được chốt: hiện app không có chức năng nào cho admin hay IT đọc chat người khác. Hỏi anh Hưng trước khi đổi.</div>`;
  }

  /* ─────────────── Sự kiện ─────────────── */
  async function bam(e) {
    const t = e.target.closest('[data-tc]'); if (!t || !K.contains(t)) return;
    const a = t.dataset.tc;
    if (a === 'dong') return C.dong();
    if (a === 'vao') return vaoCuoc(t.dataset.id);
    if (a === 've') return veLaiDs(false);
    if (a === 'veDs') { C.dongModalCoBack(); VIEW = 'ds'; return veDs(); }
    if (a === 'veCuoc') { C.dongModalCoBack(); VIEW = 'cuoc'; veCuoc(); veTin(true); return; }
    if (a === 'veTv') { C.dongModalCoBack(); return veThanhVien(); }
    if (a === 'moi') return veMoi();
    if (a === 'cd') return veCaiDat();
    if (a === 'day') return bamChuong();
    if (a === 'tep') return veTep();
    if (a === 'tv') return veThanhVien();
    if (a === 'gui') return gui();
    if (a === 'dinh') return $('tcFile').click();
    if (a === 'boTep') { if (CHO_TEP) CHO_TEP.huy = true; CHO_TEP = null; return veCho(); }
    if (a === 'anh') return window.open(t.dataset.u, '_blank', 'noopener');
    if (a === 'ghim') { e.preventDefault(); return ghim(Number(t.dataset.tep), t.dataset.g === '1'); }
    if (a === 'thuhoi') { if (!confirm('Thu hồi tin này? Người khác sẽ không còn thấy nội dung (tệp đính kèm cũng bị xoá).')) return; try { const j = await goi('tc_thu_hoi', { tin: Number(t.dataset.id) }); if (!j || !j.ok) C.toast(tenLoi(j), 'bad'); } catch (x) { C.toast('Chưa làm được.', 'bad'); } return; }
    if (a === 'loai') { MOI.loai = t.dataset.l; MOI.chon = new Set(); return veMoiNd(false); }
    if (a === 'dm') return moDm(t.dataset.u);
    if (a === 'chon') { const u = t.dataset.u; MOI.chon.has(u) ? MOI.chon.delete(u) : MOI.chon.add(u); return veMoiNd(false); }
    if (a === 'bo') { MOI.chon.delete(t.dataset.u); return veMoiNd(false); }
    if (a === 'taoNhom') return taoNhom();
    if (a === 'doiTen') { const v = $('tcTenMoi').value.trim(); return v ? suaNhom({ ten: v }) : C.toast('Nhóm cần có tên.', 'bad'); }
    if (a === 'botNguoi') { if (confirm('Bớt người này khỏi nhóm?')) suaNhom({ bot: [t.dataset.u] }); return; }
    if (a === 'themNguoi') return themNguoi();
    if (a === 'chon2') { const u = t.dataset.u; MOI.chon.has(u) ? MOI.chon.delete(u) : MOI.chon.add(u); const cb = t.querySelector('input'); if (cb) cb.checked = MOI.chon.has(u); const b = $('tcThemXong'); if (b) { b.disabled = !MOI.chon.size; b.textContent = 'Thêm ' + (MOI.chon.size || ''); } return; }
    if (a === 'themXong') { const them = [...MOI.chon]; C.dongModalCoBack(); return suaNhom({ them }); }
    if (a === 'roi') { if (!confirm('Rời nhóm này? Bạn sẽ không còn xem được tin trong nhóm.')) return; const j = await goi('tc_nhom_roi', { cuoc: CUOC.id }); if (!j || !j.ok) return C.toast(tenLoi(j), 'bad'); C.dongModalCoBack(); CUOC = null; VIEW = 'ds'; DS = DS.filter(c => c.id !== t.dataset.id); taiDs(true); return veDs(); }
    if (a === 'chenDv') { const o = $('tcCdDs'), x = 'dv:' + t.dataset.ma; if (!new RegExp('(^|[,\\s])' + x + '($|[,\\s])', 'i').test(o.value)) o.value = (o.value.trim() ? o.value.trim().replace(/[,;]\s*$/, '') + ', ' : '') + x; return; }
    if (a === 'luuCd') { const bat = (K.querySelector('input[name=tcBat]:checked') || {}).value || '', ds = $('tcCdDs').value; const j = await goi('tc_cai_dat', { bat, ds }); if (!j || !j.ok) return C.toast(tenLoi(j), 'bad'); C.toast('Đã lưu. Người dùng mở lại app (hoặc tải lại trang) để thấy bong bóng chat.', 'ok'); C.baoCaiDat && C.baoCaiDat(); return; }
  }

  function mo(ctx, toi0) {
    C = ctx; dung(); TOI = toi0 || TOI || {}; MO_LUC = Date.now();
    if (!K.dataset.ganSk) { K.dataset.ganSk = '1'; K.addEventListener('click', bam); }
    if (!TOI.bat && TOI.quanLy) { VIEW = 'ds'; DS = []; veDs(); return; }
    if (VIEW === 'cuoc' && CUOC) { veCuoc(); veTin(true); danhDauDoc(); taiMoiNhat(); }
    else { VIEW = 'ds'; veDs(); }
    taiDs(true);
  }
  function dongKhiBack() {
    if (!K || !hien()) return false;
    if (VIEW === 'cuoc') { luuNhap(); VIEW = 'ds'; CUOC = null; taiDs(true); veDs(); return true; }
    if (VIEW === 'tep' || VIEW === 'tv') { VIEW = 'cuoc'; veCuoc(); veTin(true); return true; }
    if (VIEW === 'them') { veThanhVien(); VIEW = 'tv'; return true; }
    if (VIEW === 'moi' || VIEW === 'cd') { VIEW = 'ds'; veDs(); return true; }
    return false;
  }
  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.trochuyen = { mo, nhan, dangXem, dongKhiBack, vaoCuoc: id => { if (C) return vaoCuoc(id); } };
})();
