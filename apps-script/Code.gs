/**
 * SCI108 LIMS – Backend API (Google Apps Script)
 * ศูนย์พัฒนาวิทยาศาสตร์ และเทคโนโลยี (เคมี) โรงเรียนภูเขียว สพม.ชัยภูมิ
 *
 * ค่าลับ (ไม่เขียนในโค้ด) ตั้งที่ Project Settings > Script properties:
 *   SS_ID         = ID ของ Google Sheet ฐานข้อมูล
 *   FOLDER_ID     = ID โฟลเดอร์ไดรฟ์เก็บไฟล์
 *   TOKEN_SECRET  = ข้อความสุ่มยาว ๆ (อย่างน้อย 32 ตัวอักษร) ใช้เซ็นโทเคนล็อกอิน
 * หรือรันฟังก์ชัน setupSecrets() ครั้งเดียว (แก้ค่าด้านล่างชั่วคราว) แล้วลบค่าออกจากโค้ด
 */
var TZ = 'Asia/Bangkok';
var LOGO_ID = '1MPYjQEq0OZdhgne1j5JVvFe8M6g8nRWt';
var TOKEN_HOURS = 8;
var DAYS = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
var ST_TX = ['อนุมัติการยืม','คืนแล้ว'];
var ST_PREP = ['ทราบแล้ว','กำลังจัดเตรียม','เตรียมเสร็จสิ้น'];
var ST_APP = ['อนุมัติ','ไม่อนุมัติ','รอพิจารณา'];
var PREP_SELF = 'เตรียมเอง', PREP_LAB = 'ให้ Lab boy เตรียม';
var OK_BROKEN = 'ตรวจสอบ ถูกต้องแล้ว', NO_BROKEN = 'ตรวจสอบแล้ว ไม่ถูกต้อง';

function setupSecrets() {
  PropertiesService.getScriptProperties().setProperties({
    SS_ID: '1Vgrh9dCnUt-O41cuZArJq49HSR_hdCbnJnoFDpy85zE',
    FOLDER_ID: '10TU9JmTxbCVoVSgoo_prkesDTHP3n4bn',
    TOKEN_SECRET: Utilities.getUuid() + Utilities.getUuid()
  });
}

/* ---------- Entry points ---------- */
function doGet() {
  return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">SCI108 LIMS API is running.</p>')
    .setTitle('SCI108 LIMS API')
    .setFaviconUrl('https://lh3.googleusercontent.com/d/' + LOGO_ID);
}

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var fn = ROUTES[req.action];
    if (!fn) throw new Error('ไม่พบคำสั่งที่เรียก');
    var user = null;
    if (req.token) user = verifyToken(req.token);
    var def = fn.def;
    if (def.auth && !user) throw new Error('กรุณาเข้าสู่ระบบ');
    if (def.roles && def.roles.indexOf(user.role) < 0) throw new Error('ไม่มีสิทธิ์ใช้งานส่วนนี้');
    var lock = null;
    if (def.write) { lock = LockService.getScriptLock(); lock.waitLock(25000); }
    try { out = { ok: true, data: fn.run(req, user) }; }
    finally { if (lock) lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

var A_ALL = ['admin', 'labboy', 'teacher'], A_APPROVE = ['admin', 'teacher'];
var ROUTES = {
  login:        { def: {}, run: login },
  config:       { def: {}, run: getConfig },
  dashboard:    { def: {}, run: dashboard },
  inventory:    { def: {}, run: listInventory },
  invAdd:       { def: { auth: 1, write: 1, roles: A_ALL }, run: invAdd },
  invUpdate:    { def: { auth: 1, write: 1, roles: A_ALL }, run: invUpdate },
  invDelete:    { def: { auth: 1, write: 1, roles: A_ALL }, run: invDelete },
  txSubmit:     { def: { write: 1 }, run: txSubmit },
  txReturn:     { def: { write: 1 }, run: txReturn },
  txApprove:    { def: { auth: 1, write: 1, roles: A_APPROVE }, run: txApprove },
  txPrep:       { def: { auth: 1, write: 1, roles: ['labboy'] }, run: txPrep },
  brokenSubmit: { def: { write: 1 }, run: brokenSubmit },
  brokenReview: { def: { auth: 1, write: 1, roles: A_ALL }, run: brokenReview },
  ovenSubmit:   { def: { write: 1 }, run: ovenSubmit },
  ovenStatus:   { def: { auth: 1, write: 1, roles: A_ALL }, run: function (r, u) { return setApproval('oven', 12, r, u); } },
  roomSubmit:   { def: { write: 1 }, run: roomSubmit },
  roomStatus:   { def: { auth: 1, write: 1, roles: A_ALL }, run: function (r, u) { return setApproval('schedules', 12, r, u); } },
  timetable:    { def: {}, run: timetable }
};

/* ---------- Helpers ---------- */
function prop(k) { var v = PropertiesService.getScriptProperties().getProperty(k); if (!v) throw new Error('ยังไม่ได้ตั้งค่า ' + k); return v; }
function ss() { return SpreadsheetApp.openById(prop('SS_ID')); }
function sh(name) { var s = ss().getSheetByName(name); if (!s) throw new Error('ไม่พบแผ่นงาน ' + name); return s; }
function clean(v, max) {
  v = (v === null || v === undefined) ? '' : String(v).trim();
  if (v.length > (max || 500)) v = v.substring(0, max || 500);
  if (/^[=+\-@]/.test(v) && isNaN(Number(v))) v = ' ' + v;
  return v;
}
function bkkYear() { return Number(Utilities.formatDate(new Date(), TZ, 'yyyy')) + 543; }
function nowStr() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/') + bkkYear() + ' ' + Utilities.formatDate(new Date(), TZ, 'HH:mm:ss'); }
function todayParts() { var n = new Date(); return { y: bkkYear(), m: +Utilities.formatDate(n, TZ, 'M'), d: +Utilities.formatDate(n, TZ, 'd') }; }
/** อ่านแผ่นงานเป็นอ็อบเจ็กต์ตามลำดับคอลัมน์ (ใช้ค่าที่แสดงผล) */
function table(name, ncol) {
  var s = sh(name), last = s.getLastRow();
  if (last < 2) return [];
  var v = s.getRange(2, 1, last - 1, ncol).getDisplayValues();
  return v.map(function (r, i) { return { row: i + 2, v: r }; });
}
function appendRow(name, arr) {
  var s = sh(name), row = s.getLastRow() + 1;
  var rg = s.getRange(row, 1, 1, arr.length);
  rg.setNumberFormat('@'); rg.setValues([arr]);
  return row;
}
function setCell(name, row, col, val) { var c = sh(name).getRange(row, col); c.setNumberFormat('@'); c.setValue(val); }
function colList(name, col) {
  var s = sh(name), last = s.getLastRow(); if (last < 2) return [];
  var seen = {}, out = [];
  s.getRange(2, col, last - 1, 1).getDisplayValues().forEach(function (r) { var t = String(r[0]).trim(); if (t && !seen[t]) { seen[t] = 1; out.push(t); } });
  return out;
}
function roleKey(t) {
  t = String(t || '').toLowerCase().replace(/\s+/g, '');
  if (t === 'admin') return 'admin'; if (t === 'labboy') return 'labboy'; if (t === 'teacher') return 'teacher'; return '';
}
function safeEq(a, b) { a = String(a); b = String(b); var d = a.length ^ b.length; for (var i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
function b64u(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function sign(str) { return b64u(Utilities.computeHmacSha256Signature(str, prop('TOKEN_SECRET'))); }
function makeToken(u) {
  var p = b64u(Utilities.newBlob(JSON.stringify({ u: u.username, r: u.role, n: u.name, e: Date.now() + TOKEN_HOURS * 3600000 })).getBytes());
  return p + '.' + sign(p);
}
function verifyToken(t) {
  var parts = String(t).split('.');
  if (parts.length !== 2 || !safeEq(sign(parts[0]), parts[1])) throw new Error('เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่');
  var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  if (p.e < Date.now()) throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  return { username: p.u, role: p.r, name: p.n };
}
function hashPw(no, pw) {
  return 'h1$' + b64u(Utilities.computeHmacSha256Signature(no + '|' + pw, prop('TOKEN_SECRET')));
}
function maskPhone(p) { p = String(p); return p.length >= 4 ? p.substring(0, 3) + '-xxx-' + p.slice(-2) : ''; }
function checkPhone(p) { p = clean(p, 20); if (!/^\d{3}-\d{3}-\d{4}$/.test(p)) throw new Error('เบอร์โทรต้องเป็นรูปแบบ ###-###-####'); return p; }
function checkName(n) { n = clean(n, 150); if (n.length < 4) throw new Error('กรุณากรอกชื่อ-สกุลให้ครบ'); return n; }
function checkGrade(g) { g = clean(g, 60); if (g && !/^ชั้นมัธยมศึกษาปีที่ \d{1,2}\/\d{1,3}$/.test(g)) throw new Error('รูปแบบระดับชั้นไม่ถูกต้อง'); return g; }
function checkDate(s) {
  var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s)); if (!m) throw new Error('รูปแบบวันที่ไม่ถูกต้อง');
  var d = +m[1], mo = +m[2], y = +m[3] - 543, dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1) throw new Error('วันที่ไม่ถูกต้อง');
  return String(s);
}
function checkTime(s) { var m = /^(\d{1,2})[:.](\d{2})/.exec(String(s)); if (!m || +m[1] > 23 || +m[2] > 59) throw new Error('รูปแบบเวลาไม่ถูกต้อง'); return ('0' + m[1]).slice(-2) + ':' + m[2]; }
function toMin(dateBE, time) {
  var d = dateBE.split('/'), t = time.split(':');
  return Date.UTC(+d[2] - 543, +d[1] - 1, +d[0], +t[0], +t[1]) / 60000;
}
function dayName(dateBE) { var d = dateBE.split('/'); return DAYS[new Date(Date.UTC(+d[2] - 543, +d[1] - 1, +d[0])).getUTCDay()]; }
function expired(s) {
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s).trim()); if (!m) return false;
  var y = +m[3]; if (y < 2400) y += 543;
  var t = todayParts();
  return (y * 10000 + (+m[2]) * 100 + (+m[1])) < (t.y * 10000 + t.m * 100 + t.d);
}
function normTime(s) { var m = /(\d{1,2})[:.](\d{2})/.exec(String(s)); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
function must(v, label) { v = clean(v, 2000); if (!v) throw new Error('กรุณากรอก' + label); return v; }
function oneOf(v, list, label) { if (list.indexOf(v) < 0) throw new Error(label + 'ไม่ถูกต้อง'); return v; }

/* ---------- Drive ---------- */
var MIMES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf' };
function saveFile(f, prefix, imagesOnly) {
  if (!f || !f.data) return '';
  var ext = MIMES[f.mime]; if (!ext || (imagesOnly && f.mime === 'application/pdf')) throw new Error('ชนิดไฟล์ไม่รองรับ');
  var bytes = Utilities.base64Decode(f.data);
  if (bytes.length > 8 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 8 MB');
  var name = prefix + '_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd_HHmmss') + '_' + Math.floor(Math.random() * 1000) + '.' + ext;
  var file = DriveApp.getFolderById(prop('FOLDER_ID')).createFile(Utilities.newBlob(bytes, f.mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return f.mime === 'application/pdf' ? 'https://drive.google.com/file/d/' + file.getId() + '/view' : 'https://lh3.googleusercontent.com/d/' + file.getId();
}

/* ---------- Auth / config ---------- */
function login(r) {
  var uname = clean(r.username, 80), pw = String(r.password || ''), role = roleKey(r.role);
  if (!uname || !pw || !role) throw new Error('กรุณากรอกข้อมูลให้ครบ');
  var cache = CacheService.getScriptCache(), key = 'f_' + Utilities.base64EncodeWebSafe(uname).substring(0, 40);
  if (Number(cache.get(key) || 0) >= 5) throw new Error('พยายามเข้าสู่ระบบผิดหลายครั้ง กรุณารอ 10 นาที');
  var rows = table('admin', 4), found = null;
  rows.forEach(function (x) {
    var okU = safeEq(String(x.v[0]).trim(), uname), okP = safeEq(String(x.v[1]), pw), okR = roleKey(x.v[2]) === role;
    if (okU && okP && okR && !found) found = { username: uname, role: role, name: String(x.v[3] || '').trim() || uname };
  });
  if (!found) { cache.put(key, String(Number(cache.get(key) || 0) + 1), 600); throw new Error('ตำแหน่ง ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง'); }
  cache.remove(key);
  return { token: makeToken(found), user: found };
}
function getConfig() { return { types: colList('admin', 8), units: colList('admin', 9), rooms: colList('admin', 7) }; }

/* ---------- Inventory ---------- */
function invObj(x) { return { id: x.v[0], row: x.row, type: x.v[1], name: x.v[2], size: x.v[3], unit: x.v[4], cabinet: x.v[5], expiry: x.v[6], expired: expired(x.v[6]) }; }
function listInventory() { return table('inventory', 7).filter(function (x) { return x.v[2]; }).map(invObj); }
function invArr(r, id) {
  var size = clean(r.size, 30); if (size !== '' && isNaN(Number(size))) throw new Error('ขนาดต้องเป็นตัวเลข');
  var exp = clean(r.expiry, 12); if (exp) checkDate(exp);
  return [id, oneOf(clean(r.type, 100), colList('admin', 8), 'ประเภท'), must(r.name, 'ชื่ออุปกรณ์/สารเคมี'),
    size, oneOf(clean(r.unit, 50), colList('admin', 9), 'หน่วย'), clean(r.cabinet, 100), exp];
}
function nextSeq(rows) { var m = 0; rows.forEach(function (x) { var n = Number(x.v[0]); if (n > m) m = n; }); return m + 1; }
function invAdd(r) { var id = nextSeq(table('inventory', 1)); appendRow('inventory', invArr(r, String(id))); return { id: id }; }
function findRow(name, ncol, id) { var f = table(name, ncol).filter(function (x) { return String(x.v[0]) === String(id); }); if (!f.length) throw new Error('ไม่พบรายการ'); return f[0]; }
function invUpdate(r) {
  var x = findRow('inventory', 7, r.id), a = invArr(r, x.v[0]);
  var rg = sh('inventory').getRange(x.row, 1, 1, 7); rg.setNumberFormat('@'); rg.setValues([a]); return true;
}
function invDelete(r) { sh('inventory').deleteRow(findRow('inventory', 7, r.id).row); return true; }

/* ---------- Transaction ---------- */
function nextTxNo() {
  var y = bkkYear(), pre = 'SCI108/' + y + '/', m = 0;
  table('transaction', 1).forEach(function (x) { if (x.v[0].indexOf(pre) === 0) m = Math.max(m, Number(x.v[0].split('/')[2]) || 0); });
  return pre + ('00' + (m + 1)).slice(-3);
}
function txSubmit(r) {
  var no = nextTxNo(), pw = clean(r.password, 60);
  if (pw.length < 4) throw new Error('รหัสผ่านสำหรับคืนอุปกรณ์ต้องมีอย่างน้อย 4 ตัวอักษร');
  var used = clean(r.usedDate, 12), ut = checkTime(r.usedTime); checkDate(used);
  var inv = {}; table('inventory', 7).forEach(function (x) { inv[x.v[0]] = x.v; });
  if (!Array.isArray(r.items) || !r.items.length || r.items.length > 40) throw new Error('กรุณาเพิ่มรายการอุปกรณ์/สารเคมีอย่างน้อย 1 รายการ');
  var units = colList('admin', 9), H = [], I = [], J = [], K = [], L = [];
  r.items.forEach(function (it) {
    var v = inv[String(it.id)]; if (!v) throw new Error('ไม่พบรายการในทะเบียน');
    var q = Number(it.qty); if (!(q > 0)) throw new Error('จำนวนที่ยืมต้องมากกว่า 0');
    H.push(v[2]); I.push(v[3]); J.push(v[4]); K.push(String(q)); L.push(oneOf(clean(it.unit, 50), units, 'หน่วย'));
  });
  var prep = oneOf(clean(r.prep, 40), [PREP_SELF, PREP_LAB], 'การเตรียม');
  var room = clean(r.room, 100); if (room) oneOf(room, colList('admin', 7), 'ห้อง');
  appendRow('transaction', [no, nowStr(), used + ' ' + ut, checkName(r.borrower), checkGrade(r.grade), checkPhone(r.phone),
    oneOf(clean(r.type, 100), colList('admin', 8), 'ประเภท'), H.join('\n'), I.join('\n'), J.join('\n'), K.join('\n'), L.join('\n'),
    must(r.purpose, 'วัตถุประสงค์'), room, '', '', '', prep, '', '', '', '', hashPw(no, pw)]);
  return { no: no, count: H.length };
}
function findTx(no) { var f = table('transaction', 23).filter(function (x) { return x.v[0] === String(no); }); if (!f.length) throw new Error('ไม่พบเลขที่รายการ'); return f[0]; }
function txReturn(r) {
  var x = findTx(r.no), cache = CacheService.getScriptCache(), key = 'p_' + x.v[0];
  if (Number(cache.get(key) || 0) >= 5) throw new Error('กรอกรหัสผิดหลายครั้ง กรุณารอ 10 นาที');
  if (!safeEq(x.v[22], hashPw(x.v[0], String(r.password || '')))) { cache.put(key, String(Number(cache.get(key) || 0) + 1), 600); throw new Error('รหัสผ่านของรายการนี้ไม่ถูกต้อง'); }
  var files = (r.files || []).slice(0, 5); if (!files.length) throw new Error('กรุณาแนบรูปภาพอย่างน้อย 1 รูป');
  var links = files.map(function (f) { return saveFile(f, 'return_' + x.v[0].replace(/\//g, '-'), true); });
  var old = x.v[15] ? x.v[15].split('\n') : [];
  setCell('transaction', x.row, 15, nowStr()); setCell('transaction', x.row, 16, old.concat(links).slice(0, 5).join('\n'));
  return { links: links };
}
function txApprove(r, u) {
  var x = findTx(r.no); setCell('transaction', x.row, 17, oneOf(r.status, ST_TX, 'สถานะ')); setCell('transaction', x.row, 22, u.name); return true;
}
function txPrep(r, u) {
  var x = findTx(r.no); if (x.v[17] !== PREP_LAB) throw new Error('รายการนี้ไม่ได้ขอให้ Lab boy เตรียม');
  setCell('transaction', x.row, 19, oneOf(r.prepStatus, ST_PREP, 'สถานะการเตรียม'));
  setCell('transaction', x.row, 20, clean(r.note, 1000));
  if (!x.v[20]) setCell('transaction', x.row, 21, u.name);
  return true;
}

/* ---------- Broken ---------- */
function brokenSubmit(r) {
  var x = findRow('inventory', 7, r.invId), v = x.v;
  appendRow('broken', [checkName(r.reporter), checkGrade(r.grade), checkPhone(r.phone), v[1], v[2], v[3], v[4], v[5], v[6], '', '', nowStr(), v[0]]);
  return true;
}
function brokenReview(r, u) {
  var rows = table('broken', 13).filter(function (x) { return x.row === Number(r.row); });
  if (!rows.length) throw new Error('ไม่พบรายการ'); var b = rows[0];
  if (b.v[9]) throw new Error('รายการนี้ถูกตรวจสอบแล้ว');
  if (r.ok) {
    var inv = table('inventory', 7).filter(function (x) { return x.v[0] === b.v[12] && x.v[2] === b.v[4]; });
    if (inv.length) sh('inventory').deleteRow(inv[0].row);
    setCell('broken', b.row, 10, OK_BROKEN);
  } else setCell('broken', b.row, 10, NO_BROKEN);
  setCell('broken', b.row, 11, u.name); return true;
}

/* ---------- Oven / Room ---------- */
function overlap(a1, a2, b1, b2) { return a1 < b2 && b1 < a2; }
function ovenSubmit(r) {
  var d1 = checkDate(r.startDate), t1 = checkTime(r.startTime), d2 = checkDate(r.endDate), t2 = checkTime(r.endTime);
  var s = toMin(d1, t1), e = toMin(d2, t2); if (e <= s) throw new Error('เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น');
  var temp = Number(r.temp); if (isNaN(temp) || r.temp === '') throw new Error('กรุณากรอกอุณหภูมิเป็นตัวเลข');
  table('oven', 13).forEach(function (x) {
    if (x.v[10] === 'ไม่อนุมัติ' || !x.v[3]) return;
    try { if (overlap(s, e, toMin(x.v[3], normTime(x.v[4])), toMin(x.v[5], normTime(x.v[6])))) throw new Error('OVERLAP'); }
    catch (er) { if (er.message === 'OVERLAP') throw new Error('ช่วงเวลานี้มีผู้ใช้ตู้อบแล้ว (' + x.v[3] + ' ' + x.v[4] + ' – ' + x.v[5] + ' ' + x.v[6] + ') ระบบยกเลิกการลงทะเบียนของท่านอัตโนมัติ'); }
  });
  var mins = e - s, txt = (mins >= 1440 ? Math.floor(mins / 1440) + ' วัน ' : '') + Math.floor(mins % 1440 / 60) + ' ชั่วโมง ' + (mins % 60) + ' นาที';
  appendRow('oven', [checkName(r.borrower), checkGrade(r.grade), checkPhone(r.phone), d1, t1, d2, t2, txt, temp + ' °C', must(r.purpose, 'วัตถุประสงค์'), 'รอพิจารณา', '', nowStr()]);
  return { total: txt };
}
function timetable() { return table('dataroom', 6).filter(function (x) { return x.v[0]; }).map(function (x) { return x.v.map(String); }); }
function roomSubmit(r) {
  var date = checkDate(r.date), t1 = checkTime(r.startTime), t2 = checkTime(r.endTime), s = toMin(date, t1), e = toMin(date, t2);
  if (e <= s) throw new Error('เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น');
  var dn = dayName(date), a = t1, b = t2;
  timetable().forEach(function (x) {
    if (String(x[0]).indexOf(dn) < 0) return;
    var cs = normTime(x[4]), ce = normTime(x[5]);
    if (cs && ce && a < ce && cs < b) throw new Error('ทับซ้อนกับตารางเรียน วัน' + dn + ' ' + cs + '–' + ce + ' ' + x[2] + ' (' + x[3] + ') ระบบยกเลิกการลงทะเบียนของท่านอัตโนมัติ');
  });
  table('schedules', 12).forEach(function (x) {
    if (x.v[4] !== date || x.v[10] === 'ไม่อนุมัติ') return;
    if (a < normTime(x.v[6]) && normTime(x.v[5]) < b) throw new Error('ช่วงเวลานี้มีผู้ขอใช้ห้องแล้ว (' + x.v[5] + '–' + x.v[6] + ') ระบบยกเลิกการลงทะเบียนของท่านอัตโนมัติ');
  });
  var link = r.file && r.file.data ? saveFile(r.file, 'memo', false) : '';
  appendRow('schedules', [nowStr(), checkName(r.requester), checkGrade(r.grade), checkPhone(r.phone), date, t1, t2,
    checkName(r.supervisor), must(r.purpose, 'วัตถุประสงค์'), link, 'รอพิจารณา', '']);
  return true;
}
function setApproval(sheet, col, r, u) {
  var n = Number(r.row), s = sh(sheet); if (!(n >= 2 && n <= s.getLastRow())) throw new Error('ไม่พบรายการ');
  setCell(sheet, n, col - 1, oneOf(r.status, ST_APP, 'สถานะ')); setCell(sheet, n, col, u.name); return true;
}

/* ---------- Dashboard / lists ---------- */
function dashboard(r, u) {
  var auth = !!u, ph = function (p) { return auth ? p : maskPhone(p); };
  var tx = table('transaction', 23).map(function (x) { var v = x.v; return { row: x.row, no: v[0], at: v[1], used: v[2], by: v[3], grade: v[4], phone: ph(v[5]), type: v[6],
    items: v[7].split('\n').map(function (n, i) { return { name: n, size: v[8].split('\n')[i] || '', unit: v[9].split('\n')[i] || '', qty: v[10].split('\n')[i] || '', qunit: v[11].split('\n')[i] || '' }; }),
    purpose: v[12], room: v[13], returnedAt: v[14], images: v[15] ? v[15].split('\n') : [], status: v[16], prep: v[17], prepStatus: v[18], note: v[19], labboy: v[20], approver: v[21] }; }).reverse();
  var br = table('broken', 13).map(function (x) { var v = x.v; return { row: x.row, by: v[0], grade: v[1], phone: ph(v[2]), type: v[3], name: v[4], size: v[5], unit: v[6], cabinet: v[7], expiry: v[8], status: v[9], reviewer: v[10], at: v[11] }; }).reverse();
  var ov = table('oven', 13).map(function (x) { var v = x.v; return { row: x.row, by: v[0], grade: v[1], phone: ph(v[2]), d1: v[3], t1: v[4], d2: v[5], t2: v[6], total: v[7], temp: v[8], purpose: v[9], status: v[10], approver: v[11], at: v[12] }; }).reverse();
  var rm = table('schedules', 12).map(function (x) { var v = x.v; return { row: x.row, at: v[0], by: v[1], grade: v[2], phone: ph(v[3]), date: v[4], t1: v[5], t2: v[6], supervisor: v[7], purpose: v[8], file: v[9], status: v[10], approver: v[11] }; }).reverse();
  var inv = listInventory();
  return {
    stats: { items: inv.length, expired: inv.filter(function (i) { return i.expired; }).length,
      txOpen: tx.filter(function (t) { return t.status !== 'คืนแล้ว'; }).length,
      pending: tx.filter(function (t) { return !t.status; }).length + ov.filter(function (o) { return o.status === 'รอพิจารณา'; }).length + rm.filter(function (o) { return o.status === 'รอพิจารณา'; }).length + br.filter(function (b) { return !b.status; }).length },
    tx: tx.slice(0, 300), broken: br.slice(0, 300), oven: ov.slice(0, 300), rooms: rm.slice(0, 300)
  };
}
