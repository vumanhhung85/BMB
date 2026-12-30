/* ═════════════════════════════════════════════════════════════════
   MODULE "CẤP VĂN PHÒNG PHẨM" — cắm vào vỏ admin.html (30/12/2026), theo "Quy định quản lý văn phòng phẩm BMB" (BẢN DỰ THẢO) và mẫu "BMB Bảng đề nghị cấp VPP".
   Quản lý chi nhánh / trưởng bộ phận lập phiếu → quản lý vùng / trưởng bộ phận duyệt (sửa được số lượng) → Nhân sự tiếp nhận, tổng hợp cả chuỗi, đặt mua
   → bên nhận xác nhận đủ / thiếu / sai / hỏng kèm ảnh. Đây là việc XIN HÀNG, không phải xin chi tiền (khi mua, Nhân sự lập phiếu bên Thanh toán như hiện nay).
   CHƯA CÓ (chờ BMB trả lời): bước duyệt ngân sách, định mức, nhập - xuất - tồn.
   Danh mục món, mốc ngày, công tắc cho chi nhánh là cấu hình (Nhân sự sửa). Máy chủ: mod/vpp.js (Worker). Mọi id/lớp CSS bắt đầu bằng "mv".
   Đăng ký window.BMB_MOD.vpp = { mo(khung, ctx, view), dongKhiBack() }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TQ = null, DS = [], CT = null, TH = null, VIEW = 'ds', LOC = null, FORM = null, DIRTY = false, DANG = false, CHON = {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TT = {
    nhap: ['Nháp', '#7C6A99', '📝'], cho_duyet: ['Chờ duyệt cấp 1', '#d97706', '⏳'], cho_ns: ['Chờ Nhân sự tiếp nhận', '#2563eb', '📥'],
    da_duyet: ['Đã duyệt, chờ đặt mua', '#0891b2', '✅'], da_dat: ['Đã đặt mua, chờ nhận hàng', '#7c3aed', '🚚'], da_nhan: ['Đã nhận hàng', '#16a34a', '🏁'],
    co_van_de: ['Nhận hàng có vấn đề', '#dc2626', '⚠️'], tra_ve: ['Bị trả về, chờ sửa', '#ea580c', '↩️'], huy: ['Đã huỷ', '#64748b', '🚫']
  };
  const BUOC = ['Soạn phiếu', 'Quản lý vùng / trưởng BP duyệt', 'Nhân sự tiếp nhận', 'Đặt mua', 'Nhận hàng'];
  const BUOC_SO = { nhap: 0, tra_ve: 0, cho_duyet: 1, cho_ns: 2, da_duyet: 3, da_dat: 4, da_nhan: 5, co_van_de: 5, huy: 0 };
  const KQ = { du: 'Đủ', thieu: 'Thiếu', sai: 'Sai chủng loại', hong: 'Hư hỏng' };
  const NHOM_LOC = [['viec', 'Việc của tôi'], ['', 'Tất cả'], ['nhap', 'Nháp / trả về'], ['duyet', 'Đang duyệt'], ['mua', 'Đặt mua / giao'], ['xong', 'Đã nhận'], ['huy', 'Huỷ']];
  const LOC_TT = { nhap: ['nhap', 'tra_ve'], duyet: ['cho_duyet', 'cho_ns', 'da_duyet'], mua: ['da_dat', 'co_van_de'], xong: ['da_nhan'], huy: ['huy'] };
  const LOI = {
    FORBIDDEN: 'Bạn không có quyền làm việc này.', KHONG_TIM_THAY: 'Không tìm thấy (hoặc không thuộc phạm vi của bạn).', KHONG_DUNG_BUOC: 'Phiếu không còn ở bước này, tải lại để xem.',
    DA_GUI_KHONG_SUA: 'Phiếu đã gửi nên không sửa được. Người lập có thể rút về nháp nếu chưa ai duyệt.', CHUA_CO_DONG: 'Chưa nhập số lượng cho món nào.',
    SO_LUONG_KHONG_HOP_LE: 'Số lượng phải là số nguyên từ 0 đến 9999.', MON_KHONG_TON_TAI: 'Có món đã bị ẩn khỏi danh mục, tải lại rồi chọn lại.', TRUNG_MON: 'Một món bị nhập hai lần.',
    THIEU_TEN_MON: 'Món ngoài danh mục cần ghi tên.', MON_NGOAI_DANH_MUC_THIEU_LY_DO: 'Món ngoài danh mục phải ghi lý do.', THIEU_LY_DO_DOT_XUAT: 'Phiếu phát sinh đột xuất phải nêu rõ lý do.',
    DA_CO_PHIEU_DINH_KY: 'Đơn vị này đã có phiếu định kỳ của tháng đó. Mở phiếu đó để sửa, hoặc lập phiếu đột xuất.', KY_KHONG_HOP_LE: 'Tháng không hợp lệ.',
    KHONG_CO_DON_VI: 'Đơn vị không hợp lệ hoặc đã ngừng.', QUA_NHIEU_DONG: 'Quá nhiều dòng trong một phiếu.', KHONG_CON_MON_NAO: 'Không thể duyệt hết số lượng về 0. Hãy trả phiếu về.',
    THIEU_LY_DO: 'Cần ghi lý do.', THIEU_GHI_CHU: 'Cần ghi chú.', NGAY_KHONG_HOP_LE: 'Ngày không hợp lệ.', THIEU_ANH: 'Có món thiếu / sai / hỏng thì phải đính ít nhất 1 ảnh.',
    THIEU_GHI_CHU_MON: 'Món thiếu / sai / hỏng phải ghi chú.', QUA_SO_ANH: 'Tối đa 10 ảnh mỗi phiếu.', ANH_KHONG_HOP_LE: 'Ảnh không hợp lệ (chỉ JPG, PNG, WebP).', ANH_QUA_LON: 'Ảnh quá lớn.',
    MON_DA_CO: 'Món này đã có trong danh mục.', KET_QUA_KHONG_HOP_LE: 'Kết quả nhận hàng không hợp lệ.', DONG_KHONG_TON_TAI: 'Dòng không còn trong phiếu, tải lại.'
  };
  const tenLoi = e => {
    const m = e && e.message, j = (e && e.j) || {};
    if (m === 'MON_NGOAI_DANH_MUC_THIEU_LY_DO' && j.ten) return 'Món “' + j.ten + '” ngoài danh mục: phải ghi lý do.';
    if (m === 'THIEU_GHI_CHU_MON' && j.ten) return 'Món “' + j.ten + '” thiếu / sai / hỏng: phải ghi chú.';
    return LOI[m] || m || 'Có lỗi, thử lại.';
  };
  const ngay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const gio = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? m[4] + ':' + m[5] + ' ' + m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const thang = ky => { const m = /^(\d{4})-(\d{2})$/.exec(ky || ''); return m ? 'Tháng ' + m[2] + '/' + m[1] : ky; };
  const congThang = (ky, n) => { const m = /^(\d{4})-(\d{2})$/.exec(ky), t = (+m[1]) * 12 + (+m[2]) - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };

  const CSS = `
.mv{animation:mvLen .35s both;--v1:#f59e0b;--v2:#db2777}
@keyframes mvLen{from{opacity:0;transform:translateY(8px)}}
@keyframes mvNay{50%{transform:translateY(-7px) rotate(6deg)}}
@keyframes mvQuet{to{transform:rotate(360deg)}}
@keyframes mvNhay{50%{opacity:.55}}
.mv-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#fff7ed;background:radial-gradient(circle at 90% 0%,#f472b6,transparent 45%),linear-gradient(120deg,#b45309,#f59e0b 55%,#db2777)}
.mv-hero::before{content:"";position:absolute;inset:-60%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.22),transparent 20%);animation:mvQuet 16s linear infinite;pointer-events:none}
.mv-hero .bay{position:absolute;right:14px;top:2px;font-size:58px;opacity:.32;animation:mvNay 4s ease-in-out infinite;pointer-events:none}
.mv-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#fff}
.mv-hero p{position:relative;margin:0;font-size:13.5px;opacity:.95;max-width:760px}
.mv-nut{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
.mv-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mv-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer}
.mv-tabs button.on{background:var(--v1);color:#fff;border-color:var(--v1);box-shadow:0 6px 16px -8px var(--v1)}
.mv-tabs button .n{display:inline-block;min-width:18px;margin-left:4px;border-radius:99px;background:#dc2626;color:#fff;font-size:11px;padding:0 5px;animation:mvNhay 1.6s infinite}
.mv-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.mv-the{position:relative;overflow:hidden;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px;box-shadow:var(--shadow-sm);cursor:pointer;transition:transform .2s,box-shadow .2s}
.mv-the:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mv-the::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--m,#f59e0b),var(--v2))}
.mv-the h4{margin:4px 0;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif}
.mv-chip{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#64748b);border-radius:999px;padding:2px 10px}
.mv-toi{background:#dc2626;color:#fff;border-radius:999px;padding:1px 9px;font-weight:800;font-size:11.5px;animation:mvNhay 1.4s ease-in-out infinite}
.mv-dong{display:flex;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--txt-dim);margin:4px 0;align-items:center}
.mv-pan{background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow-sm)}
.mv-pan h3{margin:0 0 8px;font:800 16px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif}
.mv-luoi2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.mv-pan label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700}
.mv-pan input,.mv-pan select,.mv-pan textarea{padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--surface));color:var(--txt);font:inherit;font-size:13.5px;min-width:0}
.mv-pan textarea{min-height:70px;resize:vertical}
.mv-r{display:grid;grid-template-columns:34px minmax(130px,1.5fr) 56px 92px minmax(110px,1.3fr);gap:6px;align-items:center;padding:6px 4px;border-bottom:1px dashed var(--line-soft);font-size:13.5px}
.mv-r.dau{font-weight:800;font-size:12px;color:var(--txt-dim);border-bottom:2px solid var(--line)}
.mv-r.nhan{grid-template-columns:34px minmax(130px,1.5fr) 56px 64px 76px 84px 112px minmax(100px,1fr)}
.mv-r.ct{grid-template-columns:34px minmax(130px,1.5fr) 56px 64px 84px}
.mv-r.ct.coNhan{grid-template-columns:34px minmax(130px,1.5fr) 56px 64px 76px 84px 112px minmax(100px,1fr)}
.mv-r input,.mv-r select{width:100%;box-sizing:border-box;padding:6px 8px;border-radius:9px;border:1.5px solid var(--line);background:var(--bg,var(--surface));color:var(--txt);font:inherit;font-size:13px}
.mv-r .so{text-align:center;font-weight:700}
.mv-r.doi .so.moi{color:#b45309;background:#fef3c7;border-radius:8px}
.mv-r.khac{background:var(--sel);border-radius:10px}
.mv-buoc{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 2px}
.mv-buoc span{flex:1 1 110px;text-align:center;padding:6px 6px;border-radius:12px;font-size:12px;font-weight:700;background:var(--sel);color:var(--txt-dim);position:relative}
.mv-buoc span.xong{background:#16a34a;color:#fff}
.mv-buoc span.nay{background:var(--m,#f59e0b);color:#fff;animation:mvNhay 1.6s ease-in-out infinite}
.mv-buoc span.loi{background:#dc2626;color:#fff}
.mv-anh{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
.mv-anh a{display:block;width:84px;height:84px;border-radius:12px;overflow:hidden;border:1px solid var(--line);position:relative}
.mv-anh a img{width:100%;height:100%;object-fit:cover}
.mv-anh .x{position:absolute;right:2px;top:2px;background:rgba(0,0,0,.6);color:#fff;border-radius:99px;width:20px;height:20px;line-height:20px;text-align:center;font-size:12px;cursor:pointer}
.mv-canh{background:var(--warn-bg);color:var(--warn);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-bad{background:var(--bad-bg,#fee2e2);color:var(--bad,#b91c1c);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-ok{background:#dcfce7;color:#166534;border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-trong{text-align:center;padding:34px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mv-trong .big{font-size:44px;display:inline-block;animation:mvNay 3s ease-in-out infinite}
.mv-nk{font-size:12.5px;color:var(--txt-dim);padding:3px 0}
.mv-th{width:100%;border-collapse:collapse;font-size:13.5px}
.mv-th th,.mv-th td{padding:7px 8px;border-bottom:1px dashed var(--line-soft);text-align:left;vertical-align:top}
.mv-th th{font-size:12px;color:var(--txt-dim);border-bottom:2px solid var(--line)}
.mv-th td.so{text-align:center;font-weight:800;white-space:nowrap}
.mv-th .cn{display:inline-block;margin:1px 3px 1px 0;padding:1px 8px;border-radius:99px;background:var(--sel);font-size:12px}
@media(max-width:700px){
  .mv-r,.mv-r.ct,.mv-r.nhan,.mv-r.ct.coNhan{grid-template-columns:28px 1fr 84px}
  .mv-r>:nth-child(3){display:none}
  .mv-r>:nth-child(n+5){grid-column:2 / -1}
  .mv-r.dau{display:none}
  .mv-r>.c{display:flex;gap:6px;align-items:center}
  .mv-r>.c::before{content:attr(data-l) ":";font-weight:700;font-size:11.5px;color:var(--txt-dim);white-space:nowrap}
  .mv-r>.c.so{justify-content:flex-start}
}`;

  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  async function chay(fn) { try { return await fn(); } catch (e) { C.toast(tenLoi(e), 'bad'); return null; } }
  const cuon = async fn => { const y = window.scrollY; await fn(); window.scrollTo(0, y); };

  /** Nén ảnh về cạnh dài ≤ 1600px, JPEG 0.82 → data URL (mạng 4G ở cửa hàng). */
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

  const veHero = phu => `<div class="mv-hero"><span class="bay">📦</span><h2>Cấp văn phòng phẩm</h2><p>${phu}</p></div>`;
  const chip = tt => { const [n, m, ic] = TT[tt] || [tt, '#64748b', '•']; return `<span class="mv-chip" style="--m:${m}">${ic} ${esc(n)}</span>`; };
  const moTaMoc = () => { const c = TQ.cai; return `Quy định (dự thảo): quản lý chi nhánh / trưởng bộ phận lập phiếu, quản lý vùng / trưởng bộ phận duyệt rồi gửi Nhân sự <b>ngày ${c.nsTu}–${c.nsDen}</b> hằng tháng; hàng giao dự kiến <b>ngày ${c.giaoTu}–${c.giaoDen}</b>.`; };

  /* ───────── Danh sách ───────── */
  const locDs = () => DS.filter(p => LOC === 'viec' ? p.canToi : !LOC ? true : (LOC_TT[LOC] || []).includes(p.trangThai));
  function veDs() {
    const q = TQ.quyen, ds = locDs(), nViec = DS.filter(p => p.canToi).length;
    K.innerHTML = `<div class="mv">${veHero(moTaMoc())}
      ${q.nhanSu && !TQ.cai.bat ? '<div class="mv-canh">⚠️ Công tắc “mở cho chi nhánh và bộ phận” đang <b>TẮT</b>: chỉ người được tick quyền dùng được. Bật ở ⚙️ Cấu hình khi BMB đã chốt quy định.</div>' : ''}
      <div class="mv-nut">${q.lap ? '<button class="btn btn-y" type="button" data-moi>＋ Lập phiếu</button>' : ''}
        ${q.nhanSu || q.xem ? '<button class="btn btn-sm" type="button" data-th>📊 Tổng hợp cả chuỗi</button>' : ''}
        ${q.nhanSu ? '<button class="btn btn-sm" type="button" data-ch>⚙️ Cấu hình & danh mục</button>' : ''}
        <button class="btn btn-sm" type="button" data-tai>↻ Tải lại</button></div>
      <div class="mv-tabs">${NHOM_LOC.map(([k, n]) => `<button type="button" data-loc="${k}" class="${LOC === k ? 'on' : ''}">${n}${k === 'viec' && nViec ? `<span class="n">${nViec}</span>` : ''}</button>`).join('')}</div>
      ${ds.length ? `<div class="mv-luoi">${ds.map(veThe).join('')}</div>` : `<div class="mv-trong"><div class="big">📭</div><div>${LOC === 'viec' ? 'Hiện không có phiếu nào đang chờ bạn.' : 'Chưa có phiếu nào.'}${q.lap && !LOC ? ' Bấm “Lập phiếu” để bắt đầu.' : ''}</div></div>`}</div>`;
  }
  function veThe(p) {
    const m = (TT[p.trangThai] || [])[1] || '#64748b';
    return `<div class="mv-the" style="--m:${m}" data-mo="${p.id}"><h4>${esc(p.donViTen)}</h4>
      <div class="mv-dong">${chip(p.trangThai)}${p.canToi ? '<span class="mv-toi">Việc của bạn</span>' : ''}</div>
      <div class="mv-dong">🧾 ${esc(p.ma)} · ${esc(p.loaiTen)} · ${esc(thang(p.ky))}</div>
      <div class="mv-dong">📝 ${p.soDong} món · 👤 ${esc(p.nguoiLapTen)} · ${esc(gio(p.capNhatLuc))}</div></div>`;
  }

  /* ───────── Form lập / sửa phiếu ───────── */
  function formMoi() {
    const dv = TQ.donViLap[0] || {};
    return { id: 0, loai: 'dinh_ky', kieu: dv.kieu || 'CN', donVi: dv.ma || '', ky: TQ.ky, lyDo: '', ghiChu: '', sl: {}, gc: {}, khac: [] };
  }
  function formTuPhieu(d) {
    const f = { id: d.phieu.id, loai: d.phieu.loai, kieu: d.phieu.kieu, donVi: d.phieu.donVi, ky: d.phieu.ky, lyDo: d.phieu.lyDo, ghiChu: d.phieu.ghiChu, sl: {}, gc: {}, khac: [], tenDonVi: d.phieu.donViTen };
    d.dong.forEach(x => { if (x.mucId) { f.sl[x.mucId] = x.slDeNghi; f.gc[x.mucId] = x.ghiChu; } else f.khac.push({ ten: x.ten, dvt: x.dvt, sl: x.slDeNghi, ghiChu: x.ghiChu }); });
    return f;
  }
  /** Đọc các ô trên màn vào FORM (trước khi vẽ lại hoặc gửi). */
  function thuForm() {
    if (!FORM || !$('mvForm')) return;
    const v = id => { const e = $(id); return e ? e.value : ''; };
    if ($('mvDv')) { const [k, m] = v('mvDv').split('|'); FORM.kieu = k; FORM.donVi = m; }
    if ($('mvLoai')) FORM.loai = v('mvLoai');
    if ($('mvKy')) FORM.ky = v('mvKy');
    FORM.lyDo = v('mvLy'); FORM.ghiChu = v('mvGc');
    FORM.sl = {}; FORM.gc = {};
    K.querySelectorAll('[data-sl]').forEach(e => { if (e.value !== '') FORM.sl[e.dataset.sl] = e.value; });
    K.querySelectorAll('[data-gc]').forEach(e => { if (e.value) FORM.gc[e.dataset.gc] = e.value; });
    FORM.khac = [...K.querySelectorAll('[data-khac]')].map(r => ({ ten: r.querySelector('[data-kt]').value, dvt: r.querySelector('[data-kd]').value, sl: r.querySelector('[data-ks]').value, ghiChu: r.querySelector('[data-kg]').value }));
  }
  function veForm() {
    const f = FORM, moi = !f.id, dm = TQ.danhMuc.filter(x => !x.an);
    const kys = [-1, 0, 1].map(n => congThang(TQ.ky, n)); if (!kys.includes(f.ky)) kys.push(f.ky);
    K.innerHTML = `<div class="mv" id="mvForm">${veHero(moi ? 'Lập phiếu đề nghị cấp văn phòng phẩm theo mẫu của BMB. Chỉ nhập số lượng cho món cần cấp, để trống món không cần.' : 'Sửa phiếu ' + esc(CT.phieu.ma) + '.')}
      <div class="mv-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button></div>
      ${CT && CT.phieu.traVe ? `<div class="mv-bad">↩️ Bị trả về bởi ${esc(CT.phieu.traVe.boi)}: ${esc(CT.phieu.traVe.lyDo)}</div>` : ''}
      <div class="mv-pan"><h3>Thông tin phiếu</h3><div class="mv-luoi2">
        <label>Bộ phận / Chi nhánh${moi ? `<select id="mvDv" data-tim>${TQ.donViLap.map(d => `<option value="${d.kieu}|${esc(d.ma)}" ${d.kieu === f.kieu && d.ma === f.donVi ? 'selected' : ''}>${d.kieu === 'CN' ? '🏠 ' : '🏢 '}${esc(d.ten)}</option>`).join('')}</select>` : `<input value="${esc(f.tenDonVi)}" disabled>`}</label>
        <label>Loại đề nghị<select id="mvLoai" ${moi ? '' : 'disabled'}><option value="dinh_ky" ${f.loai === 'dinh_ky' ? 'selected' : ''}>Định kỳ tháng</option><option value="dot_xuat" ${f.loai === 'dot_xuat' ? 'selected' : ''}>Phát sinh đột xuất</option></select></label>
        <label>Tháng cần cấp<select id="mvKy" ${moi ? '' : 'disabled'}>${kys.map(k => `<option value="${k}" ${k === f.ky ? 'selected' : ''}>${thang(k)}</option>`).join('')}</select></label>
        <label style="grid-column:1/-1"><span id="mvLyNhan">${f.loai === 'dot_xuat' ? 'Lý do phát sinh đột xuất (bắt buộc)' : 'Ghi chú chung (không bắt buộc)'}</span><textarea id="mvLy" maxlength="400">${esc(f.lyDo)}</textarea></label></div>
        ${TQ.donViLap.length ? '' : '<div class="mv-bad">Bạn chưa được giao chi nhánh / bộ phận nào để lập phiếu.</div>'}</div>
      <div class="mv-pan"><h3>Danh mục văn phòng phẩm (${dm.length} món)</h3>
        <div class="mv-r dau"><span>STT</span><span>Tên VPP</span><span>ĐVT</span><span>Số lượng</span><span>Ghi chú</span></div>
        ${dm.map((x, i) => `<div class="mv-r"><span>${i + 1}</span><span>${esc(x.ten)}</span><span>${esc(x.dvt)}</span>
          <input type="number" inputmode="numeric" min="0" max="9999" step="1" data-sl="${x.id}" value="${esc(f.sl[x.id] == null ? '' : f.sl[x.id])}" aria-label="Số lượng ${esc(x.ten)}">
          <input data-gc="${x.id}" maxlength="300" value="${esc(f.gc[x.id] || '')}" placeholder="Ghi chú" aria-label="Ghi chú ${esc(x.ten)}"></div>`).join('')}
        <h3 style="margin-top:14px">Khác (ngoài danh mục — phải ghi lý do)</h3>
        ${f.khac.map((k, i) => `<div class="mv-r khac" data-khac="${i}"><span>${i + 1}</span><input data-kt value="${esc(k.ten)}" maxlength="120" placeholder="Tên món"><input data-kd value="${esc(k.dvt)}" maxlength="20" placeholder="ĐVT">
          <input type="number" inputmode="numeric" min="0" max="9999" data-ks value="${esc(k.sl)}" placeholder="SL"><span style="display:flex;gap:4px"><input data-kg value="${esc(k.ghiChu)}" maxlength="300" placeholder="Lý do cần món này"><button class="btn btn-sm" type="button" data-kxoa="${i}" aria-label="Bỏ dòng">✕</button></span></div>`).join('')}
        <div class="mv-nut" style="margin-top:8px"><button class="btn btn-sm" type="button" data-kthem>＋ Thêm món ngoài danh mục</button></div></div>
      <div id="mvLoiForm"></div>
      <div class="mv-nut"><button class="btn btn-y" type="button" data-luu="gui">📨 Lưu và gửi duyệt</button><button class="btn" type="button" data-luu="nhap">💾 Lưu nháp</button><button class="btn btn-sm" type="button" data-ve>Đóng</button></div></div>`;
    const lo = $('mvLoai'); if (lo) lo.onchange = () => { $('mvLyNhan').textContent = lo.value === 'dot_xuat' ? 'Lý do phát sinh đột xuất (bắt buộc)' : 'Ghi chú chung (không bắt buộc)'; };
  }
  const dongTuForm = () => [
    ...Object.keys(FORM.sl).map(id => ({ mucId: Number(id), sl: FORM.sl[id], ghiChu: FORM.gc[id] || '' })),
    ...FORM.khac.filter(k => k.ten || k.sl !== '' || k.ghiChu).map(k => ({ ten: k.ten, dvt: k.dvt, sl: k.sl, ghiChu: k.ghiChu }))
  ];

  /* ───────── Chi tiết phiếu ───────── */
  function veBuoc(p) {
    const i = BUOC_SO[p.trangThai], m = (TT[p.trangThai] || [])[1] || '#f59e0b';
    if (p.trangThai === 'huy') return '<div class="mv-bad">🚫 Phiếu đã huỷ: ' + esc(p.huyLyDo) + '</div>';
    return `<div class="mv-buoc" style="--m:${m}">${BUOC.map((b, k) => `<span class="${k < i ? 'xong' : k === i ? (p.trangThai === 'co_van_de' ? 'loi' : 'nay') : ''}">${k < i ? '✓ ' : ''}${esc(b)}</span>`).join('')}</div>`;
  }
  function veCt() {
    const p = CT.phieu, t = p.thaoTac, dg = CT.dong;
    const suaSl = t.duyet1 || t.nsDuyet, coNhan = ['da_dat', 'co_van_de', 'da_nhan'].includes(p.trangThai), nhapNhan = t.nhan;
    const hang = dg.map((d, i) => {
      const khac = d.slDuyet !== d.slDeNghi;
      const cotDuyet = suaSl ? `<span class="c" data-l="Duyệt"><input type="number" inputmode="numeric" min="0" max="9999" data-duyet="${d.id}" value="${d.slDuyet}" aria-label="Số lượng duyệt ${esc(d.ten)}"></span>` : `<span class="so c ${khac ? 'moi' : ''}" data-l="Duyệt">${d.slDuyet}</span>`;
      let nhan = '';
      if (coNhan) {
        nhan = nhapNhan
          ? `<span class="c" data-l="Nhận"><input type="number" inputmode="numeric" min="0" max="9999" data-nhan="${d.id}" value="${d.slDuyet}"></span><span class="c" data-l="Kết quả"><select data-kq="${d.id}">${Object.keys(KQ).map(k => `<option value="${k}">${KQ[k]}</option>`).join('')}</select></span><span class="c" data-l="Ghi chú"><input data-ngc="${d.id}" maxlength="300" placeholder="Ghi chú nếu thiếu / sai / hỏng"></span>`
          : `<span class="so c" data-l="Nhận">${d.slNhan == null ? '' : d.slNhan}</span><span class="c" data-l="Kết quả">${esc(KQ[d.nhanKq] || '')}</span><span class="c" data-l="Ghi chú nhận">${esc(d.nhanGhiChu)}</span>`;
      }
      return `<div class="mv-r ct ${coNhan ? 'coNhan' : ''} ${khac ? 'doi' : ''} ${d.mucId ? '' : 'khac'}"><span>${i + 1}</span><span>${esc(d.ten)}${d.mucId ? '' : ' <i style="color:#b45309">(ngoài danh mục)</i>'}${d.ghiChu ? `<br><small>💬 ${esc(d.ghiChu)}</small>` : ''}</span><span>${esc(d.dvt)}</span><span class="so c" data-l="Đề nghị">${d.slDeNghi}</span>${cotDuyet}${nhan}</div>`;
    }).join('');
    const dauNhan = coNhan ? '<span>Nhận</span><span>Kết quả</span><span>Ghi chú nhận</span>' : '';
    K.innerHTML = `<div class="mv">${veHero(esc(p.donViTen) + ' · ' + esc(p.loaiTen) + ' · ' + esc(thang(p.ky)) + ' · ' + esc(p.ma))}
      <div class="mv-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button>${chip(p.trangThai)}${p.canToi ? '<span class="mv-toi">Việc của bạn</span>' : ''}</div>
      <div class="mv-pan">${veBuoc(p)}
        <div class="mv-dong">👤 ${esc(p.nguoiLapTen)} · tạo ${esc(gio(p.taoLuc))}${p.guiLuc ? ' · gửi ' + esc(gio(p.guiLuc)) : ''}</div>
        ${p.lyDo ? `<div class="mv-dong">💬 ${esc(p.lyDo)}</div>` : ''}
        ${p.traVe ? `<div class="mv-bad">↩️ Bị trả về bởi ${esc(p.traVe.boi)} lúc ${esc(gio(p.traVe.luc))}: ${esc(p.traVe.lyDo)}</div>` : ''}
        ${p.duyet1 ? `<div class="mv-dong">✅ Duyệt cấp 1: ${esc(p.duyet1.boi)}${p.duyet1.thay ? ' (Nhân sự duyệt thay)' : ''} · ${esc(gio(p.duyet1.luc))}</div>` : ''}
        ${p.nhanSu ? `<div class="mv-dong">📥 Nhân sự duyệt: ${esc(p.nhanSu.boi)} · ${esc(gio(p.nhanSu.luc))}</div>` : ''}
        ${p.dat ? `<div class="mv-dong">🚚 Đặt mua: ${esc(p.dat.boi)} · ${esc(gio(p.dat.luc))}${p.dat.ngayGiao ? ' · dự kiến giao ' + esc(ngay(p.dat.ngayGiao)) : ''}${p.dat.ghiChu ? ' · ' + esc(p.dat.ghiChu) : ''}</div>` : ''}
        ${p.nhan ? `<div class="mv-dong">🏁 Nhận hàng: ${esc(p.nhan.boi)} · ${esc(gio(p.nhan.luc))}${p.nhan.ghiChu ? ' · ' + esc(p.nhan.ghiChu) : ''}</div>` : ''}
        ${p.xuLy ? `<div class="mv-ok">🛠 Nhân sự đã xử lý (${esc(p.xuLy.boi)}, ${esc(gio(p.xuLy.luc))}): ${esc(p.xuLy.ghiChu)}</div>` : ''}</div>
      <div class="mv-pan"><h3>Các món (${dg.length})</h3>
        <div class="mv-r ct dau ${coNhan ? 'coNhan' : ''}"><span>STT</span><span>Tên VPP</span><span>ĐVT</span><span>Đề nghị</span><span>${suaSl ? 'Duyệt (sửa được)' : 'Duyệt'}</span>${dauNhan}</div>${hang}</div>
      ${veAnh(p, t)}
      ${veHanhDong(p, t)}
      <div class="mv-pan"><h3>Nhật ký</h3>${CT.lichSu.map(n => `<div class="mv-nk">${esc(gio(n.luc))} · ${esc(n.ai)} · ${esc(n.hanhDong)} ${esc(n.noiDung)}</div>`).join('')}</div></div>`;
  }
  function veAnh(p, t) {
    if (!CT.anh.length && !t.anh) return '';
    return `<div class="mv-pan"><h3>Ảnh hàng nhận (${CT.anh.length})</h3><div class="mv-anh">${CT.anh.map(a => `<a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="" loading="lazy">${t.anh && a.cuaToi ? `<span class="x" data-anhxoa="${a.id}">×</span>` : ''}</a>`).join('') || '<span class="mv-dong">Chưa có ảnh</span>'}</div>
      ${t.anh ? '<label class="btn btn-sm" style="cursor:pointer">📷 Thêm ảnh<input type="file" accept="image/*" capture="environment" multiple hidden data-anh></label><div class="mv-dong">Món thiếu / sai / hỏng thì phải có ít nhất 1 ảnh.</div>' : ''}</div>`;
  }
  function veHanhDong(p, t) {
    const b = [];
    if (t.sua) b.push('<button class="btn btn-y" type="button" data-sua>✏️ Sửa phiếu</button>', '<button class="btn" type="button" data-gui>📨 Gửi duyệt</button>', '<button class="btn btn-sm" type="button" data-xoa style="color:#dc2626">🗑 Xoá phiếu</button>');
    if (t.rut) b.push('<button class="btn" type="button" data-rut>↩ Rút về nháp</button>');
    if (t.duyet1) b.push(`<button class="btn btn-y" type="button" data-duyet1>✅ ${t.duyetThay ? 'Duyệt thay' : 'Duyệt'} và chuyển Nhân sự</button>`);
    if (t.nsDuyet) b.push('<button class="btn btn-y" type="button" data-nsduyet>✅ Tiếp nhận và duyệt</button>');
    if (t.traVe) b.push('<button class="btn" type="button" data-trave>↩️ Trả về người lập</button>');
    if (t.dat) b.push('<button class="btn btn-y" type="button" data-dat>🛒 Đã đặt mua</button>');
    if (t.nhan) b.push('<button class="btn btn-y" type="button" data-nhan>🏁 Xác nhận đã nhận hàng</button>');
    if (t.xuLy) b.push('<button class="btn btn-y" type="button" data-xuly>🛠 Đã xử lý, đóng phiếu</button>');
    if (t.huy) b.push('<button class="btn btn-sm" type="button" data-huy style="color:#dc2626">🚫 Huỷ phiếu</button>');
    if (!b.length) return '';
    const can = t.duyet1 || t.nsDuyet || t.traVe || t.xuLy || t.huy || t.nhan || t.dat;
    return `<div class="mv-pan"><h3>Việc của bạn</h3>${t.duyetThay ? '<div class="mv-canh">Bạn đang duyệt thay vì chưa thấy quản lý vùng / trưởng bộ phận duyệt. Nhật ký sẽ ghi rõ.</div>' : ''}
      ${t.duyet1 || t.nsDuyet ? '<div class="mv-dong">Sửa số lượng ở cột “Duyệt” nếu cần, số người lập đề nghị vẫn được giữ lại.</div>' : ''}
      ${t.dat ? '<label style="max-width:260px;display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700">Ngày giao dự kiến<input id="mvNgay" type="date"></label>' : ''}
      ${can ? `<label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;margin:8px 0">${t.traVe || t.huy || t.xuLy ? 'Ghi chú / lý do (bắt buộc khi trả về, huỷ, đóng xử lý)' : 'Ghi chú'}<textarea id="mvGhi" maxlength="400" style="min-height:60px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--surface));color:var(--txt);font:inherit"></textarea></label>` : ''}
      <div id="mvLoiHd"></div><div class="mv-nut">${b.join('')}</div></div>`;
  }

  /* ───────── Tổng hợp cả chuỗi ───────── */
  function veTh() {
    const ph = TH.phieu, cho = ph.filter(p => p.trangThai === 'cho_ns'), da = ph.filter(p => p.trangThai === 'da_duyet'), q = TQ.quyen;
    const kys = [-3, -2, -1, 0, 1].map(n => congThang(TQ.ky, n)); if (!kys.includes(TH.ky)) kys.push(TH.ky);
    K.innerHTML = `<div class="mv">${veHero('Tổng hợp nhu cầu cả chuỗi theo tháng: cộng từng món, tách theo chi nhánh / bộ phận để Nhân sự đặt mua.')}
      <div class="mv-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button>
        <label style="display:flex;gap:6px;align-items:center;font-weight:700;font-size:13px">Tháng <select id="mvThKy">${kys.map(k => `<option value="${k}" ${k === TH.ky ? 'selected' : ''}>${thang(k)}</option>`).join('')}</select></label>
        <button class="btn btn-sm" type="button" data-excel ${TH.dong.length ? '' : 'disabled'}>📥 Xuất Excel</button></div>
      <div class="mv-pan"><h3>Tổng số lượng theo món (${TH.dong.length} món, ${ph.length} phiếu)</h3>
        ${TH.dong.length ? `<div style="overflow:auto"><table class="mv-th"><thead><tr><th>Tên VPP</th><th>ĐVT</th><th>Đề nghị</th><th>Duyệt</th><th>Theo chi nhánh / bộ phận</th></tr></thead><tbody>
          ${TH.dong.map(m => `<tr><td>${esc(m.ten)}${m.ngoaiDanhMuc ? ' <i style="color:#b45309">(ngoài danh mục)</i>' : ''}</td><td>${esc(m.dvt)}</td><td class="so">${m.tongDeNghi}</td><td class="so">${m.tongDuyet}</td>
            <td>${m.theoDonVi.map(x => `<span class="cn">${esc(x.donViTen)}: <b>${x.sl}</b></span>`).join('')}</td></tr>`).join('')}</tbody></table></div>`
          : '<div class="mv-dong">Chưa có phiếu nào ở các bước từ “Chờ Nhân sự” trở đi trong tháng này.</div>'}</div>
      <div class="mv-pan"><h3>Phiếu trong tháng</h3>
        ${ph.length ? ph.map(p => `<div class="mv-dong" style="justify-content:space-between;border-bottom:1px dashed var(--line-soft);padding:4px 0"><span>${p.trangThai === 'cho_ns' || p.trangThai === 'da_duyet' ? `<input type="checkbox" data-chon="${p.id}" ${CHON[p.id] ? 'checked' : ''}> ` : ''}<a href="#" data-mo="${p.id}">${esc(p.donViTen)}</a> · ${esc(p.ma)} · ${esc(p.loai === 'dot_xuat' ? 'Đột xuất' : 'Định kỳ')}</span>${chip(p.trangThai)}</div>`).join('') : '<div class="mv-dong">Không có.</div>'}
        ${q.nhanSu && (cho.length || da.length) ? `<div class="mv-nut" style="margin-top:10px">
          ${cho.length ? '<button class="btn btn-sm" type="button" data-nsloat>✅ Tiếp nhận và duyệt các phiếu đã chọn</button>' : ''}
          ${da.length ? '<label style="display:flex;gap:6px;align-items:center;font-size:12px;font-weight:700">Ngày giao dự kiến <input id="mvNgayLoat" type="date"></label><button class="btn btn-y btn-sm" type="button" data-datloat>🛒 Đã đặt mua các phiếu đã chọn</button>' : ''}</div>
          <div class="mv-dong">Chọn nhiều phiếu rồi duyệt / đặt mua một lần (duyệt hàng loạt thì giữ nguyên số lượng; muốn sửa số lượng hãy mở từng phiếu).</div>` : ''}</div></div>`;
  }
  async function xuatExcel() {
    await C.napXLSX();
    const X = window.XLSX, d = TH, VIEN = { top: { style: 'thin', color: { rgb: 'D9CCEE' } }, bottom: { style: 'thin', color: { rgb: 'D9CCEE' } }, left: { style: 'thin', color: { rgb: 'D9CCEE' } }, right: { style: 'thin', color: { rgb: 'D9CCEE' } } };
    const head = v => ({ v, t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 }, fill: { fgColor: { rgb: 'B45309' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: VIEN } });
    const txt = (v, ex) => ({ v: v == null ? '' : String(v), t: 's', s: Object.assign({ alignment: { vertical: 'top', wrapText: true }, border: VIEN, font: { sz: 10.5 } }, ex || {}) });
    const so = v => ({ v, t: 'n', s: { alignment: { horizontal: 'center', vertical: 'top' }, border: VIEN, font: { sz: 10.5 } } });
    const dongCao = (cells, rong) => Math.min(6, Math.max(1, ...cells.map((c, i) => Math.ceil(String(c.v || '').length / Math.max(1, rong[i] * 1.05))))) * 14.5 + 4;   // tối đa ~6 dòng mỗi hàng
    const rong1 = [34, 9, 10, 10, 70], r1 = [['Tên VPP', 'ĐVT', 'Tổng đề nghị', 'Tổng duyệt', 'Theo chi nhánh / bộ phận'].map(head)], h1 = [{ hpt: 30 }];
    d.dong.forEach(m => { const c = [txt(m.ten + (m.ngoaiDanhMuc ? ' (ngoài danh mục)' : '')), txt(m.dvt), so(m.tongDeNghi), so(m.tongDuyet), txt(m.theoDonVi.map(x => x.donViTen + ': ' + x.sl).join('; '))]; r1.push(c); h1.push({ hpt: dongCao(c, rong1) }); });
    const ws1 = X.utils.aoa_to_sheet(r1); ws1['!cols'] = rong1.map(w => ({ wch: w })); ws1['!rows'] = h1;
    const dv = []; d.phieu.forEach(p => { if (!dv.includes(p.donViTen)) dv.push(p.donViTen); });
    const r2 = [['Tên VPP', 'ĐVT'].concat(dv, ['Tổng duyệt']).map(head)], h2 = [{ hpt: 44 }];
    d.dong.forEach(m => { const c = [txt(m.ten), txt(m.dvt)].concat(dv.map(n => { const x = m.theoDonVi.filter(y => y.donViTen === n).reduce((a, y) => a + y.sl, 0); return x ? so(x) : txt(''); }), [so(m.tongDuyet)]); r2.push(c); h2.push({ hpt: 18 }); });
    const ws2 = X.utils.aoa_to_sheet(r2); ws2['!cols'] = [{ wch: 30 }, { wch: 8 }].concat(dv.map(() => ({ wch: 13 })), [{ wch: 11 }]); ws2['!rows'] = h2; ws2['!freeze'] = { xSplit: 2, ySplit: 1 };
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws1, 'Tổng hợp'); X.utils.book_append_sheet(wb, ws2, 'Theo đơn vị');
    X.writeFile(wb, 'cap-van-phong-pham_' + d.ky + '.xlsx');
  }

  /* ───────── Cấu hình ───────── */
  function veCh() {
    const c = TQ.cai;
    K.innerHTML = `<div class="mv">${veHero('Cấu hình do Nhân sự giữ: công tắc mở cho chi nhánh, mốc ngày, nơi phiếu của trưởng bộ phận đi tiếp, danh mục món. Quy định còn là bản dự thảo nên mọi thứ chỉnh được.')}
      <div class="mv-nut"><button class="btn btn-sm" type="button" data-ve>← Danh sách</button></div>
      <div class="mv-pan"><h3>Mở cho chi nhánh và bộ phận</h3>
        <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="mvBat" style="width:auto" ${c.bat ? 'checked' : ''}> Bật: quản lý chi nhánh tự lập phiếu, quản lý vùng tự duyệt, trưởng bộ phận tự lập + duyệt phiếu bộ phận mình (theo mục Nhân sự)</label>
        <div class="mv-dong">Tắt thì chỉ người được tick quyền VPP.* dùng được (để Nhân sự chạy thử trước). Bật khi BMB đã chốt quy định.</div></div>
      <div class="mv-pan"><h3>Mốc ngày (theo quy định dự thảo)</h3><div class="mv-luoi2">
        <label>Nhân sự tiếp nhận: từ ngày<input type="number" id="mvNsTu" min="1" max="31" value="${c.nsTu}"></label><label>đến ngày<input type="number" id="mvNsDen" min="1" max="31" value="${c.nsDen}"></label>
        <label>Giao hàng dự kiến: từ ngày<input type="number" id="mvGiaoTu" min="1" max="31" value="${c.giaoTu}"></label><label>đến ngày<input type="number" id="mvGiaoDen" min="1" max="31" value="${c.giaoDen}"></label></div></div>
      <div class="mv-pan"><h3>Phiếu do trưởng bộ phận lập đi đâu</h3>
        <label>Chọn nơi gửi<select id="mvBpGui"><option value="ns" ${c.truongBpGui === 'ns' ? 'selected' : ''}>Gửi thẳng Nhân sự (mặc định)</option><option value="duyet" ${c.truongBpGui === 'duyet' ? 'selected' : ''}>Phải có người khác duyệt trước (người có quyền duyệt, hoặc Nhân sự duyệt thay)</option></select></label></div>
      <div class="mv-nut"><button class="btn btn-y" type="button" data-cailuu>💾 Lưu cài đặt</button></div>
      <div class="mv-pan"><h3>Danh mục văn phòng phẩm (${TQ.danhMuc.length})</h3>
        <div class="mv-dong">Món bị ẩn không còn hiện khi lập phiếu mới; phiếu cũ giữ nguyên tên. Số thứ tự quyết định vị trí trên phiếu.</div>
        ${TQ.danhMuc.map(x => `<div class="mv-r" style="grid-template-columns:70px 1.6fr 90px 70px 80px"><input type="number" data-dmtt="${x.id}" value="${x.thuTu}" aria-label="Thứ tự"><input data-dmten="${x.id}" value="${esc(x.ten)}" maxlength="120"><input data-dmdvt="${x.id}" value="${esc(x.dvt)}" maxlength="20"><label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-dman="${x.id}" ${x.an ? 'checked' : ''} style="width:auto"> Ẩn</label><button class="btn btn-sm" type="button" data-dmluu="${x.id}">Lưu</button></div>`).join('')}
        <div class="mv-r" style="grid-template-columns:70px 1.6fr 90px 150px;margin-top:8px"><span>Món mới</span><input id="mvDmTen" maxlength="120" placeholder="Tên món"><input id="mvDmDvt" maxlength="20" placeholder="ĐVT"><button class="btn btn-y btn-sm" type="button" data-dmthem>＋ Thêm món</button></div></div></div>`;
  }

  /* ───────── Việc ───────── */
  async function taiDs() { TQ = await goi('vpp_tong_quan'); DS = (await goi('vpp_ds')).ds; if (LOC === null) LOC = DS.some(p => p.canToi) ? 'viec' : ''; }   // lần đầu mở: có việc chờ mình thì hiện việc trước
  async function taiCt(id) { CT = await goi('vpp_chi_tiet', { id }); }
  async function taiTh(ky, tt) { TH = await goi('vpp_tong_hop', { ky, trangThai: tt }); }
  function ve() {
    C.baoView && C.baoView(VIEW === 'ds' ? '' : VIEW);
    VIEW === 'ct' && CT ? veCt() : VIEW === 'lap' && FORM ? veForm() : VIEW === 'th' && TH ? veTh() : VIEW === 'ch' ? veCh() : (VIEW = 'ds', veDs());
  }
  async function lamMoi() { await taiDs(); if (VIEW === 'ct' && CT) await taiCt(CT.phieu.id); if (VIEW === 'th' && TH) await taiTh(TH.ky, TH.trangThai); ve(); }
  const veDsSach = async () => { VIEW = 'ds'; CT = null; FORM = null; DIRTY = false; await lamMoi(); };
  const ghiChu = () => ($('mvGhi') ? $('mvGhi').value.trim() : '');
  const baoLoi = (id, e) => { const el = $(id); if (el) { el.innerHTML = '<div class="mv-bad">' + esc(tenLoi(e)) + '</div>'; el.scrollIntoView({ block: 'center' }); } else C.toast(tenLoi(e), 'bad'); };
  const dongDuyet = () => [...K.querySelectorAll('[data-duyet]')].map(e => ({ id: Number(e.dataset.duyet), slDuyet: e.value === '' ? 0 : e.value }));

  async function luuForm(gui) {
    thuForm();
    const body = { id: FORM.id || undefined, loai: FORM.loai, kieu: FORM.kieu, donVi: FORM.donVi, ky: FORM.ky, lyDo: FORM.lyDo, ghiChu: FORM.ghiChu, dong: dongTuForm() };
    let r;
    try { r = await goi('vpp_luu', body); }
    catch (e) {
      if (e.message === 'DA_CO_PHIEU_DINH_KY' && e.j.phieuId) { baoLoi('mvLoiForm', e); const el = $('mvLoiForm'); el.innerHTML += `<div class="mv-nut"><button class="btn btn-sm" type="button" data-mo="${e.j.phieuId}">Mở phiếu đã có ${esc(e.j.ma || '')}</button></div>`; }
      else baoLoi('mvLoiForm', e);
      return;
    }
    if (gui) {
      try {
        const g = await goi('vpp_gui', { id: r.id });
        C.toast(g.ngoaiHan ? 'Đã gửi. Lưu ý: phiếu định kỳ thường gửi trong ngày ' + g.nsTu + '–' + g.nsDen + ' hằng tháng, Nhân sự vẫn nhận.' : (g.trangThai === 'cho_ns' ? 'Đã gửi thẳng Nhân sự.' : 'Đã gửi duyệt.'), 'ok');
      } catch (e) { C.toast('Đã lưu nháp nhưng chưa gửi được: ' + tenLoi(e), 'bad'); }
    } else C.toast('Đã lưu nháp', 'ok');
    DIRTY = false; FORM = null; await taiDs(); await taiCt(r.id); VIEW = 'ct'; ve(); window.scrollTo(0, 0);
  }

  async function click(e) {
    const t = e.target.closest('[data-moi],[data-th],[data-ch],[data-tai],[data-loc],[data-mo],[data-ve],[data-luu],[data-kthem],[data-kxoa],[data-sua],[data-gui],[data-xoa],[data-rut],[data-duyet1],[data-nsduyet],[data-trave],[data-dat],[data-nhan],[data-xuly],[data-huy],[data-anhxoa],[data-excel],[data-nsloat],[data-datloat],[data-cailuu],[data-dmluu],[data-dmthem]');
    if (!t || DANG) return;
    const d = t.dataset; DANG = true;
    try {
      if ('moi' in d) { FORM = formMoi(); CT = null; DIRTY = false; VIEW = 'lap'; ve(); window.scrollTo(0, 0); }
      else if ('ve' in d) { if (DIRTY && VIEW === 'lap' && !confirm('Bỏ phiếu đang soạn? Phần đã nhập sẽ mất.')) return; await veDsSach(); }
      else if ('tai' in d) { await lamMoi(); }
      else if ('loc' in d) { LOC = d.loc; veDs(); }
      else if ('mo' in d) { e.preventDefault(); if (DIRTY && VIEW === 'lap' && !confirm('Bỏ phiếu đang soạn?')) return; FORM = null; DIRTY = false; await taiCt(Number(d.mo)); VIEW = 'ct'; ve(); window.scrollTo(0, 0); }
      else if ('th' in d) { TH = null; await taiTh(TQ.ky); VIEW = 'th'; CHON = {}; ve(); window.scrollTo(0, 0); }
      else if ('ch' in d) { VIEW = 'ch'; ve(); window.scrollTo(0, 0); }
      else if ('kthem' in d) { thuForm(); FORM.khac.push({ ten: '', dvt: '', sl: '', ghiChu: '' }); veForm(); const r = K.querySelectorAll('[data-khac]'); if (r.length) r[r.length - 1].querySelector('[data-kt]').focus(); }
      else if ('kxoa' in d) { thuForm(); FORM.khac.splice(Number(d.kxoa), 1); veForm(); }
      else if ('luu' in d) { await luuForm(d.luu === 'gui'); }
      else if ('sua' in d) { FORM = formTuPhieu(CT); DIRTY = false; VIEW = 'lap'; ve(); window.scrollTo(0, 0); }
      else if ('gui' in d) {
        try { const g = await goi('vpp_gui', { id: CT.phieu.id }); C.toast(g.ngoaiHan ? 'Đã gửi. Lưu ý: phiếu định kỳ thường gửi trong ngày ' + g.nsTu + '–' + g.nsDen + ' hằng tháng.' : 'Đã gửi.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('xoa' in d) { if (confirm('Xoá phiếu này?')) { const r = await chay(() => goi('vpp_xoa', { id: CT.phieu.id })); if (r) { C.toast('Đã xoá', 'ok'); await veDsSach(); } } }
      else if ('rut' in d) { const r = await chay(() => goi('vpp_rut', { id: CT.phieu.id })); if (r) { await lamMoi(); C.toast('Đã rút về nháp', 'ok'); } }
      else if ('duyet1' in d) {
        try { await goi('vpp_duyet', { id: CT.phieu.id, dong: dongDuyet(), ghiChu: ghiChu() }); C.toast('Đã duyệt, chuyển Nhân sự.', 'ok'); await taiDs(); VIEW = 'ds'; CT = null; ve(); window.scrollTo(0, 0); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('nsduyet' in d) {
        try { await goi('vpp_ns_duyet', { id: CT.phieu.id, dong: dongDuyet(), ghiChu: ghiChu() }); C.toast('Đã duyệt, chờ đặt mua.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('trave' in d) {
        try { await goi('vpp_tra_ve', { id: CT.phieu.id, lyDo: ghiChu() }); C.toast('Đã trả về người lập.', 'ok'); await taiDs(); VIEW = 'ds'; CT = null; ve(); window.scrollTo(0, 0); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('huy' in d) {
        if (!ghiChu()) { baoLoi('mvLoiHd', new Error('THIEU_LY_DO')); return; }
        if (confirm('Huỷ phiếu này?')) { try { await goi('vpp_huy', { id: CT.phieu.id, lyDo: ghiChu() }); C.toast('Đã huỷ phiếu.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); } catch (er) { baoLoi('mvLoiHd', er); } }
      }
      else if ('dat' in d) {
        try { await goi('vpp_dat', { ids: [CT.phieu.id], ngayGiao: $('mvNgay').value, ghiChu: ghiChu() }); C.toast('Đã ghi đặt mua. Chi nhánh sẽ nhận tin.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('nhan' in d) {
        const dong = [...K.querySelectorAll('[data-nhan]')].map(el => { const id = el.dataset.nhan; return { id: Number(id), slNhan: el.value, kq: K.querySelector('[data-kq="' + id + '"]').value, ghiChu: K.querySelector('[data-ngc="' + id + '"]').value }; });
        try { const r = await goi('vpp_nhan', { id: CT.phieu.id, dong, ghiChu: ghiChu() }); C.toast(r.trangThai === 'da_nhan' ? 'Đã xác nhận nhận đủ hàng.' : 'Đã báo ' + r.soVanDe + ' món có vấn đề cho Nhân sự.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); window.scrollTo(0, 0); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('xuly' in d) {
        try { await goi('vpp_xu_ly', { id: CT.phieu.id, ghiChu: ghiChu() }); C.toast('Đã đóng phiếu.', 'ok'); await taiDs(); await taiCt(CT.phieu.id); ve(); }
        catch (er) { baoLoi('mvLoiHd', er); }
      }
      else if ('anhxoa' in d) { e.preventDefault(); const r = await chay(() => goi('vpp_anh_xoa', { id: CT.phieu.id, anhId: Number(d.anhxoa) })); if (r) await cuon(async () => { await taiCt(CT.phieu.id); veCt(); }); }
      else if ('excel' in d) { try { await xuatExcel(); C.toast('Đã xuất file Excel', 'ok'); } catch (er) { C.toast('Không xuất được file, thử lại.', 'bad'); } }
      else if ('nsloat' in d || 'datloat' in d) {
        const ids = Object.keys(CHON).filter(k => CHON[k]).map(Number), loai = 'nsloat' in d ? 'cho_ns' : 'da_duyet';
        const ds = ids.filter(id => (TH.phieu.find(p => p.id === id) || {}).trangThai === loai);
        if (!ds.length) { C.toast('Chọn phiếu ' + (loai === 'cho_ns' ? 'đang chờ Nhân sự' : 'đã duyệt, chờ đặt mua') + ' trước.', 'bad'); return; }
        const r = await chay(() => loai === 'cho_ns' ? goi('vpp_ns_duyet', { ids: ds }) : goi('vpp_dat', { ids: ds, ngayGiao: $('mvNgayLoat').value }));
        if (r) { C.toast('Xong ' + r.xong + ' phiếu' + (r.loi.length ? ', ' + r.loi.length + ' phiếu không làm được' : ''), r.loi.length ? 'bad' : 'ok'); CHON = {}; await taiDs(); await taiTh(TH.ky, TH.trangThai); veTh(); }
      }
      else if ('cailuu' in d) {
        const r = await chay(() => goi('vpp_cai_luu', { bat: $('mvBat').checked, nsTu: $('mvNsTu').value, nsDen: $('mvNsDen').value, giaoTu: $('mvGiaoTu').value, giaoDen: $('mvGiaoDen').value, truongBpGui: $('mvBpGui').value }));
        if (r) { await taiDs(); veCh(); C.toast('Đã lưu cài đặt', 'ok'); }
      }
      else if ('dmluu' in d) {
        const id = d.dmluu, q = s => K.querySelector('[' + s + '="' + id + '"]');
        const r = await chay(() => goi('vpp_dm_luu', { id: Number(id), ten: q('data-dmten').value, dvt: q('data-dmdvt').value, thuTu: q('data-dmtt').value, an: q('data-dman').checked }));
        if (r) { await taiDs(); veCh(); C.toast('Đã lưu món', 'ok'); }
      }
      else if ('dmthem' in d) {
        const r = await chay(() => goi('vpp_dm_luu', { ten: $('mvDmTen').value, dvt: $('mvDmDvt').value }));
        if (r) { await taiDs(); veCh(); C.toast('Đã thêm món', 'ok'); }
      }
    } finally { DANG = false; }
  }
  async function doi(e) {
    const el = e.target;
    if (el.matches && el.matches('[data-anh]') && el.files.length) {
      const ds = Array.from(el.files); el.value = ''; DANG = true;
      try {
        C.toast('Đang tải ' + ds.length + ' ảnh…', 'ok');
        for (const file of ds) { const du = await chay(() => nenAnh(file)); if (du) await chay(() => goi('vpp_anh_them', { id: CT.phieu.id, dataUrl: du })); }
        await cuon(async () => { await taiCt(CT.phieu.id); veCt(); });
      } finally { DANG = false; }
    } else if (el.id === 'mvThKy') { DANG = true; try { await taiTh(el.value, TH.trangThai); CHON = {}; veTh(); } catch (er) { C.toast(tenLoi(er), 'bad'); } finally { DANG = false; } }
    else if (el.matches && el.matches('[data-chon]')) CHON[el.dataset.chon] = el.checked;
  }
  function nhap(e) { if (VIEW === 'lap' && e.target.closest && e.target.closest('#mvForm')) DIRTY = true; }

  async function mo(khung, ctx) {
    C = ctx;
    if (!$('mvCss')) { const st = document.createElement('style'); st.id = 'mvCss'; st.textContent = CSS; document.head.appendChild(st); }
    if (K !== khung) { K = khung; K.addEventListener('click', click); K.addEventListener('change', doi); K.addEventListener('input', nhap); }
    K.innerHTML = '<div class="mv-trong"><div class="big">⏳</div><div>Đang mở Cấp văn phòng phẩm…</div></div>';
    try { LOC = null; await taiDs(); VIEW = 'ds'; CT = null; FORM = null; DIRTY = false; ve(); }
    catch (e) { K.innerHTML = '<div class="mv-trong"><div class="big">📡</div><div>' + esc(tenLoi(e)) + '</div></div>'; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.vpp = {
    mo: mo,
    dongKhiBack: function () {
      if (VIEW === 'ds') return false;
      if (VIEW === 'lap' && DIRTY && !confirm('Bỏ phiếu đang soạn? Phần đã nhập sẽ mất.')) return true;
      veDsSach(); return true;
    }
  };
})();
