/* =====================================================================
   SCI108 — โหมดสาธิต (ข้อมูลตัวอย่างในหน่วยความจำ ใช้เมื่อยังไม่ตั้ง API_URL)
   โครงสร้าง response เหมือน Apps Script API ทุกประการ
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U;
  var db = null;
  var seq = { inv: 0, tr: 0 };
  /* เก็บข้อมูลสาธิตไว้ในหน่วยความจำของแท็บนี้เท่านั้น (ไม่แตะ storage ของเบราว์เซอร์) */
  function save() { }
  function restore() { return null; }

  function iso(d) { return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); }
  function dt(d, h, m) { return iso(d) + 'T' + U.pad(h) + ':' + U.pad(m); }
  function daysFromNow(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }

  function seed() {
    var meta = {
      categories: ['อุปกรณ์แก้ว', 'อุปกรณ์ทั่วไป', 'สารเคมี', 'ชุดทดลอง', 'เครื่องมือวัด'],
      units: ['ชิ้น', 'ขวด', 'ขวด', 'ชุด', 'อัน', 'กรัม', 'มิลลิลิตร', 'ลิตร', 'แท่ง', 'แผ่น', 'เครื่อง'],
      rooms: ['ห้องปฏิบัติการเคมี 1 (SCI108/1)', 'ห้องปฏิบัติการเคมี 2 (SCI108/2)', 'ห้องเตรียมสาร SCI108'],
      dataroom: [
        { day: 'จันทร์', code: 'ว23101', name: 'เคมี 3', teacher: 'นายชิษณุชา แก้วภักดี', start: '08:30', end: '09:20' },
        { day: 'จันทร์', code: 'ว23101', name: 'เคมี 3', teacher: 'นายชิษณุชา แก้วภักดี', start: '09:20', end: '10:10' },
        { day: 'อังคาร', code: 'ว23102', name: 'เคมี 4', teacher: 'นางสาวกานต์พิชชา เต่าโคกสูง', start: '10:10', end: '11:00' },
        { day: 'พุธ', code: 'ว23101', name: 'เคมี 3', teacher: 'นายชิษณุชา แก้วภักดี', start: '13:00', end: '13:50' },
        { day: 'พฤหัสบดี', code: 'ว23103', name: 'วิทยาศาสตร์เพิ่มเติม', teacher: 'นางสาวกานต์พิชชา เต่าโคกสูง', start: '08:30', end: '10:10' },
        { day: 'ศุกร์', code: 'ว23102', name: 'เคมี 4', teacher: 'นางสาวกานต์พิชชา เต่าโคกสูง', start: '14:00', end: '15:40' }
      ]
    };

    var inv = [
      ['อุปกรณ์แก้ว', 'บีกเกอร์ (Beaker)', '250', 'มิลลิลิตร', 'ตู้ A1', ''],
      ['อุปกรณ์แก้ว', 'หลอดทดลอง (Test tube)', '18x150', 'มิลลิลิตร', 'ตู้ A1', ''],
      ['อุปกรณ์แก้ว', 'ขวดวัตปริมาตร (Volumetric flask)', '100', 'มิลลิลิตร', 'ตู้ A2', daysFromNow(120)],
      ['อุปกรณ์แก้ว', 'ปิเปตต์ (Pipette)', '10', 'มิลลิลิตร', 'ตู้ A2', ''],
      ['อุปกรณ์ทั่วไป', 'กระบอกตวง (Graduated cylinder)', '50', 'มิลลิลิตร', 'ตู้ B1', ''],
      ['อุปกรณ์ทั่วไป', 'ช้อนตักสาร (Spatula)', '15', 'เซนติเมตร', 'ตู้ B2', ''],
      ['สารเคมี', 'กรดไฮโดรคลอริก (HCl)', '0.1', 'โมลาร์', 'ตู้กรด C1', daysFromNow(-14)],
      ['สารเคมี', 'โซเดียมไฮดรอกไซด์ (NaOH)', '0.1', 'โมลาร์', 'ตู้เบส C2', daysFromNow(30)],
      ['สารเคมี', 'คอปเปอร์(II) ซัลเฟต (CuSO<sub>4</sub>)', '0.5', 'โมลาร์', 'ตู้เคมี D1', daysFromNow(240)],
      ['สารเคมี', 'โพแทสเซียมเปอร์แมงกาเนต (KMnO<sub>4</sub>)', '0.02', 'โมลาร์', 'ตู้เคมี D1', daysFromNow(400)],
      ['เครื่องมือวัด', 'เครื่องชั่ง Analytical Balance', '0.0001', 'กรัม', 'ห้องชั่ง E1', ''],
      ['เครื่องมือวัด', 'เทอร์โมมิเตอร์ดิจิทัล', '0–100', 'องศาเซลเซียส', 'ตู้ E2', ''],
      ['ชุดทดลอง', 'ชุดทดลองการไทเทรต', '1', 'ชุด', 'ตู้ F1', ''],
      ['อุปกรณ์แก้ว', 'บิวเรตต์ (Burette)', '50', 'มิลลิลิตร', 'ตู้ A3', '']
    ].map(function (r, i) { return { id: 'INV-' + (i + 1), no: i + 1, category: r[0], name: r[1], size: r[2], unit: r[3], cabinet: r[4], expiry: r[5], qty: [24, 30, 10, 12, 8, 6, 5, 10, 3, 2, 1, 2, 4, 6][i] }; });
    seq.inv = inv.length + 1;

    var tr = [
      {
        id: 'SCI108/2569/0001', borrowedAt: dt(new Date(), 8, 42), useAt: iso(new Date()) + 'T09:00',
        borrower: 'นางสาวปรีญานุช สีหะวงษ์', className: '6/1', phone: '081-234-5678', category: 'สารเคมี',
        items: [{ name: 'โซเดียมไฮดรอกไซด์ (NaOH)', size: '0.1', unit: 'โมลาร์', qty: 2, unitUsed: 'ขวด' }],
        purpose: 'การทดลองไทเทรตกรด-เบส ในรายวิชาเคมี 3', room: 'ห้องปฏิบัติการเคมี 1 (SCI108/1)',
        status: 'อนุมัติการยืม', prep: 'ให้ Lab boy เตรียม', prepStatus: 'เตรียมเสร็จสิ้น', prepNote: 'จัดวางที่โต๊ะ 3 เรียบร้อย',
        labboy: 'นายภาคิน วงศ์ษา', approver: 'นายชิษณุชา แก้วภักดี', passcode: '482913',
        returnAt: '', photos: []
      },
      {
        id: 'SCI108/2569/0002', borrowedAt: dt(new Date(), 10, 15), useAt: iso(new Date()) + 'T13:00',
        borrower: 'นายธนกฤต พรหมมา', className: '5/3', phone: '089-556-1122', category: 'อุปกรณ์แก้ว',
        items: [
          { name: 'บีกเกอร์ (Beaker)', size: '250', unit: 'มิลลิลิตร', qty: 4, unitUsed: 'ชิ้น' },
          { name: 'กระบอกตวง (Graduated cylinder)', size: '50', unit: 'มิลลิลิตร', qty: 2, unitUsed: 'ชิ้น' }
        ],
        purpose: 'เตรียมสารละลายสำหรับโครงงานวิทยาศาสตร์', room: 'ห้องปฏิบัติการเคมี 2 (SCI108/2)',
        status: 'รออนุมัติ', prep: 'เตรียมเอง', prepStatus: '', prepNote: '', labboy: '', approver: '', passcode: '771204',
        returnAt: '', photos: []
      }
    ];
    seq.tr = 3;

    var oven = [
      { id: 'OV-1', name: 'นางสาวกานต์พิชชา เต่าโคกสูง', className: '', phone: '086-771-2345', start: iso(new Date()) + 'T09:00', end: iso(new Date()) + 'T11:30', temp: '105', purpose: 'อบอุปกรณ์แก้วหลังล้างทำความสะอาด', status: 'อนุมัติ', approver: 'นายชิษณุชา แก้วภักดี', at: dt(new Date(), 8, 5) },
      { id: 'OV-2', name: 'นายธนกฤต พรหมมา', className: '5/3', phone: '089-556-1122', start: daysFromNow(1) + 'T13:00', end: daysFromNow(1) + 'T14:00', temp: '60', purpose: 'อบตัวอย่างดินเพื่อวิเคราะห์ความชื้น', status: 'รอพิจารณา', approver: '', at: dt(new Date(), 9, 30) }
    ];

    var room = [
      { id: 'RM-1', at: dt(new Date(), 8, 20), name: 'นางสาวปรีญานุช สีหะวงษ์', className: '6/1', phone: '081-234-5678', date: daysFromNow(1), start: '15:50', end: '17:00', teacher: 'นายชิษณุชา แก้วภักดี', purpose: 'ซ้อมโครงงานวิทยาศาสตร์ก่อนส่งประกวด', doc: '', status: 'อนุมัติ', approver: 'นายชิษณุชา แก้วภักดี' },
      { id: 'RM-2', at: dt(new Date(), 11, 2), name: 'นายธนกฤต พรหมมา', className: '5/3', phone: '089-556-1122', date: daysFromNow(2), start: '16:00', end: '17:30', teacher: 'นางสาวกานต์พิชชา เต่าโคกสูง', purpose: 'ทำแล็บเพิ่มเติม เรื่องอัตราการเกิดปฏิกิริยา', doc: '', status: 'รอพิจารณา', approver: '' }
    ];

    var broken = [
      { id: 'BK-1', reporter: 'นายธนกฤต พรหมมา', className: '5/3', phone: '089-556-1122', category: 'อุปกรณ์แก้ว', itemName: 'บีกเกอร์ (Beaker)', size: '250', unit: 'มิลลิลิตร', cabinet: 'ตู้ A1', expiry: '', report: 'บีกเกอร์แตกร้าวที่ก้นบีกเกอร์ ไม่สามารถใช้งานได้', status: 'รอตรวจสอบ', reviewer: '', at: dt(new Date(), 10, 45) }
    ];

    return {
      users: [
        { username: 'admin', password: '1234', role: 'admin', name: 'นายชิษณุชา แก้วภักดี' },
        { username: 'labboy', password: '1234', role: 'labboy', name: 'นายภาคิน วงศ์ษา' },
        { username: 'teacher', password: '1234', role: 'teacher', name: 'นางสาวกานต์พิชชา เต่าโคกสูง' }
      ],
      meta: meta, inv: inv, tr: tr, oven: oven, room: room, broken: broken, counter: 3,
      session: null
    };
  }

  function roleLabel(r) { return r === 'admin' ? 'ผู้ดูแลระบบ' : r === 'labboy' ? 'Lab Boy' : 'ครูผู้สอน'; }

  function gradeLabel(v) {
    var s = String(v || '').trim();
    if (!s || s.indexOf('มัธยมศึกษา') === 0) return s;
    var m = s.match(/^(?:ม\.?\s*)?(\d{1,2})\s*\/\s*(\d{1,2})$/);
    return m ? 'มัธยมศึกษาปีที่ ' + m[1] + '/' + m[2] : s;
  }

  function overlap(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }

  function findInvByName(name, size) {
    return db.inv.filter(function (i) { return i.name === name && String(i.size) === String(size); })[0];
  }

  function pendingCount() {
    return db.tr.filter(function (t) { return t.status === 'รออนุมัติ'; }).length +
      db.oven.filter(function (o) { return o.status === 'รอพิจารณา'; }).length +
      db.room.filter(function (r) { return r.status === 'รอพิจารณา'; }).length +
      db.broken.filter(function (b) { return b.status === 'รอตรวจสอบ'; }).length;
  }

  var handlers = {
    login: function (p) {
      var role = p.role;
      var u = db.users.filter(function (x) {
        return String(x.username).toLowerCase() === String(p.username || '').trim().toLowerCase() &&
          String(x.password) === String(p.password || '') && x.role === role;
      })[0];
      if (!u) throw new Error('ชื่อผู้ใช้ รหัสผ่าน หรือตำแหน่งไม่ถูกต้อง');
      db.session = { username: u.username, name: u.name, role: u.role };
      return { token: 'demo-token', user: db.session, meta: db.meta, demo: true };
    },
    bootstrap: function () {
      return { user: db.session, meta: db.meta, pending: pendingCount() };
    },
    'inventory.list': function () {
      return { items: db.inv.slice().sort(function (a, b) { return a.no - b.no; }) };
    },
    'inventory.save': function (p) {
      var it = p.item || {};
      if (!it.name) throw new Error('กรุณากรอกชื่ออุปกรณ์/สารเคมี');
      if (it.id) {
        var cur = db.inv.filter(function (x) { return x.id === it.id; })[0];
        if (!cur) throw new Error('ไม่พบรายการ');
        if (it.qty === '' || !(Number(it.qty) >= 0)) throw new Error('กรุณากรอกจำนวน');
        Object.assign(cur, it); cur.name = U.sanitizeChem(it.name); cur.qty = Number(it.qty);
        return { item: cur };
      }
      if (it.qty === '' || !(Number(it.qty) >= 0)) throw new Error('กรุณากรอกจำนวน');
      var rec = {
        id: 'INV-' + seq.inv, no: seq.inv, category: it.category, name: U.sanitizeChem(it.name),
        size: it.size, unit: it.unit, cabinet: it.cabinet, expiry: it.expiry, qty: Number(it.qty)
      };
      seq.inv++; db.inv.push(rec);
      return { item: rec };
    },
    'inventory.delete': function (p) {
      db.inv = db.inv.filter(function (x) { return x.id !== p.id; });
      return { ok: true };
    },
    'borrow.public': function () {
      return { items: db.tr.slice().sort(function (a, b) { return a.borrowedAt < b.borrowedAt ? 1 : -1; }).map(function (t) {
        return {
          id: t.id, borrower: t.borrower, className: t.className, phone: t.phone,
          borrowedAt: t.borrowedAt, useAt: t.useAt, status: t.status,
          prep: t.prep, prepStatus: t.prepStatus, returnAt: t.returnAt,
          purpose: t.purpose, room: t.room, approver: t.approver,
          items: (t.items || []).map(function (i) {
            return { name: i.name, category: i.category, size: i.size, unit: i.unit, qty: i.qty, unitUsed: i.unitUsed };
          })
        };
      }) };
    },
    'oven.public': function () {
      return { items: db.oven.map(function (o) {
        return { id: o.id, name: o.name, className: o.className, phone: o.phone, start: o.start, end: o.end,
          duration: o.duration, temp: o.temp, purpose: o.purpose, status: o.status, approver: o.approver, at: o.at };
      }) };
    },
    'room.public': function () {
      return { items: db.room.map(function (r) {
        return { id: r.id, at: r.at, name: r.name, className: r.className, phone: r.phone, date: r.date, start: r.start,
          end: r.end, teacher: r.teacher, purpose: r.purpose, status: r.status, approver: r.approver };
      }) };
    },
    'borrow.list': function () {
      return { items: db.tr.slice().reverse() };
    },
    'borrow.create': function (p) {
      var d = p.data || {};
      d.className = gradeLabel(d.className);
      if (!d.borrower) throw new Error('กรุณากรอกชื่อผู้ขอยืม');
      if (!d.items || !d.items.length) throw new Error('กรุณาเพิ่มรายการอุปกรณ์/สารเคมี');
      d.items.forEach(function (i) {
        if (!i.name) throw new Error('กรุณาเลือกรายการอุปกรณ์/สารเคมีให้ครบ');
        if (!(Number(i.qty) > 0)) throw new Error('จำนวนที่ยืมต้องมากกว่า 0');
        if (!(i.category || d.category)) throw new Error('กรุณาเลือกประเภทให้ครบทุกรายการ');
      });
      var cats = [];
      d.items.forEach(function (i) { var c = i.category || d.category; if (c && cats.indexOf(c) < 0) cats.push(c); });
      d.category = cats.join(' / ');
      d.categories = cats;
      d.items = d.items.map(function (i) {
        return { category: i.category || d.category, name: i.name, size: i.size,
          unit: i.regUnit || i.unit || '', qty: Number(i.qty), unitUsed: i.unitUsed || i.regUnit || '' };
      });
      var year = new Date().getFullYear() + 543;
      var id = 'SCI108/' + year + '/' + String(db.counter).padStart(4, '0');
      db.counter++;
      var rec = Object.assign({
        id: id, borrowedAt: U.nowISO(), status: 'รออนุมัติ', prepStatus: '', prepNote: '',
        labboy: '', approver: '', returnAt: '', photos: [], passcode: d.passcode || U.genPass(6)
      }, d);
      db.tr.push(rec);
      return { item: rec, id: id, passcode: rec.passcode };
    },
    'borrow.update': function (p) {
      var t = db.tr.filter(function (x) { return x.id === p.id; })[0];
      if (!t) throw new Error('ไม่พบรายการยืม');
      Object.assign(t, p.patch || {});
      if (p.patch && p.patch.status === 'อนุมัติการยืม' && !t.approver) t.approver = db.session ? db.session.name : '';
      return { item: t };
    },
    'borrow.verify': function (p) {
      var t = db.tr.filter(function (x) { return x.id === p.id; })[0];
      if (!t) throw new Error('ไม่พบรายการยืม');
      if (String(p.passcode) !== String(t.passcode)) throw new Error('รหัสผ่านไม่ถูกต้อง');
      return { ok: true };
    },
    'borrow.return': function (p) {
      var t = db.tr.filter(function (x) { return x.id === p.id; })[0];
      if (!t) throw new Error('ไม่พบรายการยืม');
      if (String(p.passcode) !== String(t.passcode)) throw new Error('รหัสผ่านไม่ถูกต้อง');
      t.returnAt = U.nowISO();
      t.photos = (p.photos || []).map(function (x) { return { url: x.preview || ('data:' + (x.mime || 'image/jpeg') + ';base64,' + x.data), name: x.name }; });
      t.status = 'คืนแล้ว';
      return { item: t };
    },
    'broken.list': function () { return { items: db.broken.slice().reverse() }; },
    'broken.public': function () {
      return { items: db.broken.slice().reverse().map(function (b) {
        return { id: b.id, reporter: b.reporter, className: b.className, phone: b.phone, category: b.category,
          itemName: b.itemName, size: b.size, unit: b.unit, qty: b.qty, status: b.status, reviewer: b.reviewer, note: b.note || b.report };
      }) };
    },
    'broken.create': function (p) {
      var d = p.data || {};
      d.className = gradeLabel(d.className);
      if (!d.reporter || !d.itemName) throw new Error('กรุณากรอกข้อมูลให้ครบถ้วน');
      var bq = Number(d.qty === undefined || d.qty === '' ? 1 : d.qty);
      if (!(bq > 0)) throw new Error('จำนวนที่แจ้งต้องมากกว่า 0');
      var bInv = db.inv.filter(function (i) { return i.name === d.itemName && String(i.size) === String(d.size) && i.category === d.category; })[0];
      if (bInv && bInv.qty !== '' && bq > Number(bInv.qty)) throw new Error('จำนวนที่แจ้งมากกว่าจำนวนคงเหลือในทะเบียน (' + bInv.qty + ')');
      var rec = Object.assign({ id: 'BK-' + (db.broken.length + 1), at: U.nowISO(), status: 'รอตรวจสอบ', reviewer: '' }, d, { qty: bq });
      db.broken.push(rec);
      return { item: rec };
    },
    'broken.review': function (p) {
      var b = db.broken.filter(function (x) { return x.id === p.id; })[0];
      if (!b) throw new Error('ไม่พบรายการ');
      if (b.status !== 'รอตรวจสอบ') throw new Error('รายการนี้ได้รับการตรวจสอบแล้ว');
      b.status = p.valid ? 'ตรวจสอบแล้ว ถูกต้อง' : 'ตรวจสอบแล้ว ไม่ถูกต้อง';
      b.reviewer = db.session ? db.session.name : '';
      var res = { item: b, reviewed: true, deducted: 0, remaining: null, notFound: false, qtyUnknown: false };
      if (p.valid) {
        var hit = db.inv.filter(function (i) { return i.name === b.itemName && String(i.size) === String(b.size) && i.category === b.category; })[0];
        var q = b.qty === undefined || b.qty === '' ? 1 : Number(b.qty);
        if (!hit) res.notFound = true;
        else if (hit.qty === '' || hit.qty === undefined) res.qtyUnknown = true;
        else { hit.qty = Math.max(0, Math.round((Number(hit.qty) - q) * 1e6) / 1e6); res.deducted = q; res.remaining = hit.qty; }
      }
      return res;
    },
    'oven.list': function () { return { items: db.oven.slice().reverse() }; },
    'oven.create': function (p) {
      var d = p.data || {};
      if (!d.name) throw new Error('กรุณากรอกชื่อผู้ยืม');
      if (!(d.start < d.end)) throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      var clash = db.oven.filter(function (o) {
        return o.status !== 'ไม่อนุมัติ' && overlap(d.start, d.end, o.start, o.end);
      });
      if (clash.length) throw new Error('ช่วงเวลาซ้ำกับการจองตู้อบที่มีอยู่ (' + clash[0].name + ' ' + U.thaiDateShortTime(clash[0].start) + '–' + U.hm(clash[0].end.slice(11)) + ' น.)');
      d.className = gradeLabel(d.className);
      var rec = Object.assign({ id: 'OV-' + (db.oven.length + 1), at: U.nowISO(), status: 'รอพิจารณา', approver: '' }, d);
      db.oven.push(rec);
      return { item: rec };
    },
    'oven.update': function (p) {
      var o = db.oven.filter(function (x) { return x.id === p.id; })[0];
      if (!o) throw new Error('ไม่พบรายการ');
      o.status = p.status;
      o.approver = p.status === 'รอพิจารณา' ? '' : (db.session ? db.session.name : '');
      return { item: o };
    },
    'room.list': function () { return { items: db.room.slice().reverse() }; },
    'room.timetable': function (p) {
      var d = U.parseISO(p.date);
      if (!d) return { lessons: [], bookings: [] };
      var dayName = U.DAYS[d.getDay()];
      return {
        lessons: db.meta.dataroom.filter(function (l) { return l.day === dayName; }),
        bookings: db.room.filter(function (r) { return r.date === p.date && r.status !== 'ไม่อนุมัติ'; })
          .map(function (r) {
            return { id: db.session ? r.id : '', name: db.session ? r.name : 'มีผู้ขอใช้ห้องแล้ว', start: r.start, end: r.end, status: r.status };
          })
      };
    },
    'room.create': function (p) {
      var d = p.data || {};
      d.className = gradeLabel(d.className);
      if (!d.name) throw new Error('กรุณากรอกชื่อผู้ขอ');
      if (!(d.start < d.end)) throw new Error('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น');
      var dayName = U.DAYS[U.parseISO(d.date).getDay()];
      var lessons = db.meta.dataroom.filter(function (l) { return l.day === dayName && overlap(d.start, d.end, l.start, l.end); });
      if (lessons.length) throw new Error('ช่วงเวลาทับกับตารางเรียน ' + lessons[0].code + ' ' + lessons[0].name + ' (' + lessons[0].start + '–' + lessons[0].end + ' น.)');
      var clash = db.room.filter(function (r) { return r.date === d.date && r.status !== 'ไม่อนุมัติ' && overlap(d.start, d.end, r.start, r.end); });
      if (clash.length) throw new Error('ช่วงเวลาทับกับการขอใช้ห้องที่มีอยู่ (' + clash[0].name + ' ' + clash[0].start + '–' + clash[0].end + ' น.)');
      var rec = Object.assign({ id: 'RM-' + (db.room.length + 1), at: U.nowISO(), status: 'รอพิจารณา', approver: '', doc: '' }, d);
      rec.doc = (p.doc && p.doc.preview) || '';
      db.room.push(rec);
      return { item: rec };
    },
    'room.update': function (p) {
      var r = db.room.filter(function (x) { return x.id === p.id; })[0];
      if (!r) throw new Error('ไม่พบรายการ');
      r.status = p.status;
      r.approver = p.status === 'รอพิจารณา' ? '' : (db.session ? db.session.name : '');
      return { item: r };
    },

    /* ---- public (ไม่ต้องล็อกอิน) ---- */
    'bootstrap.public': function () {
      return {
        guest: true, meta: db.meta, version: '1.0.0',
        inventory: db.inv.map(function (i) {
          return { id: i.id, no: i.no, category: i.category, name: i.name, size: i.size, unit: i.unit, expiry: i.expiry, qty: i.qty };
        })
      };
    },
    'inventory.public': function () {
      return { items: db.inv.map(function (i) {
        return { id: i.id, no: i.no, category: i.category, name: i.name, size: i.size, unit: i.unit, expiry: i.expiry, qty: i.qty };
      }) };
    },
    'borrow.track': function (p) {
      var t = db.tr.filter(function (x) { return x.id === p.id; })[0];
      if (!t) throw new Error('ไม่พบรายการขอยืมนี้');
      if (String(t.passcode) !== String(p.passcode)) throw new Error('รหัสผ่านไม่ถูกต้อง');
      return { item: { id: t.id, borrower: t.borrower, className: t.className, useAt: t.useAt, status: t.status,
        prep: t.prep, prepStatus: t.prepStatus, returnAt: t.returnAt, borrowedAt: t.borrowedAt,
        items: (t.items || []).map(function (i) { return { name: i.name, size: i.size, unit: i.unit, qty: i.qty, unitUsed: i.unitUsed }; }) } };
    },
    'broken.track': function (p) {
      var b = db.broken.filter(function (x) { return x.id === p.id; })[0];
      if (!b) throw new Error('ไม่พบรายการแจ้งชำรุดนี้');
      return { item: { id: b.id, itemName: b.itemName, status: b.status, note: b.report } };
    },
    'oven.track': function (p) {
      var o = db.oven.filter(function (x) { return x.id === p.id; })[0];
      if (!o) throw new Error('ไม่พบคำขอใช้ตู้อบนี้');
      return { item: { id: o.id, status: o.status, start: o.start, end: o.end, temp: o.temp } };
    },
    'oven.busy': function (p) {
      return { date: p.date, busy: db.oven.filter(function (o) {
        return String(o.start).slice(0, 10) === p.date && o.status !== 'ไม่อนุมัติ';
      }).map(function (o) { return { start: String(o.start).slice(11, 16), end: String(o.end).slice(11, 16) }; }) };
    },
    'room.track': function (p) {
      var r = db.room.filter(function (x) { return x.id === p.id; })[0];
      if (!r) throw new Error('ไม่พบคำขอใช้ห้องนี้');
      return { item: { id: r.id, status: r.status, date: r.date, start: r.start, end: r.end } };
    }
  };

  w.Demo = {
    handle: function (action, payload) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try {
            if (!db) db = restore() || seed();
            var h = handlers[action];
            if (!h) return reject(new Error('ไม่รู้จักคำสั่ง: ' + action));
            var data = h(payload || {}) || {};
            data.ok = true;
            save();
            resolve(data);
          } catch (e) { reject(e); }
        }, 220 + Math.random() * 220);
      });
    },
    reset: function () { db = seed(); save(); },
    hasSession: function () { return !!(db && db.session); }
  };
})(window);
