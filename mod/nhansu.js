/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MODULE "NHÂN SỰ & PHÂN CÔNG" — cắm vào vỏ admin.html (19/12/2026, anh Hưng chốt).
   Tài khoản đi theo NGƯỜI, quyền Bảo trì theo PHÂN CÔNG có ngày:
   - Mỗi chi nhánh đúng 1 quản lý (máy chủ + D1 chặn); 1 người quản được nhiều chi nhánh; đổi quản lý = thay thế 1 bước.
   - Quản lý vắng: người trực thay có hạn (chỉ sự cố) hoặc không ai trực → trưởng Vận hành của vùng (chưa có vùng → admin).
   - Tài khoản chi nhánh (quầy, BMBPlayer đóng/mở phòng) GIỮ NGUYÊN, không gắn người, không xoá.
   Quyền: NHANSU.PHANCONG (mặc định admin). Mọi id/lớp CSS bắt đầu bằng "mns".
   Đăng ký window.BMB_MOD.nhansu = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, D = null, TAB = 'cn', LOP = [], TIM = '', HIEN_NGHI = false, LS = null;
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
    TAI_KHOAN_CHI_NHANH: 'Tài khoản chi nhánh / quầy / quản trị dùng chung nên không gắn cho một người. Tạo tài khoản riêng (vai Nghiệp vụ) ở Cài đặt → Tài khoản.',
    TAI_KHOAN_DA_GAN: 'Tài khoản này đã gắn cho nhân viên khác.', DANG_CO_PHAN_CONG: 'Người này đang có phân công. Kết thúc phân công trước rồi mới bỏ gắn tài khoản.',
    NOT_FOUND: 'Không tìm thấy (có thể vừa bị đổi). Tải lại thử.', DA_NGHI: 'Nhân viên này đã nghỉ việc.', CHUA_CO_TAI_KHOAN: 'Nhân viên chưa gắn tài khoản đăng nhập nên chưa giao việc được.',
    KHONG_TU_GIAO: 'Không tự giao việc cho chính mình — nhờ người khác giao.', DA_LA_QUAN_LY: 'Người này đang là quản lý của chi nhánh rồi.',
    DA_CO_QUAN_LY: 'Chi nhánh đã có quản lý.', DA_KET_THUC: 'Phân công này đã kết thúc.', CAN_LY_DO: 'Nhập lý do.', BAD_NGAY: 'Ngày chưa đúng (đến ngày phải sau từ ngày, chưa qua).',
    QUA_DAI: 'Vắng tối đa 31 ngày một lần. Dài hơn thì nên giao quản lý mới.', LA_QUAN_LY: 'Người trực thay phải khác quản lý của chi nhánh.',
    CHUA_CO_QUAN_LY: 'Chi nhánh chưa có quản lý theo người — chỉ đặt được người trực thay.', TRUNG_LICH: 'Trùng với lịch vắng / trực thay đã có của chi nhánh này.',
    CAN_TEN: 'Nhập tên vùng.', BAD_BRANCH: 'Chi nhánh không hợp lệ.', THU_LAI: 'Máy chủ bận, bấm lại giúp mình.', CHUA_HO_TRO: 'Máy chủ chưa có chức năng này (Worker chưa cập nhật).'
  };
  const loiTxt = e => LOI[e && e.message] || ('Lỗi: ' + ((e && e.message) || 'không rõ'));
  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }

  const TT = {   // trạng thái chi nhánh: [màu, chữ, biểu tượng]
    nguoi: ['#15803D', 'Có quản lý', '👤'], co_truc: ['#0D9488', 'Có quản lý · có người trực', '🧭'],
    vang_co_truc: ['#0D9488', 'Quản lý vắng · có người trực', '🧭'], vang_vh: ['#C2610C', 'Quản lý vắng · trưởng Vận hành lo', '🏖️'],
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
    try { D = await goi('ns_tong_quan'); LS = null; ve(); }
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
      ['cn', dem(c => c.canVH), 'Cần trưởng Vận hành / admin lo', dem(c => c.canVH) ? 'do' : ''],
      ['nv', (D.nhanVien || []).filter(n => n.dangLam).length, 'Nhân viên đang làm', '']
    ];
    $('mnsKpi').innerHTML = kpi.map(k => `<button type="button" class="${k[3]}" data-tab="${k[0]}"><b>${k[1]}</b><span>${k[2]}</span></button>`).join('');
    const tabs = [['cn', '🏠 Chi nhánh'], ['nv', '👤 Nhân viên'], ['vung', '🗺️ Vùng'], ['ls', '🕘 Lịch sử']];
    $('mnsTabs').innerHTML = tabs.map(t => `<button type="button" data-tab="${t[0]}" class="${TAB === t[0] ? 'on' : ''}">${t[1]}</button>`).join('') +
      (D.toanChuoi && TAB === 'nv' ? '<button type="button" data-act="nvMoi" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Thêm nhân viên</button>' : '') +
      (D.toanChuoi && TAB === 'vung' ? '<button type="button" data-act="vungMoi" style="background:var(--acc);border-color:var(--acc);color:var(--on-acc)">➕ Thêm vùng</button>' : '') +
      `<input id="mnsTim" placeholder="🔎 Tìm tên, mã, chi nhánh… (gõ không dấu được)" value="${esc($('mnsTim') ? $('mnsTim').value : '')}">`;
    veNoi();
  }
  const khop = s => !TIM || khongDau(s).includes(TIM);

  function veNoi() {
    const noi = $('mnsNoi');
    if (TAB === 'cn') noi.innerHTML = veCN();
    else if (TAB === 'nv') noi.innerHTML = veNV();
    else if (TAB === 'vung') noi.innerHTML = veVung();
    else { noi.innerHTML = '<div class="mns-trong"><div class="big">⏳</div>Đang tải lịch sử…</div>'; veLS(); }
  }

  function veCN() {
    const ds = D.chiNhanh.filter(c => khop(c.ten + ' ' + c.id + ' ' + (c.quanLy ? c.quanLy.hoTen + ' ' + c.quanLy.maNv : '') + ' ' + (c.vung ? c.vung.ten : '')));
    if (!ds.length) return '<div class="mns-trong"><div class="big">🔍</div>Không có chi nhánh khớp.</div>';
    const goiY = D.chiNhanh.every(c => c.trangThai === 'tk_chi_nhanh')
      ? '<div class="mns-goiy">💡 Chưa chi nhánh nào giao quản lý theo người, nên mọi thứ đang chạy y như cũ. Làm lần lượt: (1) tạo tài khoản đăng nhập vai <b>Nghiệp vụ</b> cho từng quản lý ở Cài đặt → Tài khoản; (2) tab <b>Nhân viên</b>: thêm người và gắn tài khoản; (3) quay lại đây bấm <b>Giao quản lý</b>.</div>' : '';
    return goiY + '<div class="mns-luoi">' + ds.map(c => {
      const t = TT[c.trangThai] || TT.tk_chi_nhanh, sua = coCN(c.id);
      const ql = c.quanLy ? `<div class="mns-dong">👤 Quản lý: <b>${esc(c.quanLy.hoTen)}</b> <small>${esc(c.quanLy.maNv)} · từ ${esc(ngayGio(c.quanLy.tuLuc).slice(0, 10))}</small></div>`
        : `<div class="mns-dong">👤 Quản lý: <span class="mns-chip ${c.trangThai === 'trong' ? 'do' : 'xam'}">${c.trangThai.startsWith('trong') ? 'Chưa có — đã kết thúc người trước' : 'Chưa giao theo người'}</span></div>`;
      const tkcn = c.taiKhoanChiNhanh.length ? `<div class="mns-dong">🏪 Tài khoản chi nhánh: ${c.taiKhoanChiNhanh.map(x => `<span class="mns-chip xam">${esc(x.username)}</span>`).join('')}<small>giữ nguyên cho quầy / BMBPlayer</small></div>` : '';
      const truc = c.trucThay.map(x => `<span class="mns-chip ${x.vai === 'vang' ? 'cam' : 'xanh'}">${x.vai === 'vang' ? '🏖️ Vắng' : '🧭 ' + esc(x.hoTen)} ${esc(ngayNgan(x.tuLuc))}–${esc(ngayCuoi(x.denLuc))}${x.dangHieuLuc ? '' : ' (sắp tới)'}${sua ? `<button type="button" data-act="ketThuc" data-id="${x.id}" title="Kết thúc sớm" aria-label="Kết thúc sớm">✕</button>` : ''}</span>`).join('');
      const lo = c.canVH ? `<div class="mns-dong" style="color:var(--bad)">⚠️ Đang do <b style="color:var(--bad)">${c.nguoiLo === 'truong_vh' ? 'trưởng Vận hành ' + esc(c.vung.truongVHTen) : 'admin (chưa gán vùng có trưởng Vận hành)'}</b> nhận tin và xác nhận</div>` : '';
      const vung = `<div class="mns-dong">🗺️ ${c.vung ? `<b>${esc(c.vung.ten)}</b>${c.vung.truongVHTen ? ' · trưởng VH ' + esc(c.vung.truongVHTen) : ' · <span class="mns-chip cam">chưa có trưởng VH</span>'}` : '<span class="mns-chip xam">Chưa gán vùng</span>'}</div>`;
      const nut = !sua ? '' : `<div class="mns-nut">
          <button type="button" class="btn btn-y btn-sm" data-act="giao" data-cn="${esc(c.id)}">${c.quanLy ? '🔁 Đổi quản lý' : '👤 Giao quản lý'}</button>
          ${c.quanLy || c.trangThai.startsWith('trong') ? `<button type="button" class="btn btn-ghost btn-sm" data-act="vang" data-cn="${esc(c.id)}">🧭 Vắng / trực thay</button>` : ''}
          ${c.quanLy ? `<button type="button" class="btn btn-ghost btn-sm" data-act="ketThuc" data-id="${c.quanLy.id}" data-ql="1">⏹ Kết thúc quản lý</button>` : ''}</div>`;
      return `<article class="mns-the" style="--m:${t[0]}"><h4>${esc(c.ten)} <span class="mns-nhan">${t[2]} ${esc(t[1])}</span></h4>${ql}${truc ? '<div class="mns-dong">' + truc + '</div>' : ''}${lo}${tkcn}${vung}${nut}</article>`;
    }).join('') + '</div>';
  }

  function veNV() {
    const ds = (D.nhanVien || []).filter(n => (HIEN_NGHI || n.dangLam) && khop(n.hoTen + ' ' + n.ma + ' ' + n.username + ' ' + n.maMis + ' ' + n.quanLy.map(tenCN).join(' ')));
    const loc = `<label style="display:inline-flex;gap:6px;align-items:center;margin-bottom:10px;font-size:13px"><input type="checkbox" id="mnsHienNghi" ${HIEN_NGHI ? 'checked' : ''}> Hiện cả người đã nghỉ</label>`;
    if (!ds.length) return loc + `<div class="mns-trong"><div class="big">👤</div>${(D.nhanVien || []).length ? 'Không có nhân viên khớp.' : 'Chưa có nhân viên nào.' + (D.toanChuoi ? '<br><br><button type="button" class="btn btn-y btn-sm" data-act="nvMoi">➕ Thêm nhân viên đầu tiên</button>' : '')}</div>`;
    return loc + `<div class="tblwrap"><table class="mns-bang"><thead><tr><th>Mã</th><th>Họ tên</th><th>Tài khoản</th><th>Đang phụ trách</th><th>Mã MIS</th><th></th></tr></thead><tbody>` +
      ds.map(n => `<tr class="${n.dangLam ? '' : 'nghi'}"><td><b>${esc(n.ma)}</b></td><td>${esc(n.hoTen)}${n.dangLam ? '' : `<br><span class="mns-chip do">Đã nghỉ ${esc(ngayGio(n.nghiLuc).slice(0, 10))}</span>`}${n.ghiChu ? `<br><small style="color:var(--txt-mute)">${esc(n.ghiChu)}</small>` : ''}</td>
        <td>${n.username ? `<span class="mns-chip">${esc(n.username)}</span>${n.taiKhoanHoatDong ? '' : '<span class="mns-chip do">đã khoá</span>'}` : '<span class="mns-chip cam">chưa gắn</span>'}</td>
        <td>${n.quanLy.map(id => `<span class="mns-chip xanh">👤 ${esc(tenCN(id))}</span>`).join('')}${n.trucThay.map(id => `<span class="mns-chip">🧭 ${esc(tenCN(id))}</span>`).join('')}${n.truongVung.map(v => `<span class="mns-chip cam">🗺️ trưởng ${esc(((D.vung || []).find(x => x.ma === v) || {}).ten || v)}</span>`).join('')}</td>
        <td>${esc(n.maMis)}</td>
        <td style="white-space:nowrap">${D.toanChuoi && n.dangLam ? `<button type="button" class="btn btn-ghost btn-sm" data-act="nvSua" data-ma="${esc(n.ma)}">✏️ Sửa</button> <button type="button" class="btn btn-bad btn-sm" data-act="nvNghi" data-ma="${esc(n.ma)}">🚪 Nghỉ việc</button>` : ''}</td></tr>`).join('') +
      '</tbody></table></div>';
  }

  function veVung() {
    const ds = (D.vung || []).filter(v => khop(v.ten + ' ' + v.ma + ' ' + v.truongVHTen + ' ' + v.chiNhanh.map(tenCN).join(' ')));
    const chua = D.chiNhanh.filter(c => !c.vung).length;
    const goiY = `<div class="mns-goiy">🗺️ Vùng dùng để biết <b>trưởng Vận hành</b> nào lo chi nhánh khi quản lý vắng mà không ai trực, hoặc chi nhánh tạm chưa có quản lý. ${chua ? '<b>' + chua + '</b> chi nhánh chưa gán vùng → lúc đó tin về admin.' : 'Mọi chi nhánh đã có vùng.'}</div>`;
    if (!ds.length) return goiY + `<div class="mns-trong"><div class="big">🗺️</div>${(D.vung || []).length ? 'Không có vùng khớp.' : 'Chưa có vùng nào (chờ BMB gửi danh sách vùng).'}</div>`;
    return goiY + '<div class="mns-luoi">' + ds.map((v, i) => `<article class="mns-the" style="--m:${['#7C3AED', '#0D9488', '#DB2777', '#2563EB', '#C2610C'][i % 5]}">
      <h4>${esc(v.ten)} <span class="mns-nhan">${esc(v.ma)}</span></h4>
      <div class="mns-dong">🧑‍💼 Trưởng Vận hành: ${v.truongVHTen ? '<b>' + esc(v.truongVHTen) + '</b>' : '<span class="mns-chip cam">chưa có</span>'}</div>
      <div class="mns-dong">🏠 ${v.chiNhanh.length ? v.chiNhanh.map(id => `<span class="mns-chip">${esc(tenCN(id))}</span>`).join('') : '<span class="mns-chip xam">chưa có chi nhánh</span>'}</div>
      ${D.toanChuoi ? `<div class="mns-nut"><button type="button" class="btn btn-ghost btn-sm" data-act="vungSua" data-ma="${esc(v.ma)}">✏️ Sửa vùng</button></div>` : ''}</article>`).join('') + '</div>';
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
    d.addEventListener('input', e => { const o = e.target.closest('[data-loc]'); if (o) locDS(d, o); });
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
  function dsNV(id, loai, boMa) {
    const ds = (D.nhanVien || []).filter(n => n.dangLam && n.username && n.username !== D.toi && !(boMa || []).includes(n.ma));
    if (!ds.length) return '<div class="mns-bao">Chưa có nhân viên nào đang làm và đã gắn tài khoản. Vào tab <b>Nhân viên</b> để thêm trước.</div>';
    return `<input data-loc="${id}" placeholder="🔎 Gõ tên hoặc mã để lọc">
      <div class="mns-ds" id="${id}" style="margin-top:6px">${ds.map(n => `<label><input type="radio" name="${loai}" value="${esc(n.ma)}"> ${esc(n.hoTen)} <small>${esc(n.ma)} · ${esc(n.username)}${n.quanLy.length ? ' · đang quản ' + n.quanLy.map(tenCN).map(esc).join(', ') : ''}</small></label>`).join('')}</div>`;
  }
  const giaTriRadio = (d, ten) => { const x = d.querySelector('input[name="' + ten + '"]:checked'); return x ? x.value : ''; };
  async function chay(nut, fn) {
    if (nut.disabled) return;
    nut.disabled = true;
    try { await fn(); } catch (e) { C.toast(loiTxt(e), 'bad'); } finally { nut.disabled = false; }
  }

  /* ───────── giao quản lý ───────── */
  function moGiao(cnId) {
    const c = D.chiNhanh.find(x => x.id === cnId);
    const d = moLop((c.quanLy ? '🔁 Đổi quản lý · ' : '👤 Giao quản lý · ') + c.ten, `
      ${c.quanLy ? `<div class="mns-bao">Đang do <b>${esc(c.quanLy.hoTen)}</b> quản lý. Mỗi chi nhánh chỉ có 1 quản lý: giao người mới thì người cũ <b>kết thúc cùng lúc</b> (phiếu thanh toán dở người cũ vẫn tự bổ sung được).</div>` : ''}
      <label>Chọn người quản lý</label>${dsNV('mnsDsGiao', 'mnsNv', c.quanLy ? [c.quanLy.maNv] : [])}
      <label for="mnsLyDo">Ghi chú (không bắt buộc)</label><input id="mnsLyDo" maxlength="200" placeholder="vd: Nhận chi nhánh từ ngày 20/12">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuGiao">Giao quản lý</button></div>`);
    d.querySelector('#mnsLuuGiao').onclick = e => chay(e.currentTarget, async () => {
      const maNv = giaTriRadio(d, 'mnsNv');
      if (!maNv) return C.toast('Chọn một người trước đã nhé.', 'bad');
      const body = { chiNhanhId: cnId, maNv, lyDo: d.querySelector('#mnsLyDo').value };
      let j;
      try { j = await goi('ns_giao_ql', body); }
      catch (err) {
        if (err.message !== 'DA_CO_QUAN_LY') throw err;
        const cu = err.j.quanLy || {}, moi = nvCua(maNv) || {};
        if (!confirm('Chi nhánh ' + c.ten + ' đang do ' + (cu.hoTen || 'người khác') + ' quản lý.\n\nThay ' + (cu.hoTen || 'người đó') + ' bằng ' + (moi.hoTen || maNv) + '?\nNgười cũ kết thúc ngay lúc này.')) return;
        j = await goi('ns_giao_ql', Object.assign(body, { thayThe: true }));
      }
      dongLop();
      C.toast('Đã giao ' + c.ten + ' cho ' + ((nvCua(maNv) || {}).hoTen || maNv) + '.', 'ok');
      if (j.quyenTTCu && j.quyenTTCu.length) setTimeout(() => C.toast('Người cũ còn ' + j.quyenTTCu.length + ' quyền Thanh toán ở chi nhánh này — đã nhắn kế toán trưởng điều chỉnh.', 'ok'), 1800);
      await tai();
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
        ${c.quanLy ? `<label><input type="radio" name="mnsKieu" value="vh"> 🏖️ Không ai trực — ${coVH ? 'trưởng VH ' + esc(c.vung.truongVHTen) : 'admin (chưa có trưởng VH)'} lo</label>` : ''}</div>
      <div id="mnsKhungTruc"><label>Người trực thay</label>${dsNV('mnsDsTruc', 'mnsTruc', c.quanLy ? [c.quanLy.maNv] : [])}</div>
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
      ${laQL ? '<div class="mns-bao">Kết thúc mà chưa giao người mới thì chi nhánh <b>tạm không có quản lý</b>: trưởng Vận hành của vùng (chưa có vùng → admin) nhận tin và xác nhận. Muốn chuyển thẳng sang người mới thì dùng <b>Đổi quản lý</b>.</div>' : ''}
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
    const vaiTen = { nghiepvu: 'Nghiệp vụ', giamsat: 'Giám sát', kythuat: 'Kỹ thuật', kythuat_mang: 'Kỹ thuật mạng' };
    const d = moLop(n ? '✏️ Sửa nhân viên ' + n.ma : '➕ Thêm nhân viên', `
      ${n ? `<div class="mns-goiy">Mã <b>${esc(n.ma)}</b> giữ cố định, không đổi, không cấp lại cho người khác.</div>` : '<div class="mns-goiy">Mã nhân viên (NV0001…) do máy tự cấp, không gắn chi nhánh. Chỉ lưu họ tên, mã MIS, ghi chú — không nhập SĐT/CCCD ở đây.</div>'}
      <label for="mnsHoTen">Họ tên <span style="color:var(--bad)">*</span></label><input id="mnsHoTen" maxlength="80" value="${esc(n ? n.hoTen : '')}">
      <label for="mnsTk">Tài khoản đăng nhập</label>
      <select id="mnsTk"><option value="">— Chưa gắn —</option>${n && n.username ? `<option value="${esc(n.username)}" selected>${esc(n.username)} (đang gắn)</option>` : ''}${tks.map(t => `<option value="${esc(t.username)}">${esc(t.username)} · ${esc(t.hoTen || '')} · ${esc(vaiTen[t.vaiTro] || t.vaiTro)}</option>`).join('')}</select>
      <small style="color:var(--txt-mute);display:block;margin-top:4px">Tạo tài khoản vai <b>Nghiệp vụ</b> ở Cài đặt → Tài khoản trước. Tài khoản chi nhánh / quầy / quản trị không gắn được.</small>
      <label for="mnsMis">Mã nhân viên bên MIS (nếu có)</label><input id="mnsMis" maxlength="30" value="${esc(n ? n.maMis : '')}">
      <label for="mnsGhiChu">Ghi chú</label><input id="mnsGhiChu" maxlength="200" value="${esc(n ? n.ghiChu : '')}" placeholder="vd: Quản lý vùng Thủ Đức">
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-y" id="mnsLuuNV">${n ? 'Lưu' : 'Thêm'}</button></div>`);
    d.querySelector('#mnsLuuNV').onclick = e => chay(e.currentTarget, async () => {
      const hoTen = d.querySelector('#mnsHoTen').value.trim();
      if (!hoTen) return C.toast('Nhập họ tên.', 'bad');
      const j = await goi('ns_nv_luu', { ma: n ? n.ma : '', hoTen, username: d.querySelector('#mnsTk').value, maMis: d.querySelector('#mnsMis').value, ghiChu: d.querySelector('#mnsGhiChu').value });
      dongLop(); C.toast((n ? 'Đã lưu ' : 'Đã thêm ') + j.ma + '.', 'ok'); await tai();
    });
  }
  function moNghi(ma) {
    const n = nvCua(ma);
    const d = moLop('🚪 Nghỉ việc · ' + n.hoTen, `
      <div class="mns-bao">Mọi phân công của <b>${esc(n.hoTen)}</b> kết thúc ngay${n.truongVung.length ? ', bỏ vị trí trưởng vùng' : ''}. Tên vẫn giữ trong lịch sử. ${n.quanLy.length ? 'Chi nhánh đang quản (' + n.quanLy.map(tenCN).map(esc).join(', ') + ') sẽ tạm không có quản lý → nhớ giao người mới.' : ''}</div>
      <label for="mnsLyDoN">Lý do <span style="color:var(--bad)">*</span></label><input id="mnsLyDoN" maxlength="200" placeholder="vd: Thôi việc từ 20/12">
      ${n.username ? `<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="mnsKhoa" checked> Khoá đăng nhập tài khoản <b>${esc(n.username)}</b> + gỡ Telegram (mở lại được ở Tài khoản)</label>` : ''}
      <div class="mns-cuoi"><button type="button" class="btn btn-ghost" data-dong>Huỷ</button><button type="button" class="btn btn-bad" id="mnsLuuNghi">Xác nhận nghỉ việc</button></div>`);
    d.querySelector('#mnsLuuNghi').onclick = e => chay(e.currentTarget, async () => {
      const lyDo = d.querySelector('#mnsLyDoN').value.trim();
      if (!lyDo) return C.toast('Nhập lý do.', 'bad');
      const k = d.querySelector('#mnsKhoa');
      const j = await goi('ns_nv_nghi', { ma, lyDo, khoaTaiKhoan: k ? k.checked : false });
      dongLop();
      C.toast('Đã ghi nhận nghỉ việc' + (j.khoaTaiKhoan ? ', đã khoá tài khoản' : '') + '.', 'ok');
      if (j.phieuDo && j.phieuDo.length) setTimeout(() => C.toast('Còn ' + j.phieuDo.length + ' phiếu thanh toán dở (' + j.phieuDo.map(p => p.ma).join(', ') + ') — đã nhắn kế toán trưởng.', 'ok'), 1800);
      await tai();
    });
  }

  /* ───────── vùng ───────── */
  function moVung(ma) {
    const v = ma ? (D.vung || []).find(x => x.ma === ma) : null;
    const vungCua = id => { const x = (D.vung || []).find(y => y.chiNhanh.includes(id)); return x && (!v || x.ma !== v.ma) ? x.ten : ''; };
    const nvs = (D.nhanVien || []).filter(n => n.dangLam && n.username && n.username !== D.toi);
    const d = moLop(v ? '✏️ Sửa ' + v.ten : '➕ Thêm vùng', `
      <label for="mnsTenV">Tên vùng <span style="color:var(--bad)">*</span></label><input id="mnsTenV" maxlength="60" value="${esc(v ? v.ten : '')}" placeholder="vd: Vùng TP.HCM 1">
      <label for="mnsTVH">Trưởng Vận hành</label>
      <select id="mnsTVH"><option value="">— Chưa có —</option>${nvs.map(n => `<option value="${esc(n.ma)}" ${v && v.truongVH === n.ma ? 'selected' : ''}>${esc(n.hoTen)} · ${esc(n.ma)}</option>`).join('')}</select>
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

  /* ───────── bấm ───────── */
  function bam(e) {
    const t = e.target.closest('[data-tab],[data-act]');
    if (!t || !K.contains(t)) return;
    if (t.dataset.tab) { TAB = t.dataset.tab; ve(); return; }
    const a = t.dataset.act;
    if (a === 'giao') moGiao(t.dataset.cn);
    else if (a === 'vang') moVang(t.dataset.cn);
    else if (a === 'ketThuc') moKetThuc(Number(t.dataset.id), !!t.dataset.ql);
    else if (a === 'nvMoi') moNV('');
    else if (a === 'nvSua') moNV(t.dataset.ma);
    else if (a === 'nvNghi') moNghi(t.dataset.ma);
    else if (a === 'vungMoi') moVung('');
    else if (a === 'vungSua') moVung(t.dataset.ma);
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
