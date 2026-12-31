/* ═════════════════════════════════════════════════════════════════
   VĂN PHÒNG BMB — sơ đồ 3D + bản phẳng cho trang Điều hành (đợt 3, 28/12/2026). Nạp lười từ mod/dieuhanh.js.
   Dữ liệu: action ld_van_phong (chỉ đọc, quyền LANHDAO.XEM) — lấy thẳng từ tab Nhân sự: phòng ban, ai ngồi đâu, ai
   đang nghỉ, quản lý từng chi nhánh, ai quản 2 chi nhánh. Sửa ở Nhân sự là sơ đồ đổi theo.
   3D: Three.js 0.160.0 (unpkg, nạp khi mở lần đầu). Máy không có WebGL / nạp lỗi → tự dùng bản phẳng.
   Chỉ vẽ khi khung đang hiện trên màn hình và tab trình duyệt đang mở (đỡ pin); rời trang thì giải phóng bộ nhớ.
   Mọi id/lớp CSS bắt đầu bằng "mvp". Đăng ký window.BMB_MDH_VP = { mo(khung, ctx) }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.min.js';
  const VER = ((document.currentScript && /[?&]v=([^&]+)/.exec(document.currentScript.src)) || [])[1] || '';
  const KHOA_CHE_DO = 'bmb2_adm_mvp_che_do';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const giam = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tat = ten => { const p = String(ten || '').trim().split(/\s+/); return ((p.length > 1 ? p[p.length - 2][0] : '') + (p[p.length - 1] || '?')[0]).toUpperCase(); };
  /** Màu theo phòng (đoán theo tên, khớp màu các thẻ bộ phận ở trang Điều hành). */
  function mauPhong(p) {
    const t = norm(p.ten);
    if (p.loai === 'cong_ty') return '#7c3aed';
    if (/ke toan|tai chinh/.test(t)) return '#16a34a';
    if (/qa|qc|bao tri|ky thuat/.test(t)) return '#ea580c';
    if (/marketing|mkt/.test(t)) return '#db2777';
    if (/hr|nhan su/.test(t)) return '#8b5cf6';
    if (/kinh doanh|sale/.test(t)) return '#ca8a04';
    if (/van hanh/.test(t)) return '#0284c7';
    const bang = ['#0d9488', '#4f46e5', '#be123c', '#65a30d', '#c2410c'];
    let h = 0; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return bang[h % bang.length];
  }
  const MAU_VUNG = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ec4899', '#84cc16'];

  const CSS = `
.mvp-dau{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px}
.mvp-dau .chuyen{display:inline-flex;border:1.5px solid var(--line);border-radius:99px;padding:3px;background:var(--surface2)}
.mvp-dau .chuyen button{border:0;background:transparent;color:var(--txt-dim);font:700 12.5px/1 inherit;padding:7px 14px;border-radius:99px;cursor:pointer}
.mvp-dau .chuyen button.on{background:var(--pri);color:var(--on-pri)}
.mvp-dau input{flex:1 1 180px;max-width:300px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--input-bg,var(--surface));color:inherit;font:inherit;font-size:14px}
.mvp-so{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.mvp-so span{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:99px;background:var(--surface2);border:1px solid var(--line-soft);font-size:12.5px;font-weight:700;color:var(--txt-dim)}
.mvp-so span b{font:800 15px/1 'Baloo 2',sans-serif;color:var(--txt)}
.mvp-so span.canh{background:color-mix(in srgb,var(--mid) 14%,var(--surface));border-color:color-mix(in srgb,var(--mid) 35%,var(--line))}
.mvp-so span.loi{background:color-mix(in srgb,var(--bad) 12%,var(--surface));border-color:color-mix(in srgb,var(--bad) 35%,var(--line))}
.mvp-3d{position:relative;height:min(560px,72vh);min-height:360px;border-radius:16px;overflow:hidden;border:1px solid var(--line);background:radial-gradient(ellipse at 50% 35%,color-mix(in srgb,var(--pri) 10%,var(--surface2)),var(--surface2));touch-action:none;cursor:grab}
.mvp-3d.keo{cursor:grabbing}
.mvp-3d canvas{display:block;width:100%;height:100%}
.mvp-nhan{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;transform:translate(-50%,-100%);font-size:11.5px;font-weight:700;color:var(--txt);text-shadow:0 1px 2px var(--surface),0 0 6px var(--surface);will-change:transform}
.mvp-nhan.phong{font-size:13px;font-weight:800;padding:3px 9px;border-radius:99px;background:color-mix(in srgb,var(--surface) 88%,transparent);border:1.5px solid var(--m);color:var(--txt);text-shadow:none;box-shadow:var(--shadow-sm)}
.mvp-nhan.vung{font-size:12px;font-weight:800;color:var(--m);letter-spacing:.02em}
.mvp-nhan.cn{font-size:10.5px;font-weight:700;opacity:.9}
.mvp-nhan.cn.co{font-size:11px;color:var(--bad)}
.mvp-the{position:absolute;z-index:5;min-width:190px;max-width:260px;padding:10px 12px;border-radius:14px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);font-size:12.5px;pointer-events:none;transform:translate(12px,12px)}
.mvp-the b{display:block;font-size:14px}
.mvp-the span{display:block;color:var(--txt-mute)}
.mvp-the em{display:inline-block;margin-top:4px;font-style:normal;font-weight:800;padding:1px 8px;border-radius:99px;font-size:11.5px}
.mvp-the em.nghi{background:var(--mid-bg);color:var(--mid)}.mvp-the em.ql{background:color-mix(in srgb,var(--acc) 30%,var(--surface));color:var(--on-acc)}
.mvp-the em.kiem{background:var(--info-bg);color:var(--info)}.mvp-the em.thieu{background:var(--bad-bg);color:var(--bad)}
.mvp-nut{position:absolute;right:10px;bottom:10px;display:flex;gap:6px;z-index:4}
.mvp-nut button{width:38px;height:38px;border-radius:12px;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 92%,transparent);color:var(--txt);font:700 17px/1 inherit;cursor:pointer;box-shadow:var(--shadow-sm)}
.mvp-goi{position:absolute;left:12px;bottom:12px;z-index:4;font-size:11.5px;color:var(--txt-mute);background:color-mix(in srgb,var(--surface) 85%,transparent);padding:4px 9px;border-radius:9px}
.mvp-chu{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--txt-mute);margin-top:8px}
.mvp-chu i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px;vertical-align:-1px;background:var(--c)}
.mvp-phang{max-height:620px;overflow:auto;padding:2px}
.mvp-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.mvp-phong{--m:var(--pri);border-radius:16px;border:1px solid var(--line);background:var(--surface);overflow:hidden}
.mvp-phong h6{margin:0;padding:9px 12px;font-size:13.5px;font-weight:800;color:#fff;background:linear-gradient(90deg,var(--m),color-mix(in srgb,var(--m) 70%,#000));display:flex;justify-content:space-between;gap:8px}
.mvp-phong h6 small{font-weight:600;opacity:.9}
.mvp-ng{display:flex;flex-direction:column;gap:4px;padding:8px}
.mvp-ng>div{display:flex;align-items:center;gap:9px;padding:5px 6px;border-radius:10px}
.mvp-ng>div.an{display:none}
.mvp-ng .av{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--m);color:#fff;font:800 12px/1 inherit;position:relative}
.mvp-ng .ql .av::after{content:"★";position:absolute;right:-4px;top:-6px;font-size:13px;color:#e11d2a;text-shadow:0 0 2px #fff}
.mvp-ng .nghi .av{background:var(--line);color:var(--txt-mute);outline:2px dashed var(--mid);outline-offset:1px}
.mvp-ng b{display:block;font-size:13px;line-height:1.2}
.mvp-ng span{font-size:11.5px;color:var(--txt-mute)}
.mvp-ng .nghi b{color:var(--txt-mute)}
.mvp-ng .nghi span{color:var(--mid);font-weight:700}
.mvp-vung{margin-top:14px}
.mvp-vung h6{margin:0 0 8px;font-size:13px;font-weight:800;color:var(--m);display:flex;gap:8px;align-items:center}
.mvp-vung h6 small{font-weight:600;color:var(--txt-mute)}
.mvp-cns{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
.mvp-cn{border-radius:12px;border:1px solid var(--line-soft);background:var(--surface2);padding:8px 10px;border-left:4px solid var(--m)}
.mvp-cn.an{display:none}
.mvp-cn b{display:block;font-size:13px}
.mvp-cn span{display:block;font-size:11.5px;color:var(--txt-mute)}
.mvp-cn em{display:inline-block;margin-top:3px;font-style:normal;font-size:11px;font-weight:800;padding:1px 7px;border-radius:99px}
.mvp-cn em.nghi{background:var(--mid-bg);color:var(--mid)}.mvp-cn em.kiem{background:var(--info-bg);color:var(--info)}.mvp-cn em.thieu{background:var(--bad-bg);color:var(--bad)}
.mvp-trong{font-size:13px;color:var(--txt-mute);padding:10px 2px}
.mvp-vao{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:99px;padding:10px 18px;font:800 13.5px/1 inherit;color:#fff;cursor:pointer;background:linear-gradient(100deg,#7c3aed,#db2777,#f59e0b,#7c3aed);background-size:300% 100%;box-shadow:0 6px 18px rgba(124,58,237,.35);animation:mvpChay 6s linear infinite}
.mvp-vao svg{flex:none}
.mvp-vao:active{transform:scale(.97)}
@keyframes mvpChay{to{background-position:300% 0}}
@keyframes mvpVao{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}
@media (max-width:700px),(pointer:coarse) and (max-height:700px){
  .mvp-dau .mvp-vao{flex:1 1 100%;padding:13px 18px;font-size:15px}
  .mvp-3d{touch-action:pan-y}
  .mvp-3d .mvp-goi{display:none}
}
/* toàn màn hình: lớp phủ gắn thẳng vào body; máy đang cầm dọc thì xoay ngang khung bên trong bằng CSS (chạy cả iPhone) */
.mvp-toan{position:fixed;inset:0;z-index:2147483000;overflow:hidden;background:var(--surface2);animation:mvpVao .22s ease-out}
.mvp-toan:fullscreen{width:100%;height:100%}
.mvp-xoay{position:absolute;left:0;top:0;width:100%;height:100%;transform-origin:50% 50%}
.mvp-toan .mvp-3d{height:100%;min-height:0;border:0;border-radius:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.mvp-toan .mvp-nut button{width:46px;height:46px;border-radius:15px;font-size:21px}
.mvp-toan .mvp-nut [data-toan]{display:none}
.mvp-toan .mvp-goi{display:block;max-width:calc(100% - 290px);pointer-events:none;animation:mvpMo .6s ease 5s forwards}
@keyframes mvpMo{to{opacity:0;visibility:hidden}}
.mvp-tren{position:absolute;left:10px;right:10px;top:10px;z-index:6;display:none;align-items:center;gap:8px;pointer-events:none}
.mvp-toan .mvp-tren{display:flex}
.mvp-tren .ten{margin-right:auto;font:800 13px/1 inherit;color:#fff;padding:9px 14px;border-radius:99px;background:linear-gradient(100deg,#6d28d9,#db2777);box-shadow:var(--shadow-sm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.mvp-tren button{pointer-events:auto;flex:none;display:inline-flex;align-items:center;gap:6px;height:42px;padding:0 15px;border-radius:99px;border:1px solid var(--line);background:color-mix(in srgb,var(--surface) 94%,transparent);color:var(--txt);font:800 13.5px/1 inherit;cursor:pointer;box-shadow:var(--shadow-sm);white-space:nowrap}
.mvp-tren button.dong{border:0;background:#e11d48;color:#fff}
.mvp-tren button[hidden]{display:none}
.mvp-giu{display:grid;place-items:center;height:120px;border-radius:16px;border:1.5px dashed var(--line);color:var(--txt-mute);font-size:13px}
@media (prefers-reduced-motion:reduce){.mvp-3d{cursor:default}.mvp-vao,.mvp-toan{animation:none}}
`;
  function napCss() { if (document.getElementById('mvpCss')) return; const st = document.createElement('style'); st.id = 'mvpCss'; st.textContent = CSS; document.head.appendChild(st); }

  /* ─── dữ liệu dùng chung cho 2 cách xem ─── */
  function chuan(dl) {
    const vungMau = {}; (dl.vung || []).forEach((v, i) => { vungMau[v.ma] = MAU_VUNG[i % MAU_VUNG.length]; });
    const vung = [...(dl.vung || []).map(v => ({ ...v, mau: vungMau[v.ma], cn: dl.chiNhanh.filter(c => c.vung === v.ma) }))];
    const le = dl.chiNhanh.filter(c => !c.vung || !vungMau[c.vung]);
    if (le.length) vung.push({ ma: '', ten: 'Chưa xếp vùng', mau: '#94a3b8', quanLy: null, cn: le });
    const phong = (dl.phong || []).map(p => ({ ...p, mau: mauPhong(p) }));
    return { phong, vung: vung.filter(v => v.cn.length || v.quanLy) };
  }
  /** Sơ đồ 3D: xếp vùng và chi nhánh quanh vòng sao cho 2 chi nhánh cùng một quản lý nằm gần nhau (cầu nối ngắn):
   *  vùng có chung quản lý đứng cạnh nhau; trong vùng, chi nhánh quản chung với vùng bên trái đứng đầu cung,
   *  với vùng bên phải đứng cuối cung, 2 chi nhánh cùng vùng đứng liền nhau. Không đổi dữ liệu, chỉ đổi chỗ vẽ. */
  function xepVong(vungDs) {
    const vungCua = {}; vungDs.forEach((v, i) => v.cn.forEach(c => { vungCua[c.id] = i; }));
    const noi = vungDs.map(() => vungDs.map(() => 0));
    vungDs.forEach((v, i) => v.cn.forEach(c => c.kiem.forEach(k => { const j = vungCua[k.id]; if (j != null && j !== i) noi[i][j]++; })));
    // thứ tự vùng: tham lam, bắt đầu từ vùng nhiều cầu nối nhất, mỗi bước nối vùng gắn chặt nhất với vùng cuối
    const con = vungDs.map((_, i) => i), thu = [];
    if (con.length) {
      con.sort((a, b) => noi[b].reduce((x, y) => x + y, 0) - noi[a].reduce((x, y) => x + y, 0) || a - b);
      thu.push(con.shift());
      while (con.length) { const cuoi = thu[thu.length - 1]; con.sort((a, b) => noi[cuoi][b] - noi[cuoi][a] || a - b); thu.push(con.shift()); }
    }
    const n = thu.length;
    return thu.map((i, vt) => {
      const v = vungDs[i], truoc = n > 1 ? thu[(vt - 1 + n) % n] : -1, sau = n > 1 ? thu[(vt + 1) % n] : -1;
      const phia = c => { let t = 0, s = 0; c.kiem.forEach(k => { const j = vungCua[k.id]; if (j === truoc) t++; else if (j === sau) s++; }); return n === 2 ? (t || s ? (vt === 0 ? 1 : -1) : 0) : s > t ? 1 : t > s ? -1 : 0; };
      const dau = [], giua = [], cuoi = [];
      v.cn.forEach(c => (phia(c) < 0 ? dau : phia(c) > 0 ? cuoi : giua).push(c));
      // 2 chi nhánh cùng vùng cùng quản lý: đặt liền nhau
      const xep = [], da = new Set();
      giua.forEach(c => { if (da.has(c.id)) return; xep.push(c); da.add(c.id);
        c.kiem.forEach(k => { const b = giua.find(x => x.id === k.id); if (b && !da.has(b.id)) { xep.push(b); da.add(b.id); } }); });
      return { ...v, cn: dau.concat(xep, cuoi) };
    });
  }
  function soLieu(dl) {
    const t = dl.tong || {};
    return '<div class="mvp-so"><span><b>' + (t.nhanVien || 0) + '</b> người văn phòng và quản lý</span>' +
      '<span class="' + (t.vang ? 'canh' : '') + '"><b>' + (t.vang || 0) + '</b> đang nghỉ</span>' +
      '<span><b>' + (t.kiem || 0) + '</b> người quản 2 chi nhánh</span>' +
      '<span class="' + (t.thieuQL ? 'loi' : '') + '"><b>' + (t.thieuQL || 0) + '</b> chi nhánh thiếu quản lý</span></div>';
  }
  const ttCN = c => !c.quanLy ? 'thieu' : c.quanLy.vang ? 'nghi' : c.kiem.length ? 'kiem' : '';

  /* ─── bản phẳng (nhẹ, chạy mọi máy) ─── */
  function vePhang(noi, dl) {
    const d = chuan(dl);
    let h = '<div class="mvp-phang"><div class="mvp-luoi">';
    for (const p of d.phong) {
      h += '<section class="mvp-phong" style="--m:' + p.mau + '"><h6>' + esc(p.ten) + '<small>' + p.nguoi.length + ' người</small></h6><div class="mvp-ng">';
      if (!p.nguoi.length) h += '<div class="mvp-trong">Chưa có ai trong phòng này.</div>';
      for (const n of p.nguoi) h += '<div class="' + (n.vai === 'quan_ly' ? 'ql ' : '') + (n.vang ? 'nghi' : '') + '" data-tim="' + esc(norm(n.ten + ' ' + (n.goc || '') + ' ' + n.chucDanh + ' ' + p.ten)) + '"><span class="av">' + esc(tat(n.ten)) + '</span><div><b>' + esc(n.ten) + '</b><span>' +
        (n.vang ? 'Đang nghỉ' + (n.vang.den ? ' đến ' + esc(n.vang.den) : '') : esc(n.chucDanh || (n.vai === 'quan_ly' ? 'Trưởng phòng' : n.vai === 'pho' ? 'Phó phòng' : 'Nhân viên'))) + '</span></div></div>';
      if (p.trucThay) h += '<div class="mvp-trong">Trực thay: ' + esc(p.trucThay) + '</div>';
      h += '</div></section>';
    }
    h += '</div>';
    for (const v of d.vung) {
      h += '<div class="mvp-vung" style="--m:' + v.mau + '"><h6>' + esc(v.ten) + '<small>' + v.cn.length + ' chi nhánh' + (v.quanLy ? ' · quản lý vùng ' + esc(v.quanLy.ten) + (v.quanLy.vang ? ' (đang nghỉ)' : '') : '') + '</small></h6><div class="mvp-cns">';
      for (const c of v.cn) {
        const t = ttCN(c);
        h += '<div class="mvp-cn" data-tim="' + esc(norm(c.ten + ' ' + (c.quanLy ? c.quanLy.ten + ' ' + (c.quanLy.goc || '') : ''))) + '"><b>' + esc(c.ten) + (c.moHinh === 'sleepbox' ? ' · Sleepbox' : '') + '</b><span>' +
          (c.quanLy ? 'Quản lý: ' + esc(c.quanLy.ten) : 'Chưa có quản lý') + (c.trucThay ? ' · trực thay ' + esc(c.trucThay) : '') + '</span>' +
          (t === 'thieu' ? '<em class="thieu">Thiếu quản lý</em>' : '') + (c.quanLy && c.quanLy.vang ? '<em class="nghi">Quản lý đang nghỉ' + (c.quanLy.vang.den ? ' đến ' + esc(c.quanLy.vang.den) : '') + '</em> ' : '') +
          (c.kiem.length ? '<em class="kiem">Quản thêm ' + esc(c.kiem.map(k => k.ten).join(', ')) + '</em>' : '') + '</div>';
      }
      h += '</div></div>';
    }
    noi.innerHTML = h + '</div>';
  }
  function locPhang(noi, q) {
    q = norm(q.trim());
    noi.querySelectorAll('[data-tim]').forEach(el => el.classList.toggle('an', !!q && !el.dataset.tim.includes(q)));
  }

  /* ─── bản 3D ─── */
  let _three = null, dieuKhien = null;   // dieuKhien: mở / đóng toàn màn hình của cảnh 3D đang hiện
  // window.__mvpThree: chỉ để bộ test giả lập thư viện (máy chạy test không có WebGL)
  const napThree = () => window.__mvpThree ? Promise.resolve(window.__mvpThree) : (_three || (_three = import(THREE_URL).catch(e => { _three = null; throw e; })));
  /** Mẫu người + nhà (mod/dieuhanh-mau3d.js) — tệp riêng, nạp cùng lúc với Three.js. */
  let _mau = null;
  const napMau = () => window.BMB_MDH_MAU ? Promise.resolve(window.BMB_MDH_MAU) : (_mau || (_mau = new Promise((ok, loi) => {
    const sc = document.createElement('script'); sc.src = 'mod/dieuhanh-mau3d.js' + (VER ? '?v=' + VER : '');
    sc.onload = () => window.BMB_MDH_MAU ? ok(window.BMB_MDH_MAU) : loi(new Error('MAU'));
    sc.onerror = () => { _mau = null; sc.remove(); loi(new Error('MAU')); };
    document.head.appendChild(sc);
  })));
  const coWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };

  async function ve3D(noi, dl, timRef, ctx) {
    const [T, MAU] = await Promise.all([napThree(), napMau()]);
    const d = chuan(dl);
    noi.innerHTML = '<div class="mvp-3d" tabindex="0" aria-label="Sơ đồ văn phòng 3D: kéo để xoay, cuộn hoặc chụm hai ngón để phóng to"><div class="mvp-the" hidden></div>' +
      '<div class="mvp-tren"><span class="ten">🏢 Văn phòng BMB</span><button type="button" data-huong title="Đổi chiều xoay: ngang, ngang ngược, dọc">🔄 Xoay</button><button type="button" class="dong" data-thu>✕ Thu nhỏ</button></div>' +
      '<div class="mvp-nut"><button type="button" data-toan aria-label="Xem toàn màn hình" title="Xem toàn màn hình">⛶</button><button type="button" data-nang="1" aria-label="Nâng mặt đất" title="Nâng mặt đất">▲</button><button type="button" data-nang="-1" aria-label="Hạ mặt đất" title="Hạ mặt đất">▼</button><button type="button" data-z="1" aria-label="Phóng to">+</button><button type="button" data-z="-1" aria-label="Thu nhỏ">−</button><button type="button" data-z="0" aria-label="Về góc nhìn ban đầu">⟲</button></div>' +
      '<div class="mvp-goi">Kéo để xoay · cuộn để phóng to · chạm vào người hoặc chi nhánh để xem</div></div>' +
      '<div class="mvp-chu"><span><b style="color:#e11d2a;font-size:15px;line-height:1">★</b>Quản lý, trưởng phòng</span><span><i style="--c:#6a1fa0"></i>Áo tím: chưa ghi giới tính trong Nhân sự</span><span><i style="--c:#9ca3af"></i>Đang nghỉ</span><span><i style="--c:#2563eb"></i>Một người quản 2 chi nhánh</span><span><i style="--c:#dc2626"></i>Chi nhánh thiếu quản lý</span></div>';
    const vo = noi.querySelector('.mvp-3d'), the = vo.querySelector('.mvp-the');
    const css = getComputedStyle(vo), toi = document.documentElement.getAttribute('data-theme') === 'dark' || /^#?[0-3]/.test((css.getPropertyValue('--surface') || '').trim().replace('#', ''));
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    vo.prepend(renderer.domElement);
    const scene = new T.Scene();
    scene.fog = new T.Fog(toi ? 0x150a22 : 0xf3eefc, 70, 150);
    const cam = new T.PerspectiveCamera(42, 1, 0.5, 400);
    scene.add(new T.HemisphereLight(0xffffff, toi ? 0x3a2558 : 0xc9b8e8, toi ? 0.95 : 1.15));
    const nang = new T.DirectionalLight(0xffffff, toi ? 1.1 : 1.35); nang.position.set(18, 30, 14); scene.add(nang);
    const huy = [];   // geometry/material để giải phóng
    const mau3 = MAU.tao(T);
    const vl = (mau, them) => { const m = new T.MeshStandardMaterial(Object.assign({ color: mau, roughness: 0.75, metalness: 0.05 }, them || {})); huy.push(m); return m; };
    const hh = g => { huy.push(g); return g; };
    const nhanDs = [], chon = [];
    const nhan = (chu, lop, pos, mau) => { const el = document.createElement('div'); el.className = 'mvp-nhan ' + lop; el.textContent = chu; if (mau) el.style.setProperty('--m', mau); vo.appendChild(el); nhanDs.push({ el, pos: pos.clone() }); return el; };

    // nền
    const R_NGOAI = 30;
    const nen = new T.Mesh(hh(new T.CircleGeometry(R_NGOAI + 8, 72)), vl(toi ? 0x221338 : 0xffffff, { roughness: 0.95 }));
    nen.rotation.x = -Math.PI / 2; scene.add(nen);
    const vongDuong = new T.Mesh(hh(new T.RingGeometry(R_NGOAI - 2.2, R_NGOAI + 2.2, 96)), vl(toi ? 0x2e1c48 : 0xf1eafb, { roughness: 1 }));
    vongDuong.rotation.x = -Math.PI / 2; vongDuong.position.y = 0.01; scene.add(vongDuong);

    // hình người theo mẫu (nam / nữ / kỹ thuật / chung) ngồi sau bàn có máy tính; quản lý có vòng vàng trên đầu
    // quản lý, trưởng phòng: ngôi sao đỏ xoay trên đầu (không dùng vòng tròn: theo quan niệm người Việt là cho người đã mất)
    const hinhSao = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.1 : 0.24; hinhSao[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    hinhSao.closePath();
    const gVong = hh(new T.ExtrudeGeometry(hinhSao, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }));
    gVong.center();
    const vlVang = vl(0xe11d2a, { emissive: 0x9b1018, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.15 }), vlNghi = vl(0x9ca3af, { transparent: true, opacity: 0.42, depthWrite: false });
    function nguoi3D(n, mau, x, z, phongTen, coBan) {
      const g = new T.Group(); g.position.set(x, 0, z);
      const ng = mau3.nguoi(n, { vlNghi, ban: coBan !== false }); g.add(ng.g);
      if (n.vai === 'quan_ly') { const v = new T.Mesh(gVong, vlVang); v.position.y = ng.cao + 0.28; g.add(v); g.userData.vong = v; }
      const info = { loai: 'nguoi', n, phongTen };
      ng.ds.forEach(m => { m.userData.info = info; chon.push(m); });
      g.userData.info = info; g.userData.goc = ng.cao;
      return g;
    }

    // phòng ban: Ban giám đốc ở giữa, các phòng xếp quanh thành vòng trong
    const phongs = d.phong, giua = phongs.find(p => p.loai === 'cong_ty'), con = phongs.filter(p => p !== giua && p.nguoi.length);   // phòng chưa có ai: không vẽ trong 3D (bản phẳng vẫn liệt kê)
    const nhom3D = new T.Group(); scene.add(nhom3D);
    const nguoiDs = [];
    function phong3D(p, cx, cz, quay) {
      const n = p.nguoi.length, cot = Math.max(2, Math.ceil(Math.sqrt(Math.max(n, 1) * 1.4))), hang = Math.max(1, Math.ceil(n / cot));
      const rong = cot * 1.7 + 1.6, sau = hang * 1.8 + 1.8;
      const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = quay; nhom3D.add(g);
      const mau = new T.Color(p.mau);
      const san = new T.Mesh(hh(new T.BoxGeometry(rong, 0.18, sau)), vl(mau.clone().lerp(new T.Color(toi ? 0x21113a : 0xffffff), toi ? 0.55 : 0.78)));
      san.position.y = 0.09; g.add(san);
      const vien = new T.LineSegments(hh(new T.EdgesGeometry(san.geometry)), (() => { const m = new T.LineBasicMaterial({ color: mau }); huy.push(m); return m; })());
      vien.position.copy(san.position); g.add(vien);
      // tường kính thấp 3 phía, chừa cửa phía trước
      const vlKinh = vl(mau, { transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1, depthWrite: false });
      const tuong = (w, x, z, ry) => { const t = new T.Mesh(hh(new T.BoxGeometry(w, 1.25, 0.08)), vlKinh); t.position.set(x, 0.8, z); t.rotation.y = ry; g.add(t); };
      tuong(rong, 0, -sau / 2, 0); tuong(sau, -rong / 2, 0, Math.PI / 2); tuong(sau, rong / 2, 0, Math.PI / 2);
      tuong(rong * 0.32, -rong * 0.34, sau / 2, 0); tuong(rong * 0.32, rong * 0.34, sau / 2, 0);
      p.nguoi.forEach((ng, i) => {
        const c = i % cot, h = Math.floor(i / cot);
        const x = (c - (cot - 1) / 2) * 1.7, z = (h - (hang - 1) / 2) * 1.8 - 0.2;   // bàn ở trước mặt (+z)
        const m = nguoi3D(ng, p.mau, x, z, p.ten); m.position.y = 0.18; g.add(m); nguoiDs.push(m);
      });
      const dinh = new T.Vector3(0, 2.1, -sau / 2 - 0.2).applyAxisAngle(new T.Vector3(0, 1, 0), quay).add(new T.Vector3(cx, 0, cz));
      nhan(p.ten + ' · ' + n, 'phong', dinh, p.mau);
      return Math.max(rong, sau);
    }
    if (giua) phong3D(giua, 0, 0, 0);
    const rTrong = 13.5;
    con.forEach((p, i) => {
      const a = (i / Math.max(con.length, 1)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * rTrong, z = Math.sin(a) * rTrong;
      phong3D(p, x, z, -a + Math.PI / 2 + Math.PI);   // cửa phòng quay vào giữa
    });

    // chi nhánh: vòng ngoài, chia cung theo vùng
    d.vung = xepVong(d.vung);
    const tongCN = d.vung.reduce((s, v) => s + v.cn.length, 0) || 1, KHE = 0.22;
    const vlThieu = vl(0xdc2626, { emissive: 0x7f1d1d, emissiveIntensity: 0.6 }), vlMaiNghi = vl(0x9ca3af);
    const viTriCN = {}, nhaDs = [];
    let goc0 = -Math.PI / 2;
    const tongGoc = Math.PI * 2 - KHE * d.vung.length;
    for (const v of d.vung) {
      const cung = tongGoc * (v.cn.length / tongCN), mauV = new T.Color(v.mau);
      const dauCung = goc0;
      v.cn.forEach((c, i) => {
        const a = dauCung + cung * ((i + 0.5) / v.cn.length), x = Math.cos(a) * R_NGOAI, z = Math.sin(a) * R_NGOAI;
        const t = ttCN(c), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); scene.add(g);   // mặt tiền (biển hiệu) quay ra ngoài, phía người xem
        const nh = mau3.nha(c, { vlMai: t === 'thieu' ? vlThieu : t === 'nghi' ? vlMaiNghi : null }); g.add(nh.g);
        const cao = nh.cao;
        if (c.quanLy) { const ng = nguoi3D({ ...c.quanLy, vai: 'quan_ly' }, v.mau, -0.92, nh.truoc + 0.5, c.ten, false); g.add(ng); nguoiDs.push(ng); }
        const info = { loai: 'cn', c, vung: v.ten };
        nh.ds.forEach(m => { m.userData.info = info; chon.push(m); });
        nhaDs.push({ g, t, info, dong: nh.dong, pha: i * 0.7 });
        viTriCN[c.id] = new T.Vector3(x, cao - 0.6, z);
        const el = nhan(c.ten, 'cn' + (t === 'thieu' ? ' co' : ''), new T.Vector3(x, cao + 0.4, z));
        el.dataset.tim = norm(c.ten + ' ' + (c.quanLy ? c.quanLy.ten + ' ' + (c.quanLy.goc || '') : ''));
      });
      // dải màu vùng dưới chân
      const day = new T.Mesh(hh(new T.RingGeometry(R_NGOAI + 2.4, R_NGOAI + 3.1, 48, 1, -(dauCung + cung), cung)), vl(mauV, { emissive: mauV, emissiveIntensity: 0.25 }));
      day.rotation.x = -Math.PI / 2; day.position.y = 0.03; scene.add(day);
      const am = dauCung + cung / 2;
      nhan(v.ten + (v.quanLy ? ' · ' + v.quanLy.ten : ''), 'vung', new T.Vector3(Math.cos(am) * (R_NGOAI + 6), 0.5, Math.sin(am) * (R_NGOAI + 6)), v.mau);
      goc0 += cung + KHE;
    }
    // một người quản 2 chi nhánh: cầu nối màu xanh giữa các nhà
    const vlCau = vl(0x2563eb, { emissive: 0x1d4ed8, emissiveIntensity: 0.6 }), cauDs = [];
    const daNoi = new Set();
    for (const v of d.vung) for (const c of v.cn) for (const k of c.kiem) {
      const khoa = [c.id, k.id].sort().join('|'); if (daNoi.has(khoa) || !viTriCN[k.id]) continue; daNoi.add(khoa);
      const a = viTriCN[c.id], b = viTriCN[k.id], m = a.clone().add(b).multiplyScalar(0.5); m.y += 4 + a.distanceTo(b) * 0.25;
      const ong = new T.Mesh(hh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, m, b), 40, 0.12, 8, false)), vlCau);
      ong.userData.info = { loai: 'kiem', c, k }; chon.push(ong); scene.add(ong); cauDs.push(ong);
    }

    // máy quay: tự viết điều khiển xoay/phóng (không cần thư viện thêm)
    const GOC = { theta: 0.55, phi: 0.95, r: 72, nang: 0 };
    const cg = { ...GOC }, dich = { ...GOC };
    let tuXoay = !giam(), keo = null, chum = null, can = true;
    /* Khung xoay bằng CSS thì toạ độ ngón tay (theo màn hình) phải đổi về toạ độ của khung. xoayDo: 0, 90 hoặc -90. */
    let xoayDo = 0, toan = null;
    const diem = e => {
      const r = vo.getBoundingClientRect();
      if (xoayDo === 90) return { x: e.clientY - r.top, y: r.right - e.clientX };
      if (xoayDo === -90) return { x: r.bottom - e.clientY, y: e.clientX - r.left };
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    let vua = null;   // toàn màn hình: { r, lech } để thấy trọn vòng chi nhánh
    /* Phóng gần thì dãy nhà phía trước trôi xuống khỏi màn hình (mất nửa dưới và biển hiệu), nên tâm nhìn dời dần ra phía đó:
       như nâng mặt đất lên. `nang` là phần người xem tự nâng / hạ thêm (nút ▲▼, hoặc kéo hai ngón lên xuống). */
    const R_GAN = 32, TAM_GAN = 24;
    const datCam = () => {
      const r0 = vua ? vua.r : GOC.r, l0 = vua ? vua.lech : 0, k = Math.min(1, Math.max(0, (r0 - cg.r) / (r0 - R_GAN)));
      const l = l0 + (TAM_GAN - l0) * k + cg.nang, lx = Math.sin(cg.theta) * l, lz = Math.cos(cg.theta) * l;
      cam.position.set(lx + Math.sin(cg.theta) * Math.sin(cg.phi) * cg.r, Math.cos(cg.phi) * cg.r, lz + Math.cos(cg.theta) * Math.sin(cg.phi) * cg.r); cam.lookAt(lx, 0, lz);
    };
    const kep = () => { dich.phi = Math.min(1.35, Math.max(0.25, dich.phi)); dich.r = Math.min(130, Math.max(22, dich.r)); dich.nang = Math.min(12, Math.max(-36, dich.nang)); };
    const dung = () => { tuXoay = false; };
    vo.addEventListener('pointerdown', e => { if (e.target.closest('.mvp-nut,.mvp-tren')) return; vo.setPointerCapture(e.pointerId); keo = { ...diem(e), id: e.pointerId, di: 0 }; vo.classList.add('keo'); dung(); });
    vo.addEventListener('pointermove', e => {
      if (keo && keo.id === e.pointerId && !chum) { const p = diem(e), dx = p.x - keo.x, dy = p.y - keo.y; keo.x = p.x; keo.y = p.y; keo.di += Math.abs(dx) + Math.abs(dy);
        dich.theta -= dx * 0.006; dich.phi -= dy * 0.005; kep(); can = true; }
      else if (!keo && e.pointerType === 'mouse' && !e.target.closest('.mvp-nut,.mvp-tren')) soi(e, false);
    });
    const tha = e => { if (keo && keo.id === e.pointerId) { if (keo.di < 6) soi(e, true); keo = null; vo.classList.remove('keo'); } };
    vo.addEventListener('pointerup', tha); vo.addEventListener('pointercancel', () => { keo = null; vo.classList.remove('keo'); });
    vo.addEventListener('wheel', e => { e.preventDefault(); dung(); dich.r *= Math.exp(e.deltaY * 0.0012); kep(); can = true; }, { passive: false });
    let giua2 = 0;   // độ cao (trong khung) của điểm giữa hai ngón
    const giuaHaiNgon = e => (diem(e.touches[0]).y + diem(e.touches[1]).y) / 2;
    vo.addEventListener('touchstart', e => { if (e.touches.length === 2) { chum = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); giua2 = giuaHaiNgon(e); dung(); } }, { passive: true });
    vo.addEventListener('touchmove', e => { if (e.touches.length === 2 && chum) {
      const k = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); dich.r *= chum / k; chum = k;
      const g = giuaHaiNgon(e); dich.nang += (giua2 - g) * cg.r / Math.max(vo.clientHeight, 1); giua2 = g; kep(); can = true; } }, { passive: true });
    vo.addEventListener('touchend', e => { if (e.touches.length < 2) chum = null; }, { passive: true });
    vo.addEventListener('dblclick', e => { if (e.target.closest('.mvp-nut,.mvp-tren')) return; Object.assign(dich, gocNhin()); can = true; });
    vo.querySelector('.mvp-nut').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-toan')) return moToan(); dung(); the.hidden = true;
      if (b.dataset.nang) { dich.nang += 6 * +b.dataset.nang; kep(); can = true; return; }
      const z = +b.dataset.z;
      if (z === 0) Object.assign(dich, gocNhin()); else dich.r *= z > 0 ? 0.78 : 1.28; kep(); can = true; });
    vo.addEventListener('keydown', e => { const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
      if (k) { e.preventDefault(); dung(); dich.theta += k[0]; dich.phi += k[1]; kep(); can = true; } else if (e.key === '+' || e.key === '=') { dich.r *= 0.8; kep(); can = true; } else if (e.key === '-') { dich.r *= 1.25; kep(); can = true; } });

    // chọn người / chi nhánh
    const ray = new T.Raycaster(), chuot = new T.Vector2();
    let dangSoi = null;
    function soi(e, bam) {
      const p = diem(e), rw = vo.clientWidth, rh = vo.clientHeight;
      chuot.set((p.x / rw) * 2 - 1, -(p.y / rh) * 2 + 1);
      ray.setFromCamera(chuot, cam);
      const hit = ray.intersectObjects(chon, false).find(h => h.object.visible);
      const info = hit && hit.object.userData.info;
      if (!info) { if (bam || dangSoi) { the.hidden = true; dangSoi = null; } return; }
      dangSoi = info;
      let h = '';
      if (info.loai === 'nguoi') { const n = info.n;
        h = '<b>' + esc(n.ten) + '</b><span>' + esc(n.chucDanh || (n.vai === 'quan_ly' ? 'Trưởng phòng' : 'Nhân viên')) + ' · ' + esc(info.phongTen) + '</span>' +
          (n.vai === 'quan_ly' ? '<em class="ql">Quản lý</em> ' : '') + (n.vang ? '<em class="nghi">Đang nghỉ' + (n.vang.den ? ' đến ' + esc(n.vang.den) : '') + '</em>' : ''); }
      else if (info.loai === 'cn') { const c = info.c;
        h = '<b>' + esc(c.ten) + '</b><span>' + esc(info.vung) + (c.moHinh === 'sleepbox' ? ' · Sleepbox' : '') + '</span><span>' + (c.quanLy ? 'Quản lý: ' + esc(c.quanLy.ten) : 'Chưa có quản lý') + (c.trucThay ? ' · trực thay ' + esc(c.trucThay) : '') + '</span>' +
          (!c.quanLy ? '<em class="thieu">Thiếu quản lý</em>' : '') + (c.quanLy && c.quanLy.vang ? '<em class="nghi">Quản lý đang nghỉ' + (c.quanLy.vang.den ? ' đến ' + esc(c.quanLy.vang.den) : '') + '</em> ' : '') +
          (c.kiem.length ? '<em class="kiem">Quản thêm ' + esc(c.kiem.map(k => k.ten).join(', ')) + '</em>' : ''); }
      else h = '<b>' + esc(info.c.quanLy ? info.c.quanLy.ten : '') + '</b><span>Quản lý cả ' + esc(info.c.ten) + ' và ' + esc(info.k.ten) + '</span><em class="kiem">Quản 2 chi nhánh</em>';
      the.innerHTML = h; the.hidden = false;
      the.style.left = Math.max(0, Math.min(p.x, rw - 270)) + 'px'; the.style.top = Math.max(0, Math.min(p.y, rh - 130)) + 'px';
    }

    /* ─── xem toàn màn hình (31/12/2026): chuyển cả khung sang lớp phủ trên body (giữ nguyên cảnh 3D, không dựng lại).
       Cầm dọc thì xoay ngang khung; người dùng xoay máy thật thì trình duyệt tự đổi, khung thôi xoay. Nút Back = thu nhỏ. ─── */
    const nutHuong = vo.querySelector('[data-huong]'), HUONG = [90, -90, 0];
    let huong = 0;
    const chieuDoc = () => window.innerHeight > window.innerWidth;
    /* Khung rộng / hẹp khác nhau nên tính chỗ đứng của máy quay: gần nhất mà vẫn thấy trọn vòng chi nhánh. Vòng tròn đều nên tính ở một góc là đủ. */
    function vuaKhung() {
      const thu = new T.PerspectiveCamera(cam.fov, Math.max(vo.clientWidth, 1) / Math.max(vo.clientHeight, 1), 0.5, 400), v = new T.Vector3();
      const diemVong = [];
      for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; for (const y of [0, 4]) diemVong.push([Math.cos(a) * (R_NGOAI + 2.5), y, Math.sin(a) * (R_NGOAI + 2.5)]); }
      for (let r = 48; r <= 130; r += 2) {
        let tot = null;
        for (let lech = -4; lech <= 26; lech++) {
          thu.position.set(0, Math.cos(GOC.phi) * r, lech + Math.sin(GOC.phi) * r); thu.lookAt(0, 0, lech); thu.updateMatrixWorld();
          let ngang = 0, duoi = 1, tren = -1;
          for (const d of diemVong) { v.set(d[0], d[1], d[2]).project(thu); ngang = Math.max(ngang, Math.abs(v.x)); duoi = Math.min(duoi, v.y); tren = Math.max(tren, v.y); }
          if (ngang <= 0.96 && duoi >= -0.93 && tren <= 0.8 && (!tot || Math.abs(tren + duoi) < tot.du)) tot = { r, lech, du: Math.abs(tren + duoi) };
        }
        if (tot) return tot;
      }
      return { r: 100, lech: 0 };   // khung quá hẹp (xem dọc): giữ tâm, người xem chụm hai ngón để phóng
    }
    const gocNhin = () => vua ? { ...GOC, r: vua.r } : GOC;
    function xepToan() {
      if (!toan) return;
      const W = toan.lop.clientWidth, H = toan.lop.clientHeight, x = toan.xoay.style;
      xoayDo = chieuDoc() ? HUONG[huong] : 0;
      nutHuong.hidden = !chieuDoc();
      if (xoayDo) { x.width = H + 'px'; x.height = W + 'px'; x.left = (W - H) / 2 + 'px'; x.top = (H - W) / 2 + 'px'; x.transform = 'rotate(' + xoayDo + 'deg)'; }
      else x.width = x.height = x.left = x.top = x.transform = '';
      keo = null; the.hidden = true;
      vua = vuaKhung(); Object.assign(dich, gocNhin()); can = true;
    }
    function moToan() {
      if (toan) return;
      const lop = document.createElement('div'); lop.className = 'mvp-toan';
      lop.setAttribute('role', 'dialog'); lop.setAttribute('aria-modal', 'true'); lop.setAttribute('aria-label', 'Văn phòng BMB toàn màn hình');
      const xoay = document.createElement('div'); xoay.className = 'mvp-xoay';
      const giu = document.createElement('div'); giu.className = 'mvp-giu'; giu.textContent = 'Đang xem toàn màn hình';
      vo.replaceWith(giu); xoay.appendChild(vo); lop.appendChild(xoay); document.body.appendChild(lop);
      toan = { lop, xoay, giu, r: dich.r, cuon: document.documentElement.style.overflow };
      document.documentElement.style.overflow = 'hidden';
      vo.querySelector('.mvp-goi').textContent = 'Kéo để xoay · chụm để phóng, hai ngón kéo lên xuống để nâng hạ · chạm để xem';
      if (ctx.moModalCoBack) ctx.moModalCoBack();
      addEventListener('resize', xepToan); document.addEventListener('keydown', phimEsc);
      // Android / máy tính: ẩn luôn thanh địa chỉ; iPhone không hỗ trợ thì lớp phủ vẫn kín màn hình trang
      try { const p = lop.requestFullscreen && lop.requestFullscreen({ navigationUI: 'hide' }); if (p && p.then) p.then(() => { toan && toan.lop === lop && (toan.full = true); }, () => {}); } catch (e) {}
      document.addEventListener('fullscreenchange', khiFull);
      xepToan(); vo.focus({ preventScroll: true }); chay();
    }
    function dongToan(tuBack) {
      if (!toan) return false;
      const t = toan; toan = null; vua = null; xoayDo = 0; keo = null; the.hidden = true;
      removeEventListener('resize', xepToan); document.removeEventListener('keydown', phimEsc); document.removeEventListener('fullscreenchange', khiFull);
      if (document.fullscreenElement === t.lop) document.exitFullscreen().catch(() => {});
      t.giu.replaceWith(vo); t.lop.remove();
      document.documentElement.style.overflow = t.cuon;
      vo.querySelector('.mvp-goi').textContent = 'Kéo để xoay · cuộn để phóng to · chạm vào người hoặc chi nhánh để xem';
      dich.r = t.r; dich.nang = 0; can = true; chay();
      if (!tuBack && ctx.dongModalCoBack) ctx.dongModalCoBack();
      return true;
    }
    const phimEsc = e => { if (e.key === 'Escape') dongToan(); };
    const khiFull = () => { if (toan && toan.full && document.fullscreenElement !== toan.lop) dongToan(); };
    vo.querySelector('[data-thu]').onclick = () => dongToan();
    nutHuong.onclick = () => { huong = (huong + 1) % HUONG.length; xepToan(); };
    dieuKhien = { mo: moToan, dongKhiBack: () => dongToan(true) };

    // tìm: làm nổi người / chi nhánh khớp, làm mờ phần còn lại
    function apTim(q) {
      q = norm(String(q || '').trim());
      const khop = o => !q || norm((o.n ? o.n.ten + ' ' + (o.n.goc || '') + ' ' + (o.n.chucDanh || '') + ' ' + o.phongTen : '') + (o.c ? ' ' + o.c.ten + ' ' + (o.c.quanLy ? o.c.quanLy.ten + ' ' + (o.c.quanLy.goc || '') : '') : '')).includes(q);
      nguoiDs.forEach(g => { const ok = khop(g.userData.info); g.scale.setScalar(q && ok ? 1.4 : 1); g.visible = !q || ok; });
      nhaDs.forEach(h => { const ok = khop(h.info); h.g.scale.setScalar(q && ok ? 1.25 : 1); h.g.visible = !q || ok; });
      nhanDs.forEach(l => { if (l.el.dataset.tim) l.el.style.visibility = !q || l.el.dataset.tim.includes(q) ? '' : 'hidden'; });
      can = true;
    }
    timRef.ap = apTim;

    // vòng vẽ: chỉ chạy khi khung đang hiện + tab đang mở
    let hien = true, khung = 0, chet = false, t0 = performance.now();
    const io = new IntersectionObserver(es => { hien = es[0].isIntersecting; if (hien) chay(); }, { threshold: 0.05 });
    io.observe(vo);
    const ro = new ResizeObserver(() => { const w = vo.clientWidth, h = vo.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); can = true; chay(); });
    ro.observe(vo);
    const vTam = new T.Vector3();
    function capNhatNhan() {
      const w = vo.clientWidth, h = vo.clientHeight;
      for (const l of nhanDs) {
        vTam.copy(l.pos).project(cam);
        const ngoai = vTam.z > 1 || Math.abs(vTam.x) > 1.1 || Math.abs(vTam.y) > 1.1;
        l.el.style.display = ngoai ? 'none' : '';
        if (!ngoai) l.el.style.transform = 'translate(' + ((vTam.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - vTam.y) / 2 * h).toFixed(1) + 'px) translate(-50%,-100%)';
      }
    }
    function buoc(t) {
      khung = 0;
      if (chet) return;
      if (toan && (!toan.giu.isConnected || !toan.giu.getClientRects().length)) dongToan();   // trang đã đổi / đăng xuất
      if (!vo.isConnected) { giaiPhong(); return; }
      if (!hien || document.hidden) return;
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      if (tuXoay) { dich.theta += dt * 0.06; can = true; }
      const truoc = cg.theta + cg.phi + cg.r + cg.nang;
      cg.theta += (dich.theta - cg.theta) * 0.14; cg.phi += (dich.phi - cg.phi) * 0.14; cg.r += (dich.r - cg.r) * 0.14; cg.nang += (dich.nang - cg.nang) * 0.14;
      const dong = Math.abs(cg.theta + cg.phi + cg.r + cg.nang - truoc) > 1e-4;
      // vòng vàng của quản lý xoay nhẹ, chi nhánh thiếu quản lý nhấp nháy
      if (!giam()) { const s = t / 1000; nguoiDs.forEach(g => { if (g.userData.vong) g.userData.vong.rotation.y = s * 1.6; });
        nhaDs.forEach(h => { h.dong.position.y = Math.sin(s * 1.8 + h.pha) * 0.08; }); vlThieu.emissiveIntensity = 0.45 + Math.sin(s * 3) * 0.35; vlCau.emissiveIntensity = 0.5 + Math.sin(s * 2.2) * 0.3; can = true; }
      if (can || dong) { datCam(); renderer.render(scene, cam); capNhatNhan(); can = false; }
      khung = requestAnimationFrame(buoc);
    }
    function chay() { if (!khung && !chet) { t0 = performance.now(); khung = requestAnimationFrame(buoc); } }
    const khiHien = () => { if (!document.hidden) chay(); };
    document.addEventListener('visibilitychange', khiHien);
    function giaiPhong() {
      if (chet) return; dongToan(); chet = true; cancelAnimationFrame(khung); dieuKhien = null;
      io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', khiHien);
      huy.forEach(x => x.dispose && x.dispose()); mau3.giaiPhong(); renderer.dispose(); timRef.ap = null;
    }
    datCam(); chay();
    return giaiPhong;
  }

  /* Tên hiển thị (vd Sếp Hoài): đổi trên dữ liệu vừa tải, chỉ để hiện; `goc` giữ họ tên thật cho ô tìm. */
  function doiTen(dl) {
    const tn = t => window.tenHT ? window.tenHT(t) : t;
    const doi = n => { if (n && n.ten) { const h = tn(n.ten); if (h !== n.ten) { n.goc = n.ten; n.ten = h; } } };
    (dl.phong || []).forEach(p => { (p.nguoi || []).forEach(doi); if (p.trucThay) p.trucThay = tn(p.trucThay); });
    (dl.vung || []).forEach(v => doi(v.quanLy));
    (dl.chiNhanh || []).forEach(c => { doi(c.quanLy); if (c.trucThay) c.trucThay = tn(c.trucThay); });
    return dl;
  }

  /* ─── khung chung: chuyển 3D / phẳng, ô tìm ─── */
  window.BMB_MDH_VP = {
    dongKhiBack() { return !!(dieuKhien && dieuKhien.dongKhiBack()); },
    async mo(noi, ctx) {
      napCss();
      if (noi._mvpHuy) { noi._mvpHuy(); noi._mvpHuy = null; }
      noi.innerHTML = '<div class="mvp-trong">⏳ Đang dựng sơ đồ văn phòng…</div>';
      let dl;
      try { [dl] = await Promise.all([ctx.api({ action: 'ld_van_phong' }, { nen: true }), window.napTenHien && window.napTenHien()]); if (!dl || !dl.ok) throw new Error(dl && dl.error || 'LOI'); doiTen(dl); }
      catch (e) { noi.innerHTML = '<div class="mvp-trong">Chưa tải được sơ đồ văn phòng. Bấm Làm mới để thử lại.</div>'; return; }
      let cheDo = '3d'; try { cheDo = localStorage.getItem(KHOA_CHE_DO) || '3d'; } catch (e) {}
      if (!coWebGL()) cheDo = 'phang';
      noi.innerHTML = soLieu(dl) + '<div class="mvp-dau"><div class="chuyen" role="tablist"><button type="button" data-c="3d">🧊 3D</button><button type="button" data-c="phang">▦ Sơ đồ phẳng</button></div>' +
        '<input type="search" placeholder="Tìm người hoặc chi nhánh…" aria-label="Tìm người hoặc chi nhánh">' +
        '<button type="button" class="mvp-vao" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span></span></button></div><div class="mvp-than"></div>';
      const nutVao = noi.querySelector('.mvp-vao');
      nutVao.querySelector('span').textContent = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Xem ngang toàn màn hình' : 'Toàn màn hình';
      nutVao.onclick = () => dieuKhien && dieuKhien.mo();
      const than = noi.querySelector('.mvp-than'), tim = noi.querySelector('input'), timRef = { ap: null };
      const veLai = async c => {
        cheDo = c; try { localStorage.setItem(KHOA_CHE_DO, c); } catch (e) {}
        noi.querySelectorAll('.chuyen button').forEach(b => { b.classList.toggle('on', b.dataset.c === c); b.setAttribute('aria-selected', String(b.dataset.c === c)); });
        if (noi._mvpHuy) { noi._mvpHuy(); noi._mvpHuy = null; }
        nutVao.hidden = true;
        if (c === '3d') {
          than.innerHTML = '<div class="mvp-trong">⏳ Đang nạp 3D…</div>';
          try { noi._mvpHuy = await ve3D(than, dl, timRef, ctx); nutVao.hidden = false; if (tim.value) timRef.ap(tim.value); return; }
          catch (e) { if (ctx.toast) ctx.toast('Máy này chưa mở được 3D, đang hiện sơ đồ phẳng.', 'bad'); c = 'phang'; noi.querySelectorAll('.chuyen button').forEach(b => b.classList.toggle('on', b.dataset.c === 'phang')); }
        }
        vePhang(than, dl); if (tim.value) locPhang(than, tim.value);
      };
      noi.querySelectorAll('.chuyen button').forEach(b => b.onclick = () => veLai(b.dataset.c));
      tim.oninput = () => { if (cheDo === '3d' && timRef.ap) timRef.ap(tim.value); else locPhang(than, tim.value); };
      await veLai(cheDo);
    }
  };
})();
