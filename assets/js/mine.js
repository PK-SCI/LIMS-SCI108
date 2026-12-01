/* =====================================================================
   SCI108 — “รายการของฉัน” สำหรับผู้ใช้ที่ไม่ได้ล็อกอิน
   เก็บเลขที่/รหัสไว้ในเบราว์เซอร์ของผู้ใช้เอง แล้วถามสถานะจาก API
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var KEY = 'sci108_mine';

  function read() {
    try {
      var v = JSON.parse(U.store.get(KEY, '[]'));
      return Object.prototype.toString.call(v) === '[object Array]' ? v : [];
    } catch (e) { return []; }
  }
  function write(a) {
    U.store.set(KEY, JSON.stringify(a.slice(0, 30)));
  }
  function track(type, t) {
    if (type === 'borrow') return App.call('borrow.track', { id: t.id, passcode: t.passcode });
    return App.call(type + '.track', { id: t.id, phone: t.phone });
  }

  var Mine = App.Mine = {
    all: function (type) {
      var a = read();
      return type ? a.filter(function (t) { return t.type === type; }) : a;
    },
    add: function (t) {
      var a = read().filter(function (x) { return x.id !== t.id; });
      a.unshift(t);
      write(a);
      Mine.paint(t.type);
    },
    setStatus: function (id, status) {
      var a = read();
      a.forEach(function (t) { if (t.id === id) t.status = status; });
      write(a);
    },
    remove: function (id) {
      write(read().filter(function (t) { return t.id !== id; }));
    },

    rowHtml: function (t) {
      return '<tr><td><b>' + U.esc(t.id) + '</b>' +
        '<div class="t-detail">' + U.esc(t.summary || '') + '</div>' +
        (t.phone ? '<div class="t-detail">เบอร์โทร: <a href="tel:' + U.esc(String(t.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(t.phone) + '</a></div>' : '') + '</td>' +
        '<td class="nowrap">' + U.esc(t.when || '—') + '</td>' +
        '<td>' + UI.badge(t.status || 'รอตรวจสอบ') + '</td>' +
        '<td class="nowrap">' + (t.type === 'borrow' && t.status !== 'คืนแล้ว'
          ? '<button class="btn btn--sm" data-mine-return="' + U.esc(t.id) + '">' + U.icon('package') + 'คืนอุปกรณ์</button>'
          : '') + '</td></tr>';
    },

    paint: function (type) {
      var boxes = U.qsa('[data-mine="' + type + '"]');
      if (!boxes.length) return;
      var list = Mine.all(type);
      var html;
      if (!list.length) {
        html = '<p class="note" style="padding:6px 2px">ยังไม่มีรายการ — เมื่อส่งคำขอแล้ว เลขที่และสถานะจะแสดงที่นี่ ' +
          '(เก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น)</p>';
      } else {
        html = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
          '<th>เลขที่ / รายละเอียด</th><th>วัน–เวลา</th><th>สถานะ</th><th></th>' +
          '</tr></thead><tbody>' + list.map(Mine.rowHtml).join('') + '</tbody></table></div>';
      }
      boxes.forEach(function (b) { b.innerHTML = html; });
      Mine.refresh(type);
    },

    refresh: function (type) {
      var list = Mine.all(type);
      if (!list.length) return Promise.resolve();
      return Promise.all(list.map(function (t) {
        return track(type, t).then(function (d) {
          if (d && d.item && d.item.status) t.status = d.item.status;
        }).catch(function () { });
      })).then(function () {
        var a = read();
        a.forEach(function (t) {
          list.forEach(function (n) { if (n.id === t.id) t.status = n.status; });
        });
        write(a);
        var boxes = U.qsa('[data-mine="' + type + '"]');
        if (!boxes.length) return;
        var cur = Mine.all(type);
        if (!cur.length) return;
        boxes.forEach(function (b) {
          b.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
            '<th>เลขที่ / รายละเอียด</th><th>วัน–เวลา</th><th>สถานะ</th><th></th>' +
            '</tr></thead><tbody>' + cur.map(Mine.rowHtml).join('') + '</tbody></table></div>';
        });
      });
    },

    section: function (type, title) {
      return '<div class="card" style="margin-top:14px"><div class="card__head"><h2>' + U.esc(title || 'รายการของฉัน') + '</h2>' +
        '<div class="spacer"></div><span class="small muted">เก็บในเบราว์เซอร์เครื่องนี้</span></div>' +
        '<div class="card__body" data-mine="' + type + '"></div></div>';
    }
  };
})(window);
