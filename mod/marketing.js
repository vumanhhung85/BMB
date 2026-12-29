/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MODULE "MARKETING" — cắm vào vỏ admin.html (23/12/2026). Phòng Marketing BOOM MUSICBOX quản lý:
   chương trình khuyến mãi / trò chơi (đợt 1: vòng quay "Xoay lộc đón Tết 2027"), kho mã voucher iPOS (nhập Excel/CSV
   theo ô), báo cáo + xuất Excel, đối soát file iPOS mã đã dùng, banner trang chủ, phân quyền trong phòng.
   Quyền MARKETING.* (XEM, SOAN, BAT_TAT, KHO_MA, DOISOAT, BAOCAO, XUAT, PHAN_QUYEN) — giao diện chỉ hiện phần có quyền;
   máy chủ kiểm lại mọi thao tác. Mọi id/lớp CSS bắt đầu bằng "mmk".
   Đăng ký window.BMB_MOD.marketing = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, D = null, TAB = '', CT = '', LOP = [];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const homNay = (cong = 0) => { const d = new Date(Date.now() + cong * 864e5); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const ngayGio = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : ''; };
  const ngay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const so = n => Number(n || 0).toLocaleString('vi-VN');
  const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

  const LOI = {
    FORBIDDEN: 'Tài khoản này không có quyền làm việc này.', KHONG_TIM_THAY: 'Không tìm thấy (có thể vừa bị đổi). Tải lại thử.',
    CAN_TEN: 'Nhập tên chương trình.', SLUG_SAI: 'Đường dẫn chỉ gồm chữ không dấu, số và dấu gạch.', SLUG_TRUNG: 'Đường dẫn này đã có chương trình khác dùng.',
    NGAY_SAI: 'Ngày giờ chưa đúng.', DEN_TRUOC_TU: 'Ngày kết thúc phải sau ngày bắt đầu.', GIO_SAI: 'Giờ quay chưa đúng (chọn cả giờ bắt đầu và giờ kết thúc, khác nhau).',
    CAN_CHI_NHANH: 'Chọn ít nhất 1 chi nhánh.', BAD_BRANCH: 'Có chi nhánh không còn trong hệ thống.', LUOT_SAI: 'Số lượt chưa đúng.', HAN_SAI: 'Hạn dùng 0–365 ngày.',
    CAN_IT_NHAT_2_O: 'Vòng quay cần ít nhất 2 ô.', QUA_NHIEU_O: 'Tối đa 16 ô.', TRUNG_MA_O: 'Hai ô trùng mã ô.', CAN_TEN_O: 'Ô nào cũng cần tên.',
    TY_LE_SAI: 'Tỉ lệ phải là số từ 0 trở lên.', TRAN_SAI: 'Giới hạn chi nhánh/ngày phải là số nguyên từ 0.', CAN_O_LOI_CHUC: 'Cần ít nhất 1 ô lời chúc đang bật (nơi lượt quay rơi về khi hết mã).',
    TY_LE_TAT_CA_0: 'Cần ít nhất 1 ô có tỉ lệ lớn hơn 0.', DANG_CHAY_TAM_DUNG_TRUOC: 'Chương trình đang chạy: muốn đổi ô, tỉ lệ, lượt, giờ, phạm vi… hãy Tạm dừng trước rồi sửa.',
    DA_KET_THUC: 'Chương trình đã kết thúc, không sửa được.', CHUYEN_TRANG_THAI_SAI: 'Không chuyển được sang trạng thái này.', DA_QUA_NGAY_KET_THUC: 'Đã qua ngày kết thúc. Sửa ngày kết thúc trước khi bật.',
    KHONG_CO_O: 'Không thấy ô này.', O_KHONG_CAN_MA: 'Ô lời chúc không cần mã.', FILE_TRONG: 'File không có dòng nào.', QUA_NHIEU_DONG: 'File quá 20.000 dòng, chia nhỏ ra giúp mình.',
    KHONG_CO_MA_HOP_LE: 'Không có mã nào hợp lệ để nhập.', CAN_MA: 'Nhập mã cần tra.', KHONG_CO_MA: 'Không thấy mã này (hoặc mã không thuộc chi nhánh của bạn).',
    CAN_LY_DO: 'Nhập lý do (ít nhất 3 ký tự).', KHONG_HUY_DUOC: 'Mã đã dùng hoặc đã hủy rồi.', LINK_SAI: 'Đường dẫn phải bắt đầu bằng https://', CAN_LINK: 'Bật banner thì cần đường dẫn.',
    ANH_SAI_DINH_DANG: 'Ảnh phải là JPG, PNG hoặc WEBP.', ANH_QUA_LON: 'Ảnh quá lớn.', KHONG_TU_CAP: 'Không tự cấp quyền cho chính mình.', KHONG_TU_THU: 'Không tự thu quyền của chính mình.',
    QUYEN_KHONG_HOP_LE: 'Chỉ cấp được quyền Marketing.', KHONG_CO_TAI_KHOAN: 'Tài khoản không hợp lệ (tài khoản chi nhánh/quầy không cấp được).',
    MENU_THIEU_TRANG: 'Bản tải lên bị thiếu trang, tải lại giúp mình.', MENU_QUA_TRANG: 'Mỗi chi nhánh tối đa 40 trang menu.', PDF_HONG: 'Không mở được file PDF (file hỏng hoặc có mật khẩu).',
    THU_LAI: 'Máy chủ bận, bấm lại giúp mình.', CHUA_HO_TRO: 'Máy chủ chưa có chức năng này (Worker chưa cập nhật bản mới).'
  };
  const loiTxt = e => LOI[e && e.message] || ('Lỗi: ' + ((e && e.message) || 'không rõ'));
  /* ─── Ô chọn có tìm kiếm (quy tắc chung 23/12/2026: ô chọn nhiều mục phải tìm được) ───
     Giữ <input type=hidden id=…> mang giá trị nên code đọc $(id).value như <select> cũ. */
  function oChon(id, ds, giaTri, o) {
    o = o || {};
    const hien = (ds.find(x => x.v === giaTri) || {}).t || o.trong || '— chọn —';
    return `<div class="mmk-oc" data-oc="${id}"><input type="hidden" id="${id}" value="${esc(giaTri || '')}">
      <button type="button" class="mmk-oc-nut" aria-haspopup="listbox"><span>${esc(hien)}</span></button>
      <div class="mmk-oc-bang" hidden><input type="search" placeholder="${esc(o.goiY || 'Gõ để tìm…')}" aria-label="Tìm">
      <div class="mmk-oc-ds" role="listbox"></div><div class="mmk-oc-trong" hidden>Không thấy mục nào</div></div></div>`;
  }
  function ganOChon(id, ds, doi, o) {
    o = o || {};
    const goc = document.querySelector('[data-oc="' + id + '"]'); if (!goc) return;
    const an = goc.querySelector('input[type=hidden]'), nut = goc.querySelector('.mmk-oc-nut'), bang = goc.querySelector('.mmk-oc-bang'),
      tim = bang.querySelector('input'), dsEl = bang.querySelector('.mmk-oc-ds'), trong = bang.querySelector('.mmk-oc-trong');
    const tatCa = (o.trong != null ? [{ v: '', t: o.trong }] : []).concat(ds);
    const ve = () => {
      const k = khongDau(tim.value.trim());
      const loc = tatCa.filter(x => !k || khongDau(x.t + ' ' + (x.phu || '') + ' ' + x.v).includes(k));
      dsEl.innerHTML = loc.slice(0, 300).map((x, i) => `<button type="button" data-v="${esc(x.v)}" class="${x.v === an.value ? 'chon' : ''} ${i === 0 && k ? 'tro' : ''}">${esc(x.t)}${x.phu ? '<small>' + esc(x.phu) + '</small>' : ''}</button>`).join('');
      trong.hidden = !!loc.length;
    };
    const dong = () => { bang.hidden = true; goc.classList.remove('mo'); };
    const chon = v => { an.value = v; nut.firstElementChild.textContent = (tatCa.find(x => x.v === v) || {}).t || ''; dong(); doi && doi(v); };
    nut.onclick = e => { e.stopPropagation(); if (!bang.hidden) return dong(); document.querySelectorAll('.mmk-oc.mo').forEach(x => { x.classList.remove('mo'); x.querySelector('.mmk-oc-bang').hidden = true; });
      bang.hidden = false; goc.classList.add('mo'); tim.value = ''; ve(); setTimeout(() => tim.focus(), 0); };
    tim.oninput = ve;
    tim.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = dsEl.querySelector('button'); if (b) chon(b.dataset.v); } else if (e.key === 'Escape') { e.stopPropagation(); dong(); nut.focus(); } };
    dsEl.onclick = e => { const b = e.target.closest('button[data-v]'); if (b) chon(b.dataset.v); };
    bang.onclick = e => e.stopPropagation();
  }
  document.addEventListener('click', () => document.querySelectorAll('.mmk-oc.mo').forEach(x => { x.classList.remove('mo'); x.querySelector('.mmk-oc-bang').hidden = true; }));
  /* Danh sách dài: ô tìm + khung cuộn. Mỗi mục có data-k (chữ không dấu để lọc). */
  function dsDai(items, o) {
    o = o || {};
    const coTim = items.length > (o.nguong || 6);
    return `<div class="mmk-dsw">${coTim ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="search" class="mmk-loc" placeholder="${esc(o.goiY || 'Tìm trong danh sách…')}"><span class="mmk-dem-loc">${so(items.length)} mục</span></div>` : ''}
      <div class="${o.lop || 'mmk-ls'} mmk-cuon-dai">${items.join('')}</div></div>`;
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t.classList || !t.classList.contains('mmk-loc')) return;
    const k = khongDau(t.value.trim()), w = t.closest('.mmk-dsw'); let n = 0;
    w.querySelectorAll('[data-k]').forEach(x => { const ok = !k || x.dataset.k.includes(k); x.style.display = ok ? '' : 'none'; if (ok) n++; });
    const d = w.querySelector('.mmk-dem-loc'); if (d) d.textContent = (k ? so(n) + ' / ' : '') + so(w.querySelectorAll('[data-k]').length) + ' mục';
  });
  const dk = t => esc(khongDau(String(t).replace(/<[^>]+>/g, ' ')));
  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  const coQ = q => C.coQ(q);
  const TT_MAU = { nhap: ['#7C6A99', 'Nháp', '📝'], dang_chay: ['#15803D', 'Đang chạy', '🟢'], tam_dung: ['#C2610C', 'Tạm dừng', '⏸️'], ket_thuc: ['#6B7280', 'Kết thúc', '🏁'] };
  const MA_TT = { chua_cap: 'Chưa cấp', da_cap: 'Đã cấp', da_dung: 'Đã dùng', het_han: 'Hết hạn', huy: 'Hủy' };
  const MAU_TET = [
    ['O01', 'Lộc về may mắn', 'Lộc về may mắn', 'Chúc bạn năm mới an khang thịnh vượng', 'loi_chuc'],
    ['O02', 'Lộc về đúng nhịp', 'Lộc về đúng nhịp', 'Chúc bạn năm mới an khang thịnh vượng', 'loi_chuc'],
    ['O03', 'Tặng 2 xu gắp gấu', 'Tặng 2 xu gắp gấu', 'Tặng luôn khi quay trúng', 'voucher'],
    ['O04', 'Giảm 10K', 'Giảm 10K', 'Hóa đơn từ 70.000đ', 'voucher'],
    ['O05', 'Giảm 40K', 'Giảm 40K', 'Hóa đơn từ 180.000đ', 'voucher'],
    ['O06', 'Giảm 20K', 'Giảm 20K', 'Hóa đơn từ 125.000đ', 'voucher'],
    ['O07', 'Tặng 1 nước ngọt', 'Tặng 1 nước ngọt bất kỳ', 'Áp dụng mã nước 15.000đ', 'voucher'],
    ['O08', 'Tặng 10 xu gắp gấu', 'Tặng 10 xu gắp gấu', 'Hóa đơn từ 300.000đ', 'voucher'],
    ['O09', 'Giảm 10%', 'Giảm 10%', 'Tặng luôn khi quay trúng', 'voucher']
  ];

  const CSS = `
.mmk{animation:mmkLen .35s both}
@keyframes mmkLen{from{opacity:0;transform:translateY(8px)}}
.mmk-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#FFF7E0;background:radial-gradient(circle at 85% 10%,rgba(255,206,92,.35),transparent 40%),linear-gradient(120deg,#7A0E1F 0%,#B3122C 50%,#E0582A 100%);box-shadow:var(--shadow)}
.mmk-hero::before{content:"";position:absolute;inset:-50%;background:conic-gradient(from 0deg,transparent,rgba(255,215,120,.28),transparent 25%);animation:mmkXoay 12s linear infinite;pointer-events:none}
.mmk-hero::after{content:"🧧";position:absolute;right:16px;top:4px;font-size:64px;opacity:.28;animation:mmkNay 4s ease-in-out infinite}
@keyframes mmkXoay{to{transform:rotate(360deg)}}
@keyframes mmkNay{50%{transform:translateY(-6px) rotate(-5deg)}}
.mmk-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#FFE2A0}
.mmk-hero p{position:relative;margin:0;opacity:.92;font-size:13.5px;max-width:760px}
.mmk-kpi{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:14px}
.mmk-kpi>div{background:rgba(255,255,255,.13);border:1px solid rgba(255,226,160,.35);border-radius:14px;padding:10px 12px}
.mmk-kpi b{display:block;font:800 24px/1 'Baloo 2',sans-serif;color:#FFE7A8}.mmk-kpi span{font-size:12px;opacity:.95}
.mmk-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.mmk-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer;transition:all .15s}
.mmk-tabs button.on{background:#B3122C;color:#FFF3D6;border-color:#B3122C;box-shadow:0 6px 16px -8px #B3122C}
.mmk-chon-ct{display:flex;justify-content:flex-end;margin:-4px 0 12px}.mmk-chon-ct .mmk-oc{width:min(360px,100%)}
.mmk-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px}
.mmk-the{position:relative;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px;box-shadow:var(--shadow-sm);border-top:5px solid var(--m,#B3122C);animation:mmkLen .3s both;min-width:0}
.mmk-the h4{margin:0 0 6px;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mmk-nhan{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#7C6A99);border-radius:999px;padding:2px 9px}
.mmk-dong{display:flex;gap:6px;align-items:baseline;font-size:13.5px;margin:4px 0;color:var(--txt-dim);flex-wrap:wrap}
.mmk-dong b{color:var(--txt)}
.mmk-thanh{height:8px;border-radius:99px;background:var(--hover);overflow:hidden;margin:6px 0 2px}
.mmk-thanh i{display:block;height:100%;background:linear-gradient(90deg,#E0A526,#B3122C);border-radius:99px;transition:width .6s}
.mmk-nut{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.mmk-trong{text-align:center;padding:36px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mmk-trong .big{font-size:42px;animation:mmkNay 3s ease-in-out infinite}
.mmk-goiy{background:var(--info-bg);color:var(--info);border-radius:12px;padding:9px 12px;font-size:13px;margin-bottom:12px}
.mmk-canh{background:var(--warn-bg);color:var(--warn);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mmk-bang{width:100%;border-collapse:collapse;font-size:13px;background:var(--surface);border-radius:14px;overflow:hidden}
.mmk-bang th,.mmk-bang td{padding:8px 10px;border-bottom:1px solid var(--line-soft);text-align:left;vertical-align:middle}
.mmk-bang th{background:var(--sel);font-weight:800;white-space:nowrap}
.mmk-bang td.so,.mmk-bang th.so{text-align:right;font-variant-numeric:tabular-nums}
.mmk-cuon{overflow-x:auto;border-radius:14px;border:1px solid var(--line-soft);margin:8px 0}
.mmk-o{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:22px;border-radius:7px;font-weight:800;font-size:11.5px;color:#7A0E1F;background:#F7E3B5;border:1px solid #E0A526}
.mmk-o.do{background:#9E1328;color:#FFE7A8;border-color:#7A0E1F}
.mmk-chip{display:inline-flex;align-items:center;gap:4px;background:var(--sel);color:var(--txt);border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700;margin:2px 3px 2px 0}
.mmk-chip button{all:unset;cursor:pointer;font-weight:900;padding:0 2px;opacity:.7}.mmk-chip button:hover{opacity:1}
.mmk-o-sua{display:grid;gap:8px}
.mmk-o-dong{display:grid;grid-template-columns:62px 1fr 1fr;gap:6px;align-items:center;background:var(--surface);border:1px solid var(--line-soft);border-left:6px solid var(--m,#E0A526);border-radius:12px;padding:8px}
.mmk-o-dong .day{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;align-items:center}
.mmk-o-dong input,.mmk-o-dong select{width:100%;min-width:0}
.mmk-o-dong .nho{font-size:11px;color:var(--txt-mute);display:block;margin-bottom:2px}
.mmk-cot{display:flex;align-items:flex-end;gap:4px;height:150px;padding:10px 6px 0;background:var(--surface);border:1px solid var(--line-soft);border-radius:14px;overflow-x:auto}
.mmk-cot>div{flex:1 0 18px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-width:18px;height:100%}
.mmk-cot i{display:block;width:70%;border-radius:6px 6px 0 0;background:linear-gradient(180deg,#F3B23A,#B3122C);min-height:2px;transition:height .6s}
.mmk-cot small{font-size:10px;color:var(--txt-mute);margin-top:3px;white-space:nowrap}
.mmk-o-kq{display:grid;grid-template-columns:52px 1fr 70px;gap:8px;align-items:center;margin:6px 0;font-size:13px}
.mmk-tile{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:10px 0}
.mmk-tile>div{background:var(--surface);border:1px solid var(--line-soft);border-radius:14px;padding:10px 12px}
.mmk-tile b{display:block;font:800 22px/1.1 'Baloo 2',sans-serif;color:#B3122C}.mmk-tile span{font-size:12px;color:var(--txt-mute)}
.mmk-tile .xau b{color:var(--bad)}
.mmk-bn{position:relative;overflow:hidden;border-radius:18px;padding:16px 18px;color:#FFF3D6;background:linear-gradient(115deg,#7A0E1F,#C2162F 55%,#E8892B);display:flex;gap:14px;align-items:center;min-height:96px}
.mmk-bn img{width:86px;height:86px;object-fit:cover;border-radius:14px;flex:none;border:2px solid #F3C15B}
.mmk-bn b{display:block;font:800 19px/1.2 'Baloo 2',sans-serif;color:#FFE2A0}
.mmk-bn .n{margin-left:auto;background:linear-gradient(180deg,#FFE7A8,#E0A526);color:#7A0E1F;font-weight:800;border-radius:999px;padding:8px 14px;white-space:nowrap}
.mmk-ls{display:grid;gap:8px}
.mmk-ls>div{background:var(--surface);border:1px solid var(--line-soft);border-radius:14px;padding:10px 12px;font-size:13px;border-left:5px solid #E0A526;overflow-wrap:anywhere}
.mmk-lop{position:fixed;inset:0;z-index:180;background:var(--overlay);display:flex;align-items:flex-end;justify-content:center;animation:mmkMo .18s both}
@keyframes mmkMo{from{opacity:0}}
.mmk-tam{width:min(760px,100%);max-height:94vh;overflow:auto;background:var(--bg);border-radius:22px 22px 0 0;box-shadow:0 -20px 60px -20px rgba(0,0,0,.5);animation:mmkKeo .25s both}
@media(min-width:900px){.mmk-lop{align-items:center}.mmk-tam{border-radius:22px;max-height:90vh}}
@keyframes mmkKeo{from{transform:translateY(50px);opacity:0}}
.mmk-dau{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:12px 16px;background:linear-gradient(90deg,#7A0E1F,#B3122C);color:#FFE7A8}
.mmk-dau h3{margin:0;font:800 17px/1.2 'Baloo 2',sans-serif;flex:1;min-width:0}
.mmk-dau button{all:unset;cursor:pointer;font-size:22px;padding:0 6px}
.mmk-than{padding:14px 16px 18px;display:grid;gap:10px}
.mmk-than label{font-weight:700;font-size:13px;display:grid;gap:4px}
.mmk-hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.mmk-than input[type=text],.mmk-than input[type=number],.mmk-than input[type=datetime-local],.mmk-than input[type=date],.mmk-than select,.mmk-than textarea{width:100%;min-width:0}
.mmk-chon-cn{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:4px;max-height:220px;overflow:auto;background:var(--surface);border:1px solid var(--line-soft);border-radius:12px;padding:8px}
.mmk-chon-cn label{font-weight:500;display:flex;gap:6px;align-items:center}
.mmk-cuoi{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;background:var(--bg);border-top:1px solid var(--line-soft);flex-wrap:wrap}
.mmk-ma{font:800 17px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em}
.mmk input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]),.mmk select,.mmk textarea,.mmk-lop input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]),.mmk-lop select,.mmk-lop textarea{padding:10px 12px;border-radius:12px;background:var(--input-bg,var(--surface));border:1.5px solid var(--line);font:500 14.5px/1.3 inherit;color:var(--txt);transition:border-color .15s,box-shadow .15s}
.mmk input:focus,.mmk select:focus,.mmk textarea:focus,.mmk-lop input:focus,.mmk-lop select:focus,.mmk-lop textarea:focus{border-color:#B3122C;outline:none;box-shadow:0 0 0 3px rgba(179,18,44,.15)}
.mmk-lop input[type=color]{width:100%;height:40px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);padding:3px}
.mmk input[type=file],.mmk-lop input[type=file]{font-size:13.5px;max-width:100%}
.mmk-o-dong input:not([type=checkbox]):not([type=color]),.mmk-o-dong select{padding:8px 10px;font-size:13.5px}
.mmk-cot i{max-width:46px}
.mmk-mau{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:8px 0 4px;padding:8px 10px;border:1px dashed var(--line);border-radius:12px;font-size:13.5px}.mmk-mau small{flex-basis:100%;opacity:.75}
.mmk-oc{position:relative;min-width:0}
.mmk-the:has(.mmk-oc.mo),.mmk-tabs+.mmk-chon-ct:has(.mmk-oc.mo),label:has(.mmk-oc.mo){position:relative;z-index:60}
.mmk-oc-nut{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:10px 12px;border-radius:12px;background:var(--input-bg,var(--surface));border:1.5px solid var(--line);font:600 14.5px/1.3 inherit;color:var(--txt);cursor:pointer;min-height:42px}
.mmk-oc-nut span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mmk-oc-nut::after{content:"▾";color:var(--txt-mute);flex:none}
.mmk-oc.mo .mmk-oc-nut{border-color:#B3122C;box-shadow:0 0 0 3px rgba(179,18,44,.15)}
.mmk-oc-bang{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:30;background:var(--surface);border:1.5px solid var(--line);border-radius:14px;box-shadow:var(--shadow);padding:8px;min-width:240px}
.mmk-oc-bang input{width:100%;margin-bottom:6px}
.mmk-oc-ds{max-height:260px;overflow:auto;display:grid;gap:2px;overscroll-behavior:contain}
.mmk-oc-ds button{all:unset;cursor:pointer;padding:8px 10px;border-radius:9px;font-size:14px;line-height:1.3;overflow-wrap:anywhere}
.mmk-oc-ds button small{display:block;color:var(--txt-mute);font-size:12px}
.mmk-oc-ds button:hover,.mmk-oc-ds button.tro{background:var(--sel)}
.mmk-oc-ds button.chon{background:#B3122C;color:#FFF3D6}.mmk-oc-ds button.chon small{color:#FFE1C0}
.mmk-oc-trong{padding:10px;color:var(--txt-mute);font-size:13px;text-align:center}
.mmk-dsw{display:grid;gap:6px}
.mmk-dsw .mmk-loc{max-width:360px}
.mmk-cuon-dai{max-height:min(460px,60vh);overflow:auto;overscroll-behavior:contain;padding-right:2px}
.mmk-cuon.mmk-cuon-dai th{position:sticky;top:0;z-index:1}
.mmk-dem-loc{font-size:12px;color:var(--txt-mute)}
.mmk .mmk-hang label{display:grid;gap:4px;font-weight:700;font-size:13px;min-width:0}
@media(max-width:600px){.mmk-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:4px;margin-left:-2px}.mmk-tabs::-webkit-scrollbar{display:none}.mmk-tabs button{flex:none}
.mmk-chon-ct{width:100%;margin-bottom:12px}.mmk-chon-ct .mmk-oc{width:100%}.mmk-hero p{display:none}.mmk-hero{padding:14px 16px}.mmk-kpi b{font-size:20px}.mmk-tabs select{margin-left:0;width:100%}.mmk-o-dong{grid-template-columns:52px 1fr}.mmk-o-dong>input:nth-of-type(2){grid-column:1/-1}}
`;

  /* ─── khung chung ─── */
  function napCSS() { if ($('mmkCSS')) return; const st = document.createElement('style'); st.id = 'mmkCSS'; st.textContent = CSS; document.head.appendChild(st); }
  function cacTab() {
    const t = [];
    if (coQ('MARKETING.XEM') || coQ('MARKETING.SOAN')) t.push(['ct', '🎡 Chương trình']);
    if (coQ('MARKETING.MENU')) t.push(['menu', '🍹 Menu chi nhánh']);
    if (coQ('MARKETING.KHO_MA') || coQ('MARKETING.XEM') || coQ('MARKETING.BAOCAO')) t.push(['kho', '🎟️ Kho mã']);
    if (coQ('MARKETING.BAOCAO')) t.push(['bc', '📊 Báo cáo']);
    if (coQ('MARKETING.DOISOAT')) t.push(['ds', '🧾 Đối soát iPOS']);
    if (coQ('MARKETING.SOAN')) t.push(['tc', '🏮 Banner trang chủ']);
    if (coQ('MARKETING.PHAN_QUYEN')) t.push(['pq', '👥 Phân quyền']);
    if (coQ('MARKETING.XEM')) t.push(['ls', '🕘 Lịch sử']);
    return t;
  }
  const ctDangChon = () => (D && D.data || []).find(c => c.ma === CT) || null;
  function veKhung() {
    const tabs = cacTab();
    if (!tabs.some(t => t[0] === TAB)) TAB = tabs.length ? tabs[0][0] : '';
    const c = ctDangChon();
    const dsCt = (D && D.data) || [];
    K.innerHTML = `<div class="mmk">
      <div class="mmk-hero"><h2>Marketing · BOOM MUSICBOX</h2>
        <p>Chương trình khuyến mãi, trò chơi và kho mã voucher iPOS. Kết quả quay do máy chủ chọn; khách nhận mã có sẵn, thu ngân nhập mã vào iPOS như bình thường.</p>
        <div class="mmk-kpi">
          <div><b>${so(dsCt.filter(x => x.trangThai === 'dang_chay').length)}</b><span>chương trình đang chạy</span></div>
          <div><b>${c ? so(c.luotHomNay) : '—'}</b><span>lượt hôm nay${c ? ' · ' + esc(c.ten) : ''}</span></div>
          <div><b>${c ? so(c.maDaCap) : '—'}</b><span>mã đã cấp</span></div>
          <div><b>${c ? so(c.maCon) : '—'}</b><span>mã còn trong kho</span></div>
        </div></div>
      <div class="mmk-tabs">${tabs.map(t => `<button type="button" data-tab="${t[0]}" class="${t[0] === TAB ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
      ${dsCt.length > 1 && TAB !== 'tc' && TAB !== 'pq' && TAB !== 'menu' ? `<div class="mmk-chon-ct">${oChon('mmkChonCt', dsCt.map(x => ({ v: x.ma, t: x.ten + ' · ' + x.trangThaiTen })), CT, { goiY: 'Tìm chương trình…' })}</div>` : ''}
      <div id="mmkNoi"></div></div>`;
    K.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; veKhung(); taiNgam(); });
    if ($('mmkChonCt')) ganOChon('mmkChonCt', dsCt.map(x => ({ v: x.ma, t: x.ten + ' · ' + x.trangThaiTen })), v => { CT = v; veKhung(); });
    C.baoView && C.baoView(TAB);
    const v = { menu: veMenu, ct: veChuongTrinh, kho: veKho, bc: veBaoCao, ds: veDoiSoat, tc: veTrangChu, pq: vePhanQuyen, ls: veLichSu }[TAB];
    if (v) v($('mmkNoi')); else $('mmkNoi').innerHTML = '<div class="mmk-trong"><div class="big">🧧</div>Tài khoản chưa có quyền Marketing.</div>';
  }
  /** Đổi thẻ: cập nhật số liệu trên đầu (lượt hôm nay, mã còn) mà không vẽ lại phần đang xem. */
  async function taiNgam() {
    try { const d = await goi('mk_tong_quan'); D = d; const c = ctDangChon(), k = K.querySelectorAll('.mmk-kpi b');
      if (k.length === 4) { k[0].textContent = so(d.data.filter(x => x.trangThai === 'dang_chay').length); k[1].textContent = c ? so(c.luotHomNay) : '—'; k[2].textContent = c ? so(c.maDaCap) : '—'; k[3].textContent = c ? so(c.maCon) : '—'; }
    } catch (e) { /* để lần sau */ }
  }
  async function taiLai(giuTab) {
    try {
      D = await goi('mk_tong_quan');
      if (!D.data.some(c => c.ma === CT)) CT = (D.data.find(c => c.trangThai === 'dang_chay') || D.data[0] || {}).ma || '';
      veKhung();
    } catch (e) { K.innerHTML = '<div class="mmk-trong"><div class="big">📡</div>' + esc(loiTxt(e)) + '</div>'; }
  }

  /* ─── lớp phủ ─── */
  function moLop(tieuDe, noiDung, cuoi) {
    const d = document.createElement('div');
    d.className = 'mmk-lop';
    d.innerHTML = `<div class="mmk-tam" role="dialog" aria-modal="true"><div class="mmk-dau"><h3>${tieuDe}</h3><button type="button" aria-label="Đóng">✕</button></div>
      <div class="mmk-than">${noiDung}</div>${cuoi ? `<div class="mmk-cuoi">${cuoi}</div>` : ''}</div>`;
    d.querySelector('.mmk-dau button').onclick = () => dongLop();
    d.addEventListener('click', e => { if (e.target === d) dongLop(); });
    document.body.appendChild(d);
    LOP.push(d);
    C.moModalCoBack && C.moModalCoBack();
    return d;
  }
  function dongLop(tuBack) {
    const d = LOP.pop(); if (!d) return false;
    d.remove();
    if (!tuBack && C.dongModalCoBack) C.dongModalCoBack();
    return true;
  }

  /** Chưa có chương trình: hướng dẫn + nút sang thẻ Chương trình (mã nhập theo từng ô của một chương trình). */
  function trongCt(ic) {
    const soan = coQ('MARKETING.SOAN');
    return `<div class="mmk-trong"><div class="big">${ic}</div><b>Chưa có chương trình nào.</b><br>
      Mã voucher, báo cáo và đối soát đều gắn với một chương trình (mỗi ô quà có kho mã riêng).<br>
      ${soan ? 'Bước 1: tạo chương trình ở thẻ Chương trình (có sẵn mẫu Xoay lộc 9 ô). Bước 2: quay lại đây để nhập mã.' : 'Nhờ người soạn chương trình của Phòng Marketing tạo chương trình trước.'}
      ${soan ? '<div class="mmk-nut" style="justify-content:center"><button class="btn btn-y" type="button" data-sang-ct>＋ Tạo chương trình</button></div>' : ''}</div>`;
  }
  function ganTrongCt(el) { const b = el.querySelector('[data-sang-ct]'); if (b) b.onclick = () => { TAB = 'ct'; veKhung(); setTimeout(() => moSua(null), 50); }; }
  /* ─── Chương trình ─── */
  const LINK_GAME_MD = 'https://game.bmb.id.vn/';   // tên miền tạm (23/12/2026); đổi trong thẻ Banner trang chủ khi có game.boommusicbox.vn
  function linkGame(c) { const g = (D && D.linkGame) || LINK_GAME_MD; return g + (g.includes('?') ? '&' : '?') + 'ct=' + encodeURIComponent(c.slug); }
  function veChuongTrinh(el) {
    const ds = D.data || [];
    const coSoan = coQ('MARKETING.SOAN'), coBat = coQ('MARKETING.BAT_TAT');
    el.innerHTML = `${coSoan ? '<div class="mmk-nut" style="margin:0 0 12px"><button class="btn btn-y" type="button" id="mmkTao">＋ Tạo chương trình (mẫu Xoay lộc 9 ô)</button></div>' : ''}
      ${ds.length ? '<div class="mmk-luoi">' + ds.map(c => {
        const m = TT_MAU[c.trangThai] || TT_MAU.nhap;
        const pct = c.maTong ? Math.round((c.maTong - c.maCon) / c.maTong * 100) : 0;
        return `<div class="mmk-the" style="--m:${m[0]}"><h4>${m[2]} ${esc(c.ten)} <span class="mmk-nhan" style="--m:${m[0]}">${m[1]}</span></h4>
          <div class="mmk-dong">🗓️ <b>${c.tu ? ngayGio(c.tu) : 'Chưa đặt'}</b> → <b>${c.den ? ngayGio(c.den) : 'Chưa đặt'}</b></div>
          <div class="mmk-dong">🎯 ${c.phamVi === 'TATCA' ? 'Toàn chuỗi' : (c.phamVi || []).length + ' chi nhánh'} · ${c.luotSo} lượt/${c.luotChuKy === 'ca_ct' ? 'cả chương trình' : 'ngày'} mỗi máy · hạn mã ${c.hanNgay ? c.hanNgay + ' ngày' : 'theo iPOS'}${c.gioTu != null ? ' · quay ' + p2(c.gioTu) + ':00–' + p2(c.gioDen) + ':00' : ''}</div>
          <div class="mmk-dong">🎡 <b>${so(c.luot)}</b> lượt (hôm nay ${so(c.luotHomNay)}) · 🎟️ đã cấp <b>${so(c.maDaCap)}</b> · đã dùng <b>${so(c.maDaDung)}</b></div>
          <div class="mmk-thanh" title="Đã dùng hết ${pct}% kho mã"><i style="width:${pct}%"></i></div>
          <div class="mmk-dong" style="font-size:12px">Kho: còn ${so(c.maCon)} / ${so(c.maTong)} mã · đường dẫn <code>${esc(c.slug)}</code></div>
          <div class="mmk-nut">
            <button class="btn btn-sm" type="button" data-xem="${esc(c.ma)}">Xem ô & kho</button>
            ${coSoan && c.trangThai !== 'ket_thuc' ? `<button class="btn btn-sm" type="button" data-sua="${esc(c.ma)}">Sửa</button>` : ''}
            ${coSoan ? `<button class="btn btn-sm" type="button" data-nb="${esc(c.ma)}">Nhân bản</button>` : ''}
            <button class="btn btn-sm" type="button" data-thu="${esc(c.ma)}">Quay thử</button>
            ${coBat && (c.trangThai === 'nhap' || c.trangThai === 'tam_dung') ? `<button class="btn btn-sm btn-y" type="button" data-tt="dang_chay" data-ma="${esc(c.ma)}">▶ Bật chạy</button>` : ''}
            ${coBat && c.trangThai === 'dang_chay' ? `<button class="btn btn-sm" type="button" data-tt="tam_dung" data-ma="${esc(c.ma)}" style="color:var(--warn)">⏸ Tạm dừng</button>` : ''}
            ${coBat && c.trangThai !== 'ket_thuc' ? `<button class="btn btn-sm" type="button" data-tt="ket_thuc" data-ma="${esc(c.ma)}" style="color:var(--bad)">Kết thúc</button>` : ''}
            <button class="btn btn-sm" type="button" data-link="${esc(c.ma)}">🔗 Link trang khách</button>
          </div></div>`;
      }).join('') + '</div>' : '<div class="mmk-trong"><div class="big">🎡</div>Chưa có chương trình nào.' + (coSoan ? ' Bấm "Tạo chương trình" để bắt đầu từ mẫu Xoay lộc đón Tết 2027.' : '') + '</div>'}`;
    const t = $('mmkTao'); if (t) t.onclick = () => moSua(null);
    el.querySelectorAll('[data-xem]').forEach(b => b.onclick = () => moChiTiet(b.dataset.xem));
    el.querySelectorAll('[data-sua]').forEach(b => b.onclick = () => moSua(b.dataset.sua));
    el.querySelectorAll('[data-nb]').forEach(b => b.onclick = async () => {
      if (!confirm('Nhân bản chương trình này thành bản Nháp mới (chép ô và cài đặt, không chép mã)?')) return;
      try { const r = await goi('mk_ct_nhan_ban', { ma: b.dataset.nb }); C.toast('Đã nhân bản: ' + r.ma, 'ok'); CT = r.ma; await taiLai(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
    });
    el.querySelectorAll('[data-thu]').forEach(b => b.onclick = () => moQuayThu(b.dataset.thu));
    el.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => doiTrangThai(b.dataset.ma, b.dataset.tt));
    el.querySelectorAll('[data-link]').forEach(b => b.onclick = () => {
      const c = ds.find(x => x.ma === b.dataset.link), url = linkGame(c);
      moLop('Link trang khách · ' + esc(c.ten), `<div class="mmk-goiy">Gửi link này lên Facebook/Zalo hoặc in mã QR. Tên miền trang trò chơi đổi ở thẻ "Banner trang chủ".</div>
        <input type="text" readonly value="${esc(url)}" id="mmkLinkO"><div class="mmk-nut"><button class="btn btn-y" type="button" id="mmkChepLink">Chép link</button>
        <a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Mở thử</a></div>`);
      $('mmkChepLink').onclick = () => { const i = $('mmkLinkO'); i.select(); try { navigator.clipboard.writeText(url); } catch (e) { document.execCommand('copy'); } C.toast('Đã chép link', 'ok'); };
    });
  }
  async function doiTrangThai(ma, tt) {
    const ten = { dang_chay: 'BẬT CHẠY (khách quay được ngay)', tam_dung: 'TẠM DỪNG (khách không quay được cho tới khi bật lại)', ket_thuc: 'KẾT THÚC (không bật lại được)' }[tt];
    let lyDo = '';
    if (tt === 'tam_dung' || tt === 'ket_thuc') { lyDo = prompt('Chuyển sang ' + ten + '.\nLý do (ghi lịch sử):', tt === 'tam_dung' ? 'Tạm dừng để kiểm tra' : 'Hết thời gian chương trình'); if (lyDo === null) return; }
    else if (!confirm('Chuyển sang ' + ten + '?')) return;
    try { await goi('mk_ct_trang_thai', { ma, trangThai: tt, lyDo }); C.toast('Đã chuyển trạng thái', 'ok'); await taiLai(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
  }
  async function moChiTiet(ma) {
    try {
      const r = await goi('mk_ct_chi_tiet', { ma });
      const c = r.ct;
      moLop('🎡 ' + esc(c.ten), `<div class="mmk-dong">Trạng thái <b>${esc(c.trangThaiTen)}</b> · cập nhật ${ngayGio(c.capNhatLuc)} bởi ${esc(c.capNhatBoi || c.taoBoi)}</div>
        ${c.theLe ? `<div class="mmk-goiy" style="white-space:pre-wrap">${esc(c.theLe)}</div>` : '<div class="mmk-canh">Chưa có thể lệ. Nên điền thể lệ đã duyệt trước khi bật.</div>'}
        <div class="mmk-cuon"><table class="mmk-bang"><thead><tr><th>Ô</th><th>Hiển thị</th><th>Điều kiện</th><th class="so">Tỉ lệ</th><th class="so">Trần/CN/ngày</th><th class="so">Mã còn</th><th class="so">Đã cấp</th><th class="so">Đã dùng</th></tr></thead><tbody>
        ${r.o.map((o, i) => `<tr style="${o.hoatDong ? '' : 'opacity:.45'}"><td><span class="mmk-o ${i % 2 ? 'do' : ''}">${esc(o.maO)}</span></td><td><b>${esc(o.ten)}</b>${o.tenDayDu && o.tenDayDu !== o.ten ? '<br><small>' + esc(o.tenDayDu) + '</small>' : ''}</td>
          <td>${esc(o.dieuKien)}</td><td class="so">${o.tyLe}</td><td class="so">${o.tranCnNgay == null ? '—' : o.tranCnNgay}</td>
          <td class="so">${o.loai === 'voucher' ? so(o.kho.chua_cap) : 'lời chúc'}</td><td class="so">${o.loai === 'voucher' ? so(o.kho.da_cap) : '—'}</td><td class="so">${o.loai === 'voucher' ? so(o.kho.da_dung) : '—'}</td></tr>`).join('')}
        </tbody></table></div>
        ${r.o.some(o => o.loai === 'voucher' && o.hoatDong && !o.kho.chua_cap) ? '<div class="mmk-canh">Có ô voucher chưa có mã trong kho: lượt trúng ô đó sẽ rơi về ô lời chúc. Người giữ kho nhập mã ở thẻ "Kho mã".</div>' : ''}`);
    } catch (e) { C.toast(loiTxt(e), 'bad'); }
  }
  async function moQuayThu(ma) {
    try {
      const r = await goi('mk_quay_thu', { ma, so: 10000 });
      const max = Math.max(...r.o.map(o => o.phanTram), 1);
      moLop('🎲 Quay thử ' + so(r.so) + ' lượt (không ghi thật)', `<div class="mmk-goiy">Mô phỏng theo tỉ lệ và kho mã hiện có. Ô hết mã thì lượt rơi về ô lời chúc. Trần theo chi nhánh/ngày không tính trong mô phỏng.</div>
        ${r.o.map((o, i) => `<div class="mmk-o-kq"><span class="mmk-o ${i % 2 ? 'do' : ''}">${esc(o.maO)}</span>
          <div><b>${esc(o.ten)}</b> <small style="color:var(--txt-mute)">tỉ lệ ${o.tyLe}${o.khoBanDau != null ? ' · kho ' + so(o.khoBanDau) + ' mã' + (o.hetSauLuot ? ' · <span style="color:var(--bad)">hết mã sau lượt ' + so(o.hetSauLuot) + '</span>' : '') : ''}</small>
          <div class="mmk-thanh"><i style="width:${o.phanTram / max * 100}%"></i></div></div><b class="so" style="text-align:right">${o.phanTram}%</b></div>`).join('')}`);
    } catch (e) { C.toast(loiTxt(e), 'bad'); }
  }
  /** Ô dạng hàng sửa được. */
  function hangO(o, i) {
    return `<div class="mmk-o-dong" data-i="${i}" style="--m:${esc(o.mau || (i % 2 ? '#9E1328' : '#E0A526'))}">
      <input type="text" data-k="maO" value="${esc(o.maO)}" aria-label="Mã ô" maxlength="8">
      <input type="text" data-k="ten" value="${esc(o.ten)}" placeholder="Chữ trên vòng quay" aria-label="Chữ trên vòng quay" maxlength="40">
      <input type="text" data-k="tenDayDu" value="${esc(o.tenDayDu || '')}" placeholder="Tên trên thẻ lộc" aria-label="Tên trên thẻ lộc" maxlength="80">
      <div class="day">
        <label><span class="nho">Điều kiện</span><input type="text" data-k="dieuKien" value="${esc(o.dieuKien || '')}" maxlength="200"></label>
        <label><span class="nho">Loại</span><select data-k="loai"><option value="voucher" ${o.loai === 'voucher' ? 'selected' : ''}>Voucher iPOS</option><option value="loi_chuc" ${o.loai === 'loi_chuc' ? 'selected' : ''}>Lời chúc</option></select></label>
        <label><span class="nho">Tỉ lệ (trọng số)</span><input type="number" data-k="tyLe" min="0" step="any" value="${o.tyLe == null ? 1 : o.tyLe}"></label>
        <label><span class="nho">Tối đa / CN / ngày</span><input type="number" data-k="tranCnNgay" min="0" step="1" placeholder="không giới hạn" value="${o.tranCnNgay == null ? '' : o.tranCnNgay}"></label>
        <label><span class="nho">Màu ô</span><input type="color" data-k="mau" value="${esc(o.mau || (i % 2 ? '#9E1328' : '#F7E3B5'))}"></label>
        <label style="flex-direction:row;display:flex;gap:6px;align-items:center"><input type="checkbox" data-k="hoatDong" ${o.hoatDong === false ? '' : 'checked'}> Bật</label>
        <div style="display:flex;gap:4px"><button class="btn btn-sm" type="button" data-len="${i}" title="Lên">↑</button><button class="btn btn-sm" type="button" data-xuong="${i}" title="Xuống">↓</button><button class="btn btn-sm" type="button" data-bo="${i}" title="Bỏ ô" style="color:var(--bad)">✕</button></div>
      </div></div>`;
  }
  async function moSua(ma) {
    let c = null, dsO;
    try {
      if (ma) { const r = await goi('mk_ct_chi_tiet', { ma }); c = r.ct; dsO = r.o.filter(o => o.hoatDong || true).map(o => ({ id: o.id, maO: o.maO, ten: o.ten, tenDayDu: o.tenDayDu, dieuKien: o.dieuKien, loai: o.loai, tyLe: o.tyLe, tranCnNgay: o.tranCnNgay, mau: o.mau, hoatDong: o.hoatDong })); }
      else dsO = MAU_TET.map((x, i) => ({ maO: x[0], ten: x[1], tenDayDu: x[2], dieuKien: x[3], loai: x[4], tyLe: 1, tranCnNgay: null, mau: i % 2 ? '#9E1328' : '#F7E3B5', hoatDong: true }));
    } catch (e) { return C.toast(loiTxt(e), 'bad'); }
    const dangChay = c && c.trangThai === 'dang_chay';
    const cn = C.chiNhanh(), pv = c && c.phamVi !== 'TATCA' ? c.phamVi || [] : null;
    const gd = (c && c.giaoDien) || {};
    const d = moLop(ma ? '✏️ Sửa chương trình' : '＋ Tạo chương trình', `
      ${dangChay ? '<div class="mmk-canh">Chương trình đang chạy: chỉ sửa được chữ (tên, mô tả, thể lệ, giao diện) và kéo dài ngày kết thúc. Muốn đổi ô, tỉ lệ, lượt… hãy Tạm dừng trước.</div>' : ''}
      <div class="mmk-hang"><label>Tên chương trình<input type="text" id="mmkTen" maxlength="120" value="${esc(c ? c.ten : 'Xoay lộc đón Tết 2027')}"></label>
        <label>Đường dẫn (link trang khách)<input type="text" id="mmkSlug" maxlength="60" value="${esc(c ? c.slug : 'xoay-loc-tet-2027')}"></label></div>
      <div class="mmk-hang"><label>Bắt đầu<input type="datetime-local" id="mmkTu" value="${esc(c ? c.tu : '')}"></label>
        <label>Kết thúc<input type="datetime-local" id="mmkDen" value="${esc(c ? c.den : '')}"></label>
        <label>Giờ cho quay<select id="mmkGio"><option value="">Cả ngày</option>${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${c && c.gioTu === h ? 'selected' : ''}>Từ ${p2(h)}:00</option>`).join('')}</select></label>
        <label>&nbsp;<select id="mmkGioDen"><option value="">—</option>${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${c && c.gioDen === h ? 'selected' : ''}>đến ${p2(h)}:00</option>`).join('')}</select></label></div>
      <div class="mmk-hang"><label>Số lượt mỗi máy<input type="number" id="mmkLuot" min="1" max="50" value="${c ? c.luotSo : 1}"></label>
        <label>Tính lượt theo<select id="mmkChuKy"><option value="ngay">Mỗi ngày</option><option value="ca_ct" ${c && c.luotChuKy === 'ca_ct' ? 'selected' : ''}>Cả chương trình</option></select></label>
        <label>Hạn dùng mã (ngày, 0 = theo iPOS)<input type="number" id="mmkHan" min="0" max="365" value="${c ? c.hanNgay : 7}"></label>
        <label>Tối đa lượt / mạng / giờ<input type="number" id="mmkIp" min="1" max="10000" value="${c ? c.luotIpGio : 30}"></label></div>
      <label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="mmkSdt" ${c && c.canSdt ? 'checked' : ''}> Bắt buộc khách nhập số điện thoại (tính lượt theo cả số điện thoại)</label>
      <label>Chi nhánh áp dụng<select id="mmkPv"><option value="TATCA">Toàn chuỗi (mọi chi nhánh đang hoạt động)</option><option value="CHON" ${pv ? 'selected' : ''}>Chọn chi nhánh</option></select></label>
      <div class="mmk-dsw" id="mmkCnW" style="${pv ? '' : 'display:none'}"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input type="search" class="mmk-loc" placeholder="Tìm chi nhánh…" style="flex:1;min-width:160px">
        <button class="btn btn-sm" type="button" id="mmkCnHet">Chọn hết đang hiện</button><button class="btn btn-sm" type="button" id="mmkCnBo">Bỏ hết</button><span class="mmk-dem-loc">${so(cn.length)} mục</span></div>
      <div class="mmk-chon-cn" id="mmkCn">${cn.map(b => `<label data-k="${dk(b.ten + ' ' + b.id)}"><input type="checkbox" value="${esc(b.id)}" ${pv && pv.includes(b.id) ? 'checked' : ''}> ${esc(b.ten)}</label>`).join('')}</div></div>
      <div class="mmk-hang"><label>Tiêu đề trên trang khách<input type="text" id="mmkTd" maxlength="200" value="${esc(gd.tieuDe || '')}" placeholder="XOAY LỘC ĐÓN TẾT"></label>
        <label>Dòng phụ<input type="text" id="mmkPd" maxlength="200" value="${esc(gd.phuDe || '')}" placeholder="Rộn ràng đầu năm, đón lời chúc…"></label></div>
      <label>Thể lệ (hiện cho khách)<textarea id="mmkTheLe" rows="4" maxlength="4000" placeholder="Dán thể lệ đã duyệt">${esc(c ? c.theLe : '')}</textarea></label>
      <h4 style="margin:6px 0 0">Các ô trên vòng quay <small style="font-weight:500;color:var(--txt-mute)">— tỉ lệ là trọng số: ô tỉ lệ 2 trúng gấp đôi ô tỉ lệ 1. Để trống "Tối đa / CN / ngày" là không giới hạn.</small></h4>
      <div class="mmk-o-sua" id="mmkO"></div>
      <div><button class="btn btn-sm" type="button" id="mmkThemO">＋ Thêm ô</button></div>`,
      `<button class="btn" type="button" id="mmkHuySua">Đóng</button><button class="btn btn-y" type="button" id="mmkLuu">Lưu</button>`);
    const veO = () => { $('mmkO').innerHTML = dsO.map(hangO).join(''); ganO(); };
    const docO = () => { d.querySelectorAll('.mmk-o-dong').forEach(r => { const o = dsO[+r.dataset.i]; r.querySelectorAll('[data-k]').forEach(i => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; }); }); };
    const ganO = () => {
      d.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { docO(); const i = +b.dataset.len; if (i > 0) { [dsO[i - 1], dsO[i]] = [dsO[i], dsO[i - 1]]; veO(); } });
      d.querySelectorAll('[data-xuong]').forEach(b => b.onclick = () => { docO(); const i = +b.dataset.xuong; if (i < dsO.length - 1) { [dsO[i + 1], dsO[i]] = [dsO[i], dsO[i + 1]]; veO(); } });
      d.querySelectorAll('[data-bo]').forEach(b => b.onclick = () => { docO(); dsO.splice(+b.dataset.bo, 1); veO(); });
    };
    veO();
    $('mmkThemO').onclick = () => { docO(); dsO.push({ maO: 'O' + p2(dsO.length + 1), ten: '', tenDayDu: '', dieuKien: '', loai: 'voucher', tyLe: 1, tranCnNgay: null, hoatDong: true }); veO(); };
    $('mmkPv').onchange = () => { $('mmkCnW').style.display = $('mmkPv').value === 'CHON' ? '' : 'none'; };
    $('mmkCnHet').onclick = () => d.querySelectorAll('#mmkCn label').forEach(l => { if (l.style.display !== 'none') l.querySelector('input').checked = true; });
    $('mmkCnBo').onclick = () => d.querySelectorAll('#mmkCn input').forEach(i => { i.checked = false; });
    $('mmkHuySua').onclick = () => dongLop();
    $('mmkLuu').onclick = async () => {
      docO();
      const body = {
        ma: ma || '', ten: $('mmkTen').value, slug: $('mmkSlug').value, tu: $('mmkTu').value, den: $('mmkDen').value,
        gioTu: $('mmkGio').value, gioDen: $('mmkGioDen').value, luotSo: $('mmkLuot').value, luotChuKy: $('mmkChuKy').value, hanNgay: $('mmkHan').value,
        luotIpGio: $('mmkIp').value, canSdt: $('mmkSdt').checked, theLe: $('mmkTheLe').value,
        phamVi: $('mmkPv').value === 'TATCA' ? 'TATCA' : [...d.querySelectorAll('#mmkCn input:checked')].map(i => i.value),
        giaoDien: { tieuDe: $('mmkTd').value, phuDe: $('mmkPd').value }
      };
      if (!dangChay) body.o = dsO.map(o => ({ id: o.id || 0, maO: o.maO, ten: o.ten, tenDayDu: o.tenDayDu, dieuKien: o.dieuKien, loai: o.loai, tyLe: o.tyLe, tranCnNgay: o.tranCnNgay, mau: o.mau, hoatDong: o.hoatDong }));
      $('mmkLuu').disabled = true;
      try { const r = await goi('mk_ct_luu', body); dongLop(); C.toast('Đã lưu chương trình', 'ok'); CT = r.ma; await taiLai(); }
      catch (e) { C.toast(loiTxt(e), 'bad'); } finally { const b = $('mmkLuu'); if (b) b.disabled = false; }
    };
  }

  /* ─── Kho mã ─── */
  async function veKho(el) {
    const c = ctDangChon();
    const giuKho = coQ('MARKETING.KHO_MA');
    if (!c) { el.innerHTML = trongCt('🎟️'); ganTrongCt(el); return; }
    el.innerHTML = `<div class="mmk-the" style="--m:#E0A526"><h4>🔎 Tra một mã voucher</h4>
        <div class="mmk-nut" style="margin-top:0"><input type="text" id="mmkTraMa" placeholder="Nhập mã khách đưa" style="flex:1;min-width:160px;text-transform:uppercase" maxlength="40"><button class="btn btn-y" type="button" id="mmkTra">Tra</button></div>
        <div id="mmkKqTra"></div></div><div id="mmkKhoO" style="margin-top:12px">${coQ('MARKETING.XEM') || giuKho ? '⏳ Đang tải kho…' : ''}</div>`;
    $('mmkTra').onclick = traMa;
    $('mmkTraMa').onkeydown = e => { if (e.key === 'Enter') traMa(); };
    if (!coQ('MARKETING.XEM') && !giuKho) return;
    try {
      const [r, lo] = await Promise.all([goi('mk_ct_chi_tiet', { ma: c.ma }), goi('mk_kho_lo', { ct: c.ma })]);
      const ov = r.o.filter(o => o.loai === 'voucher');
      $('mmkKhoO').innerHTML = `<h4 style="margin:0 0 6px">Kho mã theo ô · ${esc(c.ten)}</h4>
        ${giuKho ? '<div class="mmk-goiy">Xuất danh sách mã từ iPOS (Excel/CSV), rồi bấm "Nhập mã" ở đúng ô. File có cột "Mã ô" (như file kho mã của BMB) thì nhập cả file một lần bằng nút bên dưới.</div><div class="mmk-nut" style="margin:0 0 8px"><button class="btn btn-y" type="button" id="mmkNhapCaFile">📥 Nhập cả file theo cột "Mã ô"</button><button class="btn" type="button" id="mmkMauKho">📄 Tải file mẫu Excel</button></div>' : ''}
        <div class="mmk-cuon"><table class="mmk-bang"><thead><tr><th>Ô</th><th>Quyền lợi</th><th class="so">Đã nhập</th><th class="so">Chưa cấp</th><th class="so">Đã cấp</th><th class="so">Đã dùng</th><th class="so">Hết hạn</th><th class="so">Hủy</th>${giuKho ? '<th></th>' : ''}</tr></thead><tbody>
        ${ov.map((o, i) => `<tr><td><span class="mmk-o ${i % 2 ? 'do' : ''}">${esc(o.maO)}</span></td><td><b>${esc(o.ten)}</b><br><small>${esc(o.dieuKien)}</small></td>
          <td class="so">${so(o.kho.tong)}</td><td class="so"><b style="color:${o.kho.chua_cap ? 'inherit' : 'var(--bad)'}">${so(o.kho.chua_cap)}</b></td><td class="so">${so(o.kho.da_cap)}</td>
          <td class="so">${so(o.kho.da_dung)}</td><td class="so">${so(o.kho.het_han)}</td><td class="so">${so(o.kho.huy)}</td>
          ${giuKho ? `<td><button class="btn btn-sm" type="button" data-nhap="${esc(o.maO)}">Nhập mã</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
        <h4 style="margin:12px 0 6px">Các lần nhập</h4>
        ${lo.data.length ? dsDai(lo.data.map(l => { const t = `📥 <b>${so(l.soNhan)}</b> mã vào ô ${esc(l.maO)} ${esc(l.tenO || '')} · file ${esc(l.tenFile || '—')} · ${so(l.soLoi)} dòng lỗi bỏ qua · ${esc(l.nguoi)} · ${ngayGio(l.luc)}`; return `<div data-k="${dk(t)}">${t}</div>`; }), { goiY: 'Tìm theo ô, tên file, người nhập…' }) : '<div class="mmk-trong" style="padding:16px">Chưa nhập lần nào.</div>'}`;
      $('mmkKhoO').querySelectorAll('[data-nhap]').forEach(b => b.onclick = () => moNhapKho(c, b.dataset.nhap, ov));
      const caFile = $('mmkNhapCaFile'); if (caFile) caFile.onclick = () => moNhapKho(c, '', ov);
      const mk = $('mmkMauKho'); if (mk) mk.onclick = () => mauKho(c, ov, '');
    } catch (e) { $('mmkKhoO').innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }
  async function traMa() {
    const ma = $('mmkTraMa').value.trim().toUpperCase(); if (!ma) return;
    const kq = $('mmkKqTra'); kq.innerHTML = '⏳';
    try {
      const r = (await goi('mk_ma_tra', { ma })).ma;
      const xau = r.trangThai === 'huy' || r.trangThai === 'het_han';
      kq.innerHTML = `<div class="mmk-dong" style="margin-top:8px"><span class="mmk-ma">${esc(r.ma)}</span> <span class="mmk-nhan" style="--m:${xau ? '#DC3B40' : r.trangThai === 'da_dung' ? '#6B7280' : '#15803D'}">${esc(r.trangThaiTen)}</span></div>
        <div class="mmk-dong">🎁 <b>${esc(r.maO)} · ${esc(r.tenO)}</b> — ${esc(r.dieuKien)}</div>
        <div class="mmk-dong">${r.capLuc ? '📅 Cấp ' + ngayGio(r.capLuc) + ' · chi nhánh <b>' + esc(r.capCn) + '</b> · hạn đến <b>' + ngayGio(r.hanLuc) + '</b>' : 'Chưa cấp cho khách'}${r.iposDen ? ' · hạn trên iPOS ' + ngay(r.iposDen) : ''}</div>
        ${r.dungLuc ? `<div class="mmk-dong">🧾 Đã dùng ${ngayGio(r.dungLuc)} ${r.dungCn ? '· ' + esc(r.dungCn) : ''} ${r.hoaDon ? '· HĐ ' + esc(r.hoaDon) : ''}</div>` : ''}
        ${r.lyDoHuy ? `<div class="mmk-dong">⛔ Hủy: ${esc(r.lyDoHuy)}</div>` : ''}
        ${coQ('MARKETING.KHO_MA') && (r.trangThai === 'chua_cap' || r.trangThai === 'da_cap') ? '<div class="mmk-nut"><button class="btn btn-sm" type="button" id="mmkHuyMa" style="color:var(--bad)">Hủy mã này</button></div>' : ''}`;
      const h = $('mmkHuyMa'); if (h) h.onclick = async () => {
        const lyDo = prompt('Hủy mã ' + r.ma + ' (vd mã bị lộ). Mã đã hủy không cấp cho khách nữa — nhớ khóa cả trên iPOS.\nLý do:'); if (!lyDo) return;
        try { await goi('mk_ma_huy', { ma: r.ma, lyDo }); C.toast('Đã hủy mã', 'ok'); traMa(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
      };
    } catch (e) { kq.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }

  /* ─── File mẫu Excel (nhập kho mã, đối soát) ─── */
  const SHEET_PHU = ['huong dan', 'danh sach o', 'danh sach chi nhanh'];
  /** Tạo file mẫu: sheet dữ liệu (dòng tiêu đề tô màu, cột mã để dạng chữ cho khỏi mất số 0 đầu),
   *  sheet "Hướng dẫn" và một sheet danh sách tra cứu. Các sheet phụ được bỏ qua khi nhập lại. */
  async function taiFileMau(tenFile, tenSheet, cot, huongDan, phu) {
    try {
      await C.napXLSX(); const XLSX = window.XLSX;
      const wb = XLSX.utils.book_new();
      const vien = { style: 'thin', color: { rgb: 'D9C9E8' } };
      const kieuDau = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: 'B3122C' } }, alignment: { vertical: 'center', wrapText: true },
        border: { top: vien, bottom: vien, left: vien, right: vien } };
      const ws = XLSX.utils.aoa_to_sheet([cot.map(x => x.ten)]);
      cot.forEach((x, j) => { const o = ws[XLSX.utils.encode_cell({ r: 0, c: j })]; o.s = Object.assign({}, kieuDau, x.batBuoc ? { fill: { fgColor: { rgb: '7A0C1E' } } } : {}); });
      // Cột chữ (mã, mã ô, hóa đơn): định dạng Text sẵn 2.000 dòng để Excel giữ nguyên số 0 đầu và mã dài.
      cot.forEach((x, j) => { if (!x.chu) return; for (let r = 1; r <= 2000; r++) ws[XLSX.utils.encode_cell({ r, c: j })] = { t: 's', v: '', z: '@', s: { numFmt: '@' } }; });
      ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 2000, c: cot.length - 1 } });
      ws['!cols'] = cot.map(x => ({ wch: x.rong || 18 }));
      ws['!rows'] = [{ hpt: 30 }];
      ws['!freeze'] = { xSplit: 0, ySplit: 1 }; ws['!views'] = [{ state: 'frozen', ySplit: 1 }];
      XLSX.utils.book_append_sheet(wb, ws, tenSheet);
      const hd = XLSX.utils.aoa_to_sheet([['HƯỚNG DẪN'], ...huongDan.map(x => [x])]);
      hd.A1.s = { font: { bold: true, sz: 14, color: { rgb: 'B3122C' } } };
      hd['!cols'] = [{ wch: 110 }];
      XLSX.utils.book_append_sheet(wb, hd, 'Hướng dẫn');
      if (phu) { const w2 = XLSX.utils.aoa_to_sheet([phu.dau, ...phu.dong]); phu.dau.forEach((_, j) => { w2[XLSX.utils.encode_cell({ r: 0, c: j })].s = kieuDau; });
        w2['!cols'] = phu.rong.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, w2, phu.ten); }
      XLSX.writeFile(wb, tenFile);
    } catch (e) { C.toast('Chưa tạo được file mẫu (kiểm tra kết nối mạng rồi thử lại).', 'bad'); }
  }
  function mauKho(c, ov, maO) {
    const o1 = maO && ov.find(o => o.maO === maO);
    return taiFileMau('Mau_nhap_ma_' + (o1 ? o1.maO + '_' : '') + c.slug + '.xlsx', 'Mã voucher', [
      { ten: 'Mã ô', chu: true, rong: 10 }, { ten: 'Mã khuyến mãi', chu: true, batBuoc: true, rong: 22 }, { ten: 'Ngày bắt đầu', rong: 18 },
      { ten: 'Ngày kết thúc', batBuoc: true, rong: 18 }, { ten: 'Mã chương trình', chu: true, rong: 18 }, { ten: 'Tên chương trình', rong: 30 }], [
      'File mẫu nhập kho mã voucher cho chương trình "' + c.ten + '".',
      'Mỗi dòng là một mã voucher đã tạo trên iPOS. Dán từ dòng 2 của sheet "Mã voucher", giữ nguyên dòng tiêu đề.',
      'Mã khuyến mãi (bắt buộc): đúng mã trên iPOS. Cột này đã để dạng chữ nên số 0 đầu không bị mất.',
      'Ngày kết thúc (bắt buộc): ngày hết hạn của mã trên iPOS, dạng 31/01/2027 23:59 hoặc 31/01/2027.',
      'Mã ô: ghi mã ô nhận mã này (xem sheet "Danh sách ô"). Có thể để trống nếu nhập bằng nút "Nhập mã" của từng ô.',
      'Ngày bắt đầu, Mã chương trình, Tên chương trình (của iPOS): không bắt buộc, có thì máy ghi lại để đối chiếu.',
      'Một mã chỉ nhập một lần; mã trùng, thiếu ngày kết thúc hoặc đã hết hạn sẽ hiện ở phần "Xem dòng lỗi" khi bấm Kiểm tra.',
      'Sheet "Hướng dẫn" và "Danh sách ô" chỉ để đọc, máy bỏ qua khi nhập.'],
      { ten: 'Danh sách ô', dau: ['Mã ô', 'Quyền lợi', 'Điều kiện'], dong: ov.map(o => [o.maO, o.ten, o.dieuKien || '']), rong: [10, 30, 60] });
  }
  function mauDoiSoat(c) {
    return taiFileMau('Mau_doi_soat_iPOS_' + c.slug + '.xlsx', 'Mã đã dùng', [
      { ten: 'Mã voucher', chu: true, batBuoc: true, rong: 22 }, { ten: 'Ngày sử dụng', rong: 20 }, { ten: 'Chi nhánh', rong: 32 }, { ten: 'Số hóa đơn', chu: true, rong: 18 }], [
      'File mẫu đối soát mã voucher đã dùng cho chương trình "' + c.ten + '".',
      'Dùng khi file iPOS xuất ra có cột khác tên hoặc thừa nhiều cột: chép 4 cột tương ứng sang sheet "Mã đã dùng", từ dòng 2.',
      'Mã voucher (bắt buộc): mã khách đã dùng trên iPOS.',
      'Ngày sử dụng: ngày giờ dùng trên hóa đơn, dạng 31/01/2027 20:15. Có ngày thì máy phát hiện được mã dùng quá hạn.',
      'Chi nhánh: tên chi nhánh như trong sheet "Danh sách chi nhánh". Có chi nhánh thì máy phát hiện được mã dùng khác chi nhánh khách chọn.',
      'Số hóa đơn: không bắt buộc, có thì ghi lại để tra.',
      'Máy chỉ đánh dấu "Đã dùng" cho mã thuộc chương trình này; bấm Kiểm tra để xem trước, chưa ghi gì cho tới khi bấm "Ghi đối soát".',
      'Sheet "Hướng dẫn" và "Danh sách chi nhánh" chỉ để đọc, máy bỏ qua khi nhập.'],
      { ten: 'Danh sách chi nhánh', dau: ['Chi nhánh'], dong: (C.chiNhanh() || []).map(b => [b.ten]), rong: [40] });
  }

  /* Đọc file Excel/CSV thành mảng hàng (mảng ô dạng chữ). */
  async function docFile(file) {
    await C.napXLSX(); const XLSX = window.XLSX;
    const buf = await file.arrayBuffer();
    // CSV: đọc nguyên chữ (không để thư viện tự đoán ngày kiểu Mỹ). Excel: ngày → giờ đồng hồ trên máy (không đổi múi giờ).
    const laCsv = /\.csv$/i.test(file.name || '');
    const wb = XLSX.read(buf, { type: 'array', cellDates: true, raw: laCsv, codepage: 65001 });
    const ngayMay = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
    const out = [];
    for (const ten of wb.SheetNames) {
      if (SHEET_PHU.includes(khongDau(ten))) continue;   // sheet "Hướng dẫn"/"Danh sách…" của file mẫu: không phải dữ liệu
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[ten], { header: 1, raw: true, defval: '' });
      out.push({ ten, rows: rows.map(r => r.map(v => v instanceof Date ? ngayMay(v) : String(v == null ? '' : v).replace(/^\ufeff/, '').trim())) });
    }
    return out;
  }
  /** Tìm dòng tiêu đề + vị trí các cột theo từ khoá. */
  function timCot(rows, khoa) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const h = rows[i].map(khongDau);
      const vt = {};
      for (const [k, ds] of Object.entries(khoa)) { const j = h.findIndex(x => ds.some(t => x.includes(t))); if (j >= 0) vt[k] = j; }
      if (vt.ma != null) return { dong: i, vt, tieuDe: rows[i] };
    }
    return null;
  }
  /** '2026-12-31 23:59:59' | '31/12/2026 23:59' | ISO → 'YYYY-MM-DD HH:mm' hoặc 'YYYY-MM-DD'. */
  function chuanNgay(v) {
    v = String(v || '').trim(); if (!v) return '';
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(v);
    if (m) return m[1] + '-' + p2(m[2]) + '-' + p2(m[3]) + (m[4] != null ? ' ' + p2(m[4]) + ':' + m[5] : '');
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(v);
    if (m) return m[3] + '-' + p2(m[2]) + '-' + p2(m[1]) + (m[4] != null ? ' ' + p2(m[4]) + ':' + m[5] : '');
    return v;
  }
  const KHOA_KHO = { ma: ['ma khuyen mai', 'ma voucher', 'voucher ipos', 'ma giam', 'code', 'ma km'], maO: ['ma o'], iposCt: ['ma chuong trinh'], iposTen: ['ten chuong trinh'],
    tu: ['ngay bat dau', 'bat dau'], den: ['ngay ket thuc', 'ket thuc', 'ngay het han', 'het han'] };
  function moNhapKho(c, maO, ov) {
    const d = moLop('📥 Nhập mã iPOS · ' + esc(c.ten), `
      <div class="mmk-goiy">Chọn file Excel/CSV xuất từ iPOS. Máy tìm cột "Mã khuyến mãi"/"Mã voucher", "Ngày kết thúc" (và "Mã ô" nếu có). Bấm "Kiểm tra" để xem trước lỗi; chưa ghi gì cho tới khi bấm "Nhập".</div>
      <label>Nhập vào ô<select id="mmkNhapO">${maO ? '' : '<option value="">Theo cột "Mã ô" trong file</option>'}${ov.map(o => `<option value="${esc(o.maO)}" ${o.maO === maO ? 'selected' : ''}>${esc(o.maO)} · ${esc(o.ten)}</option>`).join('')}</select></label>
      <label>File<input type="file" id="mmkNhapFile" accept=".xlsx,.xls,.csv"></label>
      <div class="mmk-mau">📄 Chưa có file đúng cột? <button class="btn btn-sm" type="button" id="mmkNhapMau">Tải file mẫu Excel</button><small>Điền mã vào file mẫu rồi chọn lại file ở trên.</small></div>
      <div id="mmkNhapKq"></div>`, `<button class="btn" type="button" id="mmkNhapDong">Đóng</button><button class="btn" type="button" id="mmkNhapKiem">Kiểm tra</button><button class="btn btn-y" type="button" id="mmkNhapGhi" disabled>Nhập</button>`);
    let nhom = null, tenFile = '';
    $('mmkNhapDong').onclick = () => dongLop();
    $('mmkNhapMau').onclick = () => mauKho(c, ov, $('mmkNhapO').value);
    const kiem = async ghi => {
      const f = $('mmkNhapFile').files[0];
      const kq = $('mmkNhapKq');
      if (!nhom) {
        if (!f) return C.toast('Chọn file trước', 'bad');
        kq.innerHTML = '⏳ Đang đọc file…';
        try {
          const sh = await docFile(f); tenFile = f.name; nhom = {};
          for (const s of sh) {
            const t = timCot(s.rows, KHOA_KHO); if (!t) continue;
            for (const r of s.rows.slice(t.dong + 1)) {
              const ma = r[t.vt.ma]; if (!ma) continue;
              const o = $('mmkNhapO').value || (t.vt.maO != null ? String(r[t.vt.maO] || '').toUpperCase() : '');
              if (!o) continue;
              (nhom[o] = nhom[o] || []).push({ ma, iposCt: t.vt.iposCt != null ? r[t.vt.iposCt] : '', iposTen: t.vt.iposTen != null ? r[t.vt.iposTen] : '',
                tu: t.vt.tu != null ? chuanNgay(r[t.vt.tu]) : '', den: t.vt.den != null ? chuanNgay(r[t.vt.den]) : '' });
            }
          }
          if (!Object.keys(nhom).length) { nhom = null; kq.innerHTML = '<div class="mmk-canh">Không tìm thấy cột mã (Mã khuyến mãi / Mã voucher) hoặc không xác định được ô. Chọn ô cụ thể rồi thử lại.</div>'; return; }
        } catch (e) { nhom = null; kq.innerHTML = '<div class="mmk-canh">Không đọc được file: ' + esc(e.message || e) + '</div>'; return; }
      }
      const htm = [];
      let tongHopLe = 0;
      for (const [o, rows] of Object.entries(nhom)) {
        try {
          const r = await goi('mk_kho_nhap', { ct: c.ma, maO: o, rows, tenFile, xacNhan: !!ghi });
          const x = r.xemTruoc; tongHopLe += x.hopLe;
          htm.push(`<div class="mmk-the" style="--m:${x.soLoi ? '#C2610C' : '#15803D'};margin-top:6px"><h4>${esc(o)} · ${esc(x.o.ten)}</h4>
            <div class="mmk-dong">${ghi ? '✅ Đã nhập <b>' + so(r.daNhap) + '</b> mã' : 'Hợp lệ <b>' + so(x.hopLe) + '</b> / ' + so(x.soDong) + ' dòng'} · lỗi <b>${so(x.soLoi)}</b>
              ${x.iposTen.length ? ' · iPOS: ' + esc(x.iposTen.join(', ')) : ''}${x.hetHanSomNhat ? ' · hết hạn iPOS sớm nhất ' + ngay(x.hetHanSomNhat) : ''}</div>
            ${x.loi.length ? '<details><summary>Xem dòng lỗi</summary><div class="mmk-ls mmk-cuon-dai" style="margin-top:6px">' + x.loi.slice(0, 100).map(l => `<div>Dòng ${l.dong}: ${esc(l.ma)} — ${esc(l.lyDo)}</div>`).join('') + '</div></details>' : ''}</div>`);
        } catch (e) { htm.push(`<div class="mmk-canh">${esc(o)}: ${esc(loiTxt(e))}</div>`); }
      }
      kq.innerHTML = htm.join('');
      $('mmkNhapGhi').disabled = ghi || !tongHopLe;
      $('mmkNhapGhi').textContent = ghi ? 'Đã nhập' : 'Nhập ' + so(tongHopLe) + ' mã';
      if (ghi) { const khung = kq.closest('.mmk-lop'); if (khung) khung._giuDaGo = false; C.toast('Đã nhập kho mã', 'ok'); await taiLai(); }
    };
    $('mmkNhapFile').onchange = () => { nhom = null; $('mmkNhapGhi').disabled = true; $('mmkNhapGhi').textContent = 'Nhập'; };
    $('mmkNhapO').onchange = () => { nhom = null; $('mmkNhapGhi').disabled = true; };
    $('mmkNhapKiem').onclick = () => kiem(false);
    $('mmkNhapGhi').onclick = () => { if (confirm('Nhập các mã hợp lệ vào kho? Mã nhập rồi sẽ được cấp cho khách khi chương trình chạy.')) kiem(true); };
  }

  /* ─── Báo cáo ─── */
  let BC = null;
  async function veBaoCao(el) {
    const c = ctDangChon();
    if (!c) { el.innerHTML = trongCt('📊'); ganTrongCt(el); return; }
    const pv = C.quyen()['MARKETING.BAOCAO'] || {};
    const dsCn = pv.tatCa ? C.chiNhanh() : (pv.chiNhanh || []);
    el.innerHTML = `<div class="mmk-nut" style="margin:0 0 8px;align-items:flex-end">
        <label style="font-size:12px;font-weight:700">Từ ngày<br><input type="date" id="mmkBcTu" value="${esc(c.tu ? c.tu.slice(0, 10) : homNay(-30))}"></label>
        <label style="font-size:12px;font-weight:700">Đến ngày<br><input type="date" id="mmkBcDen" value="${homNay()}"></label>
        ${dsCn.length > 1 ? `<label style="font-size:12px;font-weight:700;min-width:220px">Chi nhánh<br>${oChon('mmkBcCn', dsCn.map(b => ({ v: b.id, t: b.ten })), '', { trong: pv.tatCa ? 'Toàn chuỗi' : 'Tất cả chi nhánh của tôi', goiY: 'Tìm chi nhánh…' })}</label>` : ''}
        <button class="btn btn-y" type="button" id="mmkBcXem">Xem</button>
        ${coQ('MARKETING.XUAT') ? '<button class="btn" type="button" id="mmkBcXuat">⬇️ Xuất Excel</button>' : ''}</div><div id="mmkBcNoi">⏳</div>`;
    const xem = async () => {
      const noi = $('mmkBcNoi'); noi.innerHTML = '⏳ Đang tính…';
      try {
        BC = await goi('mk_baocao', { ct: c.ma, tu: $('mmkBcTu').value, den: $('mmkBcDen').value, cn: $('mmkBcCn') ? $('mmkBcCn').value : '' });
        const t = BC.tong, max = Math.max(1, ...BC.theoNgay.map(x => x.luot)), maxCn = Math.max(1, ...BC.theoChiNhanh.map(x => x.luot));
        noi.innerHTML = `<div class="mmk-tile"><div><b>${so(t.luot)}</b><span>lượt tham gia</span></div><div><b>${so(t.may)}</b><span>máy khác nhau</span></div>
          <div><b>${so(t.maCap)}</b><span>mã đã cấp</span></div><div><b>${so(t.maDung)}</b><span>mã đã dùng (từ đối soát iPOS)</span></div><div><b>${t.tyLeDung}%</b><span>tỉ lệ dùng voucher</span></div></div>
          <h4 style="margin:6px 0">Lượt theo ngày</h4>
          ${BC.theoNgay.length ? `<div class="mmk-cot">${BC.theoNgay.map(x => `<div title="${ngay(x.ngay)}: ${x.luot} lượt, ${x.maCap} mã"><i style="height:${Math.round(x.luot / max * 100)}%"></i><small>${x.ngay.slice(8)}/${x.ngay.slice(5, 7)}</small></div>`).join('')}</div>` : '<div class="mmk-trong" style="padding:16px">Chưa có lượt nào trong khoảng này.</div>'}
          <h4 style="margin:12px 0 6px">Theo chi nhánh</h4>
          <div class="mmk-dsw">${BC.theoChiNhanh.length > 8 ? `<div style="display:flex;gap:8px;align-items:center"><input type="search" class="mmk-loc" placeholder="Tìm chi nhánh…"><span class="mmk-dem-loc">${so(BC.theoChiNhanh.length)} mục</span></div>` : ''}
          <div class="mmk-cuon mmk-cuon-dai"><table class="mmk-bang"><thead><tr><th>Chi nhánh</th><th class="so">Lượt</th><th class="so">Mã cấp</th><th class="so">Đã dùng</th><th style="min-width:120px"></th></tr></thead><tbody>
          ${BC.theoChiNhanh.map(x => `<tr data-k="${dk(x.ten)}"><td>${esc(x.ten)}</td><td class="so">${so(x.luot)}</td><td class="so">${so(x.maCap)}</td><td class="so">${so(x.maDung)}</td><td><div class="mmk-thanh"><i style="width:${x.luot / maxCn * 100}%"></i></div></td></tr>`).join('') || '<tr><td colspan="5">—</td></tr>'}</tbody></table></div></div>
          <h4 style="margin:12px 0 6px">Theo ô</h4>
          <div class="mmk-cuon"><table class="mmk-bang"><thead><tr><th>Ô</th><th>Quyền lợi</th><th class="so">Lượt trúng</th><th class="so">Đã dùng</th>${BC.toanChuoi ? '<th class="so">Còn trong kho</th><th class="so">Hết hạn</th>' : ''}</tr></thead><tbody>
          ${BC.theoO.map((o, i) => `<tr><td><span class="mmk-o ${i % 2 ? 'do' : ''}">${esc(o.maO)}</span></td><td>${esc(o.ten)}</td><td class="so">${so(o.luot)}</td><td class="so">${o.loai === 'voucher' ? so(o.maDung) : '—'}</td>
            ${BC.toanChuoi ? `<td class="so">${o.loai === 'voucher' && o.kho ? so(o.kho.chua_cap) : '—'}</td><td class="so">${o.loai === 'voucher' && o.kho ? so(o.kho.het_han) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table></div>
          <div class="mmk-goiy" style="margin-top:8px">Cột "Đã dùng" lấy từ file iPOS đã đối soát (thẻ "Đối soát iPOS"); các cột còn lại lấy từ website.</div>`;
      } catch (e) { noi.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
    };
    $('mmkBcXem').onclick = xem;
    if ($('mmkBcCn')) ganOChon('mmkBcCn', dsCn.map(b => ({ v: b.id, t: b.ten })), () => xem(), { trong: pv.tatCa ? 'Toàn chuỗi' : 'Tất cả chi nhánh của tôi' });
    const x = $('mmkBcXuat'); if (x) x.onclick = () => xuatExcel(c);
    xem();
  }
  async function xuatExcel(c) {
    try {
      C.toast('Đang tạo file Excel…');
      const tu = $('mmkBcTu').value, den = $('mmkBcDen').value, cn = $('mmkBcCn') ? $('mmkBcCn').value : '';
      const [bc, ct] = await Promise.all([goi('mk_baocao', { ct: c.ma, tu, den, cn }), goi('mk_xuat', { ct: c.ma, tu, den, cn })]);
      await C.napXLSX(); const XLSX = window.XLSX;
      const wb = XLSX.utils.book_new();
      const them = (ten, rows, rong) => { const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = rong.map(w => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, ten); };
      const t = bc.tong;
      them('Tổng hợp', [['BÁO CÁO CHƯƠNG TRÌNH', c.ten], ['Khoảng ngày', chuNgay((tu || '…') + ' → ' + (den || '…'))], ['Nguồn', 'Lượt, mã cấp: website · Đã dùng: file iPOS đã đối soát'], [],
        ['Lượt tham gia', t.luot], ['Máy khác nhau', t.may], ['Mã đã cấp', t.maCap], ['Mã đã dùng (iPOS)', t.maDung], ['Tỉ lệ dùng (%)', t.tyLeDung]], [26, 50]);
      them('Theo ngày', [['Ngày', 'Lượt (web)', 'Mã cấp (web)'], ...bc.theoNgay.map(x => [ngay(x.ngay), x.luot, x.maCap])], [14, 12, 14]);
      them('Theo chi nhánh', [['Chi nhánh', 'Lượt (web)', 'Mã cấp (web)', 'Đã dùng (iPOS)'], ...bc.theoChiNhanh.map(x => [x.ten, x.luot, x.maCap, x.maDung])], [32, 12, 14, 16]);
      them('Theo ô', [['Ô', 'Quyền lợi', 'Lượt trúng (web)', 'Đã dùng (iPOS)', 'Còn trong kho', 'Hết hạn'], ...bc.theoO.map(o => [o.maO, o.ten, o.luot, o.loai === 'voucher' ? o.maDung : '', o.kho ? o.kho.chua_cap : '', o.kho ? o.kho.het_han : ''])], [6, 26, 16, 14, 14, 10]);
      them('Chi tiết lượt', [['Thời điểm (web)', 'Chi nhánh (web)', 'Ô', 'Quyền lợi', 'Mã voucher', 'Trạng thái mã', 'Hạn dùng', 'SĐT', 'Mã CT iPOS', 'Ngày dùng (iPOS)', 'Chi nhánh dùng (iPOS)', 'Hóa đơn (iPOS)'],
        ...ct.data.map(r => [ngayGio(r.luc), r.chiNhanh, r.maO, r.quyenLoi, r.ma, r.trangThaiMa, ngayGio(r.hanLuc), r.sdt, r.iposCt, ngayGio(r.dungLuc), r.dungCn, r.hoaDon])], [17, 22, 6, 22, 14, 12, 17, 12, 12, 17, 22, 14]);
      XLSX.writeFile(wb, 'Marketing_' + c.slug + '_' + homNay() + '.xlsx');
    } catch (e) { C.toast(loiTxt(e), 'bad'); }
  }

  /* ─── Đối soát iPOS ─── */
  const KHOA_DS = { ma: ['ma khuyen mai', 'ma voucher', 'voucher', 'ma giam', 'code', 'ma km'], ngay: ['ngay su dung', 'ngay dung', 'thoi gian', 'ngay ban', 'ngay hoa don', 'ngay'],
    cn: ['cua hang', 'chi nhanh', 'nha hang', 'diem ban'], hoaDon: ['so hoa don', 'ma hoa don', 'hoa don', 'so hd', 'ma hd'] };
  async function veDoiSoat(el) {
    const c = ctDangChon();
    if (!c) { el.innerHTML = trongCt('🧾'); ganTrongCt(el); return; }
    el.innerHTML = `<div class="mmk-the" style="--m:#0D9488"><h4>🧾 Nhập file iPOS mã đã sử dụng</h4>
      <div class="mmk-goiy">Xuất báo cáo voucher đã sử dụng từ iPOS (Excel/CSV), chọn file ở đây. Máy khớp theo mã: đánh dấu "Đã dùng", và chỉ ra mã dùng khác chi nhánh khách chọn, dùng quá hạn, hoặc iPOS báo dùng mà website chưa từng cấp (mã có thể bị lộ). Xem trước rồi mới ghi.</div>
      <input type="file" id="mmkDsFile" accept=".xlsx,.xls,.csv">
      <div class="mmk-mau">📄 File iPOS khác cột hoặc thừa cột? <button class="btn btn-sm" type="button" id="mmkDsMau">Tải file mẫu Excel</button><small>Chép 4 cột Mã voucher, Ngày sử dụng, Chi nhánh, Số hóa đơn sang file mẫu rồi chọn lại.</small></div>
      <div id="mmkDsCot"></div><div id="mmkDsKq"></div></div>
      <h4 style="margin:14px 0 6px">Các lần đối soát</h4><div id="mmkDsLs">⏳</div>`;
    let rowsDs = [], tenFile = '';
    $('mmkDsMau').onclick = () => mauDoiSoat(c);
    $('mmkDsFile').onchange = async () => {
      const f = $('mmkDsFile').files[0]; if (!f) return;
      $('mmkDsKq').innerHTML = '⏳ Đang đọc file…';
      try {
        const sh = await docFile(f); tenFile = f.name;
        const s = sh.find(x => timCot(x.rows, KHOA_DS)) || sh[0];
        const t = timCot(s.rows, KHOA_DS);
        if (!t) { $('mmkDsKq').innerHTML = '<div class="mmk-canh">Không thấy cột mã voucher trong file.</div>'; return; }
        const sel = (k, nhan) => `<label>${nhan}<select data-cot="${k}"><option value="">— không có —</option>${t.tieuDe.map((h, j) => `<option value="${j}" ${t.vt[k] === j ? 'selected' : ''}>${esc(h || ('Cột ' + (j + 1)))}</option>`).join('')}</select></label>`;
        $('mmkDsCot').innerHTML = `<div class="mmk-hang" style="margin-top:8px">${sel('ma', 'Cột mã voucher')}${sel('ngay', 'Cột ngày sử dụng')}${sel('cn', 'Cột chi nhánh/cửa hàng')}${sel('hoaDon', 'Cột số hóa đơn')}</div>
          <div class="mmk-nut"><button class="btn" type="button" id="mmkDsKiem">Kiểm tra</button><button class="btn btn-y" type="button" id="mmkDsGhi" disabled>Ghi đối soát</button></div>`;
        const lay = () => { const v = {}; $('mmkDsCot').querySelectorAll('[data-cot]').forEach(x => { v[x.dataset.cot] = x.value === '' ? null : +x.value; });
          rowsDs = s.rows.slice(t.dong + 1).filter(r => v.ma != null && r[v.ma]).map(r => ({ ma: r[v.ma], ngay: v.ngay != null ? chuanNgay(r[v.ngay]) : '', cn: v.cn != null ? r[v.cn] : '', hoaDon: v.hoaDon != null ? r[v.hoaDon] : '' })); };
        const chay = async ghi => {
          lay();
          try {
            const r = await goi('mk_doi_soat', { ct: c.ma, rows: rowsDs, tenFile, xacNhan: ghi });
            const tt = r.tomTat, ct = r.chiTiet;
            const nhom = (k, ten) => ct[k].length ? `<details><summary><b>${so(ct[k].length)}</b> ${ten}</summary><div class="mmk-ls mmk-cuon-dai" style="margin-top:6px">${ct[k].slice(0, 100).map(x => `<div><span class="mmk-ma" style="font-size:13px">${esc(x.ma)}</span> · ${esc(chuNgay(x.ngay))} · ${esc(x.cn || '')}${x.hoaDon ? ' · HĐ ' + esc(x.hoaDon) : ''}${x.cnCap ? ' · khách chọn ' + esc(x.cnCap) : ''}${x.han ? ' · hạn ' + ngay(x.han) : ''}</div>`).join('')}</div></details>` : '';
            $('mmkDsKq').innerHTML = `<div class="mmk-tile"><div><b>${so(tt.soDong)}</b><span>dòng trong file</span></div><div><b>${so(tt.khop)}</b><span>${ghi ? 'mã đã đánh dấu dùng' : 'mã sẽ đánh dấu dùng'}</span></div>
              <div><b>${so(tt.daDungTruoc)}</b><span>đã đối soát trước đó</span></div><div class="${tt.chuaCap ? 'xau' : ''}"><b>${so(tt.chuaCap)}</b><span>dùng mà web chưa cấp</span></div>
              <div class="${tt.khacChiNhanh ? 'xau' : ''}"><b>${so(tt.khacChiNhanh)}</b><span>khác chi nhánh khách chọn</span></div><div class="${tt.quaHan ? 'xau' : ''}"><b>${so(tt.quaHan)}</b><span>dùng quá hạn</span></div>
              <div><b>${so(tt.khongCoTrongKho + tt.khacChuongTrinh)}</b><span>không thuộc kho chương trình này</span></div></div>
              ${nhom('chuaCap', 'mã iPOS báo đã dùng nhưng website chưa từng cấp (có thể bị lộ)')}${nhom('khacChiNhanh', 'mã dùng khác chi nhánh khách chọn')}${nhom('quaHan', 'mã dùng quá hạn')}${nhom('daHuy', 'mã đã hủy vẫn dùng')}${nhom('khongCoTrongKho', 'mã không có trong kho')}${nhom('khacChuongTrinh', 'mã của chương trình khác')}`;
            $('mmkDsGhi').disabled = ghi || !tt.khop;
            if (ghi) { C.toast('Đã ghi đối soát', 'ok'); taiLs(); }
          } catch (e) { $('mmkDsKq').innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
        };
        $('mmkDsKiem').onclick = () => chay(false);
        $('mmkDsGhi').onclick = () => { if (confirm('Ghi kết quả đối soát (đánh dấu các mã khớp là Đã dùng)?')) chay(true); };
        $('mmkDsKq').innerHTML = '<div class="mmk-goiy">Kiểm tra lại các cột rồi bấm "Kiểm tra".</div>';
      } catch (e) { $('mmkDsKq').innerHTML = '<div class="mmk-canh">Không đọc được file: ' + esc(e.message || e) + '</div>'; }
    };
    const taiLs = async () => {
      try {
        const r = await goi('mk_doi_soat_ls', { ct: c.ma });
        $('mmkDsLs').innerHTML = r.data.length ? dsDai(r.data.map(x => { const t = `🧾 ${esc(x.tenFile || '—')} · ${so(x.soDong)} dòng · <b>${so(x.soKhop)}</b> mã đánh dấu dùng · ${so(x.tomTat.chuaCap || 0)} mã web chưa cấp · ${esc(x.nguoi)} · ${ngayGio(x.luc)}`; return `<div data-k="${dk(t)}">${t}</div>`; }), { goiY: 'Tìm theo tên file, người làm…' }) : '<div class="mmk-trong" style="padding:16px">Chưa đối soát lần nào.</div>';
      } catch (e) { $('mmkDsLs').innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
    };
    taiLs();
  }

  /* ─── Menu chi nhánh (25/12/2026): đăng ảnh / PDF (tự tách trang), ẩn/hiện ─── */
  const MENU_TRANG_TOI_DA = 40;
  let PDF_TAI = null, MN_BAN = false;
  const napPdf = () => window.pdfjsLib ? Promise.resolve() : (PDF_TAI = PDF_TAI || new Promise((ok, loi) => {
    const sc = document.createElement('script'); sc.src = 'mod/pdf/pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'mod/pdf/pdf.worker.min.js'; ok(); };
    sc.onerror = () => { PDF_TAI = null; sc.remove(); loi(new Error('THU_LAI')); }; document.head.appendChild(sc);
  }));
  const ttMenu = x => x.trangThai === 'an' ? ['#6B7280', 'Đang ẩn'] : x.trangThai === 'hien' && x.soTrang ? ['#15803D', 'Đang hiện · ' + x.soTrang + ' trang']
    : x.coLinkCu ? ['#C2610C', 'Còn dùng link Drive cũ'] : ['#B3122C', 'Chưa có menu'];
  async function veMenu(el) {
    if (!el.firstChild) el.innerHTML = '⏳';
    try {
      const r = await goi('mk_menu_ds');
      const dem = t => r.data.filter(x => ttMenu(x)[1].startsWith(t)).length;
      el.innerHTML = `<div class="mmk-goiy">Menu khách xem trên trang chủ lấy từ đây. Đăng ảnh hoặc PDF (PDF tự tách từng trang). Đang hiện: ${dem('Đang hiện')} · đang ẩn: ${dem('Đang ẩn')} · còn link Drive: ${dem('Còn dùng')} · chưa có: ${dem('Chưa có')}.</div>`
        + dsDai(r.data.map(x => { const [mau, chu] = ttMenu(x); return `<div class="mmk-the" style="--m:${mau}" data-k="${dk(x.ten + ' ' + x.khuVuc + ' ' + chu)}"><h4>${esc(x.ten)}</h4>
          <div><span class="mmk-chip">${esc(chu)}</span> <small style="color:var(--txt-mute)">${esc(x.khuVuc)}${x.capNhat ? ' · đăng ' + ngayGio(x.capNhat) : ''}</small></div>
          <div class="mmk-nut"><button class="btn btn-sm" type="button" data-mn="${esc(x.id)}" data-ten="${esc(x.ten)}">Quản lý menu</button></div></div>`; }),
          { lop: 'mmk-luoi', goiY: 'Tìm chi nhánh, khu vực, "drive", "ẩn"…' });
      el.querySelectorAll('[data-mn]').forEach(b => b.onclick = () => moMenu(b.dataset.mn, b.dataset.ten));
    } catch (e) { el.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }
  async function moMenu(cn, ten) {
    const lop = moLop('Menu · ' + esc(ten), '<div class="mmk-mn">⏳</div>'), noi = lop.querySelector('.mmk-mn');
    const taiDs = () => { if (TAB === 'menu' && $('mmkNoi')) veMenu($('mmkNoi')); };
    let d;
    const ve = () => {
      const n = d.trang.length, an = d.trangThai === 'an';
      const chu = an ? 'Đang ẩn: khách không thấy nút Xem menu.' : n ? 'Đang hiện trên trang chủ.' : d.linkCu ? 'Chưa đăng trên BMB, trang chủ đang dùng link Drive cũ. Đăng menu ở đây là trang chủ chuyển sang dùng bản này.' : 'Chưa có menu, khách không thấy nút Xem menu.';
      const nut = 'all:unset;cursor:pointer;background:rgba(0,0,0,.65);color:#fff;border-radius:8px;padding:4px 10px;font-size:13px';
      noi.innerHTML = `<div class="mmk-goiy" style="margin:0">${chu}${d.linkCu && /^https:\/\//.test(d.linkCu) ? ` <a href="${esc(d.linkCu)}" target="_blank" rel="noopener">Mở Drive cũ</a>` : ''}</div>
        <div class="mmk-nut" style="margin:0"><button class="btn btn-y" type="button" data-viec="thay">⬆️ ${n ? 'Thay menu mới' : 'Đăng menu'}</button>
          ${n ? '<button class="btn" type="button" data-viec="them">＋ Thêm trang</button>' : ''}
          ${an ? '<button class="btn" type="button" data-viec="hien">👁 Hiện lại menu</button>' : n || d.linkCu ? '<button class="btn" type="button" data-viec="an">🙈 Ẩn menu</button>' : ''}</div>
        <input type="file" accept="image/*,application/pdf,.pdf" multiple hidden>
        <div class="mmk-mn-tien" role="status" style="font-weight:700"></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;max-height:min(520px,55vh);overflow:auto">${d.trang.map((t, i) => `<figure style="margin:0;position:relative">
          <a href="${esc(t.url)}" target="_blank" rel="noopener"><img src="${esc(t.url)}" alt="Trang ${i + 1}" loading="lazy" style="width:100%;height:180px;object-fit:contain;background:var(--surface);border:1px solid var(--line);border-radius:10px"></a>
          <button type="button" aria-label="Xoá trang ${i + 1}" data-trang="${t.id}" data-lam="xoa" style="${nut};position:absolute;top:5px;right:5px">✕</button>
          <figcaption style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:12.5px">
            <button type="button" aria-label="Đưa trang ${i + 1} lên trước" data-trang="${t.id}" data-lam="truoc" style="${nut}">◀</button><span>Trang ${i + 1}</span>
            <button type="button" aria-label="Đưa trang ${i + 1} ra sau" data-trang="${t.id}" data-lam="sau" style="${nut}">▶</button></figcaption></figure>`).join('')}</div>`;
      const chonFile = noi.querySelector('input[type=file]');
      let cheDo = 'thay';
      noi.querySelectorAll('[data-viec]').forEach(b => b.onclick = async () => {
        if (MN_BAN) return;
        const v = b.dataset.viec;
        if (v === 'thay' || v === 'them') { cheDo = v; chonFile.click(); return; }
        try { d = await goi('mk_menu_an_hien', { cn, hien: v === 'hien' }); C.toast(v === 'hien' ? 'Đã hiện menu' : 'Đã ẩn menu', 'ok'); ve(); taiDs(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
      });
      chonFile.onchange = async () => { const fs = [...chonFile.files]; chonFile.value = ''; if (fs.length) await dang(fs, cheDo); };
      noi.querySelectorAll('[data-trang]').forEach(b => b.onclick = async () => {
        if (MN_BAN) return;
        if (b.dataset.lam === 'xoa' && !confirm('Xoá trang menu này?')) return;
        try { d = await goi('mk_menu_trang', { id: +b.dataset.trang, viec: b.dataset.lam }); ve(); taiDs(); } catch (e) { C.toast(loiTxt(e), 'bad'); }
      });
    };
    /** Tải từng trang vào bản nháp, đủ hết mới chốt: lỗi hay đóng cửa sổ giữa chừng thì menu cũ còn nguyên. */
    const dang = async (files, cheDo) => {
      if (cheDo === 'thay' && d.trang.length && !confirm('Thay toàn bộ menu của ' + ten + ' bằng file vừa chọn?')) return;
      const tien = noi.querySelector('.mmk-mn-tien'), cac = [...noi.querySelectorAll('button')];
      MN_BAN = true; cac.forEach(x => x.disabled = true);
      const mo = [];
      try {
        tien.textContent = 'Đang đọc file…';
        let tong = 0;
        for (const f of files) {
          if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
            await napPdf();
            let doc; try { doc = await window.pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise; } catch (e) { throw new Error('PDF_HONG'); }
            mo.push({ doc }); tong += doc.numPages;
          } else { mo.push({ f }); tong++; }
        }
        if (tong + (cheDo === 'them' ? d.trang.length : 0) > MENU_TRANG_TOI_DA) throw new Error('MENU_QUA_TRANG');
        const ids = [];
        const gui = async anh => {
          if (!noi.isConnected) throw new Error('DA_DONG');
          tien.textContent = 'Đang tải trang ' + (ids.length + 1) + '/' + tong + '… (đừng đóng cửa sổ)';
          ids.push((await goi('mk_menu_tai', { cn, anh })).id);
        };
        for (const m of mo) {
          if (m.doc) for (let p = 1; p <= m.doc.numPages; p++) await gui(await trangPdf(m.doc, p));
          else await gui(await anhMenu(m.f));
        }
        d = await goi('mk_menu_chot', { cn, ids, cheDo });
        C.toast('Đã đăng ' + ids.length + ' trang menu', 'ok'); ve(); taiDs();
      } catch (e) {
        if (e.message !== 'DA_DONG') { C.toast(loiTxt(e), 'bad'); tien.textContent = 'Chưa đăng được, menu cũ giữ nguyên. ' + loiTxt(e); }
      } finally {
        MN_BAN = false; cac.forEach(x => x.disabled = false);
        mo.forEach(m => m.doc && m.doc.destroy());
      }
    };
    try { d = await goi('mk_menu_xem', { cn }); ve(); } catch (e) { noi.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }
  /** Cỡ lưu: rộng tối đa 1600, tối đa ~6 triệu điểm ảnh — đủ đọc chữ nhỏ, ảnh dài không bị bóp hẹp. */
  const tiLeMenu = (w, h) => Math.min(1600 / w, Math.sqrt(6e6 / (w * h)));
  async function anhMenu(f) {
    let bmp; try { bmp = await createImageBitmap(f); } catch (e) { throw new Error('ANH_SAI_DINH_DANG'); }
    const tl = Math.min(1, tiLeMenu(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * tl); c.height = Math.round(bmp.height * tl);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    return c.toDataURL('image/jpeg', .84);
  }
  async function trangPdf(doc, so) {
    const pg = await doc.getPage(so), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: tiLeMenu(v0.width, v0.height) });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    await pg.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v, background: '#fff' }).promise;
    pg.cleanup();
    return c.toDataURL('image/jpeg', .84);
  }

  /* ─── Banner trang chủ ─── */
  function nenAnh(file) {
    return new Promise((ok, loi) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const s = Math.min(1, 1280 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', .86)); };
      img.onerror = () => { URL.revokeObjectURL(url); loi(new Error('ANH_SAI_DINH_DANG')); };
      img.src = url;
    });
  }
  function veTrangChu(el) {
    const b = D.banner || {}, dang = (D.data || []).find(x => x.trangThai === 'dang_chay');
    let anhMoi = '', xoaAnh = false;
    el.innerHTML = `<div class="mmk-goiy">Banner hiện ở đầu trang chủ boommusicbox.vn, thay chỗ logo lớn. Khách bấm nút sẽ sang trang trò chơi. Tắt banner thì trang chủ hiện lại logo như cũ. Có ảnh thì trang chủ dùng ảnh (nên là ảnh ngang khoảng 1600×600); không có ảnh thì dùng mẫu vòng quay đỏ vàng. Không ảnh hưởng phần đặt phòng.</div>
      <div class="mmk-the" style="--m:#B3122C"><div class="mmk-than" style="padding:0">
        <label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="mmkBnBat" ${b.bat ? 'checked' : ''}> Hiện banner trên trang chủ</label>
        <div class="mmk-hang"><label>Tiêu đề<input type="text" id="mmkBnTd" maxlength="80" value="${esc(b.tieuDe || 'Xoay lộc đón Tết 2027')}"></label>
          <label>Dòng phụ<input type="text" id="mmkBnPd" maxlength="160" value="${esc(b.phuDe || 'Quay miễn phí, nhận lộc đầu năm từ BOOM MUSICBOX')}"></label>
          <label>Chữ trên nút<input type="text" id="mmkBnNut" maxlength="30" value="${esc(b.nut || 'Quay ngay')}"></label></div>
        <label>Đường dẫn khi bấm<input type="text" id="mmkBnLink" value="${esc(b.link || (dang ? linkGame(dang) : (D.linkGame || LINK_GAME_MD)))}"></label>
        <label>Ảnh banner (tuỳ chọn, ngang khoảng 1600×600)<input type="file" id="mmkBnAnh" accept="image/*"></label>
        ${b.anh ? '<label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="mmkBnXoa"> Bỏ ảnh hiện tại</label>' : ''}
        <label>Địa chỉ trang trò chơi (dùng để tạo link từng chương trình)<input type="text" id="mmkLinkGame" value="${esc(D.linkGame || LINK_GAME_MD)}"></label>
        <h4 style="margin:4px 0 0">Xem trước</h4><div id="mmkBnXem"></div>
        <div class="mmk-nut"><button class="btn btn-y" type="button" id="mmkBnLuu">Lưu banner</button></div></div></div>`;
    const xemTruoc = () => {
      const anh = anhMoi || (xoaAnh ? '' : b.anh);
      $('mmkBnXem').innerHTML = `<div class="mmk-bn">${anh ? `<img src="${esc(anh)}" alt="">` : '<span style="font-size:52px">🧧</span>'}<div style="min-width:0"><b>${esc($('mmkBnTd').value)}</b><span>${esc($('mmkBnPd').value)}</span></div><span class="n">${esc($('mmkBnNut').value || 'Quay ngay')} →</span></div>
        ${$('mmkBnBat').checked ? '' : '<div class="mmk-canh">Banner đang tắt: trang chủ không hiện.</div>'}`;
    };
    ['mmkBnTd', 'mmkBnPd', 'mmkBnNut', 'mmkBnBat'].forEach(id => { $(id).oninput = xemTruoc; $(id).onchange = xemTruoc; });
    const xo = $('mmkBnXoa'); if (xo) xo.onchange = () => { xoaAnh = xo.checked; xemTruoc(); };
    $('mmkBnAnh').onchange = async () => { const f = $('mmkBnAnh').files[0]; if (!f) return; try { anhMoi = await nenAnh(f); xemTruoc(); } catch (e) { C.toast(loiTxt(e), 'bad'); } };
    xemTruoc();
    $('mmkBnLuu').onclick = async () => {
      try {
        const r = await goi('mk_banner_luu', { bat: $('mmkBnBat').checked, tieuDe: $('mmkBnTd').value, phuDe: $('mmkBnPd').value, nut: $('mmkBnNut').value,
          link: $('mmkBnLink').value.trim(), anh: anhMoi || '', xoaAnh, linkGame: $('mmkLinkGame').value.trim() });
        D.banner = r.banner; D.linkGame = $('mmkLinkGame').value.trim() || D.linkGame;
        C.toast('Đã lưu banner trang chủ', 'ok'); anhMoi = ''; veKhung();
      } catch (e) { C.toast(loiTxt(e), 'bad'); }
    };
  }

  /* ─── Phân quyền trong phòng ─── */
  const TEN_Q = { 'MARKETING.XEM': 'Xem', 'MARKETING.SOAN': 'Soạn chương trình', 'MARKETING.BAT_TAT': 'Bật/tắt', 'MARKETING.KHO_MA': 'Kho mã',
    'MARKETING.DOISOAT': 'Đối soát iPOS', 'MARKETING.BAOCAO': 'Báo cáo', 'MARKETING.XUAT': 'Xuất Excel', 'MARKETING.PHAN_QUYEN': 'Chia quyền', 'MARKETING.MENU': 'Menu' };
  async function vePhanQuyen(el) {
    el.innerHTML = '⏳';
    try {
      const r = await goi('mk_quyen_list');
      const VT = { nghiepvu: 'Cá nhân', giamsat: 'Giám sát chất lượng', admin: 'Quản trị', manager: 'Tài khoản chi nhánh' };
      const dsTk = r.taiKhoan.map(t => ({ v: t.taiKhoan, t: t.hoTen, phu: t.taiKhoan + ' · ' + (VT[t.vaiTro] || t.vaiTro || '') }));
      const nguoi = {};
      r.data.forEach(x => { (nguoi[x.taiKhoan] = nguoi[x.taiKhoan] || { hoTen: x.hoTen, ds: [] }).ds.push(x); });
      el.innerHTML = `<div class="mmk-the" style="--m:#6A1FA0"><h4>👥 Thêm người vào Phòng Marketing</h4>
          <div class="mmk-hang"><label>Tài khoản${oChon('mmkPqTk', dsTk, '', { goiY: 'Gõ tên hoặc tên đăng nhập…' })}</label>
            <label>Vai trong phòng<select id="mmkPqBo">${Object.entries(r.boQuyen).map(([k, v]) => `<option value="${k}">${esc(v.ten)}</option>`).join('')}</select></label></div>
          <div class="mmk-dong" id="mmkPqMoTa" style="font-size:12.5px"></div>
          <div class="mmk-nut"><button class="btn btn-y" type="button" id="mmkPqCap">Cấp quyền</button></div>
          <div class="mmk-goiy" style="margin-top:8px">Tài khoản người làm Marketing tạo ở Cài đặt → Tài khoản (vai Tài khoản cá nhân). Quyền "phân quyền" chỉ quản trị IT cấp. Trưởng phòng luôn có quyền Menu; muốn giao cho nhân viên thì chọn vai "Phụ trách menu chi nhánh" (cộng thêm vào quyền đang có).</div></div>
        <h4 style="margin:14px 0 6px">Đang có quyền Marketing</h4>
        ${Object.keys(nguoi).length ? dsDai(Object.entries(nguoi).map(([tk, n]) => `<div class="mmk-the" style="--m:#6A1FA0" data-k="${dk(n.hoTen + ' ' + tk)}"><h4>${esc(n.hoTen)} <small style="color:var(--txt-mute)">${esc(tk)}</small></h4>
          <div>${n.ds.map(x => `<span class="mmk-chip" title="${esc(x.quyenTen)}">${esc(TEN_Q[x.quyen] || x.quyen.replace('MARKETING.', ''))}${x.quyen !== 'MARKETING.PHAN_QUYEN' ? `<button type="button" data-thu="${x.id}" title="Thu quyền">✕</button>` : ''}</span>`).join('')}</div></div>`), { lop: 'mmk-luoi', nguong: 4, goiY: 'Tìm người trong phòng…' }) : '<div class="mmk-trong">Chưa có ai.</div>'}`;
      ganOChon('mmkPqTk', dsTk);
      const moTa = () => { const b = r.boQuyen[$('mmkPqBo').value]; $('mmkPqMoTa').innerHTML = b ? b.quyen.map(q => '• ' + esc(r.danhMuc[q])).join('<br>') : ''; };
      $('mmkPqBo').onchange = moTa; moTa();
      $('mmkPqCap').onclick = async () => {
        const tk = $('mmkPqTk').value; if (!tk) return C.toast('Chọn tài khoản', 'bad');
        try { const x = await goi('mk_quyen_cap', { taikhoan: tk, boQuyen: $('mmkPqBo').value }); C.toast(x.them ? 'Đã cấp ' + x.them + ' quyền' : 'Người này đã có đủ các quyền đó', 'ok'); vePhanQuyen(el); } catch (e) { C.toast(loiTxt(e), 'bad'); }
      };
      el.querySelectorAll('[data-thu]').forEach(b => b.onclick = async () => {
        if (!confirm('Thu quyền này? Có hiệu lực ngay.')) return;
        try { await goi('mk_quyen_thu', { id: +b.dataset.thu }); C.toast('Đã thu quyền', 'ok'); vePhanQuyen(el); } catch (e) { C.toast(loiTxt(e), 'bad'); }
      });
    } catch (e) { el.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }

  /* ─── Lịch sử ─── */
  const LS_ICON = { TAO: '✨', SUA: '✏️', TRANG_THAI: '🔁', NHAP_KHO: '📥', HUY_MA: '⛔', DOI_SOAT: '🧾', BANNER: '🏮', PHAN_QUYEN: '👥', XUAT: '⬇️', MENU: '🍹' };
  async function veLichSu(el) {
    el.innerHTML = '⏳';
    try {
      const r = await goi('mk_lich_su', {});
      el.innerHTML = r.data.length ? dsDai(r.data.map(x => { const t = `${LS_ICON[x.hanhDong] || '•'} <b>${ngayGio(x.luc)}</b> · ${esc(x.nguoi)}${x.ct ? ' · ' + esc(x.ct) : ''}<br>${esc(chuNgay(x.noiDung))}`; return `<div data-k="${dk(t)}">${t}</div>`; }), { goiY: 'Tìm theo người, nội dung, ngày…' }) : '<div class="mmk-trong">Chưa có thay đổi nào.</div>';
    } catch (e) { el.innerHTML = '<div class="mmk-canh">' + esc(loiTxt(e)) + '</div>'; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.marketing = {
    mo: function (khung, ctx, view) {
      C = ctx; K = khung; napCSS();
      if (view) TAB = view;
      if (!D) K.innerHTML = '<div class="mmk-trong"><div class="big">🧧</div>Đang tải Marketing…</div>';
      taiLai();
    },
    dongKhiBack: function () { return LOP.length ? dongLop(true) : false; }
  };
})();
