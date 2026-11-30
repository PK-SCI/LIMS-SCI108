/* =====================================================================
   SCI108 / inventory — ทะเบียนอุปกรณ์และสารเคมี
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;

  var state = { items: [], q: '', cat: '', exp: '', loaded: false };

  function chemEditor(value) {
    return '<div class="chem" data-chem>' +
      '<div class="chem__bar">' +
      '<button type="button" data-cmd="subscript" title="ตัวห้อย (Ctrl+,)"><span style="font-size:13px">A<sub>2</sub></span></button>' +
      '<button type="button" data-cmd="superscript" title="ตัวยก (Ctrl+.)"><span style="font-size:13px">A<sup>2</sup></span></button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="bold" title="ตัวหนา"><b>B</b></button>' +
      '<button type="button" data-cmd="italic" title="ตัวเอียง"><i>I</i></button>' +
      '<span class="sep"></span>' +
      '<button type="button" data-cmd="removeFormat" title="ล้างรูปแบบ">ล้างรูปแบบ</button>' +
      '</div>' +
      '<div class="chem__input" contenteditable="true" role="textbox" aria-multiline="false" data-placeholder="เช่น CuSO₄, H₂O, บีกเกอร์ 250 มล.">' + U.sanitizeChem(value || '') + '</div>' +
      '</div>';
  }

  function bindChem(root) {
    U.qsa('[data-chem]', root).forEach(function (box) {
      var area = box.querySelector('.chem__input');
      U.qsa('[data-cmd]', box).forEach(function (b) {
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function () {
          area.focus();
          var cmd = b.getAttribute('data-cmd');
          try { document.execCommand(cmd, false, null); } catch (e) { }
        });
      });
      area.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); }
        if ((e.ctrlKey || e.metaKey) && e.key === ',') { e.preventDefault(); document.execCommand('subscript'); }
        if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); document.execCommand('superscript'); }
      });
      area.addEventListener('paste', function (e) {
        e.preventDefault();
        var t = (e.clipboardData || w.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, t);
      });
    });
  }

  function qtyHtml(q) {
    if (q === '' || q === null || q === undefined) return '<span class="muted">-</span>';
    if (Number(q) <= 0) return '<span class="badge badge--danger">หมด (0)</span>';
    return '<b>' + U.esc(U.num(q)) + '</b>';
  }

  function rowHtml(it, idx) {
    var expired = UI.expired(it.expiry);
    return '<tr class="' + (expired ? 'is-expired' : '') + '">' +
      '<td class="mono muted">' + (idx + 1) + '</td>' +
      '<td><span class="badge badge--info">' + U.esc(it.category || '-') + '</span></td>' +
      '<td><b>' + UI.highlight(U.chemText(it.name), state.q) + '</b>' +
      (it.name !== U.chemText(it.name) ? '<div class="t-detail">' + U.sanitizeChem(it.name) + '</div>' : '') + '</td>' +
      '<td class="tnum">' + U.esc(U.dec(it.size) || '-') + '</td>' +
      '<td>' + U.esc(it.unit || '-') + '</td>' +
      '<td class="tnum">' + qtyHtml(it.qty) + '</td>' +
      '<td>' + U.esc(it.cabinet || '-') + '</td>' +
      '<td>' + UI.expiryBadge(it.expiry) + '</td>' +
      '<td class="nowrap">' +
      (App.can('inventory.write') ? '<button class="btn btn--icon btn--ghost" data-edit="' + U.esc(it.id) + '" title="แก้ไข" aria-label="แก้ไข">' + U.icon('edit') + '</button>' : '') +
      (App.can('inventory.delete') ? '<button class="btn btn--icon btn--ghost" data-del="' + U.esc(it.id) + '" title="ลบ" aria-label="ลบ">' + U.icon('trash') + '</button>' : '') +
      '</td></tr>';
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return state.items.filter(function (it) {
      if (state.cat && it.category !== state.cat) return false;
      if (state.exp === 'expired' && !UI.expired(it.expiry)) return false;
      if (state.exp === 'soon' && !(UI.expiringSoon(it.expiry) && !UI.expired(it.expiry))) return false;
      if (state.exp === 'none' && it.expiry) return false;
      if (!q) return true;
      return [it.category, U.chemText(it.name), it.size, it.unit, it.cabinet].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function tableHtml() {
    var list = filtered();
    if (!state.loaded) return '<div class="card__body"><div class="skel" style="width:100%;margin-bottom:10px"></div><div class="skel" style="width:92%;margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!list.length) return UI.empty('box', 'ไม่พบรายการอุปกรณ์', state.q || state.cat || state.exp ? 'ลองปรับคำค้นหรือตัวกรอง'
      : (App.user ? 'เริ่มต้นด้วยการเพิ่มรายการแรก' : 'ยังไม่มีรายการในทะเบียน'),
      App.can('inventory.write') ? '<button class="btn btn--primary" data-add>' + U.icon('plus') + 'เพิ่มรายการ</button>' : '');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th style="width:60px">ลำดับ</th><th>ประเภท</th><th>ชื่ออุปกรณ์ / สารเคมี</th><th>ขนาด</th><th>หน่วย</th><th>จำนวน</th><th>ตู้ที่เก็บ</th><th>วันหมดอายุ</th><th style="width:96px"></th>' +
      '</tr></thead><tbody>' + list.map(rowHtml).join('') + '</tbody></table></div>';
  }

  function stats() {
    var exp = state.items.filter(function (i) { return UI.expired(i.expiry); }).length;
    var soon = state.items.filter(function (i) { return UI.expiringSoon(i.expiry) && !UI.expired(i.expiry); }).length;
    return '<div class="statline"><span>รายการทั้งหมด <b>' + state.items.length + '</b></span>' +
      '<span>หมดอายุแล้ว <b style="color:var(--danger)">' + exp + '</b></span>' +
      '<span>ใกล้หมดอายุ (45 วัน) <b style="color:var(--warn)">' + soon + '</b></span>' +
      '<span>แสดงผล <b>' + filtered().length + '</b></span></div>';
  }

  function openForm(item) {
    var it = item || {};
    var cats = App.meta.categories || [];
    var units = App.meta.units || [];
    if (it.category && cats.indexOf(it.category) < 0) cats = cats.concat([it.category]);
    if (it.unit && units.indexOf(it.unit) < 0) units = units.concat([it.unit]);

    U.modal({
      title: item ? 'แก้ไขรายการทะเบียน' : 'เพิ่มรายการทะเบียนอุปกรณ์',
      sub: 'บันทึกลงแผ่นงาน inventory',
      wide: true,
      body: '<form id="inv-form" class="form-grid" novalidate>' +
        '<div class="field span-2"><label class="lbl" for="inv-cat">ประเภท <span class="req">*</span></label>' +
        '<select id="inv-cat" name="category" required><option value="">— เลือกประเภท —</option>' +
        cats.map(function (c) { return '<option' + (it.category === c ? ' selected' : '') + '>' + U.esc(c) + '</option>'; }).join('') +
        '</select><div class="hint">รายการดึงจากแผ่นงาน admin คอลัมน์ H</div></div>' +
        '<div class="field span-2"><label class="lbl">ชื่ออุปกรณ์ / สารเคมี <span class="req">*</span></label>' + chemEditor(it.name || '') +
        '<div class="hint">เลือกข้อความแล้วกด A<sub>2</sub> เพื่อทำตัวห้อย หรือ A<sup>2</sup> เพื่อทำตัวยก</div></div>' +
        '<div class="field"><label class="lbl" for="inv-size">ขนาด</label>' +
        '<input id="inv-size" name="size" type="number" step="any" inputmode="decimal" placeholder="เช่น 250, 0.1" value="' + U.esc(it.size || '') + '" />' +
        '<div class="hint">รองรับทศนิยม</div></div>' +
        '<div class="field"><label class="lbl" for="inv-unit">หน่วย <span class="req">*</span></label>' +
        '<select id="inv-unit" name="unit"><option value="">— เลือกหน่วย —</option>' +
        units.map(function (c) { return '<option' + (it.unit === c ? ' selected' : '') + '>' + U.esc(c) + '</option>'; }).join('') +
        '</select><div class="hint">ดึงจากแผ่นงาน admin คอลัมน์ I</div></div>' +
        '<div class="field"><label class="lbl" for="inv-qty">จำนวน <span class="req">*</span></label>' +
        '<input id="inv-qty" name="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="เช่น 24" value="' + U.esc(it.qty === undefined || it.qty === null ? '' : it.qty) + '" />' +
        '<div class="hint">จำนวนคงเหลือในทะเบียน (บันทึกที่คอลัมน์ J)</div></div>' +
        '<div class="field"><label class="lbl" for="inv-cab">ตู้ที่เก็บ</label>' +
        '<input id="inv-cab" name="cabinet" type="text" placeholder="เช่น ตู้ A1 / ชั้น 2" value="' + U.esc(it.cabinet || '') + '" /></div>' +
        '<div class="field"><label class="lbl" for="inv-exp">วันหมดอายุ (ถ้ามี)</label>' +
        '<input id="inv-exp" name="expiry" type="date" value="' + U.esc(it.expiry || '') + '" />' +
        '<div class="hint" data-thai="1"></div></div>' +
        '</form>',
      foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>' + U.icon('check') + 'บันทึก</button>',
      onMount: function (root, close) {
        bindChem(root);
        var exp = root.querySelector('[name=expiry]');
        var upd = function () { var h = root.querySelector('[data-thai]'); h.textContent = exp.value ? U.thaiDate(exp.value) : ''; };
        exp.addEventListener('change', upd); exp.addEventListener('input', upd); upd();

        var save = root.querySelector('[data-save]');
        save.addEventListener('click', function () {
          var body = root.querySelector('#inv-form');
          var nameEl = root.querySelector('.chem__input');
          var nameHtml = U.sanitizeChem(nameEl.innerHTML);
          var payload = {
            id: it.id || '',
            category: body.querySelector('[name=category]').value.trim(),
            name: nameHtml,
            size: body.querySelector('[name=size]').value.trim(),
            unit: body.querySelector('[name=unit]').value.trim(),
            qty: body.querySelector('[name=qty]').value.trim(),
            cabinet: body.querySelector('[name=cabinet]').value.trim(),
            expiry: body.querySelector('[name=expiry]').value
          };
          if (!payload.category) return U.toast('กรุณาเลือกประเภท', 'warn');
          if (!U.chemText(payload.name)) return U.toast('กรุณากรอกชื่ออุปกรณ์/สารเคมี', 'warn');
          if (!payload.unit) return U.toast('กรุณาเลือกหน่วย', 'warn');
          if (payload.qty === '' || !(Number(payload.qty) >= 0)) return U.toast('กรุณากรอกจำนวน (ตั้งแต่ 0 ขึ้นไป)', 'warn');

          U.withBusy(save, function () {
            return App.call('inventory.save', { item: payload }).then(function () {
              close();
              U.toast(item ? 'แก้ไขรายการเรียบร้อย' : 'เพิ่มรายการเรียบร้อย', 'ok');
              inventory.load(true);
            });
          }).catch(function (e) { App.fail(e); });
        });
      }
    });
  }

  function del(id) {
    var it = state.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    U.confirm({
      title: 'ลบรายการทะเบียน',
      message: 'ต้องการลบ "' + U.chemText(it.name) + '" ออกจากทะเบียนหรือไม่',
      note: 'การลบไม่สามารถย้อนกลับได้ และจะไม่แสดงในรายการขอยืมอีก',
      danger: true, okText: 'ลบรายการ'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('inventory.delete', { id: id }).then(function () {
          U.toast('ลบรายการเรียบร้อย', 'ok');
          inventory.load(true);
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function csv() {
    var list = filtered();
    var rows = [['ลำดับ', 'ประเภท', 'ชื่ออุปกรณ์/สารเคมี', 'ขนาด', 'หน่วย', 'จำนวน', 'ตู้ที่เก็บ', 'วันหมดอายุ']];
    list.forEach(function (i) {
      rows.push([i.no, i.category, U.chemText(i.name), i.size, i.unit, i.qty, i.cabinet, i.expiry]);
    });
    var csvText = '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    var blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'SCI108-inventory-' + U.todayISO() + '.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  var inventory = App.viewInventory = {
    load: function (force) {
      if (state.loaded && !force) return Promise.resolve();
      if (force) state.loaded = false;
      return App.call('inventory.list').then(function (d) {
        state.items = d.items || [];
        state.loaded = true;
        var t = document.getElementById('inv-table');
        if (t) t.innerHTML = tableHtml();
        var s = document.getElementById('inv-stats');
        if (s) s.innerHTML = stats();
      }).catch(function (e) {
        state.loaded = true;
        var t = document.getElementById('inv-table');
        if (t) t.innerHTML = UI.empty('alert', 'โหลดทะเบียนไม่สำเร็จ', e.message, '<button class="btn" data-retry>ลองใหม่</button>');
        App.fail(e);
      });
    },
    render: function () {
      var cats = App.meta.categories || [];
      return UI.pageHead('ทะเบียนอุปกรณ์และสารเคมี', 'ศูนย์พัฒนาวิทยาศาสตร์และเทคโนโลยี (เคมี) · SCI108',
        '<button class="btn" data-export>' + U.icon('download') + 'ส่งออก CSV</button>' +
        (App.can('inventory.write') ? '<button class="btn btn--primary" data-add>' + U.icon('plus') + 'เพิ่มรายการ</button>' : '')) +
        (state.loaded && state.items.some(function (i) { return UI.expired(i.expiry); })
          ? '<div class="banner banner--danger">' + U.icon('alert') + '<div><b>พบรายการที่หมดอายุ ' + state.items.filter(function (i) { return UI.expired(i.expiry); }).length + ' รายการ</b> — แสดงเป็นแถวสีแดง ควรแจ้งลบหรือเปลี่ยนใหม่</div></div>' : '') +
        (App.user ? '' : '<div class="banner banner--info">' + U.icon('info') +
          '<div>โหมดอ่านอย่างเดียว — ดูทะเบียนได้ทุกคน แต่การเพิ่ม/แก้ไข/ลบ ต้องเข้าสู่ระบบเจ้าหน้าที่</div></div>') +
        '<div class="card"><div class="card__head">' +
        '<div class="search" style="position:relative;flex:1;max-width:320px">' + U.icon('search') +
        '<input type="search" class="input" id="inv-q" placeholder="ค้นหาชื่อ ประเภท ตู้ที่เก็บ…" value="' + U.esc(state.q) + '" style="padding-left:34px" /></div>' +
        '<select id="inv-f-cat" aria-label="กรองตามประเภท" style="max-width:200px"><option value="">ทุกประเภท</option>' +
        cats.map(function (c) { return '<option' + (state.cat === c ? ' selected' : '') + '>' + U.esc(c) + '</option>'; }).join('') + '</select>' +
        '<select id="inv-f-exp" aria-label="กรองตามวันหมดอายุ" style="max-width:190px">' +
        '<option value="">ทุกสถานะวันหมดอายุ</option>' +
        '<option value="expired"' + (state.exp === 'expired' ? ' selected' : '') + '>หมดอายุแล้ว</option>' +
        '<option value="soon"' + (state.exp === 'soon' ? ' selected' : '') + '>ใกล้หมดอายุ</option>' +
        '<option value="none"' + (state.exp === 'none' ? ' selected' : '') + '>ไม่มีวันหมดอายุ</option>' +
        '</select>' +
        '<div class="spacer"></div><div id="inv-stats"></div></div>' +
        '<div id="inv-table">' + tableHtml() + '</div></div>';
    },
    mount: function (root) {
      var q = root.querySelector('#inv-q');
      q.addEventListener('input', U.debounce(function () {
        state.q = q.value;
        root.querySelector('#inv-table').innerHTML = tableHtml();
        root.querySelector('#inv-stats').innerHTML = stats();
      }, 180));
      root.querySelector('#inv-f-cat').addEventListener('change', function (e) {
        state.cat = e.target.value; root.querySelector('#inv-table').innerHTML = tableHtml(); root.querySelector('#inv-stats').innerHTML = stats();
      });
      root.querySelector('#inv-f-exp').addEventListener('change', function (e) {
        state.exp = e.target.value; root.querySelector('#inv-table').innerHTML = tableHtml(); root.querySelector('#inv-stats').innerHTML = stats();
      });
      root.addEventListener('click', function (e) {
        var add = e.target.closest('[data-add]');
        if (add) return openForm(null);
        var ed = e.target.closest('[data-edit]');
        if (ed) {
          var it = state.items.filter(function (x) { return x.id === ed.getAttribute('data-edit'); })[0];
          return openForm(it);
        }
        var dl = e.target.closest('[data-del]');
        if (dl) return del(dl.getAttribute('data-del'));
        if (e.target.closest('[data-export]')) return csv();
        if (e.target.closest('[data-retry]')) return inventory.load(true);
      });
      inventory.load(true);
    }
  };
})(window);
