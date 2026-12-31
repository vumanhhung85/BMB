/* ═════════════════════════════════════════════════════════════════
   MODULE "CẤP VĂN PHÒNG PHẨM" — cắm vào vỏ admin.html. Đợt 1 (30/12/2026) + đợt 2 (31/12/2026, theo yêu cầu Phòng Nhân sự BMB: giao diện kiểu giỏ hàng).
   Chi nhánh: quản lý chi nhánh đăng ký → quản lý vùng duyệt → Nhân sự. Văn phòng: nhân viên đăng ký → trưởng bộ phận kiểm tồn, duyệt → Nhân sự.
   Nhân sự: tổng hợp, đối chiếu tồn → điều chuyển hoặc mua mới (tự duyệt) → giao → bên nhận xác nhận, tồn kho tự cập nhật.
   Kỳ đăng ký, định mức, danh mục + ảnh, mốc ngày, công tắc mở cho chi nhánh đều do Nhân sự chỉnh trong app. Tách khỏi Thanh toán / Kế toán.
   Màn (VIEW): ds danh sách · lap giỏ hàng · ct phiếu · kk kiểm kê · th tổng hợp · tk tồn kho cả chuỗi · dc điều chuyển · dm định mức · ch cấu hình.
   Máy chủ: mod/vpp.js, vpp-kho.js, vpp-chung.js (Worker). Mọi id/lớp CSS bắt đầu bằng "mv". Đăng ký window.BMB_MOD.vpp = { mo(khung, ctx, view), dongKhiBack() }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, TQ = null, DS = [], DC = [], CT = null, TH = null, KK = null, TK = null, DM = null, DCF = null, VIEW = 'ds', LOC = null, FORM = null, SO = null, DIRTY = false, DANG = false, CHON = {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  /** Tên hiển thị trong app (vd "Sếp Hoài"); file Excel vẫn giữ họ tên thật. */
  const nguoi = (ten, tk) => esc(window.tenHT ? window.tenHT(ten || tk, tk) : (ten || tk));
  const TT = {
    nhap: ['Nháp', '#7C6A99', '📝'], cho_duyet: ['Chờ duyệt cấp 1', '#d97706', '⏳'], cho_ns: ['Chờ Nhân sự tiếp nhận', '#2563eb', '📥'],
    da_duyet: ['Đã duyệt, chờ điều chuyển / mua', '#0891b2', '✅'], da_dat: ['Đang giao, chờ nhận hàng', '#7c3aed', '🚚'], da_nhan: ['Đã nhận hàng', '#16a34a', '🏁'],
    co_van_de: ['Nhận hàng có vấn đề', '#dc2626', '⚠️'], tra_ve: ['Bị trả về, chờ sửa', '#ea580c', '↩️'], huy: ['Đã huỷ', '#64748b', '🚫']
  };
  const BUOC_SO = { nhap: 0, tra_ve: 0, cho_duyet: 1, cho_ns: 2, da_duyet: 3, da_dat: 4, da_nhan: 5, co_van_de: 4, huy: 0 };
  const KQ = { du: 'Đủ', thieu: 'Thiếu', sai: 'Sai chủng loại', hong: 'Hư hỏng' };
  const NHOM_LOC = [['viec', 'Việc của tôi'], ['', 'Tất cả'], ['nhap', 'Nháp / trả về'], ['duyet', 'Đang duyệt'], ['mua', 'Mua / giao'], ['xong', 'Đã nhận'], ['huy', 'Huỷ']];
  const LOC_TT = { nhap: ['nhap', 'tra_ve'], duyet: ['cho_duyet', 'cho_ns'], mua: ['da_duyet', 'da_dat', 'co_van_de'], xong: ['da_nhan'], huy: ['huy'] };
  const NK = { TAO: 'lập phiếu', SUA: 'sửa phiếu', GUI: 'gửi', RUT: 'rút về nháp', DUYET: 'duyệt', DUYET_THAY: 'Nhân sự duyệt thay', NS_DUYET: 'Nhân sự duyệt', TRA_VE: 'trả về', HUY: 'huỷ phiếu', DAT_MUA: 'mua / giao hàng',
    NHAN_DU: 'nhận đủ hàng', NHAN_CO_VAN_DE: 'nhận hàng có vấn đề', XU_LY: 'xử lý, đóng phiếu', GIAO_BU: 'cho giao bù', THEM_ANH: 'thêm ảnh', XOA_ANH: 'xoá ảnh', DIEU_CHUYEN: 'tạo điều chuyển', NHAN_CHUYEN: 'nhận điều chuyển',
    HUY_CHUYEN: 'huỷ điều chuyển', CHUYEN_KT: 'ghi chuyển kế toán', KIEM_KE: 'Kiểm kê', NHAN: 'Nhận hàng', CHUYEN_DI: 'Chuyển đi', CHUYEN_DEN: 'Chuyển đến' };
  const LOI = {
    FORBIDDEN: 'Bạn không có quyền làm việc này.', KHONG_TIM_THAY: 'Không tìm thấy (hoặc không thuộc phạm vi của bạn).', KHONG_DUNG_BUOC: 'Phiếu không còn ở bước này, tải lại để xem.',
    DA_GUI_KHONG_SUA: 'Phiếu đã gửi nên không sửa được. Người lập có thể rút về nháp nếu chưa ai duyệt.', CHUA_CO_DONG: 'Giỏ đang trống: chưa chọn món nào.',
    SO_LUONG_KHONG_HOP_LE: 'Số lượng phải là số nguyên từ 0 đến 9999.', MON_KHONG_TON_TAI: 'Có món đã bị ẩn khỏi danh mục, tải lại rồi chọn lại.', TRUNG_MON: 'Một món bị nhập hai lần.',
    THIEU_TEN_MON: 'Món cần có tên.', MON_NGOAI_DANH_MUC_THIEU_LY_DO: 'Món ngoài danh mục phải ghi lý do.', THIEU_LY_DO_DOT_XUAT: 'Phiếu phát sinh đột xuất phải nêu rõ lý do.',
    DA_CO_PHIEU_DINH_KY: 'Đã có phiếu định kỳ của kỳ này. Mở phiếu đó để xem, hoặc lập phiếu đột xuất.', KY_KHONG_HOP_LE: 'Kỳ không hợp lệ.', KY_QUA_DAI: 'Kỳ đăng ký dài quá 62 ngày.',
    KHONG_CO_DON_VI: 'Đơn vị không hợp lệ hoặc đã ngừng.', DON_VI_KHONG_HOP_LE: 'Chưa chọn đơn vị.', QUA_NHIEU_DONG: 'Quá nhiều dòng trong một phiếu.', KHONG_CON_MON_NAO: 'Không thể duyệt hết số lượng về 0. Hãy trả phiếu về.',
    THIEU_LY_DO: 'Cần ghi lý do.', THIEU_GHI_CHU: 'Cần ghi chú.', NGAY_KHONG_HOP_LE: 'Ngày không hợp lệ (ngày bắt đầu phải trước ngày kết thúc).', THIEU_ANH: 'Có món thiếu / sai / hỏng thì phải đính ít nhất 1 ảnh.',
    QUA_SO_ANH: 'Tối đa 10 ảnh mỗi phiếu.', ANH_KHONG_HOP_LE: 'Ảnh không hợp lệ (chỉ JPG, PNG, WebP).', ANH_QUA_LON: 'Ảnh quá lớn.', MON_DA_CO: 'Món này đã có trong danh mục.',
    KET_QUA_KHONG_HOP_LE: 'Kết quả nhận hàng không hợp lệ.', DONG_KHONG_TON_TAI: 'Dòng không còn trong phiếu, tải lại.', TON_KHONG_HOP_LE: 'Số tồn phải là số nguyên từ 0 đến 9999.', CUNG_DON_VI: 'Đơn vị chuyển và đơn vị nhận phải khác nhau.',
    MON_NGOAI_KHONG_CHUYEN: 'Món ngoài danh mục không có tồn kho để điều chuyển.', DA_DIEU_CHUYEN: 'Phiếu đã nhận hàng điều chuyển nên không trả về / huỷ được.'
  };
  const tenLoi = e => {
    const m = e && e.message, j = (e && e.j) || {}, mon = j.ten ? '“' + j.ten + '”' : '';
    if (m === 'KY_CHUA_MO') return 'Kỳ đăng ký đang đóng' + (j.tu && !j.dong ? ' (đăng ký từ ' + ngay(j.tu) + ' đến ' + ngay(j.den) + ')' : '') + '. Lúc này chỉ lập được phiếu phát sinh đột xuất.';
    if (m === 'KHONG_DU_TON') return 'Đơn vị chuyển chỉ còn ' + j.con + ' để chuyển.';
    if (m === 'QUA_SO_DUYET') return 'Vượt số đã duyệt, chỉ cần thêm ' + j.con + '.';
    if (mon) {
      const t = { MON_NGOAI_DANH_MUC_THIEU_LY_DO: 'ngoài danh mục: phải ghi lý do.', THIEU_GHI_CHU_MON: 'thiếu / sai / hỏng: phải ghi chú.', VUOT_DINH_MUC_THIEU_LY_DO: 'vượt định mức (còn được ' + j.conLai + '): phải ghi lý do.',
        CAN_DUYET_RIENG: 'vượt định mức hoặc ngoài danh mục: chọn “Đồng ý riêng” hoặc “Không đồng ý” cho món này trước khi duyệt.', CHUA_KIEM_KE: 'chưa nhập tồn kho thực tế kỳ này. Đếm rồi nhập số tồn trước.',
        THIEU_SO_NHAN: 'thiếu / sai / hỏng: ghi số thực nhận dùng được.', SO_NHAN_KHONG_KHOP: 'chọn thiếu / sai / hỏng thì số dùng được phải ít hơn số duyệt.' }[m];
      if (t) return 'Món ' + mon + ' ' + t;
    }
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
@keyframes mvBom{40%{transform:scale(1.18)}}
.mv-hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 20px;margin-bottom:14px;color:#fff7ed;background:radial-gradient(circle at 90% 0%,#f472b6,transparent 45%),linear-gradient(120deg,#b45309,#f59e0b 55%,#db2777)}
.mv-hero::before{content:"";position:absolute;inset:-60%;background:conic-gradient(from 0deg,transparent,rgba(255,255,255,.22),transparent 20%);animation:mvQuet 16s linear infinite;pointer-events:none}
.mv-hero .bay{position:absolute;right:14px;top:2px;font-size:58px;opacity:.32;animation:mvNay 4s ease-in-out infinite;pointer-events:none}
.mv-hero h2{position:relative;margin:0 0 4px;font:800 22px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif;color:#fff}
.mv-hero p{position:relative;margin:0;font-size:13.5px;max-width:760px}
.mv-moc{position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
.mv-moc span{border-radius:12px;padding:7px 9px;background:rgba(60,10,40,.32);font-size:12px;line-height:1.3;color:#fff}
.mv-moc span b{display:block;font-size:14px}
.mv-moc span.nay{background:#fff;color:#9d174d;box-shadow:0 8px 20px -10px rgba(0,0,0,.6)}
.mv-nut{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
.mv-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.mv-tabs button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font-weight:700;cursor:pointer}
.mv-tabs button.on{background:#b45309;color:#fff;border-color:#b45309;box-shadow:0 6px 16px -8px var(--v1)}
.mv-tabs button .n{display:inline-block;min-width:18px;margin-left:4px;border-radius:99px;background:#dc2626;color:#fff;font-size:11px;padding:0 5px}
.mv-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(290px,100%),1fr));gap:12px}
.mv-the{position:relative;overflow:hidden;background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px;box-shadow:var(--shadow-sm);cursor:pointer;transition:transform .2s,box-shadow .2s}
.mv-the:hover{transform:translateY(-2px);box-shadow:var(--shadow)}
.mv-the::before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,var(--m,#f59e0b),var(--v2))}
.mv-the.dc{cursor:default}
.mv-the h4{margin:4px 0;font:800 16px/1.25 'Baloo 2','Be Vietnam Pro',sans-serif}
.mv-chip{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:#fff;background:var(--m,#64748b);border-radius:999px;padding:2px 10px}
.mv-toi{background:#dc2626;color:#fff;border-radius:999px;padding:1px 9px;font-weight:800;font-size:11.5px;animation:mvNhay 1.4s ease-in-out infinite}
.mv-rieng{background:#fef3c7;color:#92400e;border-radius:999px;padding:1px 9px;font-weight:800;font-size:11.5px}
.mv-dong{display:flex;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--txt-dim);margin:4px 0;align-items:center}
.mv-pan{background:var(--surface);border:1px solid var(--line-soft);border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow-sm)}
.mv-pan h3{margin:0 0 8px;font:800 16px/1.2 'Baloo 2','Be Vietnam Pro',sans-serif}
.mv-luoi2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:10px;align-items:end}
.mv label.o{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;min-width:0}
.mv input:not([type=checkbox]):not([type=radio]):not([type=file]),.mv select,.mv textarea{padding:8px 10px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg,var(--surface));color:var(--txt);font:inherit;font-size:14px;min-width:0;box-sizing:border-box;max-width:100%}
.mv textarea{min-height:64px;resize:vertical;width:100%}
.mv .tich{display:flex;align-items:flex-start;gap:8px;font-size:13.5px;font-weight:700}
.mv-cho{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:12px}
.mv-mon{position:relative;display:grid;grid-template-columns:74px 1fr;gap:6px 12px;background:var(--surface);border:2px solid var(--line-soft);border-radius:18px;padding:12px;transition:border-color .2s,box-shadow .2s,transform .2s}
.mv-mon.co{border-color:#f59e0b;box-shadow:0 12px 26px -18px #b45309}
.mv-mon.vuot{border-color:#dc2626}
.mv-mon.thieu{border-color:#dc2626;box-shadow:0 0 0 3px rgba(220,38,38,.2)}
.mv-mon[hidden]{display:none}
.mv-anhm{width:74px;height:74px;border-radius:14px;overflow:hidden;display:grid;place-items:center;font-size:36px;background:linear-gradient(140deg,#fef3c7,#fbcfe8);transition:transform .25s}
.mv-mon:hover .mv-anhm{transform:rotate(-3deg) scale(1.04)}
.mv-anhm img{width:100%;height:100%;object-fit:cover}
.mv-anhm.nho{width:42px;height:42px;font-size:21px;border-radius:10px}
.mv-mon b.ten{font-size:14.5px;line-height:1.25}
.mv-so{display:flex;gap:4px 6px;flex-wrap:wrap;font-size:12px;margin-top:4px}
.mv-so span{background:var(--sel);color:var(--txt);border-radius:8px;padding:2px 7px}
.mv-so span.het{background:#fee2e2;color:#991b1b;font-weight:700}
.mv-hang{grid-column:1/-1;display:flex;gap:8px;align-items:end;justify-content:space-between;flex-wrap:wrap}
.mv-hang label.o input{width:86px;text-align:center}
.mv-tang{display:inline-flex;align-items:center;border-radius:14px;overflow:hidden;border:1.5px solid var(--line);background:var(--bg,var(--surface))}
.mv-tang button{width:42px;height:42px;border:0;background:transparent;color:#b45309;font-size:22px;font-weight:800;cursor:pointer}
.mv-tang button:active{animation:mvBom .25s}
.mv .mv-tang input{width:58px;border:0!important;text-align:center;font-weight:800;font-size:16px;padding:8px 2px;border-radius:0;background:transparent}
.mv-mon .gc{grid-column:1/-1;width:100%}
.mv-mon .bao{grid-column:1/-1;font-size:12.5px;font-weight:700;color:#b91c1c}
.mv-gio{position:sticky;bottom:12px;z-index:20;display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0;padding:10px 14px;border-radius:18px;color:#fff;background:linear-gradient(110deg,#7c2d12,#b45309 60%,#be185d);box-shadow:0 18px 40px -18px rgba(0,0,0,.7)}
.mv-gio .btn:not(.btn-y){background:#fff7ed;color:#7c2d12}
.mv-gio .n{font-weight:800;font-size:15px;flex:1 1 130px}
.mv-gio .n i{font-style:normal;display:inline-block}
.mv-gio .n i.bom{animation:mvBom .35s}
.mv-tim{flex:1 1 200px}
.mv-khac{display:grid;grid-template-columns:minmax(120px,1.4fr) 80px 80px minmax(140px,1.6fr) 40px;gap:6px;margin-bottom:8px;align-items:center}
.mv-khac input{width:100%}
.mv-buoc{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 2px}
.mv-buoc span{flex:1 1 110px;text-align:center;padding:6px 6px;border-radius:12px;font-size:12px;font-weight:700;background:var(--sel);color:var(--txt-dim)}
.mv-buoc span.xong{background:#15803d;color:#fff}
.mv-buoc span.nay{background:var(--m,#b45309);color:#fff}
.mv-buoc span.loi{background:#dc2626;color:#fff}
.mv-d{border:1px solid var(--line-soft);border-left:5px solid #f59e0b;border-radius:14px;padding:10px 12px;margin-bottom:8px;display:grid;grid-template-columns:42px 1fr;gap:6px 10px}
.mv-d.rieng{border-left-color:#dc2626}
.mv-d .r{grid-column:1/-1;display:flex;gap:8px 12px;flex-wrap:wrap;align-items:end}
.mv-d .r label.o input[type=number]{width:92px;text-align:center;font-weight:800}
.mv-d .r label.o.rong{flex:1 1 180px}
.mv-nl{grid-column:1/-1;background:#fef3c7;color:#78350f;border-radius:12px;padding:8px 10px;font-size:13px}
.mv-nl[hidden]{display:none}
.mv-nl label{display:inline-flex;gap:6px;align-items:center;font-weight:800;margin:6px 14px 0 0;cursor:pointer;color:#78350f}
.mv-anh{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
.mv-anh a{display:block;width:84px;height:84px;border-radius:12px;overflow:hidden;border:1px solid var(--line);position:relative}
.mv-anh a img{width:100%;height:100%;object-fit:cover}
.mv-anh .x{position:absolute;right:2px;top:2px;background:rgba(0,0,0,.6);color:#fff;border-radius:99px;width:22px;height:22px;line-height:22px;text-align:center;font-size:13px;cursor:pointer}
.mv-canh{background:var(--warn-bg);color:var(--warn);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-bad{background:var(--bad-bg,#fee2e2);color:var(--bad,#b91c1c);border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-ok{background:#dcfce7;color:#166534;border-radius:12px;padding:9px 12px;font-size:13px;margin:8px 0}
.mv-trong{text-align:center;padding:34px 16px;color:var(--txt-mute);background:var(--surface);border:1px dashed var(--line);border-radius:16px}
.mv-trong .big{font-size:44px;display:inline-block;animation:mvNay 3s ease-in-out infinite}
.mv-nk{font-size:12.5px;color:var(--txt-dim);padding:3px 0;border-bottom:1px dashed var(--line-soft)}
.mv-cuon{overflow:auto;max-width:100%}
.mv-th{width:100%;border-collapse:collapse;font-size:13.5px}
.mv-th th,.mv-th td{padding:7px 8px;border-bottom:1px dashed var(--line-soft);text-align:left;vertical-align:top}
.mv-th th{font-size:12px;color:var(--txt-dim);border-bottom:2px solid var(--line)}
.mv-th td:first-child{min-width:120px}
.mv-th td.so{text-align:center;font-weight:800;white-space:nowrap}
.mv-th td.mua{color:#b45309;font-size:15px}
.mv-th td.dv{min-width:220px}
.mv-th .cn{display:inline-block;margin:1px 3px 1px 0;padding:1px 8px;border-radius:99px;background:var(--sel);font-size:12px}
.mv-th .cn.cu{opacity:.65}
.mv-tien{height:9px;border-radius:99px;background:var(--sel);overflow:hidden;min-width:70px;flex:1}
.mv-tien i{display:block;height:100%;background:linear-gradient(90deg,#f59e0b,#16a34a);border-radius:99px;transition:width .6s}
.mv-hs{display:grid;grid-template-columns:42px minmax(120px,1.5fr) minmax(80px,.7fr) 104px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line-soft);font-size:13.5px}
.mv-hs input{text-align:center;width:100%}
.mv-mc{display:grid;grid-template-columns:52px 62px minmax(120px,1.5fr) 84px 60px 70px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line-soft);font-size:13.5px}
.mv-mc input:not([type=checkbox]):not([type=file]){width:100%}
.mv-mc label.anh{cursor:pointer;position:relative}
.mv-ky{display:flex;gap:10px;flex-wrap:wrap;align-items:end;padding:10px 0;border-bottom:1px dashed var(--line-soft)}
.mv-ky>div:first-child{flex:1 1 170px}
.mv-ky label.o{width:150px}
@media(max-width:700px){
  .mv-moc{grid-template-columns:1fr 1fr}
  .mv-gio{bottom:calc(92px + env(safe-area-inset-bottom,0px))}
  .mv-khac{grid-template-columns:1fr 66px 66px;background:var(--sel);padding:8px;border-radius:12px}
  .mv-khac input[data-kg]{grid-column:1/3}
  .mv-hs{grid-template-columns:42px minmax(0,1fr) 84px;gap:2px 8px}.mv-hs>small{grid-column:2;grid-row:2;color:var(--txt-dim)}.mv-hs>input,.mv-hs>.mv-anhm{grid-row:1/3}.mv-hs>input{grid-column:3}
  .mv-mc{grid-template-columns:52px minmax(0,1fr) 84px;background:var(--sel);border-radius:12px;padding:8px;margin-bottom:8px}
  .mv-mc input[data-dmtt]{grid-column:3}.mv-mc input[data-dmten]{grid-column:1/-1}
  .mv-mc label.anh{grid-row:1}
  .mv-ky>div:first-child{flex-basis:100%}.mv-ky label.o{flex:1 1 130px;width:auto}
}
@media(prefers-reduced-motion:reduce){.mv,.mv *{animation:none!important;transition:none!important}}`;

  async function goi(action, body) {
    const j = await C.api(Object.assign({ action }, body || {}));
    if (!j || !j.ok) { const e = new Error((j && j.error) || 'SERVER_ERROR'); e.j = j || {}; throw e; }
    return j;
  }
  async function chay(fn) { try { return await fn(); } catch (e) { C.toast(tenLoi(e), 'bad'); return null; } }
  const cuon = async fn => { const y = window.scrollY; await fn(); window.scrollTo(0, y); };

  /** Nén ảnh về cạnh dài ≤ canh px, JPEG 0.82 → data URL (mạng 4G ở cửa hàng). */
  function nenAnh(file, canh) {
    return new Promise((ok, loi) => {
      const fr = new FileReader();
      fr.onerror = () => loi(new Error('ANH_KHONG_HOP_LE'));
      fr.onload = () => {
        const im = new Image();
        im.onerror = () => loi(new Error('ANH_KHONG_HOP_LE'));
        im.onload = () => {
          const t = Math.min(1, canh / Math.max(im.width, im.height)), cv = document.createElement('canvas');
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
  const nutVe = () => '<button class="btn btn-sm" type="button" data-ve>← Danh sách</button>';
  const monDm = id => TQ.danhMuc.find(x => x.id === Number(id));
  const HINH = [[/giay|note/, '📄'], [/but/, '🖊️'], [/chuot/, '🔪'], [/bia|ho so/, '📁'], [/keo$|^keo/, '✂️'], [/dao/, '🔪'], [/thuoc/, '📏'], [/bam/, '📎'], [/kep/, '📎'], [/bao thu/, '✉️'], [/^tap/, '📓'], [/bang keo/, '🩹'], [/ke|ro/, '🗄️'], [/pin/, '🔋']];
  const hinh = (m, nho) => { const t = khongDau(m && m.ten), k = /^bang keo/.test(t) ? '🩹' : (HINH.find(([r]) => r.test(t)) || [0, '📦'])[1]; return `<span class="mv-anhm ${nho ? 'nho' : ''}">${m && m.anh ? `<img src="${esc(m.anh)}" alt="" loading="lazy">` : k}</span>`; };
  const kyMo = () => TQ.cacKy.filter(k => k.mo).pop();
  const optDv = (ds, chon) => ds.map(d => `<option value="${d.kieu}|${esc(d.ma)}" ${chon === d.kieu + '|' + d.ma ? 'selected' : ''}>${d.kieu === 'CN' ? '🏠 ' : d.kieu === 'NV' ? '👤 ' : '🏢 '}${esc(d.ten)}${d.phong ? ' (' + esc(d.phong) + ')' : ''}${d.them || ''}</option>`).join('');

  /** Trạng thái kỳ + 4 mốc trong tháng (đăng ký, duyệt, mua, giao), mốc hôm nay sáng lên. */
  function veKy() {
    const c = TQ.cai, d = +TQ.homNay.slice(8, 10), k = kyMo(), sap = TQ.cacKy.find(x => !x.dong && x.tu > TQ.homNay);
    const moc = [['📝 Đăng ký', c.dkTu, c.dkDen], ['✅ Quản lý duyệt', c.duyetTu, c.duyetDen], ['🛒 Nhân sự mua', c.muaTu, c.muaDen], ['🚚 Giao hàng', c.giaoTu, c.giaoDen]];
    return `<div class="mv-hero"><span class="bay">📦</span><h2>Cấp văn phòng phẩm</h2><p>${k ? `🟢 <b>Đang mở đăng ký ${esc(thang(k.ky).toLowerCase())}</b>, hết ngày ${ngay(k.den)}.` : `🔒 Kỳ đăng ký đang đóng, lúc này chỉ lập được phiếu <b>phát sinh đột xuất</b>.${sap ? ` Kỳ ${esc(thang(sap.ky).toLowerCase())} mở ngày ${ngay(sap.tu)}.` : ''}`}</p>
      <div class="mv-moc">${moc.map(([n, a, b]) => `<span class="${d >= a && d <= b ? 'nay' : ''}">${n}<b>Ngày ${a}–${b}</b></span>`).join('')}</div></div>`;
  }

  /* ───────── Danh sách ───────── */
  const dcToi = () => DC.filter(c => c.duocNhan);
  const locDs = () => DS.filter(p => LOC === 'viec' ? p.canToi : !LOC ? true : (LOC_TT[LOC] || []).includes(p.trangThai));
  function veDs() {
    const q = TQ.quyen, ds = locDs(), dc = dcToi(), nViec = DS.filter(p => p.canToi).length + dc.length, b = (k, n, hd) => `<button class="btn btn-sm" type="button" data-${k}${hd ? ` data-hd="${hd}"` : ''}>${n}</button>`;
    K.innerHTML = `<div class="mv">${veKy()}
      ${q.nhanSu && !TQ.cai.bat ? '<div class="mv-canh">⚠️ Mục này đang <b>chưa mở</b> cho chi nhánh và bộ phận: chỉ người được tick quyền dùng được. Bật ở ⚙️ Kỳ, danh mục, cài đặt.</div>' : ''}
      <div class="mv-nut">${TQ.donViLap.length ? '<button class="btn btn-y" type="button" data-moi data-hd="vpp-moi">🛒 Đăng ký văn phòng phẩm</button>' : ''}
        ${TQ.donViKho.length && (q.lap || q.duyet) ? b('kk', '📋 Kiểm kê tồn kho', 'vpp-kk') : ''}
        ${q.nhanSu || q.xem ? b('th', '📊 Tổng hợp & mua', 'vpp-th') + b('tk', '🏬 Tồn kho cả chuỗi') : ''}${q.nhanSu || q.xem || DC.length ? b('dc', '🔁 Điều chuyển') : ''}
        ${q.nhanSu ? b('dm', '🎯 Định mức', 'vpp-dm') + b('ch', '⚙️ Kỳ, danh mục, cài đặt', 'vpp-ch') : ''}${b('tai', '↻ Tải lại')}</div>
      <div class="mv-tabs">${NHOM_LOC.map(([k, n]) => `<button type="button" data-loc="${k}" class="${LOC === k ? 'on' : ''}"${k === 'viec' ? ' data-hd="vpp-viec"' : ''}>${n}${k === 'viec' && nViec ? `<span class="n">${nViec}</span>` : ''}</button>`).join('')}</div>
      <div class="mv-luoi">${LOC === 'viec' || !LOC ? dc.map(veDcThe).join('') : ''}${ds.map(veThe).join('')}</div>
      ${ds.length || (dc.length && (LOC === 'viec' || !LOC)) ? '' : `<div class="mv-trong"><div class="big">📭</div><div>${LOC === 'viec' ? 'Hiện không có phiếu nào đang chờ bạn.' : 'Chưa có phiếu nào.'}</div></div>`}</div>`;
  }
  function veThe(p) {
    const m = (TT[p.trangThai] || [])[1] || '#64748b';
    return `<div class="mv-the" style="--m:${m}" data-mo="${p.id}" data-hd="vpp-the-${p.trangThai}" role="button" tabindex="0"><h4>${esc(p.donViTen)}</h4>
      <div class="mv-dong">${chip(p.trangThai)}${p.canToi ? '<span class="mv-toi">Việc của bạn</span>' : ''}${p.soNgoaiLe && ['cho_duyet', 'cho_ns'].includes(p.trangThai) ? `<span class="mv-rieng">⚠️ ${p.soNgoaiLe} món duyệt riêng</span>` : ''}</div>
      <div class="mv-dong">🧾 ${esc(p.ma)} · ${esc(p.loaiTen)} · ${esc(thang(p.ky))}</div>
      <div class="mv-dong">📝 ${p.soDong} món · 👤 ${nguoi(p.nguoiLapTen, p.nguoiLap)} · ${esc(gio(p.capNhatLuc))}</div></div>`;
  }

  /* ───────── Giỏ hàng: lập / sửa phiếu ───────── */
  function formMoi() {
    const dv = TQ.donViLap[0] || {}, k = kyMo();
    return { id: 0, loai: k ? 'dinh_ky' : 'dot_xuat', kieu: dv.kieu || 'CN', donVi: dv.ma || '', ky: k ? k.ky : TQ.ky, lyDo: '', sl: {}, gc: {}, ton: {}, khac: [], tim: '', chiChon: false };
  }
  function formTuPhieu(d) {
    const f = { ...formMoi(), id: d.phieu.id, loai: d.phieu.loai, kieu: d.phieu.kieu, donVi: d.phieu.donVi, ky: d.phieu.ky, lyDo: d.phieu.lyDo, tenDonVi: d.phieu.donViTen, chiChon: true };
    d.dong.forEach(x => { if (x.mucId) { f.sl[x.mucId] = x.slDeNghi; f.gc[x.mucId] = x.ghiChu; } else f.khac.push({ ten: x.ten, dvt: x.dvt, sl: x.slDeNghi, ghiChu: x.ghiChu }); });
    return f;
  }
  const kyForm = () => FORM.id ? FORM.ky : FORM.loai === 'dinh_ky' && kyMo() ? kyMo().ky : TQ.ky;
  async function taiSo() { SO = FORM.donVi ? await goi('vpp_so_lieu', { kieu: FORM.kieu, donVi: FORM.donVi, ky: kyForm(), id: FORM.id || undefined }) : { mon: {} }; }
  /** Đọc các ô trên màn vào FORM (trước khi vẽ lại hoặc gửi). */
  function thuForm() {
    if (!FORM || !$('mvForm')) return;
    if ($('mvDv')) { const i = $('mvDv').value.indexOf('|'); FORM.kieu = $('mvDv').value.slice(0, i); FORM.donVi = $('mvDv').value.slice(i + 1); }
    if ($('mvLoai')) FORM.loai = $('mvLoai').value;
    FORM.lyDo = $('mvLy').value;
    const doc = (k, o) => K.querySelectorAll('[data-' + k + ']').forEach(e => { if (e.value !== '') o[e.dataset[k]] = e.value; });
    FORM.sl = {}; FORM.gc = {}; FORM.ton = {}; doc('sl', FORM.sl); doc('gc', FORM.gc); doc('ton', FORM.ton);
    FORM.khac = [...K.querySelectorAll('[data-khac]')].map(r => ({ ten: r.querySelector('[data-kt]').value, dvt: r.querySelector('[data-kd]').value, sl: r.querySelector('[data-ks]').value, ghiChu: r.querySelector('[data-kg]').value }));
  }
  const soMon = id => (SO && SO.mon[id]) || { dinhMuc: null, conLai: null, kyTruoc: 0, ton: null };
  /** Các con số của món: kỳ trước, tồn, định mức (còn được). */
  function veSo(x, boTon) {
    return `<div class="mv-so"><span>Kỳ trước <b>${x.kyTruoc || 0}</b></span>${boTon ? '' : `<span>Tồn <b>${x.ton == null ? 'chưa đếm' : x.ton}</b></span>`}${x.dinhMuc == null ? '<span>Chưa đặt định mức</span>'
      : `<span class="${x.conLai ? '' : 'het'}">Định mức${x.dmLoai === 'ca_nhan' ? ' cá nhân' : ''} <b>${x.dinhMuc}</b>${x.conLai !== x.dinhMuc ? ` · còn <b>${x.conLai}</b>` : ''}</span>`}</div>`;
  }
  function veMon(x) {
    const f = FORM, s = soMon(x.id), sl = f.sl[x.id] == null ? '' : f.sl[x.id], ton = f.ton[x.id] != null ? f.ton[x.id] : s.daKiem ? s.ton : '';
    return `<div class="mv-mon" data-mon="${x.id}" data-tenk="${esc(khongDau(x.ten))}">${hinh(x)}<div><b class="ten">${esc(x.ten)}</b> <small>/ ${esc(x.dvt)}</small>${veSo(s, SO.suaTon)}</div>
      <div class="mv-hang">${SO.suaTon ? `<label class="o" data-hd="vpp-ton">Tồn thực tế<input type="number" inputmode="numeric" min="0" max="9999" data-ton="${x.id}" value="${esc(ton)}" placeholder="${s.ton == null ? 'đếm' : 'cũ: ' + s.ton}"></label>` : '<span></span>'}
        <div class="mv-tang" data-hd="vpp-sl"><button type="button" data-giam="${x.id}" aria-label="Bớt ${esc(x.ten)}">−</button><input type="number" inputmode="numeric" min="0" max="9999" step="1" data-sl="${x.id}" value="${esc(sl)}" placeholder="0" aria-label="Số lượng ${esc(x.ten)}"><button type="button" data-tang="${x.id}" aria-label="Thêm ${esc(x.ten)}">＋</button></div></div>
      <div class="bao" hidden></div><input class="gc" data-gc="${x.id}" maxlength="300" value="${esc(f.gc[x.id] || '')}" aria-label="Ghi chú ${esc(x.ten)}"></div>`;
  }
  /** Cập nhật thẻ món theo số đang gõ (không vẽ lại để khỏi mất con trỏ). */
  function capNhatMon(the) {
    const id = the.dataset.mon, v = the.querySelector('[data-sl]').value, sl = Number(v) || 0, s = soMon(id), vuot = s.conLai != null && sl > s.conLai, gc = the.querySelector('.gc'), bao = the.querySelector('.bao');
    the.classList.toggle('co', sl > 0); the.classList.toggle('vuot', vuot);
    gc.hidden = !sl; gc.placeholder = vuot ? 'Lý do vượt định mức (bắt buộc)' : 'Ghi chú (không bắt buộc)';
    bao.hidden = !vuot; bao.textContent = vuot ? '⚠️ Vượt định mức, còn được ' + s.conLai + '. Phần này cần lý do và người duyệt đồng ý riêng.' : '';
    const t = the.querySelector('[data-ton]'); if (!sl || (t && t.value !== '')) the.classList.remove('thieu');
  }
  function capNhatGio() {
    const o = [...K.querySelectorAll('[data-sl]')].filter(e => Number(e.value) > 0), k = [...K.querySelectorAll('[data-ks]')].filter(e => Number(e.value) > 0).length, n = o.length + k, el = $('mvSoMon'); if (!el) return;
    const chu = '🛒 ' + n + ' món'; if (el.textContent !== chu) { el.textContent = chu; el.classList.remove('bom'); void el.offsetWidth; el.classList.add('bom'); }
    const v = K.querySelectorAll('.mv-mon.vuot').length + k; $('mvSoVuot').textContent = v ? ' · ' + v + ' món cần duyệt riêng' : '';
  }
  function locMon() {
    const t = khongDau(($('mvTim') || {}).value || '').trim(); let n = 0;
    K.querySelectorAll('.mv-mon').forEach(m => { const h = (t && !m.dataset.tenk.includes(t)) || (FORM.chiChon && !(Number(m.querySelector('[data-sl]').value) > 0)); m.hidden = h; if (!h) n++; });
    K.querySelectorAll('[data-xemgio]').forEach(b => { if (b.closest('.mv-tabs')) b.classList.toggle('on', (b.dataset.xemgio === '1') === FORM.chiChon); });
    $('mvKhongMon').hidden = n > 0;
  }
  function veForm() {
    const f = FORM, moi = !f.id, dm = TQ.danhMuc.filter(x => !x.an), k = kyMo();
    K.innerHTML = `<div class="mv" id="mvForm">${veHero(moi ? 'Chọn món và số lượng cần cấp như bỏ hàng vào giỏ, rồi gửi duyệt.' : 'Sửa phiếu ' + esc(CT.phieu.ma) + '.')}
      <div class="mv-nut">${nutVe()}</div>
      ${CT && CT.phieu.traVe ? `<div class="mv-bad">↩️ Bị trả về bởi ${nguoi(CT.phieu.traVe.ten, CT.phieu.traVe.boi)}: ${esc(CT.phieu.traVe.lyDo)}</div>` : ''}
      <div class="mv-pan" data-hd="vpp-dau"><div class="mv-luoi2">
        <label class="o">Chi nhánh / Bộ phận${moi ? `<select id="mvDv" data-tim>${optDv(TQ.donViLap, f.kieu + '|' + f.donVi)}</select>` : `<input value="${esc(f.tenDonVi)}" disabled>`}</label>
        <label class="o">Loại đăng ký<select id="mvLoai" ${moi ? '' : 'disabled'}><option value="dinh_ky" ${f.loai === 'dinh_ky' ? 'selected' : ''} ${k || !moi ? '' : 'disabled'}>${moi ? 'Định kỳ ' + (k ? thang(k.ky).toLowerCase() : '(kỳ đang đóng)') : 'Định kỳ ' + thang(f.ky).toLowerCase()}</option><option value="dot_xuat" ${f.loai === 'dot_xuat' ? 'selected' : ''}>Phát sinh đột xuất</option></select></label></div>
        <label class="o" style="margin-top:10px">${f.loai === 'dot_xuat' ? 'Lý do phát sinh đột xuất (bắt buộc)' : 'Ghi chú chung (không bắt buộc)'}<textarea id="mvLy" maxlength="400">${esc(f.lyDo)}</textarea></label>
        ${SO.suaTon ? '<div class="mv-canh">📋 Đếm tồn kho thực tế rồi nhập vào ô “Tồn thực tế” của từng món cần xin, trước khi gửi.</div>' : ''}</div>
      <div class="mv-nut"><input class="mv-tim" id="mvTim" type="search" placeholder="🔎 Tìm món…" value="${esc(f.tim)}" aria-label="Tìm món"><div class="mv-tabs" style="margin:0"><button type="button" data-xemgio="0">Tất cả (${dm.length})</button><button type="button" data-xemgio="1">Trong giỏ</button></div></div>
      <div class="mv-cho">${dm.map(veMon).join('')}</div><div class="mv-trong" id="mvKhongMon" hidden>Không có món nào ở mục này.</div>
      <div class="mv-pan" style="margin-top:14px"><h3>Món ngoài danh mục</h3><div class="mv-dong">Phải ghi lý do và được duyệt riêng.</div>
        ${f.khac.map((x, i) => `<div class="mv-khac" data-khac="${i}"><input data-kt value="${esc(x.ten)}" maxlength="120" placeholder="Tên món" aria-label="Tên món"><input data-kd value="${esc(x.dvt)}" maxlength="20" placeholder="ĐVT" aria-label="Đơn vị tính">
          <input type="number" inputmode="numeric" min="0" max="9999" data-ks value="${esc(x.sl)}" placeholder="SL" aria-label="Số lượng"><input data-kg value="${esc(x.ghiChu)}" maxlength="300" placeholder="Lý do cần món này" aria-label="Lý do"><button class="btn btn-sm" type="button" data-kxoa="${i}" aria-label="Bỏ món">✕</button></div>`).join('')}
        <button class="btn btn-sm" type="button" data-kthem>＋ Thêm món ngoài danh mục</button></div>
      <div id="mvLoiForm"></div>
      <div class="mv-gio"><span class="n"><i id="mvSoMon">🛒 0 món</i><small id="mvSoVuot"></small></span><button class="btn btn-sm" type="button" data-xemgio="1">Xem giỏ</button><button class="btn btn-sm" type="button" data-luu="nhap">💾 Lưu nháp</button><button class="btn btn-y btn-sm" type="button" data-luu="gui" data-hd="vpp-gui">📨 Gửi duyệt</button></div></div>`;
    K.querySelectorAll('.mv-mon').forEach(capNhatMon); capNhatGio(); locMon();
  }
  const dongTuForm = () => [
    ...Object.keys(FORM.sl).map(id => ({ mucId: Number(id), sl: FORM.sl[id], ghiChu: FORM.gc[id] || '' })),
    ...FORM.khac.filter(k => k.ten || k.sl !== '' || k.ghiChu).map(k => ({ ten: k.ten, dvt: k.dvt, sl: k.sl, ghiChu: k.ghiChu }))
  ];

  /* ───────── Phiếu ───────── */
  function veBuoc(p) {
    const i = BUOC_SO[p.trangThai], m = (TT[p.trangThai] || [])[1] || '#b45309', B = ['Đăng ký', p.kieu === 'CN' ? 'Quản lý vùng duyệt' : 'Trưởng bộ phận duyệt', 'Nhân sự tiếp nhận', 'Điều chuyển / mua', 'Giao và nhận hàng'];
    if (p.trangThai === 'huy') return '<div class="mv-bad">🚫 Phiếu đã huỷ: ' + esc(p.huyLyDo) + '</div>';
    return `<div class="mv-buoc" style="--m:${m}">${B.map((b, k) => `<span class="${k < i ? 'xong' : k === i ? (p.trangThai === 'co_van_de' ? 'loi' : 'nay') : ''}">${k < i ? '✓ ' : ''}${esc(b)}</span>`).join('')}</div>`;
  }
  const QD = { dong_y: 'đồng ý riêng', khong: 'không đồng ý' };
  function veDong(d, t, coNhan) {
    const sua = t.duyet1 || t.nsDuyet, can = d.slDuyet - d.chuyen, kiem = t.duyet1 && !t.duyetThay && CT.phieu.kieu === 'DV' && CT.suaTon && d.mucId;
    let r = `<div class="mv-so" style="margin:0"><span>Đề nghị <b>${d.slDeNghi}</b></span>${sua ? '' : `<span>Duyệt <b>${d.slDuyet}</b></span>`}${d.chuyen ? `<span>Điều chuyển <b>${d.chuyen}</b></span><span>Mua mới <b>${Math.max(0, can)}</b></span>` : ''}${coNhan && !t.nhan && d.slNhan != null ? `<span>Đã nhận <b>${d.slNhan}</b> · ${esc(KQ[d.nhanKq] || '')}</span>` : ''}</div>`;
    if (kiem) r += `<label class="o">Tồn thực tế<input type="number" inputmode="numeric" min="0" max="9999" data-tond="${d.mucId}" value="${d.daKiem ? d.ton : ''}" placeholder="${d.ton == null ? 'đếm' : 'cũ: ' + d.ton}"></label>`;
    if (sua) r += `<label class="o">Số duyệt<input type="number" inputmode="numeric" min="0" max="9999" data-duyet="${d.id}" value="${d.slDuyet}"></label>`;
    if (t.nhan && can > 0) r += `<label class="o">Tổng đã nhận dùng được<input type="number" inputmode="numeric" min="0" max="9999" data-slnhan="${d.id}" value="${can}"></label><label class="o">Kết quả<select data-kq="${d.id}">${Object.keys(KQ).map(k => `<option value="${k}">${KQ[k]}</option>`).join('')}</select></label><label class="o rong">Ghi chú<input data-ngc="${d.id}" maxlength="300" placeholder="Bắt buộc nếu thiếu / sai / hỏng"></label>`;
    if (t.dieuChuyen && d.mucId && can > 0) r += `<button class="btn btn-sm" type="button" data-dctu="${d.id}" data-hd="vpp-dctu">🔁 Lấy từ đơn vị khác</button>`;
    const nl = sua ? `<div class="mv-nl" data-nl="${d.id}" data-con="${d.mucId ? (d.conLai == null ? '' : d.conLai) : 'ngoai'}" hidden><span></span><br><label><input type="radio" name="mvnl${d.id}" value="dong_y"> Đồng ý riêng</label><label><input type="radio" name="mvnl${d.id}" value="khong"> Không đồng ý</label></div>`
      : (d.nlCap1 || d.nlNs) ? `<div class="mv-nl">${d.mucId ? 'Vượt định mức' : 'Ngoài danh mục'}: ${[d.nlCap1 && 'cấp 1 ' + QD[d.nlCap1], d.nlNs && 'Nhân sự ' + QD[d.nlNs]].filter(Boolean).join(', ')}.</div>` : '';
    return `<div class="mv-d ${d.ngoaiLe ? 'rieng' : ''}">${hinh(monDm(d.mucId) || d, true)}<div><b>${esc(d.ten)}</b> <small>/ ${esc(d.dvt)}</small>${d.ngoaiLe ? ` <span class="mv-rieng">${d.mucId ? 'Vượt định mức' : 'Ngoài danh mục'}</span>` : ''}${d.mucId ? veSo(d) : ''}${d.ghiChu ? `<div class="mv-dong">💬 ${esc(d.ghiChu)}</div>` : ''}${d.nhanGhiChu && !t.nhan ? `<div class="mv-dong">📦 ${esc(d.nhanGhiChu)}</div>` : ''}
      ${d.dc.map(c => `<div class="mv-dong">🔁 ${c.sl} từ ${esc(c.tuTen)}: ${c.trangThai === 'da_nhan' ? 'đã nhận' : 'chờ nhận'}</div>`).join('')}</div><div class="r">${r}</div>${nl}</div>`;
  }
  /** Khối "duyệt riêng" chỉ hiện khi số đang duyệt vượt phần định mức còn lại (hoặc món ngoài danh mục). */
  function capNhatNl(id) {
    const h = K.querySelector(`[data-nl="${id}"]`), o = K.querySelector(`[data-duyet="${id}"]`); if (!h || !o) return;
    const sl = Number(o.value) || 0, c = h.dataset.con, ngoai = c === 'ngoai', can = sl > 0 && (ngoai || (c !== '' && sl > Number(c)));
    h.hidden = !can; if (can) h.querySelector('span').textContent = ngoai ? '⚠️ Món ngoài danh mục, cần bạn quyết riêng. Không đồng ý thì món này về 0.' : '⚠️ Vượt định mức, chỉ còn được ' + c + '. Không đồng ý thì hạ về ' + c + '.';
  }
  function veCt() {
    const p = CT.phieu, t = p.thaoTac, dg = CT.dong, coNhan = ['da_dat', 'co_van_de', 'da_nhan'].includes(p.trangThai), ai = (o, n) => `${n}: ${nguoi(o.ten, o.boi)} · ${esc(gio(o.luc))}`;
    K.innerHTML = `<div class="mv">${veHero(esc(p.donViTen) + ' · ' + esc(p.loaiTen) + ' · ' + esc(thang(p.ky)) + ' · ' + esc(p.ma))}
      <div class="mv-nut">${nutVe()}${chip(p.trangThai)}${p.canToi ? '<span class="mv-toi">Việc của bạn</span>' : ''}</div>
      <div class="mv-pan">${veBuoc(p)}
        <div class="mv-dong">👤 ${nguoi(p.nguoiLapTen, p.nguoiLap)} · tạo ${esc(gio(p.taoLuc))}${p.guiLuc ? ' · gửi ' + esc(gio(p.guiLuc)) : ''}</div>
        ${p.lyDo ? `<div class="mv-dong">💬 ${esc(p.lyDo)}</div>` : ''}
        ${p.traVe ? `<div class="mv-bad">↩️ ${ai(p.traVe, 'Bị trả về')}: ${esc(p.traVe.lyDo)}</div>` : ''}
        ${p.duyet1 ? `<div class="mv-dong">✅ ${ai(p.duyet1, p.duyet1.thay ? 'Nhân sự duyệt thay cấp 1' : 'Duyệt cấp 1')}</div>` : ''}
        ${p.nhanSu ? `<div class="mv-dong">📥 ${ai(p.nhanSu, 'Nhân sự duyệt')}</div>` : ''}
        ${p.chuyenKt ? `<div class="mv-canh">🧾 Đã chuyển quy trình kế toán: ${esc(p.chuyenKt)}</div>` : ''}
        ${p.dat ? `<div class="mv-dong">🚚 ${ai(p.dat, 'Mua / giao hàng')}${p.dat.ngayGiao ? ' · dự kiến giao ' + esc(ngay(p.dat.ngayGiao)) : ''}${p.dat.ghiChu ? ' · ' + esc(p.dat.ghiChu) : ''}</div>` : ''}
        ${p.nhan ? `<div class="mv-dong">🏁 ${ai(p.nhan, 'Xác nhận nhận hàng')}${p.nhan.ghiChu ? ' · ' + esc(p.nhan.ghiChu) : ''}</div>` : ''}
        ${p.xuLy ? `<div class="mv-ok">🛠 ${ai(p.xuLy, 'Nhân sự xử lý')}: ${esc(p.xuLy.ghiChu)}</div>` : ''}</div>
      <div class="mv-pan" data-hd="vpp-mon"><h3>Các món (${dg.length})</h3>${dg.map(d => veDong(d, t, coNhan)).join('')}</div>
      ${veAnh(t)}${veHanhDong(p, t)}
      <div class="mv-pan"><h3>Lịch sử</h3>${CT.lichSu.map(n => `<div class="mv-nk">${esc(gio(n.luc))} · ${nguoi(n.aiTen, n.ai)} ${esc(NK[n.hanhDong] || n.hanhDong)}${n.noiDung ? ': ' + esc(n.noiDung) : ''}</div>`).join('')}</div></div>`;
    dg.forEach(d => capNhatNl(d.id));
  }
  function veAnh(t) {
    if (!CT.anh.length && !t.anh) return '';
    return `<div class="mv-pan"><h3>Ảnh hàng nhận (${CT.anh.length})</h3><div class="mv-anh">${CT.anh.map(a => `<a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="Ảnh hàng nhận" loading="lazy">${t.anh && a.cuaToi ? `<span class="x" data-anhxoa="${a.id}">×</span>` : ''}</a>`).join('') || '<span class="mv-dong">Chưa có ảnh</span>'}</div>
      ${t.anh ? '<label class="btn btn-sm" style="cursor:pointer" data-hd="vpp-anh">📷 Thêm ảnh<input type="file" accept="image/*" multiple hidden data-anh></label><div class="mv-dong">Món thiếu / sai / hỏng thì phải có ít nhất 1 ảnh.</div>' : ''}</div>`;
  }
  function veHanhDong(p, t) {
    const b = [], y = (k, n) => b.push(`<button class="btn btn-y" type="button" data-${k} data-hd="vpp-${k}">${n}</button>`), x = (k, n) => b.push(`<button class="btn btn-sm" type="button" data-${k}>${n}</button>`);
    if (t.sua) { y('gui', '📨 Gửi duyệt'); x('sua', '✏️ Sửa giỏ'); x('xoa', '🗑 Xoá phiếu'); }
    if (t.rut) x('rut', '↩ Rút về nháp');
    if (t.duyet1) y('duyet1', '✅ ' + (t.duyetThay ? 'Duyệt thay' : 'Duyệt') + ' và chuyển Nhân sự');
    if (t.nsDuyet) y('nsduyet', '✅ Tiếp nhận và duyệt');
    if (t.dat) y('dat', '🚚 Đã mua / bắt đầu giao');
    if (t.nhan) y('nhan', '🏁 Xác nhận đã nhận hàng');
    if (t.xuLy) { y('giaobu', '🚚 Cho giao bù / đổi hàng'); x('xuly', '🛠 Đóng phiếu, không giao bù'); }
    if (t.traVe) x('trave', '↩️ Trả về người lập');
    if (t.chuyenKt) x('chuyenkt', '🧾 Ghi “chuyển kế toán”');
    if (t.huy) x('huy', '🚫 Huỷ phiếu');
    if (!b.length) return '';
    const can = t.duyet1 || t.nsDuyet || t.traVe || t.xuLy || t.huy || t.nhan || t.dat || t.chuyenKt;
    return `<div class="mv-pan"><h3>${p.canToi ? 'Việc của bạn' : 'Thao tác'}</h3>${t.duyetThay ? '<div class="mv-canh">Bạn đang duyệt thay quản lý vùng / trưởng bộ phận. Lịch sử sẽ ghi rõ.</div>' : ''}
      ${t.dieuChuyen ? '<div class="mv-dong">Đơn vị khác còn dư thì bấm “Lấy từ đơn vị khác” ở từng món. Phần còn lại là số cần mua mới.</div>' : ''}
      ${t.dat ? '<label class="o" style="max-width:260px">Ngày giao dự kiến<input id="mvNgay" type="date"></label>' : ''}
      ${can ? `<label class="o" style="margin:8px 0">${t.traVe || t.huy || t.xuLy ? 'Ghi chú / lý do (bắt buộc khi trả về, huỷ, xử lý)' : 'Ghi chú'}<textarea id="mvGhi" maxlength="400"></textarea></label>` : ''}
      <div id="mvLoiHd"></div><div class="mv-nut" style="margin:0">${b.join('')}</div></div>`;
  }

  /* ───────── Kiểm kê tồn kho của đơn vị ───────── */
  async function taiKk(dv) { const i = dv.indexOf('|'); KK = { dv, ...(await goi('vpp_so_lieu', { kieu: dv.slice(0, i), donVi: dv.slice(i + 1), lichSu: true })) }; }
  function veKk() {
    const dm = TQ.danhMuc.filter(x => !x.an), da = dm.filter(x => (KK.mon[x.id] || {}).daKiem).length;
    K.innerHTML = `<div class="mv">${veHero('Đếm tồn kho thực tế mỗi kỳ một lần, không cần ghi từng lần dùng. Nhận hàng và điều chuyển thì app tự cộng trừ.')}
      <div class="mv-nut">${nutVe()}<label class="o" style="flex:1 1 220px">Chi nhánh / Bộ phận<select id="mvKkDv" data-tim>${optDv(TQ.donViKho, KK.dv)}</select></label></div>
      <div class="mv-pan"><h3>Kỳ ${esc(thang(KK.kyKK).toLowerCase())}: đã đếm ${da}/${dm.length} món</h3><div class="mv-tien" style="margin-bottom:10px"><i style="width:${Math.round(da / Math.max(1, dm.length) * 100)}%"></i></div>
        ${dm.map(x => { const s = KK.mon[x.id] || {}; return `<div class="mv-hs">${hinh(x, true)}<span><b>${esc(x.ten)}</b> <small>/ ${esc(x.dvt)}</small></span><small>${s.daKiem ? '✅ đã đếm' : s.ton == null ? 'chưa đếm' : 'số cũ: ' + s.ton}</small><input type="number" inputmode="numeric" min="0" max="9999" data-kiem="${x.id}" data-hd="vpp-kk-o" value="${s.daKiem ? s.ton : ''}" aria-label="Tồn ${esc(x.ten)}"></div>`; }).join('')}
        <div class="mv-nut" style="margin-top:12px"><button class="btn btn-y" type="button" data-kkluu data-hd="vpp-kk-luu">💾 Lưu kiểm kê</button></div></div>
      <div class="mv-pan"><h3>Lịch sử tồn kho</h3>${(KK.lichSu || []).map(l => `<div class="mv-nk">${esc(gio(l.luc))} · ${esc(NK[l.loai] || l.loai)} · ${esc(l.ten)}: ${l.doi > 0 ? '+' : ''}${l.doi} → còn ${l.sau} · ${nguoi(l.aiTen, l.ai)}${l.ref && l.loai !== 'KIEM_KE' ? ' · ' + esc(l.ref) : ''}</div>`).join('') || '<div class="mv-dong">Chưa có.</div>'}</div></div>`;
  }

  /* ───────── Tổng hợp cả chuỗi (Nhân sự) ───────── */
  function veTh() {
    const ph = TH.phieu, cho = ph.filter(p => p.trangThai === 'cho_ns'), da = ph.filter(p => p.trangThai === 'da_duyet'), q = TQ.quyen;
    const kys = [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1].map(n => congThang(TQ.ky, n)).reverse(); if (!kys.includes(TH.ky)) kys.push(TH.ky);
    K.innerHTML = `<div class="mv">${veHero('Cộng nhu cầu cả chuỗi theo từng món, đối chiếu tồn kho rồi điều chuyển hoặc mua mới.')}
      <div class="mv-nut">${nutVe()}<label class="o" style="width:170px">Kỳ<select id="mvThKy">${kys.map(k => `<option value="${k}" ${k === TH.ky ? 'selected' : ''}>${thang(k)}</option>`).join('')}</select></label>
        <button class="btn btn-sm" type="button" data-excel data-hd="vpp-excel" ${TH.dong.length ? '' : 'disabled'}>📥 Xuất Excel</button><button class="btn btn-sm" type="button" data-tk>🏬 Tồn kho cả chuỗi</button></div>
      <div class="mv-pan" data-hd="vpp-th-bang"><h3>Theo sản phẩm (${TH.dong.length} món, ${ph.length} phiếu)</h3>
        ${TH.dong.length ? `<div class="mv-cuon"><table class="mv-th"><thead><tr><th>Món</th><th>ĐVT</th><th>Đề nghị</th><th>Duyệt</th><th>Tồn cả chuỗi</th><th>Điều chuyển</th><th>Cần mua</th><th>Chi nhánh / bộ phận</th></tr></thead><tbody>
          ${TH.dong.map(m => `<tr><td>${esc(m.ten)}${m.ngoaiDanhMuc ? ' <span class="mv-rieng">ngoài danh mục</span>' : ''}</td><td>${esc(m.dvt)}</td><td class="so">${m.tongDeNghi}</td><td class="so">${m.tongDuyet}</td><td class="so">${m.tonChuoi == null ? '' : m.tonChuoi}</td><td class="so">${m.dieuChuyen || ''}</td><td class="so mua">${m.canMua}</td>
            <td class="dv">${m.theoDonVi.map(x => `<span class="cn">${esc(x.donViTen)}${x.nguoi ? ' (' + nguoi(x.nguoi) + ')' : ''}: <b>${x.sl}</b></span>`).join('')}</td></tr>`).join('')}</tbody></table></div>`
          : '<div class="mv-dong">Chưa có phiếu nào tới bước Nhân sự trong kỳ này.</div>'}</div>
      <div class="mv-pan"><h3>Phiếu trong kỳ</h3>
        ${ph.length ? ph.map(p => `<div class="mv-dong" style="justify-content:space-between;border-bottom:1px dashed var(--line-soft);padding:6px 0"><span>${q.nhanSu && ['cho_ns', 'da_duyet'].includes(p.trangThai) ? `<input type="checkbox" data-chon="${p.id}" ${CHON[p.id] ? 'checked' : ''} aria-label="Chọn phiếu ${esc(p.ma)}"> ` : ''}<a href="#" data-mo="${p.id}">${esc(p.donViTen)}${p.nguoi ? ' (' + nguoi(p.nguoi) + ')' : ''}</a> · ${esc(p.ma)} · ${p.loai === 'dot_xuat' ? 'Đột xuất' : 'Định kỳ'}${p.ngoaiLe && p.trangThai === 'cho_ns' ? ' <span class="mv-rieng">⚠️ duyệt riêng</span>' : ''}</span>${chip(p.trangThai)}</div>`).join('') : '<div class="mv-dong">Không có.</div>'}
        ${q.nhanSu && (cho.length || da.length) ? `<div class="mv-nut" style="margin-top:12px"><button class="btn btn-sm" type="button" data-chonhet>☑️ Chọn hết</button>
          ${cho.length ? '<button class="btn btn-sm" type="button" data-nsloat>✅ Duyệt các phiếu đã chọn</button>' : ''}
          ${da.length ? '<label class="o" style="width:170px">Ngày giao dự kiến<input id="mvNgayLoat" type="date"></label><button class="btn btn-y btn-sm" type="button" data-datloat>🚚 Đã mua / giao các phiếu đã chọn</button>' : ''}</div>
          <div class="mv-dong">Phiếu có món vượt định mức hoặc ngoài danh mục phải mở từng phiếu để duyệt riêng.</div>` : ''}</div></div>`;
  }

  /* ───────── Tồn kho cả chuỗi (Nhân sự) ───────── */
  async function taiTk() { TK = { tim: (TK && TK.tim) || '', ...(await goi('vpp_ton_ds')) }; }
  const tenDvTk = t => (TK.donVi.find(d => d.kieu === t.kieu && d.ma === t.ma) || {}).ten || t.ma;
  function veTk() {
    const dm = TQ.danhMuc.filter(x => !x.an), xong = TK.donVi.filter(d => d.tong && d.daKiem >= d.tong).length, ns = TQ.quyen.nhanSu;
    K.innerHTML = `<div class="mv">${veHero('Tồn kho thực tế của mọi chi nhánh và bộ phận, để cân đối mua mới hay điều chuyển từ nơi còn dư.')}
      <div class="mv-nut">${nutVe()}<input class="mv-tim" id="mvTkTim" type="search" placeholder="🔎 Tìm món…" value="${esc(TK.tim)}" aria-label="Tìm món"><button class="btn btn-sm" type="button" data-tkexcel>📥 Xuất Excel</button>${ns ? '<button class="btn btn-sm" type="button" data-dctao>🔁 Tạo điều chuyển</button>' : ''}</div>
      <div class="mv-pan"><h3>Theo sản phẩm</h3><div class="mv-cuon"><table class="mv-th"><thead><tr><th>Món</th><th>Tổng tồn</th><th>Đơn vị còn hàng (nhiều trước)</th></tr></thead><tbody>
        ${dm.map(x => { const ds = TK.ton.filter(t => t.mucId === x.id && t.sl > 0).sort((a, b) => b.sl - a.sl); return `<tr data-tenk="${esc(khongDau(x.ten))}"><td>${esc(x.ten)} <small>/ ${esc(x.dvt)}</small></td><td class="so">${ds.reduce((a, t) => a + t.sl, 0)}</td><td class="dv">${ds.map(t => `<span class="cn ${t.moi ? '' : 'cu'}">${esc(tenDvTk(t))}: <b>${t.sl}</b>${t.dangChuyen ? ' (đang chuyển ' + t.dangChuyen + ')' : ''}</span>`).join('') || '<small>không có</small>'}</td></tr>`; }).join('')}</tbody></table></div><div class="mv-dong">Ô mờ là số đếm từ kỳ trước.</div></div>
      <div class="mv-pan"><h3>Kiểm kê kỳ ${esc(thang(TK.kyKK).toLowerCase())}: ${xong}/${TK.donVi.length} đơn vị đã đếm đủ</h3>${[...TK.donVi].sort((a, b) => a.daKiem - b.daKiem).map(d => `<div class="mv-dong"><span style="flex:0 1 190px">${d.kieu === 'CN' ? '🏠' : '🏢'} ${esc(d.ten)}</span><span class="mv-tien"><i style="width:${Math.round(d.daKiem / Math.max(1, d.tong) * 100)}%"></i></span><span>${d.daKiem}/${d.tong}${d.kiemLuc ? ' · ' + ngay(d.kiemLuc) : ''}</span></div>`).join('')}</div></div>`;
    locTk();
  }
  function locTk() { const t = khongDau(TK.tim).trim(); K.querySelectorAll('tr[data-tenk]').forEach(r => { r.hidden = !!t && !r.dataset.tenk.includes(t); }); }

  /* ───────── Điều chuyển ───────── */
  function veDcThe(c) {
    const m = c.trangThai === 'cho_nhan' ? '#7c3aed' : c.trangThai === 'huy' ? '#64748b' : '#16a34a';
    return `<div class="mv-the dc" style="--m:${m}"${c.duocNhan ? ' data-hd="vpp-dc-the"' : ''}><h4>🔁 ${esc(c.ten)}: ${c.sl} ${esc(c.dvt)}</h4><div class="mv-dong"><span class="mv-chip" style="--m:${m}">${c.trangThai === 'cho_nhan' ? '🚚 Đang chuyển' : c.trangThai === 'huy' ? '🚫 Đã huỷ' : '🏁 Đã nhận ' + c.slNhan}</span>${c.duocNhan ? '<span class="mv-toi">Việc của bạn</span>' : ''}</div>
      <div class="mv-dong">🏠 ${esc(c.tuTen)} → <b>${esc(c.denTen)}</b></div><div class="mv-dong">🧾 ${esc(c.ma)}${c.phieuMa ? ' · phiếu ' + esc(c.phieuMa) : ''} · ${nguoi(c.tao.ten, c.tao.boi)} · ${esc(gio(c.tao.luc))}</div>
      ${c.ghiChu ? `<div class="mv-dong">💬 ${esc(c.ghiChu)}</div>` : ''}${c.nhan ? `<div class="mv-dong">🏁 ${nguoi(c.nhan.ten, c.nhan.boi)} · ${esc(gio(c.nhan.luc))}${c.nhan.ghiChu ? ' · ' + esc(c.nhan.ghiChu) : ''}</div>` : ''}${c.huy ? `<div class="mv-dong">🚫 ${esc(c.huy.lyDo)}</div>` : ''}
      ${c.duocNhan ? `<div class="mv-d" style="border:0;padding:0;display:block"><div class="r"><label class="o">Thực nhận<input type="number" inputmode="numeric" min="0" max="${c.sl}" data-dcsl="${c.id}" value="${c.sl}"></label><label class="o rong">Ghi chú<input data-dcgc="${c.id}" maxlength="300" placeholder="Bắt buộc nếu nhận thiếu"></label><button class="btn btn-y btn-sm" type="button" data-dcnhan="${c.id}">🏁 Đã nhận</button></div></div>` : ''}
      ${c.duocHuy ? `<button class="btn btn-sm" type="button" data-dchuy="${c.id}" style="margin-top:8px">🚫 Huỷ điều chuyển</button>` : ''}</div>`;
  }
  const dvNguon = mucId => TK.ton.filter(t => t.mucId === Number(mucId) && t.sl - t.dangChuyen > 0).sort((a, b) => (b.sl - b.dangChuyen) - (a.sl - a.dangChuyen)).map(t => ({ kieu: t.kieu, ma: t.ma, ten: tenDvTk(t), them: ' · còn ' + (t.sl - t.dangChuyen) }));
  function veDc() {
    let form = '';
    if (DCF) {
      const f = DCF, nguon = f.mucId ? dvNguon(f.mucId).filter(d => d.kieu + '|' + d.ma !== f.den) : [];
      form = `<div class="mv-pan" data-hd="vpp-dc-form"><h3>${f.dongId ? 'Lấy hàng từ đơn vị khác cho ' + esc(f.denTen) : 'Tạo điều chuyển'}</h3><div class="mv-luoi2">
        ${f.dongId ? `<div class="mv-dong"><b>${esc(f.ten)}</b> · còn cần ${f.can}</div>` : `<label class="o">Món<select id="mvDcMon" data-tim><option value="">Chọn món…</option>${TQ.danhMuc.filter(x => !x.an).map(x => `<option value="${x.id}" ${x.id === Number(f.mucId) ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label><label class="o">Chuyển đến<select id="mvDcDen" data-tim><option value="">Chọn đơn vị…</option>${optDv(TK.donVi, f.den)}</select></label>`}
        <label class="o">Lấy từ (đơn vị còn hàng)<select id="mvDcTu" data-tim><option value="">${f.mucId ? (nguon.length ? 'Chọn đơn vị…' : 'Không đơn vị nào còn tồn') : 'Chọn món trước'}</option>${optDv(nguon, f.tu)}</select></label>
        <label class="o">Số lượng<input type="number" inputmode="numeric" min="1" max="9999" id="mvDcSl" value="${esc(f.sl)}"></label><label class="o">Ghi chú<input id="mvDcGc" maxlength="300" value="${esc(f.gc || '')}"></label></div>
        <div id="mvLoiHd"></div><div class="mv-nut" style="margin:12px 0 0"><button class="btn btn-y" type="button" data-dcluu data-hd="vpp-dcluu">🔁 Tạo điều chuyển</button><button class="btn btn-sm" type="button" data-dcthoi>${f.dongId ? '← Về phiếu' : 'Thôi'}</button></div></div>`;
    }
    K.innerHTML = `<div class="mv">${veHero('Chuyển văn phòng phẩm từ đơn vị còn dư sang đơn vị cần. Bên nhận xác nhận thì tồn kho hai bên tự cập nhật.')}
      <div class="mv-nut">${nutVe()}${TQ.quyen.nhanSu && !DCF ? '<button class="btn btn-y" type="button" data-dctao>＋ Tạo điều chuyển</button>' : ''}</div>${form}
      <div class="mv-luoi">${DC.map(veDcThe).join('')}</div>${DC.length ? '' : '<div class="mv-trong"><div class="big">🔁</div><div>Chưa có điều chuyển nào.</div></div>'}</div>`;
  }
  const thuDc = () => { if (!DCF) return; ['Mon:mucId', 'Den:den', 'Tu:tu', 'Sl:sl', 'Gc:gc'].forEach(x => { const [i, k] = x.split(':'), e = $('mvDc' + i); if (e) DCF[k] = e.value; }); };

  /* ───────── Định mức (Nhân sự nhập tay) ───────── */
  async function taiDm(pv) { const i = pv.indexOf('|'); DM = { pv, ...(await goi('vpp_dinh_muc_ds', { kieu: pv.slice(0, i), donVi: pv.slice(i + 1) })) }; }
  const CHUNG = [{ kieu: 'CN', ma: '*', ten: 'Mức chung cho MỌI chi nhánh' }, { kieu: 'DV', ma: '*', ten: 'Mức chung cho MỌI bộ phận' }, { kieu: 'NV', ma: '*', ten: 'Mức chung cho MỖI nhân viên văn phòng' }];
  function veDm() {
    const o = [...CHUNG, ...DM.phamVi].map(d => { const n = DM.daDat[d.kieu + '|' + d.ma]; return { ...d, them: n ? ' · đã đặt ' + n + ' món' : '' }; }), chung = DM.donVi === '*';
    K.innerHTML = `<div class="mv">${veHero('Số lượng tối đa mỗi kỳ cho từng món. Đặt mức chung trước, đơn vị nào khác thì đặt mức riêng.')}
      <div class="mv-nut">${nutVe()}</div>
      <div class="mv-pan"><div class="mv-luoi2"><label class="o" data-hd="vpp-dm-pv">Định mức của<select id="mvDmPv" data-tim>${optDv(o, DM.pv)}</select></label>
        <label class="o">Chép số từ<select id="mvDmChep" data-tim><option value="">Chọn nơi để chép…</option>${optDv(o.filter(d => d.them && d.kieu + '|' + d.ma !== DM.pv))}</select></label>
        <label class="o">Điền nhanh mọi ô trống<span style="display:flex;gap:6px"><input type="number" inputmode="numeric" min="0" max="9999" id="mvDmNhanh" placeholder="Số" style="width:90px"><button class="btn btn-sm" type="button" data-dmnhanh>Điền</button></span></label></div>
        <div class="mv-canh">Để trống = ${chung ? 'không giới hạn' : 'theo mức chung (nếu có)'}. Số 0 = không cấp món này. ${DM.kieu === 'DV' ? 'Văn phòng tính cả định mức bộ phận lẫn định mức từng nhân viên.' : ''}</div>
        ${TQ.danhMuc.filter(x => !x.an).map(x => { const m = DM.mon[x.id] || {}; return `<div class="mv-hs">${hinh(x, true)}<span><b>${esc(x.ten)}</b> <small>/ ${esc(x.dvt)}</small></span><small>${chung ? '' : m.chung == null || m.chung === undefined ? 'chung: không giới hạn' : 'chung: ' + m.chung}</small><input type="number" inputmode="numeric" min="0" max="9999" data-muc="${x.id}" data-hd="vpp-dm-o" value="${m.sl == null ? '' : m.sl}" placeholder="${!chung && m.chung != null ? m.chung : '–'}" aria-label="Định mức ${esc(x.ten)}"></div>`; }).join('')}
        <div class="mv-gio"><span class="n">🎯 Định mức mỗi kỳ</span><button class="btn btn-y btn-sm" type="button" data-dmmluu data-hd="vpp-dm-luu">💾 Lưu định mức</button></div></div></div>`;
  }

  /* ───────── Excel ───────── */
  const VIEN = ['top', 'bottom', 'left', 'right'].reduce((o, k) => { o[k] = { style: 'thin', color: { rgb: 'D9CCEE' } }; return o; }, {});
  const xHead = v => ({ v, t: 's', s: { font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 }, fill: { fgColor: { rgb: 'B45309' } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: VIEN } });
  const xTxt = v => ({ v: v == null ? '' : String(v), t: 's', s: { alignment: { vertical: 'top', wrapText: true }, border: VIEN, font: { sz: 10.5 } } });
  const xSo = v => v == null || v === '' ? xTxt('') : ({ v, t: 'n', s: { alignment: { horizontal: 'center', vertical: 'top' }, border: VIEN, font: { sz: 10.5 } } });
  /** Thêm một sheet: cột [tên, độ rộng], hàng là mảng ô. Chiều cao dòng tối đa khoảng 6 dòng chữ. */
  function xSheet(wb, ten, cot, hang) {
    const cao = c => Math.min(6, Math.max(1, ...c.map((o, i) => Math.ceil(String(o.v == null ? '' : o.v).length / (cot[i][1] * 1.05))))) * 14.5 + 4;
    const ws = window.XLSX.utils.aoa_to_sheet([cot.map(c => xHead(c[0])), ...hang]);
    ws['!cols'] = cot.map(c => ({ wch: c[1] })); ws['!rows'] = [{ hpt: 44 }, ...hang.map(c => ({ hpt: cao(c) }))];
    window.XLSX.utils.book_append_sheet(wb, ws, ten);
  }
  async function xuatTh() {
    await C.napXLSX();
    const wb = window.XLSX.utils.book_new(), dv = [...new Set(TH.phieu.map(p => p.donViTen))].sort((a, b) => a.localeCompare(b, 'vi'));
    xSheet(wb, 'Theo sản phẩm', [['Tên VPP', 34], ['ĐVT', 9], ['Tổng đề nghị', 10], ['Tổng duyệt', 10], ['Tồn cả chuỗi', 10], ['Điều chuyển', 10], ['Cần mua', 10], ['Theo chi nhánh / bộ phận', 70]],
      TH.dong.map(m => [xTxt(m.ten + (m.ngoaiDanhMuc ? ' (ngoài danh mục)' : '')), xTxt(m.dvt), xSo(m.tongDeNghi), xSo(m.tongDuyet), xSo(m.tonChuoi), xSo(m.dieuChuyen), xSo(m.canMua), xTxt(m.theoDonVi.map(x => x.donViTen + (x.nguoi ? ' (' + x.nguoi + ')' : '') + ': ' + x.sl).join('; '))]));
    xSheet(wb, 'Theo đơn vị', [['Tên VPP', 30], ['ĐVT', 8], ...dv.map(n => [n, 13]), ['Tổng duyệt', 11]],
      TH.dong.map(m => [xTxt(m.ten), xTxt(m.dvt), ...dv.map(n => xSo(m.theoDonVi.filter(y => y.donViTen === n).reduce((a, y) => a + y.sl, 0) || '')), xSo(m.tongDuyet)]));
    xSheet(wb, 'Chi tiết', [['Chi nhánh / Bộ phận', 24], ['Người đăng ký', 22], ['Mã phiếu', 19], ['Loại', 14], ['Tên VPP', 28], ['ĐVT', 8], ['Cấp kỳ trước', 9], ['Tồn', 8], ['Định mức', 9], ['Đề nghị', 9], ['Duyệt', 9], ['Điều chuyển', 10], ['Thực nhận', 9], ['Kết quả nhận', 14], ['Duyệt riêng', 16], ['Lý do / ghi chú', 36], ['Trạng thái phiếu', 26]],
      TH.chiTiet.map(c => [xTxt(c.donViTen), xTxt(c.nguoiLap), xTxt(c.phieuMa), xTxt(c.loaiTen), xTxt(c.ten), xTxt(c.dvt), xSo(c.kyTruoc), xSo(c.ton), xSo(c.dinhMuc), xSo(c.deNghi), xSo(c.duyet), xSo(c.chuyen || ''), xSo(c.nhan), xTxt(c.ketQua),
        xTxt(c.ngoaiLe === 'vuot' ? 'Vượt định mức' : c.ngoaiLe === 'ngoai' ? 'Ngoài danh mục' : ''), xTxt([c.ghiChu, c.nhanGhiChu].filter(Boolean).join(' · ')), xTxt(c.trangThaiTen)]));
    window.XLSX.writeFile(wb, 'cap-van-phong-pham_' + TH.ky + '.xlsx');
  }
  async function xuatTk() {
    await C.napXLSX();
    const wb = window.XLSX.utils.book_new(), m = new Map(TK.ton.map(t => [t.kieu + '|' + t.ma + '|' + t.mucId, t.sl]));
    xSheet(wb, 'Tồn kho', [['Tên VPP', 30], ['ĐVT', 8], ['Tổng', 9], ...TK.donVi.map(d => [d.ten, 13])], TQ.danhMuc.filter(x => !x.an).map(x => { const so = TK.donVi.map(d => m.get(d.kieu + '|' + d.ma + '|' + x.id)); return [xTxt(x.ten), xTxt(x.dvt), xSo(so.reduce((a, b) => a + (b || 0), 0)), ...so.map(xSo)]; }));
    xSheet(wb, 'Tình hình kiểm kê', [['Chi nhánh / Bộ phận', 32], ['Đã đếm', 10], ['Tổng món', 10], ['Lần đếm gần nhất trong kỳ', 22]], TK.donVi.map(d => [xTxt(d.ten), xSo(d.daKiem), xSo(d.tong), xTxt(ngay(d.kiemLuc))]));
    window.XLSX.writeFile(wb, 'ton-kho-van-phong-pham_' + TQ.homNay + '.xlsx');
  }

  /* ───────── Cấu hình ───────── */
  function veCh() {
    const c = TQ.cai, moc = [['dk', 'Đăng ký'], ['duyet', 'Quản lý duyệt'], ['mua', 'Nhân sự mua'], ['giao', 'Giao hàng']];
    K.innerHTML = `<div class="mv">${veHero('Phòng Nhân sự tự chỉnh: mở / đóng kỳ đăng ký, mốc ngày, danh mục và ảnh món.')}
      <div class="mv-nut">${nutVe()}</div>
      <div class="mv-pan" data-hd="vpp-ky"><h3>Kỳ đăng ký</h3><div class="mv-dong">Ngoài kỳ thì chi nhánh và bộ phận chỉ lập được phiếu đột xuất. Muốn mở sớm hoặc gia hạn: đổi ngày rồi bấm Mở.</div>
        ${TQ.cacKy.map(k => `<div class="mv-ky" data-ky="${k.ky}"><div><b>${thang(k.ky)}</b><br><span class="mv-chip" style="--m:${k.mo ? '#15803d' : '#64748b'}">${k.mo ? '🟢 Đang mở' : k.dong ? '🔒 Nhân sự đã đóng' : k.tu > TQ.homNay ? '🕒 Chưa tới ngày' : '🔒 Đã hết hạn'}</span>${k.rieng ? ' <small>chỉnh riêng</small>' : ''}</div>
          <label class="o">Từ ngày<input type="date" data-kytu value="${k.tu}"></label><label class="o">Đến ngày<input type="date" data-kyden value="${k.den}"></label>
          <button class="btn btn-y btn-sm" type="button" data-kymo="${k.ky}">🟢 Mở theo ngày này</button>${k.mo ? `<button class="btn btn-sm" type="button" data-kydong="${k.ky}">🔒 Đóng ngay</button>` : ''}${k.rieng ? `<button class="btn btn-sm" type="button" data-kymac="${k.ky}">↺ Về lịch mặc định</button>` : ''}</div>`).join('')}</div>
      <div class="mv-pan"><h3>Mốc ngày mặc định hằng tháng</h3><div class="mv-luoi2">${moc.map(([k, n]) => `<label class="o">${n}: từ ngày … đến ngày<span style="display:flex;gap:6px"><input type="number" id="mvC${k}Tu" min="1" max="31" value="${c[k + 'Tu']}" style="width:50%" aria-label="${n} từ ngày"><input type="number" id="mvC${k}Den" min="1" max="31" value="${c[k + 'Den']}" style="width:50%" aria-label="${n} đến ngày"></span></label>`).join('')}</div>
        <div class="mv-dong">Chỉ mốc Đăng ký là chặn thật, ba mốc còn lại để nhắc.</div>
        <label class="o" style="margin-top:10px">Phiếu do chính trưởng bộ phận lập<select id="mvBpGui"><option value="ns" ${c.truongBpGui === 'ns' ? 'selected' : ''}>Gửi thẳng Nhân sự (mặc định)</option><option value="duyet" ${c.truongBpGui === 'duyet' ? 'selected' : ''}>Phải có người khác duyệt trước (hoặc Nhân sự duyệt thay)</option></select></label>
        <label class="tich" style="margin:12px 0" data-hd="vpp-bat"><input type="checkbox" id="mvBat" ${c.bat ? 'checked' : ''}> <span>Mở cho cả chuỗi: quản lý chi nhánh đăng ký, quản lý vùng duyệt, nhân viên văn phòng đăng ký, trưởng bộ phận duyệt (theo phân công ở mục Nhân sự). Tắt thì chỉ người được tick quyền dùng được.</span></label>
        <button class="btn btn-y" type="button" data-cailuu data-hd="vpp-cailuu">💾 Lưu cài đặt</button></div>
      <div class="mv-pan"><h3>Danh mục văn phòng phẩm (${TQ.danhMuc.length})</h3><div class="mv-dong">Bấm vào hình để đổi ảnh. Món bị ẩn không còn hiện khi đăng ký, phiếu cũ giữ nguyên.</div>
        <div class="mv-mc"><span class="mv-anhm nho">✨</span><span>Món mới</span><input id="mvDmTen" maxlength="120" placeholder="Tên món"><input id="mvDmDvt" maxlength="20" placeholder="ĐVT"><button class="btn btn-y btn-sm" type="button" data-dmthem style="grid-column:span 2">＋ Thêm</button></div>
        ${TQ.danhMuc.map(x => `<div class="mv-mc"><label class="anh" title="Đổi ảnh">${hinh(x, true)}<input type="file" accept="image/*" hidden data-dmanh="${x.id}"></label><input type="number" data-dmtt="${x.id}" value="${x.thuTu}" aria-label="Thứ tự"><input data-dmten="${x.id}" value="${esc(x.ten)}" maxlength="120" aria-label="Tên món"><input data-dmdvt="${x.id}" value="${esc(x.dvt)}" maxlength="20" aria-label="Đơn vị tính"><label class="tich"><input type="checkbox" data-dman="${x.id}" ${x.an ? 'checked' : ''}> Ẩn</label><button class="btn btn-sm" type="button" data-dmluu="${x.id}">Lưu</button></div>`).join('')}</div></div>`;
  }

  /* ───────── Việc ───────── */
  async function taiDs() {
    const [a, b, c] = await Promise.all([goi('vpp_tong_quan'), goi('vpp_ds'), goi('vpp_dc_ds')]); TQ = a; DS = b.ds; DC = c.ds;
    if (LOC === null) LOC = DS.some(p => p.canToi) || dcToi().length ? 'viec' : '';   // lần đầu mở: có việc chờ mình thì hiện việc trước
  }
  async function taiCt(id) { CT = await goi('vpp_chi_tiet', { id }); }
  async function taiTh(ky) { TH = await goi('vpp_tong_hop', { ky }); }
  const VE = { ds: veDs, lap: () => veForm(), ct: () => veCt(), th: () => veTh(), kk: () => veKk(), tk: () => veTk(), dc: () => veDc(), dm: () => veDm(), ch: () => veCh() };
  function ve(len) { C.baoView && C.baoView(VIEW === 'ds' ? '' : VIEW); VE[VIEW](); if (len) window.scrollTo(0, 0); }
  async function sang(v, tai) { if (tai) await tai(); VIEW = v; DIRTY = false; ve(true); }
  async function lamMoi() { await taiDs(); if (VIEW === 'ct' && CT) await taiCt(CT.phieu.id); if (VIEW === 'th' && TH) await taiTh(TH.ky); ve(); }
  const veDsSach = async () => { VIEW = 'ds'; CT = null; FORM = null; DCF = null; DIRTY = false; await lamMoi(); window.scrollTo(0, 0); };
  const hoiBo = () => !DIRTY || confirm(VIEW === 'lap' ? 'Bỏ giỏ đang chọn? Phần đã nhập sẽ mất.' : 'Phần đang nhập chưa lưu. Bỏ và rời màn này?');
  const ghiChu = () => ($('mvGhi') ? $('mvGhi').value.trim() : '');
  const baoLoi = (id, e) => { const el = $(id); if (el) { el.innerHTML = '<div class="mv-bad">' + esc(tenLoi(e)) + '</div>'; el.scrollIntoView({ block: 'center' }); } else C.toast(tenLoi(e), 'bad'); };
  const dongDuyet = () => [...K.querySelectorAll('[data-duyet]')].map(e => { const id = e.dataset.duyet, h = K.querySelector(`[data-nl="${id}"]`), r = h && !h.hidden && h.querySelector('input:checked'); return { id: Number(id), slDuyet: e.value === '' ? 0 : e.value, ngoaiLe: r ? r.value : undefined }; });
  const tonDuyet = () => { const o = [...K.querySelectorAll('[data-tond]')]; return o.length ? o.filter(e => e.value !== '').map(e => ({ mucId: Number(e.dataset.tond), sl: e.value })) : undefined; };
  /** Làm một việc trên phiếu rồi tải lại; lỗi hiện ngay chỗ thao tác. veDs = xong thì về danh sách. */
  async function lamPhieu(action, body, chu, veDsSau) {
    try { const r = await goi(action, { id: CT.phieu.id, ...body }); await taiDs(); if (veDsSau) { VIEW = 'ds'; CT = null; } else await taiCt(CT.phieu.id); ve(true); C.toast(typeof chu === 'function' ? chu(r) : chu, 'ok'); }
    catch (e) { baoLoi('mvLoiHd', e); }
  }

  const chuGui = g => (g.trangThai === 'cho_ns' ? 'Đã gửi thẳng Nhân sự.' : 'Đã gửi duyệt.') + (g.ngoaiLe ? ' Có ' + g.ngoaiLe + ' món cần duyệt riêng.' : '');
  /** Món trong giỏ chưa có số tồn: tô đỏ và đưa tới món đầu tiên. Trả true nếu còn thiếu. */
  function thieuTon() {
    if (!SO.suaTon) return false;
    const ds = [...K.querySelectorAll('.mv-mon.co')].filter(m => m.querySelector('[data-ton]').value === ''); if (!ds.length) return false;
    FORM.chiChon = false; $('mvTim').value = ''; locMon(); ds.forEach(m => m.classList.add('thieu')); ds[0].scrollIntoView({ block: 'center' }); ds[0].querySelector('[data-ton]').focus({ preventScroll: true });
    C.toast('Nhập tồn kho thực tế cho ' + ds.length + ' món tô đỏ rồi gửi lại.', 'bad'); return true;
  }
  async function luuForm(gui) {
    if (gui && thieuTon()) return;
    thuForm();
    let r;
    try { r = await goi('vpp_luu', { id: FORM.id || undefined, loai: FORM.loai, kieu: FORM.kieu, donVi: FORM.donVi, ky: FORM.id || FORM.loai !== 'dinh_ky' ? undefined : kyForm(), lyDo: FORM.lyDo, dong: dongTuForm(), ton: SO.suaTon ? Object.keys(FORM.ton).map(id => ({ mucId: Number(id), sl: FORM.ton[id] })) : undefined }); }
    catch (e) {
      baoLoi('mvLoiForm', e);
      if (e.message === 'DA_CO_PHIEU_DINH_KY' && e.j.phieuId) $('mvLoiForm').innerHTML += `<div class="mv-nut"><button class="btn btn-sm" type="button" data-mo="${e.j.phieuId}">Mở phiếu ${esc(e.j.ma || '')}</button></div>`;
      return;
    }
    let bao = ['Đã lưu nháp', 'ok'];
    if (gui) { try { bao = [chuGui(await goi('vpp_gui', { id: r.id })), 'ok']; } catch (e) { bao = ['Đã lưu nháp nhưng chưa gửi được: ' + tenLoi(e), 'bad']; } }
    DIRTY = false; FORM = null; await taiDs(); await taiCt(r.id); VIEW = 'ct'; ve(true); C.toast(...bao);
  }
  async function kyLuu(body, chu) { const r = await chay(() => goi('vpp_ky_luu', body)); if (r) { await taiDs(); await cuon(async () => veCh()); C.toast(chu, 'ok'); } }

  /* Mỗi nút data-<tên> một việc. d = dataset của nút, t = nút. Ô nhập KHÔNG được đặt trùng tên ở đây (chạm vào ô sẽ thành bấm nút). */
  const VIEC = {
    ve: async () => { if (hoiBo()) await veDsSach(); }, tai: () => lamMoi(), loc: d => { LOC = d.loc; veDs(); },
    mo: async d => { if (!hoiBo()) return; FORM = null; await sang('ct', () => taiCt(Number(d.mo))); },
    moi: async () => { FORM = formMoi(); CT = null; await sang('lap', taiSo); }, sua: async () => { FORM = formTuPhieu(CT); await sang('lap', taiSo); },
    kk: () => sang('kk', () => taiKk(TQ.donViKho[0].kieu + '|' + TQ.donViKho[0].ma)), th: () => { CHON = {}; return sang('th', () => taiTh((TH && TH.ky) || (kyMo() || {}).ky || TQ.ky)); }, tk: () => sang('tk', taiTk),
    dc: () => { DCF = null; return sang('dc'); }, dm: () => sang('dm', () => taiDm('CN|*')), ch: () => sang('ch'),
    // giỏ hàng
    tang: d => doiSl(d.tang, 1), giam: d => doiSl(d.giam, -1),
    xemgio: (d, t) => { FORM.chiChon = d.xemgio === '1'; locMon(); if (!t.closest('.mv-tabs')) $('mvTim').scrollIntoView({ block: 'center' }); },
    kthem: () => { thuForm(); FORM.khac.push({ ten: '', dvt: '', sl: '', ghiChu: '' }); cuon(async () => veForm()); const r = K.querySelectorAll('[data-khac]'); r[r.length - 1].querySelector('[data-kt]').focus(); },
    kxoa: d => { thuForm(); FORM.khac.splice(Number(d.kxoa), 1); cuon(async () => veForm()); }, luu: d => luuForm(d.luu === 'gui'),
    // phiếu
    gui: () => lamPhieu('vpp_gui', {}, chuGui), rut: () => lamPhieu('vpp_rut', {}, 'Đã rút về nháp'),
    xoa: async () => { if (confirm('Xoá phiếu này?')) await lamPhieu('vpp_xoa', {}, 'Đã xoá', true); },
    duyet1: () => lamPhieu('vpp_duyet', { dong: dongDuyet(), ton: tonDuyet(), ghiChu: ghiChu() }, 'Đã duyệt, chuyển Nhân sự.', true),
    nsduyet: () => lamPhieu('vpp_ns_duyet', { dong: dongDuyet(), ghiChu: ghiChu() }, 'Đã duyệt. Giờ điều chuyển hoặc mua mới.'),
    trave: () => lamPhieu('vpp_tra_ve', { lyDo: ghiChu() }, 'Đã trả về người lập.', true),
    huy: async () => { if (!ghiChu()) return baoLoi('mvLoiHd', new Error('THIEU_LY_DO')); if (confirm('Huỷ phiếu này?')) await lamPhieu('vpp_huy', { lyDo: ghiChu() }, 'Đã huỷ phiếu.'); },
    dat: () => lamPhieu('vpp_dat', { ids: [CT.phieu.id], ngayGiao: $('mvNgay').value, ghiChu: ghiChu() }, 'Đã ghi mua / giao hàng. Bên nhận sẽ có tin báo.'),
    nhan: () => lamPhieu('vpp_nhan', { ghiChu: ghiChu(), dong: [...K.querySelectorAll('[data-slnhan]')].map(e => { const id = e.dataset.slnhan; return { id: Number(id), slNhan: e.value, kq: K.querySelector(`[data-kq="${id}"]`).value, ghiChu: K.querySelector(`[data-ngc="${id}"]`).value }; }) },
      r => r.trangThai === 'da_nhan' ? 'Đã nhận đủ, tồn kho đã cập nhật.' : 'Đã báo ' + r.soVanDe + ' món có vấn đề cho Nhân sự.'),
    giaobu: () => lamPhieu('vpp_xu_ly', { ghiChu: ghiChu(), giaoBu: true }, 'Đã báo bên nhận chờ hàng giao bù.'), xuly: () => lamPhieu('vpp_xu_ly', { ghiChu: ghiChu() }, 'Đã đóng phiếu.'),
    chuyenkt: () => lamPhieu('vpp_chuyen_kt', { ghiChu: ghiChu() || 'Theo quy trình kế toán' }, 'Đã ghi chuyển kế toán.'),
    anhxoa: async d => { const r = await chay(() => goi('vpp_anh_xoa', { id: CT.phieu.id, anhId: Number(d.anhxoa) })); if (r) await cuon(async () => { await taiCt(CT.phieu.id); veCt(); }); },
    // kiểm kê, tổng hợp, tồn
    kkluu: async () => { const i = KK.dv.indexOf('|'), r = await chay(() => goi('vpp_ton_luu', { kieu: KK.dv.slice(0, i), donVi: KK.dv.slice(i + 1), ds: [...K.querySelectorAll('[data-kiem]')].map(e => ({ mucId: Number(e.dataset.kiem), sl: e.value })) })); if (r) { DIRTY = false; await cuon(async () => { await taiKk(KK.dv); veKk(); }); C.toast('Đã lưu số tồn của ' + r.so + ' món', 'ok'); } },
    excel: () => xuat(xuatTh), tkexcel: () => xuat(xuatTk),
    chonhet: () => { const o = [...K.querySelectorAll('[data-chon]')], c = o.some(e => !e.checked); o.forEach(e => { e.checked = c; CHON[e.dataset.chon] = c; }); },
    nsloat: () => loat('cho_ns'), datloat: () => loat('da_duyet'),
    // điều chuyển
    dctao: async () => { DCF = { mucId: '', den: '', tu: '', sl: '', gc: '' }; await sang('dc', taiTk); },
    dctu: async d => { const x = CT.dong.find(y => y.id === Number(d.dctu)), p = CT.phieu, can = x.slDuyet - x.chuyen; DCF = { dongId: x.id, phieuId: p.id, mucId: x.mucId, ten: x.ten, can, den: p.kieu + '|' + p.donVi, denTen: p.donViTen, tu: '', sl: can, gc: '' }; await sang('dc', taiTk); },
    dcthoi: async () => { const f = DCF; DCF = null; if (f && f.phieuId) await sang('ct', () => taiCt(f.phieuId)); else veDc(); },
    dcluu: async () => {
      thuDc(); const f = DCF, tach = (v, a, b) => { const i = String(v || '').indexOf('|'); return i < 0 ? {} : { [a]: v.slice(0, i), [b]: v.slice(i + 1) }; };
      try { await goi('vpp_dc_tao', { ...tach(f.tu, 'tuKieu', 'tuDonVi'), ...(f.dongId ? { dongId: f.dongId } : { ...tach(f.den, 'denKieu', 'denDonVi'), mucId: Number(f.mucId) }), sl: f.sl, ghiChu: f.gc }); } catch (e) { return baoLoi('mvLoiHd', e); }
      await taiDs(); DCF = null; if (f.phieuId) await sang('ct', () => taiCt(f.phieuId)); else { DIRTY = false; ve(true); } C.toast('Đã tạo điều chuyển, hai bên sẽ có tin báo.', 'ok');
    },
    dcnhan: async d => { const id = d.dcnhan, r = await chay(() => goi('vpp_dc_nhan', { id: Number(id), slNhan: K.querySelector(`[data-dcsl="${id}"]`).value, ghiChu: K.querySelector(`[data-dcgc="${id}"]`).value })); if (r) { await lamMoi(); C.toast('Đã nhận ' + r.slNhan + ', tồn kho hai bên đã cập nhật.', 'ok'); } },
    dchuy: async d => { const ly = prompt('Lý do huỷ điều chuyển:'); if (!ly) return; const r = await chay(() => goi('vpp_dc_huy', { id: Number(d.dchuy), lyDo: ly })); if (r) { await lamMoi(); C.toast('Đã huỷ điều chuyển', 'ok'); } },
    // định mức
    dmnhanh: () => { const v = $('mvDmNhanh').value; if (v === '') return C.toast('Nhập số trước.', 'bad'); K.querySelectorAll('[data-muc]').forEach(e => { if (e.value === '') e.value = v; }); DIRTY = true; },
    dmmluu: async () => { const r = await chay(() => goi('vpp_dinh_muc_luu', { kieu: DM.kieu, donVi: DM.donVi, ds: [...K.querySelectorAll('[data-muc]')].map(e => ({ mucId: Number(e.dataset.muc), sl: e.value })) })); if (r) { DIRTY = false; await cuon(async () => { await taiDm(DM.pv); veDm(); }); C.toast(r.so ? 'Đã lưu định mức ' + r.so + ' món' : 'Không có gì thay đổi', 'ok'); } },
    // cấu hình
    kymo: (d, t) => { const h = t.closest('.mv-ky'); return kyLuu({ ky: d.kymo, tu: h.querySelector('[data-kytu]').value, den: h.querySelector('[data-kyden]').value }, 'Đã lưu kỳ đăng ký'); },
    kydong: d => kyLuu({ ky: d.kydong, dong: true }, 'Đã đóng kỳ đăng ký'), kymac: d => kyLuu({ ky: d.kymac, macDinh: true }, 'Đã về lịch mặc định'),
    cailuu: async () => { const b = { bat: $('mvBat').checked, truongBpGui: $('mvBpGui').value }; ['dk', 'duyet', 'mua', 'giao'].forEach(k => { b[k + 'Tu'] = $('mvC' + k + 'Tu').value; b[k + 'Den'] = $('mvC' + k + 'Den').value; }); const r = await chay(() => goi('vpp_cai_luu', b)); if (r) { DIRTY = false; await taiDs(); await cuon(async () => veCh()); C.toast('Đã lưu cài đặt', 'ok'); } },
    dmluu: d => { const id = d.dmluu, q = s => K.querySelector('[' + s + '="' + id + '"]'); return monLuu({ id: Number(id), ten: q('data-dmten').value, dvt: q('data-dmdvt').value, thuTu: q('data-dmtt').value, an: q('data-dman').checked }, 'Đã lưu món'); },
    dmthem: () => monLuu({ ten: $('mvDmTen').value, dvt: $('mvDmDvt').value }, 'Đã thêm món vào cuối danh mục')
  };
  const NUT = Object.keys(VIEC).map(k => '[data-' + k + ']').join(',');
  function doiSl(id, n) { const o = K.querySelector(`[data-sl="${id}"]`); o.value = Math.max(0, Math.min(9999, (Number(o.value) || 0) + n)) || ''; DIRTY = true; capNhatMon(o.closest('.mv-mon')); capNhatGio(); }
  const xuat = async fn => { try { await fn(); C.toast('Đã xuất file Excel', 'ok'); } catch (e) { C.toast('Không xuất được file, thử lại.', 'bad'); } };
  async function monLuu(body, chu) { const r = await chay(() => goi('vpp_dm_luu', body)); if (r) { DIRTY = false; await taiDs(); await cuon(async () => veCh()); C.toast(chu, 'ok'); } }
  async function loat(tt) {
    const ds = TH.phieu.filter(p => CHON[p.id] && p.trangThai === tt).map(p => p.id);
    if (!ds.length) return C.toast('Chọn phiếu ' + (tt === 'cho_ns' ? 'đang chờ Nhân sự' : 'đã duyệt') + ' trước.', 'bad');
    const r = await chay(() => tt === 'cho_ns' ? goi('vpp_ns_duyet', { ids: ds }) : goi('vpp_dat', { ids: ds, ngayGiao: $('mvNgayLoat').value })); if (!r) return;
    CHON = {}; await taiDs(); await cuon(async () => { await taiTh(TH.ky); veTh(); });
    C.toast('Xong ' + r.xong + ' phiếu' + (r.loi.length ? '. Còn ' + r.loi.length + ' phiếu phải mở từng phiếu: ' + r.loi.slice(0, 4).map(l => l.donViTen || l.ma).join(', ') : ''), r.loi.length ? 'bad' : 'ok');
  }

  async function click(e) {
    const t = e.target.closest(NUT); if (!t || DANG) return;
    if (t.tagName === 'A' || t.dataset.anhxoa) e.preventDefault();
    const k = Object.keys(VIEC).find(x => x in t.dataset); DANG = true;
    try { await VIEC[k](t.dataset, t); } catch (er) { C.toast(tenLoi(er), 'bad'); } finally { DANG = false; }
  }
  async function doi(e) {
    const el = e.target, d = el.dataset || {}, lam = async fn => { DANG = true; try { await fn(); } catch (er) { C.toast(tenLoi(er), 'bad'); } finally { DANG = false; } };
    if ('anh' in d && el.files && el.files.length) {
      const ds = Array.from(el.files); el.value = '';
      await lam(async () => { C.toast('Đang tải ' + ds.length + ' ảnh…', 'ok'); for (const f of ds) { const du = await chay(() => nenAnh(f, 1600)); if (du) await chay(() => goi('vpp_anh_them', { id: CT.phieu.id, dataUrl: du })); }
        const r = await goi('vpp_chi_tiet', { id: CT.phieu.id }); CT.anh = r.anh; const h = [...K.querySelectorAll('.mv-pan')].find(x => x.querySelector('[data-anh]')); if (h) h.outerHTML = veAnh(CT.phieu.thaoTac); });   // chỉ vẽ lại khung ảnh, giữ số đang nhập
    } else if ('dmanh' in d && el.files && el.files.length) await lam(async () => { const du = await nenAnh(el.files[0], 480); await goi('vpp_dm_anh', { id: Number(d.dmanh), dataUrl: du }); const h = el.closest('label').querySelector('.mv-anhm'); h.innerHTML = '<img src="' + du + '" alt="">'; TQ = await goi('vpp_tong_quan'); C.toast('Đã đổi ảnh', 'ok'); });
    else if (el.id === 'mvThKy') await lam(async () => { await taiTh(el.value); CHON = {}; veTh(); });
    else if (el.id === 'mvDv' || el.id === 'mvLoai') await lam(async () => { thuForm(); if (el.id === 'mvDv') FORM.ton = {}; await taiSo(); await cuon(async () => veForm()); });
    else if (el.id === 'mvKkDv') { if (DIRTY && !hoiBo()) { el.value = KK.dv; return veKk(); } await lam(async () => { await taiKk(el.value); DIRTY = false; veKk(); }); }
    else if (el.id === 'mvDmPv') { if (DIRTY && !hoiBo()) return veDm(); await lam(async () => { await taiDm(el.value); DIRTY = false; veDm(); }); }
    else if (el.id === 'mvDmChep' && el.value) await lam(async () => { const i = el.value.indexOf('|'), r = await goi('vpp_dinh_muc_ds', { kieu: el.value.slice(0, i), donVi: el.value.slice(i + 1) }); K.querySelectorAll('[data-muc]').forEach(o => { const m = r.mon[o.dataset.muc]; o.value = m && m.sl != null ? m.sl : ''; }); DIRTY = true; C.toast('Đã chép số vào bảng, xem lại rồi bấm Lưu.', 'ok'); });
    else if (el.id === 'mvDcMon' || el.id === 'mvDcDen') { thuDc(); if (el.id === 'mvDcMon') DCF.tu = ''; veDc(); }
    else if ('chon' in d) CHON[d.chon] = el.checked;
  }
  function nhap(e) {
    const el = e.target, d = el.dataset || {};
    if (el.id === 'mvTim') { FORM.tim = el.value; if (el.value) FORM.chiChon = false; return locMon(); }
    if (el.id === 'mvTkTim') { TK.tim = el.value; return locTk(); }
    if (['mvKkDv', 'mvDmPv', 'mvDmChep', 'mvDmNhanh', 'mvThKy'].includes(el.id) || el.classList.contains('o-chu') || el.type === 'file') return;
    if (['lap', 'kk', 'dm', 'ch'].includes(VIEW)) DIRTY = true;
    if (VIEW === 'lap') { const m = el.closest('.mv-mon'); if (m) capNhatMon(m); capNhatGio(); }
    if ('duyet' in d) capNhatNl(d.duyet);
    if ('kq' in d && el.value !== 'du') { const o = K.querySelector(`[data-slnhan="${d.kq}"]`), x = CT.dong.find(y => y.id === Number(d.kq)); if (Number(o.value) >= x.slDuyet - x.chuyen) { o.value = ''; o.placeholder = 'dùng được?'; o.focus(); } }
  }

  async function mo(khung, ctx) {
    C = ctx;
    if (!$('mvCss')) { const st = document.createElement('style'); st.id = 'mvCss'; st.textContent = CSS; document.head.appendChild(st); }
    if (K !== khung) { K = khung; K.addEventListener('click', click); K.addEventListener('change', doi); K.addEventListener('input', nhap); }
    K.innerHTML = '<div class="mv-trong"><div class="big">⏳</div><div>Đang mở Cấp văn phòng phẩm…</div></div>';
    try { LOC = null; await taiDs(); VIEW = 'ds'; CT = null; FORM = null; DCF = null; DIRTY = false; ve(); }
    catch (e) { K.innerHTML = '<div class="mv-trong"><div class="big">📡</div><div>' + esc(tenLoi(e)) + '</div></div>'; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.vpp = {
    mo: mo,
    // cho robot "Chỉ cho tôi" (mod/huongdan.js): quyền để chọn bài hợp với người đang dùng; veDau = đưa về danh sách (đang gõ dở thì hỏi)
    quyen: function () { return (TQ && TQ.quyen) || null; },
    veDau: async function () { if (VIEW !== 'ds') { if (!hoiBo()) return false; await veDsSach(); } return true; },
    dongKhiBack: function () {
      if (VIEW === 'ds') return false;
      if (hoiBo()) { if (VIEW === 'dc' && DCF && DCF.phieuId) VIEC.dcthoi(); else veDsSach(); }
      return true;
    }
  };
})();
