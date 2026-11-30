/* =====================================================================
   SCI108 / dashboard — ภาพรวมระบบ
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;

  function greet() {
    var h = new Date().getHours();
    if (h < 12) return 'สวัสดีตอนเช้า';
    if (h < 17) return 'สวัสดีตอนบ่าย';
    return 'สวัสดีตอนเย็น';
  }

  function kpi(label, icon, value, note, tone) {
    return '<div class="kpi ' + (tone ? 'kpi--' + tone : '') + '"><div class="kpi__l">' + U.icon(icon) + U.esc(label) + '</div>' +
      '<div class="kpi__v">' + value + '</div><div class="kpi__d">' + U.esc(note) + '</div></div>';
  }

  function pendingItem(kind, title, sub, badge, id) {
    return '<div class="row" style="justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line-2);gap:10px">' +
      '<div style="min-width:0"><div class="small" style="font-weight:600;color:var(--ink)">' + U.esc(title) + '</div>' +
      '<div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + U.esc(sub) + '</div></div>' +
      '<div class="row" style="gap:6px;flex:none">' + badge +
      (App.can('approve') ? '<button class="btn btn--sm btn--ok" data-quick="' + kind + '" data-id="' + U.esc(id) + '">อนุมัติ</button>' : '') +
      '</div></div>';
  }

  function paint(root, d) {
    var today = U.todayISO();
    var borrows = d.borrow || [], ovens = d.oven || [], rooms = d.room || [], brokens = d.broken || [], inv = d.inventory || [];
    var pendB = borrows.filter(function (x) { return x.status === 'รออนุมัติ'; });
    var pendO = ovens.filter(function (x) { return x.status === 'รอพิจารณา'; });
    var pendR = rooms.filter(function (x) { return x.status === 'รอพิจารณา'; });
    var pendK = brokens.filter(function (x) { return x.status === 'รอตรวจสอบ'; });
    var exp = inv.filter(function (i) { return UI.expired(i.expiry); });
    var soon = inv.filter(function (i) { return UI.expiringSoon(i.expiry) && !UI.expired(i.expiry); });
    var activeBorrow = borrows.filter(function (x) { return x.status === 'อนุมัติการยืม'; });
    var todayOven = ovens.filter(function (o) { return String(o.start).slice(0, 10) === today && o.status !== 'ไม่อนุมัติ'; });
    var todayRoom = rooms.filter(function (r) { return r.date === today && r.status !== 'ไม่อนุมัติ'; });
    var totalPending = pendB.length + pendO.length + pendR.length + pendK.length;

    var pendingHtml = '';
    pendB.slice(0, 3).forEach(function (t) {
      pendingHtml += pendingItem('borrow', 'ขอยืม · ' + t.borrower, t.id + ' · ' + (t.items || []).length + ' รายการ · ' + U.thaiDateShort(t.useAt), UI.badge(t.status), t.id);
    });
    pendO.slice(0, 2).forEach(function (o) {
      pendingHtml += pendingItem('oven', 'ตู้อบ · ' + o.name, U.thaiDateShortTime(o.start) + '–' + U.hm(String(o.end).slice(11)) + ' น. · ' + U.dec(o.temp) + ' °C', UI.badge(o.status), o.id);
    });
    pendR.slice(0, 2).forEach(function (r) {
      pendingHtml += pendingItem('room', 'ห้องเรียน · ' + r.name, U.thaiDateShort(r.date) + ' ' + r.start + '–' + r.end + ' น.', UI.badge(r.status), r.id);
    });
    pendK.slice(0, 2).forEach(function (b) {
      pendingHtml += pendingItem('broken', 'แจ้งชำรุด · ' + U.chemText(b.itemName), b.reporter + ' · ' + b.category, UI.badge(b.status), b.id);
    });
    if (!pendingHtml) pendingHtml = UI.empty('checkCircle', 'ไม่มีรายการรออนุมัติ', 'ทุกคำขอได้รับการพิจารณาแล้ว');

    var expHtml = exp.concat(soon).slice(0, 7).map(function (i) {
      return '<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line-2);gap:8px">' +
        '<div style="min-width:0"><div class="small" style="font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
        U.sanitizeChem(i.name) + '</div><div class="small muted">' + U.esc(i.category) + ' · ' + U.esc(i.cabinet || '-') + '</div></div>' +
        (UI.expired(i.expiry) ? '<span class="badge badge--no">หมดอายุ</span>' : '<span class="badge badge--wait">ใกล้หมดอายุ</span>') + '</div>';
    }).join('');
    if (!expHtml) expHtml = UI.empty('checkCircle', 'ไม่มีสารเคมีหมดอายุ', 'ทะเบียนทั้งหมดอยู่ในสภาพพร้อมใช้');

    var recent = borrows.slice(0, 6).map(function (t) {
      return '<div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line-2);gap:10px">' +
        '<div style="min-width:0"><div class="small" style="font-weight:600">' + U.esc(t.borrower) + '</div>' +
        '<div class="small muted">' + U.esc(t.id) + ' · ' + U.thaiDateShortTime(t.borrowedAt) + '</div></div>' +
        UI.badge(t.status) + '</div>';
    }).join('');

    root.innerHTML =
      '<div class="page-head"><div><h1>' + greet() + ' · ' + U.esc(App.user.name) + '</h1>' +
      '<p>' + U.thaiDate(today) + ' · ' + U.thaiDay(today) + ' — ภาพรวมห้องปฏิบัติการเคมี SCI108</p></div>' +
      '<div class="row row--wrap">' +
      '<button class="btn" data-go="transaction">' + U.icon('flask') + 'ขอยืมอุปกรณ์</button>' +
      '<button class="btn btn--primary" data-go="schedules">' + U.icon('calendar') + 'ขอใช้ห้อง</button></div></div>' +

      '<div class="kpis">' +
      kpi('รออนุมัติ / รอตรวจสอบ', 'inbox', totalPending, 'ขอยืม ' + pendB.length + ' · ตู้อบ ' + pendO.length + ' · ห้อง ' + pendR.length + ' · แจ้งซ่อม ' + pendK.length, totalPending ? 'warn' : 'ok') +
      kpi('กำลังยืม (ยังไม่คืน)', 'flask', activeBorrow.length, 'ต้องติดตามการคืนอุปกรณ์', '') +
      kpi('ใช้ตู้อบวันนี้', 'oven', todayOven.length, 'รายการที่อนุมัติ/รอพิจารณา', '') +
      kpi('จองห้องวันนี้', 'calendar', todayRoom.length, 'นอกตารางเรียน', '') +
      '</div>' +

      (exp.length ? '<div class="banner banner--danger">' + U.icon('alert') + '<div><b>พบสารเคมี/อุปกรณ์หมดอายุ ' + exp.length + ' รายการ</b> — ควรแจ้งลบผ่านเมนู “แจ้งลบ / แจ้งชำรุด”</div></div>' : '') +

      '<div class="grid-2">' +
      '<div class="card"><div class="card__head"><h2>รอการอนุมัติ</h2><div class="spacer"></div>' +
      '<button class="linkbtn" data-go="approvals">ดูทั้งหมด</button></div>' +
      '<div class="card__body" style="padding-top:6px;padding-bottom:8px">' + pendingHtml + '</div></div>' +

      '<div class="card"><div class="card__head"><h2>สารเคมี / อุปกรณ์ใกล้หมดอายุ</h2><div class="spacer"></div>' +
      '<button class="linkbtn" data-go="inventory">ทะเบียน</button></div>' +
      '<div class="card__body" style="padding-top:6px;padding-bottom:8px">' + expHtml + '</div></div>' +
      '</div>' +

      '<div class="card section-gap"><div class="card__head"><h2>รายการขอยืมล่าสุด</h2><div class="spacer"></div>' +
      '<button class="linkbtn" data-go="transaction">ดูทั้งหมด</button></div>' +
      '<div class="card__body" style="padding-top:6px;padding-bottom:8px">' + (recent || UI.empty('flask', 'ยังไม่มีรายการ')) + '</div></div>';
  }

  function quickApprove(kind, id, root) {
    var map = {
      borrow: { action: 'borrow.update', status: 'อนุมัติการยืม' },
      oven: { action: 'oven.update', status: 'อนุมัติ' },
      room: { action: 'room.update', status: 'อนุมัติ' }
    };
    if (kind === 'broken') {
      U.toast('โปรดตรวจสอบในเมนู “อนุมัติและติดตาม” เพื่อยืนยันผลและลบออกจากทะเบียน', 'warn');
      return App.navigate('approvals');
    }
    var cfg = map[kind];
    U.confirm({
      title: 'อนุมัติรายการ',
      message: 'ยืนยันการอนุมัติรายการนี้ด้วยชื่อ "' + App.user.name + '"',
      okText: 'อนุมัติ'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        var payload = kind === 'borrow' ? { id: id, patch: { status: cfg.status, approver: App.user.name } } : { id: id, status: cfg.status };
        return App.call(cfg.action, payload).then(function () {
          U.toast('อนุมัติเรียบร้อย', 'ok');
          dash.load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  var dash = App.viewDashboard = {
    render: function () {
      return '<div id="dash-body"><div class="card__body"><div class="skel" style="height:22px;width:40%;margin-bottom:14px"></div>' +
        '<div class="skel" style="margin-bottom:8px"></div><div class="skel" style="width:70%"></div></div></div>';
    },
    load: function (force) {
      var root = document.getElementById('dash-body');
      if (!root) return Promise.resolve();
      return Promise.all([
        App.call('borrow.list'), App.call('oven.list'), App.call('room.list'),
        App.call('broken.list'), App.call('inventory.list')
      ]).then(function (r) {
        paint(root, { borrow: r[0].items, oven: r[1].items, room: r[2].items, broken: r[3].items, inventory: r[4].items });
      }).catch(function (e) {
        root.innerHTML = UI.empty('alert', 'โหลดข้อมูลภาพรวมไม่สำเร็จ', e.message, '<button class="btn" data-retry>' + U.icon('refresh') + 'ลองใหม่</button>');
      });
    },
    mount: function (root) {
      root.addEventListener('click', function (e) {
        var g = e.target.closest('[data-go]');
        if (g) return App.navigate(g.getAttribute('data-go'));
        var q = e.target.closest('[data-quick]');
        if (q) return quickApprove(q.getAttribute('data-quick'), q.getAttribute('data-id'), root);
        if (e.target.closest('[data-retry]')) return dash.load(true);
      });
      dash.load(true);
    }
  };
})(window);
