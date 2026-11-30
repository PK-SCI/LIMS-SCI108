/* =====================================================================
   SCI108 — utilities (รูปแบบข้อความ, วันที่ไทย, UI primitives)
   ===================================================================== */
(function (w) {
  'use strict';

  var U = {};

  /* ---------- text ---------- */
  U.esc = function (s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  // อนุญาตเฉพาะ sub/sup/b/i/br สำหรับชื่อสารเคมี
  U.sanitizeChem = function (html) {
    var s = String(html || '');
    s = s.replace(/<\s*(script|style|iframe|object|embed|img|a|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
    s = s.replace(/<\s*(?!\/?\s*(sub|sup|b|i|br)\b)[^>]*>/gi, '');
    s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    return s.trim();
  };
  U.chemText = function (html) {
    var d = document.createElement('div');
    d.innerHTML = U.sanitizeChem(html);
    return (d.textContent || '').trim();
  };

  /* ---------- numbers / text format ---------- */
  U.num = function (v, digits) {
    var n = Number(v);
    if (!isFinite(n)) return String(v == null ? '' : v);
    var d = digits === undefined ? (Number.isInteger(n) ? 0 : 2) : digits;
    return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  };
  U.dec = function (v) {
    if (v === '' || v === null || v === undefined) return '';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    return String(Math.round(n * 1000) / 1000);
  };

  U.maskPhone = function (input) {
    var d = String(input.value || '').replace(/\D/g, '').slice(0, 10);
    var out = d;
    if (d.length > 6) out = d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    else if (d.length > 3) out = d.slice(0, 3) + '-' + d.slice(3);
    input.value = out;
    return out;
  };
  U.phoneOK = function (v) { return /^\d{3}-\d{3}-\d{4}$/.test(String(v || '')); };

  U.initials = function (name) {
    var t = String(name || '').trim();
    if (!t) return '?';
    var parts = t.split(/\s+/);
    return (parts[0].charAt(0) + (parts[1] ? parts[1].charAt(0) : '')).toUpperCase();
  };

  /* ---------- Thai date ---------- */
  var MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var MONTHS_S = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  U.MONTHS = MONTHS;
  U.DAYS = DAYS;

  function parseISO(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    var s = String(v).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    var d = new Date(s);
    return isNaN(d) ? null : d;
  }
  U.parseISO = parseISO;

  U.thaiDate = function (v) {
    var d = parseISO(v); if (!d) return '';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  };
  U.thaiDateShort = function (v) {
    var d = parseISO(v); if (!d) return '';
    return d.getDate() + ' ' + MONTHS_S[d.getMonth()] + ' ' + String(d.getFullYear() + 543).slice(-2);
  };
  U.thaiDateTime = function (v) {
    var d = parseISO(v); if (!d) return '';
    return U.thaiDate(d) + ' เวลา ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()) + ' น.';
  };
  U.thaiDateShortTime = function (v) {
    var d = parseISO(v); if (!d) return '';
    return U.thaiDateShort(d) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };
  U.thaiDay = function (v) { var d = parseISO(v); return d ? 'วัน' + DAYS[d.getDay()] : ''; };
  U.weekdayIndex = function (v) { var d = parseISO(v); return d ? d.getDay() : -1; };
  U.pad = function (n) { return String(n).padStart(2, '0'); };

  U.todayISO = function () {
    var d = new Date();
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate());
  };
  U.nowISO = function () {
    var d = new Date();
    return U.todayISO() + 'T' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };

  U.diffMinutes = function (fromISO, toISO) {
    var a = parseISO(fromISO), b = parseISO(toISO);
    if (!a || !b) return 0;
    return Math.round((b - a) / 60000);
  };
  U.durationText = function (mins) {
    var m = Math.max(0, Math.round(mins || 0));
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    var out = [];
    if (d) out.push(d + ' วัน');
    if (h) out.push(h + ' ชม.');
    if (mm || !out.length) out.push(mm + ' นาที');
    return out.join(' ');
  };
  U.addMinutes = function (iso, mins) {
    var d = parseISO(iso); if (!d) return iso;
    d.setMinutes(d.getMinutes() + Number(mins || 0));
    return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()) + 'T' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };
  U.overlap = function (aStart, aEnd, bStart, bEnd) {
    return aStart < bEnd && bStart < aEnd;
  };
  U.hm = function (t) { return String(t || '').slice(0, 5); };

  /* ---------- storage (cookie-based, ปลอดภัยกว่าและใช้ได้ในทุกสภาพแวดล้อม) ---------- */
  var store = (function () {
    function enc(v) { return encodeURIComponent(v); }
    function dec(v) { return decodeURIComponent(v); }
    return {
      get: function (k, def) {
        try {
          var m = document.cookie.match(new RegExp('(?:^|; )' + enc(k) + '=([^;]*)'));
          if (!m) return def === undefined ? null : def;
          return dec(m[1]);
        } catch (e) { return def === undefined ? null : def; }
      },
      set: function (k, v) {
        try {
          document.cookie = enc(k) + '=' + enc(v) + '; path=/; SameSite=Strict' + (location.protocol === 'https:' ? '; Secure' : '');
        } catch (e) { }
      },
      del: function (k) {
        try { document.cookie = enc(k) + '=; path=/; max-age=0; SameSite=Strict'; } catch (e) { }
      },
      available: function () { return true; }
    };
  })();
  U.store = store;

  /* ---------- icons ---------- */
  var P = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    flask: '<path d="M9 3h6M10 3v5.2a3 3 0 0 1-.4 1.5L5 19a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-4.6-9.3a3 3 0 0 1-.4-1.5V3"/><path d="M7.5 15h9"/>',
    box: '<path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z"/><path d="M3 8.5 12 14l9-5.5M12 14v7"/>',
    oven: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/><circle cx="7.5" cy="6.5" r=".9" fill="currentColor" stroke="none"/><path d="M8 13h8v4H8z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    alert: '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 9 5-5 5 5M12 4v12"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3l2-3h8l2 3h3a2 2 0 0 1 2 2Z"/><circle cx="12" cy="13" r="4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2 4.2 2 2 0 0 1 4 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
    building: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6M9 9h.01M15 9h.01M9 12h.01M15 12h.01"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9 3 3-2 2 2 2-3 3-2-2-2 2"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 11 5 5 5-5M12 16V4"/>',
    beaker: '<path d="M6 3h12M9 3v6.5L4.6 18a2 2 0 0 0 1.8 3h11.2a2 2 0 0 0 1.8-3L15 9.5V3"/><path d="M7 15h10"/>',
    thermo: '<path d="M14 14.8V4a2 2 0 1 0-4 0v10.8a4.5 4.5 0 1 0 4 0Z"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z"/>',
    clockCheck: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5 11 15l4.5-5"/>',
    lab: '<path d="M4 21h16M6 21V8l6-5 6 5v13"/><path d="M10 21v-5h4v5"/>',
    arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3Z"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>'
  };
  U.icon = function (name, cls) {
    var p = P[name] || P.info;
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  };

  /* ---------- toast ---------- */
  U.toast = function (msg, kind, title) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'ok');
    var ic = kind === 'err' ? 'alert' : kind === 'warn' ? 'alert' : 'checkCircle';
    el.innerHTML = U.icon(ic) + '<div><b>' + U.esc(title || (kind === 'err' ? 'ไม่สำเร็จ' : kind === 'warn' ? 'โปรดตรวจสอบ' : 'สำเร็จ')) + '</b><span>' + U.esc(msg) + '</span></div>';
    root.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0'; el.style.transform = 'translateX(12px)';
      setTimeout(function () { el.remove(); }, 260);
    }, kind === 'err' ? 5200 : 3400);
  };

  /* ---------- busy (กันกดซ้ำ) ---------- */
  var busyCount = 0;
  U.busy = function (on, text) {
    var el = document.getElementById('busy');
    var tx = document.getElementById('busy-text');
    if (!el) return;
    busyCount = Math.max(0, busyCount + (on ? 1 : -1));
    if (on && text && tx) tx.textContent = text;
    el.classList.toggle('is-on', busyCount > 0);
    el.setAttribute('aria-hidden', busyCount > 0 ? 'false' : 'true');
  };

  // ใส่ spinner ในปุ่ม + กันกดซ้ำตลอดช่วง async
  U.withBusy = function (btn, fn, text) {
    if (btn && btn.dataset.busy === '1') return Promise.resolve(null);
    var old = null;
    if (btn) {
      btn.dataset.busy = '1';
      old = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" style="width:15px;height:15px;border-width:2px"></span><span>กำลังบันทึก…</span>';
    }
    U.busy(true, text || 'กำลังบันทึกข้อมูล…');
    var p = Promise.resolve().then(fn);
    var done = function () {
      U.busy(false);
      if (btn) { btn.disabled = false; btn.dataset.busy = '0'; btn.innerHTML = old; }
    };
    return p.then(function (r) { done(); return r; }, function (e) { done(); throw e; });
  };

  /* ---------- modal ---------- */
  U.modal = function (opts) {
    var root = document.getElementById('modal-root');
    var back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML =
      '<div class="modal ' + (opts.wide ? 'modal--wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + U.esc(opts.title) + '">' +
      '<div class="modal__head"><div><h3>' + U.esc(opts.title) + '</h3>' + (opts.sub ? '<p>' + U.esc(opts.sub) + '</p>' : '') + '</div>' +
      '<button class="btn btn--icon btn--ghost" data-close aria-label="ปิด">' + U.icon('x') + '</button></div>' +
      '<div class="modal__body">' + (opts.body || '') + '</div>' +
      (opts.foot === false ? '' : '<div class="modal__foot">' + (opts.foot || '<button class="btn" data-close>ปิด</button>') + '</div>') +
      '</div>';
    root.appendChild(back);
    document.body.classList.add('is-locked');

    function close() {
      back.remove();
      if (!root.children.length) document.body.classList.remove('is-locked');
      if (opts.onClose) opts.onClose();
      document.removeEventListener('keydown', onKey);
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', function (e) {
      if (e.target === back) { if (opts.dismissable === false) return; close(); }
      var c = e.target.closest('[data-close]');
      if (c) close();
    });
    if (opts.onMount) opts.onMount(back, close);
    return { el: back, close: close, body: back.querySelector('.modal__body') };
  };

  U.confirm = function (opts) {
    return new Promise(function (resolve) {
      var ok = opts.okText || 'ยืนยัน';
      var m = U.modal({
        title: opts.title || 'ยืนยันการทำรายการ',
        sub: opts.sub || '',
        body: '<p style="margin:0;color:var(--ink-2)">' + U.esc(opts.message || '') + '</p>' +
          (opts.note ? '<div class="banner banner--' + (opts.tone || 'warn') + '" style="margin:14px 0 0">' + U.icon('info') + '<div>' + U.esc(opts.note) + '</div></div>' : ''),
        foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn ' + (opts.danger ? 'btn--danger' : 'btn--primary') + '" data-ok>' + U.esc(ok) + '</button>',
        onMount: function (el, close) {
          el.querySelector('[data-ok]').onclick = function () { close(); resolve(true); };
          el.addEventListener('click', function (e) { if (e.target.closest('[data-close]') || e.target === el) resolve(false); });
          setTimeout(function () { el.querySelector('[data-ok]').focus(); }, 60);
        }
      });
    });
  };

  /* ---------- image resize ---------- */
  U.resizeImage = function (file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      if (!/^image\//.test(file.type)) return reject(new Error('ไฟล์ไม่ใช่รูปภาพ'));
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.width, h = img.height, m = maxSide || 1500;
          if (Math.max(w, h) > m) { var r = m / Math.max(w, h); w = Math.round(w * r); h = Math.round(h * r); }
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          var data = c.toDataURL('image/jpeg', quality || 0.82).split(',')[1];
          resolve({ data: data, mime: 'image/jpeg', name: file.name.replace(/\.[^.]+$/, '') + '.jpg', preview: c.toDataURL('image/jpeg', 0.5) });
        };
        img.onerror = function () { reject(new Error('อ่านรูปภาพไม่สำเร็จ')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('อ่านไฟล์ไม่สำเร็จ')); };
      reader.readAsDataURL(file);
    });
  };
  U.readFile = function (file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        var s = String(r.result);
        resolve({ data: s.split(',')[1], mime: file.type || 'application/octet-stream', name: file.name, size: file.size, preview: /^image\//.test(file.type) ? s : null });
      };
      r.onerror = function () { reject(new Error('อ่านไฟล์ไม่สำเร็จ')); };
      r.readAsDataURL(file);
    });
  };

  /* ---------- misc ---------- */
  U.debounce = function (fn, ms) {
    var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms || 250); };
  };
  U.qs = function (sel, root) { return (root || document).querySelector(sel); };
  U.qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.form = function (root) {
    var out = {};
    U.qsa('[name]', root).forEach(function (el) {
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; return; }
      if (el.type === 'checkbox') { out[el.name] = el.checked; return; }
      out[el.name] = el.value;
    });
    return out;
  };
  U.genPass = function (len) {
    var s = '', n = len || 6;
    for (var i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
    return s;
  };
  U.copy = function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { }
    try {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      return true;
    } catch (e) { return false; }
  };
  U.dateLabel = function (input) {
    var wrap = input.closest('.field');
    var lab = wrap && wrap.querySelector('[data-thai]');
    if (lab) lab.textContent = input.value ? U.thaiDate(input.value) + (input.type === 'time' ? '' : U.thaiDay(input.value) ? ' · ' + U.thaiDay(input.value) : '') : '';
  };
  U.debounceInput = function (el, fn, ms) { el.addEventListener('input', U.debounce(fn, ms)); };

  w.U = U;
})(window);
