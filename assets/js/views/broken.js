/* =====================================================================
   SCI108 / broken — แจ้งลบกรณีสารหมด / อุปกรณ์ชำรุด แตกหัก
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var state = { items: [], inv: [], q: '', status: '', loaded: false, pub: [], pubLoaded: false };

  function phoneLink(p) {
    return p ? '<a href="tel:' + U.esc(String(p).replace(/[^\d+]/g, '')) + '">' + U.esc(p) + '</a>' : '<span class="muted">—</span>';
  }
  function pubHtml() {
    if (!state.pubLoaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!state.pub.length) return UI.empty('alert', 'ยังไม่มีรายการแจ้งชำรุด', 'รายการที่ทุกคนแจ้งจะแสดงที่นี่');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ผู้แจ้ง</th><th>เบอร์โทร</th><th>ประเภท</th><th>รายการ</th><th>สถานะ</th></tr></thead><tbody>' +
      state.pub.map(function (b) {
        return '<tr><td><b>' + U.esc(b.reporter) + '</b><div class="t-detail">' + U.esc(b.className || '—') + '</div></td>' +
          '<td class="nowrap">' + phoneLink(b.phone) + '</td>' +
          '<td><span class="badge badge--info">' + U.esc(b.category || '-') + '</span></td>' +
          '<td><b>' + U.sanitizeChem(b.itemName) + '</b><div class="t-detail">' + U.esc(U.dec(b.size) || '-') + ' ' + U.esc(b.unit || '') + ' · แจ้ง ' + qtyText(b.qty === undefined || b.qty === '' ? 1 : b.qty) + '</div></td>' +
          '<td>' + UI.badge(b.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function loadPublic() {
    return App.call('broken.public').then(function (d) {
      state.pub = d.items || []; state.pubLoaded = true;
      var el = document.getElementById('bk-pub'); if (el) el.innerHTML = pubHtml();
    }).catch(function (e) {
      state.pubLoaded = true;
      var el = document.getElementById('bk-pub');
      if (el) el.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
    });
  }

  /* ข้อความสรุปหลังตรวจสอบ (ใช้ร่วมกับหน้าอนุมัติ) */
  w.SCI_brokenReviewMsg = function (res, valid) {
    if (!valid) return 'บันทึกผลการตรวจสอบแล้ว';
    if (!res) return 'ตรวจสอบแล้ว';
    if (res.notFound) return 'ตรวจสอบแล้ว แต่ไม่พบรายการนี้ในทะเบียนจึงไม่ได้หักจำนวน';
    if (res.qtyUnknown) return 'ตรวจสอบแล้ว แต่รายการในทะเบียนยังไม่มีจำนวน (คอลัมน์ J) จึงไม่ได้หักจำนวน';
    return 'ตรวจสอบแล้ว หักจำนวน ' + U.num(res.deducted) + ' คงเหลือ ' + U.num(res.remaining);
  };

  function qtyText(q) { return q === '' || q === null || q === undefined ? '-' : U.num(q); }

  function inventory() {
    if (state.inv.length) return Promise.resolve(state.inv);
    if (App.isGuest() && App.pubInv && App.pubInv.length) { state.inv = App.pubInv; return Promise.resolve(state.inv); }
    return App.loadInventory().then(function (d) { state.inv = d.items || []; return state.inv; });
  }

  function previewHtml() {
    return '<div class="card" style="background:var(--surface-2);box-shadow:none">' +
      '<div class="card__head" style="padding:11px 14px"><h3 style="font-size:13px">ข้อมูลจากทะเบียน (อัตโนมัติ)</h3></div>' +
      '<div class="card__body" style="padding:14px"><div class="form-grid form-grid--3">' +
      '<div class="field"><label class="lbl">ขนาด</label><input type="text" data-p="size" readonly /></div>' +
      '<div class="field"><label class="lbl">หน่วย</label><input type="text" data-p="unit" readonly /></div>' +
      '<div class="field"><label class="lbl">ตู้ที่เก็บ</label><input type="text" data-p="cabinet" readonly /></div>' +
      '</div><div class="form-grid" style="margin:0"><div class="field" style="margin:0"><label class="lbl">วันหมดอายุ</label><input type="text" data-p="expiry" readonly /></div>' +
      '<div class="field" style="margin:0"><label class="lbl">จำนวนคงเหลือในทะเบียน</label><input type="text" data-p="qty" readonly /></div></div></div></div>';
  }

  function formHtml() {
    var cats = [];
    state.inv.forEach(function (i) { if (cats.indexOf(i.category) < 0) cats.push(i.category); });
    return '<form id="bk-form" novalidate>' +
      '<div class="form-grid">' +
      UI.nameField({ label: 'ผู้แจ้ง' }) +
      UI.classField({}) +
      '<div class="field"><label class="lbl" for="bk-phone">เบอร์โทร <span class="req">*</span></label>' +
      '<input type="tel" id="bk-phone" name="phone" inputmode="numeric" placeholder="08X-XXX-XXXX" required /></div>' +
      '</div>' +
      '<div class="form-grid">' +
      '<div class="field"><label class="lbl" for="bk-cat">ประเภท <span class="req">*</span></label>' +
      '<select id="bk-cat" name="category"><option value="">— เลือกประเภท —</option>' +
      cats.map(function (c) { return '<option>' + U.esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label class="lbl" for="bk-item">ชื่ออุปกรณ์ / สารเคมี <span class="req">*</span></label>' +
      '<select id="bk-item" name="itemName" disabled><option value="">— เลือกประเภทก่อน —</option></select></div>' +
      '</div>' +
      '<div id="bk-preview" class="field" style="margin-bottom:15px"></div>' +
      '<div class="field"><label class="lbl" for="bk-qty">จำนวนที่ชำรุด / แตก / หัก / หมด <span class="req">*</span></label>' +
      '<input id="bk-qty" name="qty" type="number" min="0" step="any" inputmode="decimal" value="1" />' +
      '<div class="hint" id="bk-qty-hint">เมื่อผู้ตรวจสอบยืนยันว่าถูกต้อง ระบบจะหักจำนวนนี้ออกจากทะเบียน</div></div>' +
      '<div class="field"><label class="lbl" for="bk-note">รายละเอียด / อาการที่พบ</label>' +
      '<textarea id="bk-note" name="note" rows="3" placeholder="เช่น บีกเกอร์แตกร้าวที่ก้น / สารหมดอายุและตะกอนเปลี่ยนสี"></textarea>' +
      '<div class="hint">ข้อมูลนี้ช่วยให้ผู้ตรวจสอบวินิจฉัยได้เร็วขึ้น</div></div>' +
      '</form>';
  }

  function openForm() {
    inventory().then(function () {
      U.modal({
        title: 'แจ้งลบ / แจ้งชำรุด',
        sub: 'กรณีสารเคมีหมดอายุ อุปกรณ์ชำรุด แตกหัก · บันทึกลงแผ่นงาน broken',
        wide: true,
        body: formHtml(),
        foot: '<button class="btn" data-close>ยกเลิก</button><button class="btn btn--primary" data-save>' + U.icon('check') + 'ส่งเรื่องให้ตรวจสอบ</button>',
        onMount: function (root, close) {
          UI.bindName(root);
          var cat = root.querySelector('#bk-cat');
          var item = root.querySelector('#bk-item');
          var prev = root.querySelector('#bk-preview');
          root.querySelector('#bk-phone').addEventListener('input', function (e) { U.maskPhone(e.target); });

          function paintPreview(inv) {
            prev.innerHTML = inv ? previewHtml() : '';
            if (!inv) return;
            prev.querySelector('[data-p=size]').value = U.dec(inv.size) || '-';
            prev.querySelector('[data-p=unit]').value = inv.unit || '-';
            prev.querySelector('[data-p=cabinet]').value = inv.cabinet || '-';
            prev.querySelector('[data-p=expiry]').value = inv.expiry ? U.thaiDate(inv.expiry) : 'ไม่มีวันหมดอายุ';
            prev.querySelector('[data-p=qty]').value = qtyText(inv.qty);
            var qi = root.querySelector('#bk-qty');
            if (inv.qty !== '' && inv.qty !== null && inv.qty !== undefined) qi.setAttribute('max', inv.qty); else qi.removeAttribute('max');
          }
          paintPreview(null);

          cat.addEventListener('change', function () {
            var c = cat.value;
            var list = state.inv.filter(function (i) { return i.category === c; });
            item.disabled = !c;
            item.innerHTML = '<option value="">— เลือกอุปกรณ์/สารเคมี —</option>' + list.map(function (i) {
              return '<option value="' + U.esc(i.id) + '">' + U.esc(U.chemText(i.name) + (i.size ? ' · ' + U.dec(i.size) : '') + (i.unit ? ' ' + i.unit : '')) + '</option>';
            }).join('');
            paintPreview(null);
          });
          item.addEventListener('change', function () {
            var inv = state.inv.filter(function (i) { return i.id === item.value; })[0];
            paintPreview(inv || null);
          });

          root.querySelector('[data-save]').addEventListener('click', function () {
            var btn = this;
            var inv = state.inv.filter(function (i) { return i.id === item.value; })[0];
            var reporter = root.querySelector('[name=name]').value.trim();
            var phone = root.querySelector('#bk-phone').value.trim();
            if (!reporter) return U.toast('กรุณากรอกชื่อผู้แจ้ง', 'warn');
            if (!U.phoneOK(phone)) return U.toast('เบอร์โทรต้องอยู่ในรูปแบบ 0XX-XXX-XXXX', 'warn');
            if (!cat.value) return U.toast('กรุณาเลือกประเภท', 'warn');
            if (!inv) return U.toast('กรุณาเลือกอุปกรณ์/สารเคมี', 'warn');
            var qty = root.querySelector('#bk-qty').value.trim();
            if (!(Number(qty) > 0)) return U.toast('กรุณากรอกจำนวนที่แจ้ง (มากกว่า 0)', 'warn');
            if (inv.qty !== '' && inv.qty !== null && inv.qty !== undefined && Number(qty) > Number(inv.qty)) {
              return U.toast('จำนวนที่แจ้งมากกว่าจำนวนคงเหลือในทะเบียน (' + U.num(inv.qty) + ')', 'warn');
            }

            var data = {
              reporter: reporter,
              className: UI.readClass(root),
              phone: phone,
              category: cat.value,
              itemName: inv.name,
              size: inv.size, unit: inv.unit, cabinet: inv.cabinet, expiry: inv.expiry,
              qty: Number(qty),
              note: root.querySelector('#bk-note').value.trim()
            };
            U.withBusy(btn, function () {
              return App.call('broken.create', { data: data }).then(function (res) {
                close(); U.toast('ส่งเรื่องแจ้งเรียบร้อย รอผู้ดูแลตรวจสอบ', 'ok');
                if (App.isGuest() && App.Mine) {
                  App.Mine.add({
                    type: 'broken', id: (res && res.id) || '', phone: data.phone, passcode: '',
                    when: U.thaiDate(U.todayISO()),
                    summary: U.chemText(data.itemName) + (data.size ? ' · ' + U.dec(data.size) : '') + (data.unit ? ' ' + data.unit : '') + ' · แจ้ง ' + U.num(data.qty),
                    status: 'รอตรวจสอบ'
                  });
                }
                broken.load(true); App.refreshPending();
              });
            }).catch(function (e) { App.fail(e); });
          });
        }
      });
    }).catch(function (e) { App.fail(e); });
  }

  function review(b, valid) {
    U.confirm({
      title: valid ? 'ยืนยันว่าข้อมูลถูกต้อง' : 'ยืนยันว่าไม่ถูกต้อง',
      message: 'รายการ "' + U.chemText(b.itemName) + '" ที่แจ้งโดย ' + b.reporter,
      note: valid ? 'ระบบจะหักจำนวนในทะเบียน inventory ลง ' + qtyText(b.qty === undefined || b.qty === '' ? 1 : b.qty) + ' ตามจำนวนที่แจ้ง (ไม่สามารถย้อนกลับได้)' : 'จำนวนในทะเบียนจะไม่ถูกเปลี่ยนแปลง',
      danger: valid,
      okText: valid ? 'ยืนยันและหักจำนวนออกจากทะเบียน' : 'บันทึกว่าไม่ถูกต้อง'
    }).then(function (ok) {
      if (!ok) return;
      U.withBusy(null, function () {
        return App.call('broken.review', { id: b.id, valid: valid }).then(function (res) {
          U.toast(w.SCI_brokenReviewMsg(res, valid), res && (res.notFound || res.qtyUnknown) ? 'warn' : 'ok');
          broken.load(true); App.refreshPending();
        });
      }).catch(function (e) { App.fail(e); });
    });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return state.items.filter(function (b) {
      if (state.status && b.status !== state.status) return false;
      if (!q) return true;
      return [b.reporter, b.itemName, b.category, b.cabinet, b.note].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function rowHtml(b) {
    var can = App.can('approve') && b.status === 'รอตรวจสอบ';
    return '<tr>' +
      '<td class="nowrap">' + U.thaiDateShortTime(b.at) + '</td>' +
      '<td><b>' + U.esc(b.reporter) + '</b><div class="t-detail">' + U.esc(b.className || '—') + ' · ' + U.esc(b.phone || '') + '</div></td>' +
      '<td><span class="badge badge--info">' + U.esc(b.category || '-') + '</span></td>' +
      '<td><b>' + U.sanitizeChem(b.itemName) + '</b><div class="t-detail">' + U.esc(U.dec(b.size) || '-') + ' ' + U.esc(b.unit || '') + ' · ' + U.esc(b.cabinet || '-') + '</div><div class="t-detail">จำนวนที่แจ้ง: <b>' + qtyText(b.qty === undefined || b.qty === '' ? 1 : b.qty) + '</b></div></td>' +
      '<td>' + UI.badge(b.status) + (b.reviewer ? '<div class="t-detail">' + U.esc(b.reviewer) + '</div>' : '') + '</td>' +
      '<td style="min-width:170px">' +
      (b.note ? UI.det('รายละเอียด', '<div class="det__body"><div class="kv"><span>อาการ/สาเหตุ</span><span>' + U.esc(b.note) + '</span></div><div class="kv"><span>วันหมดอายุ</span><span>' + (b.expiry ? U.thaiDate(b.expiry) : '-') + '</span></div></div>') : '') +
      '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
      (can ? '<button class="btn btn--sm btn--ok" data-valid="' + U.esc(b.id) + '">' + U.icon('check') + 'ถูกต้อง</button>' +
        '<button class="btn btn--sm btn--danger" data-invalid="' + U.esc(b.id) + '">ไม่ถูกต้อง</button>' : '') +
      '</div></td></tr>';
  }

  function tableHtml() {
    var list = filtered();
    if (!state.loaded) return '<div class="card__body"><div class="skel" style="margin-bottom:10px"></div><div class="skel" style="width:80%"></div></div>';
    if (!list.length) return UI.empty('alert', 'ยังไม่มีรายการแจ้งชำรุด', 'เมื่อมีผู้แจ้ง รายการจะแสดงที่นี่และบนแดชบอร์ด',
      '<button class="btn btn--primary" data-new>' + U.icon('plus') + 'แจ้งรายการใหม่</button>');
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>วันที่แจ้ง</th><th>ผู้แจ้ง</th><th>ประเภท</th><th>รายการ</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
      list.map(rowHtml).join('') + '</tbody></table></div>';
  }

  var broken = App.viewBroken = {
    load: function (force) {
      if (App.isGuest()) { if (App.Mine) App.Mine.paint('broken'); return loadPublic(); }
      if (state.loaded && !force) return Promise.resolve();
      if (force) state.loaded = false;
      return App.call('broken.list').then(function (d) {
        state.items = d.items || []; state.loaded = true;
        var t = document.getElementById('bk-table'); if (t) t.innerHTML = tableHtml();
      }).catch(function (e) {
        state.loaded = true;
        var t = document.getElementById('bk-table');
        if (t) t.innerHTML = UI.empty('alert', 'โหลดรายการไม่สำเร็จ', e.message);
      });
    },
    render: function () {
      if (App.isGuest()) {
        return UI.pageHead('แจ้งลบ / แจ้งชำรุด', 'แจ้งได้ทันทีโดยไม่ต้องเข้าสู่ระบบ · เจ้าหน้าที่จะตรวจสอบและอัปเดตสถานะ',
          '<button class="btn btn--primary" data-new>' + U.icon('alert') + 'แจ้งรายการใหม่</button>') +
          '<div class="banner banner--info">' + U.icon('info') + '<div>แจ้งอุปกรณ์ชำรุด แตกหัก หรือสารเคมีหมดอายุ — ระบบจะส่งเรื่องให้เจ้าหน้าที่ตรวจสอบ ' +
          'เมื่อยืนยันแล้วจำนวนในทะเบียนจะลดลงตามที่แจ้ง</div></div>' +
          App.Mine.section('broken', 'รายการแจ้งของฉัน') +
          '<div class="card"><div class="card__head"><h2>รายการแจ้งชำรุดของทุกคน</h2><span class="badge badge--mute">อ่านอย่างเดียว</span></div>' +
          '<div id="bk-pub">' + pubHtml() + '</div></div>';
      }
      return UI.pageHead('แจ้งลบ / แจ้งชำรุด', 'สารเคมีหมดอายุ อุปกรณ์ชำรุดหรือแตกหัก · ผู้ตรวจสอบยืนยันแล้วระบบจะหักจำนวนออกจากทะเบียน',
        '<button class="btn btn--primary" data-new>' + U.icon('alert') + 'แจ้งรายการใหม่</button>') +
        '<div class="card"><div class="card__head">' +
        '<div class="search" style="position:relative;flex:1;max-width:320px">' + U.icon('search') +
        '<input type="search" id="bk-q" placeholder="ค้นหาผู้แจ้ง รายการ…" style="padding-left:34px" value="' + U.esc(state.q) + '" /></div>' +
        '<select id="bk-status" style="max-width:210px"><option value="">ทุกสถานะ</option>' +
        ['รอตรวจสอบ', 'ตรวจสอบแล้ว ถูกต้อง', 'ตรวจสอบแล้ว ไม่ถูกต้อง'].map(function (s) {
          return '<option' + (state.status === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') + '</select><div class="spacer"></div>' +
        '<div class="statline"><span>รอตรวจสอบ <b style="color:var(--warn)">' + state.items.filter(function (b) { return b.status === 'รอตรวจสอบ'; }).length + '</b></span></div>' +
        '</div><div id="bk-table">' + tableHtml() + '</div></div>';
    },
    mount: function (root) {
      if (App.isGuest()) {
        root.addEventListener('click', function (e) {
          if (e.target.closest('[data-new]')) return openForm();
        });
        inventory().catch(function () { });
        App.Mine.paint('broken');
        loadPublic();
        return;
      }
      var q = root.querySelector('#bk-q');
      q.addEventListener('input', U.debounce(function () {
        state.q = q.value; root.querySelector('#bk-table').innerHTML = tableHtml();
      }, 180));
      root.querySelector('#bk-status').addEventListener('change', function (e) {
        state.status = e.target.value; root.querySelector('#bk-table').innerHTML = tableHtml();
      });
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-new]')) return openForm();
        var v = e.target.closest('[data-valid]');
        if (v) return review(findex(v.getAttribute('data-valid')), true);
        var iv = e.target.closest('[data-invalid]');
        if (iv) return review(findex(iv.getAttribute('data-invalid')), false);
      });
      broken.load(true);
    }
  };
  function findex(id) { return state.items.filter(function (x) { return x.id === id; })[0]; }
})(window);
