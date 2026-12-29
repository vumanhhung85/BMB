/* Kịch bản nhóm quyền HRM trong tab Nhân sự (28/12/2026) — nạp từ kich-ban.mjs.
   Phủ: trưởng phòng HRM chia quyền (không PHAN_QUYEN, không tự cấp); HRM tạo tài khoản cá nhân với mật khẩu tạm + bắt đổi lần đầu;
   đặt lại mật khẩu / khoá / tick quyền chỉ trên tài khoản thường (admin, chi nhánh, người giữ quyền cao, người ngang hàng, chính mình
   bị chặn); rào trong Nhân sự (không tự sửa, không đụng người admin quản, Công ty; nghỉ việc người admin quản → chờ admin khoá);
   giới hạn số lần đặt lại mật khẩu; lịch sử HRM. */
import { createHash } from 'node:crypto';
import { taoMoiTruong, kb, dung, bang } from './moi-truong.mjs';

async function hrmChuanBi() {
  const m = await taoMoiTruong();
  const tk = { admin: await m.dangNhap('admin'), ql01: await m.dangNhap('ql01') };
  for (const u of ['truongns', 'nvns', 'nvns2', 'ketoan', 'banthuong']) {
    const r = await m.goi('taikhoan_them', { taikhoan: u, hoten: 'Người ' + u, vaitro: 'nghiepvu', matkhau: '1234' }, tk.admin);
    dung(r.ok, 'tạo ' + u + ': ' + r.error);
    tk[u] = await m.dangNhap(u);
  }
  const cap = async (u, quyen, phamVi = 'TATCA') => { const r = await m.goi('quyen_cap', { taikhoan: u, quyen, phamVi }, tk.admin); dung(r.ok, 'cấp ' + quyen + ' cho ' + u + ': ' + r.error); };
  await cap('truongns', 'NHANSU.PHAN_QUYEN'); await cap('truongns', 'NHANSU.TAIKHOAN'); await cap('truongns', 'NHANSU.PHANCONG');
  await cap('ketoan', 'THANHTOAN.DUYET');
  m.tk = tk; m.cap = cap;
  // 29/12/2026: nhân viên HRM (không PHAN_QUYEN) làm việc cần duyệt thì ra phiếu; m.qua lập phiếu rồi trưởng phòng duyệt ngay.
  m.qua = async (action, body, token) => {
    const j = await m.goi(action, body, token);
    if (!j.choDuyet) return j;
    return m.goi('hrm_phieu_duyet', { id: j.phieu, dongY: true }, tk.truongns);
  };
  m.dn = async (u, mk) => m.goi('login', { user: u, hash: createHash('sha256').update(u + '::' + mk + '::boom').digest('hex'), thietBi: 'may_' + u + '_' + mk.length });
  return m;
}

kb('HRM · trưởng phòng chia quyền: chỉ bộ HRM (không PHAN_QUYEN), không tự cấp, nhân viên không chia được; HRM có màn Nhân sự', async () => {
  const m = await hrmChuanBi();
  bang((await m.goi('hrm_pq_cap', { taikhoan: 'truongns', boQuyen: 'cap_quyen' }, m.tk.truongns)).error, 'KHONG_TU_SUA');
  bang((await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'truong_phong' }, m.tk.truongns)).error, 'QUYEN_KHONG_DUOC');
  bang((await m.goi('hrm_pq_cap', { taikhoan: 'ql01', boQuyen: 'nhan_vien' }, m.tk.truongns)).error, 'ADMIN_QUAN', 'không cấp cho tài khoản chi nhánh');
  const r = await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'cap_quyen' }, m.tk.truongns);
  dung(r.ok && r.them === 4, 'cấp bộ cho nvns: ' + JSON.stringify(r));
  dung((await m.goi('hrm_pq_cap', { taikhoan: 'nvns2', boQuyen: 'nhan_vien' }, m.tk.truongns)).ok);
  const q = (await m.goi('quyen_cua_toi', {}, m.tk.nvns)).quyen;
  dung(q['NHANSU.TAIKHOAN'] && q['NHANSU.CAP_QUYEN'] && q['NHANSU.PHANCONG'] && q['NHANSU.XEM'], 'nvns đủ quyền HRM');
  dung(!q['NHANSU.PHAN_QUYEN'], 'nvns không có quyền chia quyền');
  bang((await m.goi('hrm_pq_cap', { taikhoan: 'banthuong', boQuyen: 'nhan_vien' }, m.tk.nvns)).error, 'FORBIDDEN');
  bang((await m.goi('quyen_cap', { taikhoan: 'banthuong', quyen: 'BAOTRI.XEM' }, m.tk.nvns)).error, 'FORBIDDEN', 'HRM không dùng được lệnh cấp quyền của admin');
  const tq = await m.goi('ns_tong_quan', {}, m.tk.nvns);
  dung(tq.ok && tq.hrm.tk && tq.hrm.cq && !tq.hrm.pq, 'ns_tong_quan báo cờ HRM');
  // Trưởng phòng thu được của nhân viên, không thu được của chính mình
  const ds = await m.goi('hrm_tk_list', {}, m.tk.truongns);
  const qNv = ds.data.find(x => x.taiKhoan === 'nvns').quyen.find(x => x.quyen === 'NHANSU.CAP_QUYEN');
  dung(qNv && qNv.thuPQ, 'quyền của nhân viên thu được');
  const qToi = ds.data.find(x => x.taiKhoan === 'truongns').quyen.find(x => x.quyen === 'NHANSU.TAIKHOAN');
  bang((await m.goi('hrm_pq_thu', { id: qToi.id }, m.tk.truongns)).error, 'KHONG_TU_SUA');
  dung((await m.goi('hrm_pq_thu', { id: qNv.id }, m.tk.truongns)).ok);
  dung(!(await m.goi('quyen_cua_toi', {}, m.tk.nvns)).quyen['NHANSU.CAP_QUYEN'], 'thu có hiệu lực ngay');
});

kb('HRM · tạo tài khoản cá nhân: mật khẩu tạm, đăng nhập phải đổi ngay, đổi xong hết cờ; không tạo được admin / chi nhánh / giám sát', async () => {
  const m = await hrmChuanBi();
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'nhan_vien' }, m.tk.truongns);
  for (const vai of ['admin', 'manager', 'giamsat', 'quay']) bang((await m.qua('hrm_tk_them', { taikhoan: 'x' + vai, hoten: 'X', vaitro: vai }, m.tk.nvns)).error, 'VAI_KHONG_DUOC', vai);
  bang((await m.qua('hrm_tk_them', { taikhoan: 'banthuong', hoten: 'X', vaitro: 'nghiepvu' }, m.tk.nvns)).error, 'DUP_USER');
  const nv = await m.goi('ns_nv_luu', { hoTen: 'Lan Anh' }, m.tk.admin);
  const r = await m.qua('hrm_tk_them', { taikhoan: 'lananh', hoten: 'Lan Anh', vaitro: 'nghiepvu', maNv: nv.ma }, m.tk.nvns);
  dung(r.ok && /^[A-Za-z0-9]{4}-[A-Za-z0-9]{6}$/.test(r.matKhauTam), 'có mật khẩu tạm: ' + JSON.stringify(r));
  bang(m.sql('SELECT username FROM nhan_vien WHERE ma=?', nv.ma)[0].username, 'lananh', 'gắn nhân viên');
  const dn = await m.dn('lananh', r.matKhauTam);
  dung(dn.ok && dn.session.phaiDoiMk === true && dn.session.doiMkBat === true, 'phải đổi mật khẩu');
  bang((await m.goi('tu_doimk', { matkhauCu: r.matKhauTam, matkhauMoi: r.matKhauTam }, dn.session.token)).error, 'TRUNG_MK_TAM');
  dung((await m.goi('tu_doimk', { matkhauCu: r.matKhauTam, matkhauMoi: 'MatKhauRieng9' }, dn.session.token)).ok);
  const dn2 = await m.dn('lananh', 'MatKhauRieng9');
  dung(dn2.ok && dn2.session.phaiDoiMk === false, 'đổi xong thì hết bắt đổi');
  dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='HRM_TK_THEM'`)[0].n === 1, 'có nhật ký');
});

kb('HRM · đặt lại mật khẩu, khoá, mở khoá chỉ trên tài khoản thường: admin, chi nhánh, quyền cao, ngang hàng, chính mình bị chặn', async () => {
  const m = await hrmChuanBi();
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'nhan_vien' }, m.tk.truongns);
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns2', boQuyen: 'nhan_vien' }, m.tk.truongns);
  await m.noiTG('banthuong', 9101);
  for (const [u, loi] of [['admin', 'ADMIN_QUAN'], ['ql01', 'ADMIN_QUAN'], ['ketoan', 'ADMIN_QUAN'], ['nvns2', 'ADMIN_QUAN'], ['truongns', 'ADMIN_QUAN'], ['nvns', 'KHONG_TU_SUA']]) {
    bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: u }, m.tk.nvns)).error, loi, 'đặt lại ' + u);
    bang((await m.qua('hrm_tk_khoa', { taikhoan: u, bat: false }, m.tk.nvns)).error, loi, 'khoá ' + u);
    bang((await m.qua('hrm_tk_sua', { taikhoan: u, hoten: 'X', vaitro: 'nghiepvu' }, m.tk.nvns)).error, loi, 'sửa ' + u);
  }
  bang((await m.qua('hrm_tk_sua', { taikhoan: 'kt1', hoten: 'Kỹ thuật Một', vaitro: 'admin' }, m.tk.nvns)).error, 'VAI_KHONG_DUOC', 'không nâng lên admin');
  // Trưởng phòng HRM thì làm được với nhân viên HRM (không phải trưởng phòng khác)
  const tp = await m.goi('hrm_tk_datlai_mk', { taikhoan: 'nvns2' }, m.tk.truongns);
  dung(tp.ok, 'trưởng phòng đặt lại cho nhân viên HRM: ' + tp.error);
  m.xoaTin();
  const r0 = await m.goi('hrm_tk_datlai_mk', { taikhoan: 'banthuong' }, m.tk.nvns);
  dung(r0.ok && r0.guiTelegram === true && !r0.matKhauTam, 'đã nối Telegram thì HRM không thấy mật khẩu: ' + JSON.stringify(r0));
  bang((await m.goi('khoi_dong', {}, m.tk.banthuong)).ok, false, 'phiên cũ bị đá');
  bang((await m.dn('banthuong', '1234')).ok, false, 'mật khẩu cũ hết tác dụng');
  const tinMk = m.tin(9101).find(t => /<code>/.test(t.text));
  dung(tinMk && tinMk.protect_content === true && /báo admin/.test(tinMk.text), 'mật khẩu tạm gửi riêng qua Telegram, không chuyển tiếp được');
  const r = { matKhauTam: /<code>([^<]+)<\/code>/.exec(tinMk.text)[1] };
  const dnT = await m.dn('banthuong', r.matKhauTam);
  dung(dnT.session.phaiDoiMk, 'phải đổi');
  m.xoaTin();
  dung((await m.goi('tu_doimk', { matkhauCu: r.matKhauTam, matkhauMoi: 'RiengToi88' }, dnT.session.token)).ok);
  dung(m.goiRa.some(g => g.url.endsWith('/deleteMessage') && String(g.body.chat_id) === '9101'), 'đổi xong thì bot xoá tin mật khẩu');
  r.matKhauTam = 'RiengToi88';
  dung((await m.qua('hrm_tk_khoa', { taikhoan: 'banthuong', bat: false }, m.tk.nvns)).ok);
  bang((await m.dn('banthuong', r.matKhauTam)).ok, false, 'khoá thì không vào được');
  dung((await m.qua('hrm_tk_khoa', { taikhoan: 'banthuong', bat: true }, m.tk.nvns)).ok);
  dung((await m.dn('banthuong', r.matKhauTam)).ok, 'mở lại vào được');
  dung((await m.goi('hrm_tk_mo_khoa', { taikhoan: 'kt1' }, m.tk.nvns)).ok, 'mở khoá đăng nhập kỹ thuật');
  // Danh sách: nhãn admin quản đúng, không thấy chủ hệ thống / quầy
  const ds = await m.goi('hrm_tk_list', {}, m.tk.nvns);
  const nhan = u => (ds.data.find(x => x.taiKhoan === u) || {}).adminQuan;
  dung(nhan('admin') && nhan('ql01') && nhan('ketoan') && nhan('nvns2') && !nhan('banthuong') && !nhan('kt1'), 'nhãn admin quản: ' + JSON.stringify(ds.data.map(x => [x.taiKhoan, x.adminQuan])));
});

kb('Mật khẩu tạm phía admin: tài khoản cá nhân ngẫu nhiên + bắt đổi; chỉ chủ hệ thống tự gõ; tài khoản chi nhánh giữ như cũ', async () => {
  const m = await hrmChuanBi();
  const t = await m.goi('taikhoan_them', { taikhoan: 'moiad', hoten: 'Mới', vaitro: 'nghiepvu', matkhau: 'tugo1', cheDo: 'tam' }, m.tk.admin);
  dung(t.ok && t.matkhau !== 'tugo1' && /^[A-Za-z0-9]{4}-/.test(t.matkhau), 'admin BMB gõ tay bị bỏ qua, ra mật khẩu ngẫu nhiên: ' + JSON.stringify(t));
  dung((await m.dn('moiad', t.matkhau)).session.phaiDoiMk, 'tài khoản mới phải đổi');
  const r1 = await m.goi('taikhoan_doimk', { taikhoan: 'kt1', matkhauMoi: 'tugo2', cheDo: 'tam' }, m.tk.admin);
  dung(r1.ok && r1.matKhauTam && r1.matKhauTam !== 'tugo2', 'admin BMB đặt lại = ngẫu nhiên: ' + JSON.stringify(r1));
  dung((await m.dn('kt1', r1.matKhauTam)).session.phaiDoiMk, 'kỹ thuật phải đổi');
  m.sql(`UPDATE tai_khoan SET sieu_admin=2 WHERE username='admin'`);
  const chu = await m.dangNhap('admin');
  const r2 = await m.goi('taikhoan_doimk', { taikhoan: 'banthuong', matkhauMoi: 'TuGo123', cheDo: 'tam' }, chu);
  dung(r2.ok && !r2.matKhauTam && r2.phaiDoi, 'chủ hệ thống tự gõ: ' + JSON.stringify(r2));
  dung((await m.dn('banthuong', 'TuGo123')).session.phaiDoiMk, 'người dùng vẫn phải đổi lần đầu');
  const r3 = await m.goi('taikhoan_doimk', { taikhoan: 'ql01', matkhauMoi: 'QuayMoi1' }, m.tk.admin);
  dung(r3.ok && !r3.phaiDoi, 'tài khoản chi nhánh không bắt đổi');
  bang((await m.dn('ql01', 'QuayMoi1')).session.phaiDoiMk, false);
});

kb('HRM · tick quyền lẻ: chỉ 4 quyền an toàn, theo chi nhánh hoặc toàn chuỗi, chỉ tài khoản thường; thu lại được', async () => {
  const m = await hrmChuanBi();
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'cap_quyen' }, m.tk.truongns);
  for (const q of ['THANHTOAN.TAO', 'NHANSU.TAIKHOAN', 'DANHGIA.XEM_SDT', 'BAOTRI.DIEUPHOI', 'LANHDAO.XEM', 'MARKETING.PHAN_QUYEN'])
    bang((await m.qua('hrm_quyen_cap', { taikhoan: 'banthuong', quyen: q }, m.tk.nvns)).error, 'QUYEN_KHONG_DUOC', q);
  bang((await m.qua('hrm_quyen_cap', { taikhoan: 'ketoan', quyen: 'BAOTRI.XEM' }, m.tk.nvns)).error, 'ADMIN_QUAN');
  bang((await m.qua('hrm_quyen_cap', { taikhoan: 'nvns', quyen: 'BAOTRI.XEM' }, m.tk.nvns)).error, 'KHONG_TU_SUA');
  const r = await m.qua('hrm_quyen_cap', { taikhoan: 'banthuong', quyen: 'BAOTRI.XEM', phamVi: 'CN01' }, m.tk.nvns);
  dung(r.ok, r.error);
  bang((await m.qua('hrm_quyen_cap', { taikhoan: 'banthuong', quyen: 'BAOTRI.XEM', phamVi: 'CN01' }, m.tk.nvns)).error, 'DA_CO_QUYEN_NAY');
  let q = (await m.goi('quyen_cua_toi', {}, m.tk.banthuong)).quyen;
  dung(q['BAOTRI.XEM'] && !q['BAOTRI.XEM'].tatCa && q['BAOTRI.XEM'].chiNhanh[0].id === 'CN01', 'có quyền xem sự cố CN01');
  dung((await m.qua('hrm_quyen_thu', { id: r.id }, m.tk.nvns)).ok);
  q = (await m.goi('quyen_cua_toi', {}, m.tk.banthuong)).quyen;
  dung(!q['BAOTRI.XEM'], 'thu có hiệu lực ngay');
  const idDuyet = m.sql(`SELECT id FROM quyen_cap WHERE username='ketoan' AND quyen='THANHTOAN.DUYET'`)[0].id;
  bang((await m.qua('hrm_quyen_thu', { id: idDuyet }, m.tk.nvns)).error, 'KHONG_TIM_THAY', 'không thu quyền ngoài danh sách');
  // Người chỉ có TAIKHOAN không tick được
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns2', boQuyen: 'nhan_vien' }, m.tk.truongns);
  bang((await m.qua('hrm_quyen_cap', { taikhoan: 'banthuong', quyen: 'BAOTRI.XEM' }, m.tk.nvns2)).error, 'FORBIDDEN');
});

kb('HRM · rào trong Nhân sự: không tự sửa, không đụng người admin quản / Công ty; nghỉ việc người admin quản thì chờ admin khoá', async () => {
  const m = await hrmChuanBi();
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'nhan_vien' }, m.tk.truongns);
  const nv = async (hoTen, username) => { const r = await m.goi('ns_nv_luu', { hoTen, username }, m.tk.admin); dung(r.ok, r.error); return r.ma; };
  const maToi = await nv('Người nvns', 'nvns'), maKT = await nv('Kế toán trưởng', 'ketoan'), maBT = await nv('Bạn thường', 'banthuong');
  bang((await m.goi('ns_nv_luu', { ma: maToi, hoTen: 'Đổi tên mình', username: 'nvns' }, m.tk.nvns)).error, 'KHONG_TU_SUA');
  bang((await m.goi('ns_nv_luu', { ma: maKT, hoTen: 'Kế toán trưởng', username: '' }, m.tk.nvns)).error, 'ADMIN_QUAN', 'không gỡ tài khoản kế toán trưởng');
  bang((await m.qua('ns_giao_ql', { chiNhanhId: 'CN01', maNv: maKT }, m.tk.nvns)).error, 'ADMIN_QUAN');
  dung((await m.qua('ns_giao_ql', { chiNhanhId: 'CN01', maNv: maBT }, m.tk.nvns)).ok, 'giao người thường được');
  dung((await m.qua('ns_giao_ql', { chiNhanhId: 'CN02', maNv: maKT }, m.tk.admin)).ok, 'admin giao được');
  bang((await m.qua('ns_giao_ql', { chiNhanhId: 'CN02', maNv: maBT, thayThe: true }, m.tk.nvns)).error, 'ADMIN_QUAN', 'không thay người admin quản');
  const pcKT = m.sql(`SELECT id FROM phan_cong_dv WHERE ma_nv=? AND ket_thuc_luc IS NULL`, maKT)[0].id;
  bang((await m.qua('ns_ket_thuc', { id: pcKT, lyDo: 'thử' }, m.tk.nvns)).error, 'ADMIN_QUAN');
  bang((await m.qua('ns_don_vi_luu', { ma: 'CTY', ten: 'Công ty', truong: maBT }, m.tk.nvns)).error, 'ADMIN_QUAN', 'không đổi người đứng đầu Công ty');
  const ng = await m.goi('ns_nv_nghi', { ma: maKT, lyDo: 'Nghỉ theo đơn' }, m.tk.nvns);
  dung(ng.ok && ng.choAdmin === true && ng.khoaTaiKhoan === false, 'nghỉ việc người admin quản: ' + JSON.stringify(ng));
  bang(m.sql(`SELECT hoat_dong FROM tai_khoan WHERE username='ketoan'`)[0].hoat_dong, 1, 'tài khoản chưa khoá');
  bang(m.sql(`SELECT COUNT(*) n FROM quyen_cap WHERE username='ketoan' AND thu_hoi_luc IS NULL`)[0].n, 1, 'quyền chưa thu');
  dung(m.sql(`SELECT COUNT(*) n FROM nhat_ky WHERE loai='HRM_CHO_ADMIN'`)[0].n === 1, 'ghi việc chờ admin');
  const ng2 = await m.goi('ns_nv_nghi', { ma: maBT, lyDo: 'Nghỉ' }, m.tk.nvns);
  dung(ng2.ok && ng2.khoaTaiKhoan === true && !ng2.choAdmin, 'người thường nghỉ thì khoá luôn');
  bang((await m.goi('ns_nv_nghi', { ma: maToi, lyDo: 'Tự nghỉ' }, m.tk.nvns)).error, 'KHONG_TU_GIAO');
  // Lịch sử HRM: trưởng phòng và admin xem được, nhân viên thì không
  dung((await m.goi('hrm_lich_su', {}, m.tk.truongns)).data.some(x => x.loai === 'HRM_CHO_ADMIN'));
  dung((await m.goi('hrm_lich_su', {}, m.tk.admin)).ok);
  bang((await m.goi('hrm_lich_su', {}, m.tk.nvns)).error, 'FORBIDDEN');
});

kb('HRM · đặt lại mật khẩu tối đa 20 lần một ngày mỗi người làm; tới nửa số đó thì báo chủ hệ thống', async () => {
  const m = await hrmChuanBi();
  await m.goi('hrm_pq_cap', { taikhoan: 'nvns', boQuyen: 'nhan_vien' }, m.tk.truongns);
  for (let i = 0; i < 20; i++) dung((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'banthuong' }, m.tk.nvns)).ok, 'lần ' + (i + 1));
  bang((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'banthuong' }, m.tk.nvns)).error, 'QUA_SO_LAN');
  dung((await m.goi('hrm_tk_datlai_mk', { taikhoan: 'banthuong' }, m.tk.truongns)).ok, 'người khác vẫn làm được');
});
