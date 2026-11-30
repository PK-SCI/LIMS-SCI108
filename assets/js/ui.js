/* =====================================================================
   SCI108 — shared UI fragments
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App;
  var UI = App.UI = {};

  UI.expired = function (v) {
    var d = U.parseISO(v);
    if (!d) return false;
    var end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
    return end < new Date();
  };
  UI.expiringSoon = function (v, days) {
    var d = U.parseISO(v);
    if (!d) return false;
    var diff = (d - new Date()) / 86400000;
    return diff >= 0 && diff <= (days || 45);
  };

  UI.expiryBadge = function (v) {
    if (!v) return '<span class="muted small">—</span>';
    if (UI.expired(v)) return '<span class="badge badge--no">' + U.icon('alert') + 'หมดอายุ ' + U.thaiDateShort(v) + '</span>';
    if (UI.expiringSoon(v)) return '<span class="badge badge--wait">' + U.icon('clock') + 'ใกล้หมดอายุ ' + U.thaiDateShort(v) + '</span>';
    return '<span class="small">' + U.thaiDateShort(v) + '</span>';
  };

  var MAP = {
    'รออนุมัติ': 'wait', 'รอพิจารณา': 'wait', 'รอตรวจสอบ': 'wait',
    'อนุมัติการยืม': 'info', 'อนุมัติ': 'ok', 'คืนแล้ว': 'ok',
    'ไม่อนุมัติ': 'no', 'ตรวจสอบแล้ว ถูกต้อง': 'ok', 'ตรวจสอบแล้ว ไม่ถูกต้อง': 'no',
    'ทราบแล้ว': 'info', 'กำลังจัดเตรียม': 'wait', 'เตรียมเสร็จสิ้น': 'ok'
  };
  UI.badge = function (text, kind) {
    var k = kind || MAP[text] || 'mute';
    var ic = k === 'ok' ? 'checkCircle' : k === 'no' ? 'alert' : k === 'wait' ? 'clock' : k === 'info' ? 'dot-i' : 'dot-i';
    var inner = ic === 'dot-i' ? '<span class="dot-i"></span>' : U.icon(ic);
    return '<span class="badge badge--' + k + '">' + inner + U.esc(text || '—') + '</span>';
  };

  UI.empty = function (icon, title, desc, action) {
    return '<div class="empty">' + U.icon(icon || 'inbox') +
      '<b>' + U.esc(title || 'ยังไม่มีข้อมูล') + '</b>' +
      (desc ? '<p>' + U.esc(desc) + '</p>' : '') +
      (action ? '<div class="mt-1">' + action + '</div>' : '') + '</div>';
  };

  UI.pageHead = function (title, sub, actions) {
    return '<div class="page-head"><div><h1>' + U.esc(title) + '</h1>' + (sub ? '<p>' + U.esc(sub) + '</p>' : '') + '</div>' +
      (actions ? '<div class="row row--wrap">' + actions + '</div>' : '') + '</div>';
  };

  UI.field = function (o) {
    var id = o.id || o.name;
    var inner;
    if (o.type === 'select') {
      inner = '<select id="' + id + '" name="' + o.name + '"' + (o.disabled ? ' disabled' : '') + (o.required ? ' required' : '') + '>' +
        (o.placeholder ? '<option value="">' + U.esc(o.placeholder) + '</option>' : '') +
        (o.options || []).map(function (op) {
          var val = typeof op === 'string' ? op : op.value;
          var lab = typeof op === 'string' ? op : op.label;
          return '<option value="' + U.esc(val) + '"' + (String(o.value) === String(val) ? ' selected' : '') + '>' + U.esc(lab) + '</option>';
        }).join('') + '</select>';
    } else if (o.type === 'textarea') {
      inner = '<textarea id="' + id + '" name="' + o.name + '" rows="' + (o.rows || 3) + '" placeholder="' + U.esc(o.placeholder || '') + '"' + (o.required ? ' required' : '') + (o.maxlength ? ' maxlength="' + o.maxlength + '"' : '') + '>' + U.esc(o.value || '') + '</textarea>';
    } else {
      inner = '<input id="' + id + '" name="' + o.name + '" type="' + (o.type || 'text') + '"' +
        (o.value !== undefined && o.value !== null ? ' value="' + U.esc(o.value) + '"' : '') +
        (o.placeholder ? ' placeholder="' + U.esc(o.placeholder) + '"' : '') +
        (o.step ? ' step="' + o.step + '"' : '') + (o.min !== undefined ? ' min="' + o.min + '"' : '') +
        (o.max !== undefined ? ' max="' + o.max + '"' : '') + (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') +
        (o.maxlength ? ' maxlength="' + o.maxlength + '"' : '') + (o.disabled ? ' disabled' : '') +
        (o.required ? ' required' : '') + ' autocomplete="off" />';
    }
    return '<div class="field' + (o.span ? ' span-2' : '') + '">' +
      '<label for="' + id + '" class="lbl">' + U.esc(o.label) + (o.required ? ' <span class="req">*</span>' : '') + '</label>' +
      inner + (o.hint ? '<div class="hint">' + o.hint + '</div>' : '') +
      (o.thai ? '<div class="hint" data-thai="1"></div>' : '') + '</div>';
  };

  UI.prefixOptions = ['นาย', 'นางสาว', 'นาง', 'ว่าที่ ร.ต.', 'ด.ช.', 'ด.ญ.', 'Mr.', 'Miss', 'Mrs.'];

  // คำนำหน้า + ชื่อ + นามสกุล → ข้อความเดียว
  UI.nameField = function (o) {
    var p = o.prefix || 'นาย';
    return '<div class="field span-2"><label class="lbl">' + U.esc(o.label || 'ชื่อ–นามสกุล') + ' <span class="req">*</span></label>' +
      '<div class="name-field" data-name-field="' + (o.key || 'name') + '">' +
      '<select class="name-field__prefix" aria-label="คำนำหน้า">' +
      UI.prefixOptions.map(function (x) { return '<option' + (x === p ? ' selected' : '') + '>' + x + '</option>'; }).join('') +
      '</select>' +
      '<input type="text" class="name-field__first" placeholder="ชื่อ" autocomplete="off" />' +
      '<input type="text" class="name-field__last" placeholder="นามสกุล" autocomplete="off" />' +
      '</div>' +
      '<input type="hidden" name="' + (o.key || 'name') + '" />' +
      '<div class="hint">ระบบจะรวมคำนำหน้า ชื่อ และนามสกุลเป็นข้อความเดียวให้อัตโนมัติ</div></div>';
  };
  UI.readName = function (root, key) {
    var wrap = root.querySelector('[data-name-field="' + key + '"]');
    if (!wrap) return '';
    var p = wrap.querySelector('.name-field__prefix').value.trim();
    var f = wrap.querySelector('.name-field__first').value.trim();
    var l = wrap.querySelector('.name-field__last').value.trim();
    return [p, f, l].filter(Boolean).join(' ');
  };
  UI.bindName = function (root) {
    U.qsa('[data-name-field]', root).forEach(function (wrap) {
      var hidden = wrap.parentElement.querySelector('input[type=hidden]');
      var upd = function () {
        var key = wrap.getAttribute('data-name-field');
        hidden.value = UI.readName(root, key);
      };
      U.qsa('input,select', wrap).forEach(function (el) { el.addEventListener('input', upd); el.addEventListener('change', upd); });
      upd();
    });
  };

  UI.classField = function (o) {
    return '<div class="field"><label class="lbl">' + U.esc(o.label || 'ระดับชั้น') + (o.required ? ' <span class="req">*</span>' : '') + '</label>' +
      '<div class="row" style="gap:6px">' +
      '<span class="small nowrap" style="color:var(--ink-2)">ชั้นมัธยมศึกษาปีที่</span>' +
      '<input type="text" name="' + (o.key || 'classLevel') + '" inputmode="numeric" maxlength="2" placeholder="6" style="width:64px;text-align:center" value="' + U.esc(o.value || '') + '" />' +
      '<span class="small" style="color:var(--ink-2)">/</span>' +
      '<input type="text" name="' + (o.key || 'classRoom') + '" inputmode="numeric" maxlength="2" placeholder="1" style="width:64px;text-align:center" value="' + U.esc(o.room || '') + '" />' +
      '</div><div class="hint">ถ้าไม่มีให้เว้นว่าง</div></div>';
  };
  UI.readClass = function (root, key) {
    var lv = root.querySelector('[name="' + (key || 'classLevel') + '"]');
    var rm = root.querySelector('[name="' + (key ? key + 'Room' : 'classRoom') + '"]');
    if (!lv) return '';
    var a = String(lv.value || '').trim(), b = rm ? String(rm.value || '').trim() : '';
    if (!a && !b) return '';
    return a + '/' + b;
  };

  UI.thaiDateField = function (o) {
    return '<div class="field"><label class="lbl" for="' + o.name + '">' + U.esc(o.label) + (o.required ? ' <span class="req">*</span>' : '') + '</label>' +
      '<input type="date" id="' + o.name + '" name="' + o.name + '" value="' + U.esc(o.value || '') + '"' + (o.required ? ' required' : '') + ' />' +
      '<div class="hint" data-thai="1"></div></div>';
  };

  UI.detailBlock = function (t) {
    var items = (t.items || []).map(function (i, n) {
      return '<div class="kv"><span>รายการที่ ' + (n + 1) + (i.category ? '<br><span class="muted">' + U.esc(i.category) + '</span>' : '') + '</span><span><b>' + U.sanitizeChem(i.name) + '</b> · ' + U.esc(i.size || '-') + ' ' + U.esc(i.unit || '') +
        ' · จำนวน <b>' + U.num(i.qty) + '</b> ' + U.esc(i.unitUsed || '') + '</span></div>';
    }).join('');
    var photos = (t.photos || []);
    return '<div class="det__body">' +
      items +
      '<div class="kv"><span>วัตถุประสงค์</span><span>' + U.esc(t.purpose || '-') + '</span></div>' +
      '<div class="kv"><span>ห้องที่ใช้</span><span>' + U.esc(t.room || '-') + '</span></div>' +
      '<div class="kv"><span>การเตรียม</span><span>' + U.esc(t.prep || '-') + (t.prepStatus ? ' · ' + U.esc(t.prepStatus) : '') + '</span></div>' +
      (t.prepNote ? '<div class="kv"><span>หมายเหตุ Lab boy</span><span>' + U.esc(t.prepNote) + '</span></div>' : '') +
      (t.labboy ? '<div class="kv"><span>Lab boy ผู้เตรียม</span><span>' + U.esc(t.labboy) + '</span></div>' : '') +
      (t.approver ? '<div class="kv"><span>ผู้อนุมัติ</span><span>' + U.esc(t.approver) + '</span></div>' : '') +
      (t.returnAt ? '<div class="kv"><span>วันที่คืน</span><span>' + U.thaiDateTime(t.returnAt) + '</span></div>' : '') +
      (photos.length ? '<div class="kv"><span>ภาพการคืน</span><span class="thumbs">' + photos.map(function (p) {
        var url = p.url || p;
        return '<a href="' + U.esc(url) + '" target="_blank" rel="noopener"><img src="' + U.esc(url) + '" alt="ภาพการคืน" loading="lazy" /></a>';
      }).join('') + '</span></div>' : '') +
      '</div>';
  };

  UI.det = function (label, html) {
    return '<details class="det"><summary>' + U.icon('chevronRight') + (label || 'ดูรายละเอียด') + '</summary>' + html + '</details>';
  };

  UI.fileChip = function (url) {
    if (!url) return '<span class="muted small">—</span>';
    return '<a class="filechip" href="' + U.esc(url) + '" target="_blank" rel="noopener">' + U.icon('file') + 'เปิดเอกสาร</a>';
  };

  UI.photoViewer = function (url) {
    U.modal({
      title: 'ภาพประกอบ',
      sub: '',
      wide: true,
      body: '<img src="' + U.esc(url) + '" alt="ภาพประกอบ" style="width:100%;border-radius:12px;border:1px solid var(--line)" />',
      foot: '<a class="btn" href="' + U.esc(url) + '" target="_blank" rel="noopener">' + U.icon('external') + 'เปิดในแท็บใหม่</a><button class="btn btn--primary" data-close>ปิด</button>'
    });
  };

  // ไฮไลต์คำค้นแบบปลอดภัย
  UI.highlight = function (text, q) {
    var safe = U.esc(text);
    if (!q) return safe;
    try {
      var re = new RegExp('(' + String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      return safe.replace(re, '<mark style="background:#FFF2CF;color:inherit;padding:0 2px;border-radius:3px">$1</mark>');
    } catch (e) { return safe; }
  };

  UI.statline = function (pairs) {
    return '<div class="statline">' + pairs.map(function (p) {
      return '<span>' + U.esc(p[0]) + ' <b>' + U.esc(p[1]) + '</b></span>';
    }).join('') + '</div>';
  };
})(window);
