/* ═════════════════════════════════════════════════════════════════
   MODULE "ĐIỀU HÀNH" — trang tổng quan cho lãnh đạo (TGĐ, sau này phó/trợ lý) · 27/12/2026.
   Mở bằng quyền LANHDAO.XEM (chỉ chủ hệ thống cấp). Chỉ ĐỌC: số liệu do Worker gom (action ld_tong_quan), mỗi bộ phận
   một hàm tóm tắt trong danh bạ TQ_NGUON phía Worker — thêm module mới thì Worker thêm 1 nguồn, trang này tự vẽ thẻ mới.
   Gồm: lời chào + bộ lọc vùng/chi nhánh (có ô tìm) · Việc chờ anh (phiếu chờ duyệt) · dải 6 bộ phận · lưới chi nhánh ×
   bộ phận · từng bộ phận: chỉ số, việc cần chú ý, biểu đồ (luồng, cột, kanban, đường, cây tổ chức) · nút xem chi tiết.
   Mọi id/lớp CSS bắt đầu bằng "mdh". Đăng ký window.BMB_MOD.dieuhanh = { mo(khung, ctx, view), dongKhiBack() }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const VER = ((document.currentScript || {}).src || '').split('?v=')[1] || '';
  let C = null, K = null, DL = null, DANG_TAI = false, LOC = { vung: '', chiNhanh: '' }, HEN = 0, POP = null, TIM_CN = '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const so = n => (n == null ? 0 : Number(n)).toLocaleString('vi-VN');
  const tien = n => so(n) + ' đ';
  const tienGon = n => { n = Number(n) || 0; return n >= 1e9 ? (n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tỷ' : n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr' : so(n); };
  const giam = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const MUC = { x: ['var(--ok)', 'Ổn'], v: ['var(--mid)', 'Cần để ý'], d: ['var(--bad)', 'Cần xử lý'], '': ['var(--line)', 'Không có dữ liệu'] };
  const gioPhut = iso => { const m = /T(\d{2}):(\d{2})/.exec(iso || ''); return m ? m[1] + ':' + m[2] : ''; };
  const ngayGio = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || ''); return m ? m[4] + ':' + m[5] + ' ' + m[3] + '/' + m[2] : ''; };
  const xauNhat = ds => ds.some(c => c.muc === 'd') ? 'd' : ds.some(c => c.muc === 'v') ? 'v' : 'x';

  const CSS = `
.mdh{animation:mdhLen .35s both}
@keyframes mdhLen{from{opacity:0;transform:translateY(8px)}}
.mdh-hero{position:relative;z-index:4;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:var(--hdr-txt);background:var(--hdr);box-shadow:var(--shadow)}
.mdh-hero::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at calc(100% - 90px) 20px,var(--acc),transparent 190px),radial-gradient(circle at 12% 120%,#22d3ee,transparent 220px);opacity:.3}
.mdh-hero h3{font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:23px;margin:0;position:relative}
.mdh-hero p{margin:2px 0 12px;opacity:.85;font-size:13px;position:relative}
.mdh-loc{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;position:relative}
.mdh-loc label{display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;min-width:0;flex:1 1 170px;max-width:280px}
.mdh-chon{position:relative}
.mdh-chon>button{width:100%;height:40px;display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--hdr-line);background:var(--hdr-soft);color:var(--hdr-txt);font:600 13.5px/1.2 inherit;cursor:pointer;text-align:left}
.mdh-chon>button span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdh-chon.co>button{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 30%,transparent)}
.mdh-pop{position:absolute;left:0;top:calc(100% + 6px);z-index:30;width:min(320px,86vw);background:var(--surface);color:var(--txt);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);padding:8px}
.mdh-pop input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--input-bg,var(--surface));color:inherit;font:inherit;font-size:14px;margin-bottom:6px}
.mdh-pop .ds{max-height:280px;overflow:auto;display:flex;flex-direction:column;gap:2px}
.mdh-pop .ds button{border:0;background:transparent;color:inherit;text-align:left;padding:8px 10px;border-radius:9px;font:inherit;font-size:13.5px;cursor:pointer}
.mdh-pop .ds button:hover,.mdh-pop .ds button.on{background:var(--sel)}
.mdh-pop .ds small{display:block;padding:6px 10px 2px;font-size:11px;font-weight:800;color:var(--txt-mute);text-transform:uppercase;letter-spacing:.04em}
.mdh-nut{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:10px;border:1.5px solid var(--hdr-line);background:transparent;color:var(--hdr-txt);font:700 13px/1 inherit;cursor:pointer}
.mdh-nut:hover{background:var(--acc);color:var(--on-acc);border-color:var(--acc)}
.mdh-nut.quay svg{animation:mdhQuay 1s linear infinite}
@keyframes mdhQuay{to{transform:rotate(360deg)}}
.mdh-box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow-sm);min-width:0}
.mdh-box h4{margin:0 0 10px;font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:17px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mdh-box h4 small{font:500 12px/1.4 inherit;color:var(--txt-mute)}
.mdh-cho{border:2px solid color-mix(in srgb,var(--bad) 45%,var(--line));background:linear-gradient(135deg,color-mix(in srgb,var(--bad) 7%,var(--surface)),var(--surface))}
.mdh-cho.trong{border-color:color-mix(in srgb,var(--ok) 45%,var(--line));background:linear-gradient(135deg,color-mix(in srgb,var(--ok) 8%,var(--surface)),var(--surface))}
.mdh-cho .so{display:inline-grid;place-items:center;min-width:26px;height:26px;padding:0 7px;border-radius:99px;background:var(--bad);color:#fff;font:800 13px/1 inherit}
.mdh-phieu{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;max-height:420px;overflow:auto;padding:2px}
.mdh-phieu button{display:flex;flex-direction:column;gap:3px;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:14px;padding:11px 13px;cursor:pointer;color:inherit;font:inherit;transition:transform .15s,box-shadow .15s,border-color .15s}
.mdh-phieu button:hover{transform:translateY(-2px);box-shadow:var(--shadow-sm);border-color:var(--pri)}
.mdh-phieu b{font-size:18px;font-family:'Baloo 2','Be Vietnam Pro',sans-serif}
.mdh-phieu .dau{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;color:var(--txt-mute);font-weight:700}
.mdh-phieu .gap{color:#fff;background:var(--bad);border-radius:99px;padding:1px 8px;font-size:11px}
.mdh-phieu .nd{font-size:12.5px;color:var(--txt-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdh-dai{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.mdh-bp{--m:var(--pri);position:relative;overflow:hidden;text-align:left;border:1px solid var(--line);background:var(--surface);border-radius:18px;padding:13px 14px 12px;cursor:pointer;color:inherit;font:inherit;box-shadow:var(--shadow-sm);transition:transform .18s,box-shadow .18s;animation:mdhLen .4s both}
.mdh-bp::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:var(--m)}
.mdh-bp::after{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:var(--m);opacity:.09}
.mdh-bp:hover{transform:translateY(-3px);box-shadow:var(--shadow)}
.mdh-bp .bt{font-size:22px;line-height:1}
.mdh-bp small{display:block;margin-top:6px;font-size:12px;font-weight:800;color:var(--m)}
.mdh-bp b{display:block;font:800 28px/1.1 'Baloo 2','Be Vietnam Pro',sans-serif;margin-top:2px}
.mdh-bp span{font-size:11.5px;color:var(--txt-mute)}
.mdh-bp i{position:absolute;right:12px;top:14px;width:11px;height:11px;border-radius:50%;box-shadow:0 0 0 4px color-mix(in srgb,currentColor 18%,transparent)}
.mdh-luoi-dau{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px}
.mdh-luoi-dau input{flex:1 1 200px;max-width:320px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--input-bg,var(--surface));color:inherit;font:inherit;font-size:14px}
.mdh-chu{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--txt-mute)}
.mdh-chu em{font-style:normal;display:inline-flex;align-items:center;gap:5px}
.mdh-chu em::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--c)}
.mdh-luoi{max-height:430px;overflow:auto;border:1px solid var(--line);border-radius:14px}
.mdh-luoi table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
.mdh-luoi th{position:sticky;top:0;z-index:2;background:var(--surface2);padding:8px 6px;font-size:11.5px;font-weight:800;border-bottom:1px solid var(--line);white-space:nowrap}
.mdh-luoi th:first-child,.mdh-luoi td:first-child{position:sticky;left:0;z-index:1;background:var(--surface);text-align:left;padding-left:12px;min-width:150px}
.mdh-luoi th:first-child{z-index:3;background:var(--surface2)}
.mdh-luoi td{padding:7px 6px;border-bottom:1px solid var(--line-soft);text-align:center}
.mdh-luoi tr.nhom td{background:var(--sel);font-weight:800;font-size:12px;color:var(--txt-dim);position:static}
.mdh-luoi tr.cn{cursor:pointer}
.mdh-luoi tr.cn:hover td{background:var(--hover)}
.mdh-luoi tr.cn:hover td:first-child{background:color-mix(in srgb,var(--hover) 100%,var(--surface))}
.mdh-cham{display:inline-block;width:14px;height:14px;border-radius:50%;background:var(--c)}
.mdh-cham.d{box-shadow:0 0 0 4px color-mix(in srgb,var(--bad) 22%,transparent);animation:mdhTho 2s ease-in-out infinite}
@keyframes mdhTho{50%{box-shadow:0 0 0 7px color-mix(in srgb,var(--bad) 8%,transparent)}}
.mdh-sec{--m:var(--pri);border-left:5px solid var(--m)}
.mdh-sec h4 .bt{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:color-mix(in srgb,var(--m) 14%,transparent);font-size:18px}
.mdh-sec h4 .xem{margin-left:auto;border:1.5px solid var(--m);color:var(--m);background:transparent;border-radius:99px;padding:5px 13px;font:700 12.5px/1 inherit;cursor:pointer}
.mdh-sec h4 .xem:hover{background:var(--m);color:#fff}
.mdh-cs{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
.mdh-cs>div{border-radius:14px;padding:10px 12px;background:var(--surface2);border:1px solid var(--line-soft);min-width:0}
.mdh-cs small{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:var(--txt-mute)}
.mdh-cs small::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--c)}
.mdh-cs b{display:block;font:800 24px/1.15 'Baloo 2','Be Vietnam Pro',sans-serif}
.mdh-cs span{font-size:11.5px;color:var(--txt-mute)}
.mdh-hai{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:14px}
@media (max-width:860px){.mdh-hai{grid-template-columns:minmax(0,1fr)}}
.mdh-viec{display:flex;flex-direction:column;gap:6px;max-height:300px;overflow:auto}
.mdh-viec button{display:flex;gap:10px;align-items:flex-start;text-align:left;border:1px solid var(--line-soft);background:var(--surface);border-radius:12px;padding:8px 10px;cursor:pointer;color:inherit;font:inherit}
.mdh-viec button:hover{border-color:var(--m)}
.mdh-viec button::before{content:"";flex:none;margin-top:5px;width:9px;height:9px;border-radius:50%;background:var(--c)}
.mdh-viec b{display:block;font-size:13.5px}
.mdh-viec span{font-size:12px;color:var(--txt-mute)}
.mdh-trong{font-size:13px;color:var(--txt-mute);padding:10px 2px}
.mdh-bd{min-width:0}
.mdh-bd+.mdh-bd{margin-top:14px}
.mdh-bd h5{margin:0 0 8px;font-size:12.5px;font-weight:800;color:var(--txt-dim)}
.mdh-luong{display:flex;align-items:stretch;gap:4px;overflow-x:auto;padding-bottom:4px}
.mdh-luong>div{flex:1 0 86px;border-radius:12px;padding:8px;background:color-mix(in srgb,var(--m) calc(6% + var(--d,0)*1%),var(--surface));border:1px solid color-mix(in srgb,var(--m) 28%,var(--line));text-align:center}
.mdh-luong>div b{display:block;font:800 20px/1.1 'Baloo 2',sans-serif;color:var(--m)}
.mdh-luong>div small{display:block;font-size:11px;font-weight:700;color:var(--txt-dim);line-height:1.25}
.mdh-luong>div span{font-size:10.5px;color:var(--txt-mute)}
.mdh-luong>i{flex:none;align-self:center;font-style:normal;color:var(--txt-mute)}
.mdh-cot{display:flex;flex-direction:column;gap:6px}
.mdh-cot>div{display:grid;grid-template-columns:minmax(80px,140px) minmax(0,1fr) auto;gap:8px;align-items:center;font-size:12.5px}
.mdh-cot>div>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdh-cot .thanh{height:12px;border-radius:99px;background:var(--line-soft);overflow:hidden}
.mdh-cot .thanh i{display:block;height:100%;width:0;border-radius:inherit;background:linear-gradient(90deg,color-mix(in srgb,var(--m) 65%,#fff),var(--m));transition:width .8s cubic-bezier(.2,.8,.2,1)}
.mdh-kb{display:grid;grid-template-columns:repeat(6,minmax(78px,1fr));gap:6px;overflow-x:auto}
.mdh-kb>div{border-radius:12px;background:var(--surface2);border:1px solid var(--line-soft);padding:8px 6px;min-height:96px;display:flex;flex-direction:column;gap:4px}
.mdh-kb small{font-size:10.5px;font-weight:800;color:var(--txt-dim);line-height:1.2;min-height:26px}
.mdh-kb b{font:800 20px/1 'Baloo 2',sans-serif;color:var(--m)}
.mdh-kb .the{display:flex;flex-wrap:wrap;gap:3px}
.mdh-kb .the i{width:14px;height:9px;border-radius:3px;background:color-mix(in srgb,var(--m) 55%,var(--surface))}
.mdh-svg{width:100%;height:auto;display:block;overflow:visible}
.mdh-svg text{font-size:10px;fill:var(--txt-mute);font-family:inherit}
.mdh-cay{overflow-x:auto;padding-bottom:4px}
.mdh-cay .goc{display:flex;justify-content:center}
.mdh-cay .nut{border-radius:14px;padding:8px 12px;background:var(--surface);border:1.5px solid color-mix(in srgb,var(--m) 40%,var(--line));min-width:120px;text-align:center}
.mdh-cay .nut b{display:block;font-size:13px}
.mdh-cay .nut span{font-size:11.5px;color:var(--txt-mute)}
.mdh-cay .goc .nut{background:var(--m);color:#fff;border-color:var(--m)}
.mdh-cay .goc .nut span{color:rgba(255,255,255,.85)}
.mdh-cay .tang{position:relative;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;padding-top:22px;margin-top:4px}
.mdh-cay .tang::before{content:"";position:absolute;top:0;left:50%;height:12px;border-left:2px solid color-mix(in srgb,var(--m) 40%,var(--line))}
.mdh-cay .tang::after{content:"";position:absolute;top:12px;left:8%;right:8%;border-top:2px solid color-mix(in srgb,var(--m) 40%,var(--line))}
.mdh-cay .tang>.nut{position:relative}
.mdh-cay .tang>.nut::before{content:"";position:absolute;top:-10px;left:50%;height:10px;border-left:2px solid color-mix(in srgb,var(--m) 40%,var(--line))}
.mdh-cay h6{margin:14px 0 0;text-align:center;font-size:11.5px;color:var(--txt-mute);text-transform:uppercase;letter-spacing:.05em}
.mdh-cay .vung .nut{border-style:dashed}
.mdh-loi{border-radius:12px;padding:10px 12px;background:var(--warn-bg);color:var(--warn);font-size:13px}
.mdh-cho-tai{display:grid;gap:12px}
.mdh-cho-tai i{display:block;height:90px;border-radius:18px;background:linear-gradient(90deg,var(--surface2),var(--line-soft),var(--surface2));background-size:200% 100%;animation:mdhSang 1.2s linear infinite}
@keyframes mdhSang{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.mdh,.mdh-bp,.mdh-cham.d,.mdh-cho-tai i{animation:none}.mdh-cot .thanh i{transition:none}}
`;

  function napCss() {
    if (document.getElementById('mdhCss')) return;
    const st = document.createElement('style'); st.id = 'mdhCss'; st.textContent = CSS; document.head.appendChild(st);
  }

  /* ─── ô chọn có tìm (vùng, chi nhánh) ─── */
  function dongPop() { if (POP) { POP.remove(); POP = null; } }
  function moChon(nut, ds, chon, khiChon) {
    if (POP && POP._nut === nut) return dongPop();
    dongPop();
    const p = document.createElement('div'); p.className = 'mdh-pop'; p._nut = nut;
    p.innerHTML = '<input type="search" placeholder="Gõ để tìm…" aria-label="Tìm"><div class="ds" role="listbox"></div>';
    const ve = q => {
      q = norm(q); let html = '', nhom = null;
      for (const o of ds) {
        if (o.tieuDe) { nhom = o.tieuDe; continue; }
        if (q && !norm(o.ten + ' ' + (o.phu || '')).includes(q)) continue;
        if (nhom) { html += '<small>' + esc(nhom) + '</small>'; nhom = null; }
        html += '<button type="button" data-v="' + esc(o.v) + '" class="' + (o.v === chon ? 'on' : '') + '">' + esc(o.ten) + '</button>';
      }
      p.querySelector('.ds').innerHTML = html || '<div class="mdh-trong">Không thấy mục nào.</div>';
    };
    ve('');
    p.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button[data-v]'); if (b) { dongPop(); khiChon(b.dataset.v); } });
    p.querySelector('input').oninput = e => ve(e.target.value);
    nut.parentNode.appendChild(p); POP = p;
    if (window.matchMedia('(pointer:fine)').matches) p.querySelector('input').focus();
  }
  document.addEventListener('click', e => { if (POP && !POP.contains(e.target) && e.target.closest('.mdh-chon') !== POP.parentNode) dongPop(); });

  /* ─── đếm số chạy lên ─── */
  function chayDem(goc) {
    if (giam()) return;
    goc.querySelectorAll('[data-dem]').forEach(el => {
      const dich = Number(el.dataset.dem); if (!(dich > 0)) return;
      const t0 = performance.now(), dai = 700;
      const buoc = t => { const k = Math.min(1, (t - t0) / dai), e = 1 - Math.pow(1 - k, 3); el.textContent = so(Math.round(dich * e)); if (k < 1) requestAnimationFrame(buoc); };
      el.textContent = '0'; requestAnimationFrame(buoc);
    });
  }
  const soDem = v => (typeof v === 'number') ? '<b data-dem="' + v + '">' + so(v) + '</b>' : '<b>' + esc(v) + '</b>';

  /* ─── biểu đồ ─── */
  function bdLuong(b) {
    const max = Math.max(1, ...b.ds.map(d => d.v));
    return '<div class="mdh-luong">' + b.ds.map((d, i) => (i ? '<i>›</i>' : '') +
      '<div style="--d:' + Math.round(d.v / max * 22) + '"><b data-dem="' + d.v + '">' + so(d.v) + '</b><small>' + esc(d.ten) + '</small>' +
      (d.tien ? '<span>' + tienGon(d.tien) + '</span>' : '') + '</div>').join('') + '</div>';
  }
  function bdCotNgang(b) {
    if (!b.ds.length) return '<div class="mdh-trong">Chưa có số liệu trong tháng.</div>';
    const max = Math.max(1, ...b.ds.map(d => d.v));
    return '<div class="mdh-cot">' + b.ds.map(d => '<div><span title="' + esc(d.ten) + '">' + esc(d.ten) + '</span><span class="thanh"><i data-w="' +
      (d.v / max * 100).toFixed(1) + '"></i></span><span>' + (b.donVi === 'đ' ? tienGon(d.v) : so(d.v)) + '</span></div>').join('') + '</div>';
  }
  function bdKanban(b) {
    return '<div class="mdh-kb">' + b.ds.map(d => '<div><small>' + esc(d.ten) + '</small><b>' + so(d.v) + '</b><div class="the">' +
      '<i></i>'.repeat(Math.min(d.v, 24)) + '</div>' + (d.v > 24 ? '<span style="font-size:10.5px;color:var(--txt-mute)">+' + (d.v - 24) + '</span>' : '') + '</div>').join('') + '</div>';
  }
  function bdCotDoi(b) {
    const W = 560, H = 150, n = b.ds.length, max = Math.max(1, ...b.ds.map(d => Math.max(d.mo, d.dong))), cw = W / n, bw = Math.max(4, cw / 2 - 4);
    let s = '';
    b.ds.forEach((d, i) => {
      const x = i * cw + cw / 2, h1 = d.mo / max * (H - 24), h2 = d.dong / max * (H - 24);
      s += '<rect x="' + (x - bw - 1).toFixed(1) + '" y="' + (H - 16 - h1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(h1, d.mo ? 2 : 0).toFixed(1) + '" rx="2" fill="var(--m)"><title>' + esc(d.ten) + ': báo mới ' + d.mo + '</title></rect>';
      s += '<rect x="' + (x + 1).toFixed(1) + '" y="' + (H - 16 - h2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(h2, d.dong ? 2 : 0).toFixed(1) + '" rx="2" fill="var(--ok)"><title>' + esc(d.ten) + ': đã đóng ' + d.dong + '</title></rect>';
      if (i % 2 === 0 || n <= 8) s += '<text x="' + x.toFixed(1) + '" y="' + H + '" text-anchor="middle">' + esc(d.ten) + '</text>';
    });
    const nhan = b.nhan || ['', ''];
    return '<div class="mdh-chu" style="margin-bottom:4px"><em style="--c:var(--m)">' + esc(nhan[0]) + '</em><em style="--c:var(--ok)">' + esc(nhan[1]) + '</em></div>' +
      '<svg class="mdh-svg" viewBox="0 0 ' + W + ' ' + (H + 4) + '" role="img" aria-label="' + esc(b.ten) + '"><line x1="0" x2="' + W + '" y1="' + (H - 16) + '" y2="' + (H - 16) + '" stroke="var(--line)"/>' + s + '</svg>';
  }
  function bdDuong(b) {
    const W = 560, H = 140, n = b.ds.length; if (!n) return '';
    const ds = b.ds.map(d => d.v), max = b.toiDa || Math.max(1, ...ds.filter(v => v != null)), x = i => n === 1 ? W / 2 : 10 + i * (W - 20) / (n - 1), y = v => 8 + (1 - v / max) * (H - 34);
    let duong = '', vung = '', diem = '', dangVe = false, dau = 0;
    ds.forEach((v, i) => {
      if (v == null) { if (dangVe) vung += 'L' + x(i - 1).toFixed(1) + ',' + (H - 26) + 'L' + x(dau).toFixed(1) + ',' + (H - 26) + 'Z'; dangVe = false; return; }
      const p = x(i).toFixed(1) + ',' + y(v).toFixed(1);
      if (!dangVe) { duong += 'M' + p; vung += 'M' + p; dau = i; dangVe = true; } else { duong += 'L' + p; vung += 'L' + p; }
      diem += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3.2" fill="var(--surface)" stroke="var(--m)" stroke-width="2"><title>' + esc(b.ds[i].ten) + ': ' + (Number.isInteger(v) ? so(v) : v.toLocaleString('vi-VN')) + (b.ds[i].n != null ? ' (' + b.ds[i].n + ' phiếu)' : '') + '</title></circle>';
    });
    if (dangVe) vung += 'L' + x(n - 1).toFixed(1) + ',' + (H - 26) + 'L' + x(dau).toFixed(1) + ',' + (H - 26) + 'Z';
    const nhan = b.ds.map((d, i) => (i % Math.ceil(n / 7) === 0 || i === n - 1) ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(d.ten) + '</text>' : '').join('');
    const coDL = ds.some(v => v);
    const id = 'mdhG' + Math.random().toString(36).slice(2, 8);
    return '<svg class="mdh-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(b.ten) + '"><defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--m)" stop-opacity=".28"/><stop offset="1" stop-color="var(--m)" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="0" x2="' + W + '" y1="' + (H - 26) + '" y2="' + (H - 26) + '" stroke="var(--line)"/>' +
      '<path d="' + vung + '" fill="url(#' + id + ')"/><path d="' + duong + '" fill="none" stroke="var(--m)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' + diem + nhan +
      (coDL ? '' : '<text x="' + W / 2 + '" y="' + (H / 2 - 6) + '" text-anchor="middle" style="font-size:12px">Chưa có số liệu</text>') + '</svg>';
  }
  const tn = t => window.tenHT ? window.tenHT(t) : t;
  function bdCay(b) {
    const goc = b.phong.find(p => p.loai === 'cong_ty') || { ten: 'Ban giám đốc', truong: '', n: 0 };
    const phong = b.phong.filter(p => p !== goc);
    const nut = (p, phu) => '<div class="nut"><b>' + esc(p.ten) + '</b><span>' + esc(p.truong ? tn(p.truong) : 'Chưa có trưởng') + ' · ' + esc(phu) + '</span></div>';
    return '<div class="mdh-cay"><div class="goc">' + nut(goc, so(goc.n) + ' người') + '</div>' +
      (phong.length ? '<div class="tang">' + phong.map(p => nut(p, so(p.n) + ' người')).join('') + '</div>' : '') +
      (b.vung.length ? '<h6>Vùng chi nhánh</h6><div class="tang vung">' + b.vung.map(v => nut(v, so(v.n) + ' chi nhánh')).join('') + '</div>' : '') + '</div>';
  }
  const BD = { luong: bdLuong, cotNgang: bdCotNgang, kanban: bdKanban, cotDoi: bdCotDoi, duong: bdDuong, cay: bdCay };

  /* Tên hiển thị (vd Sếp Hoài, 31/12/2026): chỉ đổi chữ trên màn hình; chưa nạp xong thì hiện họ tên như cũ, nạp xong gọi veTen() */
  const tenToi = p => (window.tenHT ? window.tenHT(p.fullName, p.user) : p.fullName) || p.user || '';
  function veTen() { const h = K && K.querySelector('#mdhChao'); if (h) { const p = C.phien() || {}, g = h.textContent.split(',')[0]; h.textContent = g + ', ' + tenToi(p); } }

  /* ─── vẽ trang ─── */
  function veKhung() {
    const p = C.phien() || {}, gio = new Date().getHours();
    const chao = gio < 11 ? 'Chào buổi sáng' : gio < 14 ? 'Chào buổi trưa' : gio < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    K.innerHTML = '<div class="mdh">' +
      '<div class="mdh-hero"><h3 id="mdhChao">' + chao + ', ' + esc(tenToi(p)) + '</h3><p id="mdhLuc">Đang tổng hợp số liệu các bộ phận…</p>' +
      '<div class="mdh-loc">' +
        '<label><span>Vùng</span><div class="mdh-chon" id="mdhVung"><button type="button"><span>Tất cả vùng</span>▾</button></div></label>' +
        '<label><span>Chi nhánh</span><div class="mdh-chon" id="mdhCN"><button type="button"><span>Tất cả chi nhánh</span>▾</button></div></label>' +
        '<button type="button" class="mdh-nut" id="mdhMoi" title="Lấy số liệu mới"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5"/></svg>Làm mới</button>' +
      '</div></div>' +
      '<div id="mdhThan"><div class="mdh-cho-tai"><i></i><i></i><i></i></div></div></div>';
    K.querySelector('#mdhMoi').onclick = () => { tai(true); moVanPhong(); };
    K.querySelector('#mdhVung>button').onclick = e => { e.stopPropagation(); if (!DL) return;
      moChon(e.currentTarget, [{ v: '', ten: 'Tất cả vùng' }, ...DL.vung.map(v => ({ v: v.ma, ten: v.ten }))],
        LOC.vung, v => { LOC.vung = v; LOC.chiNhanh = ''; tai(false); }); };
    K.querySelector('#mdhCN>button').onclick = e => { e.stopPropagation(); if (!DL) return;
      const ds = [{ v: '', ten: 'Tất cả chi nhánh' }], nhom = {};
      DL.tatCaCN.filter(c => !LOC.vung || (c.vung && c.vung.ma === LOC.vung)).forEach(c => { const t = c.vung ? c.vung.ten : 'Chưa xếp vùng'; (nhom[t] = nhom[t] || []).push(c); });
      Object.keys(nhom).sort().forEach(t => { ds.push({ tieuDe: t }); nhom[t].forEach(c => ds.push({ v: c.id, ten: c.ten, phu: t })); });
      moChon(e.currentTarget, ds, LOC.chiNhanh, v => { LOC.chiNhanh = v; tai(false); }); };
  }
  function capNhatLoc() {
    if (!DL) return;
    const tv = (DL.vung.find(v => v.ma === LOC.vung) || {}).ten || 'Tất cả vùng';
    const tc = (DL.tatCaCN.find(c => c.id === LOC.chiNhanh) || {}).ten || 'Tất cả chi nhánh';
    const a = K.querySelector('#mdhVung'), b = K.querySelector('#mdhCN');
    a.querySelector('span').textContent = tv; a.classList.toggle('co', !!LOC.vung);
    b.querySelector('span').textContent = tc; b.classList.toggle('co', !!LOC.chiNhanh);
    a.closest('label').style.display = DL.vung.length ? '' : 'none';
    b.closest('label').style.display = DL.tatCaCN.length > 1 ? '' : 'none';
  }
  function mucBp(bp) { return bp.loi ? 'v' : xauNhat(bp.chiSo); }

  function ve() {
    const t = K.querySelector('#mdhThan'); if (!t || !DL) return;
    K.querySelector('#mdhLuc').textContent = 'Số liệu lúc ' + gioPhut(DL.luc) + ' · ' + so(DL.chiNhanh.length) + ' chi nhánh · tự làm mới mỗi 2 phút';
    capNhatLoc();
    const cho = DL.choToi || [], tongCho = cho.reduce((s, p) => s + (p.tien || 0), 0);
    let h = '<div class="mdh-box mdh-cho' + (cho.length ? '' : ' trong') + '"><h4>' + (cho.length ? '<span class="so">' + cho.length + '</span> Việc chờ anh duyệt <small>Tổng ' + tien(tongCho) + '</small>' : '✅ Không có phiếu nào chờ anh duyệt') + '</h4>';
    if (cho.length) h += '<div class="mdh-phieu">' + cho.map(p => '<button type="button" data-tt="' + esc(p.ma) + '"><div class="dau"><span>' + esc(p.ma) + ' · ' + esc(p.chiNhanh) + '</span>' + (p.gap ? '<span class="gap">Chi gấp</span>' : '') + '</div>' +
      '<b>' + tien(p.tien) + '</b><div class="nd">' + esc(p.noiDung || p.buoc) + '</div><div class="dau"><span>Bước ' + esc(p.buoc) + '</span><span>' + (p.han ? 'Hạn ' + esc(ngayGio(p.han)) : 'Gửi ' + esc(ngayGio(p.guiLuc))) + '</span></div></button>').join('') + '</div>';
    else h += '<div class="mdh-trong">Phiếu nào cần anh duyệt sẽ hiện ở đây, kèm tin Telegram 8 giờ sáng.</div>';
    h += '</div>';
    // dải bộ phận
    h += '<div class="mdh-dai">' + DL.boPhan.map((bp, i) => { const c0 = bp.chiSo[0] || { k: '', v: '—' }, m = mucBp(bp);
      return '<button type="button" class="mdh-bp" data-den="' + esc(bp.ma) + '" style="--m:' + esc(bp.mau) + ';animation-delay:' + (i * 50) + 'ms"><span class="bt">' + bp.bieuTuong + '</span><i style="color:' + MUC[m][0] + ';background:' + MUC[m][0] + '" title="' + MUC[m][1] + '"></i>' +
        '<small>' + esc(bp.ngan) + '</small>' + (bp.loi ? '<b>—</b><span>Chưa tải được</span>' : soDem(c0.v) + '<span>' + esc(c0.k) + '</span>') + '</button>'; }).join('') + '</div>';
    // văn phòng 3D / phẳng (đợt 3): khung giữ nguyên qua các lần vẽ lại để khỏi dựng lại cảnh 3D
    h += '<div id="mdhVPcho"></div>';
    // lưới chi nhánh × bộ phận
    const cot = DL.boPhan.filter(bp => Object.keys(bp.theoCN || {}).length);
    if (cot.length && DL.chiNhanh.length > 1) {
      h += '<div class="mdh-box"><h4>🗺️ Chi nhánh × bộ phận <small>Bấm một chi nhánh để xem riêng chi nhánh đó</small></h4><div class="mdh-luoi-dau"><input type="search" id="mdhTimCN" placeholder="Tìm chi nhánh…" value="' + esc(TIM_CN) + '">' +
        '<div class="mdh-chu"><em style="--c:var(--ok)">Ổn</em><em style="--c:var(--mid)">Cần để ý</em><em style="--c:var(--bad)">Cần xử lý</em><em style="--c:var(--line)">Không có</em></div></div>' +
        '<div class="mdh-luoi"><table><thead><tr><th>Chi nhánh</th>' + cot.map(bp => '<th title="' + esc(bp.ten) + '">' + bp.bieuTuong + ' ' + esc(bp.ngan) + '</th>').join('') + '</tr></thead><tbody id="mdhLuoi"></tbody></table></div></div>';
    }
    // từng bộ phận
    DL.boPhan.forEach(bp => {
      h += '<div class="mdh-box mdh-sec" id="mdhBp_' + esc(bp.ma) + '" style="--m:' + esc(bp.mau) + '"><h4><span class="bt">' + bp.bieuTuong + '</span>' + esc(bp.ten) +
        '<button type="button" class="xem" data-tab="' + esc(bp.tab) + '">Xem chi tiết →</button></h4>';
      if (bp.loi) { h += '<div class="mdh-loi">Chưa tải được số liệu bộ phận này. Bấm Làm mới để thử lại.</div></div>'; return; }
      h += '<div class="mdh-cs">' + bp.chiSo.map(c => '<div style="--c:' + MUC[c.muc || ''][0] + '"><small>' + esc(c.k) + '</small>' + soDem(c.v) + '<span>' + esc(c.phu || '') + '</span></div>').join('') + '</div>';
      const bd = (bp.bieuDo || []).filter(b => BD[b.loai]);
      h += '<div class="mdh-hai"><div><div class="mdh-bd"><h5>Cần chú ý</h5>' + (bp.canChu.length ? '<div class="mdh-viec">' + bp.canChu.map((v, i) => '<button type="button" data-bp="' + esc(bp.ma) + '" data-i="' + i + '" style="--c:' + MUC[v.muc || ''][0] + '"><div><b>' + esc(tn(v.t)) + '</b><span>' + esc(v.phu || '') + '</span></div></button>').join('') + '</div>' : '<div class="mdh-trong">Không có việc gì cần chú ý.</div>') + '</div></div>' +
        '<div>' + bd.map(b => '<div class="mdh-bd"><h5>' + esc(b.ten) + '</h5>' + BD[b.loai](b) + '</div>').join('') + '</div></div></div>';
    });
    const vpCu = K.querySelector('#mdhVP');
    if (vpCu) vpCu.remove();
    t.innerHTML = h;
    const choVP = t.querySelector('#mdhVPcho');
    if (vpCu) choVP.replaceWith(vpCu);
    else { const vp = document.createElement('div'); vp.id = 'mdhVP'; vp.className = 'mdh-box mdh-sec'; vp.style.setProperty('--m', '#7c3aed');
      vp.innerHTML = '<h4><span class="bt">🏢</span>Văn phòng BMB <small>Ai ngồi phòng nào, ai đang nghỉ, quản lý từng chi nhánh · lấy từ tab Nhân sự</small></h4><div id="mdhVPnoi"></div>';
      choVP.replaceWith(vp); moVanPhong(); }
    veLuoi();
    chayDem(t);
    requestAnimationFrame(() => t.querySelectorAll('.mdh-cot .thanh i').forEach(i => { i.style.width = i.dataset.w + '%'; }));
    // sự kiện
    t.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => C.diToi('thanhtoan', 'tt:' + b.dataset.tt));
    t.querySelectorAll('.mdh-bp').forEach(b => b.onclick = () => { const el = K.querySelector('#mdhBp_' + b.dataset.den); if (el) el.scrollIntoView({ behavior: giam() ? 'auto' : 'smooth', block: 'start' }); });
    t.querySelectorAll('.xem[data-tab]').forEach(b => b.onclick = () => C.diToi(b.dataset.tab));
    t.querySelectorAll('.mdh-viec button').forEach(b => b.onclick = () => { const bp = DL.boPhan.find(x => x.ma === b.dataset.bp), v = bp && bp.canChu[+b.dataset.i]; if (v && v.mo) C.diToi(v.mo.tab, v.mo.tt ? 'tt:' + v.mo.tt : ''); });
    const tim = t.querySelector('#mdhTimCN'); if (tim) tim.oninput = () => { TIM_CN = tim.value; veLuoi(); };
  }
  function veLuoi() {
    const tb = K.querySelector('#mdhLuoi'); if (!tb) return;
    const cot = DL.boPhan.filter(bp => Object.keys(bp.theoCN || {}).length), q = norm(TIM_CN), nhom = {};
    DL.chiNhanh.filter(c => !q || norm(c.ten).includes(q)).forEach(c => { const t = c.vung ? c.vung.ten : 'Chưa xếp vùng'; (nhom[t] = nhom[t] || []).push(c); });
    const ten = Object.keys(nhom).sort((a, b) => (a === 'Chưa xếp vùng') - (b === 'Chưa xếp vùng') || a.localeCompare(b));
    let h = '';
    for (const t of ten) {
      if (ten.length > 1) h += '<tr class="nhom"><td colspan="' + (cot.length + 1) + '">' + esc(t) + ' · ' + nhom[t].length + ' chi nhánh</td></tr>';
      for (const c of nhom[t]) h += '<tr class="cn" data-cn="' + esc(c.id) + '"><td>' + esc(c.ten) + (c.moHinh === 'sleepbox' ? ' <small style="color:var(--txt-mute)">Sleepbox</small>' : '') + '</td>' +
        cot.map(bp => { const m = (bp.theoCN || {})[c.id] || ''; return '<td><span class="mdh-cham ' + m + '" style="--c:' + MUC[m][0] + '" title="' + esc(bp.ngan + ': ' + MUC[m][1]) + '"></span></td>'; }).join('') + '</tr>';
    }
    tb.innerHTML = h || '<tr><td colspan="' + (cot.length + 1) + '" class="mdh-trong">Không thấy chi nhánh nào.</td></tr>';
    tb.querySelectorAll('tr.cn').forEach(r => r.onclick = () => { LOC.chiNhanh = r.dataset.cn; tai(false); window.scrollTo({ top: 0, behavior: giam() ? 'auto' : 'smooth' }); });
  }

  /** Sơ đồ văn phòng nằm ở tệp riêng (mod/dieuhanh-vp.js, có 3D) — chỉ nạp khi trang Điều hành mở. */
  function napVP() {
    if (window.BMB_MDH_VP) return Promise.resolve(window.BMB_MDH_VP);
    return new Promise((ok, loi) => { const sc = document.createElement('script'); sc.src = 'mod/dieuhanh-vp.js' + (VER ? '?v=' + VER : '');
      sc.onload = () => window.BMB_MDH_VP ? ok(window.BMB_MDH_VP) : loi(new Error('VP')); sc.onerror = () => loi(new Error('VP')); document.head.appendChild(sc); });
  }
  async function moVanPhong() {
    const noi = K && K.querySelector('#mdhVPnoi'); if (!noi) return;
    try { (await napVP()).mo(noi, C); }
    catch (e) { noi.innerHTML = '<div class="mdh-trong">Chưa tải được sơ đồ văn phòng. Bấm Làm mới để thử lại.</div>'; }
  }

  async function tai(moi) {
    if (DANG_TAI || !K) return;
    DANG_TAI = true;
    const nut = K.querySelector('#mdhMoi'); if (nut) nut.classList.add('quay');
    try {
      const j = await C.api({ action: 'ld_tong_quan', vung: LOC.vung, chiNhanh: LOC.chiNhanh, moi: !!moi }, { nen: !moi });
      if (!j || !j.ok) throw new Error(j && j.error || 'LOI');
      DL = j;
      ve();
    } catch (e) {
      const t = K.querySelector('#mdhThan');
      if (t && !DL) t.innerHTML = '<div class="mdh-box"><div class="mdh-loi">' + (e.message === 'FORBIDDEN' ? 'Tài khoản chưa được mở trang Điều hành.' : 'Chưa tải được số liệu. Kiểm tra mạng rồi bấm Làm mới.') + '</div></div>';
      else if (moi) C.toast('Chưa lấy được số liệu mới, đang hiện bản lúc ' + gioPhut(DL && DL.luc) + '.', 'bad');
    } finally { DANG_TAI = false; if (nut) nut.classList.remove('quay'); }
  }

  function henLamMoi() {
    clearInterval(HEN);
    HEN = setInterval(() => { if (document.hidden || !K || !K.offsetParent) return; tai(false); }, 120000);
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.dieuhanh = {
    mo(khung, ctx) {
      C = ctx; napCss();
      if (K !== khung || !khung.querySelector('.mdh')) { K = khung; veKhung(); DL = null; }
      else if (DL) ve();
      if (C.baoView) C.baoView('');
      tai(false); henLamMoi();
    },
    veTen,
    dongKhiBack() { if (window.BMB_MDH_VP && window.BMB_MDH_VP.dongKhiBack()) return true; if (POP) { dongPop(); return true; } return false; }
  };
})();
