/* =====================================================================
   SCI108 / schedules — ขอใช้ห้องเรียน (นอกตารางเรียน)
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var state = { items: [], pub: [], loaded: false, pubLoaded: false, status: '', tt: null };

  function conflictRange(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }

  function openForm() {
    var today = U.todayISO();
    U.modal({
      title: 'ขอใช้ห้องเรียน (นอกตารางเรียน)',
      sub: 'ระบบเทียบกับตารางเรียน (dataroom) และการจองที่มีอยู่',
      wide: true,
      body: '<form id="rm-form" novalidate>' +
        '<div class="form-grid">' +
        UI.nameField({ label: 'ชื่อผู้ขอ' }) +
        UI.classField({}) +
        '<div class="field"><label class="lbl" for="rm-phone">เบอร์โทร <span class="req">*</span></label>' +
        '<input type="tel" id="rm-phone" name="phone" inputmode="numeric" placeholder="08X-XXX-XXXX" required /></div>' +
        '</div>' +
        '<div class="form-grid form-grid--3">' +
        '<div class="field"><label class="lbl" for="rm-date">วันที่ขอใช้ <span class="req">*</span></label>' +
        '<input type="date" id="rm-date" name="date" value="' + today + '" required /><div class="hint" data-thai></div></div>' +
        '<div class="field"><label class="lbl" for="rm-start">เวลาเริ่มใช้ <span class="req">*</span></label>' +
        '<input type="time" id="rm-start" name="start" value="15:50" required /></div>' +
        '<div class="field"><label class="lbl" for="rm-end">เวลาสิ้นสุด <span class="req">*</span></label>' +
        '<input type="time" id="rm-end" name="end" value="17:20" required /></div>' +
        '</div>' +
        UI.nameField({ label: 'ครูผู้ควบคุม', key: 'teacher', prefix: 'นาย' }) +
        '<div class="field"><label class="lbl" for="rm-purpose">วัตถุประสงค์การใช้งาน <span class="req">*</span></label>' +
        '<textarea id="rm-purpose" name="purpose" rows="3" placeholder="ระบุเหตุผลการใช้งาน เช่น ทำแล็บเพิ่มเติม ซ้อมโครงงาน…" required></textarea></div>' +
        '<div class="field"><label class="lbl">เอกสารบันทึกข้อความ (ถ้ามี)</label>' +
        '<label class="drop"><input type="file" accept="application/pdf,image/*" data-doc>' + U.icon('upload') +
        '<b>แนบไฟล์ PDF หรือภาพ 1 ไฟล์</b><span>ไฟล์จะถูกเก็บใน Google Drive และบันทึกลิงก์ในแผ่นงาน</span></label>' +
        '<div class="preview-grid" data-docprev></div></div>' +
        '<div class="card" style="box-shadow:none;background:var(--surface-2)"><div class="card__head" style="padding:10px 14px">' +
        '<h3 style="font-size:13px">ตารางใช้ห้องของวันที่เลือก</h3><div class="spacer"></div><span class="small muted" data-daylabel></span></div>' +
        '<div class="card__body" style="padding:12px 14px" data-tt><p class="note">กำลังตรวจตาราง…</p></div></div>' +
        '</form>',
      foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>' + U.icon('check') + 'ส่งคำขอใช้ห้อง</button>',
      onMount: function (root, close) {
        UI.bindName(root);
        root.querySelector('#rm-phone').addEventListener('input', function (e) { U.maskPhone(e.target); });
        var doc = null;

        root.querySelector('[data-doc]').addEventListener('change', function (e) {
          var f = e.target.files && e.target.files[0];
          e.target.value = '';
          if (!f) return;
          if (!/^(application\/pdf|image\/)/.test(f.type)) return U.toast('รับเฉพาะไฟล์ PDF หรือรูปภาพ', 'warn');
          if (f.size > 8 * 1024 * 1024) return U.toast('ไฟล์ใหญ่เกิน 8 MB', 'warn');
          var job = /^image\//.test(f.type) ? U.resizeImage(f, 1600, 0.82) : U.readFile(f);
          job.then(function (r) {
            doc = r;
            root.querySelector('[data-docprev]').innerHTML = '<div class="preview" style="aspect-ratio:auto;height:64px;width:auto;min-width:64px">' +
              (r.preview ? '<img src="' + r.preview + '" alt="" />' : '<div style="display:grid;place-items:center;height:100%;padding:0 8px;font-size:11px">PDF</div>') +
              '<button type="button" data-rmdoc>×</button><span class="fname">' + U.esc(r.name) + '</span></div>';
          }).catch(function (err) { U.toast(err.message, 'err'); });
        });
        root.addEventListener('click', function (e) {
          if (e.target.closest('[data-rmdoc]')) { doc = null; root.querySelector('[data-docprev]').innerHTML = ''; }
        });

        var dateEl = root.querySelector('#rm-date');
        var startEl = root.querySelector('#rm-start');
        var endEl = root.querySelector('#rm-end');

        var reqSeq = 0;
        function check() {
          var date = dateEl.value, s = startEl.value, e = endEl.value;
          root.querySelector('[data-thai]').textContent = date ? U.thaiDate(date) + ' · ' + U.thaiDay(date) : '';
          root.querySelector('[data-daylabel]').textContent = date ? U.thaiDay(date) : '';
          if (!date) return;
          var my = ++reqSeq;
          App.call('room.timetable', { date: date }).then(function (d) {
            if (my !== reqSeq) return;
            state.tt = d;
            var lessons = (d.lessons || []).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
            var bookings = (d.bookings || []).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
            var clashL = lessons.filter(function (l) { return conflictRange(s, e, l.start, l.end); });
            var clashB = bookings.filter(function (b) { return conflictRange(s, e, b.start, b.end); });
            var box = root.querySelector('[data-tt]');
            var html = '';
            if (clashL.length || clashB.length) {
              html += '<div class="banner banner--danger" style="margin:0 0 10px">' + U.icon('alert') + '<div><b>ช่วงเวลานี้ทับซ้อน</b><br>' +
                clashL.map(function (l) { return 'ตารางเรียน ' + l.code + ' ' + l.name + ' (' + l.start + '–' + l.end + ')'; }).join('<br>') +
                (clashL.length && clashB.length ? '<br>' : '') +
                clashB.map(function (b) { return 'การจอง: ' + b.name + ' (' + b.start + '–' + b.end + ')'; }).join('<br>') +
                '</div></div>';
            } else if (s && e && s < e) {
              html += '<div class="banner banner--info" style="margin:0 0 10px">' + U.icon('checkCircle') + '<div>ช่วงเวลานี้ว่าง ไม่ทับกับตารางเรียนหรือการจองที่มีอยู่</div></div>';
            }
            html += lessons.length ? '<div class="small" style="font-weight:600;color:var(--ink-2);margin:8px 0 4px">ตารางเรียน</div>' +
              lessons.map(function (l) {
                var clash = conflictRange(s, e, l.start, l.end);
                return '<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line-2)">' +
                  '<span class="small" ' + (clash ? 'style="color:var(--danger);font-weight:600"' : '') + '>' + l.start + '–' + l.end + ' · ' + U.esc(l.code) + ' ' + U.esc(l.name) + '</span>' +
                  '<span class="small muted">' + U.esc(l.teacher || '') + '</span></div>';
              }).join('') : '<p class="note">ไม่มีคาบเรียนในวันนี้</p>';
            if (bookings.length) {
              html += '<div class="small" style="font-weight:600;color:var(--ink-2);margin:12px 0 4px">การขอใช้ห้องที่มีอยู่</div>' +
                bookings.map(function (b) {
                  var clash = conflictRange(s, e, b.start, b.end);
                  return '<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line-2)">' +
                    '<span class="small" ' + (clash ? 'style="color:var(--danger);font-weight:600"' : '') + '>' + b.start + '–' + b.end + ' · ' + U.esc(b.name) + '</span>' +
                    UI.badge(b.status) + '</div>';
                }).join('');
            }
            box.innerHTML = html;
          }).catch(function () { root.querySelector('[data-tt]').innerHTML = '<p class="note">ตรวจตารางไม่สำเร็จ</p>'; });
        }
        [dateEl, startEl, endEl].forEach(function (el) { el.addEventListener('change', check); el.addEventListener('input', check); });
        check();

        root.querySelector('[data-save]').addEventListener('click', function () {
          var btn = this;
          var data = {
            name: root.querySelector('[name=name]').value.trim(),
            className: UI.readClass(root),
            phone: root.querySelector('#rm-phone').value.trim(),
            date: dateEl.value,
            start: startEl.value,
            end: endEl.value,
            teacher: root.querySelector('[name=teacher]').value.trim(),
            purpose: root.querySelector('#rm-purpose').value.trim()
          };
          if (!data.name) return U.toast('กรุณากรอกชื่อผู้ขอ', 'warn');
          if (!U.phoneOK(data.phone)) return U.toast('เบอร์โทรต้องอยู่ในรูปแบบ 0XX-XXX-XXXX', 'warn');
          if (!data.date) return U.toast('กรุณาเลือกวันที่ขอใช้', 'warn');
          if (!(data.start < data.end)) return U.toast('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น', 'warn');
          if (!data.teacher) return U.toast('กรุณากรอกชื่อครูผู้ควบคุม', 'warn');
          if (!data.purpose) return U.toast('กรุณากรอกวัตถุประสงค์', 'warn');

          U.withBusy(btn, function () {
            var docPayload = doc ? { data: doc.data, mime: doc.mime, name: doc.name } : null;
            return App.call('room.create', { data: data, doc: docPayload }).then(function (res) {
              close(); U.toast('ส่งคำขอใช้ห้องเรียบร้อย รอการพิจารณา', 'ok');
              if (App.isGuest() && App.Mine) {
                App.Mine.add({
                  type: 'room', id: (res && res.id) || '', phone: data.phone, passcode: '',
                  when: U.thaiDate(data.date) + ' · ' + data.start + '–' + data.end + ' น.',
                  summary: U.chemText(data.purpose || '') + (data.teacher ? ' · ครู ' + U.chemText(data.teacher) : ''),
                  status: 'รอพิจารณา'
                });
              }
              room.load(true); App.refreshPending();
            });
          }).catch(function (e) { App.fail(e); });
        });
      }
    });
  }

  function setStatus(r, status) {
    U.confirm({
      title: status === 'อนุมัติ' ? 'อนุมัติการใช้ห้อง' : status === 'ไม่อนุมัติ' ? 'ไม่อนุมัติการใช้ห้อง' : 'ตั้งเป็นรอพิจารณา',
      message: r.name + ' · ' + U.thaiDate(r.date) + ' ' + r.start + '–' + r.end + ' น.',
      note: status === 'รอพิจารณา' ? '' : 'ระบบจะบันทึกชื่อผู้อนุมัติเป็น "' + App.user.name + '"',
      danger: status === 'ไม่อนุมัติ',
      okText: status
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('room.update', { id: r.id, status: status }).then(function () {
          U.toast('บันทึกสถานะแล้ว', 'ok'); room.load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function rowHtml(r) {
    var can = App.can('approve');
    return '<tr>' +
      '<td><b>' + U.esc(r.name) + '</b><div class="t-detail">' + U.esc(r.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (r.phone ? '<a href="tel:' + U.esc(String(r.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(r.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="nowrap">' + U.thaiDate(r.date) + '<div class="t-detail">' + U.thaiDay(r.date) + '</div></td>' +
      '<td class="nowrap"><b>' + U.esc(r.start) + '–' + U.esc(r.end) + '</b><div class="t-detail">' + U.durationText(U.diffMinutes(r.date + 'T' + r.start, r.date + 'T' + r.end)) + '</div></td>' +
      '<td>' + U.esc(r.teacher || '-') + '</td>' +
      '<td>' + UI.badge(r.status) + (r.approver ? '<div class="t-detail">' + U.esc(r.approver) + '</div>' : '') + '</td>' +
      '<td style="min-width:170px">' + UI.det('รายละเอียด', '<div class="det__body">' +
        '<div class="kv"><span>วัตถุประสงค์</span><span>' + U.esc(r.purpose || '-') + '</span></div>' +
        '<div class="kv"><span>บันทึกเมื่อ</span><span>' + U.thaiDateTime(r.at) + '</span></div>' +
        '<div class="kv"><span>เอกสาร</span><span>' + UI.fileChip(r.doc) + '</span></div></div>') +
        (can ? '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
          (r.status !== 'อนุมัติ' ? '<button class="btn btn--sm btn--ok" data-set="อนุมัติ" data-id="' + U.esc(r.id) + '">' + U.icon('check') + 'อนุมัติ</button>' : '') +
          (r.status !== 'ไม่อนุมัติ' ? '<button class="btn btn--sm btn--danger" data-set="ไม่อนุมัติ" data-id="' + U.esc(r.id) + '">ไม่อนุมัติ</button>' : '') +
          '</div>' : '') + '</td></tr>';
  }

  function rowPublic(r) {
    return '<tr>' +
      '<td><b>' + U.esc(r.name) + '</b><div class="t-detail">' + U.esc(r.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (r.phone ? '<a href="tel:' + U.esc(String(r.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(r.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td class="nowrap">' + U.thaiDate(r.date) + '<div class="t-detail">' + U.thaiDay(r.date) + '</div></td>' +
      '<td class="nowrap"><b>' + U.esc(r.start) + '–' + U.esc(r.end) + '</b></td>' +
      '<td>' + U.esc(r.teacher || '-') + '</td>' +
      '<td>' + UI.badge(r.status) + (r.approver ? '<div class="t-detail">' + U.esc(r.approver) + '</div>' : '') + '</td>' +
      '<td style="min-width:150px">' + UI.det('รายละเอียด', '<div class="det__body">' +
        '<div class="kv"><span>วัตถุประสงค์</span><span>' + U.esc(r.purpose || '-') + '</span></div>' +
        '<div class="kv"><span>บันทึกเมื่อ</span><span>' + U.thaiDateTime(r.at) + '</span></div></div>') + '</td></tr>';
  }

  function publicTableHtml() {
    if (!state.pubLoaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!state.pub.length) return UI.empty('calendar', 'ยังไม่มีคำขอใช้ห้องในระบบ', 'รายการที่ทุกคนส่งจะแสดงที่นี่เมื่อมีการใช้งาน');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ผู้ขอ</th><th>เบอร์โทร</th><th>วันที่ขอใช้</th><th>เวลา</th><th>ครูผู้ควบคุม</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
      state.pub.map(rowPublic).join('') + '</tbody></table></div>';
  }

  function loadPublic() {
    return App.call('room.public').then(function (d) {
      state.pub = d.items || []; state.pubLoaded = true;
      var el = document.getElementById('rm-pub'); if (el) el.innerHTML = publicTableHtml();
    }).catch(function (e) {
      state.pubLoaded = true;
      var el = document.getElementById('rm-pub');
      if (el) el.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
    });
  }

  function tableHtml() {
    var list = state.items.filter(function (r) { return !state.status || r.status === state.status; });
    if (!state.loaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!list.length) return UI.empty('calendar', 'ยังไม่มีคำขอใช้ห้อง', 'จองห้องนอกตารางเรียนได้ที่นี่ ระบบจะตรวจการทับซ้อนให้',
      '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ห้องเรียน</button>');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ผู้ขอ</th><th>เบอร์โทร</th><th>วันที่ขอใช้</th><th>เวลา</th><th>ครูผู้ควบคุม</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
      list.map(rowHtml).join('') + '</tbody></table></div>';
  }

  var room = App.viewRoom = {
    load: function (force) {
      if (App.isGuest()) { if (App.Mine) App.Mine.paint('room'); return loadPublic(); }
      if (state.loaded && !force) return Promise.resolve();
      if (force) state.loaded = false;
      return App.call('room.list').then(function (d) {
        state.items = d.items || []; state.loaded = true;
        var t = document.getElementById('rm-table'); if (t) t.innerHTML = tableHtml();
      }).catch(function (e) {
        state.loaded = true;
        var t = document.getElementById('rm-table');
        if (t) t.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
      });
    },
    render: function () {
      if (App.isGuest()) {
        return UI.pageHead('ขอใช้ห้องเรียน (นอกตารางเรียน)', 'ส่งคำขอได้ทันทีโดยไม่ต้องเข้าสู่ระบบ · ระบบตรวจเวลาทับซ้อนให้',
          '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ห้องเรียน</button>') +
          '<div class="banner banner--info">' + U.icon('calendar') + '<div>เมื่อเลือกวันที่ ระบบจะแสดงตารางเรียนและช่วงเวลาที่มีผู้ขอใช้แล้ว ' +
          'เพื่อช่วยเลือกเวลาที่ไม่ทับซ้อน</div></div>' +
          App.Mine.section('room', 'คำขอใช้ห้องของฉัน') +
          '<div class="card"><div class="card__head"><h2>คำขอใช้ห้องของทุกคน</h2>' +
          '<span class="badge badge--mute">อ่านอย่างเดียว</span><div class="spacer"></div>' +
          '<span class="small muted">ไม่แสดงเอกสารแนบ</span></div>' +
          '<div id="rm-pub">' + publicTableHtml() + '</div></div>';
      }
      return UI.pageHead('ขอใช้ห้องเรียน (นอกตารางเรียน)', 'ตรวจการทับซ้อนกับตารางเรียนและรายการจองอัตโนมัติ',
        '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอใช้ห้องเรียน</button>') +
        '<div class="card"><div class="card__head"><h2>รายการขอใช้ห้อง</h2><div class="spacer"></div>' +
        '<select id="rm-filter" style="max-width:200px"><option value="">ทุกสถานะ</option>' +
        ['รอพิจารณา', 'อนุมัติ', 'ไม่อนุมัติ'].map(function (s) { return '<option' + (state.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
        '</select></div><div id="rm-table">' + tableHtml() + '</div></div>';
    },
    mount: function (root) {
      if (App.isGuest()) {
        root.addEventListener('click', function (e) { if (e.target.closest('[data-new]')) return openForm(); });
        App.Mine.paint('room');
        loadPublic();
        return;
      }
      root.querySelector('#rm-filter').addEventListener('change', function (e) {
        state.status = e.target.value;
        root.querySelector('#rm-table').innerHTML = tableHtml();
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-new]')) return openForm();
        var s = e.target.closest('[data-set]');
        if (s) return setStatus(state.items.filter(function (r) { return r.id === s.getAttribute('data-id'); })[0], s.getAttribute('data-set'));
      });
      room.load(true);
    }
  };
})(window);
