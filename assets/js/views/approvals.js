/* =====================================================================
   SCI108 / approvals — ศูนย์อนุมัติและติดตาม (รวมทุกประเภท)
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var state = { tab: 'all', data: null, loading: false };

  function card(kind, title, sub, bodyRows, status, actions) {
    var chip = { borrow: 'ขอยืม', oven: 'ตู้อบ', room: 'ห้องเรียน', broken: 'แจ้งชำรุด' }[kind] || kind;
    return '<div class="card" style="margin-bottom:12px"><div class="card__head" style="padding:13px 16px">' +
      '<span class="pill-role">' + U.esc(chip) + '</span><h3 style="font-size:14px">' + U.esc(title) + '</h3>' +
      '<div class="spacer"></div>' + UI.badge(status) + '</div>' +
      '<div class="card__body" style="padding:13px 16px">' +
      '<div class="small muted" style="margin-bottom:8px">' + U.esc(sub) + '</div>' +
      '<div class="small" style="display:grid;gap:3px">' + bodyRows + '</div>' +
      (actions ? '<div class="row" style="gap:7px;margin-top:12px;flex-wrap:wrap">' + actions + '</div>' : '') +
      '</div></div>';
  }

  function phoneRow(p) {
    return '<div>เบอร์โทรผู้ขอ: <b>' + (p ? '<a href="tel:' + U.esc(String(p).replace(/[^\d+]/g, '')) + '">' + U.esc(p) + '</a>' : '-') + '</b></div>';
  }

  function actions(kind, id, status) {
    var can = App.can('approve');
    if (!can) return '';
    var out = '';
    if (kind === 'broken') {
      if (status === 'รอตรวจสอบ') {
        out = '<button class="btn btn--sm btn--ok" data-act="broken-valid" data-id="' + U.esc(id) + '">' + U.icon('check') + 'ตรวจสอบ ถูกต้องแล้ว</button>' +
          '<button class="btn btn--sm btn--danger" data-act="broken-invalid" data-id="' + U.esc(id) + '">ตรวจสอบแล้ว ไม่ถูกต้อง</button>';
      }
      return out;
    }
    var st = kind === 'borrow' ? 'อนุมัติการยืม' : 'อนุมัติ';
    if (status !== st) out += '<button class="btn btn--sm btn--ok" data-act="ok" data-kind="' + kind + '" data-id="' + U.esc(id) + '">' + U.icon('check') + 'อนุมัติ</button>';
    if (status !== 'ไม่อนุมัติ') out += '<button class="btn btn--sm btn--danger" data-act="no" data-kind="' + kind + '" data-id="' + U.esc(id) + '">ไม่อนุมัติ</button>';
    return out;
  }

  function renderItems() {
    if (!state.data) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:70%"></div></div>';
    var d = state.data, out = '';
    var show = function (k) { return state.tab === 'all' || state.tab === k; };

    if (show('borrow')) d.borrow.forEach(function (t) {
      var items = (t.items || []).map(function (i) {
        return '<div>' + U.icon('dot-i', '') + '<b>' + U.sanitizeChem(i.name) + '</b> · ' + U.esc(U.dec(i.size)) + ' ' + U.esc(i.unit) + ' · จำนวน ' + U.num(i.qty) + ' ' + U.esc(i.unitUsed) + '</div>';
      }).join('');
      out += card('borrow', t.borrower + ' (' + (t.className || '—') + ')', t.id + ' · ยื่นเมื่อ ' + U.thaiDateTime(t.borrowedAt),
        items + phoneRow(t.phone) + '<div>วัตถุประสงค์: ' + U.esc(t.purpose) + '</div><div>ห้อง: ' + U.esc(t.room || '-') + ' · การเตรียม: ' + U.esc(t.prep) + '</div>',
        t.status, actions('borrow', t.id, t.status));
    });

    if (show('oven')) d.oven.forEach(function (o) {
      out += card('oven', o.name + ' (' + (o.className || '—') + ')', U.thaiDateTime(o.start) + ' ถึง ' + U.thaiDateTime(o.end),
        phoneRow(o.phone) +
        '<div>รวมเวลาอบ: <b>' + U.durationText(U.diffMinutes(o.start, o.end)) + '</b></div>' +
        '<div>อุณหภูมิ: <b>' + U.esc(U.dec(o.temp)) + ' °C</b></div><div>วัตถุประสงค์: ' + U.esc(o.purpose) + '</div>',
        o.status, actions('oven', o.id, o.status));
    });

    if (show('room')) d.room.forEach(function (r) {
      out += card('room', r.name + ' (' + (r.className || '—') + ')', U.thaiDate(r.date) + ' ' + U.thaiDay(r.date) + ' · ' + r.start + '–' + r.end + ' น.',
        phoneRow(r.phone) + '<div>ครูผู้ควบคุม: ' + U.esc(r.teacher) + '</div><div>วัตถุประสงค์: ' + U.esc(r.purpose) + '</div>' +
        (r.doc ? '<div>เอกสาร: ' + UI.fileChip(r.doc) + '</div>' : ''),
        r.status, actions('room', r.id, r.status));
    });

    if (show('broken')) d.broken.forEach(function (b) {
      out += card('broken', U.chemText(b.itemName) + ' (' + U.esc(b.category) + ')', 'แจ้งโดย ' + b.reporter + ' · ' + U.thaiDateTime(b.at),
        phoneRow(b.phone) + '<div>ขนาด: ' + U.esc(U.dec(b.size)) + ' ' + U.esc(b.unit) + ' · ตู้: ' + U.esc(b.cabinet || '-') + '</div>' +
        '<div>จำนวนที่แจ้ง: <b>' + U.esc(U.num(b.qty === undefined || b.qty === '' ? 1 : b.qty)) + ' ' + U.esc(b.unit || '') + '</b></div>' +
        '<div>วันหมดอายุ: ' + (b.expiry ? U.thaiDate(b.expiry) : '-') + '</div>' +
        (b.note ? '<div>อาการ: ' + U.esc(b.note) + '</div>' : '') +
        (b.reviewer ? '<div>ผู้ตรวจสอบ: ' + U.esc(b.reviewer) + '</div>' : ''),
        b.status, actions('broken', b.id, b.status));
    });

    if (!out) return UI.empty('checkCircle', 'ไม่มีรายการในหมวดนี้', 'ทุกคำขอได้รับการพิจารณาแล้ว');
    return out;
  }

  function counts() {
    var d = state.data || { borrow: [], oven: [], room: [], broken: [] };
    var f = function (arr, key, val) { return arr.filter(function (x) { return x[key] === val; }).length; };
    var all = f(d.borrow, 'status', 'รออนุมัติ') + f(d.oven, 'status', 'รอพิจารณา') + f(d.room, 'status', 'รอพิจารณา') + f(d.broken, 'status', 'รอตรวจสอบ');
    return {
      all: all,
      borrow: d.borrow.length, oven: d.oven.length, room: d.room.length, broken: d.broken.length,
      pending: {
        borrow: f(d.borrow, 'status', 'รออนุมัติ'), oven: f(d.oven, 'status', 'รอพิจารณา'),
        room: f(d.room, 'status', 'รอพิจารณา'), broken: f(d.broken, 'status', 'รอตรวจสอบ')
      }
    };
  }

  function tabs() {
    var c = counts();
    var t = [['all', 'ทั้งหมด', c.all], ['borrow', 'ขอยืม', c.pending.borrow], ['oven', 'ตู้อบ', c.pending.oven],
      ['room', 'ห้องเรียน', c.pending.room], ['broken', 'แจ้งชำรุด', c.pending.broken]];
    return '<div class="tabs">' + t.map(function (x) {
      return '<button class="tab' + (state.tab === x[0] ? ' is-active' : '') + '" data-tab="' + x[0] + '">' + x[1] +
        (x[2] ? ' <span class="badge badge--wait" style="margin-left:4px">' + x[2] + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function act(kind, id, status) {
    if (kind === 'broken') return review(id, status === 'valid');
    var isOk = status === 'ok';
    U.confirm({
      title: isOk ? 'อนุมัติรายการ' : 'ไม่อนุมัติรายการ',
      message: 'ยืนยันการเปลี่ยนสถานะรายการนี้',
      note: 'ผู้อนุมัติจะถูกบันทึกเป็น "' + App.user.name + '"',
      danger: !isOk,
      okText: isOk ? 'อนุมัติ' : 'ไม่อนุมัติ'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        var call;
        if (kind === 'borrow') call = App.call('borrow.update', { id: id, patch: { status: isOk ? 'อนุมัติการยืม' : 'ไม่อนุมัติ', approver: App.user.name } });
        else if (kind === 'oven') call = App.call('oven.update', { id: id, status: isOk ? 'อนุมัติ' : 'ไม่อนุมัติ' });
        else call = App.call('room.update', { id: id, status: isOk ? 'อนุมัติ' : 'ไม่อนุมัติ' });
        return call.then(function () {
          U.toast('บันทึกสถานะเรียบร้อย', 'ok');
          load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function review(id, valid) {
    var b = (state.data.broken || []).filter(function (x) { return x.id === id; })[0];
    if (!b) return;
    U.confirm({
      title: valid ? 'ตรวจสอบแล้ว ถูกต้อง' : 'ตรวจสอบแล้ว ไม่ถูกต้อง',
      message: U.chemText(b.itemName) + ' · ' + b.reporter,
      note: valid ? 'ระบบจะหักจำนวนในทะเบียน inventory ลง ' + U.num(b.qty === undefined || b.qty === '' ? 1 : b.qty) + ' ตามจำนวนที่แจ้ง' : 'จำนวนในทะเบียนจะไม่ถูกเปลี่ยนแปลง',
      danger: valid,
      okText: valid ? 'ยืนยันและหักจำนวนออกจากทะเบียน' : 'บันทึกผล'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('broken.review', { id: id, valid: valid }).then(function (res) {
          U.toast(w.SCI_brokenReviewMsg ? w.SCI_brokenReviewMsg(res, valid) : 'บันทึกผลการตรวจสอบแล้ว', res && (res.notFound || res.qtyUnknown) ? 'warn' : 'ok');
          load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function load(force) {
    var box = document.getElementById('ap-body');
    if (!box) return Promise.resolve();
    return Promise.all([App.call('borrow.list'), App.call('oven.list'), App.call('room.list'), App.call('broken.list')])
      .then(function (r) {
        state.data = { borrow: r[0].items, oven: r[1].items, room: r[2].items, broken: r[3].items };
        var t = document.getElementById('ap-tabs'); if (t) t.innerHTML = tabs();
        box.innerHTML = renderItems();
        var sum = document.getElementById('ap-sum');
        if (sum) sum.innerHTML = summary();
      }).catch(function (e) {
        box.innerHTML = UI.empty('alert', 'โหลดข้อมูลไม่สำเร็จ', e.message, '<button class="btn" data-retry>ลองใหม่</button>');
      });
  }

  function summary() {
    var c = counts();
    return '<div class="statline"><span>รออนุมัติทั้งหมด <b style="color:var(--warn)">' + c.all + '</b></span>' +
      '<span>ขอยืม <b>' + c.borrow + '</b></span><span>ตู้อบ <b>' + c.oven + '</b></span>' +
      '<span>ห้องเรียน <b>' + c.room + '</b></span><span>แจ้งชำรุด <b>' + c.broken + '</b></span></div>';
  }

  App.viewApprovals = {
    render: function () {
      return UI.pageHead('อนุมัติและติดตาม', 'ศูนย์รวมการอนุมัติการยืม การใช้ตู้อบ การใช้ห้อง และการตรวจสอบการแจ้งชำรุด') +
        '<div class="banner banner--info">' + U.icon('shield') + '<div>เฉพาะ Admin, Lab Boy และ Teacher เท่านั้นที่อนุมัติได้ — ระบบบันทึกชื่อผู้อนุมัติทุกครั้ง</div></div>' +
        '<div class="card"><div class="card__head"><div id="ap-tabs">' + tabs() + '</div><div class="spacer"></div><div id="ap-sum">' + summary() + '</div></div>' +
        '<div class="card__body" id="ap-body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:70%"></div></div></div>';
    },
    mount: function (root) {
      root.addEventListener('click', function (e) {
        var t = e.target.closest('[data-tab]');
        if (t) {
          state.tab = t.getAttribute('data-tab');
          root.querySelector('#ap-tabs').innerHTML = tabs();
          root.querySelector('#ap-body').innerHTML = renderItems();
          return;
        }
        var a = e.target.closest('[data-act]');
        if (a) {
          var kind = a.getAttribute('data-kind');
          var action = a.getAttribute('data-act');
          var id = a.getAttribute('data-id');
          if (action === 'broken-valid') return review(id, true);
          if (action === 'broken-invalid') return review(id, false);
          return act(kind, id, action);
        }
        if (e.target.closest('[data-retry]')) return load(true);
      });
      // tabs ถูก re-render ภายใน #ap-tabs จึงใช้ delegation บน root (ด้านบน)
      load();
    }
  };
})(window);
