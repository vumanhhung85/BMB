/* ═════════════════════════════════════════════════════════════════
   MODULE "QC CHI NHÁNH" — cắm vào vỏ admin.html (29/12/2026), theo "Sơ đồ quy trình đánh giá QA.QC chi nhánh V2" (anh Hải, BMB).
   ĐỢT 1: tạo ticket kiểm tra (CH trực tiếp / Camera), rà checklist, ghi lỗi QC-01..10 (TC / CP / CCP), đính ảnh hoặc link minh chứng, gửi.
   Không lỗi nào → "Đạt 100%". Chốt với quản lý cửa hàng, điểm, Action Plan, 8 phòng ban: ĐỢT SAU (chờ BMB trả lời).
   Checklist, tên mã lỗi, người nhận cảnh báo CCP là cấu hình (quyền QC.DANHMUC), không cứng trong code. Máy chủ: mod/qc.js (Worker).
   Mọi id/lớp CSS bắt đầu bằng "mqc". Đăng ký window.BMB_MOD.qc = { mo(khung, ctx, view), dongKhiBack() }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TQ = null, DS = [], CT = null, VIEW = 'ds', LOC = '', MO_FORM = false, DANG = false, CH = null;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MUC = { TC: ['Tiêu chuẩn', '#2563eb', '🔵'], CP: ['Trọng yếu ×2', '#d97706', '🟠'], CCP: ['Nghiêm trọng 0đ', '#dc2626', '🔴'] };
  const TT = { nhap: ['Nháp', '#7C6A99', '📝'], cho_sm: ['Đã gửi · chờ chốt với quản lý CH', '#d97706', '📨'], dat100: ['Đạt 100%', '#16a34a', '🏆'] };
  const KQ = { dat: ['Đạt', '#16a34a'], khong: ['Không đạt', '#dc2626'], na: ['Không áp dụng', '#64748b'] };
  const LOI = {
    CHUA_CO_CHECKLIST: 'Chưa nạp checklist cho hình thức này. Người có quyền Danh mục vào ⚙️ Cấu hình để nạp.',
    THIEU_NGUOI_DI_KEM: 'Kiểm tra tại cửa hàng cần ghi người đi kèm.', KHONG_CO_CHI_NHANH: 'Chi nhánh không hợp lệ hoặc đã ngừng.',
    FORBIDDEN: 'Bạn không có quyền làm việc này.', DA_GUI_KHONG_SUA: 'Ticket đã gửi nên không sửa được.', KHONG_TIM_THAY: 'Không tìm thấy (hoặc không thuộc phạm vi của bạn).',
    THIEU_HANG_MUC: 'Còn hạng mục checklist chưa rà. Rà hết rồi gửi lại.', THIEU_MINH_CHUNG: 'Có lỗi chưa có minh chứng. Đính ảnh hoặc link rồi gửi lại.',
    CO_MUC_KHONG_DAT_CHUA_GHI_LOI: 'Có hạng mục "Không đạt" nhưng chưa ghi lỗi nào. Hãy ghi lỗi tương ứng.',
    THIEU_MO_TA: 'Cần mô tả lỗi.', ANH_KHONG_HOP_LE: 'Ảnh không hợp lệ (chỉ JPG, PNG, WebP).', ANH_QUA_LON: 'Ảnh quá lớn.', LINK_KHONG_HOP_LE: 'Link phải bắt đầu bằng http hoặc https.',
    QUA_SO_MINH_CHUNG: 'Một lỗi tối đa 12 minh chứng.', DANH_MUC_KHONG_HOP_LE: 'Chọn mã lỗi QC.', KHONG_CO_TAI_KHOAN: 'Tài khoản không tồn tại.'
  };
  const tenLoi = e => LOI[e && e.message] || (e && e.message) || 'Có lỗi, thử lại.';
  const dmy = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };

  const CSS = `
.mqc{animation:mqcLen .35s both;--q1:#0ea5a4;--q2:#7c3aed}
@keyframes mqcLen{from{opacity:0;transform:translateY(8px)}}
@keyframes mqcNay{50%{transform:translateY(-6px) rotate(-5deg)}}
@keyframes mqcQuet{to{transform:rotate(360deg)}}
.mqc-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#ecfeff;background:radial-gradient(circle at 92% 0%,#a78bfa,transparent 45%),linear-gradient(120deg,#0f766e,#0ea5a4 55%,#6d28d9)}
.mqc-hero::before{content:"";position:absolute;inset:-60%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.2),transparent 20%);animation:mqcQuet 15s linear infinite;pointer-events:none}
.mqc-hero .bay{position:absolute;right:14px;top:4px;font-size:56px;opacity:.3;animation:mqcNay 4s ease-in-out infinite;pointer-events:none}
.mqc-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#fff}
.mqc-hero p{position:relative;margin:0;font-size:13.5px;opacity:.93;max-width:720px}
.mqc-nut{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
.mqc-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mqc-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer}
.mqc-tabs button.on{background:var(--q1);color:#fff;border-color:var(--q1);box-shadow:0 6px 16px -8px var(--q1)}
.mqc-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.mqc-the{position:relative;overflow:hidden;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px;box-shadow:var(--shadow-sm);cursor:pointer;transition:transform .2s,box-shadow .2s}
.mqc-the:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mqc-the::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--m,#0ea5a4),var(--q2))}
.mqc-the h4{margin:4px 0 4px;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif}
.mqc-chip{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#64748b);border-radius:999px;padding:2px 10px;white-space:nowrap}
.mqc-dong{display:flex;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--txt-dim);margin:4px 0;align-items:center}
.mqc-ccp{background:#dc2626;color:#fff;border-radius:999px;padding:1px 9px;font-weight:800;font-size:11.5px;animation:mqcNhay 1.4s ease-in-out infinite}
@keyframes mqcNhay{50%{opacity:.55}}
.mqc-pan{background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow-sm)}
.mqc-pan h3{margin:0 0 8px;font:800 16px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif}
.mqc-luoi2{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.mqc-pan label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700}
.mqc-pan input,.mqc-pan select,.mqc-pan textarea{padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--surface));color:var(--txt);font:inherit;font-size:13.5px}
.mqc-pan textarea{min-height:76px;resize:vertical}
.mqc-nhom{font-weight:800;margin:12px 0 4px;color:var(--q2)}
.mqc-muc{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-bottom:1px dashed var(--line-soft)}
.mqc-muc>span{flex:1 1 220px;font-size:13.5px}
.mqc-kq{display:flex;gap:4px}
.mqc-kq button{border:1.5px solid var(--line);background:var(--surface);color:var(--txt);border-radius:10px;padding:5px 11px;font-weight:700;font-size:12.5px;cursor:pointer}
.mqc-kq button.on{color:#fff;border-color:var(--m);background:var(--m)}
.mqc-kq button:disabled{opacity:.6;cursor:default}
.mqc-loi{border:1px solid var(--line-soft);border-left:6px solid var(--m,#64748b);border-radius:14px;padding:10px 12px;margin:8px 0;background:var(--surface)}
.mqc-anh{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
.mqc-anh a{display:block;width:84px;height:84px;border-radius:12px;overflow:hidden;border:1px solid var(--line);position:relative}
.mqc-anh a img{width:100%;height:100%;object-fit:cover}
.mqc-anh .lk{width:auto;height:auto;padding:6px 10px;font-size:12.5px;background:var(--sel);color:var(--txt);text-decoration:none}
.mqc-anh .x{position:absolute;right:2px;top:2px;background:rgba(0,0,0,.6);color:#fff;border-radius:99px;width:20px;height:20px;line-height:20px;text-align:center;font-size:12px;cursor:pointer}
.mqc-canh{background:var(--warn-bg);color:var(--warn);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mqc-bad{background:var(--bad-bg,#fee2e2);color:var(--bad,#b91c1c);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mqc-trong{text-align:center;padding:34px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mqc-trong .big{font-size:44px;display:inline-block;animation:mqcNay 3s ease-in-out infinite}
.mqc-nk{font-size:12.5px;color:var(--txt-dim);padding:3px 0}
`;

  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  async function chay(fn) { try { return await fn(); } catch (e) { C.toast(tenLoi(e), 'bad'); return null; } }

  /** Nén ảnh về cạnh dài ≤ 1600px, JPEG 0.82 → data URL (giảm tải mạng 4G ở cửa hàng). */
  function nenAnh(file) {
    return new Promise((ok, loi) => {
      const fr = new FileReader();
      fr.onerror = () => loi(new Error('ANH_KHONG_HOP_LE'));
      fr.onload = () => {
        const im = new Image();
        im.onerror = () => loi(new Error('ANH_KHONG_HOP_LE'));
        im.onload = () => {
          const t = Math.min(1, 1600 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.round(im.width * t); cv.height = Math.round(im.height * t);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          ok(cv.toDataURL('image/jpeg', 0.82));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* ───────── Màn danh sách ───────── */
  function veHero(phu) {
    return `<div class="mqc-hero"><span class="bay">🕵️</span><h2>QC chi nhánh</h2><p>${phu}</p></div>`;
  }
  function veDs() {
    const quyen = TQ.quyen, ds = DS.filter(t => !LOC || t.trangThai === LOC);
    const dem = k => DS.filter(t => !k || t.trangThai === k).length;
    K.innerHTML = `<div class="mqc">${veHero('Kiểm tra chi nhánh theo checklist, ghi lỗi QC-01…10, đính minh chứng. Đợt này: tạo ticket, ghi lỗi, gửi đi. Chốt với quản lý cửa hàng và Action Plan làm ở đợt sau.')}
      <div class="mqc-nut">${quyen.tao ? '<button class="btn btn-y" type="button" data-moi>＋ Kiểm tra mới</button>' : ''}
        ${quyen.danhMuc ? '<button class="btn btn-sm" type="button" data-cauhinh>⚙️ Cấu hình checklist & mã lỗi</button>' : ''}
        <button class="btn btn-sm" type="button" data-tai>↻ Tải lại</button></div>
      ${MO_FORM ? veForm() : ''}
      <div class="mqc-tabs">${[['', 'Tất cả'], ['nhap', 'Nháp'], ['cho_sm', 'Đã gửi'], ['dat100', 'Đạt 100%']].map(([k, n]) => `<button type="button" data-loc="${k}" class="${LOC === k ? 'on' : ''}">${n} (${dem(k)})</button>`).join('')}</div>
      ${ds.length ? `<div class="mqc-luoi">${ds.map(veThe).join('')}</div>` : `<div class="mqc-trong"><div class="big">🔎</div><div>Chưa có ticket nào${quyen.tao ? '. Bấm “Kiểm tra mới” để bắt đầu.' : '.'}</div></div>`}</div>`;
  }
  function veThe(t) {
    const [tn, m, ic] = TT[t.trangThai] || [t.trangThaiTen, '#64748b', '•'];
    return `<div class="mqc-the" style="--m:${m}" data-mo="${t.id}"><h4>${esc(t.chiNhanh.ten)}</h4>
      <div class="mqc-dong"><span class="mqc-chip">${ic} ${esc(tn)}</span>${t.coCcp ? '<span class="mqc-ccp">CCP</span>' : ''}</div>
      <div class="mqc-dong">🧾 ${esc(t.ma)} · ${esc(t.hinhThucTen)}</div>
      <div class="mqc-dong">⚠️ ${t.soLoi} lỗi${t.soCcp ? ' (' + t.soCcp + ' CCP)' : ''} · 👤 ${esc(t.nguoiTao)} · ${esc(dmy(t.taoLuc))}</div></div>`;
  }
  function veForm() {
    const cn = TQ.chiNhanhTao;
    return `<div class="mqc-pan"><h3>＋ Kiểm tra mới</h3><div class="mqc-luoi2">
      <label>Chi nhánh<select id="mqcCn">${cn.map(c => `<option value="${esc(c.id)}">${esc(c.ten)}</option>`).join('')}</select></label>
      <label>Hình thức<select id="mqcHt"><option value="ch">Cửa hàng trực tiếp (có người đi kèm)</option><option value="camera">Camera online</option></select></label>
      <label id="mqcDkW">Người đi kèm (quản lý/nhân viên cửa hàng)<input id="mqcDk" maxlength="120"></label>
      <label id="mqcCamW" hidden>Khung giờ camera đã xem (từ – đến)<div style="display:flex;gap:6px"><input id="mqcCt" placeholder="08:00" maxlength="40"><input id="mqcCd" placeholder="10:00" maxlength="40"></div></label>
      <label style="grid-column:1/-1">Ghi chú<input id="mqcGc" maxlength="500"></label></div>
      <div class="mqc-nut" style="margin:10px 0 0"><button class="btn btn-y" type="button" data-tao>Tạo ticket nháp</button><button class="btn btn-sm" type="button" data-dong-form>Đóng</button></div>
      ${cn.length ? '' : '<div class="mqc-bad">Bạn chưa được giao chi nhánh nào để kiểm tra.</div>'}</div>`;
  }

  /* ───────── Màn chi tiết ticket ───────── */
  function veCt() {
    const t = CT.ticket, sua = CT.suaDuoc, [tn, m, ic] = TT[t.trangThai] || [t.trangThaiTen, '#64748b', '•'];
    const daRa = CT.muc.filter(x => x.ketQua).length, nhom = [];
    CT.muc.forEach(x => { let g = nhom.find(n => n.ten === x.nhom); if (!g) nhom.push(g = { ten: x.nhom, ds: [] }); g.ds.push(x); });
    K.innerHTML = `<div class="mqc">${veHero(esc(t.chiNhanh.ten) + ' · ' + esc(t.hinhThucTen) + ' · ' + esc(t.ma))}
      <div class="mqc-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button>
        <span class="mqc-chip" style="--m:${m}">${ic} ${esc(tn)}</span>${t.coCcp ? '<span class="mqc-ccp">CCP</span>' : ''}</div>
      <div class="mqc-pan"><div class="mqc-dong">👤 ${esc(t.nguoiTao)} · ${esc(dmy(t.taoLuc))}${t.nguoiDiKem ? ' · Người đi kèm: ' + esc(t.nguoiDiKem) : ''}${t.cameraTu ? ' · Camera ' + esc(t.cameraTu) + '–' + esc(t.cameraDen) : ''}</div>
        ${t.ghiChu ? `<div class="mqc-dong">📝 ${esc(t.ghiChu)}</div>` : ''}
        ${t.trangThai === 'cho_sm' ? '<div class="mqc-canh">Đã gửi. Bước chốt với quản lý cửa hàng (24 giờ) làm ở đợt sau, hiện ticket dừng ở đây.</div>' : ''}
        ${t.trangThai === 'dat100' ? '<div class="mqc-canh" style="background:#dcfce7;color:#166534">Không có lỗi: đạt 100%.</div>' : ''}</div>
      <div class="mqc-pan"><h3>1 · Rà checklist (${daRa}/${CT.muc.length})</h3>
        ${nhom.map(g => `<div class="mqc-nhom">${esc(g.ten || 'Chung')}</div>${g.ds.map(x => `<div class="mqc-muc"><span>${esc(x.ten)}</span><div class="mqc-kq">
          ${Object.keys(KQ).map(k => `<button type="button" data-tick="${x.id}" data-kq="${k}" style="--m:${KQ[k][1]}" class="${x.ketQua === k ? 'on' : ''}" ${sua ? '' : 'disabled'}>${KQ[k][0]}</button>`).join('')}</div></div>`).join('')}`).join('')}</div>
      <div class="mqc-pan"><h3>2 · Lỗi và minh chứng (${CT.loi.length})</h3>
        ${CT.loi.length ? CT.loi.map(veLoi).join('') : '<div class="mqc-dong">Chưa ghi lỗi nào. Không có lỗi thì gửi để ra “Đạt 100%”.</div>'}
        ${sua ? veFormLoi() : ''}</div>
      ${sua ? `<div class="mqc-nut"><button class="btn btn-y" type="button" data-gui>📨 Gửi ticket</button><button class="btn btn-sm" type="button" data-xoa style="color:#dc2626">🗑 Xoá nháp</button></div>
        <div id="mqcLoiGui"></div>` : ''}
      <div class="mqc-pan"><h3>Nhật ký</h3>${CT.nhatKy.map(n => `<div class="mqc-nk">${esc(dmy(n.luc))} · ${esc(n.ai)} · ${esc(n.hanhDong)} ${esc(n.noiDung)}</div>`).join('')}</div></div>`;
  }
  function veLoi(l) {
    const [mn, m, ic] = MUC[l.mucDo] || [l.mucDo, '#64748b', ''], sua = CT.suaDuoc, mc = CT.minhChung.filter(x => x.loiId === l.id);
    return `<div class="mqc-loi" style="--m:${m}"><div class="mqc-dong"><span class="mqc-chip" style="--m:${m}">${ic} ${esc(mn)}</span>
      <b>${esc(l.danhMuc)}${l.danhMucTen ? ' · ' + esc(l.danhMucTen) : ''}</b>${l.theoDoi ? '<span class="mqc-chip" style="--m:#7c3aed">Lỗi theo dõi</span>' : ''}</div>
      <div>${esc(l.moTa)}</div>
      <div class="mqc-anh">${mc.map(x => x.loai === 'anh' ? `<a href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="" loading="lazy">${sua ? `<span class="x" data-mcxoa="${x.id}">×</span>` : ''}</a>`
        : `<a class="lk" href="${esc(x.link)}" target="_blank" rel="noopener">🔗 ${esc(x.moTa || 'Link')}${sua ? ` <span data-mcxoa="${x.id}" style="cursor:pointer">×</span>` : ''}</a>`).join('') || '<span class="mqc-dong">Chưa có minh chứng</span>'}</div>
      ${sua ? `<div class="mqc-nut" style="margin:6px 0 0"><label class="btn btn-sm" style="cursor:pointer">📷 Thêm ảnh<input type="file" accept="image/*" capture="environment" multiple hidden data-anh="${l.id}"></label>
        <button class="btn btn-sm" type="button" data-link="${l.id}">🔗 Thêm link (camera, POS)</button>
        <button class="btn btn-sm" type="button" data-loixoa="${l.id}" style="color:#dc2626">Xoá lỗi</button></div>` : ''}</div>`;
  }
  function veFormLoi() {
    return `<div class="mqc-pan" style="margin:10px 0 0;background:var(--sel)"><div class="mqc-luoi2">
      <label>Mã lỗi<select id="mqcDm">${TQ.loi.filter(x => !x.an).map(x => `<option value="${esc(x.ma)}">${esc(x.ma)}${x.ten ? ' · ' + esc(x.ten) : ' (chưa đặt tên)'}</option>`).join('')}</select></label>
      <label>Mức độ<select id="mqcMd">${Object.keys(MUC).map(k => `<option value="${k}">${MUC[k][2]} ${MUC[k][0]}</option>`).join('')}</select></label>
      <label style="grid-column:1/-1">Mô tả lỗi<textarea id="mqcMt" maxlength="600"></textarea></label>
      <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="mqcTd" style="width:auto"> Lỗi theo dõi (cần bằng chứng có trước giờ QC)</label></div>
      <div class="mqc-nut" style="margin:10px 0 0"><button class="btn btn-sm btn-y" type="button" data-loiluu>＋ Ghi lỗi</button></div></div>`;
  }

  /* ───────── Màn cấu hình ───────── */
  function veCauHinh() {
    const so = ht => (CH.muc || []).filter(x => x.hinhThuc === ht && !x.an).length;
    const ban = ht => ((CH.muc || []).find(x => x.hinhThuc === ht && !x.an) || {}).ban || '';
    K.innerHTML = `<div class="mqc">${veHero('Cấu hình: nạp checklist, đặt tên mã lỗi QC-01…10, người nhận cảnh báo CCP. Không đoán tiêu chí: BMB gửi bản nào thì nạp bản đó.')}
      <div class="mqc-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button></div>
      <div class="mqc-pan"><h3>Mã lỗi QC-01…10</h3>${CH.loi.map(x => `<div class="mqc-muc"><span><b>${esc(x.ma)}</b></span>
        <input data-dmten="${esc(x.ma)}" value="${esc(x.ten)}" placeholder="Tên nhóm lỗi (chờ BMB)" maxlength="120" style="flex:2 1 260px;padding:7px 10px;border-radius:10px;border:1.5px solid var(--line)">
        <button class="btn btn-sm" type="button" data-dmluu="${esc(x.ma)}">Lưu</button></div>`).join('')}</div>
      <div class="mqc-pan"><h3>Nạp checklist</h3><div class="mqc-dong">Đang dùng: Cửa hàng ${so('ch')} hạng mục ${esc(ban('ch'))} · Camera ${so('camera')} hạng mục ${esc(ban('camera'))}. Nạp mới sẽ thay bộ đang dùng; ticket đã tạo giữ nguyên bản cũ.</div>
        <div class="mqc-luoi2" style="margin-top:8px"><label>Hình thức<select id="mqcClHt"><option value="ch">Cửa hàng (Checklist CH)</option><option value="camera">Camera</option></select></label>
        <label>Phiên bản<input id="mqcClBan" placeholder="Ver 5" maxlength="20"></label>
        <label style="grid-column:1/-1">Dán danh sách, mỗi dòng một hạng mục, dạng <i>Nhóm | Hạng mục</i> (không có nhóm thì chỉ ghi hạng mục)<textarea id="mqcClTxt" style="min-height:140px"></textarea></label></div>
        <div class="mqc-nut" style="margin:10px 0 0"><button class="btn btn-y btn-sm" type="button" data-clnap>Nạp checklist</button></div></div>
      <div class="mqc-pan"><h3>Người nhận cảnh báo khẩn CCP</h3><div class="mqc-dong">Tên đăng nhập, cách nhau dấu phẩy. Gửi qua Telegram cá nhân (người đó phải đã nối Telegram); giờ yên lặng 23:00–07:00 vẫn gửi nhưng không kêu.</div>
        <div class="mqc-nut" style="margin-top:8px"><input id="mqcCcp" value="${esc((CH.ccpNhan || []).join(', '))}" style="flex:1 1 260px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line)"><button class="btn btn-sm btn-y" type="button" data-ccpluu>Lưu</button></div></div></div>`;
  }

  /* ───────── Việc ───────── */
  async function taiDs() {
    TQ = await goi('qc_tong_quan');
    DS = (await goi('qc_ds')).ds;
  }
  async function taiCt(id) { CT = await goi('qc_chi_tiet', { id }); }
  async function ve() { VIEW === 'ct' && CT ? veCt() : VIEW === 'ch' && CH ? veCauHinh() : (VIEW = 'ds', veDs()); C.baoView && C.baoView(VIEW === 'ds' ? '' : VIEW); }
  async function lamMoi() { await taiDs(); if (VIEW === 'ct' && CT) await taiCt(CT.ticket.id); await ve(); }
  const cuon = async fn => { const y = window.scrollY; await fn(); window.scrollTo(0, y); };

  async function click(e) {
    const t = e.target.closest('[data-moi],[data-cauhinh],[data-tai],[data-loc],[data-mo],[data-tao],[data-dong-form],[data-ve],[data-tick],[data-loiluu],[data-loixoa],[data-mcxoa],[data-link],[data-gui],[data-xoa],[data-dmluu],[data-clnap],[data-ccpluu]');
    if (!t || DANG) return;
    const d = t.dataset; DANG = true;
    try {
      if ('moi' in d) { MO_FORM = true; veDs(); const ht = $('mqcHt'); if (ht) ht.onchange = () => { $('mqcDkW').hidden = ht.value !== 'ch'; $('mqcCamW').hidden = ht.value === 'ch'; }; }
      else if ('dongForm' in d) { MO_FORM = false; veDs(); }
      else if ('cauhinh' in d) { CH = await goi('qc_tong_quan'); VIEW = 'ch'; await ve(); }
      else if ('tai' in d) { await lamMoi(); }
      else if ('loc' in d) { LOC = d.loc; veDs(); }
      else if ('mo' in d) { await taiCt(Number(d.mo)); VIEW = 'ct'; await ve(); window.scrollTo(0, 0); }
      else if ('ve' in d) { VIEW = 'ds'; CT = null; await lamMoi(); }
      else if ('tao' in d) {
        const r = await chay(() => goi('qc_tao', { chiNhanhId: $('mqcCn').value, hinhThuc: $('mqcHt').value, nguoiDiKem: $('mqcDk').value, cameraTu: $('mqcCt').value, cameraDen: $('mqcCd').value, ghiChu: $('mqcGc').value }));
        if (r) { MO_FORM = false; await taiDs(); await taiCt(r.id); VIEW = 'ct'; await ve(); window.scrollTo(0, 0); C.toast('Đã tạo ticket nháp', 'ok'); }
      }
      else if ('tick' in d) { const r = await chay(() => goi('qc_muc_tick', { id: CT.ticket.id, mucId: Number(d.tick), ketQua: d.kq })); if (r) await cuon(async () => { await taiCt(CT.ticket.id); veCt(); }); }
      else if ('loiluu' in d) {
        const r = await chay(() => goi('qc_loi_luu', { id: CT.ticket.id, danhMuc: $('mqcDm').value, mucDo: $('mqcMd').value, moTa: $('mqcMt').value, theoDoi: $('mqcTd').checked }));
        if (r) { await taiCt(CT.ticket.id); veCt(); C.toast('Đã ghi lỗi. Đính minh chứng cho lỗi này nhé.', 'ok'); }
      }
      else if ('loixoa' in d) { if (confirm('Xoá lỗi này và minh chứng của nó?')) { const r = await chay(() => goi('qc_loi_xoa', { id: CT.ticket.id, loiId: Number(d.loixoa) })); if (r) await cuon(async () => { await taiCt(CT.ticket.id); veCt(); }); } }
      else if ('mcxoa' in d) { e.preventDefault(); const r = await chay(() => goi('qc_mc_xoa', { id: CT.ticket.id, mcId: Number(d.mcxoa) })); if (r) await cuon(async () => { await taiCt(CT.ticket.id); veCt(); }); }
      else if ('link' in d) {
        const lk = prompt('Dán link video/camera hoặc báo cáo POS (bắt đầu bằng https://):'); if (lk) {
          const mt = prompt('Ghi chú ngắn cho link (ví dụ: Camera sảnh 09:15):') || '';
          const r = await chay(() => goi('qc_mc_them', { id: CT.ticket.id, loiId: Number(d.link), loai: 'link', link: lk.trim(), moTa: mt })); if (r) await cuon(async () => { await taiCt(CT.ticket.id); veCt(); }); }
      }
      else if ('gui' in d) {
        const el = $('mqcLoiGui'); el.innerHTML = '';
        try { const r = await goi('qc_gui', { id: CT.ticket.id }); await taiDs(); await taiCt(CT.ticket.id); veCt(); C.toast(r.trangThai === 'dat100' ? 'Đạt 100%. Đã lưu.' : 'Đã gửi' + (r.soCcp ? (r.daBaoCcp ? ' và báo khẩn CCP' : ' (có lỗi CCP, chưa cài người nhận cảnh báo)') : '') + '.', 'ok'); }
        catch (er) { el.innerHTML = '<div class="mqc-bad">' + esc(tenLoi(er)) + (er.j && er.j.soChua ? ' (còn ' + er.j.soChua + ' hạng mục)' : '') + '</div>'; el.scrollIntoView({ block: 'center' }); }
      }
      else if ('xoa' in d) { if (confirm('Xoá ticket nháp này?')) { const r = await chay(() => goi('qc_huy', { id: CT.ticket.id })); if (r) { VIEW = 'ds'; CT = null; await lamMoi(); C.toast('Đã xoá nháp', 'ok'); } } }
      else if ('dmluu' in d) { const inp = K.querySelector('[data-dmten="' + d.dmluu + '"]'); const r = await chay(() => goi('qc_dm_loi_luu', { ma: d.dmluu, ten: inp.value })); if (r) C.toast('Đã lưu ' + d.dmluu, 'ok'); }
      else if ('clnap' in d) {
        const rows = $('mqcClTxt').value.split('\n').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('|'); return i < 0 ? { nhom: '', ten: x } : { nhom: x.slice(0, i).trim(), ten: x.slice(i + 1).trim() }; });
        if (rows.length && confirm('Nạp ' + rows.length + ' hạng mục và thay bộ đang dùng của hình thức này?')) {
          const r = await chay(() => goi('qc_checklist_nhap', { hinhThuc: $('mqcClHt').value, ban: $('mqcClBan').value, rows }));
          if (r) { CH = await goi('qc_tong_quan'); veCauHinh(); C.toast('Đã nạp ' + r.soMuc + ' hạng mục', 'ok'); }
        }
      }
      else if ('ccpluu' in d) {
        const ds = $('mqcCcp').value.split(',').map(x => x.trim()).filter(Boolean);
        const r = await chay(() => goi('qc_cai_luu', { ccpNhan: ds })); if (r) C.toast('Đã lưu người nhận cảnh báo CCP', 'ok');
      }
    } finally { DANG = false; }
  }
  async function doiFile(e) {
    const f = e.target; if (!f.matches || !f.matches('[data-anh]') || !f.files.length) return;
    const loiId = Number(f.dataset.anh), ds = Array.from(f.files); f.value = ''; DANG = true;
    try {
      C.toast('Đang tải ' + ds.length + ' ảnh…', 'ok');
      for (const file of ds) {
        const du = await chay(() => nenAnh(file)); if (!du) continue;
        await chay(() => goi('qc_mc_them', { id: CT.ticket.id, loiId, loai: 'anh', dataUrl: du }));
      }
      await cuon(async () => { await taiCt(CT.ticket.id); veCt(); });
    } finally { DANG = false; }
  }

  async function mo(khung, ctx) {
    C = ctx;
    if (!$('mqcCss')) { const st = document.createElement('style'); st.id = 'mqcCss'; st.textContent = CSS; document.head.appendChild(st); }
    if (K !== khung) { K = khung; K.addEventListener('click', click); K.addEventListener('change', doiFile); }
    K.innerHTML = '<div class="mqc-trong"><div class="big">⏳</div><div>Đang mở QC chi nhánh…</div></div>';
    try { await taiDs(); VIEW = 'ds'; CT = null; MO_FORM = false; await ve(); }
    catch (e) { K.innerHTML = '<div class="mqc-trong"><div class="big">📡</div><div>' + esc(tenLoi(e)) + '</div></div>'; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.qc = {
    mo: mo,
    dongKhiBack: function () { if (VIEW !== 'ds') { VIEW = 'ds'; CT = null; lamMoi(); return true; } return false; }
  };
})();
