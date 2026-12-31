/* BMB Mail — nhận thông báo đẩy "có thư mới" (30/12/2026). Chỉ lo thông báo, KHÔNG chặn / lưu đệm mạng nên không ảnh hưởng app đang chạy.
   Nội dung thông báo do máy chủ BMB mã hoá gửi tới máy này (Web Push). Bấm thông báo → mở / đưa app lên và chuyển tới đúng hộp thư, đúng thư. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  // Trò chuyện nội bộ (31/12/2026): cùng đăng ký máy với BMB Mail, phân biệt bằng loai:'chat'
  if (d.loai === 'chat') {
    e.waitUntil(self.registration.showNotification(d.tieuDe || 'Trò chuyện BMB', {
      body: d.noiDung || 'Có tin nhắn mới', icon: 'Logo_BoomBox.png', badge: 'Logo_BoomBox.png',
      tag: 'chat-' + (d.cuoc || ''), renotify: true, data: { chat: d.cuoc || '' }
    }));
    return;
  }
  // iOS bắt buộc mỗi lần push phải hiện một thông báo, nên luôn gọi showNotification (kể cả khi dữ liệu hỏng)
  e.waitUntil(self.registration.showNotification(d.tieuDe || 'BMB Mail', {
    body: d.noiDung || 'Có thư mới', icon: 'Logo_BoomBox.png', badge: 'Logo_BoomBox.png',
    tag: d.hop ? 'hop-' + d.hop : 'bmb-mail', renotify: true, data: { hop: d.hop || 0, hoi: d.hoi || 0 }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const dl = e.notification.data || {};
  e.waitUntil((async () => {
    const ds = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of ds) {
      if (!('focus' in c)) continue;
      c.postMessage(dl.chat ? { t: 'chat', cuoc: dl.chat } : { t: 'hopthu', hop: dl.hop, hoi: dl.hoi });
      return c.focus();
    }
    return self.clients.openWindow(dl.chat ? './?chat=' + encodeURIComponent(dl.chat) : './#hopthu');
  })());
});
