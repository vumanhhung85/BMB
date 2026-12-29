/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MODULE "ĐÀO TẠO" — cắm vào vỏ admin.html (28/12/2026, lần 1 = đợt 1 + 2).
   - Học viên (nhân viên có tài khoản riêng trong Nhân sự): Học của tôi, học video YouTube (ghi đoạn đã xem thật, xem tiếp),
     PDF lật trang, tài liệu, link, bài kiểm tra có giờ, bài thực hành (file, ghi âm, video ngắn, link).
   - Quản lý trực tiếp (đứng đầu / phó đơn vị): Đội của tôi, nhắc học.
   - Phòng L&D theo quyền DAOTAO.*: Khóa học (NOIDUNG), Ngân hàng câu hỏi (NOIDUNG), Gán khóa (GAN), Chấm bài (CHAM / giảng
     viên của khóa), Báo cáo + xuất Excel (BAOCAO), Phân quyền trong phòng (PHAN_QUYEN). Máy chủ kiểm lại mọi thao tác.
   Mọi id/lớp CSS bắt đầu bằng "mdt". Đăng ký window.BMB_MOD.daotao = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, T = null, TAB = '', LOP = [], DUNG = [];
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ngay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const ngayGio = s => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + ' ' + m[4] + ':' + m[5] : ''; };
  const so = n => Number(n || 0).toLocaleString('vi-VN');
  const p2 = n => String(n).padStart(2, '0');
  const homNay = (cong = 0) => { const d = new Date(Date.now() + cong * 864e5); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const phutGiay = g => { g = Math.max(0, Math.round(g || 0)); const h = Math.floor(g / 3600), mi = Math.floor(g % 3600 / 60), s = g % 60; return (h ? h + ':' + p2(mi) : mi) + ':' + p2(s); };
  const dungLuong = b => b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const dk = t => esc(khongDau(String(t).replace(/<[^>]+>/g, ' ')));
  const coQ = q => !!(T && T.quyen && T.quyen[q]);

  const LOI = {
    FORBIDDEN: 'Tài khoản này không có quyền làm việc này.', KHONG_TIM_THAY: 'Không tìm thấy (có thể vừa bị đổi). Tải lại thử.',
    CAN_TEN: 'Nhập tên.', HAN_SAI: 'Hạn chưa đúng (chọn ngày sau hôm nay, hoặc 1–365 ngày).', GIANG_VIEN_SAI: 'Có giảng viên không còn tài khoản.',
    KHOA_CHUA_CO_BAI: 'Khóa chưa có bài nào đang hiện.', BAI_THIEU_NGUON: 'Còn bài thiếu nội dung (video, file hoặc câu hỏi).', TRANG_THAI_SAI: 'Trạng thái chưa đúng.',
    LINK_YOUTUBE_SAI: 'Link YouTube chưa đúng. Dán link dạng youtu.be/… hoặc youtube.com/watch?v=…', FILE_CHUA_TAI_XONG: 'File chưa tải xong.', CAN_FILE_PDF: 'Bài PDF cần file PDF.',
    LINK_SAI: 'Đường dẫn phải bắt đầu bằng https://', THI_CAN_CAU_HOI: 'Chọn câu hỏi hoặc nhóm câu hỏi + số câu.', THIEU_CAU_HOI: 'Nhóm đã chọn chưa đủ số câu.',
    CAN_DE_BAI: 'Nhập đề bài thực hành.', LOAI_BAI_SAI: 'Loại bài chưa đúng.', CAN_NOI_DUNG: 'Nhập nội dung câu hỏi.', CAN_2_LUA_CHON: 'Cần ít nhất 2 lựa chọn.',
    CAN_DAP_AN: 'Đánh dấu đáp án đúng.', MOT_DAP_AN: 'Loại một đáp án chỉ chọn 1 đáp án đúng.', DIEM_SAI: 'Điểm chưa đúng.', FILE_TRONG: 'File không có dòng nào.',
    QUA_NHIEU_DONG: 'Tối đa 2.000 câu mỗi lần nhập.', KHONG_CO_CAU_HOP_LE: 'Không có câu nào hợp lệ để nhập.', KHOA_CHUA_MO: 'Khóa phải ở trạng thái Đang mở mới gán được.',
    NGOAI_PHAM_VI: 'Có người/đơn vị nằm ngoài phạm vi bạn được gán.', KHONG_CO_AI: 'Không có ai khớp đối tượng này.', BAI_DANG_KHOA: 'Bài này mở khi học xong các bài trước.',
    XEM_THU_KHONG_THI: 'Đang xem thử: không làm bài kiểm tra.', DA_DAT: 'Bạn đã đạt bài này rồi.', HET_LUOT: 'Đã hết lượt làm bài.', THI_CHUA_CO_CAU: 'Bài kiểm tra chưa có câu hỏi.',
    DA_NOP: 'Bài đã nộp rồi.', CHUA_CO_KHO: 'Máy chủ chưa có kho file Đào tạo (cần tạo kho bmb-daotao).', LOAI_FILE_SAI: 'Loại file này chưa nhận.', FILE_QUA_LON: 'File quá lớn.',
    QUA_NHIEU_FILE_DANG_TAI: 'Đang có nhiều file tải dở, đợi chút rồi thử lại.', PHAN_SAI: 'Tải file bị lỗi, thử lại.', THIEU_PHAN: 'File tải chưa đủ, thử lại.',
    FILE_DA_NOP: 'File đã nằm trong bài nộp.', FILE_DANG_DUNG: 'File đang dùng trong bài học.', DANG_CHO_CHAM: 'Bài đang chờ chấm, chưa nộp thêm được.',
    QUA_NHIEU_FILE: 'Tối đa 5 file mỗi lần nộp.', CAN_FILE_HOAC_LINK: 'Đính kèm file hoặc dán link.', DA_CHAM: 'Bài này đã được chấm.', KET_QUA_SAI: 'Chọn kết quả.',
    CAN_NHAN_XET: 'Ghi nhận xét để học viên biết cần sửa gì.', KHONG_CON_PHAI_HOC: 'Người này không còn khóa đang học.', VUA_NHAC: 'Vừa nhắc rồi, mai nhắc lại nhé.',
    CHUA_CO_TAI_KHOAN: 'Người này chưa có tài khoản nên chưa nhận được tin.', KHONG_TU_CAP: 'Không tự cấp quyền cho chính mình.', KHONG_TU_THU: 'Không tự thu quyền của chính mình.',
    QUYEN_KHONG_HOP_LE: 'Chỉ cấp được quyền Đào tạo.', KHONG_CO_TAI_KHOAN: 'Tài khoản không hợp lệ (tài khoản chi nhánh/quầy không cấp được).',
    XEM_NHU_CHI_DOC: 'Đang xem như: chỉ xem.', CHUA_HO_TRO: 'Máy chủ chưa có chức năng này (Worker chưa cập nhật bản mới).'
  };
  const loiTxt = e => LOI[e && e.message] || (e && e.message && !/^[A-Z_]+$/.test(e.message) ? e.message : 'Lỗi: ' + ((e && e.message) || 'không rõ'));
  async function goi(action, body, lanThu) {
    let j;
    for (let lan = 1; lan <= (lanThu || 1); lan++) {
      try { j = await C.api(Object.assign({ action }, body || {})); break; }
      catch (e) { if (lan >= (lanThu || 1)) throw e; await new Promise(r => setTimeout(r, 1200 * lan)); }
    }
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }

  /* ─────────── giao diện chung ─────────── */
  const MAU = ['#2563eb', '#7c3aed', '#0d9488', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#ca8a04'];
  const mauKhoa = k => k.mau || MAU[Math.abs([...String(k.ma || k.ten)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)) % MAU.length];
  const IC_BAI = { video: '🎬', pdf: '📄', tai_lieu: '📎', link: '🔗', thi: '📝', thuc_hanh: '🎯' };
  const CSS = `
.mdt{animation:mdtLen .35s both;--dt:#2563eb;--dt2:#7c3aed}
@keyframes mdtLen{from{opacity:0;transform:translateY(8px)}}
.mdt-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#EEF4FF;background:radial-gradient(circle at 90% 0%,rgba(147,197,253,.45),transparent 45%),linear-gradient(120deg,#1e3a8a 0%,#2563eb 55%,#7c3aed 100%);box-shadow:var(--shadow)}
.mdt-hero::before{content:"";position:absolute;inset:-60%;background:conic-gradient(from 0deg,transparent,rgba(191,219,254,.25),transparent 22%);animation:mdtXoay 14s linear infinite;pointer-events:none}
.mdt-hero .bay{position:absolute;right:14px;top:6px;font-size:58px;opacity:.3;animation:mdtNay 4s ease-in-out infinite;pointer-events:none}
.mdt-hero .bay2{position:absolute;right:90px;bottom:-6px;font-size:40px;opacity:.22;animation:mdtNay 5s ease-in-out infinite reverse;pointer-events:none}
@keyframes mdtXoay{to{transform:rotate(360deg)}}
@keyframes mdtNay{50%{transform:translateY(-7px) rotate(-6deg)}}
.mdt-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#fff}
.mdt-hero p{position:relative;margin:0;opacity:.92;font-size:13.5px;max-width:760px}
.mdt-kpi{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-top:14px}
.mdt-kpi>div{background:rgba(255,255,255,.14);border:1px solid rgba(191,219,254,.4);border-radius:14px;padding:10px 12px;backdrop-filter:blur(2px)}
.mdt-kpi b{display:block;font:800 24px/1 'Baloo 2',sans-serif;color:#fff}.mdt-kpi span{font-size:12px;opacity:.95}
.mdt-kpi .do b{color:#fecaca}
.mdt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mdt-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer;transition:all .15s;position:relative}
.mdt-tabs button.on{background:var(--dt);color:#fff;border-color:var(--dt);box-shadow:0 6px 16px -8px var(--dt)}
.mdt-tabs button i{font-style:normal;display:inline-flex;min-width:18px;height:18px;align-items:center;justify-content:center;border-radius:99px;background:#dc2626;color:#fff;font-size:11px;padding:0 5px;margin-left:5px}
.mdt-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.mdt-the{position:relative;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px;box-shadow:var(--shadow-sm);min-width:0;overflow:hidden;animation:mdtLen .3s both;transition:transform .15s,box-shadow .15s}
.mdt-the:has(.mdt-oc){overflow:visible}.mdt-the:has(.mdt-oc)::before{border-radius:18px 18px 0 0}
.mdt [hidden],.mdt-lop [hidden]{display:none!important}
.mdt-the.bam{cursor:pointer}.mdt-the.bam:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mdt-the::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--m,#2563eb),color-mix(in srgb,var(--m,#2563eb) 55%,#fff))}
.mdt-the .bia{position:absolute;right:-8px;top:8px;font-size:54px;opacity:.12;transform:rotate(12deg);pointer-events:none}
.mdt-the h4{margin:4px 0 6px;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif;display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding-right:30px}
.mdt-nhan{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#64748b);border-radius:999px;padding:2px 9px;white-space:nowrap}
.mdt-nhan.xam{background:var(--sel);color:var(--txt)}.mdt-nhan.do{background:#dc2626}.mdt-nhan.vang{background:#d97706}.mdt-nhan.xanh{background:#16a34a}.mdt-nhan.tim{background:#7c3aed}
.mdt-dong{display:flex;gap:6px;align-items:baseline;font-size:13px;margin:4px 0;color:var(--txt-dim);flex-wrap:wrap}
.mdt-thanh{height:9px;border-radius:99px;background:var(--hover);overflow:hidden;margin:8px 0 4px}
.mdt-thanh i{display:block;height:100%;background:linear-gradient(90deg,#60a5fa,var(--m,#2563eb));border-radius:99px;transition:width .7s cubic-bezier(.2,.8,.2,1)}
.mdt-nut{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center}
.mdt-trong{text-align:center;padding:34px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mdt-trong .big{font-size:44px;animation:mdtNay 3s ease-in-out infinite;display:inline-block}
.mdt-goiy{background:var(--info-bg);color:var(--info);border-radius:12px;padding:9px 12px;font-size:13px;margin-bottom:12px}
.mdt-canh{background:var(--warn-bg);color:var(--warn);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mdt-loi{background:var(--bad-bg,#fee2e2);color:var(--bad,#b91c1c);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mdt-bang{width:100%;border-collapse:collapse;font-size:13px;background:var(--surface)}
.mdt-bang th,.mdt-bang td{padding:8px 10px;border-bottom:1px solid var(--line-soft);text-align:left;vertical-align:middle}
.mdt-bang th{background:var(--sel);font-weight:800;white-space:nowrap;position:sticky;top:0;z-index:1}
.mdt-bang td.so,.mdt-bang th.so{text-align:right;font-variant-numeric:tabular-nums}
.mdt-cuon{overflow:auto;border-radius:14px;border:1px solid var(--line-soft);margin:8px 0;max-height:60vh;overscroll-behavior:contain}
.mdt-cuon-dai{max-height:58vh;overflow:auto;overscroll-behavior:contain;display:grid;gap:8px;padding:2px}
.mdt-loc{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.mdt-loc input[type=search]{flex:1 1 220px;min-width:0}
.mdt-dem{font-size:12.5px;color:var(--txt-mute)}
.mdt-hang{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.mdt-lop{--dt:#2563eb;--dt2:#7c3aed;position:fixed;inset:0;z-index:180;background:var(--overlay);display:flex;align-items:flex-end;justify-content:center;animation:mdtMo .18s both}
@keyframes mdtMo{from{opacity:0}}
.mdt-tam{width:min(820px,100%);max-height:95vh;overflow:auto;background:var(--bg);border-radius:22px 22px 0 0;box-shadow:0 -20px 60px -20px rgba(0,0,0,.5);animation:mdtKeo .25s both}
.mdt-tam.rong{width:min(1100px,100%)}
@media(min-width:900px){.mdt-lop{align-items:center}.mdt-tam{border-radius:22px;max-height:92vh}}
@keyframes mdtKeo{from{transform:translateY(50px);opacity:0}}
.mdt-dau{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:12px 16px;background:linear-gradient(90deg,#1e3a8a,#2563eb 60%,#7c3aed);color:#fff}
.mdt-dau h3{margin:0;font:800 17px/1.2 'Baloo 2',sans-serif;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.mdt-dau button{all:unset;cursor:pointer;font-size:22px;padding:0 6px}
.mdt-than{padding:14px 16px 18px;display:grid;gap:10px}
.mdt-than label{font-weight:700;font-size:13px;display:grid;gap:4px}
.mdt-than label.ngang{display:flex;gap:8px;align-items:center;font-weight:600}
.mdt-cuoi{position:sticky;bottom:0;display:flex;gap:8px;justify-content:flex-end;padding:10px 16px;background:var(--bg);border-top:1px solid var(--line-soft);flex-wrap:wrap;z-index:4}
.mdt input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]),.mdt select,.mdt textarea,.mdt-lop input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]),.mdt-lop select,.mdt-lop textarea{padding:10px 12px;border-radius:12px;background:var(--input-bg,var(--surface));border:1.5px solid var(--line);font:500 14.5px/1.3 inherit;color:var(--txt);width:100%;min-width:0;box-sizing:border-box}
.mdt input:focus,.mdt select:focus,.mdt textarea:focus,.mdt-lop input:focus,.mdt-lop select:focus,.mdt-lop textarea:focus{border-color:var(--dt,#2563eb);outline:none;box-shadow:0 0 0 3px rgba(37,99,235,.15)}
.mdt-lop textarea{min-height:80px;resize:vertical}
.mdt-chip{display:inline-flex;align-items:center;gap:4px;background:var(--sel);color:var(--txt);border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:700;margin:2px 3px 2px 0;border:1px solid transparent;cursor:pointer;user-select:none}
.mdt-chip.on{background:var(--dt,#2563eb);color:#fff}
.mdt-chip button{all:unset;cursor:pointer;font-weight:900;padding:0 2px;opacity:.7}
.mdt-hop-chon{max-height:240px;overflow:auto;background:var(--surface);border:1px solid var(--line-soft);border-radius:12px;padding:6px;display:grid;gap:2px;overscroll-behavior:contain}
.mdt-hop-chon label{font-weight:500 !important;display:flex !important;gap:8px;align-items:center;padding:5px 6px;border-radius:8px;cursor:pointer}
.mdt-hop-chon label:hover{background:var(--hover)}
.mdt-hop-chon small{color:var(--txt-mute);margin-left:auto;text-align:right}
.mdt-oc{position:relative;min-width:0}
.mdt-oc-nut{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:10px 12px;border-radius:12px;background:var(--input-bg,var(--surface));border:1.5px solid var(--line);font:600 14.5px/1.3 inherit;color:var(--txt);cursor:pointer;min-height:42px}
.mdt-oc-nut span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mdt-oc-nut::after{content:"▾";color:var(--txt-mute);flex:none}
.mdt-oc-bang{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:30;background:var(--surface);border:1.5px solid var(--line);border-radius:14px;box-shadow:var(--shadow);padding:8px;min-width:240px}
.mdt-oc-ds{max-height:260px;overflow:auto;display:grid;gap:2px;margin-top:6px;overscroll-behavior:contain}
.mdt-oc-ds button{all:unset;cursor:pointer;padding:8px 10px;border-radius:9px;font-size:14px;line-height:1.3;overflow-wrap:anywhere}
.mdt-oc-ds button small{display:block;color:var(--txt-mute);font-size:12px}
.mdt-oc-ds button:hover,.mdt-oc-ds button.tro{background:var(--sel)}.mdt-oc-ds button.chon{background:var(--dt,#2563eb);color:#fff}
.mdt-the:has(.mdt-oc-bang:not([hidden])),label:has(.mdt-oc-bang:not([hidden])),.mdt-loc:has(.mdt-oc-bang:not([hidden])){position:relative;z-index:60}
.mdt-vong{--p:0;width:74px;height:74px;border-radius:50%;background:conic-gradient(var(--m,#2563eb) calc(var(--p)*1%),var(--hover) 0);display:grid;place-items:center;flex:none;transition:--p .8s}
.mdt-vong b{width:58px;height:58px;border-radius:50%;background:var(--surface);display:grid;place-items:center;font:800 17px/1 'Baloo 2',sans-serif}
.mdt-dau-khoa{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.mdt-cd{margin:14px 0 6px;font:800 14px/1.2 'Baloo 2',sans-serif;color:var(--txt-dim);display:flex;align-items:center;gap:8px}
.mdt-cd::after{content:"";flex:1;height:1px;background:var(--line-soft)}
.mdt-bai{display:flex;gap:10px;align-items:center;padding:10px 12px;background:var(--surface);border:1px solid var(--line-soft);border-radius:14px;margin:6px 0;cursor:pointer;transition:all .15s}
.mdt-bai:hover{border-color:var(--m,#2563eb);transform:translateX(2px)}
.mdt-bai.khoa{opacity:.55;cursor:not-allowed}.mdt-bai.khoa:hover{transform:none;border-color:var(--line-soft)}
.mdt-bai .ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:19px;background:color-mix(in srgb,var(--m,#2563eb) 13%,transparent);flex:none}
.mdt-bai .ten{flex:1;min-width:0}.mdt-bai .ten b{display:block;font-size:14px;overflow-wrap:anywhere}.mdt-bai .ten small{color:var(--txt-mute);font-size:12px}
.mdt-bai .tt{flex:none;font-size:12px;font-weight:800}
.mdt-xong{color:#16a34a}
.mdt-vid{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:14px;overflow:hidden}
.mdt-vid>div,.mdt-vid iframe{position:absolute;inset:0;width:100%;height:100%}
.mdt-mo{position:absolute;z-index:3;pointer-events:none;color:rgba(255,255,255,.42);font:700 13px/1.2 sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.6);transition:left 1.8s ease,top 1.8s ease;white-space:nowrap;user-select:none}
.mdt-pdf{position:relative;background:#525659;border-radius:14px;overflow:hidden;min-height:300px;display:grid;place-items:center}
.mdt-pdf canvas{display:block;max-width:100%;height:auto;background:#fff;margin:10px auto;box-shadow:0 4px 18px rgba(0,0,0,.35)}
.mdt-pdf-thanh{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;margin:8px 0}
.mdt-cham-trang{display:flex;gap:3px;flex-wrap:wrap;justify-content:center;margin:4px 0}
.mdt-cham-trang i{width:10px;height:10px;border-radius:3px;background:var(--hover)}.mdt-cham-trang i.da{background:#16a34a}.mdt-cham-trang i.dang{background:#2563eb}
.mdt-cau{background:var(--surface);border:1px solid var(--line-soft);border-radius:16px;padding:12px 14px;display:grid;gap:8px}
.mdt-cau .hoi{font-weight:700;font-size:14.5px;overflow-wrap:anywhere}
.mdt-cau label{font-weight:500 !important;display:flex !important;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:12px;border:1.5px solid var(--line-soft);cursor:pointer;transition:all .12s}
.mdt-cau label:has(input:checked){border-color:var(--dt,#2563eb);background:rgba(37,99,235,.08)}
.mdt-cau label input{margin-top:2px;flex:none}
.mdt-dongho{position:sticky;top:52px;z-index:4;display:flex;justify-content:space-between;align-items:center;gap:10px;background:var(--bg);padding:8px 0;font-weight:800}
.mdt-dongho .gio{font:800 20px/1 ui-monospace,Menlo,monospace;padding:6px 12px;border-radius:12px;background:var(--sel)}
.mdt-dongho .gio.gap{background:#dc2626;color:#fff;animation:mdtNhay 1s infinite}
@keyframes mdtNhay{50%{opacity:.6}}
.mdt-kq{text-align:center;padding:18px;border-radius:18px;background:var(--surface);border:1px solid var(--line-soft)}
.mdt-kq .vong-lon{width:130px;height:130px;margin:6px auto 10px}.mdt-kq .vong-lon b{width:104px;height:104px;font-size:28px}
.mdt-phao{position:fixed;top:-10px;z-index:400;width:9px;height:14px;border-radius:2px;pointer-events:none;animation:mdtRoi linear forwards}
@keyframes mdtRoi{to{transform:translateY(105vh) rotate(720deg);opacity:.2}}
.mdt-tl{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;background:var(--surface);border:1px solid var(--line-soft);font-size:13px;flex-wrap:wrap}
.mdt-tl .ten{flex:1 1 160px;min-width:0;overflow-wrap:anywhere}
.mdt-tien{height:6px;border-radius:99px;background:var(--hover);overflow:hidden}.mdt-tien i{display:block;height:100%;background:#2563eb;transition:width .3s}
.mdt-ghi{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px;border:1.5px dashed var(--line);border-radius:14px}
.mdt-ghi .cham{width:14px;height:14px;border-radius:50%;background:#dc2626;animation:mdtNhay 1s infinite}
.mdt-pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:800;white-space:nowrap}
.mdt-pill.xong{background:#dcfce7;color:#166534}.mdt-pill.dang_hoc{background:#dbeafe;color:#1e40af}.mdt-pill.chua_hoc{background:var(--sel);color:var(--txt-dim)}
.mdt-pill.qua_han{background:#fee2e2;color:#991b1b}.mdt-pill.ngung{background:var(--hover);color:var(--txt-mute)}
.mdt-cot{display:flex;align-items:center;gap:8px;font-size:13px;margin:5px 0}
.mdt-cot .t{width:min(42%,220px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdt-cot .bar{flex:1;height:12px;border-radius:99px;background:var(--hover);overflow:hidden}.mdt-cot .bar i{display:block;height:100%;border-radius:99px}
.mdt-cot .v{width:64px;text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.mdt-sua-bai{display:flex;gap:8px;align-items:center;padding:8px 10px;background:var(--surface);border:1px solid var(--line-soft);border-radius:12px;margin:5px 0}
.mdt-sua-bai .ten{flex:1;min-width:0;overflow-wrap:anywhere;font-size:13.5px}
.mdt-sua-bai.an{opacity:.55}
.mdt-sua-bai button{flex:none}
.mdt-lc{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center}
.mdt-xem-file img,.mdt-xem-file video{max-width:100%;border-radius:12px;display:block;margin:6px 0}
.mdt-xem-file audio{width:100%;margin:6px 0}
@media(max-width:600px){.mdt-hero{padding:14px}.mdt-hero h2{font-size:19px}.mdt-kpi b{font-size:20px}.mdt-bang{font-size:12.5px}}
`;
  function napCSS() { if ($('mdtCSS')) return; const st = document.createElement('style'); st.id = 'mdtCSS'; st.textContent = CSS; document.head.appendChild(st); }

  /* Ô chọn có tìm (quy tắc chung: ô chọn nhiều mục phải tìm được). Giữ input hidden mang giá trị. */
  function oChon(id, giaTri, hien) {
    return `<div class="mdt-oc" data-oc="${id}"><input type="hidden" id="${id}" value="${esc(giaTri || '')}"><button type="button" class="mdt-oc-nut"><span>${esc(hien || '— chọn —')}</span></button>
      <div class="mdt-oc-bang" hidden><input type="search" placeholder="Gõ để tìm…" aria-label="Tìm"><div class="mdt-oc-ds" role="listbox"></div></div></div>`;
  }
  function ganOChon(id, ds, doi, trong) {
    const goc = document.querySelector('[data-oc="' + id + '"]'); if (!goc) return;
    const an = goc.querySelector('input[type=hidden]'), nut = goc.querySelector('.mdt-oc-nut'), bang = goc.querySelector('.mdt-oc-bang'), tim = bang.querySelector('input'), dsEl = bang.querySelector('.mdt-oc-ds');
    const tatCa = (trong != null ? [{ v: '', t: trong }] : []).concat(ds);
    const cur = tatCa.find(x => x.v === an.value); if (cur) nut.firstElementChild.textContent = cur.t;
    const ve = () => { const k = khongDau(tim.value.trim()); const loc = tatCa.filter(x => !k || khongDau(x.t + ' ' + (x.phu || '')).includes(k));
      dsEl.innerHTML = loc.slice(0, 300).map((x, i) => `<button type="button" data-v="${esc(x.v)}" class="${x.v === an.value ? 'chon' : ''} ${i === 0 && k ? 'tro' : ''}">${esc(x.t)}${x.phu ? '<small>' + esc(x.phu) + '</small>' : ''}</button>`).join('') || '<div class="mdt-dem" style="padding:8px">Không thấy mục nào</div>'; };
    const dong = () => { bang.hidden = true; };
    const chon = v => { an.value = v; nut.firstElementChild.textContent = (tatCa.find(x => x.v === v) || {}).t || ''; dong(); doi && doi(v); };
    nut.onclick = e => { e.stopPropagation(); if (!bang.hidden) return dong(); document.querySelectorAll('.mdt-oc-bang').forEach(x => { x.hidden = true; }); bang.hidden = false; tim.value = ''; ve(); setTimeout(() => tim.focus(), 0); };
    tim.oninput = ve;
    tim.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = dsEl.querySelector('button'); if (b) chon(b.dataset.v); } else if (e.key === 'Escape') { e.stopPropagation(); dong(); } };
    dsEl.onclick = e => { const b = e.target.closest('button[data-v]'); if (b) chon(b.dataset.v); };
    bang.onclick = e => e.stopPropagation();
  }
  document.addEventListener('click', () => document.querySelectorAll('.mdt-oc-bang').forEach(x => { x.hidden = true; }));
  /** Danh sách dài: ô tìm + khung cuộn. Mỗi mục có data-k (chữ không dấu). */
  function dsDai(items, o) {
    o = o || {};
    return `<div class="mdt-dsw">${items.length > (o.nguong || 6) ? `<div class="mdt-loc"><input type="search" class="mdt-tim" placeholder="${esc(o.goiY || 'Tìm trong danh sách…')}"><span class="mdt-dem">${so(items.length)} mục</span></div>` : ''}
      <div class="${o.lop || ''} mdt-cuon-dai">${items.join('')}</div></div>`;
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t.classList || !t.classList.contains('mdt-tim')) return;
    const k = khongDau(t.value.trim()), w = t.closest('.mdt-dsw'); let n = 0;
    w.querySelectorAll('[data-k]').forEach(x => { const ok = !k || x.dataset.k.includes(k); x.style.display = ok ? '' : 'none'; if (ok) n++; });
    const d = w.querySelector('.mdt-dem'); if (d) d.textContent = (k ? so(n) + ' / ' : '') + so(w.querySelectorAll('[data-k]').length) + ' mục';
  });

  function moLop(tieuDe, noiDung, cuoi, rong) {
    const d = document.createElement('div');
    d.className = 'mdt-lop';
    d.innerHTML = `<div class="mdt-tam ${rong ? 'rong' : ''}" role="dialog" aria-modal="true"><div class="mdt-dau"><h3>${tieuDe}</h3><button type="button" aria-label="Đóng">✕</button></div>
      <div class="mdt-than">${noiDung}</div>${cuoi ? `<div class="mdt-cuoi">${cuoi}</div>` : ''}</div>`;
    d.querySelector('.mdt-dau button').onclick = () => dongLop();
    d.addEventListener('click', e => { if (e.target === d) dongLop(); });
    document.body.appendChild(d);
    LOP.push(d);
    C.moModalCoBack && C.moModalCoBack();
    return d;
  }
  function dongLop(tuBack) {
    const d = LOP.pop(); if (!d) return false;
    if (d._dong) { try { d._dong(); } catch (e) {} }
    d.remove();
    if (!tuBack && C.dongModalCoBack) C.dongModalCoBack();
    return true;
  }
  const nutBan = async (btn, fn) => { if (btn.disabled) return; const cu = btn.innerHTML; btn.disabled = true; btn.innerHTML = '⏳ ' + cu; try { await fn(); } catch (e) { C.toast(loiTxt(e), 'bad'); } finally { btn.disabled = false; btn.innerHTML = cu; } };
  function phao() {
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i'); p.className = 'mdt-phao';
      p.style.left = Math.random() * 100 + 'vw'; p.style.background = MAU[i % MAU.length];
      p.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; p.style.animationDelay = Math.random() * .4 + 's';
      document.body.appendChild(p); setTimeout(() => p.remove(), 4200);
    }
  }
  const vong = (p, mau, lop) => `<div class="mdt-vong ${lop || ''}" style="--p:${Math.max(0, Math.min(100, p || 0))};--m:${mau || '#2563eb'}"><b>${Math.round(p || 0)}%</b></div>`;

  /* ─────────── khung chính ─────────── */
  function cacTab() {
    const t = [];
    if (T.hocVien || T.coKhoaMo) t.push(['hoc', '📚 Học của tôi', T.quaHan]);
    if (T.doi) t.push(['doi', '👥 Đội của tôi']);
    if (coQ('DAOTAO.NOIDUNG') || coQ('DAOTAO.GAN') || coQ('DAOTAO.BAOCAO')) t.push(['khoa', '🗂️ Khóa học']);
    if (coQ('DAOTAO.NOIDUNG')) t.push(['cauhoi', '❓ Câu hỏi']);
    if (coQ('DAOTAO.GAN') || coQ('DAOTAO.BAOCAO')) t.push(['gan', '📌 Gán khóa']);
    if (coQ('DAOTAO.CHAM') || T.giangVien) t.push(['cham', '📝 Chấm bài', T.choCham]);
    if (coQ('DAOTAO.BAOCAO') || coQ('DAOTAO.GAN')) t.push(['baocao', '📊 Báo cáo']);
    if (coQ('DAOTAO.PHAN_QUYEN')) t.push(['quyen', '🔑 Phân quyền']);
    return t;
  }
  async function taiLai(giuTab) {
    try { T = await goi('dt_toi', {}, 2); }
    catch (e) { K.innerHTML = `<div class="mdt"><div class="mdt-trong"><div class="big">📡</div>${esc(loiTxt(e))}<div class="mdt-nut" style="justify-content:center"><button class="btn btn-y" type="button" id="mdtThu">Thử lại</button></div></div></div>`; $('mdtThu').onclick = () => taiLai(); return; }
    const tabs = cacTab();
    if (!giuTab || !tabs.some(x => x[0] === TAB)) TAB = tabs.some(x => x[0] === TAB) ? TAB : (tabs[0] || [''])[0];
    veKhung();
  }
  function veKhung() {
    const tabs = cacTab();
    if (!tabs.length) {
      K.innerHTML = `<div class="mdt"><div class="mdt-trong"><div class="big">📚</div><b>Chưa có khóa học nào cho tài khoản này.</b><br>Đào tạo dành cho nhân viên có tài khoản riêng trong Nhân sự. Khi phòng L&D giao khóa học, bạn sẽ thấy ở đây và nhận tin qua Telegram.</div></div>`;
      return;
    }
    const ten = T.hocVien ? T.hocVien.hoTen : (C.phien() || {}).fullName || '';
    K.innerHTML = `<div class="mdt"><div class="mdt-hero"><span class="bay">📚</span><span class="bay2">🎓</span>
      <h2>Đào tạo BMB${ten ? ' · ' + esc(ten) : ''}</h2><p>${T.hocVien ? 'Học từng bài, hệ thống tự lưu chỗ bạn đang học. Bài bắt buộc có hạn: hoàn thành trước hạn để không bị nhắc.' : 'Quản lý khóa học, gán khóa, chấm bài và theo dõi tiến độ học của nhân viên BMB.'}</p>
      <div class="mdt-kpi">${T.hocVien ? `<div><b>${so(T.canHoc)}</b><span>Khóa đang học</span></div><div class="${T.quaHan ? 'do' : ''}"><b>${so(T.quaHan)}</b><span>Khóa quá hạn</span></div>` : ''}
        ${T.doi ? `<div><b>${so(T.doi)}</b><span>Người trong đội</span></div>` : ''}${coQ('DAOTAO.CHAM') || T.giangVien ? `<div class="${T.choCham ? 'do' : ''}"><b>${so(T.choCham)}</b><span>Bài chờ chấm</span></div>` : ''}</div></div>
      <div class="mdt-tabs" role="tablist">${tabs.map(([k, t, n]) => `<button type="button" data-tab="${k}" class="${k === TAB ? 'on' : ''}">${t}${n ? '<i>' + n + '</i>' : ''}</button>`).join('')}</div>
      <div id="mdtNoi"></div></div>`;
    K.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { TAB = b.dataset.tab; K.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); veTab(); });
    veTab();
  }
  function veTab() {
    const el = $('mdtNoi'); if (!el) return;
    C.baoView && C.baoView(TAB);
    el.innerHTML = '<div class="mdt-trong"><div class="big">⏳</div>Đang tải…</div>';
    ({ hoc: veHoc, doi: veDoi, khoa: veKhoa, cauhoi: veCauHoi, gan: veGan, cham: veCham, baocao: veBaoCao, quyen: veQuyen }[TAB] || veHoc)(el).catch(e => { el.innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; });
  }

  /* ═════════════ HỌC CỦA TÔI ═════════════ */
  async function veHoc(el) {
    const r = await goi('dt_cua_toi', {}, 2);
    if (!r.data.length) { el.innerHTML = `<div class="mdt-trong"><div class="big">🌱</div><b>Bạn chưa có khóa học nào.</b><br>Khi được giao khóa, khóa sẽ hiện ở đây.</div>`; return; }
    const the = r.data.map(k => {
      const m = mauKhoa(k);
      const nhan = k.xong ? '<span class="mdt-nhan xanh">✓ Đã xong</span>' : k.quaHan ? '<span class="mdt-nhan do">Quá hạn</span>' : k.conNgay != null ? `<span class="mdt-nhan ${k.conNgay <= 3 ? 'vang' : 'xam'}">Còn ${k.conNgay} ngày</span>` : '';
      const t = `<div class="mdt-the bam" style="--m:${m}" data-khoa="${esc(k.ma)}" data-k="${dk(k.ten + ' ' + k.nhom)}"><span class="bia">${k.xong ? '🏆' : '📘'}</span>
        <h4>${esc(k.ten)}</h4><div>${k.batBuoc ? '<span class="mdt-nhan" style="--m:' + m + '">Bắt buộc</span> ' : k.gan ? '<span class="mdt-nhan tim">Được giao</span> ' : '<span class="mdt-nhan xam">Tự chọn</span> '}${nhan}</div>
        ${k.moTa ? `<div class="mdt-dong">${esc(k.moTa.slice(0, 140))}${k.moTa.length > 140 ? '…' : ''}</div>` : ''}
        <div class="mdt-thanh"><i style="width:${k.phanTram}%"></i></div>
        <div class="mdt-dong"><b>${k.xongBai}/${k.soBai}</b> bài bắt buộc · ${k.phanTram}%${k.han ? ' · hạn ' + ngay(k.han) : ''}</div>
        <div class="mdt-nut"><button class="btn btn-y btn-sm" type="button">${k.xong ? 'Xem lại' : k.daBatDau ? '▶ Học tiếp' : '▶ Bắt đầu'}</button></div></div>`;
      return t;
    });
    el.innerHTML = dsDai(the, { goiY: 'Tìm khóa học…', lop: 'mdt-luoi' });
    el.querySelectorAll('[data-khoa]').forEach(d => d.onclick = () => moKhoaHoc(d.dataset.khoa));
  }

  /** Một khóa: chủ đề + bài, tiến độ của tôi. */
  async function moKhoaHoc(ma) {
    const d = moLop('📘 Đang mở khóa…', '<div class="mdt-trong"><div class="big">⏳</div></div>', '', true);
    const ve = async () => {
      let r; try { r = await goi('dt_khoa_hoc', { ma }, 2); } catch (e) { d.querySelector('.mdt-than').innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; return; }
      const k = r.khoa, m = mauKhoa(k), bb = r.bai.filter(b => b.batBuoc), pt = bb.length ? Math.round(bb.filter(b => b.xong).length / bb.length * 100) : 0;
      d.querySelector('.mdt-dau h3').textContent = '📘 ' + k.ten;
      const nhom = [...r.chuDe.map(c => ({ ten: c.ten, bai: r.bai.filter(b => b.chuDe === c.id) })), { ten: r.chuDe.length ? 'Bài khác' : '', bai: r.bai.filter(b => !r.chuDe.some(c => c.id === b.chuDe)) }].filter(g => g.bai.length);
      d.querySelector('.mdt-than').innerHTML = `${r.xemThu ? '<div class="mdt-canh">👁 Đang xem thử như học viên: tiến độ không được lưu, không làm bài kiểm tra.</div>' : ''}
        <div class="mdt-dau-khoa" style="--m:${m}">${vong(pt, m)}<div style="flex:1;min-width:200px"><div style="font-weight:800">${k.xongLuc ? '🏆 Đã hoàn thành ' + ngayGio(k.xongLuc) : bb.length ? 'Đã xong ' + bb.filter(b => b.xong).length + '/' + bb.length + ' bài bắt buộc' : ''}</div>
          <div class="mdt-dong">${k.han ? '⏰ Hạn ' + ngay(k.han) + ' · ' : ''}${k.hocLanLuot ? '🔒 Học lần lượt từng bài' : 'Học theo thứ tự nào cũng được'}</div>${k.moTa ? `<div class="mdt-dong">${esc(k.moTa)}</div>` : ''}</div></div>
        ${nhom.map(g => `${g.ten ? `<div class="mdt-cd">${esc(g.ten)}</div>` : ''}${g.bai.map(b => `<div class="mdt-bai ${b.khoa ? 'khoa' : ''}" style="--m:${m}" data-bai="${b.id}">
          <span class="ic">${b.khoa ? '🔒' : IC_BAI[b.loai] || '•'}</span><span class="ten"><b>${esc(b.ten)}</b><small>${esc(b.loaiTen)}${b.batBuoc ? '' : ' · không bắt buộc'}${b.loai === 'video' && b.cauHinh.giay ? ' · ' + phutGiay(b.cauHinh.giay) : ''}${b.loai === 'thi' ? ' · ' + b.cauHinh.soCau + ' câu' + (b.cauHinh.phut ? ', ' + b.cauHinh.phut + ' phút' : '') : ''}</small></span>
          <span class="tt">${b.xong ? '<span class="mdt-xong">✓ Xong</span>' : b.phanTram ? b.phanTram + '%' : ''}</span></div>`).join('')}`).join('')}`;
      d.querySelectorAll('[data-bai]').forEach(x => x.onclick = () => { const b = r.bai.find(z => z.id === Number(x.dataset.bai)); if (b.khoa) return C.toast(LOI.BAI_DANG_KHOA, 'bad'); moBai(b, k, ve); });
    };
    d._veLai = ve;
    await ve();
  }

  /** Mở một bài để học (video / PDF / tài liệu / link / thi / thực hành). sauKhi: vẽ lại khóa khi đóng. */
  async function moBai(b0, k, sauKhi) {
    const d = moLop(IC_BAI[b0.loai] + ' ' + esc(b0.ten), '<div class="mdt-trong"><div class="big">⏳</div></div>', '', true);
    const goc = d._dong; d._dong = () => { goc && goc(); setTimeout(() => sauKhi && sauKhi(), 50); };
    const than = d.querySelector('.mdt-than');
    let r; try { r = await goi('dt_bai_mo', { id: b0.id }, 2); } catch (e) { than.innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; return; }
    const b = r.bai, chu = r.chuMo;
    if (b.loai === 'video') return hocVideo(d, than, r, k);
    if (b.loai === 'pdf') return hocPdf(d, than, r, k);
    if (b.loai === 'tai_lieu') {
      than.innerHTML = `<div class="mdt-trong" style="background:var(--surface)"><div class="big">📎</div><b>${esc(r.file ? r.file.ten : 'Chưa có file')}</b>${r.file ? '<br>' + dungLuong(r.file.kichThuoc) : ''}
        <div class="mdt-nut" style="justify-content:center">${r.file ? `<a class="btn btn-y" href="${esc(r.file.urlTai)}" target="_blank" rel="noopener" id="mdtTai">⬇ Tải về</a>` : ''}</div>${r.tienDo && r.tienDo.xong ? '<p class="mdt-xong">✓ Đã hoàn thành</p>' : '<p class="mdt-dem">Tải về là bài được tính hoàn thành.</p>'}</div>`;
      const a = $('mdtTai'); if (a) a.onclick = () => ghiTienDo(b.id, { suKien: 'tai' });
      return;
    }
    if (b.loai === 'link') {
      than.innerHTML = `<div class="mdt-trong" style="background:var(--surface)"><div class="big">🔗</div><b>Tài liệu ở trang ngoài</b><br><span class="mdt-dem" style="overflow-wrap:anywhere">${esc(b.cauHinh.url)}</span>
        <div class="mdt-nut" style="justify-content:center"><a class="btn btn-y" href="${esc(b.cauHinh.url)}" target="_blank" rel="noopener noreferrer" id="mdtLink">Mở link ↗</a></div>${r.tienDo && r.tienDo.xong ? '<p class="mdt-xong">✓ Đã mở</p>' : '<p class="mdt-dem">Bấm mở là bài được tính hoàn thành.</p>'}</div>`;
      $('mdtLink').onclick = () => ghiTienDo(b.id, { suKien: 'bam' });
      return;
    }
    if (b.loai === 'thi') return veThiGioiThieu(d, than, r);
    if (b.loai === 'thuc_hanh') return veThucHanh(d, than, r);
    void chu;
  }
  async function ghiTienDo(id, body) {
    try { const j = await goi('dt_tien_do', Object.assign({ id }, body), 2); if (j.khoaXong) { phao(); C.toast('🏆 Chúc mừng! Bạn đã hoàn thành khóa học.', 'ok'); } else if (j.vuaXong) C.toast('✓ Đã xong bài này', 'ok'); return j; }
    catch (e) { if (e.message !== 'XEM_NHU_CHI_DOC') C.toast(loiTxt(e), 'bad'); return null; }
  }
  /** Chữ mờ tên + mã nhân viên chạy trên hình (để người quay lén màn hình ngại chia sẻ). */
  function chuMo(khung, chu) {
    const s = document.createElement('div'); s.className = 'mdt-mo'; s.textContent = chu + ' · BMB'; khung.appendChild(s);
    const doi = () => { s.style.left = (5 + Math.random() * 60) + '%'; s.style.top = (8 + Math.random() * 78) + '%'; };
    doi(); const t = setInterval(doi, 20000);
    return () => clearInterval(t);
  }

  /* ─── Video YouTube: đoạn 10 giây đã phát thật, mốc xem tiếp ─── */
  let YT_TAI = null;
  const napYT = () => window.YT && window.YT.Player ? Promise.resolve() : (YT_TAI = YT_TAI || new Promise((ok, loi) => {
    const cu = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { cu && cu(); ok(); };
    const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.onerror = () => { YT_TAI = null; loi(new Error('Không tải được trình phát YouTube. Kiểm tra mạng.')); };
    document.head.appendChild(sc);
  }));
  async function hocVideo(d, than, r) {
    const b = r.bai, ch = b.cauHinh, DOAN = 10;
    let doan = (r.tienDo && r.tienDo.doan) || '', xong = !!(r.tienDo && r.tienDo.xong), moi = new Set(), lastT = null, player = null, guiLuc = Date.now(), daMo = false;
    const viTriCu = r.tienDo ? r.tienDo.viTri : 0;
    than.innerHTML = `<div class="mdt-vid" id="mdtVid"><div id="mdtYT"></div></div>
      <div class="mdt-thanh" style="--m:#2563eb"><i id="mdtVidPt" style="width:0%"></i></div>
      <div class="mdt-dong"><span id="mdtVidTxt">Đang tải trình phát…</span></div>
      ${r.xemThu ? '<div class="mdt-canh">👁 Xem thử: không lưu tiến độ.</div>' : `<div class="mdt-goiy">Xem đủ ${ch.nguong}% (không tính phần tua) là bài hoàn thành. Chuyển tab hay tắt màn hình thì video tự dừng.${ch.choNhanh ? '' : ' Bài này phát tốc độ thường.'}</div>`}`;
    const capNhatHien = () => {
      const n = doan.length || 1, da = [...doan].filter(c => c === '1').length + [...moi].filter(i => doan[i] !== '1').length, pt = Math.min(100, Math.round(da / n * 100));
      const el = $('mdtVidPt'); if (el) el.style.width = (doan.length ? pt : 0) + '%';
      const t = $('mdtVidTxt'); if (t) t.innerHTML = xong ? '<b class="mdt-xong">✓ Đã hoàn thành bài này</b> · xem lại thoải mái' : 'Đã xem <b>' + (doan.length ? pt : 0) + '%</b> · cần ' + ch.nguong + '%';
    };
    const gui = async (suKien) => {
      if (r.xemThu || !player || !player.getDuration) return;
      const tl = player.getDuration() || ch.giay || 0;
      if (tl && doan.length !== Math.ceil(tl / DOAN)) doan = (doan + '0'.repeat(Math.ceil(tl / DOAN))).slice(0, Math.ceil(tl / DOAN));
      const ds = [...moi]; moi = new Set(); guiLuc = Date.now();
      const j = await ghiTienDo(b.id, { suKien: suKien || 'xem', doan: ds, viTri: Math.floor(player.getCurrentTime ? player.getCurrentTime() : 0), thoiLuong: tl });
      if (j) { ds.forEach(i => { if (i < doan.length) doan = doan.slice(0, i) + '1' + doan.slice(i + 1); }); if (j.xong) xong = true; }
      capNhatHien();
    };
    try { await napYT(); } catch (e) { than.innerHTML = '<div class="mdt-loi">' + esc(e.message) + '</div>'; return; }
    if (!d.isConnected) return;
    const huyMo = chuMo($('mdtVid'), r.chuMo);
    let hen = null;
    const nhip = () => {
      if (!player || !player.getPlayerState || player.getPlayerState() !== 1 || document.hidden) { lastT = null; return; }
      const t = player.getCurrentTime();
      if (lastT != null && t - lastT > 0 && t - lastT < 2.6) { moi.add(Math.floor(lastT / DOAN)); moi.add(Math.floor(t / DOAN)); }
      lastT = t;
      if (!ch.choNhanh && player.getPlaybackRate && player.getPlaybackRate() > 1) player.setPlaybackRate(1);
      if (Date.now() - guiLuc > 30000 && moi.size) gui('xem');
      capNhatHien();
    };
    const an = () => { if (document.hidden && player && player.pauseVideo) { player.pauseVideo(); if (moi.size) gui('xem'); } };
    document.addEventListener('visibilitychange', an);
    const truoc = d._dong;
    d._dong = () => { clearInterval(hen); huyMo(); document.removeEventListener('visibilitychange', an); if (moi.size) gui('xem'); try { player && player.destroy(); } catch (e) {} truoc && truoc(); };
    player = new window.YT.Player('mdtYT', {
      videoId: ch.yt, host: 'https://www.youtube-nocookie.com',
      playerVars: { rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, start: 0 },
      events: {
        onReady: () => {
          hen = setInterval(nhip, 1000);
          if (!r.xemThu && !daMo) { daMo = true; gui('mo'); }
          if (viTriCu > 15 && !xong && viTriCu < (player.getDuration() || 1e9) - 10) {
            const hoi = document.createElement('div'); hoi.className = 'mdt-goiy';
            hoi.innerHTML = `Xem tiếp từ phút <b>${phutGiay(viTriCu)}</b>? <button class="btn btn-y btn-sm" type="button">▶ Xem tiếp</button> <button class="btn btn-sm" type="button">Từ đầu</button>`;
            than.insertBefore(hoi, than.children[1]);
            const [a1, a2] = hoi.querySelectorAll('button');
            a1.onclick = () => { player.seekTo(viTriCu, true); player.playVideo(); hoi.remove(); };
            a2.onclick = () => { player.seekTo(0, true); player.playVideo(); hoi.remove(); };
          }
          capNhatHien();
        },
        onStateChange: e => { if (e.data === 2 || e.data === 0) { nhip(); if (moi.size) gui('xem'); } },
        onError: () => { if ($('mdtVidTxt')) $('mdtVidTxt').innerHTML = '<span class="mdt-loi">Video không phát được (có thể đang để Riêng tư hoặc tắt cho phép nhúng). Báo phòng Đào tạo giúp.</span>'; }
      }
    });
  }

  /* ─── PDF: lật trang, mỗi trang hiện đủ vài giây ─── */
  let PDF_TAI = null;
  const napPdf = () => window.pdfjsLib ? Promise.resolve() : (PDF_TAI = PDF_TAI || new Promise((ok, loi) => {
    const sc = document.createElement('script'); sc.src = 'mod/pdf/pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'mod/pdf/pdf.worker.min.js'; ok(); };
    sc.onerror = () => { PDF_TAI = null; loi(new Error('Không tải được bộ đọc PDF.')); };
    document.head.appendChild(sc);
  }));
  async function hocPdf(d, than, r) {
    const b = r.bai, ch = b.cauHinh;
    if (!r.file) { than.innerHTML = '<div class="mdt-loi">Bài chưa có file PDF.</div>'; return; }
    than.innerHTML = `<div class="mdt-pdf-thanh"><button class="btn btn-sm" type="button" id="mdtTr">◀ Trước</button><b id="mdtSoTrang">…</b><button class="btn btn-sm" type="button" id="mdtSau">Sau ▶</button></div>
      <div class="mdt-cham-trang" id="mdtChamTrang"></div><div class="mdt-pdf" id="mdtPdf"><div style="color:#fff">⏳ Đang mở PDF…</div></div>
      ${r.xemThu ? '<div class="mdt-canh">👁 Xem thử: không lưu tiến độ.</div>' : ch.cheDo === 'mo' ? '<div class="mdt-goiy">Mở bài là được tính hoàn thành.</div>' : `<div class="mdt-goiy">Xem lần lượt các trang, mỗi trang ít nhất ${ch.giayTrang} giây. Xem đủ các trang là bài hoàn thành.</div>`}`;
    let doc;
    try { await napPdf(); doc = await window.pdfjsLib.getDocument({ url: r.file.url, isEvalSupported: false, disableAutoFetch: true }).promise; }
    catch (e) { $('mdtPdf').innerHTML = '<div style="color:#fff;padding:20px">Không mở được PDF. ' + esc(e.message || '') + '</div>'; return; }
    const tong = doc.numPages;
    let trang = Math.min(tong, Math.max(1, Math.round((r.tienDo && r.tienDo.viTri) || 1))), daXem = new Set(), moi = new Set(), hen = null, guiLuc = Date.now();
    const doanCu = (r.tienDo && r.tienDo.doan) || '';
    [...doanCu].forEach((c, i) => { if (c === '1') daXem.add(i + 1); });
    const huyMo = chuMo($('mdtPdf'), r.chuMo);
    const veCham = () => { if (!$('mdtChamTrang')) return; $('mdtChamTrang').innerHTML = tong <= 120 ? Array.from({ length: tong }, (_, i) => `<i class="${daXem.has(i + 1) || moi.has(i + 1) ? 'da' : ''} ${i + 1 === trang ? 'dang' : ''}" title="Trang ${i + 1}"></i>`).join('') : ''; $('mdtSoTrang').textContent = 'Trang ' + trang + ' / ' + tong; };
    const gui = async suKien => { if (r.xemThu) return; const ds = [...moi]; moi = new Set(); guiLuc = Date.now(); const j = await ghiTienDo(b.id, { suKien, trang: ds, tongTrang: tong, viTri: trang }); if (j) ds.forEach(p => daXem.add(p)); else ds.forEach(p => moi.add(p)); veCham(); };
    const ve = async () => {
      clearTimeout(hen);
      const pg = await doc.getPage(trang), kh = $('mdtPdf'); if (!kh) return;
      const w = Math.min(kh.clientWidth - 20, 1000), vp0 = pg.getViewport({ scale: 1 }), sc = w / vp0.width, vp = pg.getViewport({ scale: sc * (window.devicePixelRatio || 1) });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.style.width = w + 'px';
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      kh.querySelectorAll('canvas,div:not(.mdt-mo)').forEach(x => x.remove()); kh.appendChild(cv);
      veCham();
      if (!daXem.has(trang)) hen = setTimeout(() => { moi.add(trang); veCham(); if (Date.now() - guiLuc > 8000 || moi.size >= 3 || moi.size + daXem.size >= tong) gui('trang'); }, (ch.giayTrang || 3) * 1000);
    };
    $('mdtTr').onclick = () => { if (trang > 1) { trang--; ve(); } };
    $('mdtSau').onclick = () => { if (trang < tong) { trang++; ve(); } };
    const truoc = d._dong;
    d._dong = () => { clearTimeout(hen); huyMo(); if (moi.size) gui('trang'); truoc && truoc(); };
    if (!r.xemThu) await gui('mo');
    await ve();
  }

  /* ─── Bài kiểm tra ─── */
  function veThiGioiThieu(d, than, r) {
    const ch = r.bai.cauHinh, ls = r.lanThi || [], dat = ls.some(l => l.dat), dang = ls.find(l => l.con);
    const conLuot = ch.soLan ? Math.max(0, ch.soLan - (r.soLanDaLam || 0)) : null;
    than.innerHTML = `<div class="mdt-the" style="--m:#7c3aed"><span class="bia">📝</span><h4>${esc(r.bai.ten)}</h4>
      ${ch.moTa ? `<div class="mdt-dong">${esc(ch.moTa)}</div>` : ''}
      <div class="mdt-hang" style="margin-top:8px"><div><b>${ch.soCau}</b> câu</div><div><b>${ch.phut ? ch.phut + ' phút' : 'Không giới hạn'}</b> thời gian</div><div>Đạt từ <b>${ch.diemDat}%</b></div><div><b>${conLuot == null ? 'Không giới hạn' : conLuot + ' lượt'}</b> còn lại</div></div></div>
      ${ls.length ? `<div class="mdt-cd">Các lần đã làm</div>${ls.map((l, i) => `<div class="mdt-tl"><span class="ten">Lần ${ls.length - i} · ${ngayGio(l.batDau)}</span>${l.trangThai === 'dang_lam' ? '<span class="mdt-pill dang_hoc">Đang làm</span>' : `<b>${l.diem}%</b> <span class="mdt-pill ${l.dat ? 'xong' : 'qua_han'}">${l.dat ? 'Đạt' : l.trangThai === 'het_gio' ? 'Hết giờ' : 'Chưa đạt'}</span>`}</div>`).join('')}` : ''}
      ${r.xemThu ? '<div class="mdt-canh">👁 Xem thử: không làm bài kiểm tra.</div>' : dat ? '<div class="mdt-goiy">🏆 Bạn đã đạt bài kiểm tra này.</div>' : conLuot === 0 && !dang ? '<div class="mdt-canh">Đã hết lượt làm bài. Liên hệ phòng Đào tạo nếu cần làm lại.</div>'
        : `<div class="mdt-nut" style="justify-content:center"><button class="btn btn-y" type="button" id="mdtBatDau">${dang ? '▶ Làm tiếp' : '▶ Bắt đầu làm bài'}</button></div>`}`;
    const nb = $('mdtBatDau'); if (nb) nb.onclick = () => nutBan(nb, async () => lamThi(d, than, r, await goi('dt_thi_bat_dau', { id: r.bai.id })));
  }
  function lamThi(d, than, r, de) {
    const tl = Object.assign({}, de.traLoi || {}), hetLuc = de.conGiay != null ? Date.now() + de.conGiay * 1000 : null;
    let hen = null, luuHen = null, daNop = false;
    than.setAttribute('data-giu-bo', '');   // đáp án tự lưu
    than.innerHTML = `<div class="mdt-dongho"><span>${de.cau.length} câu · đạt từ ${de.diemDat}%</span>${hetLuc ? '<span class="gio" id="mdtGio">--:--</span>' : ''}<span id="mdtDaLam" class="mdt-dem"></span></div>
      ${de.cau.map(c => `<div class="mdt-cau" data-cau="${c.id}"><div class="hoi">Câu ${c.stt}. ${esc(c.noiDung)}${c.loai === 'nhieu' ? ' <span class="mdt-nhan tim">Chọn nhiều</span>' : ''}</div>
        ${c.luaChon.map((t, i) => `<label><input type="${c.loai === 'nhieu' ? 'checkbox' : 'radio'}" name="mdtC${c.id}" value="${i}" ${(tl[c.id] || []).includes(i) ? 'checked' : ''}> <span>${esc(t)}</span></label>`).join('')}</div>`).join('')}
      <div class="mdt-nut" style="justify-content:center"><button class="btn btn-y" type="button" id="mdtNop">📤 Nộp bài</button></div>`;
    const docTl = () => { de.cau.forEach(c => { tl[c.id] = [...than.querySelectorAll('input[name="mdtC' + c.id + '"]:checked')].map(x => Number(x.value)); }); const n = de.cau.filter(c => (tl[c.id] || []).length).length; $('mdtDaLam').textContent = 'Đã trả lời ' + n + '/' + de.cau.length; return n; };
    docTl();
    than.addEventListener('change', () => { docTl(); clearTimeout(luuHen); luuHen = setTimeout(() => goi('dt_thi_luu', { lan: de.lan, traLoi: tl }).catch(() => {}), 1500); });
    const nop = async tuDong => {
      if (daNop) return; const n = docTl();
      if (!tuDong && n < de.cau.length && !confirm('Còn ' + (de.cau.length - n) + ' câu chưa trả lời. Vẫn nộp bài?')) return;
      daNop = true; clearInterval(hen);
      try { const kq = await goi('dt_thi_nop', { lan: de.lan, traLoi: tl }, 2); veKetQua(than, r, kq); if (kq.dat) phao(); }
      catch (e) { daNop = false; C.toast(loiTxt(e), 'bad'); }
    };
    $('mdtNop').onclick = () => nop(false);
    if (hetLuc) hen = setInterval(() => { const con = Math.round((hetLuc - Date.now()) / 1000), g = $('mdtGio'); if (!g) return clearInterval(hen);
      g.textContent = phutGiay(Math.max(0, con)); g.classList.toggle('gap', con <= 60); if (con <= 0) { C.toast('Hết giờ: bài được nộp tự động.', 'bad'); nop(true); } }, 500);
    const truoc = d._dong; d._dong = () => { clearInterval(hen); clearTimeout(luuHen); if (!daNop) goi('dt_thi_luu', { lan: de.lan, traLoi: tl }).catch(() => {}); truoc && truoc(); };
  }
  function veKetQua(than, r, kq) {
    than.innerHTML = `<div class="mdt-kq"><div style="font-size:42px">${kq.dat ? '🎉' : '💪'}</div>${vong(kq.diem, kq.dat ? '#16a34a' : '#dc2626', 'vong-lon')}
      <h3 style="margin:4px 0">${kq.dat ? 'Đạt rồi! Giỏi lắm.' : kq.tre ? 'Nộp quá giờ, chưa tính đạt.' : 'Chưa đạt, ôn lại rồi thử nhé.'}</h3>
      <div class="mdt-dong" style="justify-content:center">Đúng ${kq.soDung}/${kq.soCau} câu · cần ${kq.diemDat}%${kq.conLuot != null ? ' · còn ' + kq.conLuot + ' lượt' : ''}</div></div>
      ${kq.chiTiet ? kq.chiTiet.map(c => `<div class="mdt-cau"><div class="hoi">${c.dung ? '✅' : '❌'} Câu ${c.stt}. ${esc(c.noiDung)}</div><div class="mdt-dong">Bạn chọn: <b>${esc(c.chon.join(', ') || '(bỏ trống)')}</b></div>${c.dung ? '' : `<div class="mdt-dong">Đáp án: <b class="mdt-xong">${esc(c.dapAn.join(', '))}</b></div>`}${c.giaiThich ? `<div class="mdt-goiy" style="margin:0">${esc(c.giaiThich)}</div>` : ''}</div>`).join('') : ''}
      ${!kq.dat && kq.conLuot !== 0 ? '<div class="mdt-nut" style="justify-content:center"><button class="btn btn-y" type="button" id="mdtLai">↻ Làm lại</button></div>' : ''}`;
    const l = $('mdtLai'); if (l) l.onclick = () => nutBan(l, async () => { const r2 = await goi('dt_bai_mo', { id: r.bai.id }); veThiGioiThieu(null, than, r2); });
  }

  /* ─── Tải file lên (chia phần 1,5 MB, mỗi phần thử lại 3 lần) ─── */
  const docB64 = blob => new Promise((ok, loi) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = () => loi(new Error('Không đọc được file')); f.readAsDataURL(blob); });
  async function taiLen(file, muc, bai, tienDo) {
    const mime = (file.type || '').split(';')[0] || 'application/octet-stream';
    const bd = await goi('dt_tai_bat_dau', { muc, ten: file.name || 'file', mime, kichThuoc: file.size, bai });
    for (let i = 0, so2 = 0; i < file.size; i += bd.phan, so2++) {
      await goi('dt_tai_phan', { id: bd.id, so: so2, duLieu: await docB64(file.slice(i, i + bd.phan)) }, 3);
      tienDo && tienDo(Math.min(100, Math.round((i + bd.phan) / file.size * 100)));
    }
    return (await goi('dt_tai_xong', { id: bd.id }, 3)).file;
  }
  /** Ảnh lớn → nén ≤ 1600 px JPEG trước khi tải (đỡ dung lượng, tải nhanh trên 4G). */
  async function nenAnh(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900 * 1024 || !window.createImageBitmap) return file;
    try {
      const bm = await createImageBitmap(file), tl = Math.min(1, 1600 / Math.max(bm.width, bm.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * tl); cv.height = Math.round(bm.height * tl);
      cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .85));
      return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  }
  const thoiLuongVideo = file => new Promise(ok => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => { ok(v.duration || 0); URL.revokeObjectURL(v.src); }; v.onerror = () => ok(0); v.src = URL.createObjectURL(file); });

  /* ─── Bài thực hành ─── */
  function veNop(n, coTen) {
    return `<div class="mdt-the" style="--m:${n.trangThai === 'dat' ? '#16a34a' : n.trangThai === 'cho_cham' ? '#2563eb' : '#d97706'};padding:12px">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${coTen ? esc(coTen) + ' · ' : ''}Lần ${n.lan}</b><span class="mdt-dem">${ngayGio(n.nop)}</span><span class="mdt-pill ${n.trangThai === 'dat' ? 'xong' : n.trangThai === 'cho_cham' ? 'dang_hoc' : 'qua_han'}">${esc(n.trangThaiTen)}</span>${n.diem != null ? `<b>${n.diem}/10</b>` : ''}</div>
      ${n.ghiChu ? `<div class="mdt-dong">${esc(n.ghiChu)}</div>` : ''}${n.link ? `<div class="mdt-dong">🔗 <a href="${esc(n.link)}" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">${esc(n.link)}</a></div>` : ''}
      <div class="mdt-xem-file">${n.daXoaFile ? '<div class="mdt-dem">File đã tự xoá sau 12 tháng (điểm và nhận xét vẫn giữ).</div>' : n.files.map(f => veFile(f)).join('')}</div>
      ${n.nhanXet ? `<div class="mdt-goiy" style="margin:6px 0 0">💬 ${esc(n.nhanXet)}${n.chamBoi ? ' — ' + esc(n.chamBoi) : ''}</div>` : ''}</div>`;
  }
  function veFile(f) {
    if (!f.url) return `<div class="mdt-tl"><span class="ten">📎 ${esc(f.ten)}</span><span class="mdt-dem">${dungLuong(f.kichThuoc)}</span></div>`;
    if (/^image\//.test(f.mime)) return `<a href="${esc(f.url)}" target="_blank" rel="noopener"><img src="${esc(f.url)}" alt="${esc(f.ten)}" loading="lazy"></a>`;
    if (/^audio\//.test(f.mime)) return `<div class="mdt-dem">🎙️ ${esc(f.ten)}</div><audio controls preload="none" src="${esc(f.url)}"></audio>`;
    if (/^video\//.test(f.mime)) return `<video controls preload="metadata" src="${esc(f.url)}"></video>`;
    return `<div class="mdt-tl"><span class="ten">📎 ${esc(f.ten)}</span><span class="mdt-dem">${dungLuong(f.kichThuoc)}</span><a class="btn btn-sm" href="${esc(f.url)}" target="_blank" rel="noopener">Mở</a></div>`;
  }
  function veThucHanh(d, than, r) {
    const ch = r.bai.cauHinh, ds = r.baiNop || [], dat = ds.some(n => n.trangThai === 'dat'), cho = ds.some(n => n.trangThai === 'cho_cham');
    const co = x => ch.choPhep.includes(x);
    const chon = [];   // {file, ten, trangThai, id}
    than.innerHTML = `<div class="mdt-the" style="--m:#ea580c"><span class="bia">🎯</span><h4>Đề bài</h4><div style="white-space:pre-wrap;font-size:14px">${esc(ch.deBai)}</div></div>
      ${ds.length ? '<div class="mdt-cd">Bài đã nộp</div>' + ds.map(n => veNop(n)).join('') : ''}
      ${r.xemThu ? '<div class="mdt-canh">👁 Xem thử: không nộp bài.</div>' : dat ? '<div class="mdt-goiy">🏆 Bài thực hành đã đạt.</div>' : cho ? '<div class="mdt-goiy">⏳ Bài đang chờ chấm. Có kết quả, bạn sẽ nhận tin.</div>' : `
      <div class="mdt-cd">${ds.length ? 'Nộp lại' : 'Nộp bài'}</div>
      <div class="mdt-nut">${co('file') ? '<label class="btn btn-sm" style="cursor:pointer">📎 Chọn file<input type="file" id="mdtFile" multiple hidden accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"></label>' : ''}
        ${co('video') ? `<label class="btn btn-sm" style="cursor:pointer">🎥 Video (≤ ${ch.videoPhut} phút)<input type="file" id="mdtVideo" hidden accept="video/*" capture="environment"></label>` : ''}
        ${co('ghi_am') ? '<button class="btn btn-sm" type="button" id="mdtGhiAm">🎙️ Ghi âm</button>' : ''}</div>
      <div id="mdtGhiKhung"></div><div id="mdtDsFile" style="display:grid;gap:6px"></div>
      ${co('link') ? '<label>Link (Google Drive, YouTube… nhớ mở quyền xem cho người chấm)<input type="url" id="mdtNopLink" placeholder="https://"></label>' : ''}
      <label>Ghi chú cho người chấm<textarea id="mdtNopGhi" maxlength="2000"></textarea></label>
      <div class="mdt-nut" style="justify-content:flex-end"><button class="btn btn-y" type="button" id="mdtNopBai">📤 Nộp bài</button></div>`}`;
    if (r.xemThu || dat || cho) return;
    const veDs = () => { $('mdtDsFile').innerHTML = chon.map((x, i) => `<div class="mdt-tl"><span class="ten">${/^audio/.test(x.file.type) ? '🎙️' : /^video/.test(x.file.type) ? '🎥' : '📎'} ${esc(x.ten)} <span class="mdt-dem">${dungLuong(x.file.size)}</span>
      ${x.pt != null && !x.id ? `<div class="mdt-tien"><i style="width:${x.pt}%"></i></div>` : ''}</span>${x.id ? '<span class="mdt-xong">✓</span>' : x.loi ? '<span class="mdt-dem" style="color:#dc2626">' + esc(x.loi) + '</span>' : ''}<button class="btn btn-sm" type="button" data-bo="${i}">✕</button></div>`).join('');
      $('mdtDsFile').querySelectorAll('[data-bo]').forEach(bt => bt.onclick = () => { const x = chon.splice(Number(bt.dataset.bo), 1)[0]; if (x && x.id) goi('dt_tai_huy', { id: x.id }).catch(() => {}); veDs(); }); };
    const them = async (file, ten) => {
      if (chon.length >= 5) return C.toast(LOI.QUA_NHIEU_FILE, 'bad');
      const x = { file, ten: ten || file.name, pt: 0 }; chon.push(x); veDs();
      try { x.file = await nenAnh(file); const f = await taiLen(x.file, 'bai_nop', r.bai.id, p => { x.pt = p; veDs(); }); x.id = f.id; }
      catch (e) { x.loi = loiTxt(e); }
      veDs();
    };
    const fi = $('mdtFile'); if (fi) fi.onchange = () => { [...fi.files].forEach(f => them(f)); fi.value = ''; };
    const vi = $('mdtVideo'); if (vi) vi.onchange = async () => { const f = vi.files[0]; vi.value = ''; if (!f) return; const g = await thoiLuongVideo(f);
      if (g > ch.videoPhut * 60 + 5) return C.toast('Video dài ' + phutGiay(g) + ', tối đa ' + ch.videoPhut + ' phút. Video dài hơn thì nộp link.', 'bad');
      if (f.size > 100 * 1048576) return C.toast('Video quá 100 MB. Quay ngắn hơn hoặc nộp link.', 'bad'); them(f); };
    const ga = $('mdtGhiAm'); if (ga) ga.onclick = () => ghiAm($('mdtGhiKhung'), (f) => them(f, 'Ghi âm ' + new Date().toLocaleTimeString('vi-VN') + '.' + (f.type.includes('mp4') ? 'm4a' : f.type.includes('ogg') ? 'ogg' : 'webm')));
    $('mdtNopBai').onclick = () => nutBan($('mdtNopBai'), async () => {
      if (chon.some(x => !x.id && !x.loi)) throw new Error('File đang tải lên, đợi chút nhé.');
      const files = chon.filter(x => x.id).map(x => x.id), link = ($('mdtNopLink') || {}).value || '';
      await goi('dt_nop_gui', { bai: r.bai.id, files, link: link.trim(), ghiChu: $('mdtNopGhi').value });
      C.toast('📤 Đã nộp bài. Có kết quả bạn sẽ nhận tin.', 'ok');
      const khung = than.closest('.mdt-lop'); if (khung) khung._giuDaGo = false;
      veThucHanh(d, than, await goi('dt_bai_mo', { id: r.bai.id }));
    });
  }
  /** Ghi âm trong trình duyệt (tối đa 10 phút). */
  async function ghiAm(khung, xong) {
    if (!navigator.mediaDevices || !window.MediaRecorder) return C.toast('Trình duyệt này chưa ghi âm được. Ghi bằng app ghi âm rồi chọn file.', 'bad');
    let luong; try { luong = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return C.toast('Chưa được phép dùng micro. Bật quyền micro cho trang này rồi thử lại.', 'bad'); }
    const kieu = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(luong, kieu ? { mimeType: kieu } : {}), phan = [], bd = Date.now();
    rec.ondataavailable = e => e.data && e.data.size && phan.push(e.data);
    khung.innerHTML = `<div class="mdt-ghi"><span class="cham"></span><b id="mdtGhiGio">0:00</b><span class="mdt-dem">tối đa 10:00</span><button class="btn btn-y btn-sm" type="button" id="mdtDung">⏹ Dừng & dùng bản này</button><button class="btn btn-sm" type="button" id="mdtHuyGhi">Huỷ</button></div>`;
    const hen = setInterval(() => { const g = (Date.now() - bd) / 1000; $('mdtGhiGio').textContent = phutGiay(g); if (g >= 600) dung(true); }, 500);
    let huy = false;
    const dung = () => { clearInterval(hen); if (rec.state !== 'inactive') rec.stop(); luong.getTracks().forEach(t => t.stop()); };
    rec.onstop = () => { khung.innerHTML = ''; if (huy || !phan.length) return; const mime = (rec.mimeType || kieu || 'audio/webm').split(';')[0]; xong(new File(phan, 'ghi-am', { type: mime })); };
    $('mdtDung').onclick = () => dung(); $('mdtHuyGhi').onclick = () => { huy = true; dung(); };
    rec.start(1000);
  }

  /* ═════════════ ĐỘI CỦA TÔI (quản lý trực tiếp) ═════════════ */
  async function veDoi(el) {
    const r = await goi('dt_doi', {}, 2);
    const nguoi = {}; r.data.forEach(x => { (nguoi[x.ma] = nguoi[x.ma] || { hoTen: x.hoTen, chucDanh: x.chucDanh, ds: [] }).ds.push(x); });
    const qh = r.data.filter(x => x.trangThai === 'qua_han').length, xong = r.data.filter(x => x.trangThai === 'xong').length;
    el.innerHTML = `<div class="mdt-goiy">Bạn đang phụ trách <b>${esc(r.donVi.join(', '))}</b> · ${r.soNguoi} người. ${qh ? `<b style="color:#dc2626">${qh} khóa quá hạn.</b>` : 'Không ai quá hạn.'} ${xong}/${r.data.length} khóa đã xong.</div>
      ${Object.keys(nguoi).length ? dsDai(Object.entries(nguoi).map(([ma, n]) => `<div class="mdt-the" data-k="${dk(n.hoTen + ' ' + n.chucDanh + ' ' + n.ds.map(x => x.khoaTen).join(' '))}" style="padding:12px">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(n.hoTen)}</b><span class="mdt-dem">${esc(n.chucDanh)}</span></div>
        ${n.ds.map(x => `<div class="mdt-tl" style="margin-top:6px"><span class="ten">${esc(x.khoaTen)}<div class="mdt-tien" style="margin-top:4px"><i style="width:${x.phanTram}%"></i></div></span>
          <span class="mdt-pill ${x.trangThai}">${esc(r.trangThaiTen[x.trangThai])}${x.quaHanNgay ? ' ' + x.quaHanNgay + ' ngày' : ''}</span>${x.han ? '<span class="mdt-dem">hạn ' + ngay(x.han) + '</span>' : ''}
          ${x.trangThai === 'qua_han' || x.trangThai === 'dang_hoc' || x.trangThai === 'chua_hoc' ? `<button class="btn btn-sm" type="button" data-nhac="${esc(ma)}|${esc(x.khoa)}">🔔 Nhắc</button>` : ''}</div>`).join('')}</div>`), { goiY: 'Tìm người, khóa…' })
        : '<div class="mdt-trong">Người trong đơn vị bạn chưa được giao khóa nào.</div>'}
      ${r.nguoiChuaGan.length ? `<div class="mdt-dem" style="margin-top:8px">Chưa được giao khóa: ${esc(r.nguoiChuaGan.map(x => x.hoTen).join(', '))}</div>` : ''}`;
    el.querySelectorAll('[data-nhac]').forEach(b => b.onclick = () => nutBan(b, async () => { const [ma, khoa] = b.dataset.nhac.split('|'); const j = await goi('dt_nhac_hoc', { ma, khoa }); C.toast(j.daGui ? '🔔 Đã nhắc qua Telegram' : 'Người này chưa nối Telegram, nhắc trực tiếp giúp nhé.', j.daGui ? 'ok' : 'bad'); }));
  }

  /* ═════════════ KHÓA HỌC (quản trị) ═════════════ */
  async function veKhoa(el) {
    const r = await goi('dt_khoa_ds', {}, 2), soan = coQ('DAOTAO.NOIDUNG');
    el.innerHTML = `${soan ? '<div class="mdt-nut" style="margin:0 0 12px"><button class="btn btn-y" type="button" id="mdtTaoKhoa">＋ Tạo khóa học</button><button class="btn" type="button" id="mdtLsKhoa">🕘 Lịch sử thao tác</button></div>' : ''}
      ${r.data.length ? dsDai(r.data.map(k => { const m = mauKhoa(k);
        return `<div class="mdt-the bam" style="--m:${m}" data-ma="${esc(k.ma)}" data-k="${dk(k.ten + ' ' + k.nhom + ' ' + k.ma)}"><span class="bia">${k.trangThai === 'mo' ? '📗' : k.trangThai === 'an' ? '📕' : '📝'}</span>
        <h4>${esc(k.ten)}</h4><div><span class="mdt-nhan ${k.trangThai === 'mo' ? 'xanh' : k.trangThai === 'an' ? 'xam' : 'vang'}">${esc(k.trangThaiTen)}</span> ${k.nhom ? '<span class="mdt-nhan xam">' + esc(k.nhom) + '</span>' : ''} ${k.moTatCa ? '<span class="mdt-nhan tim">Mở cho mọi người</span>' : ''}</div>
        <div class="mdt-dong">${k.soBai} bài · ${k.soGan} người được giao · ${k.soXong} đã xong</div>
        <div class="mdt-thanh"><i style="width:${k.soGan ? Math.round(k.soXong / k.soGan * 100) : 0}%"></i></div><div class="mdt-dem">Sửa lần cuối ${ngayGio(k.capNhatLuc)} · ${esc(k.capNhatBoi || k.taoBoi)}</div></div>`; }), { goiY: 'Tìm khóa học…', lop: 'mdt-luoi' })
        : `<div class="mdt-trong"><div class="big">🗂️</div><b>Chưa có khóa học nào.</b>${soan ? '<br>Bấm “Tạo khóa học” để bắt đầu: đặt tên, thêm bài video YouTube, PDF, bài kiểm tra, bài thực hành, rồi mở khóa.' : ''}</div>`}`;
    el.querySelectorAll('[data-ma]').forEach(x => x.onclick = () => moSuaKhoa(x.dataset.ma));
    const t = $('mdtTaoKhoa'); if (t) t.onclick = () => moFormKhoa(null);
    const ls = $('mdtLsKhoa'); if (ls) ls.onclick = () => moLichSu('');
  }
  async function moLichSu(khoa) {
    const d = moLop('🕘 Lịch sử thao tác', '⏳');
    try { const r = await goi('dt_lich_su', { khoa }); d.querySelector('.mdt-than').innerHTML = r.data.length ? dsDai(r.data.map(x => { const t = `<b>${ngayGio(x.luc)}</b> · ${esc(x.nguoi)} · ${esc(x.hanhDong)}${x.khoa ? ' · ' + esc(x.khoa) : ''}<br>${esc(x.noiDung)}`; return `<div class="mdt-tl" data-k="${dk(t)}"><span class="ten">${t}</span></div>`; }), { goiY: 'Tìm…' }) : '<div class="mdt-trong">Chưa có thao tác nào.</div>'; }
    catch (e) { d.querySelector('.mdt-than').innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; }
  }
  let TK_CACHE = null;
  async function dsTaiKhoan() {
    if (TK_CACHE) return TK_CACHE;
    try { TK_CACHE = (await goi('dt_quyen_list', {})).taiKhoan; } catch (e) { TK_CACHE = null; }
    return TK_CACHE;
  }
  async function moFormKhoa(k, sauKhi) {
    const gv = (k && k.giangVienTen) || [];
    const d = moLop(k ? '✏️ Sửa thông tin khóa' : '＋ Tạo khóa học', `
      <label>Tên khóa học<input type="text" id="mdtKTen" maxlength="150" value="${esc(k ? k.ten : '')}" placeholder="Vd: Phục vụ phòng chuẩn BMB"></label>
      <label>Mô tả ngắn<textarea id="mdtKMoTa" maxlength="3000" placeholder="Học xong khóa này nhân viên làm được gì">${esc(k ? k.moTa : '')}</textarea></label>
      <div class="mdt-hang"><label>Nhóm / danh mục<input type="text" id="mdtKNhom" maxlength="60" value="${esc(k ? k.nhom : '')}" placeholder="Onboarding, Kỹ năng phục vụ…"></label>
        <label>Hạn mặc định khi gán (ngày)<input type="number" id="mdtKHan" min="0" max="365" value="${k ? k.hanNgay : 14}"></label></div>
      <label class="ngang"><input type="checkbox" id="mdtKLanLuot" ${k && k.hocLanLuot ? 'checked' : ''}> Học lần lượt: bài sau mở khi xong các bài bắt buộc phía trước</label>
      <label class="ngang"><input type="checkbox" id="mdtKMo" ${k && k.moTatCa ? 'checked' : ''}> Mở cho mọi nhân viên tự học (không bắt buộc, không hạn)</label>
      <label>Giảng viên / người chấm của khóa <span class="mdt-dem">(chấm bài thực hành của khóa này, không cần quyền Chấm)</span>${oChon('mdtKGvChon', '', '＋ Thêm giảng viên…')}<div id="mdtKGv" style="margin-top:4px"></div></label>`,
      `<button class="btn" type="button" data-dong>Huỷ</button><button class="btn btn-y" type="button" id="mdtKLuu">💾 Lưu</button>`);
    const chon = gv.map(x => ({ v: x.taiKhoan, t: x.hoTen }));
    const veGv = () => { $('mdtKGv').innerHTML = chon.map((x, i) => `<span class="mdt-chip">${esc(x.t)}<button type="button" data-bo="${i}">✕</button></span>`).join('') || '<span class="mdt-dem">Chưa có</span>';
      $('mdtKGv').querySelectorAll('[data-bo]').forEach(b => b.onclick = () => { chon.splice(Number(b.dataset.bo), 1); veGv(); }); };
    veGv();
    d.querySelector('[data-dong]').onclick = () => dongLop();
    $('mdtKLuu').onclick = () => nutBan($('mdtKLuu'), async () => {
      const j = await goi('dt_khoa_luu', { ma: k ? k.ma : '', ten: $('mdtKTen').value, moTa: $('mdtKMoTa').value, nhom: $('mdtKNhom').value, hanNgay: Number($('mdtKHan').value || 0),
        hocLanLuot: $('mdtKLanLuot').checked, moTatCa: $('mdtKMo').checked, giangVien: chon.map(x => x.v), mau: k ? k.mau : '' });
      dongLop(); C.toast('💾 Đã lưu khóa học', 'ok');
      if (sauKhi) sauKhi(); else { veTab(); moSuaKhoa(j.ma); }
    });
    // danh sách giảng viên nạp sau, để nút Lưu bấm được ngay
    dsTaiKhoan().then(tk => { if (!d.isConnected) return;
    if (tk) ganOChon('mdtKGvChon', tk.map(x => ({ v: x.taiKhoan, t: x.hoTen, phu: x.taiKhoan })), v => { if (v && !chon.some(x => x.v === v)) { chon.push({ v, t: (tk.find(x => x.taiKhoan === v) || {}).hoTen || v }); veGv(); } $('mdtKGvChon').value = ''; d.querySelector('[data-oc="mdtKGvChon"] .mdt-oc-nut span').textContent = '＋ Thêm giảng viên…'; });
    else d.querySelector('[data-oc="mdtKGvChon"]').outerHTML = '<div class="mdt-dem">Danh sách tài khoản chỉ hiện cho trưởng L&D (người có quyền Phân quyền).</div>';
    });
  }
  /** Màn soạn khóa: thông tin, chủ đề, bài (thêm, sửa, ẩn, xếp thứ tự), mở / ẩn khóa. */
  async function moSuaKhoa(ma) {
    const d = moLop('🗂️ Khóa học', '⏳', '', true), than = d.querySelector('.mdt-than');
    const ve = async () => {
      let r; try { r = await goi('dt_khoa_chi_tiet', { ma }); } catch (e) { than.innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; return; }
      const k = r.khoa, soan = r.quyen['DAOTAO.NOIDUNG'], m = mauKhoa(k);
      d.querySelector('.mdt-dau h3').textContent = '🗂️ ' + k.ten;
      const nhom = [...r.chuDe.map(c => ({ c, bai: r.bai.filter(b => b.chuDe === c.id) })), { c: null, bai: r.bai.filter(b => !r.chuDe.some(c => c.id === b.chuDe)) }];
      const thuTu = nhom.flatMap(g => g.bai.map(b => b.id));
      than.innerHTML = `<div class="mdt-the" style="--m:${m}"><h4>${esc(k.ten)} <span class="mdt-nhan ${k.trangThai === 'mo' ? 'xanh' : k.trangThai === 'an' ? 'xam' : 'vang'}">${esc(k.trangThaiTen)}</span></h4>
        <div class="mdt-dong">${esc(k.moTa || 'Chưa có mô tả')}</div><div class="mdt-dong">Mã ${esc(k.ma)} · hạn mặc định ${k.hanNgay} ngày · ${k.hocLanLuot ? 'học lần lượt' : 'học tự do'}${k.moTatCa ? ' · mở cho mọi người' : ''}${k.giangVienTen.length ? ' · giảng viên: ' + esc(k.giangVienTen.map(x => x.hoTen).join(', ')) : ''}</div>
        <div class="mdt-nut">${soan ? `<button class="btn btn-sm" type="button" id="mdtSuaTT">✏️ Sửa thông tin</button>
          ${k.trangThai !== 'mo' ? '<button class="btn btn-y btn-sm" type="button" data-tt="mo">🚀 Mở khóa</button>' : '<button class="btn btn-sm" type="button" data-tt="an">🙈 Ẩn khóa</button>'}
          ${k.trangThai === 'an' ? '<button class="btn btn-sm" type="button" data-tt="nhap">Về nháp</button>' : ''}<button class="btn btn-sm" type="button" id="mdtNhanBan">⧉ Nhân bản</button>` : ''}
          <button class="btn btn-sm" type="button" id="mdtXemThu">👁 Xem thử như học viên</button><button class="btn btn-sm" type="button" id="mdtLsK">🕘 Lịch sử</button></div></div>
        ${soan ? `<div class="mdt-nut"><b style="flex:1">Bài học</b><button class="btn btn-sm" type="button" id="mdtThemCd">＋ Chủ đề</button>${Object.entries(IC_BAI).map(([l, ic]) => `<button class="btn btn-sm" type="button" data-them="${l}">${ic} ${({ video: 'Video', pdf: 'PDF', tai_lieu: 'Tài liệu', link: 'Link', thi: 'Kiểm tra', thuc_hanh: 'Thực hành' })[l]}</button>`).join('')}</div>` : ''}
        ${r.bai.length ? nhom.filter(g => g.c || g.bai.length).map(g => `<div class="mdt-cd">${g.c ? esc(g.c.ten) + (soan ? ` <button class="btn btn-sm" type="button" data-cd-sua="${g.c.id}">✏️</button><button class="btn btn-sm" type="button" data-cd-xoa="${g.c.id}">🗑</button>` : '') : (r.chuDe.length ? 'Bài khác' : '')}</div>
          ${g.bai.map(b => `<div class="mdt-sua-bai ${b.an ? 'an' : ''}"><span style="font-size:20px">${IC_BAI[b.loai]}</span><span class="ten"><b>${esc(b.ten)}</b><br><span class="mdt-dem">${esc(b.loaiTen)}${b.batBuoc ? '' : ' · không bắt buộc'}${b.an ? ' · đang ẩn' : ''}${moTaBai(b)}</span></span>
            ${soan ? `<button class="btn btn-sm" type="button" data-len="${b.id}" title="Lên">↑</button><button class="btn btn-sm" type="button" data-xuong="${b.id}" title="Xuống">↓</button><button class="btn btn-sm" type="button" data-sua="${b.id}">Sửa</button><button class="btn btn-sm" type="button" data-xoa="${b.id}">🗑</button>` : ''}</div>`).join('') || '<div class="mdt-dem">Chưa có bài trong chủ đề này.</div>'}`).join('')
          : '<div class="mdt-trong"><div class="big">🧩</div>Chưa có bài nào. Thêm bài bằng các nút phía trên.</div>'}`;
      const nut = (sel, fn) => than.querySelectorAll(sel).forEach(b => b.onclick = () => nutBan(b, () => fn(b)));
      nut('[data-tt]', async b => { try { await goi('dt_khoa_trang_thai', { ma, trangThai: b.dataset.tt }); } catch (e) { if (e.j && e.j.bai) throw new Error(LOI.BAI_THIEU_NGUON + ' ' + e.j.bai.join(', ')); throw e; } C.toast('Đã đổi trạng thái', 'ok'); ve(); veTab(); });
      const s1 = $('mdtSuaTT'); if (s1) s1.onclick = () => moFormKhoa(k, () => { ve(); veTab(); });
      const nb = $('mdtNhanBan'); if (nb) nb.onclick = () => nutBan(nb, async () => { const j = await goi('dt_khoa_nhan_ban', { ma }); C.toast('⧉ Đã tạo bản sao (nháp)', 'ok'); dongLop(); veTab(); moSuaKhoa(j.ma); });
      $('mdtXemThu').onclick = () => moKhoaHoc(ma);
      $('mdtLsK').onclick = () => moLichSu(ma);
      const tc = $('mdtThemCd'); if (tc) tc.onclick = () => nhapChu('＋ Chủ đề mới', '', async ten => { await goi('dt_chu_de_luu', { khoa: ma, ten }); ve(); });
      than.querySelectorAll('[data-cd-sua]').forEach(b => b.onclick = () => { const c = r.chuDe.find(x => x.id === Number(b.dataset.cdSua)); nhapChu('✏️ Đổi tên chủ đề', c.ten, async ten => { await goi('dt_chu_de_luu', { id: c.id, ten }); ve(); }); });
      nut('[data-cd-xoa]', async b => { if (!confirm('Xoá chủ đề này? Bài trong chủ đề chuyển sang “Bài khác”.')) return; await goi('dt_chu_de_xoa', { id: Number(b.dataset.cdXoa) }); ve(); });
      than.querySelectorAll('[data-them]').forEach(b => b.onclick = () => moFormBai(k, r.chuDe, { loai: b.dataset.them }, ve));
      than.querySelectorAll('[data-sua]').forEach(b => b.onclick = () => moFormBai(k, r.chuDe, r.bai.find(x => x.id === Number(b.dataset.sua)), ve));
      nut('[data-xoa]', async b => { if (!confirm('Xoá bài này? Bài đã có người học sẽ chỉ bị ẩn, giữ tiến độ.')) return; const j = await goi('dt_bai_xoa', { id: Number(b.dataset.xoa) }); C.toast(j.chiAn ? 'Bài đã có người học nên chỉ ẩn' : 'Đã xoá bài', 'ok'); ve(); });
      const doi = async (id, buoc) => {
        const g = nhom.find(x => x.bai.some(b => b.id === id)), i = g.bai.findIndex(b => b.id === id), j = i + buoc;
        if (j < 0 || j >= g.bai.length) return;
        const ds = thuTu.slice(), a = ds.indexOf(g.bai[i].id), z = ds.indexOf(g.bai[j].id); [ds[a], ds[z]] = [ds[z], ds[a]];
        await goi('dt_bai_doi_cho', { khoa: ma, thuTu: ds }); ve();
      };
      nut('[data-len]', b => doi(Number(b.dataset.len), -1)); nut('[data-xuong]', b => doi(Number(b.dataset.xuong), 1));
    };
    await ve();
  }
  function moTaBai(b) {
    const c = b.cauHinh || {};
    if (b.loai === 'video') return ' · YouTube' + (c.giay ? ' ' + phutGiay(c.giay) : '') + ' · đạt ' + c.nguong + '%';
    if (b.loai === 'pdf') return b.file ? ' · ' + esc(b.file.ten) + ' (' + dungLuong(b.file.kichThuoc) + ')' + (c.cheDo === 'mo' ? ' · chỉ cần mở' : ' · lật đủ trang') : ' · chưa có file';
    if (b.loai === 'tai_lieu') return b.file ? ' · ' + esc(b.file.ten) : ' · chưa có file';
    if (b.loai === 'thi') return ' · ' + ((c.cauHoi && c.cauHoi.length) ? c.cauHoi.length + ' câu chọn sẵn' : c.soCau + ' câu ngẫu nhiên từ ' + (c.nhom || []).join(', ')) + (c.phut ? ' · ' + c.phut + ' phút' : '') + ' · đạt ' + c.diemDat + '%' + (c.soLan ? ' · ' + c.soLan + ' lượt' : '');
    if (b.loai === 'thuc_hanh') return ' · nộp: ' + (c.choPhep || []).map(x => ({ file: 'file', ghi_am: 'ghi âm', link: 'link', video: 'video' })[x]).join(', ');
    return '';
  }
  function nhapChu(tieuDe, giaTri, luu) {
    const d = moLop(tieuDe, `<label>Tên<input type="text" id="mdtNhapChu" maxlength="120" value="${esc(giaTri)}"></label>`, '<button class="btn" type="button" data-dong>Huỷ</button><button class="btn btn-y" type="button" id="mdtNhapLuu">Lưu</button>');
    d.querySelector('[data-dong]').onclick = () => dongLop();
    setTimeout(() => $('mdtNhapChu').focus(), 50);
    $('mdtNhapLuu').onclick = () => nutBan($('mdtNhapLuu'), async () => { await luu($('mdtNhapChu').value); dongLop(); });
  }
  /** Thêm / sửa một bài (theo loại). */
  async function moFormBai(k, chuDe, b, sauKhi) {
    const loai = b.loai, c = b.cauHinh || {}, sua = !!b.id;
    let fileMoi = null, nhomCh = [];
    let rieng = '';
    if (loai === 'video') rieng = `<label>Link YouTube <span class="mdt-dem">(để chế độ Không công khai, bật Cho phép nhúng)</span><input type="url" id="mdtBYt" value="${esc(c.yt ? 'https://youtu.be/' + c.yt : '')}" placeholder="https://youtu.be/…"></label>
      <div class="mdt-vid" id="mdtBXem" style="display:none"><div id="mdtBYtXem"></div></div>
      <div class="mdt-hang"><label>Thời lượng (giây, tự đọc khi xem thử)<input type="number" id="mdtBGiay" min="0" value="${c.giay || ''}"></label><label>Ngưỡng hoàn thành (%)<input type="number" id="mdtBNguong" min="50" max="100" value="${c.nguong || 85}"></label></div>
      <label class="ngang"><input type="checkbox" id="mdtBNhanh" ${c.choNhanh ? 'checked' : ''}> Cho phát nhanh hơn 1x</label>
      <div class="mdt-canh" style="margin:0">Video có nhạc nền (nhất là nhạc karaoke) dễ bị YouTube chặn vì bản quyền: dùng nhạc miễn phí bản quyền hoặc không nhạc. Video có quy trình nội bộ, giá, số liệu thì sau này chuyển sang kho riêng.</div>`;
    else if (loai === 'pdf' || loai === 'tai_lieu') rieng = `<label>${loai === 'pdf' ? 'File PDF (tối đa 50 MB; slide PowerPoint xuất ra PDF trước)' : 'File tài liệu (Word, Excel, PowerPoint, PDF, ảnh; tối đa 50 MB)'}
        <input type="file" id="mdtBFile" accept="${loai === 'pdf' ? 'application/pdf' : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*,.txt,.zip'}"></label>
      <div id="mdtBFileTT" class="mdt-dem">${b.file ? 'Đang dùng: ' + esc(b.file.ten) + ' (' + dungLuong(b.file.kichThuoc) + '). Chọn file mới để thay (bản cũ giữ 90 ngày rồi tự xoá).' : 'Chưa có file.'}</div><div class="mdt-tien" id="mdtBTien" style="display:none"><i style="width:0%"></i></div>
      ${loai === 'pdf' ? `<div class="mdt-hang"><label>Cách tính hoàn thành<select id="mdtBCheDo"><option value="lat" ${c.cheDo !== 'mo' ? 'selected' : ''}>Lật đủ các trang</option><option value="mo" ${c.cheDo === 'mo' ? 'selected' : ''}>Chỉ cần mở</option></select></label>
        <label>Mỗi trang hiện ít nhất (giây)<input type="number" id="mdtBGiayTrang" min="1" max="60" value="${c.giayTrang || 3}"></label></div>` : ''}`;
    else if (loai === 'link') rieng = `<label>Đường dẫn (Google Drive, Google Slides…)<input type="url" id="mdtBUrl" value="${esc(c.url || '')}" placeholder="https://"></label><div class="mdt-dem">App chỉ biết người học đã bấm mở, không biết đã đọc hết chưa.</div>`;
    else if (loai === 'thi') {
      try { nhomCh = (await goi('dt_ch_ds', {})).nhom; } catch (e) {}
      rieng = `<label>Lấy câu hỏi ngẫu nhiên từ nhóm</label><div id="mdtBNhom">${nhomCh.length ? nhomCh.map(n => `<span class="mdt-chip ${(c.nhom || []).includes(n.ten) ? 'on' : ''}" data-nhom="${esc(n.ten)}">${esc(n.ten || '(chưa đặt nhóm)')} · ${n.so}</span>`).join('') : '<span class="mdt-dem">Chưa có câu hỏi. Vào thẻ Câu hỏi để thêm hoặc nhập Excel.</span>'}</div>
        <div class="mdt-hang"><label>Số câu mỗi lần thi<input type="number" id="mdtBSoCau" min="1" max="200" value="${c.soCau || 10}"></label><label>Thời gian (phút, 0 = không giới hạn)<input type="number" id="mdtBPhut" min="0" max="240" value="${c.phut != null ? c.phut : 15}"></label>
          <label>Điểm đạt (%)<input type="number" id="mdtBDat" min="1" max="100" value="${c.diemDat || 70}"></label><label>Số lần được làm (0 = không giới hạn)<input type="number" id="mdtBLan" min="0" max="20" value="${c.soLan != null ? c.soLan : 3}"></label></div>
        <label class="ngang"><input type="checkbox" id="mdtBDaoCau" ${c.daoCau !== false ? 'checked' : ''}> Đảo thứ tự câu</label><label class="ngang"><input type="checkbox" id="mdtBDaoDa" ${c.daoDapAn !== false ? 'checked' : ''}> Đảo thứ tự đáp án</label>
        <label class="ngang"><input type="checkbox" id="mdtBHien" ${c.hienDapAn ? 'checked' : ''}> Cho xem đáp án đúng sau khi nộp</label>
        <label>Lời dặn trước khi làm<textarea id="mdtBMoTa" maxlength="1000">${esc(c.moTa || '')}</textarea></label>`;
    } else if (loai === 'thuc_hanh') rieng = `<label>Đề bài<textarea id="mdtBDe" maxlength="4000" placeholder="Vd: Quay video 1 phút cảnh chào khách và giới thiệu phòng">${esc(c.deBai || '')}</textarea></label>
      <label>Học viên được nộp</label><div id="mdtBCho">${[['file', '📎 File (ảnh, PDF, Word, Excel ≤ 20 MB)'], ['ghi_am', '🎙️ Ghi âm (≤ 10 phút)'], ['video', '🎥 Video ngắn (≤ 3 phút)'], ['link', '🔗 Link']].map(([v, t]) => `<span class="mdt-chip ${(c.choPhep || ['file', 'ghi_am', 'link']).includes(v) ? 'on' : ''}" data-cho="${v}">${t}</span>`).join('')}</div>
      <div class="mdt-dem">Bài được chấm bởi giảng viên của khóa hoặc người có quyền Chấm. File bài nộp tự xoá sau 12 tháng kể từ khi chấm (điểm giữ mãi).</div>`;
    const d = moLop((sua ? '✏️ Sửa bài: ' : '＋ Thêm bài ') + IC_BAI[loai] + ' ' + esc(({ video: 'Video', pdf: 'PDF', tai_lieu: 'Tài liệu', link: 'Link', thi: 'Bài kiểm tra', thuc_hanh: 'Bài thực hành' })[loai]), `
      <label>Tên bài<input type="text" id="mdtBTen" maxlength="200" value="${esc(b.ten || '')}"></label>
      <div class="mdt-hang"><label>Chủ đề<select id="mdtBCd"><option value="">(không xếp chủ đề)</option>${chuDe.map(x => `<option value="${x.id}" ${b.chuDe === x.id ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label>
        <div><label class="ngang" style="margin-top:22px"><input type="checkbox" id="mdtBBB" ${b.batBuoc !== false ? 'checked' : ''}> Bắt buộc</label>${sua ? `<label class="ngang"><input type="checkbox" id="mdtBAn" ${b.an ? 'checked' : ''}> Ẩn bài</label>` : ''}</div></div>
      ${rieng}`, '<button class="btn" type="button" data-dong>Huỷ</button><button class="btn btn-y" type="button" id="mdtBLuu">💾 Lưu bài</button>');
    d.querySelector('[data-dong]').onclick = () => dongLop();
    d.querySelectorAll('[data-nhom],[data-cho]').forEach(x => x.onclick = () => x.classList.toggle('on'));
    if (loai === 'video') {
      let p = null;
      const xem = async () => { const v = $('mdtBYt').value.trim(), m = /(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/.exec(v) || /^([A-Za-z0-9_-]{11})$/.exec(v); if (!m) return;
        try { await napYT(); } catch (e) { return; } $('mdtBXem').style.display = '';
        if (p) { p.cueVideoById(m[1]); return; }
        p = new window.YT.Player('mdtBYtXem', { videoId: m[1], host: 'https://www.youtube-nocookie.com', playerVars: { rel: 0, playsinline: 1 }, events: { onReady: () => { const g = Math.round(p.getDuration() || 0); if (g) $('mdtBGiay').value = g; },
          onStateChange: () => { const g = Math.round(p.getDuration() || 0); if (g && $('mdtBGiay')) $('mdtBGiay').value = g; }, onError: () => C.toast('Video không phát được: kiểm tra chế độ Không công khai và Cho phép nhúng.', 'bad') } }); };
      $('mdtBYt').onchange = xem; if (c.yt) xem();
      const truoc = d._dong; d._dong = () => { try { p && p.destroy(); } catch (e) {} truoc && truoc(); };
    }
    if (loai === 'pdf' || loai === 'tai_lieu') $('mdtBFile').onchange = async () => {
      const f = $('mdtBFile').files[0]; if (!f) return;
      if (f.size > 50 * 1048576) { C.toast('File quá 50 MB.', 'bad'); return; }
      const tt = $('mdtBFileTT'), tien = $('mdtBTien'); tien.style.display = ''; tt.textContent = 'Đang tải ' + f.name + '…'; fileMoi = 'dang';
      try { const kq = await taiLen(f, 'hoc_lieu', null, p => { tien.firstElementChild.style.width = p + '%'; }); fileMoi = kq.id; tt.innerHTML = '✓ Đã tải <b>' + esc(kq.ten) + '</b> (' + dungLuong(kq.kichThuoc) + ')'; }
      catch (e) { fileMoi = null; tt.innerHTML = '<span style="color:#dc2626">' + esc(loiTxt(e)) + '</span>'; }
    };
    $('mdtBLuu').onclick = () => nutBan($('mdtBLuu'), async () => {
      if (fileMoi === 'dang') throw new Error('File đang tải lên, đợi chút nhé.');
      let ch = {};
      if (loai === 'video') ch = { link: $('mdtBYt').value.trim(), giay: Number($('mdtBGiay').value || 0), nguong: Number($('mdtBNguong').value || 85), choNhanh: $('mdtBNhanh').checked };
      else if (loai === 'pdf') ch = { fileId: fileMoi || (c.fileId || null), cheDo: $('mdtBCheDo').value, giayTrang: Number($('mdtBGiayTrang').value || 3) };
      else if (loai === 'tai_lieu') ch = { fileId: fileMoi || (c.fileId || null) };
      else if (loai === 'link') ch = { url: $('mdtBUrl').value.trim() };
      else if (loai === 'thi') ch = { nhom: [...d.querySelectorAll('[data-nhom].on')].map(x => x.dataset.nhom), cauHoi: c.cauHoi || [], soCau: Number($('mdtBSoCau').value || 0), phut: Number($('mdtBPhut').value || 0),
        diemDat: Number($('mdtBDat').value || 70), soLan: Number($('mdtBLan').value || 0), daoCau: $('mdtBDaoCau').checked, daoDapAn: $('mdtBDaoDa').checked, hienDapAn: $('mdtBHien').checked, moTa: $('mdtBMoTa').value };
      else if (loai === 'thuc_hanh') ch = { deBai: $('mdtBDe').value, choPhep: [...d.querySelectorAll('[data-cho].on')].map(x => x.dataset.cho) };
      if (loai === 'thi' && !ch.cauHoi.length && !ch.nhom.length) throw new Error(LOI.THI_CAN_CAU_HOI);
      try { await goi('dt_bai_luu', { id: b.id || 0, khoa: k.ma, loai, ten: $('mdtBTen').value, chuDe: Number($('mdtBCd').value) || null, batBuoc: $('mdtBBB').checked, an: sua ? $('mdtBAn').checked : false, cauHinh: ch }); }
      catch (e) { if (e.message === 'THIEU_CAU_HOI' && e.j.co != null) throw new Error('Nhóm đã chọn chỉ có ' + e.j.co + ' câu, ít hơn số câu mỗi lần thi.'); throw e; }
      dongLop(); C.toast('💾 Đã lưu bài', 'ok'); sauKhi && sauKhi();
    });
  }

  /* ═════════════ NGÂN HÀNG CÂU HỎI ═════════════ */
  let CH_NHOM = '';
  async function veCauHoi(el) {
    const r = await goi('dt_ch_ds', { nhom: CH_NHOM }, 2);
    el.innerHTML = `<div class="mdt-nut" style="margin:0 0 10px"><button class="btn btn-y" type="button" id="mdtChThem">＋ Thêm câu hỏi</button><button class="btn" type="button" id="mdtChNhap">📥 Nhập từ Excel</button><button class="btn" type="button" id="mdtChMau">⬇ File mẫu Excel</button></div>
      <div style="margin-bottom:8px"><span class="mdt-chip ${!CH_NHOM ? 'on' : ''}" data-loc-nhom="">Tất cả</span>${r.nhom.map(n => `<span class="mdt-chip ${CH_NHOM === n.ten ? 'on' : ''}" data-loc-nhom="${esc(n.ten)}">${esc(n.ten || '(chưa đặt nhóm)')} · ${n.so}</span>`).join('')}</div>
      ${r.data.length ? dsDai(r.data.map(c => `<div class="mdt-cau" data-k="${dk(c.noiDung + ' ' + c.nhom + ' ' + c.luaChon.join(' '))}"><div class="hoi">${esc(c.noiDung)}</div>
        <div class="mdt-dong"><span class="mdt-nhan xam">${esc(c.nhom || 'Chưa đặt nhóm')}</span><span class="mdt-nhan tim">${esc(c.loaiTen)}</span><span>${c.diem} điểm</span></div>
        <div style="font-size:13px">${c.luaChon.map((t, i) => `<div>${c.dapAn.includes(i) ? '✅' : '▫️'} ${esc(t)}</div>`).join('')}</div>${c.giaiThich ? `<div class="mdt-dem">💡 ${esc(c.giaiThich)}</div>` : ''}
        <div class="mdt-nut" style="margin-top:4px"><button class="btn btn-sm" type="button" data-sua-ch="${c.id}">Sửa</button><button class="btn btn-sm" type="button" data-xoa-ch="${c.id}">🗑 Xoá</button></div></div>`), { goiY: 'Tìm câu hỏi…' })
        : '<div class="mdt-trong"><div class="big">❓</div>Chưa có câu hỏi. Thêm từng câu hoặc nhập nhanh từ Excel theo file mẫu.</div>'}`;
    el.querySelectorAll('[data-loc-nhom]').forEach(x => x.onclick = () => { CH_NHOM = x.dataset.locNhom; veTab(); });
    $('mdtChThem').onclick = () => moFormCauHoi({ nhom: CH_NHOM, loai: 'mot', luaChon: ['', '', '', ''], dapAn: [] }, r.nhom);
    el.querySelectorAll('[data-sua-ch]').forEach(x => x.onclick = () => moFormCauHoi(r.data.find(c => c.id === Number(x.dataset.suaCh)), r.nhom));
    el.querySelectorAll('[data-xoa-ch]').forEach(x => x.onclick = () => nutBan(x, async () => { if (!confirm('Xoá câu hỏi này? Bài thi đã làm vẫn giữ kết quả.')) return; await goi('dt_ch_xoa', { id: Number(x.dataset.xoaCh) }); veTab(); }));
    $('mdtChMau').onclick = () => nutBan($('mdtChMau'), taiMauExcel);
    $('mdtChNhap').onclick = () => moNhapExcel();
  }
  function moFormCauHoi(c, nhom) {
    let lc = (c.luaChon || []).slice(), da = new Set(c.dapAn || []);
    const d = moLop(c.id ? '✏️ Sửa câu hỏi' : '＋ Câu hỏi mới', `
      <div class="mdt-hang"><label>Nhóm (chủ đề câu hỏi)<input type="text" id="mdtChNhom" list="mdtChNhomDs" maxlength="60" value="${esc(c.nhom || '')}"><datalist id="mdtChNhomDs">${(nhom || []).map(n => `<option value="${esc(n.ten)}">`).join('')}</datalist></label>
        <label>Loại<select id="mdtChLoai"><option value="mot">Một đáp án</option><option value="nhieu">Nhiều đáp án</option><option value="dung_sai">Đúng / Sai</option></select></label><label>Điểm<input type="number" id="mdtChDiem" min="0.5" max="100" step="0.5" value="${c.diem || 1}"></label></div>
      <label>Câu hỏi<textarea id="mdtChNd" maxlength="2000">${esc(c.noiDung || '')}</textarea></label>
      <label>Lựa chọn <span class="mdt-dem">(tick vào đáp án đúng)</span></label><div id="mdtChLc" style="display:grid;gap:6px"></div>
      <div><button class="btn btn-sm" type="button" id="mdtChThemLc">＋ Thêm lựa chọn</button></div>
      <label>Giải thích (hiện sau khi nộp, nếu bài thi cho xem đáp án)<textarea id="mdtChGt" maxlength="1000">${esc(c.giaiThich || '')}</textarea></label>`,
      '<button class="btn" type="button" data-dong>Huỷ</button><button class="btn btn-y" type="button" id="mdtChLuu">💾 Lưu</button>');
    $('mdtChLoai').value = c.loai || 'mot';
    const ve = () => {
      const loai = $('mdtChLoai').value;
      if (loai === 'dung_sai') { lc = ['Đúng', 'Sai']; }
      $('mdtChLc').innerHTML = lc.map((t, i) => `<div class="mdt-lc"><input type="${loai === 'nhieu' ? 'checkbox' : 'radio'}" name="mdtChDa" data-da="${i}" ${da.has(i) ? 'checked' : ''}><input type="text" data-lc="${i}" value="${esc(t)}" maxlength="500" ${loai === 'dung_sai' ? 'readonly' : ''} placeholder="Lựa chọn ${String.fromCharCode(65 + i)}">${loai !== 'dung_sai' && lc.length > 2 ? `<button class="btn btn-sm" type="button" data-bo-lc="${i}">✕</button>` : '<span></span>'}</div>`).join('');
      $('mdtChThemLc').style.display = loai === 'dung_sai' || lc.length >= 8 ? 'none' : '';
      $('mdtChLc').querySelectorAll('[data-lc]').forEach(x => x.oninput = () => { lc[Number(x.dataset.lc)] = x.value; });
      $('mdtChLc').querySelectorAll('[data-da]').forEach(x => x.onchange = () => { if ($('mdtChLoai').value !== 'nhieu') da = new Set(); if (x.checked) da.add(Number(x.dataset.da)); else da.delete(Number(x.dataset.da)); });
      $('mdtChLc').querySelectorAll('[data-bo-lc]').forEach(x => x.onclick = () => { const i = Number(x.dataset.boLc); lc.splice(i, 1); da = new Set([...da].filter(j => j !== i).map(j => j > i ? j - 1 : j)); ve(); });
    };
    $('mdtChLoai').onchange = () => { da = new Set(); if ($('mdtChLoai').value !== 'dung_sai' && lc.join('') === 'ĐúngSai') lc = ['', '', '', '']; ve(); };
    $('mdtChThemLc').onclick = () => { lc.push(''); ve(); };
    ve();
    d.querySelector('[data-dong]').onclick = () => dongLop();
    $('mdtChLuu').onclick = () => nutBan($('mdtChLuu'), async () => {
      await goi('dt_ch_luu', { id: c.id || 0, nhom: $('mdtChNhom').value, loai: $('mdtChLoai').value, noiDung: $('mdtChNd').value, luaChon: lc.map(x => x.trim()), dapAn: [...da], giaiThich: $('mdtChGt').value, diem: Number($('mdtChDiem').value || 1) });
      dongLop(); C.toast('💾 Đã lưu câu hỏi', 'ok'); veTab();
    });
  }
  const COT_MAU = ['Nhóm', 'Loại (mot/nhieu/dung_sai)', 'Câu hỏi', 'A', 'B', 'C', 'D', 'E', 'F', 'Đáp án đúng (vd A hoặc A,C; Đúng/Sai)', 'Giải thích', 'Điểm'];
  async function taiMauExcel() {
    await C.napXLSX();
    const ws = XLSX.utils.aoa_to_sheet([COT_MAU,
      ['Chào khách', 'mot', 'Khi khách bước vào quầy, nhân viên làm gì đầu tiên?', 'Chào và mỉm cười', 'Hỏi số điện thoại', 'Báo giá phòng', '', '', '', 'A', 'Luôn chào trước khi hỏi.', 1],
      ['Chào khách', 'nhieu', 'Những việc cần làm khi dẫn khách vào phòng?', 'Bật đèn, điều hoà', 'Hướng dẫn remote', 'Thu tiền trước', '', '', '', 'A,B', '', 1],
      ['An toàn', 'dung_sai', 'Lối thoát hiểm phải luôn thông thoáng.', '', '', '', '', '', '', 'Đúng', '', 1]]);
    ws['!cols'] = [{ wch: 16 }, { wch: 14 }, { wch: 50 }, { wch: 24 }, { wch: 24 }, { wch: 24 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 30 }, { wch: 8 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Câu hỏi');
    XLSX.writeFile(wb, 'Mau_cau_hoi_Dao_tao_BMB.xlsx');
  }
  function moNhapExcel() {
    const d = moLop('📥 Nhập câu hỏi từ Excel', `<div class="mdt-goiy">Dùng đúng file mẫu (nút “File mẫu Excel”). Mỗi dòng một câu. Dòng lỗi được bỏ qua và báo lại, các dòng đúng vẫn nhập.</div>
      <label>Nhóm cho các dòng để trống nhóm<input type="text" id="mdtNxNhom" maxlength="60" value="${esc(CH_NHOM)}"></label><label>File Excel (.xlsx)<input type="file" id="mdtNxFile" accept=".xlsx,.xls,.csv"></label><div id="mdtNxKq"></div>`,
      '<button class="btn" type="button" data-dong>Đóng</button><button class="btn btn-y" type="button" id="mdtNxLuu">📥 Nhập</button>');
    d.querySelector('[data-dong]').onclick = () => dongLop();
    $('mdtNxLuu').onclick = () => nutBan($('mdtNxLuu'), async () => {
      const f = $('mdtNxFile').files[0]; if (!f) throw new Error('Chọn file Excel trước.');
      await C.napXLSX();
      const wb = XLSX.read(await f.arrayBuffer()), dong = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      const cau = dong.slice(1).map((x, i) => {
        if (!x.some(v => String(v).trim())) return null;
        const loai = ['mot', 'nhieu', 'dung_sai'].includes(String(x[1]).trim()) ? String(x[1]).trim() : 'mot';
        const lc = loai === 'dung_sai' ? ['Đúng', 'Sai'] : x.slice(3, 9).map(v => String(v).trim()).filter(Boolean);
        const daTxt = khongDau(String(x[9]));
        const dapAn = loai === 'dung_sai' ? [/^(dung|d|true|1)$/.test(daTxt.trim()) ? 0 : 1] : daTxt.toUpperCase().split(/[,;\s]+/).filter(Boolean).map(ch => ch.charCodeAt(0) - 65).filter(n => n >= 0 && n < 6);
        return { dong: i + 2, nhom: String(x[0]).trim(), loai, noiDung: String(x[2]).trim(), luaChon: lc, dapAn, giaiThich: String(x[10]).trim(), diem: Number(x[11]) || 1 };
      }).filter(Boolean);
      try {
        const j = await goi('dt_ch_nhap', { cau, nhomMacDinh: $('mdtNxNhom').value });
        $('mdtNxKq').innerHTML = `<div class="mdt-goiy">✓ Đã nhập ${j.nhap} câu.</div>${j.loi.length ? '<div class="mdt-canh">Bỏ qua ' + j.loi.length + ' dòng: ' + j.loi.slice(0, 30).map(l => 'dòng ' + l.dong + ' (' + (LOI[l.loi] || l.loi) + ')').join('; ') + '</div>' : ''}`;
        veTab();
      } catch (e) { if (e.j && e.j.loi) { $('mdtNxKq').innerHTML = '<div class="mdt-loi">Không dòng nào hợp lệ: ' + e.j.loi.slice(0, 20).map(l => 'dòng ' + l.dong + ' (' + (LOI[l.loi] || l.loi) + ')').join('; ') + '</div>'; return; } throw e; }
    });
  }

  /* ═════════════ GÁN KHÓA ═════════════ */
  async function veGan(el) {
    const r = await goi('dt_gan_ds', {}, 2);
    el.innerHTML = `${r.coGan ? '<div class="mdt-nut" style="margin:0 0 10px"><button class="btn btn-y" type="button" id="mdtGanMoi">📌 Gán khóa</button></div>' : ''}
      ${r.data.length ? dsDai(r.data.map(g => `<div class="mdt-the" style="--m:${g.thuHoi ? '#94a3b8' : '#2563eb'};padding:12px" data-k="${dk(g.khoaTen + ' ' + g.moTa + ' ' + g.nguoi.map(x => x.hoTen).join(' '))}">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${esc(g.khoaTen)}</b>${g.thuHoi ? '<span class="mdt-nhan xam">Đã thu hồi</span>' : ''}${g.batBuoc ? '<span class="mdt-nhan">Bắt buộc</span>' : '<span class="mdt-nhan xam">Tự chọn</span>'}${g.tuDong ? '<span class="mdt-nhan tim">Tự gán người mới</span>' : ''}</div>
        <div class="mdt-dong">👥 ${esc(g.moTa)} · ${g.han ? 'hạn ' + ngay(g.han) : g.soNgay ? g.soNgay + ' ngày từ khi nhận' : 'không hạn'} · gán ${ngayGio(g.taoLuc)} bởi ${esc(g.taoBoi)}</div>
        <div class="mdt-thanh"><i style="width:${g.so ? Math.round(g.xong / g.so * 100) : 0}%"></i></div>
        <div class="mdt-dong"><b>${g.xong}/${g.so}</b> đã xong${g.quaHan ? ` · <b style="color:#dc2626">${g.quaHan} quá hạn</b>` : ''}${g.ghiChu ? ' · ' + esc(g.ghiChu) : ''}</div>
        <div class="mdt-nut"><button class="btn btn-sm" type="button" data-xem-gan="${g.id}">Xem từng người</button>${r.coGan && !g.thuHoi ? `<button class="btn btn-sm" type="button" data-gh-gan="${g.id}">⏰ Gia hạn cả nhóm</button><button class="btn btn-sm" type="button" data-th-gan="${g.id}">Thu hồi</button>` : ''}</div></div>`), { goiY: 'Tìm khóa, người, nhóm…' })
        : '<div class="mdt-trong"><div class="big">📌</div>Chưa gán khóa nào. Khóa phải ở trạng thái Đang mở mới gán được.</div>'}`;
    const m = $('mdtGanMoi'); if (m) m.onclick = () => moFormGan();
    el.querySelectorAll('[data-xem-gan]').forEach(x => x.onclick = () => moNguoiGan(r.data.find(g => g.id === Number(x.dataset.xemGan)), r.coGan));
    el.querySelectorAll('[data-gh-gan]').forEach(x => x.onclick = () => hoiNgay('⏰ Gia hạn cả nhóm', async han => { const j = await goi('dt_gan_gia_han', { gan: Number(x.dataset.ghGan), han }); C.toast('Đã gia hạn ' + j.so + ' người', 'ok'); veTab(); }));
    el.querySelectorAll('[data-th-gan]').forEach(x => x.onclick = () => nutBan(x, async () => { if (!confirm('Thu hồi lần gán này? Người đã học giữ kết quả, không bị nhắc nữa.')) return; await goi('dt_gan_thu_hoi', { gan: Number(x.dataset.thGan) }); C.toast('Đã thu hồi', 'ok'); veTab(); }));
  }
  function hoiNgay(tieuDe, luu) {
    const d = moLop(tieuDe, `<label>Hạn mới<input type="date" id="mdtHoiNgay" min="${homNay(1)}" value="${homNay(7)}"></label>`, '<button class="btn" type="button" data-dong>Huỷ</button><button class="btn btn-y" type="button" id="mdtHoiLuu">Lưu</button>');
    d.querySelector('[data-dong]').onclick = () => dongLop();
    $('mdtHoiLuu').onclick = () => nutBan($('mdtHoiLuu'), async () => { await luu($('mdtHoiNgay').value); dongLop(); });
  }
  function moNguoiGan(g, coGan) {
    const ten = { dang: 'Đang học', xong: 'Đã xong', ngung: 'Ngừng', thu_hoi: 'Thu hồi' };
    const d = moLop('👥 ' + esc(g.khoaTen), dsDai(g.nguoi.map(x => `<div class="mdt-tl" data-k="${dk(x.hoTen)}"><span class="ten"><b>${esc(x.hoTen)}</b>${x.han ? ' <span class="mdt-dem">hạn ' + ngay(x.han) + '</span>' : ''}</span>
      <span class="mdt-pill ${x.quaHan ? 'qua_han' : x.trangThai === 'xong' ? 'xong' : x.trangThai === 'dang' ? 'dang_hoc' : 'ngung'}">${x.quaHan ? 'Quá hạn' : ten[x.trangThai] || x.trangThai}</span>
      ${coGan && x.trangThai === 'dang' ? `<button class="btn btn-sm" type="button" data-gh="${x.id}">⏰</button><button class="btn btn-sm" type="button" data-nhac="${esc(x.ma)}">🔔</button><button class="btn btn-sm" type="button" data-th="${x.id}">✕</button>` : ''}</div>`), { goiY: 'Tìm người…' }) || '<div class="mdt-trong">Chưa có ai.</div>');
    d.querySelectorAll('[data-gh]').forEach(b => b.onclick = () => hoiNgay('⏰ Gia hạn', async han => { await goi('dt_gan_gia_han', { ganNguoi: Number(b.dataset.gh), han }); C.toast('Đã gia hạn', 'ok'); dongLop(); veTab(); }));
    d.querySelectorAll('[data-nhac]').forEach(b => b.onclick = () => nutBan(b, async () => { const j = await goi('dt_nhac_hoc', { ma: b.dataset.nhac, khoa: g.khoa }); C.toast(j.daGui ? '🔔 Đã nhắc' : 'Người này chưa nối Telegram.', j.daGui ? 'ok' : 'bad'); }));
    d.querySelectorAll('[data-th]').forEach(b => b.onclick = () => nutBan(b, async () => { if (!confirm('Thu hồi khóa của người này?')) return; await goi('dt_gan_thu_hoi', { ganNguoi: Number(b.dataset.th) }); C.toast('Đã thu hồi', 'ok'); dongLop(); veTab(); }));
  }
  async function moFormGan() {
    const d = moLop('📌 Gán khóa học', '⏳', '<button class="btn" type="button" data-dong>Huỷ</button><button class="btn" type="button" id="mdtGXt">👁 Xem trước</button><button class="btn btn-y" type="button" id="mdtGLuu">📌 Gán</button>', true);
    d.querySelector('[data-dong]').onclick = () => dongLop();
    let ds, dt;
    try { [ds, dt] = await Promise.all([goi('dt_khoa_ds', {}), goi('dt_doi_tuong', {})]); } catch (e) { d.querySelector('.mdt-than').innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; return; }
    const mo = ds.data.filter(k => k.trangThai === 'mo');
    let cheDo = 'nhom';
    const chonNguoi = new Set(), chonDv = new Set(), chonCd = new Set();
    d.querySelector('.mdt-than').innerHTML = `${mo.length ? '' : '<div class="mdt-canh">Chưa có khóa nào Đang mở. Mở khóa ở thẻ Khóa học trước.</div>'}
      <label>Khóa học${oChon('mdtGKhoa', '', '— chọn khóa đang mở —')}</label>
      <div class="mdt-tabs" style="margin:4px 0"><button type="button" class="on" data-che="nhom">Theo nhóm (đơn vị, chức danh)</button><button type="button" data-che="nguoi">Chọn từng người</button></div>
      <div id="mdtGNhom"><label>Đơn vị / chi nhánh <span class="mdt-dem">(bỏ trống = ${dt.toanChuoi ? 'toàn chuỗi' : 'mọi chi nhánh trong phạm vi'})</span></label>
        <input type="search" placeholder="Tìm đơn vị, chi nhánh…" data-loc-hop="mdtGDv"><div class="mdt-hop-chon" id="mdtGDv">${dt.donVi.map(x => `<label data-k="${dk(x.ten)}"><input type="checkbox" value="${esc(x.ma)}"> ${esc(x.ten)}<small>${({ chi_nhanh: 'Chi nhánh', phong_ban: 'Phòng ban', vung: 'Vùng', cong_ty: 'Công ty' })[x.loai] || ''}</small></label>`).join('')}</div>
        <label style="margin-top:8px">Chức danh <span class="mdt-dem">(bỏ trống = mọi chức danh)</span></label>
        <div>${dt.chucDanh.map(x => `<span class="mdt-chip" data-cd="${esc(x.ten)}">${esc(x.ten)} · ${x.so}</span>`).join('') || '<span class="mdt-dem">Nhân sự chưa ghi chức danh</span>'}</div>
        <label class="ngang" style="margin-top:6px"><input type="checkbox" id="mdtGTuDong" checked> Người mới vào nhóm sau này cũng tự nhận khóa (vd onboarding)</label></div>
      <div id="mdtGNguoi" hidden><input type="search" placeholder="Tìm tên, chức danh, chi nhánh…" data-loc-hop="mdtGNg"><div class="mdt-dem" id="mdtGDem" style="margin:4px 0">Đã chọn 0 người</div>
        <div class="mdt-hop-chon" id="mdtGNg" style="max-height:320px">${dt.nguoi.map(x => `<label data-k="${dk(x.hoTen + ' ' + x.chucDanh + ' ' + x.donVi.join(' '))}"><input type="checkbox" value="${esc(x.ma)}"> ${esc(x.hoTen)}${x.coTaiKhoan ? '' : ' <span class="mdt-nhan vang">chưa có tài khoản</span>'}<small>${esc([x.chucDanh, x.donVi.join(', ')].filter(Boolean).join(' · '))}</small></label>`).join('')}</div>
        <div class="mdt-nut"><button class="btn btn-sm" type="button" id="mdtGChonHet">Chọn hết những người đang hiện</button><button class="btn btn-sm" type="button" id="mdtGBoHet">Bỏ chọn hết</button></div></div>
      <div class="mdt-hang"><label class="ngang" style="margin-top:20px"><input type="checkbox" id="mdtGBB" checked> Bắt buộc</label>
        <label>Hạn<select id="mdtGKieuHan"><option value="so">Số ngày kể từ khi nhận</option><option value="ngay">Ngày cụ thể</option><option value="khong">Không hạn</option></select></label>
        <label id="mdtGHanSoL">Số ngày<input type="number" id="mdtGHanSo" min="1" max="365" value="14"></label><label id="mdtGHanNgL" hidden>Ngày<input type="date" id="mdtGHanNg" min="${homNay(1)}" value="${homNay(14)}"></label></div>
      <label>Ghi chú<input type="text" id="mdtGGhi" maxlength="300" placeholder="Vd: Onboarding tháng 1"></label><div id="mdtGKq"></div>`;
    ganOChon('mdtGKhoa', mo.map(k => ({ v: k.ma, t: k.ten, phu: (k.nhom ? k.nhom + ' · ' : '') + k.soBai + ' bài · hạn mặc định ' + k.hanNgay + ' ngày' })), v => { const k = mo.find(x => x.ma === v); if (k && k.hanNgay) $('mdtGHanSo').value = k.hanNgay; });
    d.querySelectorAll('[data-che]').forEach(b => b.onclick = () => { cheDo = b.dataset.che; d.querySelectorAll('[data-che]').forEach(x => x.classList.toggle('on', x === b)); $('mdtGNhom').hidden = cheDo !== 'nhom'; $('mdtGNguoi').hidden = cheDo !== 'nguoi'; });
    d.querySelectorAll('[data-loc-hop]').forEach(i => i.oninput = () => { const k = khongDau(i.value.trim()); $(i.dataset.locHop).querySelectorAll('[data-k]').forEach(x => { x.style.display = !k || x.dataset.k.includes(k) ? '' : 'none'; }); });
    d.querySelectorAll('[data-cd]').forEach(x => x.onclick = () => { x.classList.toggle('on'); x.classList.contains('on') ? chonCd.add(x.dataset.cd) : chonCd.delete(x.dataset.cd); });
    $('mdtGDv').onchange = e => { e.target.checked ? chonDv.add(e.target.value) : chonDv.delete(e.target.value); };
    const dem = () => { $('mdtGDem').textContent = 'Đã chọn ' + chonNguoi.size + ' người'; };
    $('mdtGNg').onchange = e => { e.target.checked ? chonNguoi.add(e.target.value) : chonNguoi.delete(e.target.value); dem(); };
    $('mdtGChonHet').onclick = () => { $('mdtGNg').querySelectorAll('label').forEach(l => { if (l.style.display !== 'none') { const c = l.querySelector('input'); c.checked = true; chonNguoi.add(c.value); } }); dem(); };
    $('mdtGBoHet').onclick = () => { $('mdtGNg').querySelectorAll('input').forEach(c => { c.checked = false; }); chonNguoi.clear(); dem(); };
    $('mdtGKieuHan').onchange = () => { const v = $('mdtGKieuHan').value; $('mdtGHanSoL').hidden = v !== 'so'; $('mdtGHanNgL').hidden = v !== 'ngay'; };
    const doiTuong = () => cheDo === 'nguoi' ? { nguoi: [...chonNguoi] } : { donVi: [...chonDv], chucDanh: [...chonCd] };
    $('mdtGXt').onclick = () => nutBan($('mdtGXt'), async () => {
      if (cheDo === 'nguoi' && !chonNguoi.size) throw new Error('Chọn ít nhất 1 người.');
      const j = await goi('dt_gan_xem_truoc', { doiTuong: doiTuong() });
      $('mdtGKq').innerHTML = `<div class="mdt-goiy">👥 <b>${j.so} người</b> sẽ nhận (${esc(j.moTa)})${j.chuaCoTaiKhoan ? ', trong đó ' + j.chuaCoTaiKhoan + ' người chưa có tài khoản (có tài khoản là học được)' : ''}.${j.mau.length ? '<br>' + esc(j.mau.join(', ')) + (j.so > j.mau.length ? '…' : '') : ''}</div>`;
    });
    $('mdtGLuu').onclick = () => nutBan($('mdtGLuu'), async () => {
      const khoa = $('mdtGKhoa').value; if (!khoa) throw new Error('Chọn khóa học.');
      if (cheDo === 'nguoi' && !chonNguoi.size) throw new Error('Chọn ít nhất 1 người.');
      const kh = $('mdtGKieuHan').value;
      const j = await goi('dt_gan_tao', { khoa, doiTuong: doiTuong(), batBuoc: $('mdtGBB').checked, tuDong: cheDo === 'nhom' && $('mdtGTuDong').checked,
        han: kh === 'ngay' ? $('mdtGHanNg').value : '', soNgay: kh === 'so' ? Number($('mdtGHanSo').value || 0) : (kh === 'khong' ? '' : undefined), ghiChu: $('mdtGGhi').value });
      dongLop(); C.toast('📌 Đã gán cho ' + j.so + ' người, đã báo Telegram', 'ok'); veTab();
    });
  }

  /* ═════════════ CHẤM BÀI ═════════════ */
  let CHAM_TT = 'cho_cham';
  async function veCham(el) {
    const r = await goi('dt_cham_ds', { trangThai: CHAM_TT }, 2);
    el.innerHTML = `<div class="mdt-tabs"><button type="button" class="${CHAM_TT === 'cho_cham' ? 'on' : ''}" data-ctt="cho_cham">⏳ Chờ chấm</button><button type="button" class="${CHAM_TT === 'da_cham' ? 'on' : ''}" data-ctt="da_cham">✓ Đã chấm (60 ngày)</button></div>
      ${r.data.length ? dsDai(r.data.map(n => `<div class="mdt-tl" data-k="${dk(n.hoTen + ' ' + n.khoaTen + ' ' + n.baiTen + ' ' + n.chiNhanh)}" style="cursor:pointer" data-nop="${n.id}">
        <span class="ten"><b>${esc(n.hoTen)}</b> <span class="mdt-dem">${esc(n.chiNhanh)}</span><br>${esc(n.khoaTen)} · ${esc(n.baiTen)} · lần ${n.lan}</span>
        <span class="mdt-dem">${ngayGio(n.nop)}</span>${n.trangThai === 'cho_cham' ? `<span class="mdt-pill ${n.soNgayCho > 7 ? 'qua_han' : 'dang_hoc'}">${n.soNgayCho} ngày</span>` : `<span class="mdt-pill ${n.trangThai === 'dat' ? 'xong' : 'qua_han'}">${esc(n.trangThaiTen)}${n.diem != null ? ' ' + n.diem : ''}</span>`}</div>`), { goiY: 'Tìm người, khóa, chi nhánh…' })
        : `<div class="mdt-trong"><div class="big">${CHAM_TT === 'cho_cham' ? '🎉' : '📭'}</div>${CHAM_TT === 'cho_cham' ? 'Không còn bài nào chờ chấm.' : 'Chưa chấm bài nào trong 60 ngày qua.'}</div>`}`;
    el.querySelectorAll('[data-ctt]').forEach(b => b.onclick = () => { CHAM_TT = b.dataset.ctt; veTab(); });
    el.querySelectorAll('[data-nop]').forEach(x => x.onclick = () => moChamBai(Number(x.dataset.nop)));
  }
  async function moChamBai(id) {
    const d = moLop('📝 Chấm bài thực hành', '⏳', '', true), than = d.querySelector('.mdt-than');
    let r; try { r = await goi('dt_nop_xem', { id }); } catch (e) { than.innerHTML = '<div class="mdt-loi">' + esc(loiTxt(e)) + '</div>'; return; }
    than.innerHTML = `<div class="mdt-dong"><b>${esc(r.hoTen)}</b> · ${esc(r.khoaTen)} · ${esc(r.baiTen)}</div>
      <div class="mdt-the" style="--m:#ea580c;padding:12px"><b>Đề bài</b><div style="white-space:pre-wrap;font-size:13.5px">${esc(r.deBai)}</div></div>${veNop(r.nop)}
      ${r.chamDuoc ? `<div class="mdt-cd">Kết quả</div><div>${[['dat', '✅ Đạt'], ['chua_dat', '❌ Chưa đạt'], ['tra_lai', '↩️ Trả lại, cho nộp lại']].map(([v, t]) => `<span class="mdt-chip" data-kq="${v}">${t}</span>`).join('')}</div>
        <div class="mdt-hang"><label>Điểm (0–10, không bắt buộc)<input type="number" id="mdtChamDiem" min="0" max="10" step="0.5"></label></div>
        <label>Nhận xét<textarea id="mdtChamNx" maxlength="2000" placeholder="Điểm làm tốt, điểm cần sửa"></textarea></label>
        <div class="mdt-nut" style="justify-content:flex-end"><button class="btn btn-y" type="button" id="mdtChamLuu">✓ Lưu kết quả</button></div>` : ''}`;
    let kq = '';
    than.querySelectorAll('[data-kq]').forEach(x => x.onclick = () => { kq = x.dataset.kq; than.querySelectorAll('[data-kq]').forEach(y => y.classList.toggle('on', y === x)); });
    const l = $('mdtChamLuu');
    if (l) l.onclick = () => nutBan(l, async () => {
      if (!kq) throw new Error(LOI.KET_QUA_SAI);
      await goi('dt_cham', { id, ketQua: kq, diem: $('mdtChamDiem').value, nhanXet: $('mdtChamNx').value });
      dongLop(); C.toast('✓ Đã chấm, học viên được báo', 'ok'); taiLai(true);
    });
  }

  /* ═════════════ BÁO CÁO ═════════════ */
  let BC_LOC = { khoa: '', chiNhanh: '' }, BC = null;
  async function veBaoCao(el) {
    const r = BC = await goi('dt_bao_cao', BC_LOC, 2);
    const ks = await goi('dt_khoa_ds', {}).catch(() => ({ data: [] }));
    const tong = r.data.filter(x => x.trangThai !== 'ngung'), xong = tong.filter(x => x.trangThai === 'xong').length, qh = tong.filter(x => x.trangThai === 'qua_han').length;
    const mauTL = p => p == null ? '#94a3b8' : p >= 80 ? '#16a34a' : p >= 50 ? '#d97706' : '#dc2626';
    el.innerHTML = `<div class="mdt-loc"><div style="flex:1 1 220px">${oChon('mdtBcKhoa', BC_LOC.khoa, 'Mọi khóa')}</div><div style="flex:1 1 220px">${oChon('mdtBcCn', BC_LOC.chiNhanh, r.toanChuoi ? 'Toàn chuỗi' : 'Mọi chi nhánh trong phạm vi')}</div>
      <button class="btn btn-y" type="button" id="mdtBcXuat">⬇ Xuất Excel</button></div>
      <div class="mdt-luoi" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:12px">
        ${[['Lượt gán', tong.length, '#2563eb'], ['Đã xong', xong, '#16a34a'], ['Quá hạn', qh, '#dc2626'], ['Tỉ lệ hoàn thành', tong.length ? Math.round(xong / tong.length * 100) + '%' : '—', '#7c3aed']].map(([t, v, m]) => `<div class="mdt-the" style="--m:${m};padding:12px"><div class="mdt-dem">${t}</div><div style="font:800 26px/1.1 'Baloo 2',sans-serif;color:${m}">${typeof v === 'number' ? so(v) : v}</div></div>`).join('')}</div>
      <div class="mdt-luoi" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
        <div class="mdt-the" style="--m:#2563eb"><h4>Theo khóa</h4>${r.theoKhoa.length ? `<div class="mdt-cuon-dai" style="max-height:320px">${r.theoKhoa.map(k => `<div class="mdt-cot"><span class="t" title="${esc(k.ten)}">${esc(k.ten)}</span><span class="bar"><i style="width:${k.tyLe || 0}%;background:${mauTL(k.tyLe)}"></i></span><span class="v">${k.tyLe == null ? '—' : k.tyLe + '%'}</span></div><div class="mdt-dem" style="margin:-3px 0 6px">${k.xong}/${k.gan} xong${k.quaHan ? ' · ' + k.quaHan + ' quá hạn' : ''}${k.diemTB != null ? ' · điểm thi TB ' + k.diemTB : ''}</div>`).join('')}</div>` : '<div class="mdt-dem">Chưa có số liệu.</div>'}</div>
        <div class="mdt-the" style="--m:#0d9488"><h4>Theo chi nhánh (khóa bắt buộc)</h4>${r.theoChiNhanh.length ? `<div class="mdt-cuon-dai" style="max-height:320px">${r.theoChiNhanh.map(c => `<div class="mdt-cot"><span class="t" title="${esc(c.ten)}">${esc(c.ten)}</span><span class="bar"><i style="width:${c.tyLe || 0}%;background:${mauTL(c.tyLe)}"></i></span><span class="v">${c.tyLe == null ? '—' : c.tyLe + '%'}</span></div>`).join('')}</div>` : '<div class="mdt-dem">Chưa có số liệu.</div>'}</div></div>
      <div class="mdt-cd">Chi tiết từng người</div>
      <div class="mdt-loc"><input type="search" id="mdtBcTim" placeholder="Tìm người, khóa, chi nhánh…"><span class="mdt-dem" id="mdtBcDem">${so(r.data.length)} dòng</span></div>
      <div class="mdt-cuon"><table class="mdt-bang"><thead><tr><th>Họ tên</th><th>Chức danh</th><th>Chi nhánh / phòng</th><th>Khóa</th><th>Trạng thái</th><th class="so">Tiến độ</th><th class="so">Điểm thi</th><th>Hạn</th><th>Xong lúc</th></tr></thead>
        <tbody id="mdtBcBang">${r.data.map(x => `<tr data-k="${dk(x.hoTen + ' ' + x.khoaTen + ' ' + x.chiNhanh + ' ' + x.donVi + ' ' + x.chucDanh)}"><td><b>${esc(x.hoTen)}</b>${x.coTaiKhoan ? '' : ' <span class="mdt-nhan vang">chưa có TK</span>'}</td><td>${esc(x.chucDanh)}</td><td>${esc([x.chiNhanh, x.donVi].filter(Boolean).join(' · '))}</td>
          <td>${esc(x.khoaTen)}${x.batBuoc ? '' : ' <span class="mdt-dem">(tự chọn)</span>'}</td><td><span class="mdt-pill ${x.trangThai}">${esc(r.trangThaiTen[x.trangThai])}${x.quaHanNgay ? ' ' + x.quaHanNgay + 'n' : ''}</span></td><td class="so">${x.phanTram}%</td><td class="so">${x.diemThi == null ? '' : x.diemThi}</td><td>${ngay(x.han)}</td><td>${ngayGio(x.xongLuc)}</td></tr>`).join('')}</tbody></table></div>`;
    ganOChon('mdtBcKhoa', ks.data.map(k => ({ v: k.ma, t: k.ten, phu: k.trangThaiTen })), v => { BC_LOC.khoa = v; veTab(); }, 'Mọi khóa');
    ganOChon('mdtBcCn', r.chiNhanh.map(c => ({ v: c.id, t: c.ten })), v => { BC_LOC.chiNhanh = v; veTab(); }, r.toanChuoi ? 'Toàn chuỗi' : 'Mọi chi nhánh trong phạm vi');
    $('mdtBcTim').oninput = () => { const k = khongDau($('mdtBcTim').value.trim()); let n = 0; $('mdtBcBang').querySelectorAll('tr').forEach(tr => { const ok = !k || tr.dataset.k.includes(k); tr.style.display = ok ? '' : 'none'; if (ok) n++; }); $('mdtBcDem').textContent = so(n) + ' dòng'; };
    $('mdtBcXuat').onclick = () => nutBan($('mdtBcXuat'), xuatExcel);
  }
  async function xuatExcel() {
    await C.napXLSX();
    const r = BC, wb = XLSX.utils.book_new();
    const dau = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '2563EB' } }, alignment: { vertical: 'center', wrapText: true }, border: { bottom: { style: 'thin', color: { rgb: 'CBD5E1' } } } };
    const o = { alignment: { vertical: 'top', wrapText: true } };
    const tao = (ten, cot, dong, rong) => {
      const ws = XLSX.utils.aoa_to_sheet([cot, ...dong]);
      ws['!cols'] = rong.map(w => ({ wch: w }));
      // chiều cao hàng: tối đa khoảng 6 dòng chữ cho ô nhiều chữ (quy tắc anh Hưng 02/11/2026)
      ws['!rows'] = [{ hpt: 30 }, ...dong.map(d => { const n = Math.max(1, ...d.map((v, i) => Math.ceil(String(v == null ? '' : v).length / Math.max(8, rong[i] || 10)))); return { hpt: Math.min(6, n) * 15 + 3 }; })];
      Object.keys(ws).forEach(k => { if (k[0] === '!') return; const rr = XLSX.utils.decode_cell(k).r; ws[k].s = rr === 0 ? dau : o; });
      ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: dong.length, c: cot.length - 1 } }) };
      XLSX.utils.book_append_sheet(wb, ws, ten);
    };
    tao('Tổng hợp theo khóa', ['Khóa', 'Được giao', 'Đã xong', 'Đang học', 'Chưa bắt đầu', 'Quá hạn', 'Tỉ lệ hoàn thành (%)', 'Điểm thi TB'],
      r.theoKhoa.map(k => [k.ten, k.gan, k.xong, k.dangHoc, k.chuaHoc, k.quaHan, k.tyLe == null ? '' : k.tyLe, k.diemTB == null ? '' : k.diemTB]), [40, 11, 10, 10, 13, 10, 18, 12]);
    tao('Theo chi nhánh', ['Chi nhánh', 'Khóa bắt buộc được giao', 'Đã xong', 'Quá hạn', 'Tỉ lệ hoàn thành (%)'], r.theoChiNhanh.map(c => [c.ten, c.gan, c.xong, c.quaHan, c.tyLe == null ? '' : c.tyLe]), [36, 22, 10, 10, 18]);
    tao('Chi tiết từng người', ['Mã NV', 'Họ tên', 'Chức danh', 'Chi nhánh', 'Phòng ban', 'Khóa', 'Bắt buộc', 'Trạng thái', 'Tiến độ (%)', 'Bài xong', 'Điểm thi', 'Ngày giao', 'Hạn', 'Xong lúc', 'Học lần cuối', 'Có tài khoản'],
      r.data.map(x => [x.ma, x.hoTen, x.chucDanh, x.chiNhanh, x.donVi, x.khoaTen, x.batBuoc ? 'Có' : 'Không', r.trangThaiTen[x.trangThai] + (x.quaHanNgay ? ' ' + x.quaHanNgay + ' ngày' : ''), x.phanTram, x.xongBai + '/' + x.soBai,
        x.diemThi == null ? '' : x.diemThi, ngay(x.giao), ngay(x.han), ngayGio(x.xongLuc), ngayGio(x.hocCuoi), x.coTaiKhoan ? 'Có' : 'Chưa']), [9, 24, 14, 22, 18, 32, 9, 18, 10, 9, 9, 11, 11, 13, 13, 11]);
    XLSX.writeFile(wb, 'Bao_cao_Dao_tao_BMB_' + homNay().split('-').reverse().join('-') + '.xlsx');
  }

  /* ═════════════ PHÂN QUYỀN (trưởng L&D) ═════════════ */
  let QTK_CHON = '';   // giữ tài khoản đang chọn sau khi cấp (không phải chọn lại)
  async function veQuyen(el) {
    const r = await goi('dt_quyen_list', {}, 2);
    const theo = {}; r.data.forEach(x => { (theo[x.taiKhoan] = theo[x.taiKhoan] || { hoTen: x.hoTen, ds: [] }).ds.push(x); });
    el.innerHTML = `<div class="mdt-the" style="--m:#7c3aed"><h4>Cấp quyền cho người trong phòng</h4>
      <div class="mdt-hang"><label>Tài khoản${oChon('mdtQTk', QTK_CHON, '— chọn tài khoản —')}</label></div>
      <div class="mdt-nut">${Object.entries(r.boQuyen).map(([k, v]) => `<button class="btn btn-sm" type="button" data-bo="${k}" title="${esc(v.quyen.map(q => r.danhMuc[q]).join('\n'))}">${esc(v.ten)}</button>`).join('')}</div>
      <div class="mdt-cd" style="margin:10px 0 4px">Hoặc tick từng quyền cần cấp</div>
      <div>${Object.entries(r.danhMuc).filter(([q]) => q !== 'DAOTAO.PHAN_QUYEN').map(([q, t]) => `<span class="mdt-chip" data-q="${q}" title="${esc(t)}">${esc(q.replace('DAOTAO.', ''))}</span>`).join('')}</div>
      <div class="mdt-nut"><button class="btn btn-y btn-sm" type="button" id="mdtQCapTick">✓ Cấp các quyền đã tick</button></div>
      <div class="mdt-dem">Học viên và quản lý trực tiếp không cần cấp quyền. Quyền Phân quyền do admin cấp.</div></div>
      <div class="mdt-cd">Đang có quyền Đào tạo</div>
      ${Object.keys(theo).length ? dsDai(Object.entries(theo).map(([tk, n]) => `<div class="mdt-tl" data-k="${dk(n.hoTen + ' ' + tk)}"><span class="ten"><b>${esc(n.hoTen)}</b> <span class="mdt-dem">${esc(tk)}</span><br>${n.ds.map(q => `<span class="mdt-chip" title="${esc(q.quyenTen)}">${esc(q.quyen.replace('DAOTAO.', ''))}${q.quyen !== 'DAOTAO.PHAN_QUYEN' ? `<button type="button" data-thu="${q.id}">✕</button>` : ''}</span>`).join('')}</span></div>`), { goiY: 'Tìm người…' })
        : '<div class="mdt-trong">Chưa có ai.</div>'}`;
    ganOChon('mdtQTk', r.taiKhoan.map(x => ({ v: x.taiKhoan, t: x.hoTen, phu: x.taiKhoan })), v => { QTK_CHON = v; });
    el.querySelectorAll('[data-q]').forEach(x => x.onclick = () => x.classList.toggle('on'));
    const ct = $('mdtQCapTick');
    ct.onclick = () => nutBan(ct, async () => { const tk = $('mdtQTk').value; if (!tk) throw new Error('Chọn tài khoản trước.');
      const ds = [...el.querySelectorAll('[data-q].on')].map(x => x.dataset.q); if (!ds.length) throw new Error('Tick ít nhất 1 quyền.');
      const j = await goi('dt_quyen_cap', { taikhoan: tk, quyen: ds }); C.toast(j.them ? 'Đã cấp ' + j.them + ' quyền' : 'Người này đã có đủ các quyền đó', 'ok'); veTab(); });
    el.querySelectorAll('[data-bo]').forEach(b => b.onclick = () => nutBan(b, async () => { const tk = $('mdtQTk').value; if (!tk) throw new Error('Chọn tài khoản trước.'); const j = await goi('dt_quyen_cap', { taikhoan: tk, boQuyen: b.dataset.bo }); C.toast(j.them ? 'Đã cấp ' + j.them + ' quyền' : 'Người này đã có đủ các quyền đó', 'ok'); veTab(); }));
    el.querySelectorAll('[data-thu]').forEach(b => b.onclick = e => { e.stopPropagation(); nutBan(b, async () => { if (!confirm('Thu quyền này?')) return; await goi('dt_quyen_thu', { id: Number(b.dataset.thu) }); veTab(); }); });
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.daotao = {
    mo: function (khung, ctx, view) {
      C = ctx; K = khung; napCSS();
      if (view) TAB = view;
      if (!T) K.innerHTML = '<div class="mdt"><div class="mdt-trong"><div class="big">📚</div>Đang tải Đào tạo…</div></div>';
      taiLai(!!view);
    },
    dongKhiBack: function () { return LOP.length ? dongLop(true) : false; }
  };
  void DUNG;
})();
