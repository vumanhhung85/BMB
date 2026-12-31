/* ═════════════════════════════════════════════════════════════════════════════
   MODULE PHỤ "HƯỚNG DẪN" (30/12/2026) — nạp qua MODULES_PHU.huongdan của vỏ admin.html.
   1. Nút ❓ trên đầu trang (#btnHuongDan) mở bảng Hướng dẫn: tài liệu PDF, clip YouTube, link của TRANG ĐANG ĐỨNG,
      ô tìm + khung cuộn "Tất cả hướng dẫn", vài dòng "Có gì mới".
      Danh sách là DỮ LIỆU (bảng hd_* trong Worker) do admin / người có HUONGDAN.QUANLY nhập ở Cài đặt → Hướng dẫn & Có gì mới.
      Sửa code KHÔNG phải sửa phần này; chỉ thêm tab mới thì tab đó tự có trong ô chọn trang (lấy từ thanh tab của vỏ).
   2. Ô "Có gì mới": mỗi dòng mới (trong 14 ngày) hiện MỘT LẦN cho mỗi tài khoản trên máy, có nút xem clip.
   3. Robot "Chỉ cho tôi": Thanh toán nội bộ và Cấp văn phòng phẩm (mỗi người chỉ thấy bài hợp quyền). Robot bám NHÃN
      data-hd="tt-…" / "vpp-…" đặt trên nút trong mod/thanhtoan.js, mod/vpp.js, không bám vị trí hay chữ trên nút. Đổi / bỏ nhãn thì
      phải sửa ROBOT bên dưới — bộ thử test/gd-huong-dan.mjs (kho BMB-worker) báo đỏ khi một nhãn robot dùng không còn trong module.
   CSS tiền tố .mhd-*, dùng token màu của vỏ. Không gọi mạng ngoài trừ khung nhúng youtube-nocookie khi người dùng bấm xem clip.
   ═════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, DL = null, DANG_TAI = null, LOP = null, Q_TAT = '';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const dmy = v => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const homNay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const ICO = { pdf: '📄', video: '▶️', link: '🔗' };

  /* ───────── ROBOT "CHỈ CHO TÔI" — Thanh toán nội bộ, Cấp văn phòng phẩm ─────────
     Mỗi bước: [bộ chọn (nhiều cái cách nhau dấu phẩy, theo thứ tự ưu tiên), lời nói, chỉXem]. Bộ chọn CHỈ dùng nhãn data-hd / data-kieumua / data-tab.
     chỉXem = 1: khối để đọc / bấm nhiều lần (bảng, ô cộng trừ), không tự nhảy bước khi bấm trong đó.
     khi(q): chỉ hiện bài cho người có quyền phù hợp (q lấy từ window.BMB_MOD[<tab>].quyen()). */
  const ROBOT = {
    thanhtoan: [
      { k: 'lap', t: '🧾 Lập đề nghị thanh toán', s: [
        ['[data-hd="tt-lap"]', 'Bấm «➕ Lập đề nghị».'],
        ['[data-hd="tt-kieu"]', 'Chọn kiểu: mua lẻ (bạn đã trả tiền), mua từ nhà cung cấp và đã trả, hoặc mua từ nhà cung cấp còn nợ.'],
        ['[data-hd="tt-chung"]', 'Chọn chi nhánh (nếu có ô chọn) và ghi nội dung chung. Chỉ tích «Chi gấp» khi thật cần, vì phiếu gấp phải qua Tổng Giám đốc.'],
        ['[data-hd="tt-tk"]', 'Điền tài khoản nhận tiền. Mua từ nhà cung cấp còn nợ thì đây là tài khoản của nhà cung cấp. Lần sau app tự điền lại.'],
        ['[data-hd="tt-ct"]', 'Bấm «📄 Chọn PDF / ảnh» hoặc «📷 Chụp» để kẹp hoá đơn, chứng từ.'],
        ['[data-hd="tt-luong"]', 'Ở mỗi dòng, chọn «🔧 Dịch vụ» (công sửa, phí) hoặc «📦 Hàng nhập kho» (bia, nước, vật tư vào kho chi nhánh).'],
        ['[data-hd="tt-dong"]', 'Ghi nội dung và số tiền của dòng. Có nhà cung cấp thì gõ tên để chọn.'],
        ['[data-hd="tt-them-dong"]', 'Nhiều món thì bấm «➕ Thêm dòng», mỗi món một dòng. Không cần thêm thì bấm Tiếp.'],
        ['[data-hd="tt-gui"]', 'Xem lại tổng tiền rồi bấm «📤 Lưu và gửi duyệt». Chưa đủ giấy tờ thì bấm «💾 Lưu nháp» bên cạnh.']] },
      { k: 'ung', t: '💰 Xin tạm ứng', s: [
        ['[data-hd="tt-lap"]', 'Bấm «➕ Lập đề nghị».'],
        ['[data-kieumua="ung"]', 'Chọn «💰 Xin tạm ứng» (chưa mua, nhận tiền trước).'],
        ['[data-hd="tt-chung"]', 'Chọn chi nhánh (nếu có ô chọn) và ghi nội dung chung.'],
        ['[data-hd="tt-dong"]', 'Ghi ứng để làm gì và số tiền xin ứng. Nhiều khoản thì bấm «➕ Thêm dòng».'],
        ['[data-hd="tt-tk"]', 'Điền tài khoản nhận tiền ứng.'],
        ['[data-hd="tt-gui"]', 'Bấm «📤 Lưu và gửi duyệt». Mua xong nhớ lập thanh toán để trừ tiền đã ứng (mục «➖ Trừ tiền đã ứng» của robot).']] },
      { k: 'tru', t: '➖ Trừ tiền đã ứng', s: [
        ['[data-hd="tt-lap"]', 'Mua xong thì bấm «➕ Lập đề nghị» như thường.'],
        ['[data-kieumua="le"],[data-kieumua="tra"]', 'Chọn kiểu mua bạn đã trả tiền.'],
        ['[data-hd="tt-tru-ung"]', 'Ô «➖ Quyết toán tiền đã tạm ứng» hiện các khoản bạn đang giữ. Tích đúng khoản cần trừ. Phiếu không liên quan tới tiền ứng thì để trống.'],
        ['[data-hd="tt-ct"]', 'Kẹp hoá đơn, chứng từ của khoản đã mua.'],
        ['[data-hd="tt-dong"]', 'Ghi nội dung và số tiền đã chi thật.'],
        ['[data-hd="tt-gui"]', 'Bấm «📤 Lưu và gửi duyệt». Còn dư tiền ứng thì phiếu sẽ hiện tài khoản công ty và mã QR để chuyển lại.']] }
    ],
    vpp: [
      // Chi nhánh, trưởng bộ phận
      { k: 'vdk', t: '🛒 Đăng ký văn phòng phẩm', khi: q => q.lap, s: [
        ['[data-hd="vpp-moi"]', 'Bấm «🛒 Đăng ký văn phòng phẩm».'],
        ['[data-hd="vpp-dau"]', 'Kiểm đúng chi nhánh / bộ phận và loại đăng ký. Ngoài kỳ thì chỉ lập được «Phát sinh đột xuất» và phải ghi lý do.', 1],
        ['[data-hd="vpp-ton"]', 'Đếm số còn lại của món định xin, ghi vào ô «Tồn thực tế». Món nào xin cũng phải ghi tồn.', 1],
        ['[data-hd="vpp-sl"]', 'Bấm ＋ hoặc gõ số cần xin. Vượt định mức thì phải ghi lý do ở ô ghi chú của món đó.', 1],
        ['[data-hd="vpp-gui"]', 'Chọn xong các món thì bấm «📨 Gửi duyệt». Chưa xong thì bấm «💾 Lưu nháp» (nháp chưa gửi đi).']] },
      // Nhân viên văn phòng (không giữ tồn)
      { k: 'vnv', t: '🛒 Đăng ký văn phòng phẩm', khi: q => q.dangKy && !q.lap, s: [
        ['[data-hd="vpp-moi"]', 'Bấm «🛒 Đăng ký văn phòng phẩm».'],
        ['[data-hd="vpp-dau"]', 'Kiểm loại đăng ký. Ngoài kỳ thì chỉ lập được «Phát sinh đột xuất» và phải ghi lý do.', 1],
        ['[data-hd="vpp-sl"]', 'Bấm ＋ hoặc gõ số cần xin. Vượt định mức thì phải ghi lý do. Tồn kho do trưởng bộ phận đếm.', 1],
        ['[data-hd="vpp-gui"]', 'Chọn xong thì bấm «📨 Gửi duyệt». Trưởng bộ phận sẽ nhận được.']] },
      { k: 'vduyet', t: '✅ Duyệt phiếu', khi: q => q.duyet && !q.nhanSu, s: [
        ['[data-hd="vpp-viec"]', 'Bấm «Việc của tôi» để thấy phiếu đang chờ bạn.'],
        ['[data-hd="vpp-the-cho_duyet"]', 'Bấm vào phiếu cần duyệt. Không thấy phiếu nào là chưa có phiếu chờ bạn.'],
        ['[data-hd="vpp-mon"]', 'Xem tồn và định mức, cần thì sửa «Số duyệt». Trưởng bộ phận nhập «Tồn thực tế». Món khung vàng phải chọn «Đồng ý riêng» hoặc «Không đồng ý».', 1],
        ['[data-hd="vpp-duyet1"]', 'Bấm nút này để duyệt và chuyển Nhân sự. Chưa đạt thì ghi lý do rồi bấm «↩️ Trả về người lập».']] },
      { k: 'vnhan', t: '🏁 Nhận hàng', khi: q => q.lap || q.dangKy, s: [
        ['[data-hd="vpp-viec"]', 'Bấm «Việc của tôi».'],
        ['[data-hd="vpp-the-da_dat"],[data-hd="vpp-dc-the"]', 'Bấm vào phiếu «Đang giao, chờ nhận hàng». Có thẻ 🔁 (hàng chuyển từ nơi khác) thì ghi số thực nhận rồi bấm «🏁 Đã nhận» ngay trên thẻ.'],
        ['[data-hd="vpp-mon"]', 'Đếm hàng. Đủ thì để nguyên. Thiếu, sai, hỏng: chọn «Kết quả», ghi số dùng được và ghi chú.', 1],
        ['[data-hd="vpp-anh"]', 'Thiếu, sai, hỏng thì bấm «📷 Thêm ảnh» trước khi xác nhận. Đủ hàng thì bỏ qua.', 1],
        ['[data-hd="vpp-nhan"]', 'Bấm «🏁 Xác nhận đã nhận hàng». Tồn kho tự cộng.']] },
      { k: 'vkk', t: '📋 Kiểm kê tồn kho', khi: q => q.lap, s: [
        ['[data-hd="vpp-kk"]', 'Bấm «📋 Kiểm kê tồn kho».'],
        ['[data-hd="vpp-kk-o"]', 'Đếm và ghi số còn lại vào ô bên phải từng món. Mỗi tháng một lần, món chưa đếm để trống.', 1],
        ['[data-hd="vpp-kk-luu"]', 'Ghi xong kéo xuống cuối, bấm «💾 Lưu kiểm kê».']] },
      // Phòng Nhân sự
      { k: 'vns', t: '📥 Tiếp nhận, duyệt', khi: q => q.nhanSu, s: [
        ['[data-hd="vpp-viec"]', 'Bấm «Việc của tôi».'],
        ['[data-hd="vpp-the-cho_ns"]', 'Bấm vào phiếu chờ Nhân sự. Không thấy phiếu nào là chưa có phiếu chờ bạn.'],
        ['[data-hd="vpp-mon"]', 'Xem tồn, định mức, sửa «Số duyệt» nếu cần. Món khung vàng phải chọn «Đồng ý riêng» hoặc «Không đồng ý».', 1],
        ['[data-hd="vpp-nsduyet"],[data-hd="vpp-duyet1"]', 'Bấm nút này để duyệt. Chưa đạt thì ghi lý do rồi bấm «↩️ Trả về người lập».']] },
      { k: 'vdc', t: '🔁 Lấy hàng nơi còn dư', khi: q => q.nhanSu, s: [
        ['[data-hd="vpp-viec"]', 'Bấm «Việc của tôi».'],
        ['[data-hd="vpp-the-da_duyet"]', 'Bấm vào phiếu «Đã duyệt, chờ điều chuyển / mua». Không thấy phiếu nào là chưa có phiếu chờ bạn.'],
        ['[data-hd="vpp-dctu"]', 'Ở món cần cấp, bấm «🔁 Lấy từ đơn vị khác».'],
        ['[data-hd="vpp-dc-form"]', 'Chọn nơi lấy (chỉ hiện nơi còn tồn) và số lượng.', 1],
        ['[data-hd="vpp-dcluu"]', 'Bấm «🔁 Tạo điều chuyển». Nơi nhận xác nhận thì tồn hai bên mới đổi.']] },
      { k: 'vmua', t: '🚚 Mua và giao', khi: q => q.nhanSu, s: [
        ['[data-hd="vpp-viec"]', 'Bấm «Việc của tôi».'],
        ['[data-hd="vpp-the-da_duyet"]', 'Bấm vào phiếu «Đã duyệt, chờ điều chuyển / mua». Không thấy phiếu nào là chưa có phiếu chờ bạn.'],
        ['[data-hd="vpp-mon"]', 'Số «Mua mới» là phần cần mua. Món không có chữ này thì mua đúng số duyệt.', 1],
        ['[data-hd="vpp-dat"]', 'Mua xong hoặc bắt đầu giao: chọn ngày giao dự kiến rồi bấm «🚚 Đã mua / bắt đầu giao».']] },
      { k: 'vth', t: '📊 Tổng hợp, xuất Excel', khi: q => q.nhanSu || q.xem, s: [
        ['[data-hd="vpp-th"]', 'Bấm «📊 Tổng hợp & mua».'],
        ['[data-hd="vpp-th-bang"]', 'Chọn kỳ ở trên. Bảng cộng từng món của cả chuỗi và số cần mua.', 1],
        ['[data-hd="vpp-excel"]', 'Bấm «📥 Xuất Excel».']] },
      { k: 'vdm', t: '🎯 Đặt định mức', khi: q => q.nhanSu, s: [
        ['[data-hd="vpp-dm"]', 'Bấm «🎯 Định mức».'],
        ['[data-hd="vpp-dm-pv"]', 'Chọn định mức của ai: mức chung, hoặc một chi nhánh, bộ phận, nhân viên.', 1],
        ['[data-hd="vpp-dm-o"]', 'Ghi số tối đa mỗi kỳ cho từng món. Để trống: mức chung là không giới hạn, mức riêng là theo mức chung. Số 0 là không cấp.', 1],
        ['[data-hd="vpp-dm-luu"]', 'Bấm «💾 Lưu định mức».']] },
      { k: 'vky', t: '⚙️ Mở kỳ, mở cho chi nhánh', khi: q => q.nhanSu, s: [
        ['[data-hd="vpp-ch"]', 'Bấm «⚙️ Kỳ, danh mục, cài đặt».'],
        ['[data-hd="vpp-ky"]', 'Muốn mở sớm hay gia hạn: sửa ngày của kỳ rồi bấm «🟢 Mở theo ngày này».', 1],
        ['[data-hd="vpp-bat"]', 'Tích ô này để chi nhánh và bộ phận bắt đầu dùng.', 1],
        ['[data-hd="vpp-cailuu"]', 'Bấm «💾 Lưu cài đặt».']] }
    ]
  };
  /** Các bài robot của trang k hợp với người đang dùng (null nếu không có). */
  function baiRobot(k) {
    if (!ROBOT[k]) return null;
    const mod = window.BMB_MOD && window.BMB_MOD[k], q = mod && mod.quyen && mod.quyen(), ds = ROBOT[k].filter(r => !r.khi || (q && r.khi(q)));
    return ds.length ? ds : null;
  }

  /* ───────── CSS ───────── */
  function napCss() {
    if ($('mhdCss')) return;
    const st = document.createElement('style'); st.id = 'mhdCss';
    st.textContent = `
.mhd-lop{position:fixed;inset:0;z-index:1900;background:var(--overlay,rgba(15,10,30,.55));display:flex;justify-content:flex-end;align-items:stretch;animation:mhdMo .16s both}
@keyframes mhdMo{from{opacity:0}to{opacity:1}}
.mhd-tam{background:var(--bg);color:var(--txt);width:min(440px,100vw);height:100%;overflow:auto;box-shadow:var(--shadow);display:flex;flex-direction:column}
@media(max-width:700px){.mhd-lop{align-items:flex-end}.mhd-tam{width:100vw;height:auto;max-height:90vh;border-radius:20px 20px 0 0}}
.mhd-dau{position:sticky;top:0;z-index:2;background:var(--bg);display:flex;align-items:center;gap:10px;padding:14px 16px 10px;border-bottom:1px solid var(--line)}
.mhd-dau h3{margin:0;font-size:18px}.mhd-dau small{display:block;color:var(--txt-mute);font-size:12.5px;margin-top:2px}
.mhd-x{margin-left:auto;border:0;background:var(--surface2,var(--sel));color:var(--txt);width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer;flex:0 0 34px}
.mhd-than{padding:12px 16px 22px;min-width:0}
.mhd-than h4{margin:16px 0 8px;font-size:14px;color:var(--txt-mute);text-transform:uppercase;letter-spacing:.03em}
.mhd-than h4:first-child{margin-top:4px}
.mhd-muc{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:14px;padding:10px 12px;margin-bottom:8px;cursor:pointer;font:inherit;min-width:0}
.mhd-muc:hover{border-color:var(--pri)}.mhd-muc .ic{font-size:20px;line-height:1.2;flex:0 0 auto}
.mhd-muc b{display:block;font-size:14.5px;overflow-wrap:anywhere}.mhd-muc small{display:block;color:var(--txt-mute);font-size:12.5px;margin-top:2px;overflow-wrap:anywhere}
.mhd-trong{color:var(--txt-mute);font-size:13.5px;padding:10px 12px;border:1px dashed var(--line);border-radius:12px}
.mhd-tim{width:100%;box-sizing:border-box;border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:12px;padding:9px 12px;font:inherit;margin-bottom:8px}
.mhd-cuon{max-height:44vh;overflow:auto;padding-right:2px;border-radius:12px}
.mhd-nhom{font-size:12.5px;font-weight:700;color:var(--pri);margin:8px 2px 6px}
.mhd-moi{border-left:3px solid var(--acc,#ffd23f);padding:6px 10px;margin-bottom:8px;background:var(--surface2,transparent);border-radius:0 10px 10px 0;font-size:13.5px}
.mhd-moi small{color:var(--txt-mute)}.mhd-moi button{margin-top:4px}
.mhd-robot{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mhd-robot button{border:1.5px solid var(--line);background:var(--surface);color:var(--txt);border-radius:14px;padding:12px 10px;text-align:left;font:700 14px/1.3 inherit;font-family:inherit;cursor:pointer}
.mhd-robot button:last-child:nth-child(odd){grid-column:1/-1}
.mhd-rb-dau{display:flex;align-items:center;gap:10px;margin:4px 0 8px}.mhd-rb-dau img{width:44px;height:44px;border-radius:50%;background:#f3ecfc;box-shadow:0 0 0 2px #FFD21F}
.mhd-buoc ol{margin:8px 0 12px;padding-left:22px;font-size:14px;line-height:1.5}.mhd-hang{display:flex;gap:8px;flex-wrap:wrap}
.mhd-clip{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin:6px 0 10px}.mhd-clip iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.mhd-chan{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--line);margin-top:14px}
.mhd-sang{outline:4px solid #FF8A00 !important;outline-offset:3px;border-radius:10px;animation:mhdNhay .7s ease-in-out infinite alternate}
@keyframes mhdNhay{to{outline-color:#FFD21F}}
#mhdTip{position:fixed;z-index:2100;left:12px;right:12px;max-width:480px;margin:0 auto;background:#24123A;color:#fff;font:700 14px/1.45 system-ui,sans-serif;padding:11px 14px;border-radius:14px;text-align:center;box-shadow:0 8px 28px rgba(0,0,0,.3)}
#mhdTip .nho{font-weight:500;font-size:12.5px;opacity:.85;margin-top:4px}
#mhdTip button{margin:8px 4px 0;border:0;border-radius:99px;padding:7px 16px;background:#FFD21F;color:#24123A;font:800 13px system-ui,sans-serif;cursor:pointer}
#mhdTip button.phu{background:rgba(255,255,255,.16);color:#fff}
#mhdMoiThe{position:fixed;z-index:165;left:50%;transform:translateX(-50%);bottom:calc(104px + env(safe-area-inset-bottom,0px));width:min(440px,calc(100vw - 24px));box-sizing:border-box;
  background:var(--bg);color:var(--txt);border:1px solid var(--line);border-left:4px solid var(--acc,#ffd23f);border-radius:16px;box-shadow:var(--shadow);padding:12px 14px}
@media(min-width:900px){#mhdMoiThe{bottom:24px;left:auto;right:24px;transform:none}}
#mhdMoiThe b{display:block;font-size:14px}#mhdMoiThe p{margin:4px 0 8px;font-size:13.5px;overflow-wrap:anywhere}#mhdMoiThe .mhd-hang .btn{flex:0 0 auto}
.mhd-cham{position:absolute;top:3px;right:3px;width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px var(--hdr,#fff)}
/* quản lý */
.mhd-ql{max-width:860px}.mhd-ql .mhd-seg{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
.mhd-seg button{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:7px 14px;font:inherit;cursor:pointer}
.mhd-seg button.on{background:var(--pri);border-color:var(--pri);color:var(--on-pri,#fff)}
.mhd-form{border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:12px;background:var(--surface)}
.mhd-form label{display:block;font-size:13px;font-weight:600;margin-bottom:10px}
.mhd-form input[type=text],.mhd-form input[type=url],.mhd-form input[type=date],.mhd-form input[type=number],.mhd-form textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:10px;padding:8px 10px;font:inherit;font-weight:400}
.mhd-hai{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:560px){.mhd-hai{grid-template-columns:1fr}}
.mhd-chips{display:flex;flex-wrap:wrap;gap:6px;max-height:150px;overflow:auto;padding:2px;margin-top:6px}
.mhd-chip{border:1px solid var(--line);background:var(--surface);color:var(--txt);border-radius:999px;padding:5px 11px;font:inherit;font-size:12.5px;cursor:pointer}
.mhd-chip.on{background:var(--sel);border-color:var(--pri);font-weight:700}
.mhd-hang-ql{display:flex;gap:10px;align-items:flex-start;border-bottom:1px solid var(--line);padding:9px 2px;min-width:0}
.mhd-hang-ql .nd{flex:1;min-width:0}.mhd-hang-ql b{overflow-wrap:anywhere}.mhd-hang-ql small{display:block;color:var(--txt-mute);font-size:12.5px;overflow-wrap:anywhere}
.mhd-an{font-size:11px;background:var(--warn-bg,#fef3c7);color:var(--warn,#92400e);border-radius:6px;padding:1px 6px;margin-left:6px;font-weight:700}
.mhd-nho{font-size:12.5px;color:var(--txt-mute);font-weight:400}`;
    document.head.appendChild(st);
  }

  /* ───────── trang & tab ───────── */
  /** Mọi trang có thể gắn hướng dẫn: tab của vỏ + các mục Cài đặt (cd:…). Lấy từ DOM nên tab mới tự có. */
  function dsTrang() {
    const ds = [], co = new Set();
    document.querySelectorAll('.tabs .tab[data-t]').forEach(b => {
      const k = b.dataset.t; if (!k || k === 'caidat' || co.has(k)) return; co.add(k);
      const nv = document.querySelector('#sideNav [data-go="' + k + '"] span');
      ds.push({ k, ten: ((nv && nv.textContent) || (b.querySelector('.tl') || b).textContent || k).trim() });
    });
    document.querySelectorAll('#sideNav [data-go^="cd:"]').forEach(b => {
      const k = b.dataset.go; if (co.has(k)) return; co.add(k);
      ds.push({ k, ten: 'Cài đặt · ' + ((b.querySelector('span') || b).textContent || k).trim() });
    });
    return ds;
  }
  const tenTrang = k => { if (!k) return 'Mọi trang'; const t = dsTrang().find(x => x.k === k); return t ? t.ten : k; };
  /** Người này có vào được trang k không (để không hiện tài liệu của trang họ không có). */
  function thayTrang(k) {
    const s = C && C.phien(); if (!s) return false;
    if (k.startsWith('cd:')) return k === 'cd:canhan' || s.role === 'admin';
    const b = document.querySelector('.tabs .tab[data-t="' + k + '"]');
    return !!b && b.style.display !== 'none';
  }
  const thayMuc = m => !m.tab.length || m.tab.some(thayTrang);

  /* ───────── dữ liệu ───────── */
  async function tai(tatCa) {
    const j = await C.api({ action: 'hd_ds', tatCa: !!tatCa }, { nen: true });
    if (!j || !j.ok) throw new Error((j && j.error) || 'LOI');
    if (!tatCa) DL = j;
    return j;
  }
  const khoaXem = () => 'bmb2_hd_moi_' + ((C.phien() || {}).user || '');
  const daXem = () => { try { return Number(localStorage.getItem(khoaXem())) || 0; } catch (e) { return 0; } };
  const ghiXem = id => { try { if (id > daXem()) localStorage.setItem(khoaXem(), String(id)); } catch (e) {} capNhatCham(); };
  const moiThay = () => (DL ? DL.moi : []).filter(m => !m.tab.length || m.tab.some(thayTrang));
  function capNhatCham() {
    const nut = $('btnHuongDan'); if (!nut) return;
    const co = moiThay().some(m => m.id > daXem());
    let c = nut.querySelector('.mhd-cham');
    if (co && !c) { c = document.createElement('span'); c.className = 'mhd-cham'; c.setAttribute('aria-hidden', 'true'); nut.appendChild(c); }
    if (!co && c) c.remove();
    nut.title = co ? 'Hướng dẫn · có tin mới' : 'Hướng dẫn';
  }

  /** Vỏ gọi một lần sau khi vào app: tải danh sách, chấm đỏ trên nút ❓, hiện ô "Có gì mới" nếu có dòng mới chưa xem. */
  async function khoiDong(ctx) {
    C = ctx; napCss();
    try { await tai(); } catch (e) { return; }
    capNhatCham();
    hienTheMoi();
  }
  function hienTheMoi() {
    const cu = $('mhdMoiThe'); if (cu) cu.remove();
    if (!C || !C.phien()) return;
    const xem = daXem(), han = new Date(Date.now() - 14 * 864e5 + 7 * 3600e3).toISOString().slice(0, 10);
    const m = moiThay().find(x => x.id > xem && x.ngay >= han);
    if (!m) return;
    const d = document.createElement('div'); d.id = 'mhdMoiThe'; d.setAttribute('role', 'status');
    d.innerHTML = `<b>✨ Có gì mới · ${esc(dmy(m.ngay))}</b><p>${esc(m.tomTat)}</p><div class="mhd-hang">
      ${m.linkClip ? '<button type="button" class="btn btn-y btn-sm" data-a="clip">▶ Xem clip</button>' : ''}
      <button type="button" class="btn btn-ghost btn-sm" data-a="hd">❓ Hướng dẫn</button>
      <button type="button" class="btn btn-ghost btn-sm" data-a="ok">Đã xem</button></div>`;
    d.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      const maxId = Math.max(...moiThay().map(x => x.id)); ghiXem(maxId); d.remove();
      if (a.dataset.a === 'clip') moClip(m.linkClip, m.maClip, m.tomTat);
      if (a.dataset.a === 'hd') mo(C);
    };
    document.body.appendChild(d);
  }

  /* ───────── bảng Hướng dẫn ───────── */
  function dongLop() { if (!LOP) return false; LOP.remove(); LOP = null; C.dongModalCoBack(); return true; }
  function moLop(html) {
    if (LOP) { LOP.querySelector('.mhd-tam').innerHTML = html; return LOP; }
    LOP = document.createElement('div'); LOP.className = 'mhd-lop'; LOP.setAttribute('role', 'dialog'); LOP.setAttribute('aria-modal', 'true');
    LOP.innerHTML = '<div class="mhd-tam">' + html + '</div>';
    LOP.addEventListener('click', e => { if (e.target === LOP) dongLop(); });
    document.body.appendChild(LOP); C.moModalCoBack();
    return LOP;
  }
  function mucHtml(m) {
    const ph = m.loai === 'pdf' ? 'Tài liệu PDF' : m.loai === 'video' ? 'Clip hướng dẫn' : 'Mở link';
    return `<button type="button" class="mhd-muc" data-mo="${m.id}"><span class="ic">${ICO[m.loai] || '📄'}</span><span style="min-width:0"><b>${esc(m.tieuDe)}</b><small>${esc(m.moTa || ph)}</small></span></button>`;
  }
  function veTatCa(o) {
    const q = khongDau(Q_TAT), ds = DL.taiLieu.filter(thayMuc).filter(m => !q || khongDau(m.tieuDe + ' ' + m.moTa + ' ' + m.tab.map(tenTrang).join(' ')).includes(q));
    if (!ds.length) { o.innerHTML = '<div class="mhd-trong">' + (q ? 'Không thấy hướng dẫn nào khớp.' : 'Chưa có hướng dẫn nào.') + '</div>'; return; }
    const nhom = {};
    ds.forEach(m => { const k = m.tab.length ? tenTrang(m.tab.find(thayTrang) || m.tab[0]) : 'Dùng chung'; (nhom[k] = nhom[k] || []).push(m); });
    o.innerHTML = Object.keys(nhom).sort((a, b) => a === 'Dùng chung' ? -1 : b === 'Dùng chung' ? 1 : a.localeCompare(b, 'vi')).map(k => '<div class="mhd-nhom">' + esc(k) + '</div>' + nhom[k].map(mucHtml).join('')).join('');
  }
  /** Mở bảng Hướng dẫn cho trang đang đứng. */
  async function mo(ctx) {
    C = ctx; napCss(); dungRobot();
    moLop('<div class="mhd-than"><div class="mhd-trong">⏳ Đang mở hướng dẫn…</div></div>');
    try { await tai(); } catch (e) {
      if (!LOP) return;
      LOP.querySelector('.mhd-tam').innerHTML = dauHtml('') + '<div class="mhd-than"><div class="mhd-trong">📡 Chưa tải được hướng dẫn. Kiểm tra mạng rồi thử lại.</div></div>';
      return;
    }
    if (LOP) veBang();
  }
  const dauHtml = trang => `<div class="mhd-dau"><div><h3>❓ Hướng dẫn</h3>${trang ? '<small>Trang: ' + esc(trang) + '</small>' : ''}</div><button type="button" class="mhd-x" data-a="dong" aria-label="Đóng">✕</button></div>`;
  function veBang() {
    const k = C.trangHien(), ten = tenTrang(k);
    const cuaTrang = DL.taiLieu.filter(m => m.tab.includes(k));
    const chung = DL.taiLieu.filter(m => !m.tab.length);
    const robot = thayTrang(k) ? baiRobot(k) : null;
    const moi = moiThay().slice(0, 4);
    const html = dauHtml(ten) + `<div class="mhd-than">
      <h4>Cho trang này</h4>${cuaTrang.length ? cuaTrang.map(mucHtml).join('') : '<div class="mhd-trong">Chưa có tài liệu riêng cho trang ' + esc(ten) + '.' + (DL.quanLy ? ' Bấm «✏️ Quản lý hướng dẫn» ở cuối bảng để thêm.' : '') + '</div>'}
      ${robot ? `<h4>🤖 Chỉ cho tôi</h4><div class="mhd-rb-dau"><img src="mod/tro-giup-dau.webp" alt=""><div class="mhd-nho">Chọn việc, robot sẽ làm sáng từng nút trên màn hình.</div></div><div class="mhd-robot">${robot.map(r => `<button type="button" data-rb="${r.k}">${esc(r.t)}</button>`).join('')}</div>` : ''}
      ${chung.length ? '<h4>Dùng chung</h4>' + chung.map(mucHtml).join('') : ''}
      ${moi.length ? '<h4>✨ Có gì mới</h4>' + moi.map(m => `<div class="mhd-moi"><small>${esc(dmy(m.ngay))}${m.phienBan ? ' · bản ' + esc(m.phienBan) : ''}</small><div>${esc(m.tomTat)}</div>${m.linkClip ? `<button type="button" class="btn btn-ghost btn-sm" data-moi="${m.id}">▶ Xem clip</button>` : ''}</div>`).join('') : ''}
      <h4>📚 Tất cả hướng dẫn</h4><input type="search" class="mhd-tim" id="mhdTim" placeholder="Gõ để tìm tài liệu, clip…" value="${esc(Q_TAT)}" aria-label="Tìm hướng dẫn"><div class="mhd-cuon" id="mhdTat"></div>
      <div class="mhd-chan"><span class="mhd-nho">Tài liệu do phòng phụ trách cập nhật.</span>${DL.quanLy ? '<button type="button" class="btn btn-ghost btn-sm" data-a="ql">✏️ Quản lý hướng dẫn</button>' : ''}</div></div>`;
    const l = moLop(html);
    veTatCa($('mhdTat'));
    $('mhdTim').oninput = e => { Q_TAT = e.target.value; veTatCa($('mhdTat')); };
    l.onclick = e => {
      if (e.target === l) return dongLop();
      const a = e.target.closest('[data-a],[data-mo],[data-rb],[data-moi]'); if (!a) return;
      if (a.dataset.a === 'dong') return dongLop();
      if (a.dataset.a === 'ql') return moQuanLyLop();
      if (a.dataset.mo) return moMuc(DL.taiLieu.find(m => String(m.id) === a.dataset.mo));
      if (a.dataset.moi) { const m = DL.moi.find(x => String(x.id) === a.dataset.moi); if (m) moClip(m.linkClip, m.maClip, m.tomTat); return; }
      if (a.dataset.rb) return moRobot(robot.find(r => r.k === a.dataset.rb));
    };
    const maxId = Math.max(0, ...moiThay().map(x => x.id)); if (maxId) ghiXem(maxId);   // đã mở bảng = đã thấy các dòng mới
    const the = $('mhdMoiThe'); if (the) the.remove();
  }
  function moMuc(m) {
    if (!m) return;
    if (m.loai === 'video' && m.maClip) return moClip(m.link, m.maClip, m.tieuDe);
    if (!m.link) return C.toast('Mục này chưa có file.', 'bad');
    const w = window.open(m.link, '_blank', 'noopener');
    if (!w) location.href = m.link;   // trình duyệt chặn cửa sổ mới (app WebView) → mở ngay trong trang
  }
  /** Xem clip YouTube ngay trong app (khung youtube-nocookie). Không phải YouTube → mở link. */
  function moClip(link, ma, tieuDe) {
    if (!ma) { if (link) window.open(link, '_blank', 'noopener'); return; }
    moLop(dauHtml('') + `<div class="mhd-than"><h4>▶️ ${esc(tieuDe || 'Clip hướng dẫn')}</h4><div class="mhd-clip"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ma)}?rel=0&modestbranding=1&playsinline=1" title="Clip hướng dẫn" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="mhd-hang"><button type="button" class="btn btn-ghost btn-sm" data-a="lai">← Danh sách hướng dẫn</button><a class="btn btn-ghost btn-sm" href="${esc(link)}" target="_blank" rel="noopener">Mở trên YouTube</a></div></div>`);
    LOP.onclick = e => {
      if (e.target === LOP) return dongLop();
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'dong') return dongLop();
      if (a.dataset.a === 'lai') return DL ? veBang() : dongLop();
    };
  }

  /* ───────── robot "Chỉ cho tôi" ───────── */
  let RB = null, RB_K = 0, SANG = null, HEN = 0, TIP = null;
  function moRobot(r) {
    if (!r) return;
    moLop(dauHtml(tenTrang(C.trangHien())) + `<div class="mhd-than mhd-buoc"><div class="mhd-rb-dau"><img src="mod/tro-giup-dau.webp" alt=""><div><b>${esc(r.t)}</b><div class="mhd-nho">Làm theo các bước sau</div></div></div>
      <ol>${r.s.map(x => '<li>' + esc(x[1]) + '</li>').join('')}</ol>
      <div class="mhd-hang"><button type="button" class="btn btn-ghost" data-a="lai">← Quay lại</button><button type="button" class="btn btn-y" data-a="chi">👉 Chỉ cho tôi</button></div></div>`);
    LOP.onclick = e => {
      if (e.target === LOP) return dongLop();
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'dong') return dongLop();
      if (a.dataset.a === 'lai') return veBang();
      if (a.dataset.a === 'chi') { dongLop(); batDauRobot(r); }
    };
  }
  const hienRo = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  function tim(sels) {
    for (const s of sels.split(',')) { const ds = document.querySelectorAll(s.trim()); for (const el of ds) if (hienRo(el)) return el; }
    return null;
  }
  function tatSang() { if (SANG) SANG.classList.remove('mhd-sang'); SANG = null; }
  function dungRobot() { tatSang(); RB = null; clearTimeout(HEN); if (TIP) { TIP.remove(); TIP = null; } }
  async function batDauRobot(r) {
    dungRobot();
    const k = C.trangHien(), dich = Object.keys(ROBOT).find(x => ROBOT[x].includes(r)), mod = window.BMB_MOD && window.BMB_MOD[dich];
    let dau = 0;
    if (dich && k !== dich) C.diToi(dich);
    else if (mod && mod.veDau && !tim(r.s[0][0]) && !(await mod.veDau())) dau = Math.max(0, r.s.findIndex(x => tim(x[0])));   // đang gõ dở mà không muốn bỏ: chỉ tiếp từ chỗ đang đứng
    RB = r; RB_K = dau; buoc();
  }
  async function buoc() {
    tatSang(); clearTimeout(HEN);
    if (!RB || RB_K >= RB.s.length) return dungRobot();
    const r = RB, i = RB_K, n = r.s.length, [sel, loi] = r.s[i];
    // chờ phần tử hiện ra (bảng lập phiếu mở chậm, ô trừ tạm ứng tải sau) — tối đa 5 giây
    if (TIP) TIP.style.display = 'none';   // đang chờ thì không để lời của bước trước đứng trên màn hình
    let el = null; const t0 = Date.now();
    while (RB === r && RB_K === i && !(el = tim(sel)) && Date.now() - t0 < 5000) await new Promise(ok => setTimeout(ok, 150));
    if (RB !== r || RB_K !== i) return;
    if (!TIP) { TIP = document.createElement('div'); TIP.id = 'mhdTip'; TIP.setAttribute('role', 'status'); document.body.appendChild(TIP); }
    TIP.innerHTML = '<div></div>' + (el ? '' : '<div class="nho">Chưa thấy chỗ này trên màn hình. Có thể bạn chưa mở bước trước, hoặc tài khoản của bạn không có phần này.</div>') +
      `<button type="button" data-a="tiep">${i < n - 1 ? 'Tiếp ▸ (' + (i + 1) + '/' + n + ')' : 'Xong ✓'}</button><button type="button" class="phu" data-a="dung">Đóng</button>`;
    TIP.firstChild.textContent = loi; TIP.style.display = '';
    TIP.onclick = e => { const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'dung') return dungRobot(); RB_K++; buoc(); };
    if (el) {
      SANG = el; el.classList.add('mhd-sang');
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      await new Promise(ok => setTimeout(ok, 380));
    }
    if (RB !== r || RB_K !== i || !TIP) return;
    const y = el ? el.getBoundingClientRect() : { top: innerHeight / 2, bottom: innerHeight / 2 };
    let top = y.bottom + 14; if (top + TIP.offsetHeight > innerHeight - 8) top = y.top - TIP.offsetHeight - 14;
    if (top < 8) top = innerHeight - TIP.offsetHeight - 90;   // khối cao hơn màn hình: để lời ở dưới, không che đầu khối
    TIP.style.top = Math.max(8, Math.min(top, innerHeight - TIP.offsetHeight - 8)) + 'px';
  }
  // bấm đúng NÚT đang sáng (hoặc một nút trong khối đang sáng) thì tự sang bước sau; gõ vào ô nhập thì không
  document.addEventListener('click', e => {
    if (!RB || !SANG || !e.target.closest || (TIP && TIP.contains(e.target))) return;
    if (RB.s[RB_K] && RB.s[RB_K][2]) return;   // bước chỉ xem
    const nut = e.target.closest('button,[role="button"],label');
    if (!nut || !SANG.contains(nut) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (nut.tagName === 'LABEL' && !nut.querySelector('input[type=checkbox],input[type=radio]')) return;
    RB_K++; tatSang(); if (TIP) TIP.style.display = 'none';
    clearTimeout(HEN); HEN = setTimeout(buoc, 650);
  }, true);

  /* ───────── QUẢN LÝ (Cài đặt → Hướng dẫn & Có gì mới; người có HUONGDAN.QUANLY mở từ bảng Hướng dẫn) ───────── */
  let QL = null, QL_KHUNG = null, QL_TAB = 'tl', QL_Q = '', QL_SUA = null, QL_MOI_SUA = null;
  function moQuanLyLop() {
    moLop(`<div class="mhd-dau"><div><h3>✏️ Quản lý hướng dẫn</h3><small>Tài liệu, clip và dòng Có gì mới</small></div><button type="button" class="mhd-x" data-a="dong" aria-label="Đóng">✕</button></div><div class="mhd-than" id="mhdQlLop"></div>`);
    LOP.onclick = e => { if (e.target === LOP) return dongLop(); const a = e.target.closest('[data-a="dong"]'); if (a && LOP.contains(a) && !a.closest('#mhdQlLop')) dongLop(); };
    quanLy($('mhdQlLop'), C);
  }
  /** Vẽ phần quản lý vào khung (thẻ Cài đặt của admin, hoặc lớp phủ). */
  async function quanLy(khung, ctx) {
    C = ctx; napCss(); QL_KHUNG = khung; QL_SUA = null; QL_MOI_SUA = null;
    khung.innerHTML = '<div class="mhd-trong">⏳ Đang tải…</div>';
    try { QL = await tai(true); } catch (e) { khung.innerHTML = '<div class="mhd-trong">📡 Chưa tải được. Thử lại sau.</div>'; return; }
    if (!QL.quanLy) { khung.innerHTML = '<div class="mhd-trong">Tài khoản này chưa có quyền quản lý hướng dẫn.</div>'; return; }
    if (!khung._mhd) { khung._mhd = true; khung.addEventListener('click', bamQL); khung.addEventListener('input', goQL); }
    veQL();
  }
  async function taiLaiQL() { QL = await tai(true); try { await tai(); capNhatCham(); } catch (e) {} veQL(); }
  function chipTrang(chon, id) {
    const ds = dsTrang();
    return `<input type="search" class="mhd-tim" data-loc-chip="${id}" placeholder="Gõ tên trang để lọc…" style="margin:6px 0 0" aria-label="Lọc trang">
      <div class="mhd-chips" id="${id}"><button type="button" class="mhd-chip ${chon.length ? '' : 'on'}" data-chip="">🌐 Mọi trang</button>${ds.map(t => `<button type="button" class="mhd-chip ${chon.includes(t.k) ? 'on' : ''}" data-chip="${esc(t.k)}" data-ten="${esc(khongDau(t.ten))}">${esc(t.ten)}</button>`).join('')}</div>`;
  }
  const chipChon = id => [...QL_KHUNG.querySelectorAll('#' + id + ' .mhd-chip.on')].map(b => b.dataset.chip).filter(Boolean);
  function formTL() {
    const m = QL_SUA || {}, loai = m.loai || 'pdf';
    return `<div class="mhd-form" id="mhdFormTL"><b style="display:block;margin-bottom:8px">${m.id ? '✏️ Sửa: ' + esc(m.tieuDe) : '➕ Thêm tài liệu hoặc clip'}</b>
      <label>Tiêu đề *<input type="text" id="mhdTieuDe" maxlength="120" value="${esc(m.tieuDe || '')}" placeholder="vd: Hướng dẫn lập đề nghị thanh toán"></label>
      <div class="mhd-seg" id="mhdLoai">${Object.entries(QL.loai).map(([k, t]) => `<button type="button" data-loai="${k}" class="${k === loai ? 'on' : ''}" ${m.id && (k === 'pdf') !== (loai === 'pdf') ? 'disabled title="Đổi giữa PDF và link: xoá mục rồi thêm mới"' : ''}>${ICO[k]} ${esc(t)}</button>`).join('')}</div>
      <div id="mhdNguon">${nguonHtml(loai, m)}</div>
      <label>Hiện ở trang<span class="mhd-nho"> · không chọn = mọi trang (hướng dẫn chung)</span>${chipTrang(m.tab || [], 'mhdChipTL')}</label>
      <label>Mô tả ngắn<input type="text" id="mhdMoTa" maxlength="300" value="${esc(m.moTa || '')}" placeholder="vd: Dành cho quản lý chi nhánh, 6 trang"></label>
      <div class="mhd-hai"><label>Thứ tự (số nhỏ đứng trước)<input type="number" id="mhdThuTu" min="0" max="9999" value="${esc(m.thuTu || 0)}"></label>
      <label style="display:flex;align-items:center;gap:8px;margin-top:22px"><input type="checkbox" id="mhdAn" ${m.an ? 'checked' : ''}> Tạm ẩn (người dùng chưa thấy)</label></div>
      <div class="mhd-hang"><button type="button" class="btn btn-y" data-q="luuTL">💾 Lưu</button>${m.id ? '<button type="button" class="btn btn-ghost" data-q="huyTL">Bỏ sửa</button>' : ''}</div></div>`;
  }
  function nguonHtml(loai, m) {
    if (loai === 'pdf') return `<label>File PDF ${m.id ? '<span class="mhd-nho">· để trống nếu giữ file cũ (' + esc(m.tenFile || '') + ')</span>' : '*'}<input type="file" id="mhdFile" accept="application/pdf,.pdf" style="display:block;margin-top:6px"><span class="mhd-nho">Tối đa 15 MB. Người dùng mở bằng link riêng, không công khai.</span></label>`;
    return `<label>${loai === 'video' ? 'Link clip YouTube *' : 'Link *'}<input type="url" id="mhdLink" maxlength="500" value="${esc(m.linkGoc || '')}" placeholder="${loai === 'video' ? 'https://youtu.be/… (để chế độ Không công khai)' : 'https://…'}"></label>${loai === 'video' ? '<span class="mhd-nho" style="display:block;margin:-6px 0 10px">Clip xem ngay trong app. Có thể dùng chung link clip đã đưa vào khoá học Đào tạo.</span>' : ''}`;
  }
  function formMoi() {
    const m = QL_MOI_SUA || {};
    return `<div class="mhd-form" id="mhdFormMoi"><b style="display:block;margin-bottom:8px">${m.id ? '✏️ Sửa dòng Có gì mới' : '➕ Thêm dòng Có gì mới'}</b>
      <div class="mhd-hai"><label>Ngày *<input type="date" id="mhdNgay" value="${esc(m.ngay || homNay())}"></label>
      <label>Số bản (không bắt buộc)<input type="text" id="mhdPb" maxlength="30" value="${esc(m.id ? m.phienBan : (C.phienBanGD ? C.phienBanGD() : ''))}"></label></div>
      <label>Tóm tắt một câu *<input type="text" id="mhdTomTat" maxlength="300" value="${esc(m.tomTat || '')}" placeholder="vd: Thanh toán có robot chỉ cách lập đề nghị và xin tạm ứng"></label>
      <label>Link clip (không bắt buộc)<input type="url" id="mhdClip" maxlength="500" value="${esc(m.linkClip || '')}" placeholder="https://youtu.be/…"></label>
      <label>Liên quan tới trang<span class="mhd-nho"> · không chọn = ai cũng thấy</span>${chipTrang(m.tab || [], 'mhdChipMoi')}</label>
      <label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="mhdMoiAn" ${m.an ? 'checked' : ''}> Tạm ẩn</label>
      <div class="mhd-hang"><button type="button" class="btn btn-y" data-q="luuMoi">💾 Lưu</button>${m.id ? '<button type="button" class="btn btn-ghost" data-q="huyMoi">Bỏ sửa</button>' : ''}</div>
      <div class="mhd-nho" style="margin-top:8px">Dòng mới hiện một lần cho mỗi người trong 14 ngày đầu, sau đó vẫn xem lại được trong bảng Hướng dẫn.</div></div>`;
  }
  function dsTLHtml() {
    const q = khongDau(QL_Q), ds = QL.taiLieu.filter(m => !q || khongDau(m.tieuDe + ' ' + m.moTa + ' ' + m.tab.map(tenTrang).join(' ')).includes(q));
    return `<input type="search" class="mhd-tim" data-q-tim="1" placeholder="Tìm trong ${QL.taiLieu.length} mục…" value="${esc(QL_Q)}" aria-label="Tìm mục hướng dẫn">
      <div class="mhd-cuon" style="max-height:52vh">${ds.length ? ds.map(m => `<div class="mhd-hang-ql"><span style="font-size:20px">${ICO[m.loai]}</span><div class="nd"><b>${esc(m.tieuDe)}</b>${m.an ? '<span class="mhd-an">Đang ẩn</span>' : ''}
        <small>${esc(m.tab.length ? m.tab.map(tenTrang).join(', ') : 'Mọi trang')} · thứ tự ${m.thuTu}${m.loai === 'pdf' ? ' · ' + esc(m.tenFile || '') + (m.kichThuoc ? ' (' + (m.kichThuoc / 1048576).toFixed(1) + ' MB)' : '') : ''}</small></div>
        <button type="button" class="btn btn-ghost btn-sm" data-q="xemTL" data-id="${m.id}" aria-label="Xem">👁</button><button type="button" class="btn btn-ghost btn-sm" data-q="suaTL" data-id="${m.id}">Sửa</button><button type="button" class="btn btn-ghost btn-sm" data-q="xoaTL" data-id="${m.id}" aria-label="Xoá">🗑</button></div>`).join('')
        : '<div class="mhd-trong">' + (q ? 'Không thấy mục nào khớp.' : 'Chưa có mục nào. Thêm tài liệu PDF hoặc clip ở khung trên.') + '</div>'}</div>`;
  }
  function dsMoiHtml() {
    return `<div class="mhd-cuon" style="max-height:52vh">${QL.moi.length ? QL.moi.map(m => `<div class="mhd-hang-ql"><span style="font-size:18px">✨</span><div class="nd"><b>${esc(m.tomTat)}</b>${m.an ? '<span class="mhd-an">Đang ẩn</span>' : ''}
      <small>${esc(dmy(m.ngay))}${m.phienBan ? ' · bản ' + esc(m.phienBan) : ''}${m.linkClip ? ' · có clip' : ''} · ${esc(m.tab.length ? m.tab.map(tenTrang).join(', ') : 'Mọi người')}</small></div>
      <button type="button" class="btn btn-ghost btn-sm" data-q="suaMoi" data-id="${m.id}">Sửa</button><button type="button" class="btn btn-ghost btn-sm" data-q="xoaMoi" data-id="${m.id}" aria-label="Xoá">🗑</button></div>`).join('')
      : '<div class="mhd-trong">Chưa có dòng nào.</div>'}</div>`;
  }
  function veQL() {
    if (!QL_KHUNG || !QL) return;
    QL_KHUNG.innerHTML = `<div class="mhd-ql"><div class="mhd-seg"><button type="button" data-qt="tl" class="${QL_TAB === 'tl' ? 'on' : ''}">📚 Tài liệu & clip (${QL.taiLieu.length})</button><button type="button" data-qt="moi" class="${QL_TAB === 'moi' ? 'on' : ''}">✨ Có gì mới (${QL.moi.length})</button></div>
      ${QL_TAB === 'tl' ? formTL() + '<div id="mhdDsTL">' + dsTLHtml() + '</div>' : formMoi() + dsMoiHtml()}</div>`;
  }
  function goQL(e) {
    const t = e.target;
    if (t.dataset.qTim) { QL_Q = t.value; const o = QL_KHUNG.querySelector('#mhdDsTL'); const v = t.selectionStart; o.innerHTML = dsTLHtml(); const n = o.querySelector('[data-q-tim]'); n.focus(); try { n.setSelectionRange(v, v); } catch (x) {} return; }
    if (t.dataset.locChip) { const q = khongDau(t.value); QL_KHUNG.querySelectorAll('#' + t.dataset.locChip + ' .mhd-chip[data-chip]').forEach(b => { if (b.dataset.chip) b.style.display = !q || b.dataset.ten.includes(q) || b.classList.contains('on') ? '' : 'none'; }); }
  }
  const docFile = f => new Promise((ok, loi) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => loi(r.error); r.readAsDataURL(f); });
  const LOI_TEN = { THIEU_TIEU_DE: 'Nhập tiêu đề.', THIEU_PDF: 'Chọn file PDF.', PDF_QUA_LON: 'File PDF quá 15 MB. Nén hoặc tách bớt rồi thử lại.', PDF_KHONG_HOP_LE: 'File này không phải PDF.',
    LINK_KHONG_HOP_LE: 'Link phải bắt đầu bằng https://', KHONG_PHAI_YOUTUBE: 'Link này không phải clip YouTube. Chọn loại «Link khác» nếu là trang khác.',
    NGAY_KHONG_HOP_LE: 'Chọn ngày.', THIEU_TOM_TAT: 'Nhập một câu tóm tắt.', KHONG_DOI_LOAI: 'Không đổi được giữa PDF và link. Xoá mục rồi thêm mới.', QUA_SO_MUC: 'Đã quá số mục cho phép. Xoá bớt mục cũ.', FORBIDDEN: 'Tài khoản này chưa có quyền quản lý hướng dẫn.' };
  const baoLoi = e => C.toast(LOI_TEN[e && e.message] || 'Chưa lưu được' + (e && e.message ? ' (' + e.message + ')' : '') + '.', 'bad');
  async function goi(p, lon) { const j = lon && C.apiTep ? await C.apiTep(p) : await C.api(p); if (!j || !j.ok) throw new Error((j && j.error) || 'LOI'); return j; }
  async function bamQL(e) {
    const t = e.target.closest('[data-qt],[data-q],[data-loai],[data-chip]'); if (!t || !QL_KHUNG.contains(t)) return;
    if (t.dataset.qt) { QL_TAB = t.dataset.qt; return veQL(); }
    if (t.dataset.loai) { if (t.disabled) return; QL_KHUNG.querySelectorAll('#mhdLoai button').forEach(b => b.classList.toggle('on', b === t)); QL_KHUNG.querySelector('#mhdNguon').innerHTML = nguonHtml(t.dataset.loai, QL_SUA || {}); return; }
    if (t.dataset.chip !== undefined) {
      const hop = t.parentElement;
      if (!t.dataset.chip) hop.querySelectorAll('.mhd-chip').forEach(b => b.classList.toggle('on', !b.dataset.chip));
      else { t.classList.toggle('on'); hop.querySelector('[data-chip=""]').classList.toggle('on', !hop.querySelector('.mhd-chip.on[data-chip]:not([data-chip=""])')); }
      return;
    }
    const q = t.dataset.q, id = Number(t.dataset.id) || 0;
    if (q === 'suaTL') { QL_SUA = QL.taiLieu.find(m => m.id === id) || null; veQL(); QL_KHUNG.querySelector('#mhdFormTL').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (q === 'huyTL') { QL_SUA = null; return veQL(); }
    if (q === 'xemTL') return moMuc(QL.taiLieu.find(m => m.id === id));
    if (q === 'suaMoi') { QL_MOI_SUA = QL.moi.find(m => m.id === id) || null; return veQL(); }
    if (q === 'huyMoi') { QL_MOI_SUA = null; return veQL(); }
    if (q === 'xoaTL' || q === 'xoaMoi') {
      const m = (q === 'xoaTL' ? QL.taiLieu : QL.moi).find(x => x.id === id);
      if (!m || !confirm('Xoá hẳn «' + (m.tieuDe || m.tomTat) + '»?' + (m.loai === 'pdf' ? ' File PDF cũng bị xoá.' : ''))) return;
      try { await goi({ action: q === 'xoaTL' ? 'hd_xoa' : 'hd_moi_xoa', id }); C.toast('Đã xoá.', 'ok'); if (q === 'xoaTL' && QL_SUA && QL_SUA.id === id) QL_SUA = null; await taiLaiQL(); } catch (x) { baoLoi(x); }
      return;
    }
    if (q === 'luuTL') {
      const g = s => QL_KHUNG.querySelector(s), loai = (g('#mhdLoai button.on') || {}).dataset.loai || 'pdf';
      const p = { action: 'hd_luu', id: QL_SUA ? QL_SUA.id : 0, tieuDe: g('#mhdTieuDe').value.trim(), loai, tab: chipChon('mhdChipTL'), moTa: g('#mhdMoTa').value.trim(),
        thuTu: Number(g('#mhdThuTu').value) || 0, an: g('#mhdAn').checked };
      if (!p.tieuDe) return C.toast(LOI_TEN.THIEU_TIEU_DE, 'bad');
      if (loai === 'pdf') {
        const f = g('#mhdFile') && g('#mhdFile').files[0];
        if (f) { if (f.size > 15 * 1048576) return C.toast(LOI_TEN.PDF_QUA_LON, 'bad'); p.pdf = (await docFile(f)).replace(/^data:[^;]*;/, 'data:application/pdf;'); p.tenFile = f.name; }
        else if (!QL_SUA) return C.toast(LOI_TEN.THIEU_PDF, 'bad');
      } else p.link = g('#mhdLink').value.trim();
      t.disabled = true; const cu = t.textContent; t.textContent = '⏳ Đang lưu…';
      try { await goi(p, !!p.pdf); C.toast('Đã lưu hướng dẫn.', 'ok'); QL_SUA = null; await taiLaiQL(); } catch (x) { baoLoi(x); t.disabled = false; t.textContent = cu; }
      return;
    }
    if (q === 'luuMoi') {
      const g = s => QL_KHUNG.querySelector(s);
      const p = { action: 'hd_moi_luu', id: QL_MOI_SUA ? QL_MOI_SUA.id : 0, ngay: g('#mhdNgay').value, phienBan: g('#mhdPb').value.trim(), tomTat: g('#mhdTomTat').value.trim(),
        linkClip: g('#mhdClip').value.trim(), tab: chipChon('mhdChipMoi'), an: g('#mhdMoiAn').checked };
      t.disabled = true;
      try { await goi(p); C.toast('Đã lưu dòng Có gì mới.', 'ok'); QL_MOI_SUA = null; await taiLaiQL(); } catch (x) { baoLoi(x); t.disabled = false; }
    }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.huongdan = {
    khoiDong, mo: ctx => mo(ctx), quanLy, ROBOT,
    // Back của điện thoại: vỏ đã lùi một nấc lịch sử → chỉ gỡ lớp phủ, không lùi thêm. Robot không giữ nấc nào nên để Back cho khung khác (vd bảng lập phiếu).
    dongKhiBack: () => { if (!LOP) return false; LOP.remove(); LOP = null; return true; },
    /** đăng xuất: gỡ ô Có gì mới, robot, lớp phủ */
    don: () => { dungRobot(); const t = $('mhdMoiThe'); if (t) t.remove(); if (LOP) { LOP.remove(); LOP = null; } DL = null; const c = document.querySelector('#btnHuongDan .mhd-cham'); if (c) c.remove(); }
  };
})();
