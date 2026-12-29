/* ═══════════════════════════════════════════════════════════════════════════════════════════
   MODULE "BÁO CÁO SỰ CỐ" — cắm vào vỏ admin.html (08/12/2026), theo mẫu báo cáo BMB (BMB_Baocaosuco_Workflow.xlsx).
   Chỉ ĐỌC: số liệu do Worker tính (action suco_baocao) theo đúng phạm vi quyền BAOTRI.XEM của người xem.
   Gồm: bộ lọc Từ–Đến + tính theo ngày báo/ngày đóng + chi nhánh · các ô số liệu · bảng theo mức độ (tổng, đã đóng, tồn đọng,
   % hoàn thành, SLA) · 8 nhóm lỗi (tỷ trọng, Top 3) · theo tháng · từng chi nhánh · xuất Excel dạng dashboard màu BMB.
   Mọi id/lớp CSS bắt đầu bằng "mbc" để không trùng vỏ. Đăng ký window.BMB_MOD.baocao = { mo(khung, ctx, view), dongKhiBack() }.
   ═══════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  let C = null, K = null, DUNG = false, DL = null, DANG_TAI = false, CHO = 0;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MUC = [[1, 'Khẩn cấp', '🔴'], [2, 'Cao', '🟠'], [3, 'Trung bình', '🟡'], [4, 'Thấp', '🟢']];
  const MAU_MUC = { 1: '#D64545', 2: '#E8892B', 3: '#E0B019', 4: '#2FA36B' };
  const HANG = ['🥇', '🥈', '🥉'];
  const p2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); };
  const pct = v => v == null ? '—' : Math.round(v * 100) + '%';
  const so = n => (n == null ? 0 : n).toLocaleString('vi-VN');
  const lopPct = v => v == null ? '' : (v >= 0.85 ? 'tot' : v >= 0.6 ? 'vua' : 'xau');

  const CSS = `
.mbc{animation:mbcLen .35s both}
@keyframes mbcLen{from{opacity:0;transform:translateY(8px)}}
.mbc-hero{position:relative;z-index:4;border-radius:22px;padding:18px 20px 16px;margin-bottom:14px;color:var(--hdr-txt);background:var(--hdr);box-shadow:var(--shadow)}
/* đốm sáng phủ trong khung (không dùng overflow:hidden để ô lọc thả xuống không bị cắt) */
.mbc-hero::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(circle at calc(100% - 70px) 30px,var(--acc),transparent 170px);opacity:.35;animation:mbcTho 6s ease-in-out infinite}
@keyframes mbcTho{50%{opacity:.55}}
.mbc-hero h3{font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:21px;margin:0 0 2px;position:relative}
.mbc-hero p{margin:0 0 12px;opacity:.85;font-size:13px;position:relative}
/* 6 ô lọc chia đều 1 hàng trên máy tính, tự xuống 3 / 2 cột trên màn nhỏ (10/12/2026) */
.mbc-loc{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(130px,40vw),1fr));gap:10px 12px;align-items:end;position:relative}
.mbc-loc>label{display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:700;min-width:0}
.mbc-loc>label>span:not(.o-ngay){opacity:.85;letter-spacing:.02em}
.mbc-loc .o-chu::placeholder{color:inherit;opacity:.7}
.mbc-loc>label>input,.mbc-loc>label>select,.mbc-loc .ln,.mbc-loc .ln-nut{width:100%}
.mbc-loc .ln-nut{height:40px;min-height:40px;box-sizing:border-box;padding:8px 10px;border-radius:10px;border:1.5px solid var(--hdr-line);background:var(--hdr-soft);color:var(--hdr-txt);font-size:13.5px;font-weight:600}
.mbc-loc .ln-chu{flex:1}
.mbc-loc .ln.co .ln-nut{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 30%,transparent)}
.mbc-loc .ln-dem{background:var(--acc);color:var(--on-acc)}
.mbc-loc>label>input,.mbc-loc .o-chu,.mbc-loc>label>select{padding:8px 10px;border-radius:10px;border:1.5px solid var(--hdr-line);background:var(--hdr-soft);color:var(--hdr-txt);font:inherit;font-size:13.5px;height:40px;min-height:40px;box-sizing:border-box}
.mbc-loc select option{color:#1b1030}
.mbc-duoi{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;position:relative}
.mbc-nhanh{display:flex;gap:6px;flex-wrap:wrap}
.mbc-nhanh button{padding:5px 12px;border-radius:99px;border:1px solid var(--hdr-line);background:transparent;color:var(--hdr-txt);font:600 12px/1.4 inherit;cursor:pointer}
.mbc-nhanh button:hover,.mbc-nhanh button.on{background:var(--acc);color:var(--on-acc);border-color:var(--acc)}
.mbc-act{display:flex;gap:8px;flex-wrap:wrap}
.mbc-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:14px}
.mbc-the{position:relative;overflow:hidden;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px 16px;box-shadow:var(--shadow-sm);min-width:0;animation:mbcLen .4s both}
.mbc-the::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--mau,var(--pri))}
.mbc-the small{display:block;font-size:12px;font-weight:700;color:var(--txt-mute);letter-spacing:.02em}
.mbc-the b{display:block;font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:32px;line-height:1.15;margin-top:2px}
.mbc-the span{font-size:12px;color:var(--txt-mute)}
.mbc-the.vong{display:flex;align-items:center;gap:12px}
.mbc-vong{--p:0;--c:var(--ok);width:68px;height:68px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(var(--c) calc(var(--p)*1%),var(--line) 0)}
.mbc-vong i{width:50px;height:50px;border-radius:50%;background:var(--surface);display:grid;place-items:center;font:800 14px/1 inherit;font-style:normal}
.mbc-box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:var(--shadow-sm);min-width:0}
.mbc-box h4{margin:0 0 10px;font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-size:17px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mbc-box h4 small{font:500 12px/1.4 inherit;color:var(--txt-mute)}
.mbc-bang{width:100%;border-collapse:separate;border-spacing:0;font-size:13.5px}
.mbc-bang th{background:var(--hdr);color:var(--hdr-txt);padding:8px 10px;text-align:right;font-size:12px;white-space:nowrap}
.mbc-bang th:first-child{text-align:left;border-radius:10px 0 0 0}.mbc-bang th:last-child{border-radius:0 10px 0 0}
.mbc-bang td{padding:8px 10px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap}
.mbc-bang td:first-child{text-align:left;font-weight:700}
.mbc-bang tr.tc td{font-weight:800;background:var(--surface2)}
.mbc-cuon{overflow-x:auto;-webkit-overflow-scrolling:touch}
.mbc-pc{display:inline-block;min-width:54px;padding:2px 9px;border-radius:99px;font-weight:800;text-align:center;background:var(--surface2)}
.mbc-pc.tot{background:var(--ok-bg);color:var(--ok)}.mbc-pc.vua{background:var(--warn-bg);color:var(--warn)}.mbc-pc.xau{background:var(--bad-bg);color:var(--bad)}
.mbc-thanh{height:8px;border-radius:99px;background:var(--line);overflow:hidden;min-width:70px;margin-top:4px}
.mbc-thanh i{display:block;height:100%;border-radius:99px;background:var(--mau,var(--pri));width:0;animation:mbcRong .8s .1s forwards}
@keyframes mbcRong{to{width:var(--w,0)}}
.mbc-nhom{display:grid;gap:10px}
.mbc-nh{display:grid;grid-template-columns:minmax(150px,1.1fr) 3fr auto;gap:6px 14px;align-items:center}
.mbc-nh .ten{font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px}
.mbc-nh .ds{font-size:12px;color:var(--txt-mute);text-align:right;white-space:nowrap}
.mbc-nh .thanh{height:20px;border-radius:8px;background:var(--surface2);overflow:hidden;position:relative}
.mbc-nh .thanh i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,var(--pri),var(--acc));width:0;animation:mbcRong .9s .1s forwards}
.mbc-nh .thanh em{position:absolute;left:10px;top:0;line-height:20px;font:800 11.5px/20px inherit;font-style:normal;color:var(--txt)}
.mbc-top{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.mbc-top span{padding:6px 12px;border-radius:99px;background:var(--sel);font-weight:700;font-size:13px}
.mbc-cot{display:flex;align-items:flex-end;gap:10px;height:170px;padding:6px 4px 0;overflow-x:auto}
.mbc-c{flex:1 0 54px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px}
.mbc-c .st{width:100%;max-width:48px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:8px 8px 0 0;overflow:hidden;min-height:2px;flex:none}
.mbc-c .st i{display:block;width:100%;animation:mbcCao .8s both}
@keyframes mbcCao{from{transform:scaleY(0);transform-origin:bottom}}
.mbc-c .st i.d{background:var(--ok)}.mbc-c .st i.t{background:var(--acc)}
.mbc-c b{font-size:12px}.mbc-c small{font-size:11px;color:var(--txt-mute);white-space:nowrap}
.mbc-chu{display:flex;gap:14px;font-size:12px;color:var(--txt-mute);margin-top:8px}
.mbc-chu i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.mbc-cn{border:1px solid var(--line);border-radius:14px;margin-bottom:8px;background:var(--surface)}
.mbc-cn>summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:minmax(120px,1.4fr) repeat(4,minmax(54px,auto));gap:8px;align-items:center;padding:10px 12px;font-size:13.5px}
.mbc-cn>summary::-webkit-details-marker{display:none}
.mbc-cn>summary b{font-weight:800}
.mbc-cn[open]>summary{border-bottom:1px solid var(--line);background:var(--sel);border-radius:14px 14px 0 0}
.mbc-cn .ct{padding:8px 12px 12px}
.mbc-trong{padding:26px;text-align:center;color:var(--txt-mute)}
.mbc-ghichu{font-size:12px;color:var(--txt-mute);line-height:1.55;margin-top:6px}
@media(max-width:720px){.mbc-nh{grid-template-columns:1fr}.mbc-nh .ds{text-align:left}.mbc-cn>summary{grid-template-columns:1fr 1fr 1fr}.mbc-act{margin-left:0;width:100%}}
`;

  function dung() {
    if (!$('mbcCss')) { const st = document.createElement('style'); st.id = 'mbcCss'; st.textContent = CSS; document.head.appendChild(st); }
    const cn = C.chiNhanh();
    const NHOM = typeof NHOM_LOI !== 'undefined' ? NHOM_LOI : [];   // 8 nhóm lỗi của vỏ admin.html (10/12/2026: lọc báo cáo theo nhóm)
    const nhieuCN = C.qNhieuCN('BAOTRI.XEM') || C.qNhieuCN('BAOTRI.BAOCAO');
    K.innerHTML =
      '<div class="mbc">' +
      '<div class="mbc-hero"><h3>📊 Báo cáo sự cố bảo trì</h3><p>Tổng hợp theo mức độ, nhóm lỗi, chi nhánh và SLA — số liệu thật từ ticket.</p>' +
      '<div class="mbc-loc">' +
        '<label><span>Từ ngày</span><input type="date" id="mbcTu"></label><label><span>Đến ngày</span><input type="date" id="mbcDen"></label>' +
        '<label><span>Tính theo</span><select id="mbcTheo"><option value="bao">Ngày báo sự cố</option><option value="dong">Ngày đóng ticket</option></select></label>' +
        (nhieuCN ? '<label><span>Chi nhánh</span><select data-nhieu id="mbcCN"><option value="">Tất cả chi nhánh</option>' + cn.map(b => '<option value="' + esc(b.id) + '">' + esc(b.ten) + '</option>').join('') + '</select></label>' : '') +
        '<label><span>Nhóm lỗi</span><select data-nhieu id="mbcNhom"><option value="">Tất cả nhóm lỗi</option>' + NHOM.map(x => '<option value="' + x[0] + '">' + esc(x[1]) + '</option>').join('') + '</select></label>' +
        '<label><span>Mức độ</span><select data-nhieu id="mbcMuc"><option value="">Mọi mức độ</option>' + MUC.map(m => '<option value="' + m[0] + '">' + m[2] + ' ' + m[1] + '</option>').join('') + '</select></label>' +
        '</div>' +
      '<div class="mbc-duoi"><div class="mbc-nhanh" id="mbcNhanh"><button type="button" data-k="tuan">Tuần này</button><button type="button" data-k="tuantruoc">Tuần trước</button><button type="button" data-k="thang">Tháng này</button><button type="button" data-k="thangtruoc">Tháng trước</button>' +
        '<button type="button" data-k="30">30 ngày qua</button><button type="button" data-k="nam">Năm nay</button><button type="button" data-k="tatca">Tất cả</button></div>' +
        '<div class="mbc-act"><button class="btn btn-ghost btn-sm" type="button" id="mbcLamMoi">🔄 Làm mới</button>' +
        '<button class="btn btn-y btn-sm" type="button" id="mbcXuat">📥 Xuất Excel dashboard</button></div></div></div>' +
      '<div id="mbcNoiDung"><div class="mbc-trong">⏳ Đang tính báo cáo…</div></div></div>';
    if (typeof nangCapLoc === 'function') nangCapLoc(K);   // chi nhánh / nhóm / mức chọn được nhiều mục (10/12/2026)
    $('mbcNhanh').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) datKhoang(b.dataset.k); });
    ['mbcTu', 'mbcDen', 'mbcTheo', 'mbcCN', 'mbcNhom', 'mbcMuc'].forEach(id => { const e = $(id); if (e) e.addEventListener('change', () => { tomNhanh(); tai(); }); });
    $('mbcLamMoi').addEventListener('click', () => tai(true));
    $('mbcXuat').addEventListener('click', xuatExcel);
    DUNG = true;
    datKhoang('tuan');   // báo cáo tuần là việc hay dùng nhất (29/12/2026)
  }
  function datKhoang(k) {
    const h = new Date(); let tu, den = ymd(h);
    const thu2 = new Date(h.getFullYear(), h.getMonth(), h.getDate() - ((h.getDay() + 6) % 7));   // thứ Hai của tuần này
    if (k === 'tuan') tu = ymd(thu2);
    else if (k === 'tuantruoc') { tu = ymd(new Date(thu2.getTime() - 7 * 86400000)); den = ymd(new Date(thu2.getTime() - 86400000)); }
    else if (k === 'thang') tu = ymd(new Date(h.getFullYear(), h.getMonth(), 1));
    else if (k === 'thangtruoc') { tu = ymd(new Date(h.getFullYear(), h.getMonth() - 1, 1)); den = ymd(new Date(h.getFullYear(), h.getMonth(), 0)); }
    else if (k === '30') tu = ymd(new Date(h.getTime() - 29 * 86400000));
    else if (k === 'nam') tu = h.getFullYear() + '-01-01';
    else { tu = ''; den = ''; }
    $('mbcTu').value = tu; $('mbcDen').value = den;
    $('mbcNhanh').dataset.k = k; tomNhanh();
    tai();
  }
  function tomNhanh() {
    const k = $('mbcNhanh').dataset.k || '';
    const tu = $('mbcTu').value, den = $('mbcDen').value, h = new Date();
    const thu2 = new Date(h.getFullYear(), h.getMonth(), h.getDate() - ((h.getDay() + 6) % 7));
    const kh = { tuan: [ymd(thu2), ymd(h)], tuantruoc: [ymd(new Date(thu2.getTime() - 7 * 86400000)), ymd(new Date(thu2.getTime() - 86400000))], thang: [ymd(new Date(h.getFullYear(), h.getMonth(), 1)), ymd(h)], thangtruoc: [ymd(new Date(h.getFullYear(), h.getMonth() - 1, 1)), ymd(new Date(h.getFullYear(), h.getMonth(), 0))],
      '30': [ymd(new Date(h.getTime() - 29 * 86400000)), ymd(h)], nam: [h.getFullYear() + '-01-01', ymd(h)], tatca: ['', ''] };
    let on = '';
    for (const x in kh) if (kh[x][0] === tu && kh[x][1] === den) on = x;
    $('mbcNhanh').dataset.k = on;
    $('mbcNhanh').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === on));
  }
  const thamSo = () => ({ action: 'suco_baocao', tuan: true, tu: $('mbcTu').value || undefined, den: $('mbcDen').value || undefined, theo: $('mbcTheo').value, chinhanhIds: $('mbcCN') ? giaTriLoc('mbcCN') : undefined, nhoms: giaTriLoc('mbcNhom'), mucDos: giaTriLoc('mbcMuc').map(Number) });

  async function tai(tay) {
    if (!DUNG) return;
    const lan = ++CHO; DANG_TAI = true;
    const nd = $('mbcNoiDung');
    if (!DL || tay) nd.innerHTML = '<div class="mbc-trong">⏳ Đang tính báo cáo…</div>';
    try {
      const j = await C.api(thamSo());
      if (lan !== CHO) return;
      if (!j || !j.ok) throw new Error((j && j.error) || 'LOI');
      DL = j; ve();
    } catch (e) {
      if (lan !== CHO) return;
      nd.innerHTML = '<div class="mbc-trong">' + (String(e.message) === 'FORBIDDEN' ? 'Tài khoản này chưa có quyền xem báo cáo.' :
        String(e.message) === 'CHUA_HO_TRO' ? 'Máy chủ chưa có chức năng báo cáo — có thể Worker chưa được cập nhật bản mới.' : 'Không tải được báo cáo. Kiểm tra mạng rồi bấm Làm mới.') + '</div>';
    } finally { if (lan === CHO) DANG_TAI = false; }
  }

  /* ───────────────────────── vẽ ───────────────────────── */
  function bangMuc(muc, tieuDe) {
    const hang = r => '<td>' + so(r.tong) + '</td><td>' + so(r.dong) + '</td><td>' + so(r.tonDong) + '</td><td><span class="mbc-pc ' + lopPct(r.tyLeHoanThanh) + '">' + pct(r.tyLeHoanThanh) + '</span></td>' +
      '<td>' + (r.dungSla + r.viPhamSla ? so(r.dungSla) : '—') + '</td><td>' + (r.dungSla + r.viPhamSla ? so(r.viPhamSla) : '—') + '</td><td><span class="mbc-pc ' + lopPct(r.tyLeSla) + '">' + pct(r.tyLeSla) + '</span></td>';
    return '<div class="mbc-cuon"><table class="mbc-bang"><thead><tr><th>' + esc(tieuDe) + '</th><th>Tổng số</th><th>Đã đóng</th><th>Còn tồn đọng</th><th>% hoàn thành</th><th>Xử lý đúng SLA</th><th>Vi phạm SLA</th><th>% đúng SLA</th></tr></thead><tbody>' +
      MUC.map(m => '<tr><td>' + m[2] + ' ' + m[1] + '</td>' + hang(muc[m[0]]) + '</tr>').join('') +
      '<tr class="tc"><td>Tổng cộng</td>' + hang(muc.all) + '</tr></tbody></table></div>';
  }
  /** Báo cáo tuần (29/12/2026): phát sinh / đã xử lý / tồn đọng (kể cả phiếu cũ) + cảnh báo việc chưa xử lý xếp theo ưu tiên. */
  function kyHtml(d) {
    const k = d.ky; if (!k) return '';
    const the = (ten, v, mau, phu) => '<div class="mbc-the" style="--mau:' + mau + '"><small>' + ten + '</small><b>' + so(v) + '</b><span>' + phu + '</span></div>';
    const muc = o => MUC.map(m => m[2] + so(o[m[0]])).join(' ');
    const nn = Object.entries(k.nguyenNhan || {}).sort((a, b) => b[1] - a[1]).map(x => '<span>' + esc(x[0]) + ': <b>' + so(x[1]) + '</b></span>').join('');
    const ds = d.tonUuTien || [];
    const canh = x => x.quaHanGio > 0 ? '<span class="mbc-pc xau">Quá hạn SLA ' + (x.quaHanGio >= 48 ? Math.round(x.quaHanGio / 24) + ' ngày' : x.quaHanGio + ' giờ') + '</span>' : (x.tuoiNgay >= 7 ? '<span class="mbc-pc vua">Tồn ' + x.tuoiNgay + ' ngày</span>' : '<span class="mbc-pc tot">Trong hạn</span>');
    return '<div class="mbc-kpi">' +
        the('PHÁT SINH TRONG KỲ', k.phatSinh.tong, 'var(--pri)', muc(k.phatSinh)) +
        the('ĐÃ XỬ LÝ TRONG KỲ', k.daXuLy.tong, 'var(--ok)', 'kỹ thuật báo xong, kể cả phiếu báo từ trước') +
        the('TỒN ĐỌNG ĐẾN CUỐI KỲ', k.tonDong.tong, k.tonDong.tong ? 'var(--bad)' : 'var(--ok)', 'trong đó ' + so(k.tonDong.cu) + ' từ trước kỳ · ' + so(k.tonDong.quaSla) + ' quá hạn SLA') +
        the('CHỜ XÁC NHẬN / ĐÓNG', k.tonDong.choXacNhanDong, 'var(--acc)', 'kỹ thuật đã xong, chờ chi nhánh / người đóng') +
      '</div>' +
      '<div class="mbc-box"><h4>🚨 Cảnh báo: việc chưa xử lý <small>xếp theo mức độ, quá hạn SLA, tồn lâu — ' + so(k.tonDong.tong) + ' phiếu' + (ds.length < k.tonDong.tong ? ', hiện ' + ds.length + ' phiếu đầu; danh sách đầy đủ trong file Excel' : '') + '</small></h4>' +
        (ds.length ? '<div class="mbc-cuon"><table class="mbc-bang"><thead><tr><th>Mức độ</th><th>Mã</th><th>Chi nhánh</th><th>Nhóm lỗi · mô tả</th><th>Trạng thái</th><th>Báo ngày</th><th>Cảnh báo</th></tr></thead><tbody>' +
          ds.map(x => '<tr><td>' + MUC[x.mucDo - 1][2] + ' ' + MUC[x.mucDo - 1][1] + '</td><td>' + esc(x.ma) + '</td><td>' + esc(x.chiNhanh) + '</td><td>' + esc(x.nhom) + ' · ' + esc((x.moTa || '').slice(0, 80)) + '</td><td>' + esc(x.trangThai) + '</td><td>' + dmy((x.taoLuc || '').slice(0, 10)) + '</td><td>' + canh(x) + '</td></tr>').join('') + '</tbody></table></div>'
          : '<div class="mbc-trong">🎉 Không còn phiếu chưa xử lý trong phạm vi này.</div>') + '</div>' +
      '<div class="mbc-box"><h4>🔎 Nguyên nhân của phiếu đã xử lý trong kỳ <small>kỹ thuật chọn khi báo xong; phiếu cũ chưa có thì ghi "Chưa ghi nhận"</small></h4><div class="mbc-top">' + (nn || '<span>Chưa có phiếu xử lý trong kỳ.</span>') + '</div></div>';
  }
  function ve() {
    const d = DL, t = d.tong.all, nd = $('mbcNoiDung');
    if (!t.tong && d.ky) { nd.innerHTML = kyHtml(d) + '<div class="mbc-box"><div class="mbc-trong">Không có ticket nào được báo trong khoảng đã chọn (xem phần tồn đọng ở trên).</div></div>'; return; }
    if (!t.tong) { nd.innerHTML = '<div class="mbc-box"><div class="mbc-trong">Không có ticket nào trong khoảng đã chọn.</div></div>'; return; }
    const mauHT = t.tyLeHoanThanh >= 0.85 ? 'var(--ok)' : t.tyLeHoanThanh >= 0.6 ? 'var(--warn)' : 'var(--bad)';
    const mauSla = d.tong.all.tyLeSla == null ? 'var(--txt-mute)' : d.tong.all.tyLeSla >= 0.85 ? 'var(--ok)' : d.tong.all.tyLeSla >= 0.6 ? 'var(--warn)' : 'var(--bad)';
    const khoang = (d.khoang.tu || d.khoang.den) ? dmy(d.khoang.tu || '…') + ' → ' + dmy(d.khoang.den || 'nay') : 'Tất cả thời gian';
    const maxNhom = Math.max.apply(null, d.nhom.map(n => n.tong).concat([1]));
    const nhomHtml = d.nhom.map(n => {
      const hang = d.top3.indexOf(n.ma);
      return '<div class="mbc-nh"><div class="ten">' + (hang >= 0 ? HANG[hang] : '') + esc(n.ten) + '</div>' +
        '<div class="thanh"><i style="--w:' + (n.tong / maxNhom * 100) + '%"></i><em>' + so(n.tong) + ' · ' + pct(n.tyTrong) + '</em></div>' +
        '<div class="ds">đóng ' + so(n.dong) + ' · tồn ' + so(n.tonDong) + ' · <span class="mbc-pc ' + lopPct(n.tyLeHoanThanh) + '">' + pct(n.tyLeHoanThanh) + '</span></div></div>';
    }).join('');
    const top = d.top3.map((ma, i) => { const n = d.nhom.find(x => x.ma === ma); return '<span>' + HANG[i] + ' ' + esc(n.ten) + ' — ' + so(n.tong) + ' ticket (' + pct(n.tyTrong) + ')</span>'; }).join('');
    const maxThang = Math.max.apply(null, d.thang.map(x => x.muc.all.tong).concat([1]));
    const thangHtml = d.thang.map((x, i) => { const a = x.muc.all, cao = Math.max(6, Math.round(a.tong / maxThang * 120)), [y, mo] = x.thang.split('-');
      return '<div class="mbc-c"><b>' + so(a.tong) + '</b><div class="st" style="height:' + cao + 'px" title="' + x.thang + ': ' + a.dong + ' đã đóng, ' + a.tonDong + ' tồn đọng">' +
        '<i class="t" style="flex:' + a.tonDong + ';animation-delay:' + i * 60 + 'ms"></i><i class="d" style="flex:' + a.dong + ';animation-delay:' + i * 60 + 'ms"></i></div><small>T' + mo + '/' + y + '</small></div>'; }).join('');
    const cnHtml = d.chiNhanh.map(c => { const a = c.muc.all;
      return '<details class="mbc-cn"><summary><b>' + esc(c.ten) + '</b><span>' + so(a.tong) + ' ticket</span><span>' + so(a.tonDong) + ' tồn</span><span class="mbc-pc ' + lopPct(a.tyLeHoanThanh) + '">' + pct(a.tyLeHoanThanh) + '</span><span class="mbc-pc ' + lopPct(a.tyLeSla) + '">SLA ' + pct(a.tyLeSla) + '</span></summary><div class="ct">' + bangMuc(c.muc, 'Chi nhánh ' + c.ten) + '</div></details>'; }).join('');
    nd.innerHTML = kyHtml(d) +
      '<div class="mbc-kpi">' +
        '<div class="mbc-the" style="--mau:var(--pri)"><small>TỔNG SỐ TICKET</small><b>' + so(t.tong) + '</b><span>' + esc(khoang) + (d.khoang.theo === 'dong' ? ' · theo ngày đóng' : '') + '</span></div>' +
        '<div class="mbc-the" style="--mau:var(--ok)"><small>ĐÃ ĐÓNG</small><b>' + so(t.dong) + '</b><span>đã xử lý xong và đóng</span></div>' +
        '<div class="mbc-the" style="--mau:' + (t.tonDong ? 'var(--bad)' : 'var(--ok)') + '"><small>CÒN TỒN ĐỌNG</small><b>' + so(t.tonDong) + '</b><span>chưa đóng</span></div>' +
        '<div class="mbc-the vong" style="--mau:' + mauHT + '"><div class="mbc-vong" style="--p:' + Math.round((t.tyLeHoanThanh || 0) * 100) + ';--c:' + mauHT + '"><i>' + pct(t.tyLeHoanThanh) + '</i></div><div><small>% HOÀN THÀNH</small><span>đã đóng / tổng</span></div></div>' +
        '<div class="mbc-the vong" style="--mau:' + mauSla + '"><div class="mbc-vong" style="--p:' + Math.round((d.tong.all.tyLeSla || 0) * 100) + ';--c:' + mauSla + '"><i>' + pct(d.tong.all.tyLeSla) + '</i></div><div><small>% ĐÚNG SLA</small><span>' + so(d.tong.all.dungSla) + ' đúng · ' + so(d.tong.all.viPhamSla) + ' vi phạm</span></div></div>' +
      '</div>' +
      '<div class="mbc-box"><h4>🎯 Theo mức độ ưu tiên <small>tổng quan toàn bộ khoảng đã chọn</small></h4>' + bangMuc(d.tong, 'Phân loại') +
        '<div class="mbc-ghichu">SLA tính theo ngưỡng xử lý trong Cài đặt (Khẩn cấp ' + gioSla(d.sla[1]) + ', Cao ' + gioSla(d.sla[2]) + ', Trung bình ' + gioSla(d.sla[3]) + ', Thấp ' + gioSla(d.sla[4]) + '). Ticket đã xong: đúng SLA nếu xong trong ngưỡng. Ticket còn mở đã quá ngưỡng tính là vi phạm. Ticket từng bị trả về làm rõ tính từ lúc chi nhánh gửi lại.</div></div>' +
      '<div class="mbc-box"><h4>🧩 Theo nhóm lỗi <small>tỷ trọng = số ticket của nhóm / tổng</small></h4>' + (top ? '<div class="mbc-top"><b>Top 3 nổi trội:</b>' + top + '</div>' : '') + '<div class="mbc-nhom">' + nhomHtml + '</div></div>' + chonMucHtml(d) +
      '<div class="mbc-box"><h4>📅 Theo tháng <small>theo ngày báo</small></h4><div class="mbc-cot">' + thangHtml + '</div><div class="mbc-chu"><span><i style="background:var(--ok)"></i>Đã đóng</span><span><i style="background:var(--acc)"></i>Còn tồn đọng</span></div></div>' +
      '<div class="mbc-box"><h4>🏢 Theo chi nhánh <small>bấm vào chi nhánh để xem chi tiết từng mức độ</small></h4>' + cnHtml + '</div>';
  }
  /** % chi nhánh chọn đúng mức độ (10/12/2026): ticket đã tiếp nhận có mức người báo chọn — đúng nếu người tiếp nhận giữ nguyên. */
  function chonMucHtml(d) {
    const c = d.chonMuc;
    if (!c) return '';   // Worker cũ chưa có số này
    if (!c.tong) return '<div class="mbc-box"><h4>🎯 Chi nhánh chọn đúng mức độ <small>tính từ ticket báo theo mẫu mới, đã tiếp nhận</small></h4><div class="mbc-trong">Chưa có ticket nào báo theo mẫu mới được tiếp nhận trong khoảng này.</div></div>';
    const ds = d.chiNhanh.filter(x => x.chonMuc && x.chonMuc.tong).sort((a, b) => (a.chonMuc.tyLe - b.chonMuc.tyLe) || (b.chonMuc.tong - a.chonMuc.tong));
    return '<div class="mbc-box"><h4>🎯 Chi nhánh chọn đúng mức độ <small>đúng = người tiếp nhận giữ nguyên mức chi nhánh chọn</small></h4>' +
      '<div class="mbc-top"><b>' + pct(c.tyLe) + ' đúng</b><span>' + so(c.dung) + '/' + so(c.tong) + ' ticket</span><span>⬆️ chọn cao hơn: ' + so(c.caoHon) + '</span><span>⬇️ chọn thấp hơn: ' + so(c.thapHon) + '</span></div>' +
      (ds.length ? '<div class="mbc-cuon"><table class="mbc-bang"><thead><tr><th>Chi nhánh</th><th>Đã tiếp nhận</th><th>Chọn đúng</th><th>Chọn cao hơn</th><th>Chọn thấp hơn</th><th>% đúng</th></tr></thead><tbody>' +
        ds.map(x => { const k = x.chonMuc; return '<tr><td>' + esc(x.ten) + '</td><td>' + so(k.tong) + '</td><td>' + so(k.dung) + '</td><td>' + so(k.caoHon) + '</td><td>' + so(k.thapHon) + '</td><td><span class="mbc-pc ' + lopPct(k.tyLe) + '">' + pct(k.tyLe) + '</span></td></tr>'; }).join('') +
        '</tbody></table></div>' : '') + '</div>';
  }
  const gioSla = ph => !ph ? 'không SLA' : (ph % 1440 === 0 ? ph / 1440 + ' ngày' : ph % 60 === 0 ? ph / 60 + ' giờ' : ph + ' phút');

  /* ───────────────────────── xuất Excel dạng dashboard (màu BMB) ───────────────────────── */
  const TIM = '4B1272', TIM2 = '6A1FA0', VANG = 'FFD21A', NHAT = 'F3EAFB', VIEN = 'D9C7EE';
  const vien = c => { const b = { style: 'thin', color: { rgb: c || VIEN } }; return { top: b, bottom: b, left: b, right: b }; };
  const kieu = (o) => Object.assign({ font: { sz: 10.5, color: { rgb: '2B1400' } }, alignment: { vertical: 'center' } }, o);
  async function xuatExcel() {
    if (!DL) return;
    const nut = $('mbcXuat'); nut.disabled = true;
    try {
      await C.napXLSX();
      const ct = await C.api(Object.assign(thamSo(), { chiTiet: true }));
      if (!ct || !ct.ok) throw new Error('LOI');
      const d = ct, XL = window.XLSX, wb = XL.utils.book_new();
      const khoang = (d.khoang.tu || d.khoang.den) ? dmy(d.khoang.tu || '…') + ' → ' + dmy(d.khoang.den || 'nay') : 'Tất cả thời gian';
      const dsCN = d.khoang.chinhanhIds || (d.khoang.chinhanhId ? [d.khoang.chinhanhId] : []);
      const cnTen = dsCN.length ? dsCN.map(id => (C.chiNhanh().find(b => b.id === id) || {}).ten || id).join(', ') : 'Tất cả chi nhánh';
      const dsNhomLoc = d.nhomLocs || (d.nhomLoc ? [d.nhomLoc] : []), dsMucLoc = d.mucLocs || [];
      // ── Sheet 1: Dashboard
      const ws = {}, merges = [], hangCao = [];
      const NC = 11;   // A..K
      const dat = (r, c, v, st, kieuO) => { ws[XL.utils.encode_cell({ r, c })] = { t: typeof v === 'number' ? 'n' : 's', v, s: st }; if (kieuO) ws[XL.utils.encode_cell({ r, c })].z = kieuO; };
      const tron = (r, c1, c2, v, st) => { for (let c = c1; c <= c2; c++) dat(r, c, c === c1 ? v : '', st); if (c2 > c1) merges.push({ s: { r, c: c1 }, e: { r, c: c2 } }); };
      const bang = { font: { bold: true, sz: 20, color: { rgb: VANG } }, fill: { fgColor: { rgb: TIM } }, alignment: { horizontal: 'left', vertical: 'center', indent: 1 } };
      tron(0, 0, NC - 1, '🎤 BOOM MUSIC BOX — BÁO CÁO SỰ CỐ BẢO TRÌ', bang); hangCao[0] = 36;
      tron(1, 0, NC - 1, 'Thời gian: ' + khoang + (d.khoang.theo === 'dong' ? ' (theo ngày đóng)' : ' (theo ngày báo)') + '  ·  ' + cnTen + (dsNhomLoc.length && typeof tenNhomLoi === 'function' ? '  ·  Nhóm lỗi: ' + dsNhomLoc.map(tenNhomLoi).join(', ') : '') +
        (dsMucLoc.length ? '  ·  Mức độ: ' + dsMucLoc.map(m => (MUC.find(x => x[0] === m) || [, m])[1]).join(', ') : ''), { font: { sz: 11, color: { rgb: 'E3C9F5' } }, fill: { fgColor: { rgb: TIM2 } }, alignment: { horizontal: 'left', indent: 1 } });
      tron(2, 0, NC - 1, 'Xuất lúc ' + chuNgay(d.taoLuc) + ' · số liệu từ hệ thống bảo trì BMB', { font: { sz: 9, italic: true, color: { rgb: 'E3C9F5' } }, fill: { fgColor: { rgb: TIM2 } }, alignment: { horizontal: 'left', indent: 1 } });
      // KPI tiles (5 ô, mỗi ô 2 cột, cột K để trống làm lề)
      const t = d.tong.all, mauNen = v => v == null ? 'EEEEEE' : v >= 0.85 ? 'D5F5E3' : v >= 0.6 ? 'FCF3CF' : 'FADBD8';
      const mauChu = v => v == null ? '666666' : v >= 0.85 ? '1E8449' : v >= 0.6 ? '9A7D0A' : 'C0392B';
      const the = [['TỔNG SỐ TICKET', t.tong, NHAT, TIM], ['ĐÃ ĐÓNG', t.dong, 'D5F5E3', '1E8449'], ['CÒN TỒN ĐỌNG', t.tonDong, t.tonDong ? 'FADBD8' : 'D5F5E3', t.tonDong ? 'C0392B' : '1E8449'],
        ['% HOÀN THÀNH', pct(t.tyLeHoanThanh), mauNen(t.tyLeHoanThanh), mauChu(t.tyLeHoanThanh)], ['% ĐÚNG SLA', pct(t.tyLeSla), mauNen(t.tyLeSla), mauChu(t.tyLeSla)]];
      the.forEach((x, i) => {
        const c1 = i * 2; const nen = { fgColor: { rgb: x[2] } };
        tron(4, c1, c1 + 1, x[0], { font: { bold: true, sz: 9.5, color: { rgb: '555555' } }, fill: nen, alignment: { horizontal: 'center', vertical: 'center' }, border: { top: { style: 'medium', color: { rgb: x[3] } } } });
        tron(5, c1, c1 + 1, x[1], { font: { bold: true, sz: 26, color: { rgb: x[3] } }, fill: nen, alignment: { horizontal: 'center', vertical: 'center' } });
        merges.push({ s: { r: 5, c: c1 }, e: { r: 6, c: c1 + 1 } }); tron(6, c1, c1 + 1, '', { fill: nen });
      });
      hangCao[4] = 20; hangCao[5] = 26; hangCao[6] = 26;
      const tieuDeMuc = (r, ten) => tron(r, 0, NC - 1, ten, { font: { bold: true, sz: 13, color: { rgb: TIM } }, fill: { fgColor: { rgb: 'FFF4C2' } }, alignment: { vertical: 'center', indent: 1 }, border: { bottom: { style: 'medium', color: { rgb: VANG } } } });
      const dauCot = (r, mang) => mang.forEach((x, c) => dat(r, c, x, { font: { bold: true, sz: 10.5, color: { rgb: VANG } }, fill: { fgColor: { rgb: TIM } }, alignment: { horizontal: c ? 'center' : 'left', vertical: 'center', wrapText: true }, border: vien(TIM2) }));
      let r = 8;
      tieuDeMuc(r++, '🎯 THEO MỨC ĐỘ ƯU TIÊN'); hangCao[r] = 32;
      const cotMuc = ['Phân loại', 'Tổng số', 'Đã đóng', 'Còn tồn đọng', '% hoàn thành', 'Xử lý đúng SLA', 'Vi phạm SLA', '% đúng SLA'];
      dauCot(r++, cotMuc);
      const ghiMuc = (ten, a, dam, nenXen) => {
        const ok = a.dungSla + a.viPhamSla > 0;
        const cs = (hn, extra) => kieu(Object.assign({ alignment: { horizontal: hn, vertical: 'center' }, fill: { fgColor: { rgb: dam ? 'E9DAF8' : nenXen ? 'FBF7FE' : 'FFFFFF' } }, border: vien(), font: { sz: 10.5, bold: !!dam, color: { rgb: '2B1400' } } }, extra));
        dat(r, 0, ten, cs('left')); dat(r, 1, a.tong, cs('center')); dat(r, 2, a.dong, cs('center')); dat(r, 3, a.tonDong, cs('center'));
        dat(r, 4, pct(a.tyLeHoanThanh), cs('center', { fill: { fgColor: { rgb: mauNen(a.tyLeHoanThanh) } }, font: { bold: true, sz: 10.5, color: { rgb: mauChu(a.tyLeHoanThanh) } } }));
        dat(r, 5, ok ? a.dungSla : '—', cs('center')); dat(r, 6, ok ? a.viPhamSla : '—', cs('center'));
        dat(r, 7, pct(a.tyLeSla), cs('center', { fill: { fgColor: { rgb: mauNen(a.tyLeSla) } }, font: { bold: true, sz: 10.5, color: { rgb: mauChu(a.tyLeSla) } } }));
        hangCao[r] = 22; r++;
      };
      MUC.forEach((m, i) => ghiMuc(m[1], d.tong[m[0]], false, i % 2));
      ghiMuc('Tổng cộng', d.tong.all, true);
      r++; tieuDeMuc(r++, '🧩 THEO NHÓM LỖI — tỷ trọng = ticket của nhóm / tổng'); hangCao[r] = 32;
      dauCot(r, ['Nhóm lỗi', 'Tổng', 'Tỷ trọng', 'Biểu đồ tỷ trọng', '', '', '', 'Đã đóng', 'Còn tồn đọng', '% hoàn thành', 'Top']); merges.push({ s: { r, c: 3 }, e: { r, c: 6 } }); r++;
      const maxN = Math.max.apply(null, d.nhom.map(n => n.tong).concat([1]));
      d.nhom.forEach((n, i) => {
        const nen = { fgColor: { rgb: i % 2 ? 'FBF7FE' : 'FFFFFF' } }, hang = d.top3.indexOf(n.ma);
        const cs = hn => kieu({ alignment: { horizontal: hn, vertical: 'center' }, fill: nen, border: vien() });
        dat(r, 0, n.ten, kieu({ alignment: { vertical: 'center' }, fill: nen, border: vien(), font: { bold: hang >= 0, sz: 10.5, color: { rgb: '2B1400' } } })); dat(r, 1, n.tong, cs('center')); dat(r, 2, pct(n.tyTrong), cs('center'));
        const dai = Math.max(n.tong ? 1 : 0, Math.round(n.tong / maxN * 28));
        tron(r, 3, 6, '█'.repeat(dai), { font: { sz: 9, color: { rgb: hang === 0 ? 'C0392B' : hang === 1 ? 'E8892B' : hang === 2 ? 'E0B019' : TIM2 } }, fill: nen, alignment: { vertical: 'center', horizontal: 'left' }, border: vien() });
        dat(r, 7, n.dong, cs('center')); dat(r, 8, n.tonDong, cs('center'));
        dat(r, 9, pct(n.tyLeHoanThanh), kieu({ alignment: { horizontal: 'center', vertical: 'center' }, fill: { fgColor: { rgb: mauNen(n.tyLeHoanThanh) } }, border: vien(), font: { bold: true, sz: 10.5, color: { rgb: mauChu(n.tyLeHoanThanh) } } }));
        dat(r, 10, hang >= 0 ? HANG[hang] + ' Top ' + (hang + 1) : '', cs('center')); hangCao[r] = 21; r++;
      });
      r++; tieuDeMuc(r++, '📅 THEO THÁNG (theo ngày báo)'); hangCao[r] = 32;
      dauCot(r++, ['Tháng', 'Tổng số', 'Đã đóng', 'Còn tồn đọng', '% hoàn thành', 'Xử lý đúng SLA', 'Vi phạm SLA', '% đúng SLA']);
      d.thang.forEach((x, i) => { const [y, mo] = x.thang.split('-'); ghiMuc('Tháng ' + mo + '/' + y, x.muc.all, false, i % 2); });
      r++; tron(r, 0, NC - 1, 'SLA: ngưỡng xử lý Khẩn cấp ' + gioSla(d.sla[1]) + ' · Cao ' + gioSla(d.sla[2]) + ' · Trung bình ' + gioSla(d.sla[3]) + ' · Thấp ' + gioSla(d.sla[4]) + '. Ticket còn mở quá ngưỡng tính là vi phạm.',
        { font: { sz: 9, italic: true, color: { rgb: '666666' } }, alignment: { wrapText: true, vertical: 'top' } }); hangCao[r] = 28;
      ws['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r, c: NC - 1 } });
      ws['!cols'] = [{ wch: 26 }, { wch: 11 }, { wch: 11 }, { wch: 14 }, { wch: 13 }, { wch: 14 }, { wch: 13 }, { wch: 12 }, { wch: 13 }, { wch: 14 }, { wch: 12 }];
      ws['!merges'] = merges; ws['!rows'] = hangCao.map(h => h ? { hpx: h } : undefined);
      XL.utils.book_append_sheet(wb, ws, 'Dashboard');
      // ── Sheet 2: Chi nhánh (mỗi chi nhánh × 4 mức độ + tổng) — đúng bố cục mẫu BMB
      const w2 = {}, m2 = [], h2 = []; let r2 = 0;
      const d2 = (rr, c, v, st) => { w2[XL.utils.encode_cell({ r: rr, c })] = { t: typeof v === 'number' ? 'n' : 's', v, s: st }; };
      d.chiNhanh.forEach(cn => {
        ['Chi nhánh - ' + cn.ten, 'Tổng số', 'Đã đóng', 'Còn tồn đọng', '% hoàn thành', 'Xử lý đúng SLA', 'Vi phạm SLA', '% đúng SLA'].forEach((x, c) => d2(r2, c, x, { font: { bold: true, sz: 10.5, color: { rgb: c ? VANG : 'FFFFFF' } }, fill: { fgColor: { rgb: TIM } }, alignment: { horizontal: c ? 'center' : 'left', vertical: 'center', wrapText: true }, border: vien(TIM2) }));
        h2[r2] = 30; r2++;
        MUC.map(m => [m[1], cn.muc[m[0]]]).concat([['Tổng cộng', cn.muc.all]]).forEach(([ten, a], i, arr) => {
          const dam = i === arr.length - 1, ok = a.dungSla + a.viPhamSla > 0;
          const cs = (hn, extra) => Object.assign({ font: { sz: 10.5, bold: dam, color: { rgb: '2B1400' } }, fill: { fgColor: { rgb: dam ? 'E9DAF8' : i % 2 ? 'FBF7FE' : 'FFFFFF' } }, alignment: { horizontal: hn, vertical: 'center' }, border: vien() }, extra || {});
          d2(r2, 0, ten, cs('left')); d2(r2, 1, a.tong, cs('center')); d2(r2, 2, a.dong, cs('center')); d2(r2, 3, a.tonDong, cs('center'));
          d2(r2, 4, pct(a.tyLeHoanThanh), cs('center', { fill: { fgColor: { rgb: mauNen(a.tyLeHoanThanh) } }, font: { bold: true, sz: 10.5, color: { rgb: mauChu(a.tyLeHoanThanh) } } }));
          d2(r2, 5, ok ? a.dungSla : '—', cs('center')); d2(r2, 6, ok ? a.viPhamSla : '—', cs('center'));
          d2(r2, 7, pct(a.tyLeSla), cs('center', { fill: { fgColor: { rgb: mauNen(a.tyLeSla) } }, font: { bold: true, sz: 10.5, color: { rgb: mauChu(a.tyLeSla) } } }));
          h2[r2] = 21; r2++;
        });
        r2++;
      });
      w2['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(r2, 1), c: 7 } });
      w2['!cols'] = [{ wch: 30 }, { wch: 11 }, { wch: 11 }, { wch: 14 }, { wch: 13 }, { wch: 15 }, { wch: 13 }, { wch: 12 }]; w2['!merges'] = m2; w2['!rows'] = h2.map(h => h ? { hpx: h } : undefined);
      XL.utils.book_append_sheet(wb, w2, 'Theo chi nhánh');
      // ── Sheet 3: Chi tiết ticket (Chi nhánh · Nhóm lỗi · Loại sự cố · Phòng/Vị trí · Mô tả) — ô mô tả giới hạn ~6 dòng
      const ds = d.chiTiet || [], w3 = {}, h3 = [];
      const TD = ['No', 'Mã sự cố', 'Ngày báo', 'Chi nhánh', 'Nhóm lỗi', 'Loại sự cố', 'Phòng / Khu vực / Vị trí', 'Mô tả sự cố chi tiết', 'Mức độ', 'Trạng thái', 'Ngày đóng', 'SLA'];
      TD.forEach((x, c) => { w3[XL.utils.encode_cell({ r: 0, c })] = { t: 's', v: x, s: { font: { bold: true, sz: 10.5, color: { rgb: VANG } }, fill: { fgColor: { rgb: TIM } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: vien(TIM2) } }; });
      h3[0] = 30;
      const NEN_MUC = { 1: 'FADBD8', 2: 'FDEBD0', 3: 'FCF3CF', 4: 'D5F5E3' }, CHU_MUC = { 1: 'C0392B', 2: 'AF601A', 3: '9A7D0A', 4: '1E8449' };
      ds.forEach((x, i) => {
        const rr = i + 1, nen = { fgColor: { rgb: i % 2 ? 'F3EAFB' : 'FFFFFF' } };
        const cs = (wrap, hn) => ({ font: { sz: 10, color: { rgb: '2B1400' } }, fill: nen, alignment: { vertical: 'top', wrapText: wrap, horizontal: hn || 'left' }, border: vien('E4D9F0') });
        const v = [i + 1, x.ma, dmy(x.taoLuc.slice(0, 10)), x.chiNhanh, x.nhom, x.loai || '—', x.phong || '—', x.moTa || '—', MUC.find(m => m[0] === x.mucDo)[1], x.trangThai, x.dongLuc ? dmy(x.dongLuc.slice(0, 10)) : '', x.sla === 'dung' ? 'Đúng SLA' : x.sla === 'vp' ? 'Vi phạm' : ''];
        v.forEach((val, c) => { w3[XL.utils.encode_cell({ r: rr, c })] = { t: typeof val === 'number' ? 'n' : 's', v: val, s: cs(c === 7 || c === 5 || c === 6, (c === 0 || c === 8 || c === 11) ? 'center' : 'left') }; });
        w3[XL.utils.encode_cell({ r: rr, c: 8 })].s = { font: { bold: true, sz: 10, color: { rgb: CHU_MUC[x.mucDo] } }, fill: { fgColor: { rgb: NEN_MUC[x.mucDo] } }, alignment: { horizontal: 'center', vertical: 'top' }, border: vien('E4D9F0') };
        if (x.sla) w3[XL.utils.encode_cell({ r: rr, c: 11 })].s = { font: { bold: true, sz: 10, color: { rgb: x.sla === 'dung' ? '1E8449' : 'C0392B' } }, fill: { fgColor: { rgb: x.sla === 'dung' ? 'D5F5E3' : 'FADBD8' } }, alignment: { horizontal: 'center', vertical: 'top' }, border: vien('E4D9F0') };
        h3[rr] = Math.min(6, Math.max(1, Math.ceil(String(x.moTa || '').length / 48))) * 14 + 8;   // tối đa ~6 dòng
      });
      w3['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(ds.length, 1), c: TD.length - 1 } });
      w3['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 11 }, { wch: 18 }, { wch: 22 }, { wch: 26 }, { wch: 20 }, { wch: 50 }, { wch: 12 }, { wch: 20 }, { wch: 11 }, { wch: 10 }];
      w3['!autofilter'] = { ref: w3['!ref'] }; w3['!rows'] = h3.map(h => h ? { hpx: h } : undefined);
      XL.utils.book_append_sheet(wb, w3, 'Chi tiết ticket');
      // ── Báo cáo tuần cho quản lý vùng (29/12/2026): tổng hợp · tồn đọng ưu tiên · đã xử lý (nguyên nhân + giải pháp) · tham khảo
      if (d.ky) {
        const urlAnh = u => typeof driveImgUrl === 'function' ? driveImgUrl(u, 1600) : u;
        const DONG_TOI_DA = 6;   // ô nhiều chữ: giới hạn cao dòng ~6 dòng
        const taoSheet = (ten, tieuDe, phuDe, khoi, rong) => {
          const w = {}, hc = [], mg = []; let rr = 0;
          const o = (r2, c, v, st, lien) => { const x = { t: typeof v === 'number' ? 'n' : 's', v: v == null ? '' : v, s: st }; if (lien) x.l = { Target: lien }; w[XL.utils.encode_cell({ r: r2, c })] = x; };
          const nc = rong.length;
          for (let c = 0; c < nc; c++) o(rr, c, c ? '' : tieuDe, { font: { bold: true, sz: 16, color: { rgb: VANG } }, fill: { fgColor: { rgb: TIM } }, alignment: { vertical: 'center', indent: 1 } });
          mg.push({ s: { r: rr, c: 0 }, e: { r: rr, c: nc - 1 } }); hc[rr++] = 30;
          for (let c = 0; c < nc; c++) o(rr, c, c ? '' : phuDe, { font: { sz: 10, italic: true, color: { rgb: 'E3C9F5' } }, fill: { fgColor: { rgb: TIM2 } }, alignment: { vertical: 'center', indent: 1, wrapText: true } });
          mg.push({ s: { r: rr, c: 0 }, e: { r: rr, c: nc - 1 } }); hc[rr++] = 26; rr++;
          let dauBang = -1, cuoiBang = -1;
          khoi.forEach((k, bi) => {
            if (k.tieu) { for (let c = 0; c < nc; c++) o(rr, c, c ? '' : k.tieu, { font: { bold: true, sz: 12, color: { rgb: TIM } }, fill: { fgColor: { rgb: 'FFF4C2' } }, alignment: { vertical: 'center', indent: 1 } }); mg.push({ s: { r: rr, c: 0 }, e: { r: rr, c: nc - 1 } }); hc[rr++] = 24; }
            k.cot.forEach((x, c) => o(rr, c, x, { font: { bold: true, sz: 10.5, color: { rgb: VANG } }, fill: { fgColor: { rgb: TIM } }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true }, border: vien() }));
            if (bi === 0) dauBang = rr; hc[rr++] = 30;
            k.hang.forEach((h, i) => {
              let dong = 1;
              h.forEach((val, c) => {
                const x = (val && typeof val === 'object') ? val : { v: val };
                const so1 = typeof x.v === 'number';
                const st = Object.assign({ font: { sz: 10, color: { rgb: x.chu || '2B1400' }, bold: !!x.dam }, fill: { fgColor: { rgb: x.nen || (i % 2 ? 'F3EAFB' : 'FFFFFF') } }, alignment: { vertical: 'top', wrapText: true, horizontal: so1 || x.giua ? 'center' : 'left' }, border: vien('E4D9F0') }, {});
                o(rr, c, x.v, st, x.l);
                if (!so1) dong = Math.max(dong, Math.ceil(String(x.v || '').length / Math.max(8, (rong[c] || 12) * 1.05)) + String(x.v || '').split('\n').length - 1);
              });
              hc[rr++] = Math.min(DONG_TOI_DA, dong) * 14 + 8;
            });
            cuoiBang = rr - 1; rr++;
          });
          w['!ref'] = XL.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rr, 1), c: nc - 1 } });
          w['!cols'] = rong.map(x => ({ wch: x })); w['!merges'] = mg; w['!rows'] = hc.map(h => h ? { hpx: h } : undefined);
          if (khoi.length === 1 && khoi[0].loc) w['!autofilter'] = { ref: XL.utils.encode_range({ s: { r: dauBang, c: 0 }, e: { r: cuoiBang, c: nc - 1 } }) };
          XL.utils.book_append_sheet(wb, w, ten);
        };
        const phu = khoang + ' · ' + cnTen + ' · xuất lúc ' + chuNgay(d.taoLuc);
        const NEN = { 1: 'FADBD8', 2: 'FDEBD0', 3: 'FCF3CF', 4: 'D5F5E3' }, CH = { 1: 'C0392B', 2: 'AF601A', 3: '9A7D0A', 4: '1E8449' };
        const mucO = m => ({ v: (MUC.find(x => x[0] === m) || [, m])[1], dam: true, giua: true, nen: NEN[m], chu: CH[m] });
        const k = d.ky;
        const hangKy = (ten, o, quaHan) => [{ v: ten, dam: true }, o.tong, o[1] || 0, o[2] || 0, o[3] || 0, o[4] || 0, quaHan == null ? '—' : quaHan];
        const nnHang = Object.entries(k.nguyenNhan || {}).sort((a, b) => b[1] - a[1]).map(x => [x[0], x[1]]);
        taoSheet('Báo cáo tuần', 'BÁO CÁO TUẦN — BẢO TRÌ & SỬA CHỮA', phu, [
          { tieu: '1 · Tổng hợp trong kỳ', cot: ['Hạng mục', 'Tổng', 'Khẩn cấp', 'Cao', 'Trung bình', 'Thấp', 'Quá hạn SLA'],
            hang: [hangKy('Phát sinh trong kỳ (phiếu mới báo)', k.phatSinh), hangKy('Đã xử lý trong kỳ (kỹ thuật báo xong, kể cả phiếu cũ)', k.daXuLy, k.daXuLy.quaSla),
              hangKy('Tồn đọng đến cuối kỳ (kể cả phiếu từ trước)', k.tonDong, k.tonDong.quaSla),
              [{ v: 'Trong tồn đọng: phiếu báo từ trước kỳ', dam: false }, k.tonDong.cu, '', '', '', '', ''], [{ v: 'Chờ chi nhánh xác nhận / chờ đóng (không tính vào tồn đọng)' }, k.tonDong.choXacNhanDong, '', '', '', '', '']] },
          { tieu: '2 · Nguyên nhân của phiếu đã xử lý trong kỳ (kỹ thuật chọn khi báo xong; phiếu cũ chưa có thì "Chưa ghi nhận")', cot: ['Nguyên nhân', 'Số phiếu', '', '', '', '', ''], hang: nnHang.length ? nnHang.map(x => [x[0], x[1], '', '', '', '', '']) : [['Chưa có phiếu xử lý trong kỳ', 0, '', '', '', '', '']] }
        ], [58, 11, 12, 12, 13, 12, 14]);
        const canhBao = x => x.quaHanGio > 0 ? 'QUÁ HẠN SLA ' + (x.quaHanGio >= 48 ? Math.round(x.quaHanGio / 24) + ' ngày' : x.quaHanGio + ' giờ') : (x.tuoiNgay >= 7 ? 'Tồn ' + x.tuoiNgay + ' ngày' : 'Trong hạn');
        taoSheet('Tồn đọng ưu tiên', 'CẢNH BÁO — HẠNG MỤC CHƯA XỬ LÝ (ưu tiên từ trên xuống)', phu + ' · xếp theo mức độ, quá hạn SLA, tồn lâu', [{
          loc: true, cot: ['No', 'Mức độ', 'Cảnh báo', 'Mã sự cố', 'Chi nhánh', 'Nhóm lỗi', 'Loại sự cố', 'Phòng / Vị trí', 'Mô tả', 'Trạng thái', 'Ngày báo', 'Số ngày tồn', 'Trao đổi gần nhất'],
          hang: (d.dsTon || []).map((x, i) => [i + 1, mucO(x.mucDo), { v: canhBao(x), dam: x.quaHanGio > 0, chu: x.quaHanGio > 0 ? 'C0392B' : '2B1400' }, x.ma, x.chiNhanh, x.nhom, x.loai || '—', x.phong || '—', x.moTa || '—', x.trangThai, dmy((x.taoLuc || '').slice(0, 10)), x.tuoiNgay, x.traoDoi || ''])
        }], [5, 12, 20, 12, 18, 22, 22, 16, 46, 18, 11, 10, 40]);
        taoSheet('Đã xử lý', 'PHIẾU ĐÃ XỬ LÝ TRONG KỲ — NGUYÊN NHÂN & GIẢI PHÁP', phu + ' · "Chưa ghi nhận" = không có dữ liệu, không suy đoán', [{
          loc: true, cot: ['No', 'Mức độ', 'Mã sự cố', 'Chi nhánh', 'Nhóm lỗi', 'Loại sự cố', 'Phòng / Vị trí', 'Mô tả sự cố', 'Ngày báo', 'Ngày xong', 'Nguyên nhân', 'Giải pháp (kỹ thuật ghi khi báo xong)', 'Trạng thái'],
          hang: (d.dsXuLy || []).map((x, i) => [i + 1, mucO(x.mucDo), x.ma, x.chiNhanh, x.nhom, x.loai || '—', x.phong || '—', x.moTa || '—', dmy((x.taoLuc || '').slice(0, 10)), dmy((x.xongLuc || x.dongLuc || '').slice(0, 10)), x.nguyenNhan || 'Chưa ghi nhận', x.giaiPhap || 'Chưa ghi nhận', x.trangThai])
        }], [5, 12, 12, 18, 22, 22, 16, 44, 11, 11, 26, 44, 18]);
        // Tài liệu tham khảo: bảng mức độ + SLA đang áp dụng, và ảnh / trao đổi theo từng phiếu
        const moTaMuc = { 1: 'Nguy hiểm cho người/tài sản, cả chi nhánh ngừng bán, hoặc không khoá được chi nhánh.', 2: 'Ít nhất 1 phòng KHÔNG bán được, hoặc khu dùng chung bị ảnh hưởng nặng.', 3: 'Phòng VẪN bán được nhưng khách kém thoải mái / thiếu một phần.', 4: 'Chỉ thẩm mỹ, khách gần như không để ý — gộp đợt bảo trì định kỳ.' };
        const vistrung = {}, dsAnh = [];
        [].concat(d.dsTon || [], d.dsXuLy || [], d.chiTiet || []).forEach(x => { if (!vistrung[x.ma] && ((x.anhBaoLoi || []).length || (x.anhHoanThanh || []).length || x.traoDoi)) { vistrung[x.ma] = 1; dsAnh.push(x); } });
        const lk = (mang, ten) => (mang && mang.length) ? { v: ten + ' (' + mang.length + ' ảnh)', l: urlAnh(mang[0]), chu: '0563C1' } : { v: '—', giua: true };
        taoSheet('Tham khảo', 'TÀI LIỆU THAM KHẢO', phu, [
          { tieu: '1 · Cách phân mức độ và thời hạn xử lý (SLA) đang áp dụng', cot: ['Mức độ', 'Khi nào chọn', 'Thời hạn xử lý', ''], hang: MUC.map(m => [mucO(m[0]), moTaMuc[m[0]], gioSla(d.sla[m[0]]), '']) },
          { tieu: '2 · Ảnh và trao đổi theo từng phiếu (bấm vào chữ xanh để mở ảnh)', cot: ['Mã sự cố', 'Chi nhánh · mô tả', 'Ảnh báo lỗi', 'Ảnh sau khi xử lý'], hang: dsAnh.slice(0, 1500).map(x => [x.ma, x.chiNhanh + ' · ' + (x.moTa || '') + (x.traoDoi ? '\nTrao đổi: ' + x.traoDoi : ''), lk(x.anhBaoLoi, 'Xem ảnh báo lỗi'), lk(x.anhHoanThanh, 'Xem ảnh hoàn thành')]) }
        ], [24, 80, 28, 28]);
        wb.SheetNames = ['Báo cáo tuần', 'Tồn đọng ưu tiên', 'Đã xử lý', 'Dashboard', 'Theo chi nhánh', 'Chi tiết ticket', 'Tham khảo'];
      }
      XL.writeFile(wb, 'BMB-BaoCaoSuCo-' + (d.khoang.tu || 'tatca') + '_' + (d.khoang.den || ymd(new Date())) + '_xuat-' + dauGioFile() + '.xlsx');
      C.toast('Đã xuất báo cáo dashboard (' + ds.length + ' ticket chi tiết).', 'ok');
    } catch (e) { C.toast('Không xuất được Excel. Kiểm tra mạng rồi thử lại.', 'bad'); }
    finally { nut.disabled = false; }
  }

  window.BMB_MOD = window.BMB_MOD || {};
  window.BMB_MOD.baocao = {
    mo: function (khung, ctx) {
      C = ctx; K = khung;
      if (!DUNG || !K.querySelector('.mbc')) { DUNG = false; dung(); } else tai();
      C.baoView('');
    },
    dongKhiBack: function () { return false; }
  };
})();
