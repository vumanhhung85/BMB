/* ═════════════════════════════════════════════════════════════════
   MẪU 3D cho sơ đồ văn phòng (trang Điều hành) — 28/12/2026.
   Dựng lại theo 5 ảnh mẫu anh Hưng duyệt: nam văn phòng, nữ văn phòng, nam kỹ thuật (chibi đầu to),
   nhà Boom Music Box (tím, viền neon, micro trên mái), nhà Sleepbox (trắng xanh, trăng và mây trên mái).
   Thêm 1 kiểu "chung" (áo thun tím, mũ lưỡi trai) cho người chưa ghi giới tính trong Nhân sự: không đoán nam nữ theo tên.
   Mỗi mẫu dựng 1 lần từ khối cơ bản rồi GỘP theo vật liệu (mỗi người ~10 lần vẽ, mỗi nhà ~16) để máy yếu vẫn chạy.
   Sau này có tệp .glb thật thì thay ở đây, dieuhanh-vp.js không phải sửa.
   Đăng ký window.BMB_MDH_MAU = { tao(THREE) → { nguoi(n, tuyChon), nha(cn, tuyChon), kieu(n), giaiPhong() } }.
   ═════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

  /** Kiểu hình người: kỹ thuật theo chức danh (trừ người đứng đầu: trưởng nhóm, trưởng phòng, quản lý… mặc đồ văn phòng,
   *  anh Hưng chốt 28/12); còn lại theo ô Giới tính, chưa ghi thì kiểu chung. */
  function kieuNguoi(n) {
    const cd = norm(n && n.chucDanh);
    const dungDau = (n && n.vai === 'quan_ly') || /truong|leader|quan ly|giam doc|lead\b/.test(cd);
    if (!dungDau && /ky thuat|bao tri|sua chua|ky su|dien lanh|it\b/.test(cd)) return 'kythuat';
    return n && n.gioiTinh === 'nam' ? 'nam' : n && n.gioiTinh === 'nu' ? 'nu' : 'chung';
  }

  function tao(T) {
    const huy = [];
    const giu = x => { huy.push(x); return x; };

    /* ─── bảng màu: mỗi mẫu gộp còn 2 hình (thường + phát sáng) tô màu theo đỉnh → mỗi người 1 lần vẽ, mỗi nhà 4 ─── */
    const VL = {};
    const vl = (k, mau, them) => { VL[k] = { mau: new T.Color(mau), phat: !!(them && them.phat) }; };
    const sang = () => ({ phat: true });
    const VL_THUONG = giu(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 }));
    const VL_PHAT = giu(new T.MeshBasicMaterial({ vertexColors: true }));
    vl('da', 0xf7d2b4, { roughness: 0.62 }); vl('ma', 0xf7a3ad, { roughness: 0.8 });
    vl('toc', 0x17110e, { roughness: 0.55 }); vl('mat', 0x2a1912, { roughness: 0.25 }); vl('trang', 0xffffff, { roughness: 0.3 });
    vl('mieng', 0xd94a60, { roughness: 0.45 }); vl('rang', 0xfffaf5, { roughness: 0.4 });
    vl('ao', 0xf1eef9, { roughness: 0.75 }); vl('quan', 0x24285a); vl('giay', 0x18181d, { roughness: 0.35 });
    vl('den', 0x1b1b20, { roughness: 0.5 }); vl('bac', 0xc9ccd6, { metalness: 0.85, roughness: 0.3 }); vl('tim', 0x6a1fa0, { roughness: 0.6 });
    vl('kt', 0x1f2b63); vl('phanQuang', 0xffd21a, sang(0x8a6d00, 0.35)); vl('xam', 0xb9bdc8, { metalness: 0.4, roughness: 0.35 });
    vl('mu', 0xffc81a, { roughness: 0.32 }); vl('do', 0xd9262e, { roughness: 0.4 }); vl('ung', 0x2f3138, { roughness: 0.6 });
    // nhà karaoke
    vl('tuongTim', 0x5c22a6, { roughness: 0.55 }); vl('maiTim', 0x47188a, { roughness: 0.5 }); vl('vienTim', 0x2c0f55, { roughness: 0.5 });
    vl('neonHong', 0xff4fd8, sang(0xff2fc8, 1.15)); vl('neonXanh', 0x38e3ff, sang(0x18c8ff, 1.1));
    vl('kinh', 0xffad42, sang(0xff8a1c, 0.95)); vl('bienToi', 0x2a0b50, { roughness: 0.4 });
    vl('nen', 0x9b91b6, { roughness: 0.9 }); vl('chau', 0xf6f3fa, { roughness: 0.6 }); vl('la', 0x66c73a, { roughness: 0.8 });
    vl('mic', 0xd3d5df, { metalness: 0.9, roughness: 0.22 }); vl('luoi', 0x2b2c36, { metalness: 0.5, roughness: 0.4 });
    vl('dieuHoa', 0xf2f3f6, { roughness: 0.5 });
    // nhà sleepbox
    vl('trangNha', 0xf4f2f8, { roughness: 0.6 }); vl('xanh', 0x3d7ad8, { roughness: 0.55 }); vl('xanhDam', 0x2a5fc8, { roughness: 0.5 });
    vl('khungXanh', 0x1d3a78, { roughness: 0.5 }); vl('kem', 0xfff3c8, { roughness: 0.5 }); vl('vienAm', 0xffe7a0, sang(0xffcf5a, 0.75));
    vl('may', 0xf4f7ff, { roughness: 0.9 }); vl('trang2', 0xfff7e8, sang(0x806a3a, 0.25)); vl('trangVang', 0xffd34a, sang(0xffb800, 0.65));
    vl('zz', 0x2e5fd8, sang(0x1a3fa0, 0.35));
    vl('ban', 0xe4dcef); vl('chanBan', 0xc9bedb); vl('manHinh', 0x9fd8ff, sang());

    /* ─── khối cơ bản. XA = bản ít chi tiết cho lúc nhìn từ xa (tự đổi theo khoảng cách camera) ─── */
    let XA = false;
    const hopTron = (w, h, d, r, s) => {          // hộp bo góc: đẩy đỉnh của hộp chia lưới ra mặt cầu bán kính r
      s = XA ? 1 : s || 3; r = Math.min(r == null ? 0.04 : r, w / 2, h / 2, d / 2);
      const g = new T.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, v = new T.Vector3(), tr = new T.Vector3();
      const a = [w / 2 - r, h / 2 - r, d / 2 - r];
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        tr.set(Math.max(-a[0], Math.min(a[0], v.x)), Math.max(-a[1], Math.min(a[1], v.y)), Math.max(-a[2], Math.min(a[2], v.z)));
        v.sub(tr); if (v.lengthSq() > 1e-12) v.setLength(r); v.add(tr); p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    };
    const cau = (r, w, h, a, b, c, d) => new T.SphereGeometry(r, XA ? 7 : Math.min(w || 14, 16), XA ? 5 : Math.min(h || 10, 11), a, b, c, d);
    const tru = (r1, r2, h, s) => new T.CylinderGeometry(r1, r2, h, XA ? 7 : Math.min(s || 14, 24));
    const ong = (r, h) => new T.CapsuleGeometry(r, h, XA ? 2 : 4, XA ? 6 : 10);
    const vong = (r, t, s, cung) => new T.TorusGeometry(r, t, XA ? 4 : 6, XA ? 10 : Math.min(s || 24, 24), cung);

    /** Đặt một khối vào nhóm dựng mẫu: k = khoá vật liệu, o = {x,y,z, rx,ry,rz, sx,sy,sz, cha, nhin}. */
    function dat(nhom, g, k, o) {
      o = o || {};
      const m = new T.Mesh(g); m.userData.k = k;
      m.position.set(o.x || 0, o.y || 0, o.z || 0);
      m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
      m.scale.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1);
      (o.cha || nhom).add(m);
      if (o.nhin) m.lookAt(o.nhin);
      return m;
    }
    /** Gộp mọi khối thành ít hình (giữ vị trí/xoay/co giãn, màu ghi vào từng đỉnh): '_t' thường, '_p' phát sáng;
     *  khoá trong tach giữ riêng (để đổi màu mái khi chi nhánh thiếu quản lý). → Map nhóm → BufferGeometry. */
    function gop(nhom, tach) {
      nhom.updateMatrixWorld(true);
      const bo = new Map();
      nhom.traverse(o => {
        if (!o.isMesh) return;
        const k = o.userData.k, mau = VL[k] || { mau: new T.Color(0xff00ff), phat: false };
        const nhomK = tach && tach.includes(k) ? k : mau.phat ? '_p' : '_t';
        const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
        g.applyMatrix4(o.matrixWorld);
        (bo.get(nhomK) || bo.set(nhomK, []).get(nhomK)).push({ g, mau: mau.mau });
        o.geometry.dispose();
      });
      const kq = new Map();
      for (const [k, ds] of bo) {
        let n = 0; ds.forEach(x => { n += x.g.attributes.position.count; });
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
        let i = 0;
        ds.forEach(({ g, mau }) => {
          const c = g.attributes.position.count;
          pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3);
          for (let j = 0; j < c; j++) { col[(i + j) * 3] = mau.r; col[(i + j) * 3 + 1] = mau.g; col[(i + j) * 3 + 2] = mau.b; }
          i += c; g.dispose();
        });
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
        g.computeBoundingSphere(); kq.set(k, giu(g));
      }
      return kq;
    }

    /* ─── người ─── */
    const DAU = { y: 1.16, rx: 0.36, ry: 0.345, rz: 0.345 };
    /** Điểm trên mặt (x, y) của đầu + hướng pháp tuyến, để đặt mắt, miệng, má sát mặt. */
    function matDau(x, y, noi) {
      const dy = y - DAU.y, t = 1 - (x / DAU.rx) ** 2 - (dy / DAU.ry) ** 2;
      const z = DAU.rz * Math.sqrt(Math.max(0.02, t));
      const p = new T.Vector3(x, y, z + (noi || 0));
      const n = new T.Vector3(x / DAU.rx ** 2, dy / DAU.ry ** 2, z / DAU.rz ** 2).normalize();
      return { p, nhin: p.clone().add(n) };
    }
    function khuonMat(g, nu) {
      dat(g, new T.SphereGeometry(1, XA ? 12 : 20, XA ? 9 : 14), 'da', { y: DAU.y, sx: DAU.rx, sy: DAU.ry, sz: DAU.rz });
      [-1, 1].forEach(s => {
        dat(g, cau(0.075, 12, 10), 'da', { x: s * 0.35, y: 1.13, sz: 0.55 });                                   // tai
        const m = matDau(s * 0.125, 1.125, -0.012);                                                               // mắt to tròn
        dat(g, cau(0.068, 16, 12), 'mat', { x: m.p.x, y: m.p.y, z: m.p.z, sx: 0.85, sy: 1.15, sz: 0.45, nhin: m.nhin });
        if (!XA) {
        const h = matDau(s * 0.105, 1.155, 0.012);
        dat(g, cau(0.022, 8, 6), 'trang', { x: h.p.x, y: h.p.y, z: h.p.z, sz: 0.5, nhin: h.nhin });
        const h2 = matDau(s * 0.14, 1.1, 0.01);
        dat(g, cau(0.011, 6, 5), 'trang', { x: h2.p.x, y: h2.p.y, z: h2.p.z, nhin: h2.nhin });
        }
        const ma = matDau(s * 0.205, 1.035, 0.002);                                                              // má hồng
        dat(g, cau(0.05, 12, 8), 'ma', { x: ma.p.x, y: ma.p.y, z: ma.p.z, sx: 1.3, sz: 0.18, nhin: ma.nhin });
        const may = matDau(s * 0.13, 1.235, 0.008);                                                              // lông mày đậm
        dat(g, hopTron(0.12, nu ? 0.022 : 0.032, 0.03, 0.012, 2), 'toc', { x: may.p.x, y: may.p.y, z: may.p.z, rz: s * (nu ? 0.12 : 0.06), nhin: may.nhin });
        if (nu && !XA) { const l = matDau(s * 0.185, 1.155, 0.004); dat(g, hopTron(0.05, 0.016, 0.02, 0.006, 2), 'toc', { x: l.p.x, y: l.p.y, z: l.p.z, rz: s * -0.5, nhin: l.nhin }); }
      });
      const mi = matDau(0, 1.0, -0.004);                                                                          // miệng cười mở
      const mieng = dat(g, new T.CircleGeometry(0.075, 18, Math.PI, Math.PI), 'mieng', { x: mi.p.x, y: mi.p.y, z: mi.p.z, nhin: mi.nhin });
      mieng.updateMatrix();
      const ra = matDau(0, 1.004, 0.002);
      if (!XA) dat(g, hopTron(0.1, 0.022, 0.012, 0.006, 2), 'rang', { x: ra.p.x, y: ra.p.y - 0.012, z: ra.p.z, nhin: ra.nhin });
      dat(g, tru(0.065, 0.07, 0.1), 'da', { y: 0.83 });                                                           // cổ
    }
    /** Tay hơi dang (dáng chữ A): ống tay áo, cổ tay áo, bàn tay; daiTay = có dải phản quang (kỹ thuật). */
    function haiTay(g, ao, daiTay, ngan) {
      [-1, 1].forEach(s => {
        const vai = new T.Group(); vai.position.set(s * 0.215, 0.83, 0); vai.rotation.z = s * 0.26; g.add(vai);
        dat(g, ong(0.06, ngan ? 0.12 : 0.24), ao, { cha: vai, y: ngan ? -0.12 : -0.18 });
        if (!ngan) dat(g, tru(0.066, 0.066, 0.05), ao, { cha: vai, y: -0.31 });
        if (daiTay) { dat(g, tru(0.066, 0.066, 0.035), 'phanQuang', { cha: vai, y: -0.2 }); dat(g, tru(0.0665, 0.0665, 0.015), 'xam', { cha: vai, y: -0.2 }); }
        dat(g, cau(0.058, 12, 10), 'da', { cha: vai, y: ngan ? -0.27 : -0.37, sx: 0.9, sz: 0.8 });
        if (ngan) dat(g, ong(0.05, 0.12), 'da', { cha: vai, y: -0.2 });
      });
    }
    function chanQuan(g, mau, giay, dai) {
      [-1, 1].forEach(s => {
        dat(g, tru(0.088, 0.1, 0.4), mau, { x: s * 0.1, y: 0.3 });
        if (dai) { [0.17, 0.24].forEach(y => dat(g, tru(0.103, 0.103, 0.035), 'phanQuang', { x: s * 0.1, y })); dat(g, tru(0.104, 0.104, 0.018), 'xam', { x: s * 0.1, y: 0.205 }); }
        dat(g, hopTron(0.17, giay === 'ung' ? 0.13 : 0.1, 0.27, 0.045), giay, { x: s * 0.1, y: giay === 'ung' ? 0.065 : 0.05, z: 0.035 });
        if (giay === 'ung') dat(g, hopTron(0.08, 0.012, 0.09, 0.004, 2), 'phanQuang', { x: s * 0.1, y: 0.132, z: 0.09 });
      });
      dat(g, hopTron(0.36, 0.14, 0.24, 0.06), mau, { y: 0.47 });
    }
    function toc(g, kieu) {
      if (kieu === 'nam') {
        dat(g, cau(0.375, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36), 'toc', { y: DAU.y + 0.02, sy: 0.98 });                       // đỉnh
        dat(g, cau(0.372, 24, 14, Math.PI * 0.86, Math.PI * 1.28, 0, Math.PI * 0.68), 'toc', { y: DAU.y, z: -0.012, sy: 0.98 });                  // sau gáy
        dat(g, cau(0.2, 16, 12), 'toc', { y: DAU.y + 0.3, z: 0.08, sx: 1.7, sy: 0.75, sz: 1.2, rx: -0.25, rz: 0.12 });           // mái phồng
        dat(g, cau(0.12, 12, 10), 'toc', { x: 0.11, y: DAU.y + 0.27, z: 0.24, sx: 1.6, sy: 0.6, rz: -0.35 });                    // mái rẽ ngôi
        [-1, 1].forEach(s => dat(g, cau(0.13, 12, 10), 'toc', { x: s * 0.29, y: DAU.y + 0.13, z: 0.02, sx: 0.55, sy: 1.1 }));   // hai bên thái dương
      } else if (kieu === 'nu') {
        dat(g, cau(0.39, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.4), 'toc', { y: DAU.y + 0.02 });
        dat(g, cau(0.405, 26, 18, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.82), 'toc', { y: DAU.y - 0.02, sx: 1.08 });      // tóc bob ngang vai
        [-1, 1].forEach(s => dat(g, cau(0.15, 14, 12), 'toc', { x: s * 0.33, y: DAU.y - 0.22, z: 0.02, sx: 0.55, sy: 1.25 }));   // đuôi tóc ôm má
        dat(g, cau(0.17, 16, 12), 'toc', { x: -0.09, y: DAU.y + 0.25, z: 0.2, sx: 1.6, sy: 0.5, sz: 0.75, rz: 0.42 });             // mái lệch
        dat(g, cau(0.12, 12, 10), 'toc', { x: 0.13, y: DAU.y + 0.28, z: 0.17, sx: 1.4, sy: 0.45, sz: 0.7, rz: -0.3 });
      } else if (kieu === 'kythuat') {
        dat(g, cau(0.365, 22, 12, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.45, Math.PI * 0.18), 'toc', { y: DAU.y });           // tóc lộ dưới mũ
        [-1, 1].forEach(s => dat(g, cau(0.1, 10, 8), 'toc', { x: s * 0.3, y: DAU.y + 0.12, z: 0.06, sx: 0.5, sy: 1.1 }));
      } else {
        dat(g, cau(0.365, 22, 12, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.42, Math.PI * 0.2), 'toc', { y: DAU.y });
      }
    }
    function muBaoHiem(g) {
      dat(g, cau(0.405, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), 'mu', { y: DAU.y + 0.09, sy: 0.9 });
      dat(g, tru(0.47, 0.47, 0.035, 32), 'mu', { y: DAU.y + 0.09, z: 0.05, sz: 1.08 });                                      // vành
      dat(g, vong(0.395, 0.045, 20, Math.PI * 0.8), 'mu', { y: DAU.y + 0.09, ry: Math.PI / 2, rz: Math.PI * 0.1, sy: 0.9 });     // gờ giữa chạy theo vòm mũ
      [-1, 1].forEach(s => dat(g, vong(0.39, 0.026, 18, Math.PI * 0.7), 'mu', { y: DAU.y + 0.09, ry: Math.PI / 2, rz: Math.PI * 0.15, sy: 0.88, rx: s * 0.42 }));
      dat(g, tru(0.36, 0.36, 0.03, 24), 'ung', { y: DAU.y + 0.02, z: -0.05 });                                               // quai trong
    }
    function muLuoiTrai(g) {
      dat(g, cau(0.385, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), 'tim', { y: DAU.y + 0.05 });
      dat(g, hopTron(0.42, 0.03, 0.26, 0.012, 3), 'tim', { y: DAU.y + 0.2, z: 0.36, rx: 0.12 });
      dat(g, cau(0.04, 8, 6), 'tim', { y: DAU.y + 0.43 });
    }

    function banLamViec(g) {
      // bàn đặt trước mặt, màn hình quay về phía người ngồi (nhìn từ ngoài thấy lưng màn hình)
      dat(g, hopTron(1.2, 0.07, 0.62, 0.02, 2), 'ban', { y: 0.55, z: 0.55 });
      dat(g, hopTron(1.1, 0.5, 0.05, 0.01, 1), 'chanBan', { y: 0.27, z: 0.83 });
      [-1, 1].forEach(s => dat(g, hopTron(0.05, 0.5, 0.56, 0.01, 1), 'chanBan', { x: s * 0.56, y: 0.27, z: 0.55 }));
      dat(g, hopTron(0.06, 0.1, 0.06, 0.01, 1), 'den', { y: 0.63, z: 0.76 });
      dat(g, hopTron(0.44, 0.27, 0.04, 0.015, 2), 'den', { y: 0.8, z: 0.78 });
      dat(g, new T.PlaneGeometry(0.39, 0.22), 'manHinh', { y: 0.8, z: 0.758, ry: Math.PI });
      dat(g, hopTron(0.34, 0.02, 0.12, 0.008, 1), 'den', { y: 0.6, z: 0.42 });                                            // bàn phím
      dat(g, hopTron(0.16, 0.12, 0.16, 0.03, 2), 'tim', { x: 0.42, y: 0.65, z: 0.5 });                                    // cốc tím BMB
    }
    function dungNguoi(kieu, coBan) {
      const g = new T.Group();
      if (coBan) banLamViec(g);
      if (kieu === 'nam') {
        chanQuan(g, 'quan', 'giay');
        dat(g, hopTron(0.38, 0.05, 0.25, 0.02), 'den', { y: 0.545 });                                                         // thắt lưng
        dat(g, hopTron(0.07, 0.045, 0.02, 0.008, 2), 'bac', { y: 0.545, z: 0.128 });
        dat(g, hopTron(0.4, 0.32, 0.26, 0.09), 'ao', { y: 0.715 });                                                          // sơ mi trắng
        dat(g, hopTron(0.075, 0.075, 0.01, 0.01, 2), 'ao', { x: 0.1, y: 0.75, z: 0.132 });                                  // túi áo
        dat(g, hopTron(0.065, 0.25, 0.022, 0.012, 2), 'tim', { y: 0.7, z: 0.134, sx: 1, rz: 0 });                            // cà vạt tím
        dat(g, hopTron(0.06, 0.05, 0.03, 0.012, 2), 'tim', { y: 0.84, z: 0.125 });
        [-1, 1].forEach(s => dat(g, hopTron(0.09, 0.05, 0.02, 0.008, 2), 'ao', { x: s * 0.06, y: 0.855, z: 0.115, rz: s * 0.55 }));   // cổ áo
        haiTay(g, 'ao');
      } else if (kieu === 'nu') {
        [-1, 1].forEach(s => {
          dat(g, tru(0.05, 0.058, 0.26), 'da', { x: s * 0.075, y: 0.2 });
          dat(g, hopTron(0.11, 0.07, 0.2, 0.03), 'giay', { x: s * 0.075, y: 0.035, z: 0.03 });                                 // giày gót thấp
          dat(g, tru(0.025, 0.02, 0.06), 'giay', { x: s * 0.075, y: 0.03, z: -0.05 });
        });
        dat(g, tru(0.175, 0.16, 0.34, 22), 'tim', { y: 0.45, sz: 0.78 });                                                    // chân váy bút chì tím
        dat(g, hopTron(0.36, 0.3, 0.24, 0.1), 'ao', { y: 0.72 });                                                            // sơ mi trắng
        if (!XA) [0.8, 0.73, 0.66].forEach(y => dat(g, cau(0.012, 6, 5), 'trang', { y, z: 0.122 }));                                  // hàng cúc
        [-1, 1].forEach(s => dat(g, hopTron(0.08, 0.045, 0.02, 0.008, 2), 'ao', { x: s * 0.055, y: 0.85, z: 0.11, rz: s * 0.65 }));
        haiTay(g, 'ao');
      } else if (kieu === 'kythuat') {
        chanQuan(g, 'kt', 'ung', true);
        dat(g, hopTron(0.42, 0.35, 0.28, 0.09), 'kt', { y: 0.715 });                                                         // áo liền quần xanh đậm
        dat(g, hopTron(0.43, 0.04, 0.29, 0.02), 'phanQuang', { y: 0.8 }); dat(g, hopTron(0.432, 0.016, 0.292, 0.008, 2), 'xam', { y: 0.8 });
        [-1, 1].forEach(s => { dat(g, hopTron(0.1, 0.08, 0.012, 0.01, 2), 'kt', { x: s * 0.1, y: 0.74, z: 0.142 });           // túi ngực
          dat(g, hopTron(0.09, 0.05, 0.02, 0.008, 2), 'kt', { x: s * 0.06, y: 0.86, z: 0.12, rz: s * 0.55 }); });
        dat(g, hopTron(0.44, 0.055, 0.3, 0.02), 'den', { y: 0.55 });                                                          // dây đồ nghề
        dat(g, hopTron(0.07, 0.045, 0.02, 0.008, 2), 'bac', { y: 0.55, z: 0.152 });
        [-1, 1].forEach(s => { dat(g, hopTron(0.1, 0.11, 0.07, 0.02), 'den', { x: s * 0.19, y: 0.5, z: 0.12 });
          dat(g, hopTron(0.104, 0.02, 0.074, 0.006, 2), 'phanQuang', { x: s * 0.19, y: 0.555, z: 0.12 }); });
        dat(g, hopTron(0.025, 0.16, 0.012, 0.006, 2), 'bac', { x: 0.16, y: 0.6, z: 0.13, rz: 0.1 });                       // cờ lê
        dat(g, cau(0.03, 8, 6), 'bac', { x: 0.17, y: 0.685, z: 0.13 });
        dat(g, tru(0.015, 0.015, 0.09, 8), 'do', { x: 0.215, y: 0.62, z: 0.13 });                                            // tua vít đỏ
        haiTay(g, 'kt', true);
        muBaoHiem(g);
      } else {
        chanQuan(g, 'quan', 'giay');
        dat(g, hopTron(0.4, 0.34, 0.26, 0.09), 'tim', { y: 0.71 });                                                          // áo thun đồng phục tím
        [-1, 1].forEach(s => dat(g, hopTron(0.09, 0.05, 0.02, 0.008, 2), 'trang', { x: s * 0.055, y: 0.855, z: 0.115, rz: s * 0.6 }));
        dat(g, hopTron(0.03, 0.08, 0.01, 0.005, 2), 'trang', { y: 0.82, z: 0.131 });
        haiTay(g, 'tim', false, true);
        muLuoiTrai(g);
      }
      khuonMat(g, kieu === 'nu');
      toc(g, kieu);
      return gop(g);
    }

    /* ─── nhà ─── */
    function notNhac(g, k, x, y, z, s) {
      const n = new T.Group(); n.position.set(x, y, z); n.scale.setScalar(s || 1); n.rotation.z = -0.15; g.add(n);
      dat(g, cau(0.1, 12, 10), k, { cha: n, sx: 1.3, sz: 0.6, rz: 0.35 });
      dat(g, hopTron(0.03, 0.34, 0.03, 0.012, 2), k, { cha: n, x: 0.11, y: 0.17 });
      dat(g, hopTron(0.14, 0.05, 0.03, 0.015, 2), k, { cha: n, x: 0.17, y: 0.32, rz: -0.35 });
    }
    function chauCay(g, x, z) {
      dat(g, hopTron(0.32, 0.26, 0.32, 0.04), 'chau', { x, y: 0.25, z });
      dat(g, new T.IcosahedronGeometry(0.2, 1), 'la', { x, y: 0.52, z });
    }
    function dungKaraoke() {
      const g = new T.Group(), dong = new T.Group(), W = 2.4, D = 2.2, F = D / 2;
      dat(g, hopTron(W + 0.24, 0.12, D + 0.36, 0.03), 'nen', { y: 0.06, z: 0.07 });
      dat(g, hopTron(W, 2.38, D, 0.06), 'tuongTim', { y: 1.31 });
      dat(g, hopTron(W + 0.06, 0.06, D + 0.06, 0.02), 'neonHong', { y: 2.44 });                                                // dải neon hồng dưới mái
      dat(g, hopTron(W + 0.05, 0.04, D + 0.05, 0.015), 'neonXanh', { y: 1.33 });                                               // dải neon xanh giữa hai tầng
      [-1, 1].forEach(s => { dat(g, hopTron(0.045, 2.0, 0.045, 0.02), 'neonXanh', { x: s * (W / 2 + 0.005), y: 1.3, z: F + 0.005 });   // cạnh dọc
        dat(g, hopTron(0.04, 1.0, 0.04, 0.02), 'neonHong', { x: s * (W / 2 + 0.005), y: 0.75, z: -F + 0.2 }); });
      dat(g, hopTron(W + 0.16, 0.16, D + 0.16, 0.04), 'maiTim', { y: 2.58 });
      [[0, -F + 0.02, W, 0.06], [0, F - 0.02, W, 0.06]].forEach(([x, z, w, d]) => dat(g, hopTron(w, 0.1, d, 0.02), 'maiTim', { x, y: 2.7, z }));
      [-1, 1].forEach(s => dat(g, hopTron(0.06, 0.1, D, 0.02), 'maiTim', { x: s * (W / 2 - 0.03), y: 2.7 }));
      // tầng trên: cửa sổ lớn phòng hát
      dat(g, hopTron(1.38, 0.66, 0.06, 0.03), 'vienTim', { y: 1.95, z: F });
      dat(g, hopTron(1.26, 0.54, 0.05, 0.02), 'kinh', { y: 1.95, z: F + 0.015 });
      [-0.21, 0.21].forEach(x => dat(g, hopTron(0.035, 0.54, 0.03, 0.01, 2), 'vienTim', { x, y: 1.95, z: F + 0.04 }));
      dat(g, hopTron(0.5, 0.22, 0.02, 0.01, 2), 'neonHong', { y: 1.96, z: F + 0.045, s: 1 });                                  // màn hình karaoke trong phòng
      // biển hiệu lớn giữa hai tầng (chữ vẽ riêng cho từng chi nhánh)
      dat(g, hopTron(2.1, 0.6, 0.1, 0.26, 6), 'neonHong', { y: 1.33, z: F + 0.06 });
      dat(g, hopTron(1.98, 0.48, 0.12, 0.2, 6), 'bienToi', { y: 1.33, z: F + 0.08 });
      // tầng trệt: cửa kính đôi
      dat(g, hopTron(1.05, 0.82, 0.06, 0.03), 'vienTim', { y: 0.53, z: F });
      [-1, 1].forEach(s => { dat(g, hopTron(0.46, 0.72, 0.05, 0.02), 'kinh', { x: s * 0.24, y: 0.5, z: F + 0.015 });
        dat(g, hopTron(0.02, 0.16, 0.03, 0.01, 2), 'bac', { x: s * 0.04, y: 0.52, z: F + 0.05 }); });
      [-0.3, 0, 0.3].forEach(x => dat(g, cau(0.025, 8, 6), 'kinh', { x, y: 0.97, z: F + 0.05 }));                              // đèn hắt
      // hông nhà: 2 cửa sổ + cục nóng máy lạnh
      [1.95, 0.8].forEach(y => { dat(g, hopTron(0.06, 0.54, 0.6, 0.03), 'vienTim', { x: W / 2, y, z: 0.15 });
        dat(g, hopTron(0.05, 0.44, 0.5, 0.02), 'kinh', { x: W / 2 + 0.015, y, z: 0.15 }); });
      dat(g, hopTron(0.14, 0.3, 0.4, 0.03), 'dieuHoa', { x: W / 2 + 0.08, y: 2.0, z: -0.62 });
      dat(g, tru(0.1, 0.1, 0.02, 16), 'luoi', { x: W / 2 + 0.16, y: 2.0, z: -0.65, rz: Math.PI / 2 });
      chauCay(g, -W / 2 + 0.1, F + 0.3); chauCay(g, W / 2 - 0.1, F + 0.3);
      // micro mạ crôm trên mái, đế có vòng neon
      dat(g, tru(0.36, 0.4, 0.1, 28), 'maiTim', { y: 2.71 });
      dat(g, vong(0.34, 0.03, 36), 'neonHong', { y: 2.77, rx: Math.PI / 2 });
      const mic = new T.Group(); mic.position.set(0, 2.76, 0); mic.rotation.set(0.15, 0, -0.22); mic.scale.setScalar(1.25); g.add(mic);
      dat(g, tru(0.075, 0.1, 0.5, 18), 'mic', { cha: mic, y: 0.25 });
      dat(g, vong(0.11, 0.035, 20), 'luoi', { cha: mic, y: 0.5, rx: Math.PI / 2 });
      dat(g, ong(0.26, 0.2), 'mic', { cha: mic, y: 0.8 });
      [0.66, 0.78, 0.9].forEach(y => dat(g, vong(0.262, 0.032, 30), 'luoi', { cha: mic, y, rx: Math.PI / 2 }));
      dat(g, tru(0.03, 0.03, 0.56, 8), 'luoi', { cha: mic, y: 0.8, z: 0.24 });
      // nốt nhạc bay (nhóm riêng để nhún nhảy)
      notNhac(dong, 'neonHong', -0.95, 3.1, 0.3, 1.1); notNhac(dong, 'neonHong', 0.85, 3.35, 0.1, 1); notNhac(dong, 'neonXanh', 0.55, 2.95, 0.55, 0.8);
      return { tinh: gop(g, ['maiTim']), dong: gop(dong), cao: 4.1, bien: { w: 1.86, h: 0.4, y: 1.33, z: F + 0.142 }, truoc: F + 0.36 };
    }
    function chuZ(g, x, y, z, s) {
      const n = new T.Group(); n.position.set(x, y, z); n.scale.setScalar(s); g.add(n);
      dat(g, hopTron(0.22, 0.05, 0.05, 0.02, 2), 'zz', { cha: n, y: 0.12 });
      dat(g, hopTron(0.22, 0.05, 0.05, 0.02, 2), 'zz', { cha: n, y: -0.12 });
      dat(g, hopTron(0.05, 0.3, 0.05, 0.02, 2), 'zz', { cha: n, rz: -0.75 });
    }
    function dungSleepbox() {
      const g = new T.Group(), dong = new T.Group(), W = 2.3, D = 2.1, F = D / 2;
      dat(g, hopTron(W + 0.24, 0.12, D + 0.36, 0.03), 'nen', { y: 0.06, z: 0.07 });
      dat(g, hopTron(W, 2.2, D, 0.06), 'trangNha', { y: 1.22 });
      dat(g, hopTron(W - 0.12, 0.98, 0.05, 0.03), 'xanh', { y: 0.63, z: F });                                                // mặt tiền tầng trệt xanh
      dat(g, hopTron(W - 0.04, 2.06, 0.05, 0.03), 'xanh', { y: 1.2, z: -F });                                               // mặt sau xanh
      [-1, 1].forEach(s => { dat(g, hopTron(0.05, 0.86, 1.78, 0.05), 'xanh', { x: s * W / 2, y: 1.72 }); dat(g, hopTron(0.05, 0.86, 1.78, 0.05), 'xanh', { x: s * W / 2, y: 0.66 }); });
      [2.24, 1.2].forEach(y => dat(g, hopTron(W + 0.05, 0.045, D + 0.05, 0.015), 'vienAm', { y }));                          // dải đèn ấm
      dat(g, hopTron(W + 0.18, 0.18, D + 0.18, 0.05), 'xanhDam', { y: 2.41 });
      [-1, 1].forEach(s => { dat(g, hopTron(W + 0.18, 0.1, 0.08, 0.03), 'xanhDam', { y: 2.53, z: s * (F + 0.05) }); dat(g, hopTron(0.08, 0.1, D + 0.18, 0.03), 'xanhDam', { x: s * (W / 2 + 0.05), y: 2.53 }); });
      // cửa sổ bo tròn có giường bên trong (tầng trên mặt tiền + 2 tầng hai bên hông)
      const cuaSo = (x, y, z, ry) => {
        const n = new T.Group(); n.position.set(x, y, z); n.rotation.y = ry; g.add(n);
        dat(g, hopTron(0.78, 0.62, 0.07, 0.17, 3), 'khungXanh', { cha: n });
        dat(g, hopTron(0.64, 0.48, 0.05, 0.13, 3), 'kinh', { cha: n, z: 0.022 });
        dat(g, hopTron(0.5, 0.08, 0.03, 0.02, 2), 'trang2', { cha: n, y: -0.15, z: 0.05 });
        dat(g, hopTron(0.14, 0.06, 0.03, 0.02, 2), 'trang2', { cha: n, x: -0.17, y: -0.09, z: 0.055 });
      };
      cuaSo(-0.52, 1.72, F + 0.01, 0); cuaSo(0.52, 1.72, F + 0.01, 0);
      [-0.45, 0.45].forEach(z => { cuaSo(W / 2 + 0.035, 1.72, z, Math.PI / 2); cuaSo(W / 2 + 0.035, 0.66, z, Math.PI / 2); cuaSo(-W / 2 - 0.035, 1.72, z, -Math.PI / 2); });
      // biển hiệu kem viền xanh
      dat(g, hopTron(1.92, 0.54, 0.09, 0.24, 6), 'xanhDam', { y: 1.2, z: F + 0.06 });
      dat(g, hopTron(1.8, 0.42, 0.11, 0.18, 6), 'kem', { y: 1.2, z: F + 0.08 });
      // mái hiên sọc xanh trắng
      const hien = new T.Group(); hien.position.set(0, 0.93, F + 0.2); hien.rotation.x = 0.5; g.add(hien);
      for (let i = 0; i < 7; i++) dat(g, hopTron(0.19, 0.035, 0.42, 0.012, 2), i % 2 ? 'trangNha' : 'xanh', { cha: hien, x: (i - 3) * 0.19 });
      dat(g, hopTron(1.34, 0.08, 0.04, 0.02, 2), 'xanh', { cha: hien, y: -0.03, z: 0.21 });
      // cửa kính + đèn tường
      dat(g, hopTron(0.95, 0.74, 0.06, 0.03), 'khungXanh', { y: 0.45, z: F + 0.02 });
      [-1, 1].forEach(s => { dat(g, hopTron(0.42, 0.64, 0.05, 0.02), 'kinh', { x: s * 0.22, y: 0.44, z: F + 0.04 });
        dat(g, hopTron(0.09, 0.15, 0.08, 0.03), 'kinh', { x: s * 0.66, y: 0.66, z: F + 0.06 }); dat(g, hopTron(0.11, 0.03, 0.1, 0.01, 2), 'khungXanh', { x: s * 0.66, y: 0.75, z: F + 0.06 }); });
      dat(g, hopTron(0.14, 0.3, 0.4, 0.03), 'dieuHoa', { x: -0.4, y: 1.7, z: -F - 0.08, ry: Math.PI / 2 });
      dat(g, hopTron(0.14, 0.3, 0.4, 0.03), 'dieuHoa', { x: -0.4, y: 1.25, z: -F - 0.08, ry: Math.PI / 2 });
      chauCay(g, -W / 2 + 0.1, F + 0.3); chauCay(g, W / 2 - 0.1, F + 0.3);
      // mây trắng trên mái
      [[-0.45, 0.24], [0, 0.3], [0.45, 0.22], [0.2, 0.2], [-0.2, 0.2]].forEach(([x, r], i) => dat(g, cau(r, 16, 12), 'may', { x, y: 2.62 + (i > 2 ? 0.12 : 0), z: i > 2 ? 0.15 : 0, sz: 0.8 }));
      // trăng khuyết + chữ Z (nhóm riêng để lơ lửng)
      dat(dong, vong(0.36, 0.14, 30, Math.PI * 1.25), 'trangVang', { x: -0.05, y: 3.15, rz: 0.95 });
      chuZ(dong, 0.5, 3.15, 0.1, 0.7); chuZ(dong, 0.72, 3.42, 0.1, 0.85); chuZ(dong, 0.98, 3.74, 0.1, 1);
      return { tinh: gop(g, ['xanhDam']), dong: gop(dong), cao: 3.6, bien: { w: 1.7, h: 0.36, y: 1.2, z: F + 0.137 }, truoc: F + 0.36 };
    }

    /* ─── chữ trên biển hiệu: mỗi chi nhánh một tấm ─── */
    const TEN_THUONG_HIEU = /^(boom\s*music\s*box|music\s*box|bmb|sleep\s*box|nooki)\s*[-–·:]?\s*/i;
    function bienChu(ten, sleep) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 112;
      const x = c.getContext && c.getContext('2d');
      const tex = giu(new T.CanvasTexture(c)); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      if (!x || !x.fillText) return tex;
      const chinh = String(ten || '').replace(TEN_THUONG_HIEU, '') || String(ten || '');
      x.fillStyle = sleep ? '#fff3c8' : '#2a0b50'; x.fillRect(0, 0, 512, 112);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '800 26px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
      x.fillStyle = sleep ? '#2a5fc8' : '#ffd21a'; x.fillText(sleep ? 'SLEEPBOX' : 'BOOM MUSIC BOX', 256, 26);
      let co = 56; x.font = '800 ' + co + 'px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif';
      while (co > 26 && x.measureText(chinh).width > 480) { co -= 2; x.font = '800 ' + co + 'px "Baloo 2", "Be Vietnam Pro", system-ui, sans-serif'; }
      if (sleep) { x.fillStyle = '#5b1fa0'; x.fillText(chinh, 256, 72); }
      else { x.shadowColor = '#ff4fd8'; x.shadowBlur = 16; x.fillStyle = '#ffffff'; x.fillText(chinh, 256, 72); x.shadowBlur = 0; }
      tex.needsUpdate = true; return tex;
    }

    /* ─── tạo bản sao ─── */
    const KHUON = {};
    const khuon = (k, xa) => { const kk = k + (xa ? '~xa' : '');
      if (!KHUON[kk]) { XA = !!xa; try { KHUON[kk] = k === 'karaoke' ? dungKaraoke() : k === 'sleepbox' ? dungSleepbox() : dungNguoi(k.split('|')[0], k.endsWith('|ban')); } finally { XA = false; } }
      return KHUON[kk]; };
    const XA_NGUOI = 24, XA_NHA = 46;   // từ khoảng cách này (đơn vị cảnh) trở ra dùng bản ít chi tiết
    const VL_RIENG = { maiTim: giu(new T.MeshStandardMaterial({ color: 0x47188a, roughness: 0.5 })), xanhDam: giu(new T.MeshStandardMaterial({ color: 0x2a5fc8, roughness: 0.5 })) };
    function lap(mapGeo, g, doiVL) {
      const ds = [];
      for (const [k, geo] of mapGeo) {
        const m = new T.Mesh(geo, (doiVL && (doiVL[k] || doiVL['*'])) || (k === '_p' ? VL_PHAT : k === '_t' ? VL_THUONG : VL_RIENG[k]));
        g.add(m); ds.push(m);
      }
      return ds;
    }
    /** Hình người: n = {gioiTinh, chucDanh, vang}; tuyChon.ban = kèm bàn + máy tính; tuyChon.vlNghi = vật liệu người đang nghỉ. Trả nhóm + danh sách mesh để bấm chọn. */
    function nguoi(n, tuyChon) {
      tuyChon = tuyChon || {};
      const k = kieuNguoi(n) + (tuyChon.ban ? '|ban' : ''), doi = n && n.vang && tuyChon.vlNghi ? { '*': tuyChon.vlNghi } : null;
      const g = new T.LOD(), gan = new T.Group(), xa = new T.Group();
      const ds = lap(khuon(k), gan, doi).concat(lap(khuon(k, true), xa, doi));
      g.addLevel(gan, 0); g.addLevel(xa, XA_NGUOI);
      return { g, ds, cao: 1.62 };
    }
    /** Nhà chi nhánh: c = {ten, moHinh}; tuyChon.vlMai = vật liệu mái khi thiếu quản lý / quản lý đang nghỉ. */
    function nha(c, tuyChon) {
      tuyChon = tuyChon || {};
      const sleep = c && c.moHinh === 'sleepbox', k = khuon(sleep ? 'sleepbox' : 'karaoke');
      const kx = khuon(sleep ? 'sleepbox' : 'karaoke', true);
      const g = new T.Group(), than = new T.LOD(), gan = new T.Group(), xa = new T.Group(), dong = new T.Group(); g.add(than); g.add(dong);
      const doi = tuyChon.vlMai ? (sleep ? { xanhDam: tuyChon.vlMai } : { maiTim: tuyChon.vlMai }) : null;
      const ds = lap(k.tinh, gan, doi).concat(lap(kx.tinh, xa, doi), lap(k.dong, dong));
      than.addLevel(gan, 0); than.addLevel(xa, XA_NHA);
      const vlBien = giu(new T.MeshBasicMaterial({ map: bienChu(c && c.ten, sleep) }));
      const bien = new T.Mesh(giu(new T.PlaneGeometry(k.bien.w, k.bien.h)), vlBien); bien.position.set(0, k.bien.y, k.bien.z); g.add(bien); ds.push(bien);
      return { g, ds, dong, cao: k.cao, truoc: k.truoc };
    }
    function giaiPhong() { huy.forEach(x => x.dispose && x.dispose()); huy.length = 0; }
    return { nguoi, nha, kieu: kieuNguoi, giaiPhong };
  }

  window.BMB_MDH_MAU = { tao, kieu: kieuNguoi };
})();
