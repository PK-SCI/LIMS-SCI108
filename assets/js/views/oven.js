/* =====================================================================
   SCI108 / oven — ขอใช้ตู้อบ
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var state = { pub: [], pubLoaded: false,  items: [], loaded: false, status: '' };

  function durationHtml(a, b) {
    if (!a || !b || !(a < b)) return '<span class="muted">—</span>';
    var mins = U.diffMinutes(a, b);
    return U.durationText(mins) + (mins % 60 ? ' <span class="muted small">(≈ ' + U.num(mins / 60, 2) + ' ชม.)</span>' : '');
  }

  function openForm() {
    var today = U.todayISO();
    var m = U.modal({
      title: 'ขอใช้ตู้อบ',
      sub: 'บันทึกลงแผ่นงาน oven · ระบบตรวจเวลาทับซ้อนให้อัตโนมัติ',
      wide: true,
      body: '<form id="ov-form" novalidate>' +
        '<div class="form-grid">' +
        UI.nameField({ label: 'ชื่อผู้ยืม' }) +
        UI.classField({}) +
        '<div class="field"><label class="lbl" for="ov-phone">เบอร์โทรติดต่อ <span class="req">*</span></label>' +
        '<input type="tel" id="ov-phone" name="phone" inputmode="numeric" placeholder="08X-XXX-XXXX" required /></div>' +
        '<div class="field"><label class="lbl" for="ov-temp">อุณหภูมิที่อบ (°C) <span class="req">*</span></label>' +
        '<input id="ov-temp" name="temp" type="number" step="any" inputmode="decimal" placeholder="เช่น 105" required /></div>' +
        '</div>' +
        '<div class="form-grid">' +
        '<div class="field"><label class="lbl" for="ov-sd">วันที่เริ่มใช้ <span class="req">*</span></label>' +
        '<input type="date" id="ov-sd" name="startDate" value="' + today + '" required /><div class="hint" data-thai-start></div></div>' +
        '<div class="field"><label class="lbl" for="ov-st">เวลาที่เริ่มใช้ <span class="req">*</span></label>' +
        '<input type="time" id="ov-st" name="startTime" value="09:00" required /></div>' +
        '<div class="field"><label class="lbl" for="ov-ed">วันที่สิ้นสุดการใช้ <span class="req">*</span></label>' +
        '<input type="date" id="ov-ed" name="endDate" value="' + today + '" required /><div class="hint" data-thai-end></div></div>' +
        '<div class="field"><label class="lbl" for="ov-et">เวลาที่สิ้นสุดการใช้ <span class="req">*</span></label>' +
        '<input type="time" id="ov-et" name="endTime" value="11:00" required /></div>' +
        '</div>' +
        '<div class="total-line" data-dur><span>รวมเวลาอบ</span><b>—</b></div>' +
        '<div class="field" style="margin-top:14px"><label class="lbl" for="ov-purpose">วัตถุประสงค์การใช้ <span class="req">*</span></label>' +
        '<textarea id="ov-purpose" name="purpose" rows="3" placeholder="เช่น อบอุปกรณ์แก้วหลังล้าง อบตัวอย่างดิน…" required></textarea></div>' +
        '<div class="card" style="box-shadow:none;background:var(--surface-2);margin-top:6px"><div class="card__head" style="padding:10px 14px"><h3 style="font-size:13px">ตารางการใช้ตู้อบวันที่เลือก</h3></div>' +
        '<div class="card__body" style="padding:12px 14px" data-daylist><p class="note">เลือกวันที่เพื่อดูตาราง</p></div></div>' +
        '</form>',
      foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>' + U.icon('check') + 'ส่งคำขอใช้ตู้อบ</button>',
      onMount: function (root, close) {
        UI.bindName(root);
        root.querySelector('#ov-phone').addEventListener('input', function (e) { U.maskPhone(e.target); });

        function val() {
          var s = root.querySelector('#ov-sd').value + 'T' + root.querySelector('#ov-st').value;
          var e = root.querySelector('#ov-ed').value + 'T' + root.querySelector('#ov-et').value;
          return { start: s, end: e };
        }
        function paint() {
          var v = val();
          var box = root.querySelector('[data-dur]');
          box.innerHTML = '<span>รวมเวลาอบ</span><b>' + durationHtml(v.start, v.end) + '</b>';
          root.querySelector('[data-thai-start]').textContent = root.querySelector('#ov-sd').value ? U.thaiDate(root.querySelector('#ov-sd').value) : '';
          root.querySelector('[data-thai-end]').textContent = root.querySelector('#ov-ed').value ? U.thaiDate(root.querySelector('#ov-ed').value) : '';
          var d = root.querySelector('#ov-sd').value;
          var box2 = root.querySelector('[data-daylist]');
          if (App.isGuest()) {
            box2.innerHTML = '<p class="note">กำลังตรวจตารางการใช้ตู้อบ…</p>';
            if (d) App.call('oven.busy', { date: d }).then(function (r) {
              var busy = (r.busy || []).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
              box2.innerHTML = busy.length ? busy.map(function (o) {
                return '<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line-2)">' +
                  '<span class="small"><b>' + U.hm(o.start) + '–' + U.hm(o.end) + '</b> · ไม่ว่าง</span>' +
                  '<span class="badge badge--warn">มีการจองแล้ว</span></div>';
              }).join('') : '<p class="note">ช่วงเวลาว่างทั้งวัน — ยังไม่มีการจองตู้อบในวันนี้</p>';
            }).catch(function () { box2.innerHTML = '<p class="note">ดูตารางไม่สำเร็จ — ระบบจะตรวจเวลาทับซ้อนให้อีกครั้งตอนบันทึก</p>'; });
            return;
          }
          var list = state.items.filter(function (o) {
            return o.status !== 'ไม่อนุมัติ' && String(o.start).slice(0, 10) === d;
          }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
          box2.innerHTML = list.length ? list.map(function (o) {
            return '<div class="row" style="justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line-2)">' +
              '<span class="small"><b>' + U.hm(String(o.start).slice(11)) + '–' + U.hm(String(o.end).slice(11)) + '</b> · ' + U.esc(o.name) + '</span>' +
              UI.badge(o.status) + '</div>';
          }).join('') : '<p class="note">ยังไม่มีการจองตู้อบในวันนี้</p>';
        }
        U.qsa('input', root).forEach(function (i) { i.addEventListener('change', paint); i.addEventListener('input', paint); });
        paint();

        root.querySelector('[data-save]').addEventListener('click', function () {
          var btn = this;
          var v = val();
          var data = {
            name: root.querySelector('[name=name]').value.trim(),
            className: UI.readClass(root),
            phone: root.querySelector('#ov-phone').value.trim(),
            start: v.start, end: v.end,
            temp: root.querySelector('#ov-temp').value.trim(),
            purpose: root.querySelector('#ov-purpose').value.trim()
          };
          if (!data.name) return U.toast('กรุณากรอกชื่อผู้ยืม', 'warn');
          if (!U.phoneOK(data.phone)) return U.toast('เบอร์โทรต้องอยู่ในรูปแบบ 0XX-XXX-XXXX', 'warn');
          if (!data.temp) return U.toast('กรุณากรอกอุณหภูมิที่อบ', 'warn');
          if (!(data.start < data.end)) return U.toast('วันและเวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น', 'warn');
          if (!data.purpose) return U.toast('กรุณากรอกวัตถุประสงค์การใช้', 'warn');

          U.withBusy(btn, function () {
            return App.call('oven.create', { data: data }).then(function (res) {
              close(); U.toast('ส่งคำขอใช้ตู้อบเรียบร้อย รอการพิจารณา', 'ok');
              if (App.isGuest() && App.Mine) {
                App.Mine.add({
                  type: 'oven', id: (res && res.id) || '', phone: data.phone, passcode: '',
                  when: U.thaiDateShortTime(data.start) + ' – ' + U.hm(data.end.slice(11)) + ' น.',
                  summary: 'อบที่ ' + U.dec(data.temp) + ' °C · ' + U.chemText(data.purpose || ''),
                  status: 'รอพิจารณา'
                });
              }
              oven.load(true); App.refreshPending();
            });
          }).catch(function (e) { App.fail(e); });
        });
      }
    });
  }

  function setStatus(o, status) {
    U.confirm({
      title: status === 'อนุมัติ' ? 'อนุมัติการใช้ตู้อบ' : status === 'ไม่อนุมัติ' ? 'ไม่อนุมัติการใช้ตู้อบ' : 'ตั้งเป็นรอพิจารณา',
      message: o.name + ' · ' + U.thaiDateShortTime(o.start) + ' – ' + U.hm(String(o.end).slice(11)) + ' น.',
      note: status === 'รอพิจารณา' ? '' : 'ระบบจะบันทึกชื่อผู้อนุมัติเป็น "' + App.user.name + '"',
      danger: status === 'ไม่อนุมัติ',
      okText: status
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('oven.update', { id: o.id, status: status }).then(function () {
          U.toast('บันทึกสถานะแล้ว', 'ok'); oven.load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function rowHtml(o) {
    var can = App.can('approve');
    return '<tr>' +
      '<td><b>' + U.esc(o.name) + '</b><div class="t-detail">' + U.esc(o.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (o.phone ? '<a href="tel:' + U.esc(String(o.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(o.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="nowrap">' + U.thaiDateShortTime(o.start) + '<div class="t-detail">ถึง ' + U.thaiDateShortTime(o.end) + '</div></td>' +
      '<td class="nowrap"><b>' + U.durationText(U.diffMinutes(o.start, o.end)) + '</b></td>' +
      '<td class="tnum">' + U.esc(U.dec(o.temp)) + ' °C</td>' +
      '<td>' + UI.badge(o.status) + (o.approver ? '<div class="t-detail">' + U.esc(o.approver) + '</div>' : '') + '</td>' +
      '<td class="nowrap">' + (o.at ? U.thaiDateShort(o.at) + '<div class="t-detail">' + U.hm(String(o.at).slice(11)) + ' น.</div>' : '<span class="muted">—</span>') + '</td>' +
      '<td style="min-width:160px">' + UI.det('รายละเอียด', '<div class="det__body"><div class="kv"><span>เบอร์โทรผู้ขอ</span><span>' + U.esc(o.phone || '-') + '</span></div><div class="kv"><span>วัตถุประสงค์</span><span>' + U.esc(o.purpose) + '</span></div>' +
        (o.at ? '<div class="kv"><span>ขอเมื่อ</span><span>' + U.thaiDateTime(o.at) + '</span></div>' : '') + '</div></div>') +
      (can ? '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
        (o.status !== 'อนุมัติ' ? '<button class="btn btn--sm btn--ok" data-set="อนุมัติ" data-id="' + U.esc(o.id) + '">' + U.icon('check') + 'อนุมัติ</button>' : '') +
        (o.status !== 'ไม่อนุมัติ' ? '<button class="btn btn--sm btn--danger" data-set="ไม่อนุมัติ" data-id="' + U.esc(o.id) + '">ไม่อนุมัติ</button>' : '') +
        '</div>' : '') + '</td></tr>';
  }

  function rowPublic(o) {
    return '<tr>' +
      '<td><b>' + U.esc(o.name) + '</b><div class="t-detail">' + U.esc(o.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (o.phone ? '<a href="tel:' + U.esc(String(o.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(o.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="nowrap">' + U.thaiDateShortTime(o.start) + '<div class="t-detail">ถึง ' + U.thaiDateShortTime(o.end) + '</div></td>' +
      '<td class="nowrap"><b>' + U.durationText(U.diffMinutes(o.start, o.end)) + '</b></td>' +
      '<td class="tnum">' + U.esc(U.dec(o.temp)) + ' °C</td>' +
      '<td>' + UI.badge(o.status) + (o.approver ? '<div class="t-detail">' + U.esc(o.approver) + '</div>' : '') + '</td>' +
      '<td class="nowrap">' + (o.at ? U.thaiDateShort(o.at) + '<div class="t-detail">' + U.hm(String(o.at).slice(11)) + ' น.</div>' : '<span class="muted">—</span>') + '</td>' +
      '<td style="min-width:150px">' + UI.det('รายละเอียด', '<div class="det__body"><div class="kv"><span>วัตถุประสงค์</span><span>' + U.esc(o.purpose) + '</span></div>' +
        (o.at ? '<div class="kv"><span>ขอเมื่อ</span><span>' + U.thaiDateTime(o.at) + '</span></div>' : '') + '</div>') + '</td></tr>';
  }

  function publicTableHtml() {
    if (!state.pubLoaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!state.pub.length) return UI.empty('oven', 'ยังไม่มีคำขอใช้ตู้อบในระบบ', 'รายการที่ทุกคนส่งจะแสดงที่นี่เมื่อมีการใช้งาน');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ผู้ยืม</th><th>เบอร์โทร</th><th>ช่วงเวลาการใช้</th><th>รวมเวลาอบ</th><th>อุณหภูมิ</th><th>สถานะ</th><th>ขอเมื่อ</th><th></th></tr></thead><tbody>' +
      state.pub.map(rowPublic).join('') + '</tbody></table></div>';
  }

  function loadPublic() {
    return App.call('oven.public').then(function (d) {
      state.pub = d.items || []; state.pubLoaded = true;
      var el = document.getElementById('ov-pub'); if (el) el.innerHTML = publicTableHtml();
    }).catch(function (e) {
      state.pubLoaded = true;
      var el = document.getElementById('ov-pub');
      if (el) el.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
    });
  }

  function tableHtml() {
    var list = state.items.filter(function (o) { return !state.status || o.status === state.status; });
    if (!state.loaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!list.length) return UI.empty('oven', 'ยังไม่มีคำขอใช้ตู้อบ', 'สร้างคำขอแรกเพื่อจองเวลาการใช้ตู้อบ',
      '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ตู้อบ</button>');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ผู้ยืม</th><th>เบอร์โทร</th><th>ช่วงเวลาการใช้</th><th>รวมเวลาอบ</th><th>อุณหภูมิ</th><th>สถานะ</th><th>ขอเมื่อ</th><th></th></tr></thead><tbody>' +
      list.map(rowHtml).join('') + '</tbody></table></div>';
  }

  var oven = App.viewOven = {
    load: function (force) {
      if (App.isGuest()) { if (App.Mine) App.Mine.paint('oven'); return loadPublic(); }
      if (state.loaded && !force) return Promise.resolve();
      if (force) state.loaded = false;
      return App.call('oven.list').then(function (d) {
        state.items = d.items || []; state.loaded = true;
        var t = document.getElementById('ov-table'); if (t) t.innerHTML = tableHtml();
      }).catch(function (e) {
        state.loaded = true;
        var t = document.getElementById('ov-table');
        if (t) t.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
      });
    },
    render: function () {
      if (App.isGuest()) {
        return UI.pageHead('ขอใช้ตู้อบ', 'ส่งคำขอได้ทันทีโดยไม่ต้องเข้าสู่ระบบ · ระบบตรวจเวลาทับซ้อนให้อัตโนมัติ',
          '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ตู้อบ</button>') +
          '<div class="banner banner--info">' + U.icon('oven') + '<div>กรอกช่วงเวลาและอุณหภูมิที่ต้องการ ระบบจะแจ้งเตือนหากช่วงเวลาทับกับการจองเดิม ' +
          'และเจ้าหน้าที่จะพิจารณาอนุมัติ</div></div>' +
          App.Mine.section('oven', 'คำขอใช้ตู้อบของฉัน') +
          '<div class="card"><div class="card__head"><h2>คำขอใช้ตู้อบของทุกคน</h2>' +
          '<span class="badge badge--mute">อ่านอย่างเดียว</span></div>' +
          '<div id="ov-pub">' + publicTableHtml() + '</div></div>';
      }
      var todayCount = state.items.filter(function (o) {
        return String(o.start).slice(0, 10) === U.todayISO() && o.status !== 'ไม่อนุมัติ';
      }).length;
      return UI.pageHead('ขอใช้ตู้อบ', 'จองเวลาการใช้ตู้อบ · ระบบป้องกันการจองเวลาทับซ้อน',
        '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ตู้อบ</button>') +
        '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
        '<div class="kpi"><div class="kpi__l">' + U.icon('oven') + 'คำขอทั้งหมด</div><div class="kpi__v">' + state.items.length + '</div><div class="kpi__d">ทุกรายการในระบบ</div></div>' +
        '<div class="kpi kpi--warn"><div class="kpi__l">' + U.icon('clock') + 'รอพิจารณา</div><div class="kpi__v">' + state.items.filter(function (o) { return o.status === 'รอพิจารณา'; }).length + '</div><div class="kpi__d">รอผู้ดูแลอนุมัติ</div></div>' +
        '<div class="kpi kpi--ok"><div class="kpi__l">' + U.icon('calendar') + 'ใช้งานวันนี้</div><div class="kpi__v">' + todayCount + '</div><div class="kpi__d">' + U.thaiDate(U.todayISO()) + '</div></div>' +
        '</div>' +
        '<div class="card"><div class="card__head"><h2>รายการขอใช้ตู้อบ</h2><div class="spacer"></div>' +
        '<select id="ov-filter" style="max-width:200px"><option value="">ทุกสถานะ</option>' +
        ['รอพิจารณา', 'อนุมัติ', 'ไม่อนุมัติ'].map(function (s) { return '<option' + (state.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
        '</select></div><div id="ov-table">' + tableHtml() + '</div></div>';
    },
    mount: function (root) {
      if (App.isGuest()) {
        root.addEventListener('click', function (e) { if (e.target.closest('[data-new]')) return openForm(); });
        App.Mine.paint('oven');
        loadPublic();
        return;
      }
      root.querySelector('#ov-filter').addEventListener('change', function (e) {
        state.status = e.target.value;
        root.querySelector('#ov-table').innerHTML = tableHtml();
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-new]')) return openForm();
        var s = e.target.closest('[data-set]');
        if (s) return setStatus(state.items.filter(function (o) { return o.id === s.getAttribute('data-id'); })[0], s.getAttribute('data-set'));
      });
      oven.load(true);
    }
  };
})(window);
