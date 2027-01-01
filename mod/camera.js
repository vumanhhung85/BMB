/* ═════════════════════════════════════════════════════════════════
   MODULE "CAMERA CHI NHÁNH" — cắm vào vỏ admin.html (01/01/2027), đợt 1 = phần NỀN của hệ thống camera tập trung.
   - Mỗi chi nhánh một hộp cầu nối (máy Linux nhỏ cạnh đầu ghi, chạy go2rtc + VPN). Hộp gửi nhịp trạng thái và ảnh chụp định kỳ.
   - Ở đây: xem hộp nào trực tuyến, camera nào có hình, ảnh chụp mới nhất và ảnh trong ngày; giữ ảnh làm minh chứng (đính vào ticket QC
     hình thức "Camera online"); người quản trị khai danh mục camera, tạo / đổi / khoá khoá hộp, cài đặt chụp.
   - Phòng trung tâm xem bằng trang lưới của go2rtc qua VPN (camera-hop/trung-tam/luoi.html).
   - Đợt 2 (01/01/2027): "▶ Xem trực tiếp" trong app: mỗi ô là trang phát của go2rtc trung tâm (MSE), đi qua lối /cam-song/ có link ký 2 giờ
     của Worker (chỉ chuyển tiếp, không lưu). "📎 Gắn vào phiếu QC": chép ảnh chụp thành minh chứng của một lỗi trong phiếu QC nháp của mình.
   Máy chủ: mod/camera.js (Worker), action cam_*. Mọi id/lớp CSS bắt đầu bằng "mcam". Đăng ký window.BMB_MOD.camera.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TQ = null, TIM = '', MO = {}, LOP = null, DANG = false;
  let XEM = null;      // ảnh đang phóng to trong "Ảnh trong ngày": { id, link, luc, camId, ngay, cnId }
  let SONG = null;     // màn xem trực tiếp đang mở: { cnId, goc, luong, so, trang, tietKiem, hen }
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bo = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const HOP = { truc_tuyen: ['Trực tuyến', '#16a34a'], mat_ket_noi: ['Mất kết nối', '#dc2626'], chua_ket_noi: ['Chưa kết nối lần nào', '#d97706'],
    khoa: ['Đã khoá', '#64748b'], chua_co: ['Chưa có hộp', '#94a3b8'] };
  const CAM = { co_hinh: ['Có hình', '#16a34a'], mat_hinh: ['Mất hình', '#dc2626'], chua_ro: ['Chưa rõ', '#94a3b8'], an: ['Đang ẩn', '#64748b'] };
  const LOI = {
    FORBIDDEN: 'Bạn không có quyền làm việc này.', KHONG_TIM_THAY: 'Không tìm thấy (có thể đã bị xoá).', THIEU_TEN: 'Cần đặt tên camera.',
    NGUON_KHONG_HOP_LE: 'Tên luồng chỉ gồm chữ thường không dấu, số, gạch nối (vd quay, sanh-1) và phải trùng tên trong go2rtc của hộp.',
    TRUNG_NGUON: 'Chi nhánh này đã có camera dùng tên luồng đó.', QUA_SO_CAMERA: 'Một chi nhánh tối đa 64 camera.',
    CHI_NHANH_KHONG_HOP_LE: 'Chi nhánh không hợp lệ.',
    CHUA_NOI_TRUNG_TAM: 'Chưa nối máy trung tâm: cần khai CAM_TT_URL, CAM_TT_USER, CAM_TT_PASS ở Worker (xem camera-hop/README.md phần Xem trực tiếp).',
    KHAC_CHI_NHANH: 'Ảnh và phiếu QC phải cùng chi nhánh.', QUA_SO_MINH_CHUNG: 'Lỗi này đã đủ 12 minh chứng.',
    DA_GUI_KHONG_SUA: 'Phiếu QC đã gửi, không thêm minh chứng được nữa.', ANH_QUA_LON: 'Ảnh quá lớn.',
    THIEU_CHI_NHANH_THU: 'Chọn chi nhánh thử trước khi bật "Chỉ hộp của chi nhánh thử".'
  };
  const tenLoi = e => LOI[e && e.message] || (e && e.message) || 'Có lỗi, thử lại.';
  const luc = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : ''; };
  const gio = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''; };
  const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const the = (tt, bang) => { const x = bang[tt] || ['—', '#94a3b8']; return `<span class="mcam-the" style="--m:${x[1]}">${esc(x[0])}</span>`; };

  const CSS = `
.mcam{animation:mcamLen .35s both}
@keyframes mcamLen{from{opacity:0;transform:translateY(8px)}}
@keyframes mcamQuet{to{transform:rotate(360deg)}}
@keyframes mcamNhip{0%,100%{box-shadow:0 0 0 0 rgba(22,163,74,.45)}50%{box-shadow:0 0 0 6px rgba(22,163,74,0)}}
.mcam-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#fdf4ff;background:radial-gradient(circle at 90% 0%,#f472b6,transparent 45%),linear-gradient(120deg,#1e1b4b,#4c1d95 55%,#be185d)}
.mcam-hero::before{content:"";position:absolute;inset:-60%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.16),transparent 18%);animation:mcamQuet 18s linear infinite;pointer-events:none}
.mcam-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#fff}
.mcam-hero p{position:relative;margin:0;font-size:13.5px;opacity:.93;max-width:760px}
.mcam-so{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:12px}
.mcam-so div{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;min-width:0}
.mcam-so b{display:block;font-size:24px;line-height:1.1}
.mcam-so span{font-size:12.5px;opacity:.75}
.mcam-luu{background:color-mix(in srgb,#f59e0b 14%,transparent);border:1px solid color-mix(in srgb,#f59e0b 45%,transparent);border-radius:14px;padding:10px 12px;font-size:13px;margin-bottom:12px}
.mcam-cong{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.mcam-cong input{flex:1;min-width:200px;border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:12px;padding:9px 12px;font:inherit}
.mcam button,.mcam-lop button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 13px;font-weight:700;cursor:pointer;font:inherit;font-weight:700}
.mcam button.chinh,.mcam-lop button.chinh{background:var(--pri);color:#fff;border-color:transparent}
.mcam button.nguy,.mcam-lop button.nguy{color:#dc2626}
.mcam-ds{max-height:68vh;overflow-y:auto;display:grid;gap:10px;padding-right:2px}
.mcam-cn{background:var(--surface);border:1px solid var(--line);border-radius:18px;overflow:hidden;min-width:0}
.mcam-cn>.dau{display:flex;gap:10px;align-items:center;padding:12px 14px;cursor:pointer;flex-wrap:wrap}
.mcam-cn>.dau .ten{font-weight:800;font-size:15px;flex:1;min-width:140px}
.mcam-cn>.dau .dem{font-size:12.5px;opacity:.75}
.mcam-the{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;color:var(--m);background:color-mix(in srgb,var(--m) 13%,transparent)}
.mcam-the::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--m)}
.mcam-the[style*="16a34a"]::before{animation:mcamNhip 2.2s infinite}
.mcam-than{border-top:1px solid var(--line);padding:12px 14px;display:grid;gap:12px}
.mcam-hop{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:13px}
.mcam-hop .phu{opacity:.7}
.mcam-goi{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12.5px}
.mcam-goi button{padding:4px 10px;font-size:12px}
.mcam-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.mcam-o{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--sel);min-width:0}
.mcam-o .hinh{aspect-ratio:16/9;background:#0b0f17 center/cover no-repeat;display:grid;place-items:center;color:#94a3b8;font-size:12px;cursor:pointer}
.mcam-o .chu{padding:8px 10px;display:grid;gap:4px;font-size:12.5px;min-width:0}
.mcam-o .chu b{font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mcam-o .chu .loi{color:#dc2626;overflow-wrap:anywhere}
.mcam-o .nut{display:flex;gap:6px;flex-wrap:wrap;padding:0 10px 10px}
.mcam-o .nut button{padding:4px 10px;font-size:12px}
.mcam-trong{text-align:center;padding:30px 10px;opacity:.75}.mcam-trong .big{font-size:40px}
/* Lớp phủ nằm TRÊN thanh tab nổi (120), nút nổi (119), bong bóng trò chuyện (118); dưới khung xem ảnh (200).
   Thân cuộn trong khung, hàng nút cuối dính đáy nên luôn bấm được trên điện thoại (sửa 01/01/2027). */
.mcam-lop{position:fixed;inset:0;z-index:180;background:rgba(8,10,20,.55);display:grid;place-items:center;
  padding:max(12px,env(safe-area-inset-top,0px)) 12px max(12px,env(safe-area-inset-bottom,0px))}
.mcam-lop .hop{background:var(--surface);color:var(--txt);border-radius:20px;border:1px solid var(--line);width:min(760px,100%);
  max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);overflow:auto;overscroll-behavior:contain;padding:16px 18px;min-width:0}
.mcam-lop .cuoi{position:sticky;bottom:-16px;margin:10px -18px -16px;padding:10px 18px 12px;background:var(--surface);border-top:1px solid var(--line);z-index:2}
.mcam-lop .hop,.mcam-lop .cuoi{-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7)}   /* bảng Liquid: nền trong mờ → làm nhoè chữ phía sau cho dễ đọc */
.mcam-lop .ca-hang{grid-column:1/-1}
.mcam-dsthu{border:1px solid var(--line);border-radius:10px;background:var(--sel);max-height:190px;overflow-y:auto;margin-top:6px}
.mcam-lop .mcam-dsthu label{display:flex;align-items:center;gap:8px;margin:0;padding:8px 10px;border-bottom:1px solid var(--line);cursor:pointer;font-size:13.5px}
.mcam-lop .mcam-dsthu label:last-child{border-bottom:0}
.mcam-lop .mcam-dsthu input{flex:none;width:auto;padding:0;margin:0}
.mcam-lop h3{margin:0 0 10px;font-size:17px}
.mcam-lop label{display:grid;gap:4px;font-size:13px;margin-bottom:10px}
.mcam-lop input,.mcam-lop select{min-width:0;max-width:100%;box-sizing:border-box;border:1px solid var(--line);background:var(--sel);color:var(--txt);border-radius:10px;padding:8px 10px;font:inherit}
.mcam-lop .hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.mcam-lop .cuoi{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}
.mcam-khoa{font:600 13px/1.5 ui-monospace,monospace;background:var(--sel);border:1px dashed var(--line);border-radius:12px;padding:10px;overflow-wrap:anywhere;user-select:all}
.mcam-anh{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:56vh;overflow-y:auto}
.mcam-anh figure{margin:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;position:relative}
.mcam-anh img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;cursor:zoom-in;background:#0b0f17}
.mcam-anh figcaption{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 8px;font-size:12px}
.mcam-anh figure.giu{border-color:#f59e0b;box-shadow:0 0 0 2px color-mix(in srgb,#f59e0b 35%,transparent)}
.mcam-to{width:100%;border-radius:12px;display:block;background:#0b0f17}
.mcam-lop .hop.rong{width:min(1280px,100%)}
.mcam-song{display:grid;gap:8px;grid-template-columns:repeat(var(--cot,2),minmax(0,1fr))}
.mcam-song .o{position:relative;background:#0b0f17;border-radius:12px;overflow:hidden;aspect-ratio:16/9;min-width:0}
.mcam-song iframe,.mcam-song img{position:absolute;inset:0;width:100%;height:100%;border:0;object-fit:contain;background:#0b0f17}
.mcam-song .nhan{position:absolute;left:8px;top:6px;z-index:2;color:#fff;font-size:12.5px;font-weight:700;text-shadow:0 1px 3px #000;pointer-events:none;max-width:calc(100% - 90px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mcam-song .to{position:absolute;right:6px;top:4px;z-index:2;padding:3px 9px!important;font-size:12px!important;background:rgba(0,0,0,.55)!important;color:#fff!important;border-color:transparent!important}
.mcam-song .o.lon{aspect-ratio:auto;height:min(70vh,720px)}
.mcam-qc{max-height:52vh;overflow-y:auto;display:grid;gap:10px}
.mcam-qc .phieu{border:1px solid var(--line);border-radius:14px;padding:10px 12px;display:grid;gap:8px}
.mcam-qc .loi{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;font-size:13px;border-top:1px dashed var(--line);padding-top:8px}
.mcam-anh .qc{font-size:11px;color:#7c3aed;font-weight:700}
@media (max-width:600px){.mcam-hero h2{font-size:19px}.mcam-luoi{grid-template-columns:1fr 1fr}.mcam-song{--cot:1!important}
  .mcam-lop{padding:max(8px,env(safe-area-inset-top,0px)) 8px max(8px,env(safe-area-inset-bottom,0px))}
  .mcam-lop .hop{padding:14px 14px 16px;border-radius:18px;max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px)}
  .mcam-lop .cuoi{margin:10px -14px -16px;padding:10px 14px 12px}
  .mcam-lop .hang{grid-template-columns:1fr 1fr}}
`;

  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  async function chay(fn) { try { return await fn(); } catch (e) { C.toast(tenLoi(e), 'bad'); return null; } }
  async function tai() { TQ = await goi('cam_tong_quan'); }

  function ve() {
    if (!TQ) return;
    const ds = TQ.chiNhanh, q = bo(TIM);
    const hopTT = t => ds.filter(x => x.hop.trangThai === t).length;
    const coHinh = ds.reduce((a, x) => a + x.dem.coHinh, 0), matHinh = ds.reduce((a, x) => a + x.dem.matHinh, 0), tong = ds.reduce((a, x) => a + x.dem.camera, 0);
    const loc = ds.filter(x => !q || bo(x.ten).includes(q) || x.camera.some(c => bo(c.ten + ' ' + c.viTri).includes(q)));
    K.innerHTML = `<div class="mcam">
      <div class="mcam-hero"><h2>📷 Camera chi nhánh</h2><p>Trạng thái hộp cầu nối, camera có hình hay không và ảnh chụp định kỳ ${TQ.cai.chuKyPhut} phút một lần
        (từ ${TQ.cai.gioTu}:00 đến ${TQ.cai.gioDen}:00, giữ ${TQ.cai.giuNgay} ngày). Mở một chi nhánh rồi bấm ▶ Xem trực tiếp để xem video.</p></div>
      <div class="mcam-so">
        <div><b>${hopTT('truc_tuyen')}</b><span>hộp trực tuyến</span></div>
        <div><b style="color:#dc2626">${hopTT('mat_ket_noi')}</b><span>hộp mất kết nối</span></div>
        <div><b>${ds.length - hopTT('chua_co')}</b><span>chi nhánh đã có hộp / ${ds.length}</span></div>
        <div><b>${coHinh}<small style="font-size:14px;opacity:.6"> / ${tong}</small></b><span>camera có hình</span></div>
        <div><b style="color:#dc2626">${matHinh}</b><span>camera mất hình</span></div>
      </div>
      ${TQ.quyen.quanTri ? `<div class="mcam-luu">Chỉ khai camera ở khu vực chung (quầy, sảnh, hành lang, quầy bar, lối vào, kho). Không đưa camera trong phòng hát, nhà vệ sinh, phòng thay đồ vào danh mục. Chi nhánh cần có biển báo camera và nhân viên được thông báo bằng văn bản.</div>` : ''}
      <div class="mcam-cong"><input id="mcamTim" placeholder="Tìm chi nhánh hoặc camera…" value="${esc(TIM)}" autocomplete="off">
        <button data-lammoi>↻ Làm mới</button>${TQ.quyen.quanTriTatCa ? '<button data-cai>⚙️ Cài đặt chụp</button>' : ''}</div>
      <div class="mcam-ds">${loc.length ? loc.map(veCN).join('') : '<div class="mcam-trong"><div class="big">🔎</div>Không có chi nhánh khớp.</div>'}</div>
    </div>`;
    const o = $('mcamTim');
    o.addEventListener('input', () => { TIM = o.value; const vt = o.selectionStart; ve(); const n = $('mcamTim'); n.focus(); n.setSelectionRange(vt, vt); });
  }

  function veCN(cn) {
    const h = cn.hop, mo = !!MO[cn.id];
    const thongTin = h.trangThai === 'chua_co' ? 'Chưa tạo khoá hộp cầu nối.'
      : `Nhịp cuối: ${esc(luc(h.lanCuoi) || 'chưa có')}${h.phienBan ? ' · tác tử ' + esc(h.phienBan) + (h.canCapNhat ? ' (bản ' + esc(TQ.banTacTu) + ' chưa lên)' : '') : ''}${h.khoaCuoi ? ' · khoá …' + esc(h.khoaCuoi) : ''}${h.ip ? ' · IP ' + esc(h.ip) : ''}`
        + (h.loiCapNhat ? ` · <b style="color:#dc2626">${esc(h.loiCapNhat)}</b>` : '');
    const nutHop = cn.quanTri ? `<button data-hoptao="${esc(cn.id)}">${h.trangThai === 'chua_co' ? '🔑 Tạo khoá hộp' : '🔁 Đổi khoá hộp'}</button>
      ${h.trangThai !== 'chua_co' ? `<button data-hopkhoa="${esc(cn.id)}" data-k="${h.trangThai === 'khoa' ? 0 : 1}" class="${h.trangThai === 'khoa' ? '' : 'nguy'}">${h.trangThai === 'khoa' ? 'Mở khoá hộp' : 'Khoá hộp'}</button>` : ''}
      <button data-them="${esc(cn.id)}" class="chinh">＋ Thêm camera</button>` : '';
    const goiY = cn.quanTri && h.luongChuaKhai && h.luongChuaKhai.length ? `<div class="mcam-goi"><span>Hộp có luồng chưa khai:</span>${h.luongChuaKhai.map(x => `<button data-them="${esc(cn.id)}" data-nguon="${esc(x)}">＋ ${esc(x)}</button>`).join('')}</div>` : '';
    const luoi = cn.camera.length ? `<div class="mcam-luoi">${cn.camera.map(c => veO(cn, c)).join('')}</div>`
      : `<div class="mcam-trong" style="padding:14px">Chưa khai camera nào.${cn.quanTri ? ' Bấm "Thêm camera" và đặt tên luồng trùng với go2rtc của hộp.' : ''}</div>`;
    return `<div class="mcam-cn"><div class="dau" data-mo="${esc(cn.id)}"><span class="ten">${mo ? '▾' : '▸'} ${esc(cn.ten)}</span>
      ${the(h.trangThai, HOP)}<span class="dem">${cn.dem.coHinh}/${cn.dem.camera} có hình${cn.dem.matHinh ? ' · <b style="color:#dc2626">' + cn.dem.matHinh + ' mất hình</b>' : ''}</span></div>
      ${mo ? `<div class="mcam-than"><div class="mcam-hop"><span class="phu">${thongTin}</span>${cn.camera.length ? `<button data-song="${esc(cn.id)}" class="chinh">▶ Xem trực tiếp</button>` : ''}${nutHop}</div>${goiY}${luoi}</div>` : ''}</div>`;
  }

  function veO(cn, c) {
    const a = c.anhMoi;
    return `<div class="mcam-o"><div class="hinh" data-ngay="${c.id}" ${a ? `style="background-image:url('${esc(a.link)}')"` : ''}>${a ? '' : 'Chưa có ảnh chụp'}</div>
      <div class="chu"><b title="${esc(c.ten)}">${esc(c.ten)}</b><span>${esc(c.viTri || '—')} · luồng <code>${esc(c.nguon)}</code></span>
        <span>${the(c.trangThai, CAM)} ${a ? 'ảnh lúc ' + esc(gio(a.luc)) : ''}${c.chup ? '' : ' · không chụp'}${c.cham ? '' : ' · không chấm'}</span>
        ${c.loi ? `<span class="loi">${esc(c.loi)}</span>` : ''}</div>
      <div class="nut"><button data-ngay="${c.id}">🖼 Ảnh trong ngày</button>${cn.quanTri ? `<button data-sua="${c.id}" data-cn="${esc(cn.id)}">Sửa</button><button data-xoa="${c.id}" class="nguy">Xoá</button>` : ''}</div></div>`;
  }

  /* ─── lớp phủ (form, khoá hộp, ảnh trong ngày) ─── */
  function moLop(html) {
    if (LOP) { if (SONG && SONG.hen) { clearInterval(SONG.hen); SONG.hen = null; } LOP.innerHTML = `<div class="hop">${html}</div>`; return; }   // đang mở lớp khác (vd đổi ngày, form → khoá): thay nội dung, không mượn thêm nấc Back
    LOP = document.createElement('div'); LOP.className = 'mcam-lop';
    LOP.innerHTML = `<div class="hop">${html}</div>`;
    LOP.addEventListener('click', e => { if (e.target === LOP) dongLop(); else click(e); });
    document.body.appendChild(LOP); C.moModalCoBack();
  }
  function dongLop(khongBack) { if (!LOP) return; dungSong(); XEM = null; LOP.remove(); LOP = null; if (!khongBack) C.dongModalCoBack(); }

  function timCam(id) { for (const cn of TQ.chiNhanh) { const c = cn.camera.find(x => x.id === id); if (c) return { cn, c }; } return {}; }

  function formCam(cnId, c, nguonGoiY) {
    const cn = TQ.chiNhanh.find(x => x.id === cnId); c = c || {};
    moLop(`<h3>${c.id ? 'Sửa camera' : 'Thêm camera'} · ${esc(cn ? cn.ten : '')}</h3>
      <div class="hang"><label>Tên camera<input id="mcamTen" maxlength="60" value="${esc(c.ten || '')}" placeholder="vd Quầy lễ tân"></label>
        <label>Vị trí<input id="mcamViTri" maxlength="120" value="${esc(c.viTri || '')}" placeholder="vd Tầng trệt, nhìn cửa vào"></label></div>
      <div class="hang"><label>Tên luồng trong go2rtc của hộp<input id="mcamNguon" maxlength="40" value="${esc(c.nguon || nguonGoiY || '')}" placeholder="vd quay"></label>
        <label>Hãng đầu ghi<input id="mcamHang" maxlength="40" value="${esc(c.hang || '')}" placeholder="vd Hikvision"></label>
        <label>Kênh trên đầu ghi<input id="mcamKenh" maxlength="20" value="${esc(c.kenh || '')}" placeholder="vd 1"></label>
        <label>Thứ tự<input id="mcamThuTu" type="number" min="0" max="999" value="${esc(c.thuTu || 0)}"></label></div>
      <label><span><input type="checkbox" id="mcamChup" ${c.id && !c.chup ? '' : 'checked'}> Chụp ảnh định kỳ camera này</span></label>
      <label><span><input type="checkbox" id="mcamCham" ${c.id && !c.cham ? '' : 'checked'}> Dùng để chấm chất lượng (QC Camera online)</span></label>
      <label><span><input type="checkbox" id="mcamAn" ${c.an ? 'checked' : ''}> Ẩn với người xem (vẫn giữ trong danh mục)</span></label>
      <div class="cuoi"><button data-dong>Huỷ</button><button class="chinh" data-luucam="${c.id || ''}" data-cn="${esc(cnId)}">Lưu</button></div>`);
    setTimeout(() => { const n = $('mcamTen'); if (n) n.focus(); }, 30);
  }

  async function moNgay(camId, ngay) {
    const { c, cn } = timCam(camId);
    const r = await chay(() => goi('cam_anh_ds', { cameraId: camId, ngay: ngay || homNay() }));
    if (!r) return;
    const giu = r.anh.filter(x => x.giu).length;
    moLop(`<h3>🖼 ${esc(c ? c.ten : r.camera.ten)} · ảnh chụp ngày</h3>
      <div class="mcam-cong"><input type="date" id="mcamNgay" value="${esc(r.ngay)}" max="${homNay()}" style="flex:0 1 180px"><span>${r.anh.length} ảnh${giu ? ' · ' + giu + ' đang giữ' : ''}</span></div>
      <div id="mcamTo"></div>
      ${r.anh.length ? `<div class="mcam-anh">${r.anh.map(a => `<figure class="${a.giu ? 'giu' : ''}"><img loading="lazy" src="${esc(a.link)}" data-to="${esc(a.link)}" data-luc="${esc(a.luc)}" data-anh="${a.id}" alt="">
        <figcaption><span>${esc(gio(a.luc))}${a.ganQc ? ` <span class="qc" title="Đã gắn vào phiếu QC">📎 ${esc(a.ganQc)}</span>` : ''}</span><button data-giu="${a.id}" data-g="${a.giu ? 0 : 1}" data-cam="${camId}" title="${a.giu ? 'Bỏ giữ' : 'Giữ lại làm minh chứng, không tự xoá'}">${a.giu ? '📌 Đang giữ' : '📌 Giữ'}</button></figcaption></figure>`).join('')}</div>`
        : '<div class="mcam-trong"><div class="big">🌙</div>Ngày này chưa có ảnh (ngoài giờ chụp, hộp mất kết nối, hoặc camera không bật chụp).</div>'}
      <p style="font-size:12.5px;opacity:.75;margin:10px 0 0">Ảnh "Giữ" không bị tự xoá sau ${TQ.cai.giuNgay} ngày. Làm minh chứng cho phiếu QC: bấm vào ảnh rồi bấm "📎 Gắn vào phiếu QC" (ảnh được chép sang phiếu, camera dọn ảnh cũ cũng không mất).</p>
      <div class="cuoi"><button data-dong>Đóng</button></div>`);
    XEM = { camId, ngay: r.ngay, cnId: (cn && cn.id) || r.camera.chiNhanhId };
    const d = $('mcamNgay'); d.addEventListener('change', () => moNgay(camId, d.value));
  }

  /* ─── Đợt 2: gắn ảnh vào phiếu QC ─── */
  async function moGanQc() {
    if (!XEM || !XEM.id) return;
    const r = await chay(() => goi('cam_qc_phieu', { chiNhanhId: XEM.cnId }));
    if (!r) return;
    const cn = TQ.chiNhanh.find(x => x.id === XEM.cnId);
    const noi = !r.coQuyenQC ? `<div class="mcam-trong"><div class="big">🔒</div>Tài khoản này chưa có quyền tạo phiếu QC ở ${esc(cn ? cn.ten : 'chi nhánh này')}.<br>Tick "QC: tạo phiếu" cho mình trong Phân quyền rồi thử lại.</div>`
      : !r.phieu.length ? `<div class="mcam-trong"><div class="big">📝</div>Chưa có phiếu QC nháp nào của bạn ở ${esc(cn ? cn.ten : 'chi nhánh này')}.<br>Vào QC chi nhánh, tạo phiếu hình thức "Camera online" và ghi lỗi trước, rồi quay lại gắn ảnh.</div>`
      : `<div class="mcam-qc">${r.phieu.map(p => `<div class="phieu"><div><b>${esc(p.ma)}</b> · ${esc(p.hinhThucTen)} · tạo ${esc(luc(p.taoLuc))}${p.cameraTu ? ' · xem camera ' + esc(p.cameraTu.replace('T', ' ')) + (p.cameraDen ? ' → ' + esc(p.cameraDen.replace('T', ' ')) : '') : ''}</div>
          ${p.loi.length ? p.loi.map(l => `<div class="loi"><span><b>${esc(l.danhMuc)}</b> · ${esc(l.mucDo)} · ${esc(l.moTa)} <span style="opacity:.7">(${l.soMinhChung} minh chứng)</span></span>
            <button class="chinh" data-ganqc="${l.id}" data-tk="${p.id}" ${l.day ? 'disabled title="Đã đủ 12 minh chứng"' : ''}>📎 Gắn vào lỗi này</button></div>`).join('')
            : '<div class="loi"><span style="opacity:.75">Phiếu này chưa ghi lỗi nào. Ghi lỗi trong QC chi nhánh trước.</span></div>'}</div>`).join('')}</div>`;
    moLop(`<h3>📎 Gắn ảnh vào phiếu QC · ${esc(cn ? cn.ten : '')}</h3>
      <img class="mcam-to" src="${esc(XEM.link)}" alt="" style="max-height:32vh;object-fit:contain"><p style="font-size:12.5px;margin:4px 0 10px">Chụp lúc ${esc(luc(XEM.luc))}. Chỉ hiện phiếu nháp do bạn tạo ở chi nhánh này.</p>
      ${r.coQuyenQC && r.phieu.length ? '<label>Ghi chú cho minh chứng (để trống thì ghi tên camera và giờ chụp)<input id="mcamMoTaQc" maxlength="300"></label>' : ''}
      ${noi}
      <div class="cuoi"><button data-quaylai>← Quay lại ảnh</button><button data-dong>Đóng</button></div>`);
  }

  /* ─── Đợt 2: xem trực tiếp ─── */
  function dungSong() { if (SONG && SONG.hen) clearInterval(SONG.hen); SONG = null; }
  async function moSong(cnId) {
    const r = await chay(() => goi('cam_song_mo', { chiNhanhId: cnId }));
    if (!r) return;
    if (!r.luong.length) return C.toast('Chi nhánh này chưa khai camera', 'bad');
    dungSong();
    SONG = { cnId, goc: r.goc, luong: r.luong, so: innerWidth < 600 ? 1 : 4, trang: 0, tietKiem: innerWidth < 600, hen: null, tim: '' };
    veSong();
  }
  const oSong = (x, lon) => {
    const src = lon ? x.srcChinh : x.src;
    const noi = SONG.tietKiem && !lon ? `<img data-khung="${esc(x.src)}" src="${esc(SONG.goc + 'api/frame.jpeg?src=' + encodeURIComponent(x.src) + '&t=' + Date.now())}" alt="">`
      : `<iframe src="${esc(SONG.goc + 'stream.html?src=' + encodeURIComponent(src) + '&mode=mse&background=false')}" allow="autoplay; fullscreen" loading="lazy" referrerpolicy="no-referrer"></iframe>`;
    return `<div class="o${lon ? ' lon' : ''}">${noi}<span class="nhan">${esc(x.ten)}${lon ? ' · nét cao' : ''}</span>${lon ? '' : `<button class="to" data-phongto="${x.id}">⛶ Phóng to</button>`}</div>`;
  };
  function veSong(lonId) {
    if (!SONG) return;
    if (SONG.hen) { clearInterval(SONG.hen); SONG.hen = null; }
    const cn = TQ.chiNhanh.find(x => x.id === SONG.cnId), q = bo(SONG.tim);
    const ds = SONG.luong.filter(x => !q || bo(x.ten + ' ' + x.viTri).includes(q));
    const soTrang = Math.max(1, Math.ceil(ds.length / SONG.so)); if (SONG.trang >= soTrang) SONG.trang = 0;
    const lon = lonId && SONG.luong.find(x => x.id === lonId);
    const trang = ds.slice(SONG.trang * SONG.so, SONG.trang * SONG.so + SONG.so);
    const cot = SONG.so === 1 ? 1 : SONG.so <= 4 ? 2 : SONG.so <= 9 ? 3 : 4;
    moLop(`<h3>▶ Trực tiếp · ${esc(cn ? cn.ten : '')}</h3>
      ${lon ? `<div class="mcam-song" style="--cot:1">${oSong(lon, true)}</div>
        <p style="font-size:12.5px;opacity:.75;margin:8px 0 0">Luồng nét cao chỉ có khi hộp ở chi nhánh khai thêm luồng "${esc(lon.srcChinh.split('_').slice(1).join('_').replace(/_chinh$/, '-chinh'))}" và máy trung tâm khai "${esc(lon.srcChinh)}".</p>
        <div class="cuoi"><button data-xemluong="${lon.id}">Xem luồng nhẹ</button><button data-veluoi>← Về lưới</button><button data-dong>Đóng</button></div>`
      : `<div class="mcam-cong">${SONG.luong.length > 4 ? `<input id="mcamTimSong" placeholder="Tìm camera…" value="${esc(SONG.tim)}" autocomplete="off">` : ''}
          <select id="mcamSoO">${[1, 4, 6, 9, 16].map(n => `<option value="${n}" ${n === SONG.so ? 'selected' : ''}>${n} ô</option>`).join('')}</select>
          <label style="display:flex;gap:6px;align-items:center;font-size:13px;margin:0"><input type="checkbox" id="mcamTietKiem" ${SONG.tietKiem ? 'checked' : ''}> Tiết kiệm mạng (ảnh 5 giây)</label>
          ${soTrang > 1 ? `<button data-trang="-1">‹</button><span style="font-size:13px">${SONG.trang + 1}/${soTrang}</span><button data-trang="1">›</button>` : ''}</div>
        <div class="mcam-song" style="--cot:${cot}">${trang.length ? trang.map(x => oSong(x)).join('') : '<div class="mcam-trong">Không có camera khớp.</div>'}</div>
        <p style="font-size:12.5px;opacity:.75;margin:8px 0 0">Đóng màn này là dừng tải video. Link xem dùng được 2 giờ kể từ lúc mở, hết hạn thì bấm ▶ Xem trực tiếp lại.</p>
        <div class="cuoi"><button data-dong>Đóng</button></div>`}`);
    const hop = LOP && LOP.querySelector('.hop'); if (hop) hop.classList.add('rong');
    const so = $('mcamSoO'); if (so) so.addEventListener('change', () => { SONG.so = Number(so.value) || 4; SONG.trang = 0; veSong(); });
    const tk = $('mcamTietKiem'); if (tk) tk.addEventListener('change', () => { SONG.tietKiem = tk.checked; veSong(); });
    const ts = $('mcamTimSong'); if (ts) ts.addEventListener('input', () => { SONG.tim = ts.value; SONG.trang = 0; const vt = ts.selectionStart; veSong(); const n = $('mcamTimSong'); if (n) { n.focus(); n.setSelectionRange(vt, vt); } });
    if (SONG.tietKiem && !lon) SONG.hen = setInterval(() => {
      if (!LOP || !SONG) return dungSong();
      LOP.querySelectorAll('img[data-khung]').forEach(i => { i.src = SONG.goc + 'api/frame.jpeg?src=' + encodeURIComponent(i.dataset.khung) + '&t=' + Date.now(); });
    }, 5000);
  }

  async function click(e) {
    const b = e.target.closest('[data-mo],[data-lammoi],[data-cai],[data-hoptao],[data-hopkhoa],[data-them],[data-sua],[data-xoa],[data-ngay],[data-dong],[data-luucam],[data-luucai],[data-giu],[data-to],[data-chep],[data-gan],[data-ganqc],[data-quaylai],[data-song],[data-phongto],[data-veluoi],[data-xemluong],[data-trang]');
    if (!b || DANG) return;
    const d = b.dataset;
    if ('dong' in d) return dongLop();
    if ('mo' in d && !e.target.closest('button')) { MO[d.mo] = !MO[d.mo]; return ve(); }
    if ('lammoi' in d) { await chay(tai); return ve(); }
    if ('to' in d) {
      const t = $('mcamTo');
      if (XEM) Object.assign(XEM, { id: Number(d.anh) || 0, link: d.to, luc: d.luc });
      if (t) { t.innerHTML = `<img class="mcam-to" src="${esc(d.to)}" alt=""><div class="mcam-cong" style="margin:6px 0 10px"><span style="font-size:12.5px;flex:1">Chụp lúc ${esc(luc(d.luc))}</span><button data-gan>📎 Gắn vào phiếu QC</button></div>`; t.scrollIntoView({ block: 'nearest' }); }
      return;
    }
    if ('gan' in d) return moGanQc();
    if ('quaylai' in d) { const x = XEM; return x ? moNgay(x.camId, x.ngay) : dongLop(); }
    if ('song' in d) return moSong(d.song);
    if ('phongto' in d) return veSong(Number(d.phongto));
    if ('veluoi' in d) return veSong();
    if ('xemluong' in d) { const x = SONG && SONG.luong.find(y => y.id === Number(d.xemluong)); if (x) { const o = LOP.querySelector('.mcam-song'); o.innerHTML = oSong(Object.assign({}, x, { srcChinh: x.src }), true); } return; }
    if ('trang' in d) { if (SONG) { const n = Math.max(1, Math.ceil(SONG.luong.length / SONG.so)); SONG.trang = (SONG.trang + Number(d.trang) + n) % n; veSong(); } return; }
    if ('chep' in d) { try { await navigator.clipboard.writeText($('mcamKhoa').textContent); C.toast('Đã chép khoá', 'ok'); } catch (x) { C.toast('Không chép được, hãy bôi đen rồi chép tay', 'bad'); } return; }
    if ('ngay' in d && d.ngay) return moNgay(Number(d.ngay));
    if ('them' in d) return formCam(d.them, null, d.nguon || '');
    if ('sua' in d) { const { c } = timCam(Number(d.sua)); return formCam(d.cn, c); }
    if ('cai' in d) {
      const c = TQ.cai;
      moLop(`<h3>⚙️ Cài đặt chụp ảnh (toàn chuỗi)</h3>
        <div class="hang"><label>Chụp mấy phút một lần<input id="mcamCk" type="number" min="2" max="60" value="${c.chuKyPhut}"></label>
          <label>Giữ ảnh bao nhiêu ngày<input id="mcamGiu" type="number" min="1" max="90" value="${c.giuNgay}"></label>
          <label>Chụp từ giờ<input id="mcamTu" type="number" min="0" max="23" value="${c.gioTu}"></label>
          <label>Đến trước giờ<input id="mcamDen" type="number" min="0" max="23" value="${c.gioDen}"></label>
          <label>Báo mất kết nối sau (phút)<input id="mcamMat" type="number" min="15" max="240" value="${c.matKetNoiPhut}"></label></div>
        <h3 style="margin-top:14px">🔄 Tự cập nhật phần mềm hộp (bản ${esc(TQ.banTacTu || '')})</h3>
        <div class="hang"><label class="ca-hang">Cập nhật<select id="mcamCapNhat">
            <option value="2" ${c.capNhat === 2 ? 'selected' : ''}>Mọi hộp tự lên bản mới</option>
            <option value="1" ${c.capNhat === 1 ? 'selected' : ''}>Chỉ hộp của chi nhánh thử</option>
            <option value="0" ${c.capNhat === 0 ? 'selected' : ''}>Tắt, hộp giữ bản đang chạy</option></select></label>
          <div class="ca-hang" style="font-size:13px">Chi nhánh thử${c.cnThu ? ` · đang chọn <b>${esc((TQ.chiNhanh.find(x => x.id === c.cnThu) || {}).ten || c.cnThu)}</b>` : ''}
            <input id="mcamTimThu" placeholder="Tìm chi nhánh…" autocomplete="off" style="width:100%;margin-top:4px;box-sizing:border-box">
            <div class="mcam-dsthu" id="mcamDsThu"><label><input type="radio" name="mcamCnThu" value="" ${c.cnThu ? '' : 'checked'}> (chưa chọn)</label>${TQ.chiNhanh.map(x =>
              `<label data-ten="${esc(bo(x.ten))}"><input type="radio" name="mcamCnThu" value="${esc(x.id)}" ${x.id === c.cnThu ? 'checked' : ''}> ${esc(x.ten)}</label>`).join('')}</div></div></div>
        <p style="font-size:12.5px;opacity:.75">Hộp kiểm bản mới ở mỗi nhịp (khoảng 1 phút). Nên chọn "Chỉ hộp của chi nhánh thử" trước, chạy ổn vài ngày rồi mới chuyển sang mọi hộp. Bản mới chạy lỗi 3 lần liền thì hộp tự quay về bản cũ và báo ở đây.</p>
        <p style="font-size:12.5px;opacity:.75">Giờ mở cửa 10:00 đến 06:00 thì đặt từ 10 đến 6. Từ giờ bằng đến giờ nghĩa là chụp cả ngày. Báo mất kết nối gửi Telegram cho admin một lần mỗi đợt, chỉ trong giờ chụp.</p>
        <div class="cuoi"><button data-dong>Huỷ</button><button class="chinh" data-luucai>Lưu</button></div>`);
      const tt = $('mcamTimThu'), ds = $('mcamDsThu');
      if (tt && ds && tt.addEventListener) tt.addEventListener('input', () => { const q = bo(tt.value);
        ds.querySelectorAll('label[data-ten]').forEach(o => { o.style.display = !q || o.dataset.ten.includes(q) ? '' : 'none'; }); });
      return;
    }
    DANG = true;
    try {
      if ('luucai' in d) {
        const r = await chay(() => goi('cam_cai_luu', { chuKyPhut: $('mcamCk').value, giuNgay: $('mcamGiu').value, gioTu: $('mcamTu').value, gioDen: $('mcamDen').value, matKetNoiPhut: $('mcamMat').value,
          capNhat: $('mcamCapNhat').value, cnThu: ((LOP && LOP.querySelector('input[name="mcamCnThu"]:checked')) || { value: '' }).value }));
        if (r) { dongLop(); C.toast('Đã lưu cài đặt chụp', 'ok'); await chay(tai); ve(); }
      } else if ('luucam' in d) {
        const r = await chay(() => goi('cam_camera_luu', { id: d.luucam ? Number(d.luucam) : undefined, chiNhanhId: d.cn, ten: $('mcamTen').value, viTri: $('mcamViTri').value,
          nguon: $('mcamNguon').value, hang: $('mcamHang').value, kenh: $('mcamKenh').value, thuTu: $('mcamThuTu').value,
          chup: $('mcamChup').checked, cham: $('mcamCham').checked, an: $('mcamAn').checked }));
        if (r) { dongLop(); MO[d.cn] = true; C.toast('Đã lưu camera', 'ok'); await chay(tai); ve(); }
      } else if ('xoa' in d) {
        const { c } = timCam(Number(d.xoa));
        if (c && confirm('Xoá camera "' + c.ten + '" khỏi danh mục? Ảnh chụp chưa đánh dấu giữ của camera này cũng bị xoá.')) {
          const r = await chay(() => goi('cam_camera_xoa', { id: c.id })); if (r) { C.toast('Đã xoá camera', 'ok'); await chay(tai); ve(); }
        }
      } else if ('hoptao' in d) {
        const cn = TQ.chiNhanh.find(x => x.id === d.hoptao), doi = cn.hop.trangThai !== 'chua_co';
        if (doi && !confirm('Đổi khoá hộp của ' + cn.ten + '? Khoá cũ hết dùng ngay, hộp sẽ ngừng gửi cho tới khi dán khoá mới vào hộp.')) return;
        const r = await chay(() => goi('cam_hop_tao', { chiNhanhId: cn.id }));
        if (r) {
          await chay(tai); ve();
          moLop(`<h3>🔑 Khoá hộp cầu nối · ${esc(cn.ten)}</h3>
            <p>Khoá chỉ hiện <b>một lần này</b>. Chép và dán vào hộp khi chạy <code>sudo bash cai-dat.sh</code>, hoặc sửa dòng <code>CAM_KHOA=</code> trong <code>/etc/cam-hop/cau-hinh.env</code> rồi <code>sudo systemctl restart cam-hop</code>.</p>
            <div class="mcam-khoa" id="mcamKhoa">${esc(r.khoa)}</div>
            <p style="font-size:12.5px;opacity:.8">Không gửi khoá qua nhóm chat. Lộ khoá thì bấm "Đổi khoá hộp" để khoá cũ hết dùng.</p>
            <div class="cuoi"><button data-chep>📋 Chép khoá</button><button class="chinh" data-dong>Đã chép, đóng</button></div>`);
        }
      } else if ('hopkhoa' in d) {
        const khoa = d.k === '1';
        if (!khoa || confirm('Khoá hộp cầu nối này? Hộp sẽ ngừng gửi trạng thái và ảnh cho tới khi mở lại.')) {
          const r = await chay(() => goi('cam_hop_khoa', { chiNhanhId: d.hopkhoa, khoa })); if (r) { await chay(tai); ve(); }
        }
      } else if ('ganqc' in d) {
        const moTa = $('mcamMoTaQc') ? $('mcamMoTaQc').value : '';
        const r = await chay(() => goi('cam_anh_gan_qc', { anhId: XEM.id, ticketId: Number(d.tk), loiId: Number(d.ganqc), moTa }));
        if (r) { C.toast('Đã gắn ảnh vào phiếu ' + r.ma, 'ok'); await moNgay(XEM.camId, XEM.ngay); }
      } else if ('giu' in d) {
        const r = await chay(() => goi('cam_anh_giu', { id: Number(d.giu), giu: d.g === '1' }));
        if (r) { C.toast(d.g === '1' ? 'Đã giữ ảnh' : 'Đã bỏ giữ', 'ok'); const n = $('mcamNgay'); await moNgay(Number(d.cam), n ? n.value : ''); }
      }
    } finally { DANG = false; }
  }

  async function mo(khung, ctx) {
    C = ctx;
    if (!$('mcamCss')) { const st = document.createElement('style'); st.id = 'mcamCss'; st.textContent = CSS; document.head.appendChild(st); }
    if (K !== khung) { K = khung; K.addEventListener('click', click); }
    K.innerHTML = '<div class="mcam-trong"><div class="big">⏳</div><div>Đang mở Camera chi nhánh…</div></div>';
    try {
      await tai();
      if (TQ.chiNhanh.length === 1) MO[TQ.chiNhanh[0].id] = true;
      ve();
    } catch (e) { K.innerHTML = '<div class="mcam-trong"><div class="big">📡</div><div>' + esc(tenLoi(e)) + '</div></div>'; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.camera = {
    mo: mo,
    dongKhiBack: function () { if (LOP) { dongLop(true); return true; } return false; }
  };
})();
