/* =====================================================================
   SCI108 — API client (Google Apps Script Web App)
   ส่งแบบ text/plain เพื่อเลี่ยง CORS preflight ที่ Apps Script ไม่รองรับ
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U;
  var CFG = w.SCI108_CONFIG || {};
  var App = w.App = w.App || {};

  App.cfg = CFG;
  App.user = null;
  App.meta = { categories: [], units: [], rooms: [] };
  App.token = U.store.get('sci108_token', '') || '';
  App.apiUrl = function () {
    return (CFG.API_URL || '').trim();
  };
  App.isDemo = function () { return !App.apiUrl(); };
  App.mode = function () { return App.isDemo() ? 'demo' : 'live'; };

  App.isGuest = function () { return !App.user; };

  // หน้าสาธารณะใช้ชุดข้อมูลจำกัด (ไม่มีข้อมูลส่วนตัวของผู้อื่น)
  App.loadInventory = function () {
    return App.call(App.isGuest() ? 'inventory.public' : 'inventory.list');
  };

  App.ensureMeta = function () {
    if (App.meta && App.meta.categories && App.meta.categories.length) return Promise.resolve(App.meta);
    return App.call(App.isGuest() ? 'bootstrap.public' : 'bootstrap').then(function (d) {
      if (d && d.meta) App.meta = d.meta;
      if (d && d.inventory) App.pubInv = d.inventory;
      return App.meta;
    });
  };

  App.roleLabel = function (r) {
    return r === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : r === 'labboy' ? 'Lab Boy' : r === 'teacher' ? 'ครูผู้สอน (Teacher)' : '-';
  };
  App.roleShort = function (r) {
    return r === 'admin' ? 'Admin' : r === 'labboy' ? 'Lab Boy' : r === 'teacher' ? 'Teacher' : '-';
  };
  App.can = function (what) {
    var r = App.user && App.user.role;
    if (!r) return false;
    switch (what) {
      case 'inventory.write': return r === 'admin' || r === 'labboy' || r === 'teacher';
      case 'inventory.delete': return r === 'admin';
      case 'approve': return r === 'admin' || r === 'teacher' || r === 'labboy';
      case 'labboy': return r === 'labboy';
      case 'admin': return r === 'admin';
      default: return true;
    }
  };

  App.setSession = function (token, user) {
    App.token = token || '';
    App.user = user || null;
    if (token) U.store.set('sci108_token', token); else U.store.del('sci108_token');
  };

  App.logout = function () {
    App.setSession('', null);
    if (w.location.hash) w.location.hash = '#/login';
    w.location.reload();
  };

  App.call = function (action, payload) {
    if (App.isDemo()) return w.Demo.handle(action, payload);
    var url = App.apiUrl();
    if (!url) return Promise.reject(new Error('ยังไม่ได้ตั้งค่า API URL'));
    var body = JSON.stringify({ action: action, token: App.token || '', payload: payload || {} });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow'
    }).then(function (res) {
      return res.text().then(function (t) {
        var data;
        try { data = JSON.parse(t); }
        catch (e) {
          throw new Error('รูปแบบข้อมูลจากเซิร์ฟเวอร์ไม่ถูกต้อง — ตรวจสอบว่า deploy เป็น Web App และสิทธิ์เป็น "ทุกคน"');
        }
        if (!data || data.ok !== true) {
          var err = new Error((data && data.error) || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์');
          err.code = data && data.code;
          throw err;
        }
        return data;
      });
    }, function () {
      throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ — ตรวจสอบอินเทอร์เน็ตหรือ API URL');
    });
  };

  App.login = function (role, username, password) {
    return App.call('login', { role: role, username: username, password: password }).then(function (d) {
      App.setSession(d.token, d.user);
      if (d.meta) App.meta = d.meta;
      return d;
    });
  };

  App.bootstrap = function () {
    if (!App.token) return Promise.reject(new Error('ยังไม่ได้เข้าสู่ระบบ'));
    return App.call('bootstrap').then(function (d) {
      App.user = d.user;
      if (d.meta) App.meta = d.meta;
      return d;
    });
  };

  // ตัวช่วยเรียกพร้อมจัดการข้อความ error แบบสั้น
  App.fail = function (e, fallback) {
    U.toast((e && e.message) || fallback || 'ทำรายการไม่สำเร็จ', 'err');
  };
})(window);
