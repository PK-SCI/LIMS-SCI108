/* =====================================================================
   SCI108 / transaction — ขอยืมอุปกรณ์และสารเคมี
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;

  var state = { items: [], pub: [], q: '', status: '', loaded: false, pubLoaded: false, inv: [] };

  function loadInventory() {
    if (state.inv.length) return Promise.resolve(state.inv);
    if (App.isGuest() && App.pubInv && App.pubInv.length) {
      state.inv = App.pubInv;
      return Promise.resolve(state.inv);
    }
    return App.loadInventory().then(function (d) { state.inv = d.items || []; return state.inv; });
  }

  function itemOptions(category, selectedName, selectedSize) {
    var list = state.inv.filter(function (i) { return !category || i.category === category; });
    var html = '<option value="">' + (category ? '— เลือกอุปกรณ์/สารเคมี —' : '— เลือกประเภทก่อน —') + '</option>';
    list.forEach(function (i) {
      var label = U.chemText(i.name) + (i.size ? ' · ' + U.dec(i.size) : '') + (i.unit ? ' ' + i.unit : '');
      var val = i.name + '\u0001' + (i.size || '') + '\u0001' + (i.unit || '') + '\u0001' + (i.id || '');
      var exp = UI.expired(i.expiry);
      html += '<option value="' + U.esc(val) + '"' +
        (selectedName === i.name && String(selectedSize || '') === String(i.size || '') ? ' selected' : '') + '>' +
        U.esc(label) + (exp ? ' — หมดอายุ' : '') + '</option>';
    });
    return html;
  }

  function itemRowHtml(n) {
    return '<div class="itemrow" data-row>' +
      '<select class="js-cat" aria-label="ประเภท รายการที่ ' + (n + 1) + '">' +
      '<option value="">— เลือกประเภท —</option>' +
      (App.meta.categories || []).map(function (c) { return '<option>' + U.esc(c) + '</option>'; }).join('') +
      '</select>' +
      '<select class="js-item" aria-label="อุปกรณ์/สารเคมี รายการที่ ' + (n + 1) + '" disabled>' + itemOptions('') + '</select>' +
      '<input class="js-qty" type="number" step="any" min="0" inputmode="decimal" placeholder="จำนวน" aria-label="จำนวน" />' +
      '<select class="js-unit" aria-label="หน่วย">' +
      (App.meta.units || []).map(function (u) { return '<option>' + U.esc(u) + '</option>'; }).join('') +
      '</select>' +
      '<button type="button" class="btn btn--icon btn--ghost js-del-row" title="ลบรายการ" aria-label="ลบรายการ">' + U.icon('trash') + '</button>' +
      '</div>';
  }

  function recalcItems(root) {
    var rows = U.qsa('[data-row]', root);
    var total = 0;
    rows.forEach(function (r) {
      var q = Number(r.querySelector('.js-qty').value);
      if (isFinite(q)) total += q;
    });
    var el = root.querySelector('[data-total]');
    if (el) el.textContent = U.num(total, 2) + ' หน่วยรวม';
  }

  function openForm() {
    loadInventory().then(function () {
      var today = U.todayISO();
      var now = new Date();
      now.setMinutes(0); now.setHours(now.getHours() + 1);
      var defTime = U.pad(now.getHours()) + ':00';

      var m = U.modal({
        title: 'ขอยืมอุปกรณ์และสารเคมี',
        sub: 'บันทึกลงแผ่นงาน transaction · เลขที่ออกอัตโนมัติ',
        wide: true,
        body: '<form id="tr-form" novalidate>' +
          '<div class="form-grid">' +
          '<div class="field"><label class="lbl" for="tr-use-date">วันที่ใช้งาน <span class="req">*</span></label>' +
          '<input type="date" id="tr-use-date" name="useDate" value="' + today + '" required /><div class="hint" data-thai="1"></div></div>' +
          '<div class="field"><label class="lbl" for="tr-use-time">เวลาเริ่มใช้งาน <span class="req">*</span></label>' +
          '<input type="time" id="tr-use-time" name="useTime" value="' + defTime + '" required /></div>' +
          '</div>' +
          '<div class="form-grid">' +
          UI.nameField({ label: 'ผู้ขอยืม' }) +
          UI.classField({}) +
          '<div class="field"><label class="lbl" for="tr-phone">เบอร์โทรติดต่อ <span class="req">*</span></label>' +
          '<input type="tel" id="tr-phone" name="phone" inputmode="numeric" placeholder="08X-XXX-XXXX" required /></div>' +
          '<div class="field"><label class="lbl" for="tr-room">ห้องที่ใช้ (ถ้ามี)</label>' +
          '<select id="tr-room" name="room"><option value="">— ไม่ระบุ —</option>' +
          (App.meta.rooms || []).map(function (c) { return '<option>' + U.esc(c) + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div class="field"><label class="lbl">รายการที่ยืม <span class="req">*</span></label>' +
          '<div class="items-head"><span>ประเภท</span><span>ชื่ออุปกรณ์ / สารเคมี (ขนาด · หน่วย)</span><span>จำนวน</span><span>หน่วย</span><span></span></div>' +
          '<div class="items" id="tr-items">' + itemRowHtml(0) + '</div>' +
          '<div class="row" style="margin-top:9px"><button type="button" class="btn btn--sm" id="tr-add-item">' + U.icon('plus') + 'เพิ่มรายการ</button>' +
          '<div class="spacer"></div><div class="total-line" style="margin:0;border:0;padding:6px 10px" data-total>0 หน่วยรวม</div></div></div>' +
          '<div class="field"><label class="lbl" for="tr-purpose">วัตถุประสงค์การใช้ <span class="req">*</span></label>' +
          '<textarea id="tr-purpose" name="purpose" rows="3" placeholder="ระบุการทดลอง/กิจกรรมที่จะใช้ เช่น ไทเทรตกรด-เบส เรื่อง…" required></textarea></div>' +
          '<div class="form-grid">' +
          '<div class="field"><label class="lbl">การเตรียม</label><div class="radio-cards">' +
          '<label class="radio-card"><input type="radio" name="prep" value="เตรียมเอง" checked /> เตรียมเอง</label>' +
          '<label class="radio-card"><input type="radio" name="prep" value="ให้ Lab boy เตรียม" /> ให้ Lab boy เตรียม</label>' +
          '</div><div class="hint">หากเลือกให้ Lab boy เตรียม ระบบจะส่งงานให้ Lab Boy จัดเตรียม</div></div>' +
          '<div class="field"><label class="lbl" for="tr-pass">รหัสผ่านสำหรับคืนอุปกรณ์ <span class="req">*</span></label>' +
          '<div class="row"><input id="tr-pass" name="passcode" value="' + U.genPass(6) + '" maxlength="10" inputmode="numeric" style="letter-spacing:.18em;font-weight:600" />' +
          '<button type="button" class="btn" id="tr-gen">' + U.icon('refresh') + 'สุ่มใหม่</button></div>' +
          '<div class="hint">ใช้ยืนยันตัวตนเมื่อนำอุปกรณ์มาคืน — โปรดจดจำหรือแจ้งผู้ขอยืม</div></div>' +
          '</div>' +
          '</form>',
        foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>' + U.icon('check') + 'บันทึกการขอยืม</button>',
        onMount: function (root, close) {
          UI.bindName(root);
          var useDate = root.querySelector('#tr-use-date');
          var th = root.querySelector('[data-thai]');
          var updThai = function () { th.textContent = useDate.value ? U.thaiDate(useDate.value) + ' · ' + U.thaiDay(useDate.value) : ''; };
          useDate.addEventListener('change', updThai); updThai();

          root.querySelector('#tr-phone').addEventListener('input', function (e) { U.maskPhone(e.target); });

          var itemsBox = root.querySelector('#tr-items');
          function addRow() {
            var n = itemsBox.children.length;
            itemsBox.insertAdjacentHTML('beforeend', itemRowHtml(n));
            recalcItems(root);
          }
          root.querySelector('#tr-add-item').addEventListener('click', addRow);
          itemsBox.addEventListener('click', function (e) {
            var del = e.target.closest('.js-del-row');
            if (!del) return;
            if (itemsBox.children.length === 1) return U.toast('ต้องมีอย่างน้อย 1 รายการ', 'warn');
            del.closest('[data-row]').remove();
            recalcItems(root);
          });
          itemsBox.addEventListener('change', function (e) {
            if (e.target.classList.contains('js-cat')) {
              var rowC = e.target.closest('[data-row]');
              var itemSel = rowC.querySelector('.js-item');
              var cat = e.target.value;
              itemSel.innerHTML = itemOptions(cat);
              itemSel.disabled = !cat;
              itemSel.value = '';
              rowC.querySelector('.js-qty').value = '';
              var uSel = rowC.querySelector('.js-unit');
              [].slice.call(uSel.querySelectorAll('option[data-temp]')).forEach(function (o) { o.remove(); });
              if (uSel.options.length) uSel.selectedIndex = 0;
              recalcItems(root);
              if (cat) itemSel.focus();
              return;
            }
            if (!e.target.classList.contains('js-item')) return;
            var row = e.target.closest('[data-row]');
            var val = e.target.value;
            if (!val) return;
            var parts = val.split('\u0001');
            var inv = state.inv.filter(function (i) { return i.id && i.id === parts[3]; })[0] ||
              state.inv.filter(function (i) { return i.name === parts[0] && String(i.size || '') === String(parts[1] || ''); })[0];
            if (inv) {
              var unitSel = row.querySelector('.js-unit');
              if (inv.unit) {
                var known = [].some.call(unitSel.options, function (o) { return o.value === inv.unit; });
                if (!known) {
                  var extra = document.createElement('option');
                  extra.value = inv.unit; extra.textContent = inv.unit; extra.dataset.temp = '1';
                  unitSel.appendChild(extra);
                }
                unitSel.value = inv.unit;
              }
              row.querySelector('.js-qty').focus();
            }
          });
          itemsBox.addEventListener('input', function (e) {
            if (e.target.classList.contains('js-qty')) recalcItems(root);
          });
          root.querySelector('#tr-gen').addEventListener('click', function () {
            root.querySelector('#tr-pass').value = U.genPass(6);
          });

          root.querySelector('[data-save]').addEventListener('click', function () {
            var btn = this;
            var rowsAll = U.qsa('[data-row]', itemsBox);
            var items = rowsAll.map(function (r) {
              var v = r.querySelector('.js-item').value;
              var parts = v ? v.split('\u0001') : ['', '', '', ''];
              return {
                category: r.querySelector('.js-cat').value,
                name: parts[0], size: parts[1], regUnit: parts[2],
                qty: r.querySelector('.js-qty').value,
                unitUsed: r.querySelector('.js-unit').value
              };
            }).filter(function (i) { return i.name || i.category; });

            var emptyRow = rowsAll.some(function (r) { return !r.querySelector('.js-cat').value; });
            if (emptyRow) return U.toast('กรุณาเลือกประเภทให้ครบทุกรายการ', 'warn');

            if (!items.length) return U.toast('กรุณาเลือกรายการอุปกรณ์/สารเคมีอย่างน้อย 1 รายการ', 'warn');
            if (items.some(function (i) { return !(Number(i.qty) > 0); })) return U.toast('กรุณากรอกจำนวนให้มากกว่า 0 ทุกรายการ', 'warn');

            var data = {
              useAt: root.querySelector('#tr-use-date').value + 'T' + root.querySelector('#tr-use-time').value,
              borrower: root.querySelector('[name=name]').value.trim(),
              className: UI.readClass(root),
              phone: root.querySelector('#tr-phone').value.trim(),
              category: (items[0] && items[0].category) || '',
              room: root.querySelector('#tr-room').value,
              purpose: root.querySelector('#tr-purpose').value.trim(),
              prep: (root.querySelector('[name=prep]:checked') || {}).value || 'เตรียมเอง',
              passcode: root.querySelector('#tr-pass').value.trim(),
              items: items
            };
            if (!data.borrower) return U.toast('กรุณากรอกชื่อ–นามสกุลผู้ขอยืม', 'warn');
            if (!U.phoneOK(data.phone)) return U.toast('เบอร์โทรต้องอยู่ในรูปแบบ 0XX-XXX-XXXX', 'warn');
            if (!data.purpose) return U.toast('กรุณากรอกวัตถุประสงค์การใช้', 'warn');
            if (!data.passcode) return U.toast('กรุณากำหนดรหัสผ่านสำหรับคืนอุปกรณ์', 'warn');

            U.withBusy(btn, function () {
              return App.call('borrow.create', { data: data }).then(function (res) {
                close();
                state.loaded = false;
                if (App.isGuest() && App.Mine) {
                  App.Mine.add({
                    type: 'borrow', id: res.id, passcode: res.passcode, phone: data.phone,
                    when: U.thaiDateShortTime(data.useAt) + ' น.',
                    summary: data.items.map(function (i) { return U.chemText(i.name) + ' × ' + U.num(i.qty) + ' ' + (i.unitUsed || ''); }).join(', '),
                    status: 'รออนุมัติ'
                  });
                }
                borrow.load(true);
                showSuccess(res.id, res.passcode);
                App.refreshPending();
              });
            }).catch(function (e) { App.fail(e); });
          });
        }
      });
      var total = m.el.querySelector('[data-total]');
      if (total) total.textContent = '0 หน่วยรวม';
    });
  }

  function showSuccess(id, passcode) {
    U.modal({
      title: 'บันทึกการขอยืมเรียบร้อย',
      sub: 'รายการจะแสดงในแดชบอร์ดและรอการอนุมัติ',
      body: '<div class="banner banner--info" style="margin-bottom:14px">' + U.icon('info') + '<div>กรุณาบันทึกเลขที่และรหัสผ่านไว้สำหรับการคืนอุปกรณ์</div></div>' +
        '<div class="field"><label class="lbl">เลขที่รายการ</label><div class="row"><input type="text" value="' + U.esc(id) + '" readonly style="font-weight:600" /><button class="btn" data-copy="' + U.esc(id) + '">' + U.icon('copy') + '</button></div></div>' +
        '<div class="field"><label class="lbl">รหัสผ่านสำหรับคืน</label><div class="row"><input type="text" value="' + U.esc(passcode) + '" readonly style="font-weight:600;letter-spacing:.2em" /><button class="btn" data-copy="' + U.esc(passcode) + '">' + U.icon('copy') + '</button></div></div>',
      foot: '<button class="btn btn--primary" data-close>รับทราบ</button>',
      onMount: function (root) {
        root.addEventListener('click', function (e) {
          var b = e.target.closest('[data-copy]');
          if (b) { U.copy(b.getAttribute('data-copy')); U.toast('คัดลอกแล้ว', 'ok'); }
        });
      }
    });
  }

  /* ---------- return flow ---------- */
  function openReturn(t) {
    var step = 1;
    var photos = [];
    var m = U.modal({
      title: 'คืนอุปกรณ์และสารเคมี',
      sub: t.id + (t.borrower ? ' · ' + t.borrower : ''),
      body: '<div data-step1><div class="banner banner--info">' + U.icon('key') + '<div>กรอกรหัสผ่านประจำรายการเพื่อยืนยันการคืน</div></div>' +
        '<div class="field"><label class="lbl" for="rt-pass">รหัสผ่าน <span class="req">*</span></label>' +
        '<input id="rt-pass" type="password" inputmode="numeric" maxlength="10" placeholder="กรอกรหัส 6 หลัก" style="letter-spacing:.2em;text-align:center;font-size:18px" autocomplete="off" /></div></div>' +
        '<div data-step2 class="hidden"><div class="field"><label class="lbl">ภาพประกอบการคืน (สูงสุด 5 รูป)</label>' +
        '<label class="drop"><input type="file" accept="image/*" multiple data-files>' + U.icon('camera') +
        '<b>แนบภาพสภาพอุปกรณ์/สารเคมีที่คืน</b><span>ถ่ายหรือเลือกได้หลายรูป (ระบบย่อขนาดให้อัตโนมัติ)</span></label>' +
        '<div class="preview-grid" data-previews></div></div>' +
        '<div class="banner banner--warn">' + U.icon('clock') + '<div>วันที่คืนจะถูกบันทึกอัตโนมัติเมื่อกดยืนยัน (เวลาปัจจุบัน)</div></div></div>',
      foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-next>ตรวจสอบรหัส</button>',
      onMount: function (root, close) {
        var pass = root.querySelector('#rt-pass');
        var next = root.querySelector('[data-next]');
        pass.focus();

        root.querySelector('[data-files]').addEventListener('change', function (e) {
          var files = Array.prototype.slice.call(e.target.files || []);
          if (!files.length) return;
          var room = 5 - photos.length;
          files = files.slice(0, room);
          var jobs = files.map(function (f) {
            return U.resizeImage(f, 1400, 0.8).then(function (r) { photos.push(r); }).catch(function () { U.toast('อ่านรูป ' + f.name + ' ไม่สำเร็จ', 'err'); });
          });
          Promise.all(jobs).then(function () { drawPreviews(root, photos); });
          e.target.value = '';
        });

        root.addEventListener('click', function (e) {
          var rm = e.target.closest('[data-rm]');
          if (rm) { photos.splice(Number(rm.getAttribute('data-rm')), 1); drawPreviews(root, photos); }
        });

        next.addEventListener('click', function () {
          if (step === 1) {
            var code = pass.value.trim();
            if (!code) return U.toast('กรุณากรอกรหัสผ่าน', 'warn');
            U.withBusy(next, function () {
              return App.call('borrow.verify', { id: t.id, passcode: code }).then(function () {
                step = 2;
                root.querySelector('[data-step1]').classList.add('hidden');
                root.querySelector('[data-step2]').classList.remove('hidden');
                next.innerHTML = U.icon('check') + 'ยืนยันการคืน';
                next.setAttribute('data-code', code);
                U.toast('รหัสถูกต้อง กรุณาแนบภาพการคืน', 'ok');
              });
            }).catch(function (e) { App.fail(e, 'รหัสผ่านไม่ถูกต้อง'); pass.select(); });
          } else {
            U.withBusy(next, function () {
              var payload = photos.map(function (p2) { return { data: p2.data, mime: p2.mime, name: p2.name }; });
              return App.call('borrow.return', { id: t.id, passcode: next.getAttribute('data-code'), photos: payload }).then(function () {
                close();
                U.toast('บันทึกการคืนเรียบร้อย', 'ok');
                if (App.Mine) { App.Mine.setStatus(t.id, 'คืนแล้ว'); App.Mine.paint('borrow'); }
                borrow.load(true);
                App.refreshPending();
              });
            }).catch(function (e) { App.fail(e); });
          }
        });
      }
    });
    function drawPreviews(root, arr) {
      var box = root.querySelector('[data-previews]');
      box.innerHTML = arr.map(function (p, i) {
        return '<div class="preview"><img src="' + p.preview + '" alt="ภาพที่ ' + (i + 1) + '" /><button type="button" data-rm="' + i + '" aria-label="ลบภาพ">×</button></div>';
      }).join('');
      var lbl = root.querySelector('.drop b');
      if (lbl) lbl.textContent = arr.length ? 'แนบแล้ว ' + arr.length + '/5 รูป (กดเพื่อเพิ่ม)' : 'แนบภาพสภาพอุปกรณ์/สารเคมีที่คืน';
    }
  }

  /* ---------- labboy prep ---------- */
  function openPrep(t) {
    U.modal({
      title: 'อัปเดตสถานะการเตรียม',
      sub: t.id + (t.borrower ? ' · ' + t.borrower : ''),
      body: '<form id="prep-form">' +
        '<div class="field"><label class="lbl" for="pp-status">สถานะการเตรียม</label>' +
        '<select id="pp-status" name="prepStatus">' +
        ['ทราบแล้ว', 'กำลังจัดเตรียม', 'เตรียมเสร็จสิ้น'].map(function (s) {
          return '<option' + (t.prepStatus === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label class="lbl" for="pp-note">หมายเหตุ</label>' +
        '<textarea id="pp-note" name="note" rows="3" placeholder="เช่น จัดวางที่โต๊ะ 3 เรียบร้อย / ขาดสาร X">' + U.esc(t.prepNote || '') + '</textarea></div>' +
        '<div class="banner banner--info">' + U.icon('user') + '<div>ผู้เตรียมจะถูกบันทึกเป็นชื่อของคุณ (' + U.esc(App.user.name) + ') เมื่อบันทึกครั้งแรก</div></div>' +
        '</form>',
      foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>บันทึก</button>',
      onMount: function (root, close) {
        root.querySelector('[data-save]').addEventListener('click', function () {
          var btn = this;
          U.withBusy(btn, function () {
            return App.call('borrow.update', {
              id: t.id,
              patch: {
                prepStatus: root.querySelector('[name=prepStatus]').value,
                prepNote: root.querySelector('[name=note]').value.trim(),
                labboy: t.labboy || App.user.name
              }
            }).then(function () {
              close(); U.toast('อัปเดตสถานะการเตรียมแล้ว', 'ok'); borrow.load(true);
            });
          }).catch(function (e) { App.fail(e); });
        });
      }
    });
  }

  /* ---------- approve ---------- */
  function approve(t, status) {
    U.confirm({
      title: status === 'อนุมัติการยืม' ? 'อนุมัติการขอยืม' : 'ไม่อนุมัติการขอยืม',
      message: 'รายการ ' + t.id + ' ของ ' + t.borrower,
      note: status === 'อนุมัติการยืม' ? 'ระบบจะบันทึกชื่อผู้อนุมัติเป็น "' + App.user.name + '"' : 'ผู้ขอยืมจะเห็นสถานะว่าไม่อนุมัติ',
      danger: status !== 'อนุมัติการยืม',
      okText: status === 'อนุมัติการยืม' ? 'อนุมัติ' : 'ไม่อนุมัติ'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('borrow.update', { id: t.id, patch: { status: status, approver: App.user.name } }).then(function () {
          U.toast('บันทึกสถานะ "' + status + '" เรียบร้อย', 'ok');
          borrow.load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  /* ---------- list ---------- */
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return state.items.filter(function (t) {
      if (state.status && t.status !== state.status) return false;
      if (!q) return true;
      return [t.id, t.borrower, t.className, t.purpose, t.category, (t.items || []).map(function (i) { return U.chemText(i.name); }).join(' ')]
        .join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function rowHtml(t) {
    var n = (t.items || []).length;
    var first = n ? U.chemText(t.items[0].name) : '-';
    var canApprove = App.can('approve') && t.status === 'รออนุมัติ';
    var canPrep = !!App.user && App.user.role === 'labboy' && t.prep === 'ให้ Lab boy เตรียม';
    var canReturn = t.status === 'อนุมัติการยืม';
    return '<tr>' +
      '<td><b class="mono" style="font-size:12.5px">' + U.esc(t.id) + '</b><div class="t-detail">' + U.thaiDateTime(t.borrowedAt) + '</div></td>' +
      '<td><b>' + U.esc(t.borrower) + '</b><div class="t-detail">' + U.esc(t.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (t.phone ? '<a href="tel:' + U.esc(String(t.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(t.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td>' + U.esc(first) + (n > 1 ? ' <span class="badge badge--info">+' + (n - 1) + '</span>' : '') +
      '<div class="t-detail">' + n + ' รายการ · ' + U.esc(t.category || '-') + '</div></td>' +
      '<td class="nowrap">' + U.thaiDateShort(t.useAt) + '<div class="t-detail">' + U.hm(String(t.useAt || '').slice(11)) + ' น.</div></td>' +
      '<td>' + UI.badge(t.status) + '</td>' +
      '<td>' + (t.prep === 'ให้ Lab boy เตรียม' ? (t.prepStatus ? UI.badge(t.prepStatus) : '<span class="badge badge--mute">รอ Lab Boy</span>') : '<span class="small muted">เตรียมเอง</span>') + '</td>' +
      '<td style="min-width:190px">' + UI.det('รายละเอียด', UI.detailBlock(t)) +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">' +
      (canApprove ? '<button class="btn btn--sm btn--ok" data-approve="' + U.esc(t.id) + '">' + U.icon('check') + 'อนุมัติ</button>' +
        '<button class="btn btn--sm btn--danger" data-reject="' + U.esc(t.id) + '">ไม่อนุมัติ</button>' : '') +
      (canPrep ? '<button class="btn btn--sm" data-prep="' + U.esc(t.id) + '">' + U.icon('flask') + 'การเตรียม</button>' : '') +
      (canReturn ? '<button class="btn btn--sm" data-return="' + U.esc(t.id) + '">' + U.icon('camera') + 'คืนอุปกรณ์</button>' : '') +
      '</div></td></tr>';
  }

  function rowPublic(t) {
    var n = (t.items || []).length;
    var first = n ? U.chemText(t.items[0].name) : '-';
    return '<tr>' +
      '<td><b class="mono" style="font-size:12.5px">' + U.esc(t.id) + '</b><div class="t-detail">' + U.thaiDateTime(t.borrowedAt) + '</div></td>' +
      '<td><b>' + U.esc(t.borrower) + '</b><div class="t-detail">' + U.esc(t.className || '—') + '</div></td>' +
      '<td class="nowrap">' + (t.phone ? '<a href="tel:' + U.esc(String(t.phone).replace(/[^\d+]/g, '')) + '">' + U.esc(t.phone) + '</a>' : '<span class="muted">—</span>') + '</td>' +
      '<td>' + U.esc(first) + (n > 1 ? ' <span class="badge badge--info">+' + (n - 1) + '</span>' : '') +
      '<div class="t-detail">' + n + ' รายการ</div></td>' +
      '<td class="nowrap">' + U.thaiDateShort(t.useAt) + '<div class="t-detail">' + U.hm(String(t.useAt || '').slice(11)) + ' น.</div></td>' +
      '<td>' + UI.badge(t.status) + '</td>' +
      '<td>' + (t.prep === 'ให้ Lab boy เตรียม' ? (t.prepStatus ? UI.badge(t.prepStatus) : '<span class="badge badge--mute">รอ Lab Boy</span>') : '<span class="small muted">เตรียมเอง</span>') + '</td>' +
      '<td style="min-width:150px">' + UI.det('รายละเอียด', UI.detailBlock(t)) + '</td></tr>';
  }

  function publicTableHtml() {
    if (!state.pubLoaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:85%"></div></div>';
    if (!state.pub.length) return UI.empty('flask', 'ยังไม่มีรายการขอยืมในระบบ', 'รายการที่ทุกคนส่งจะแสดงที่นี่เมื่อมีการใช้งาน');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>เลขที่ / วันที่ยืม</th><th>ผู้ขอยืม</th><th>เบอร์โทร</th><th>รายการ</th><th>กำหนดใช้</th><th>สถานะ</th><th>การเตรียม</th><th></th>' +
      '</tr></thead><tbody>' + state.pub.map(rowPublic).join('') + '</tbody></table></div>';
  }

  function loadPublic() {
    return App.call('borrow.public').then(function (d) {
      state.pub = d.items || []; state.pubLoaded = true;
      var el = document.getElementById('tr-pub'); if (el) el.innerHTML = publicTableHtml();
    }).catch(function (e) {
      state.pubLoaded = true;
      var el = document.getElementById('tr-pub');
      if (el) el.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
    });
  }

  function tableHtml() {
    var list = filtered();
    if (!state.loaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:85%"></div></div>';
    if (!list.length) return UI.empty('flask', 'ยังไม่มีรายการขอยืม', state.q || state.status ? 'ลองปรับตัวกรอง' : 'เริ่มต้นด้วยการสร้างรายการขอยืม',
      '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'ขอยืมอุปกรณ์</button>');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>เลขที่ / วันที่ยืม</th><th>ผู้ขอยืม</th><th>เบอร์โทร</th><th>รายการ</th><th>กำหนดใช้</th><th>สถานะ</th><th>การเตรียม</th><th></th>' +
      '</tr></thead><tbody>' + list.map(rowHtml).join('') + '</tbody></table></div>';
  }

  function stats() {
    var all = state.items;
    var c = function (s) { return all.filter(function (t) { return t.status === s; }).length; };
    return '<div class="statline"><span>ทั้งหมด <b>' + all.length + '</b></span>' +
      '<span>รออนุมัติ <b style="color:var(--warn)">' + c('รออนุมัติ') + '</b></span>' +
      '<span>อนุมัติแล้ว <b style="color:var(--brand)">' + c('อนุมัติการยืม') + '</b></span>' +
      '<span>คืนแล้ว <b style="color:var(--ok)">' + c('คืนแล้ว') + '</b></span></div>';
  }

  var borrow = App.viewBorrow = {
    load: function (force) {
      if (App.isGuest()) { if (App.Mine) App.Mine.paint('borrow'); return loadPublic(); }
      if (state.loaded && !force) return Promise.resolve();
      if (force) state.loaded = false;
      return App.call('borrow.list').then(function (d) {
        state.items = d.items || [];
        state.loaded = true;
        var t = document.getElementById('tr-table'); if (t) t.innerHTML = tableHtml();
        var s = document.getElementById('tr-stats'); if (s) s.innerHTML = stats();
      }).catch(function (e) {
        state.loaded = true;
        var t = document.getElementById('tr-table');
        if (t) t.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
        App.fail(e);
      });
    },
    render: function () {
      if (App.isGuest()) {
        return UI.pageHead('ขอยืมอุปกรณ์และสารเคมี', 'กรอกคำขอได้ทันทีโดยไม่ต้องเข้าสู่ระบบ · เก็บเลขที่และรหัสไว้เพื่อติดตาม/คืน',
          '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'สร้างรายการขอยืม</button>') +
          '<div class="banner banner--info">' + U.icon('info') + '<div>ระบบจะออก <b>เลขที่รายการ</b> และ <b>รหัสผ่านสำหรับคืน</b> ให้หลังบันทึก ' +
          'กรุณาจดเก็บไว้ — ใช้ติดตามสถานะและยืนยันการคืนอุปกรณ์</div></div>' +
          App.Mine.section('borrow', 'รายการขอยืมของฉัน') +
          '<div class="card"><div class="card__head"><h2>รายการขอยืมของทุกคน</h2>' +
          '<span class="badge badge--mute">อ่านอย่างเดียว</span><div class="spacer"></div>' +
          '<span class="small muted">ไม่แสดงรหัสผ่าน</span></div>' +
          '<div id="tr-pub">' + publicTableHtml() + '</div></div>';
      }
      return UI.pageHead('ขอยืมอุปกรณ์และสารเคมี', 'บันทึกคำขอ อนุมัติ เตรียมของ และคืนอุปกรณ์ในที่เดียว',
        '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'สร้างรายการขอยืม</button>') +
        '<div class="card"><div class="card__head">' +
        '<div class="search" style="position:relative;flex:1;max-width:320px">' + U.icon('search') +
        '<input type="search" id="tr-q" placeholder="ค้นหาเลขที่ ผู้ยืม รายการ…" value="' + U.esc(state.q) + '" style="padding-left:34px" /></div>' +
        '<select id="tr-status" style="max-width:200px" aria-label="กรองสถานะ"><option value="">ทุกสถานะ</option>' +
        ['รออนุมัติ', 'อนุมัติการยืม', 'คืนแล้ว', 'ไม่อนุมัติ'].map(function (s) {
          return '<option' + (state.status === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select>' +
        '<div class="spacer"></div><div id="tr-stats">' + (state.loaded ? stats() : '') + '</div></div>' +
        '<div id="tr-table">' + tableHtml() + '</div></div>';
    },
    mount: function (root) {
      if (App.isGuest()) {
        root.addEventListener('click', function (e) {
          if (e.target.closest('[data-new]')) return openForm();
          var rt = e.target.closest('[data-mine-return]');
          if (rt) {
            var t = App.Mine.all('borrow').filter(function (x) { return x.id === rt.getAttribute('data-mine-return'); })[0];
            if (t) return openReturn({ id: t.id, borrower: t.summary || '' });
          }
        });
        loadInventory().catch(function () { });
        App.Mine.paint('borrow');
        loadPublic();
        return;
      }
      var q = root.querySelector('#tr-q');
      q.addEventListener('input', U.debounce(function () {
        state.q = q.value;
        root.querySelector('#tr-table').innerHTML = tableHtml();
      }, 180));
      root.querySelector('#tr-status').addEventListener('change', function (e) {
        state.status = e.target.value;
        root.querySelector('#tr-table').innerHTML = tableHtml();
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-new]')) return openForm();
        var ap = e.target.closest('[data-approve]');
        if (ap) return approve(find(ap.getAttribute('data-approve')), 'อนุมัติการยืม');
        var rj = e.target.closest('[data-reject]');
        if (rj) return approve(find(rj.getAttribute('data-reject')), 'ไม่อนุมัติ');
        var pr = e.target.closest('[data-prep]');
        if (pr) return openPrep(find(pr.getAttribute('data-prep')));
        var rt = e.target.closest('[data-return]');
        if (rt) return openReturn(find(rt.getAttribute('data-return')));
      });
      borrow.load(true);
    }
  };

  function find(id) { return state.items.filter(function (t) { return t.id === id; })[0]; }
})(window);
