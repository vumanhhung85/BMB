/* ═══════════════════════════════════════════════════════════════════════════
   MODULE "QUẢN LÝ BẢO TRÌ" — cắm vào vỏ admin.html (25/12/2026): Bảo trì tách khỏi admin, do Phòng Bảo trì tự lo.
   - Lối vào Loại sự cố, Thời hạn & điều phối (dùng lại đúng thẻ Cài đặt của vỏ), Phiếu đã xoá, Báo cáo sự cố (BAOTRI.QUANTRI).
   - Phân quyền trong phòng (BAOTRI.PHAN_QUYEN): bt_quyen_list / bt_quyen_cap / bt_quyen_thu.
   - Chuyển việc xử lý sự cố khỏi tài khoản admin (chỉ admin bấm được): bt_chuyen_giao.
   Mọi id/lớp CSS bắt đầu bằng "mbq". Đăng ký window.BMB_MOD.baotriql = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, DL = null, LUOT = 0;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const boDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const TEN_Q = { 'BAOTRI.XEM': 'Xem', 'BAOTRI.BAO': 'Báo sự cố', 'BAOTRI.XACNHAN': 'Xác nhận', 'BAOTRI.TIEPNHAN': 'Tiếp nhận',
    'BAOTRI.DIEUPHOI': 'Giao kỹ thuật', 'BAOTRI.DONG': 'Đóng phiếu', 'BAOTRI.QUANTRI': 'Danh mục & thời hạn', 'BAOTRI.PHAN_QUYEN': 'Phân quyền' };
  const LOI = { FORBIDDEN: 'Tài khoản này không có quyền làm việc đó.', KHONG_TU_CAP: 'Không tự cấp quyền cho chính mình.',
    KHONG_TU_THU: 'Không tự thu quyền của chính mình.', KHONG_CO_TAI_KHOAN: 'Tài khoản không còn hoạt động.', KHONG_TIM_THAY: 'Quyền này không còn, tải lại nhé.',
    CHUA_CO_NGUOI_DIEU_PHOI: 'Chưa có người điều phối nào đã đăng nhập và nối Telegram.', UNKNOWN_ACTION: 'Máy chủ chưa cập nhật bản mới.' };
  const loiTxt = e => LOI[e && e.message] || 'Không làm được, kiểm tra mạng rồi thử lại.';

  const CSS = `
.mbq{animation:mbqLen .35s both}
@keyframes mbqLen{from{opacity:0;transform:translateY(8px)}}
.mbq-hero{border-radius:22px;padding:18px 20px;margin-bottom:14px;color:var(--hdr-txt);background:var(--hdr);box-shadow:var(--shadow);position:relative;overflow:hidden}
.mbq-hero::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at calc(100% - 60px) 20px,var(--acc),transparent 160px);opacity:.35;animation:mbqTho 6s ease-in-out infinite}
@keyframes mbqTho{50%{opacity:.6}}
.mbq-hero h3{font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:21px;margin:0 0 2px;position:relative}
.mbq-hero p{margin:0;opacity:.85;font-size:13px;position:relative}
.mbq-luoi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,42vw),1fr));gap:12px;margin-bottom:14px}
.mbq-o{border:0;text-align:left;cursor:pointer;border-radius:18px;padding:14px 16px;color:#fff;background:linear-gradient(135deg,var(--a),var(--b));box-shadow:var(--shadow);transition:transform .18s,filter .18s;font:inherit}
.mbq-o:hover{transform:translateY(-3px);filter:brightness(1.08)}
.mbq-o i{display:block;font-size:26px;font-style:normal;margin-bottom:6px}
.mbq-o b{display:block;font-size:15px}
.mbq-o span{display:block;font-size:12px;opacity:.9;margin-top:2px}
.mbq-the{border-radius:18px;border:1px solid var(--line-soft);border-left:6px solid var(--m,#E8892B);background:var(--card,var(--bg2));padding:14px 16px;margin-bottom:14px}
.mbq-the h4{margin:0 0 10px;font-size:16px}
.mbq-hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:12px;align-items:start}
.mbq-hang label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;min-width:0}
.mbq-hang input,.mbq-hang select{width:100%;box-sizing:border-box}
.mbq input,.mbq select{box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line-soft);background:var(--card,var(--bg2));color:inherit;font:inherit;font-size:14px;font-weight:400}
.mbq select[size] option{padding:6px 4px;border-radius:8px}
.mbq input:focus,.mbq select:focus{outline:2px solid var(--acc);outline-offset:1px}
.mbq-mota{font-size:12.5px;font-weight:400;color:var(--txt-mute);margin-top:2px}
.mbq-ds{max-height:340px;overflow:auto;display:flex;flex-direction:column;gap:8px;margin-top:8px;padding-right:4px}
.mbq-nguoi{border:1px solid var(--line-soft);border-radius:12px;padding:8px 10px}
.mbq-chip{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 10px;margin:4px 4px 0 0;font-size:12px;font-weight:700;background:color-mix(in srgb,#E8892B 18%,transparent)}
.mbq-chip button{border:0;background:none;cursor:pointer;color:var(--bad);font-weight:800;padding:0 2px;font-size:13px}
.mbq-tt{font-size:13.5px;line-height:1.7}
.mbq-goiy{font-size:12.5px;color:var(--txt-mute);margin-top:8px}
`;

  function mo(khung, ctx) {
    C = ctx; K = khung; DL = null;
    if (!$('mbqCss')) { const s = document.createElement('style'); s.id = 'mbqCss'; s.textContent = CSS; document.head.appendChild(s); }
    ve();
  }
  const goi = async (action, them) => { const j = await C.api(Object.assign({ action }, them || {})); if (!j || !j.ok) throw new Error((j && j.error) || 'LOI'); return j; };
  const oO = (id, a, b, bieuTuong, ten, mota) => `<button type="button" class="mbq-o" id="${id}" style="--a:${a};--b:${b}"><i>${bieuTuong}</i><b>${ten}</b><span>${mota}</span></button>`;

  function ve() {
    const laAdmin = C.phien().role === 'admin', qt = C.coQ('BAOTRI.QUANTRI'), pq = laAdmin || C.coQ('BAOTRI.PHAN_QUYEN');
    K.innerHTML = `<div class="mbq">
      <div class="mbq-hero"><h3>🛠️ Quản lý Bảo trì</h3><p>Danh mục, thời hạn xử lý và người làm Bảo trì.</p></div>
      <div class="mbq-luoi">
        ${qt ? oO('mbqLoai', '#D9632B', '#E8A12B', '🧩', 'Loại sự cố', 'Thêm, sửa, ẩn loại sự cố') : ''}
        ${qt ? oO('mbqSla', '#6A1FA0', '#B4459C', '⏱️', 'Thời hạn &amp; điều phối', 'Ngưỡng xử lý, cảnh báo, kỹ thuật tự nhận việc') : ''}
        ${qt ? oO('mbqXoa', '#A83A3A', '#D96A5B', '🗑️', 'Phiếu đã xoá', 'Xem ai xoá, lúc nào, vì sao') : ''}
        ${C.coQ('BAOTRI.XEM') ? oO('mbqBc', '#1F6FA0', '#2FA36B', '📊', 'Báo cáo sự cố', 'Số liệu theo chi nhánh, nhóm lỗi') : ''}
      </div>
      ${pq ? '<div id="mbqPq"><div class="mbq-the">⏳ Đang tải người làm Bảo trì…</div></div>' : ''}
    </div>`;
    const bam = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
    bam('mbqLoai', () => C.moMuc('cd:loaisuco'));
    bam('mbqSla', () => C.moMuc('cd:sla'));
    bam('mbqBc', () => C.moMuc('baocao'));
    bam('mbqXoa', () => C.moPhieuDaXoa());
    if (pq) taiPq();
  }

  async function taiPq() {
    const luot = ++LUOT, el = $('mbqPq');
    try { const r = await goi('bt_quyen_list'); if (luot !== LUOT || !el.isConnected) return; DL = r; vePq(el); }
    catch (e) { if (luot === LUOT && el.isConnected) el.innerHTML = `<div class="mbq-the" style="--m:var(--bad)">${esc(loiTxt(e))} <button type="button" class="btn btn-sm" id="mbqLai">Thử lại</button></div>`, $('mbqLai').onclick = taiPq; }
  }

  function vePq(el) {
    const r = DL, cg = r.chuyenGiao, nguoi = {};
    r.data.forEach(x => { (nguoi[x.taiKhoan] = nguoi[x.taiKhoan] || { hoTen: x.hoTen, ds: [] }).ds.push(x); });
    const tt = cg.nguoiDieuPhoi.length
      ? cg.nguoiDieuPhoi.map(n => `<div>👤 <b>${esc(n.hoTen)}</b> (${esc(n.taiKhoan)}): ${n.daDangNhap ? '✅ đã đăng nhập' : '⚠️ chưa đăng nhập'} · ${n.telegram ? '✅ đã nối Telegram' : '⚠️ chưa nối Telegram'}</div>`).join('')
      : '<div>⚠️ Chưa ai có đủ quyền tiếp nhận, giao kỹ thuật và đóng phiếu.</div>';
    el.innerHTML = `
      <div class="mbq-the"><h4>➕ Giao việc Bảo trì cho nhân viên</h4>
        <div class="mbq-hang">
          <label>Tài khoản<input id="mbqTim" placeholder="Gõ tên hoặc tên đăng nhập để lọc" autocomplete="off"><select id="mbqTk" size="6"></select></label>
          <label>Vai trong phòng<select id="mbqBo">${Object.entries(r.boQuyen).map(([k, v]) => `<option value="${k}"${k === 'dieu_phoi' ? ' selected' : ''}>${esc(v.ten)}</option>`).join('')}</select><span class="mbq-mota" id="mbqMoTa"></span></label>
        </div>
        <button type="button" class="btn btn-y" id="mbqCap" style="margin-top:10px">Cấp quyền</button>
        <div class="mbq-goiy">Kỹ thuật viên không cần cấp: nhận việc theo phiếu được giao. Tài khoản mới và đặt lại mật khẩu do quản trị (IT) làm.</div>
      </div>
      <div class="mbq-the" style="--m:#6A1FA0"><h4>👥 Đang có quyền Bảo trì (${Object.keys(nguoi).length})</h4>
        <input id="mbqLoc" placeholder="Lọc theo tên" autocomplete="off" style="width:100%;box-sizing:border-box">
        <div class="mbq-ds">${Object.entries(nguoi).map(([tk, n]) => `<div class="mbq-nguoi" data-k="${esc(boDau(n.hoTen + ' ' + tk))}"><b>${esc(n.hoTen)}</b> <small style="color:var(--txt-mute)">${esc(tk)}</small><div>${n.ds.map(x =>
          `<span class="mbq-chip" title="${esc(x.quyenTen)}">${esc(TEN_Q[x.quyen] || x.quyen)}${x.phamViTen && x.phamViTen !== 'Toàn chuỗi' ? ' · ' + esc(x.phamViTen) : ''}${x.thuDuoc ? `<button type="button" data-thu="${x.id}" aria-label="Thu quyền ${esc(TEN_Q[x.quyen] || x.quyen)} của ${esc(n.hoTen)}">✕</button>` : ''}</span>`).join('')}</div></div>`).join('') || '<div class="mbq-goiy">Chưa ai được cấp riêng.</div>'}</div>
      </div>
      <div class="mbq-the" style="--m:${cg.daChuyen ? '#2FA36B' : '#D64545'}"><h4>🔁 Việc xử lý sự cố và tài khoản admin</h4>
        <div class="mbq-tt"><div><b>${cg.daChuyen ? '✅ Đã chuyển giao: admin chỉ còn xem, xoá, khôi phục phiếu và không nhận tin sự cố.' : '⏳ Đang chạy song song: admin vẫn xử lý và nhận tin sự cố như cũ.'}</b></div>${tt}</div>
        ${r.laAdmin ? `<button type="button" class="btn ${cg.daChuyen ? 'btn-ghost' : 'btn-bad'}" id="mbqChuyen" style="margin-top:10px"${!cg.daChuyen && !cg.sanSang ? ' disabled' : ''}>${cg.daChuyen ? 'Trả việc xử lý sự cố về admin' : 'Chuyển giao: admin thôi xử lý sự cố'}</button>
          ${!cg.daChuyen && !cg.sanSang ? '<div class="mbq-goiy">Nút mở khi có ít nhất 1 người điều phối đã đăng nhập và nối Telegram.</div>' : ''}` : '<div class="mbq-goiy">Quản trị (IT) là người bấm chuyển giao.</div>'}
      </div>`;
    const veTk = () => {
      const k = boDau($('mbqTim').value), cu = $('mbqTk').value;
      $('mbqTk').innerHTML = r.taiKhoan.filter(t => !k || boDau(t.hoTen + ' ' + t.taiKhoan).includes(k)).map(t => `<option value="${esc(t.taiKhoan)}">${esc(t.hoTen)} · ${esc(t.taiKhoan)}</option>`).join('');
      $('mbqTk').value = cu;
    };
    const moTa = () => { const b = r.boQuyen[$('mbqBo').value]; $('mbqMoTa').textContent = b ? 'Gồm: ' + b.quyen.map(q => TEN_Q[q] || q).join(', ') : ''; };
    veTk(); moTa();
    $('mbqTim').oninput = veTk; $('mbqBo').onchange = moTa;
    $('mbqLoc').oninput = () => { const k = boDau($('mbqLoc').value); el.querySelectorAll('.mbq-nguoi').forEach(n => { n.style.display = n.dataset.k.includes(k) ? '' : 'none'; }); };
    $('mbqCap').onclick = async () => {
      const tk = $('mbqTk').value; if (!tk) return C.toast('Chọn tài khoản trong danh sách', 'bad');
      $('mbqCap').disabled = true;
      try { const x = await goi('bt_quyen_cap', { taikhoan: tk, boQuyen: $('mbqBo').value }); C.toast(x.them ? 'Đã cấp ' + x.them + ' quyền' : 'Người này đã có đủ các quyền đó', 'ok'); taiPq(); }
      catch (e) { C.toast(loiTxt(e), 'bad'); $('mbqCap').disabled = false; }
    };
    el.querySelectorAll('[data-thu]').forEach(b => b.onclick = async () => {
      if (!confirm('Thu quyền này? Có hiệu lực ngay.')) return;
      try { await goi('bt_quyen_thu', { id: +b.dataset.thu }); C.toast('Đã thu quyền', 'ok'); taiPq(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
    });
    const nut = $('mbqChuyen');
    if (nut) nut.onclick = async () => {
      const bat = !cg.daChuyen;
      if (!confirm(bat ? 'Từ giờ tài khoản admin không tiếp nhận, giao việc, đóng phiếu và không nhận tin sự cố nữa. Chuyển giao?' : 'Trả việc xử lý sự cố và tin sự cố về tài khoản admin?')) return;
      nut.disabled = true;
      try { await goi('bt_chuyen_giao', { bat }); C.toast(bat ? 'Đã chuyển giao cho Phòng Bảo trì' : 'Đã trả về admin', 'ok'); await C.napLaiQuyen(); if (el.isConnected) taiPq(); }
      catch (e) { C.toast(loiTxt(e), 'bad'); nut.disabled = false; }
    };
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.baotriql = { mo, dongKhiBack: () => false };
})();
