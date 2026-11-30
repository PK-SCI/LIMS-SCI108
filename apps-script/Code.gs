/**
 * =====================================================================
 *  SCI108 — ระบบบริหารห้องปฏิบัติการเคมี (กลาง)
 *  ศูนย์พัฒนาวิทยาศาสตร์ และเทคโนโลยี (เคมี) โรงเรียนภูเขียว สพม.ชัยภูมิ
 * ---------------------------------------------------------------------
 *  Google Apps Script Web App API + Google Sheets เป็นฐานข้อมูล
 *  v1.0.0
 *
 *  ★ ความปลอดภัย
 *    - ไม่มี ID ของ Spreadsheet / โฟลเดอร์ Drive ในไฟล์นี้
 *      เก็บใน Script Properties: SHEET_ID, DRIVE_FOLDER_ID, SECRET_KEY
 *    - ทุกคำขอ (ยกเว้น login/ping) ต้องมี token ที่ลงนามด้วย HMAC-SHA256
 *    - ตรวจสิทธิ์ตามตำแหน่ง (admin / labboy / teacher) ทุกครั้งที่เรียก
 *
 *  ★ วิธีติดตั้ง  → ดู README.md (หัวข้อ "ติดตั้ง Apps Script")
 * =====================================================================
 */

var VERSION = '1.0.0';
var TZ = 'Asia/Bangkok';
var FAVICON = 'https://lh3.googleusercontent.com/d/1MPYjQEq0OZdhgne1j5JVvFe8M6g8nRWt';
var TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 ชั่วโมง

var SH = {
  ADMIN: 'admin',
  INVENTORY: 'inventory',
  TRANSACTION: 'transaction',
  BROKEN: 'broken',
  OVEN: 'oven',
  SCHEDULES: 'schedules',
  DATAROOM: 'dataroom'
};

var HEADERS = {
  inventory: ['ลำดับที่', 'ประเภท', 'ชื่ออุปกรณ์/สารเคมี', 'ขนาด', 'หน่วย', 'ตู้ที่เก็บ', 'วันหมดอายุ', 'แก้ไขล่าสุด', 'ผู้บันทึก'],
  transaction: ['เลขที่', 'วันที่ยืม', 'วันที่ใช้งาน', 'ผู้ขอยืม', 'ระดับชั้น', 'เบอร์โทรติดต่อ', 'ประเภท',
    'ชื่ออุปกรณ์/สารเคมี', 'ขนาด', 'หน่วย(ทะเบียน)', 'จำนวนที่ยืม', 'หน่วย', 'วัตถุประสงค์การใช้', 'ห้องที่ใช้',
    'วันที่คืน', 'ภาพประกอบการคืน', 'สถานะ', 'การเตรียม', 'สถานะการเตรียม (Lab boy)', 'หมายเหตุ',
    'ชื่อ Lab boy ผู้เตรียม', 'ผู้อนุมัติ และตรวจสอบการยืม', 'สร้างรหัสผ่าน'],
  broken: ['ผู้แจ้ง', 'ระดับชั้น', 'เบอร์โทร', 'ประเภท', 'ชื่ออุปกรณ์/สารเคมี', 'ขนาด', 'หน่วย', 'ตู้ที่เก็บ',
    'วันหมดอายุ', 'สถานะ', 'ผู้ตรวจสอบ', 'รายละเอียด/อาการ'],
  oven: ['ชื่อผู้ยืม', 'ระดับชั้น', 'เบอร์โทรติดต่อ', 'วันที่เริ่มใช้', 'เวลาที่เริ่มใช้', 'วันที่สิ้นสุดการใช้',
    'เวลาที่สิ้นสุดการใช้', 'รวมเวลาอบ', 'อุณหภูมิที่อบ (°C)', 'วัตถุประสงค์การใช้', 'สถานะ', 'ผู้อนุมัติ', 'ขอเมื่อ'],
  schedules: ['วันที่บันทึก', 'ชื่อผู้ขอ', 'ระดับชั้น', 'เบอร์โทร', 'วันที่ขอใช้', 'เวลาเริ่มต้น', 'เวลาสิ้นสุด',
    'ครูผู้ควบคุม', 'วัตถุประสงค์การใช้งาน', 'เอกสารบันทึกข้อความ', 'สถานะ', 'ผู้อนุมัติ'],
  dataroom: ['วัน', 'รหัสวิชา', 'ชื่อรายวิชา', 'ครูผู้สอน', 'เวลาเริ่มต้น', 'เวลาสิ้นสุด']
};

/* =====================================================================
   ENTRY POINTS
   ===================================================================== */
/* ---------------------------------------------------------------------
   ส่งผลลัพธ์กลับเป็น JSON (ต้องมีฟังก์ชันนี้ ไม่อย่างนั้นจะขึ้น
   ReferenceError: out is not defined)
   --------------------------------------------------------------------- */
function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'ping' || !p.action) {
    return out({ ok: true, system: 'SCI108 API', version: VERSION });
  }
  return out({ ok: false, error: 'โปรดใช้ POST สำหรับคำสั่งนี้', code: 'method_not_allowed' });
}

function doPost(e) {
  try {
    var body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
    catch (x) { return out({ ok: false, error: 'รูปแบบคำขอไม่ถูกต้อง', code: 'bad_request' }); }

    var action = String(body.action || '');
    var payload = body.payload || {};

    if (action === 'ping') return out({ ok: true, system: 'SCI108 API', version: VERSION });
    if (action === 'login') return out(extend(login(payload), true));

    // คำสั่งที่เปิดให้ผู้ใช้ทั่วไป (ไม่ต้องล็อกอิน) — ต้องจำกัดข้อมูลที่ส่งกลับ
    var user = PUBLIC_ACTIONS[action] ? null : auth(body.token);
    var fn = ACTIONS[action];
    if (!fn) throw fail('ไม่รู้จักคำสั่ง: ' + action, 'unknown_action');

    var res = fn(payload, user) || {};
    res.ok = true;
    return out(res);
  } catch (err) {
    return out({ ok: false, error: (err && err.message) || 'เกิดข้อผิดพลาด', code: (err && err.code) || 'error' });
  }
}

function extend(o) { o.ok = true; return o; }

/* =====================================================================
   CONFIG / SHEETS
   ===================================================================== */
function prop(key, required) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  if (required && !v) {
    throw fail('ยังไม่ได้ตั้งค่า Script Property: ' + key + ' (โปรดอ่าน README)', 'config');
  }
  return v;
}

var _ss = null;
function ss() {
  if (!_ss) _ss = SpreadsheetApp.openById(prop('SHEET_ID', true));
  return _ss;
}

function secret() {
  var s = PropertiesService.getScriptProperties().getProperty('SECRET_KEY');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    PropertiesService.getScriptProperties().setProperty('SECRET_KEY', s);
  }
  return s;
}

function sheetOf(name, headers) {
  var s = ss().getSheetByName(name);
  if (!s) {
    s = ss().insertSheet(name);
    if (headers) {
      s.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      s.setFrozenRows(1);
    }
  } else if (headers && s.getLastRow() === 0) {
    s.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

function readRows(name) {
  var s = ss().getSheetByName(name);
  if (!s) return [];
  var v = s.getDataRange().getValues();
  return v.length > 1 ? v.slice(1) : [];
}

function blankRow(n) {
  var r = [];
  for (var i = 0; i < n; i++) r.push('');
  return r;
}

/* =====================================================================
   NORMALISERS
   ===================================================================== */
function pad2(n) { return ('0' + n).slice(-2); }

function fmtDate(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function fmtDateTime(d) {
  return fmtDate(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function nowISO() { return fmtDateTime(new Date()); }
function todayISO() { return fmtDate(new Date()); }

function toISO(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return fmtDate(v);
  if (typeof v === 'number') {
    var d = new Date(Math.round((v - 25569) * 86400000));
    return fmtDate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  var s = String(v).trim();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  // dd/mm/yyyy (ค.ศ. หรือ พ.ศ.)
  m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/);
  if (m) {
    var y = Number(m[3]);
    if (y > 2400) y -= 543;
    return y + '-' + pad2(m[2]) + '-' + pad2(m[1]);
  }
  return s;
}

var THAI_MONTHS = { 'ม.ค.': 1, 'ก.พ.': 2, 'มี.ค.': 3, 'เม.ย.': 4, 'พ.ค.': 5, 'มิ.ย.': 6,
  'ก.ค.': 7, 'ส.ค.': 8, 'ก.ย.': 9, 'ต.ค.': 10, 'พ.ย.': 11, 'ธ.ค.': 12,
  'มกราคม': 1, 'กุมภาพันธ์': 2, 'มีนาคม': 3, 'เมษายน': 4, 'พฤษภาคม': 5, 'มิถุนายน': 6,
  'กรกฎาคม': 7, 'สิงหาคม': 8, 'กันยายน': 9, 'ตุลาคม': 10, 'พฤศจิกายน': 11, 'ธันวาคม': 12 };

function toISODateTimeLoose(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return toISODateTime(v, v);
  var s = String(v).trim().replace(/\s+/g, ' ');
  var d = '', mn = '', y = '';
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) { y = m[1]; mn = m[2]; d = m[3]; }
  if (!y) {
    m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/);
    if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) { d = m[1]; mn = m[2]; y = m[3]; }
  }
  if (!y) {
    m = s.match(/(\d{1,2})\s*([\u0E00-\u0E7F.]+)\s*(\d{4})/);
    if (m && THAI_MONTHS[m[2]]) { d = m[1]; mn = THAI_MONTHS[m[2]]; y = m[3]; }
  }
  if (!y) return '';
  var yr = Number(y);
  if (yr > 2400) yr -= 543;
  var t = s.match(/(\d{1,2}):(\d{2})/);
  return yr + '-' + pad2(mn) + '-' + pad2(d) + (t ? 'T' + pad2(t[1]) + ':' + t[2] : '');
}

function toISODateTime(dateV, timeV) {
  var d = toISO(dateV);
  if (!d) return '';
  var t = toTime(timeV);
  return t ? d + 'T' + t : d;
}

function toTime(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return pad2(v.getHours()) + ':' + pad2(v.getMinutes());
  if (typeof v === 'number') {
    var total = Math.round(v * 24 * 60);
    return pad2(Math.floor(total / 60) % 24) + ':' + pad2(total % 60);
  }
  var txt = String(v).trim();
  var m = txt.match(/T(\d{1,2}):(\d{2})/) || txt.match(/^(\d{1,2}):(\d{2})/);
  return m ? pad2(Number(m[1])) + ':' + m[2] : txt;
}

function str(v) { return v === null || v === undefined ? '' : String(v).trim(); }
function num(v) {
  if (v === '' || v === null || v === undefined) return '';
  var n = Number(v);
  return isFinite(n) ? n : str(v);
}

function normDay(v) {
  var s = str(v).replace(/^วัน/, '').trim();
  return s;
}
function dayNameOf(dateISO) {
  var d = parseISO(dateISO);
  if (!d) return '';
  return ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][d.getDay()];
}
function parseISO(v) {
  var s = str(v);
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0));
}
function minutesOfDay(hhmm) {
  var m = str(hhmm).match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}
function durationText(mins) {
  var m = Math.max(0, Math.round(mins || 0));
  var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  var out = [];
  if (d) out.push(d + ' วัน');
  if (h) out.push(h + ' ชม.');
  if (mm || !out.length) out.push(mm + ' นาที');
  return out.join(' ');
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cleanName(html) {
  var s = String(html || '');
  s = s.replace(/<\s*(script|style|iframe|object|embed|img|a|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  s = s.replace(/<\s*(?!\/?\s*(sub|sup|b|i|br)\b)[^>]*>/gi, '');
  s = s.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return s.trim().slice(0, 400);
}
function plain(html) {
  return String(html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
}

/* =====================================================================
   AUTH
   ===================================================================== */
function fail(msg, code) {
  var e = new Error(msg);
  e.code = code || 'error';
  return e;
}

function sign(data) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(data, secret())
  );
}

function makeToken(user) {
  var payload = {
    u: user.username,
    r: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
    n: Utilities.getUuid().slice(0, 8)
  };
  var body = Utilities.base64EncodeWebSafe(
    Utilities.newBlob(JSON.stringify(payload)).getBytes()
  );
  return body + '.' + sign(body);
}

function auth(token) {
  if (!token) throw fail('กรุณาเข้าสู่ระบบ', 'unauthorized');
  var parts = String(token).split('.');
  if (parts.length !== 2) throw fail('เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่', 'unauthorized');
  if (sign(parts[0]) !== parts[1]) throw fail('เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่', 'unauthorized');

  var payload;
  try {
    payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  } catch (e) {
    throw fail('เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่', 'unauthorized');
  }
  if (!payload || !payload.exp || payload.exp < Date.now()) {
    throw fail('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่', 'expired');
  }
  var user = findUser(payload.u);
  if (!user || user.role !== payload.r) {
    throw fail('บัญชีนี้ถูกเปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่', 'unauthorized');
  }
  return user;
}

function normRole(v) {
  var s = str(v).toLowerCase();
  if (s.indexOf('admin') >= 0 || s.indexOf('ผู้ดูแล') >= 0) return 'admin';
  if (s.indexOf('lab') >= 0 || s.indexOf('แล็บ') >= 0 || s.indexOf('แลบบอย') >= 0) return 'labboy';
  if (s.indexOf('teacher') >= 0 || s.indexOf('ครู') >= 0) return 'teacher';
  return s;
}

function adminUsers() {
  var rows = readRows(SH.ADMIN);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var username = str(r[0]);
    if (!username) continue;
    out.push({
      row: i + 2,
      username: username,
      password: str(r[1]),
      role: normRole(r[2]),
      name: str(r[3]) || username,
      roleRaw: str(r[2])
    });
  }
  return out;
}

function findUser(username) {
  var list = adminUsers();
  var u = str(username).toLowerCase();
  for (var i = 0; i < list.length; i++) {
    if (list[i].username.toLowerCase() === u) return list[i];
  }
  return null;
}

function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function rateLimit(username) {
  var cache = CacheService.getScriptCache();
  var key = 'lg:' + String(username).toLowerCase();
  var v = Number(cache.get(key) || 0);
  if (v >= 5) throw fail('ลองเข้าสู่ระบบผิดหลายครั้ง กรุณารอ 5 นาที', 'rate_limited');
  cache.put(key, String(v + 1), 300);
}

function login(p) {
  var role = normRole(p.role);
  var username = str(p.username);
  var password = String(p.password === undefined ? '' : p.password);

  if (!username || !password) throw fail('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน', 'validation');

  rateLimit(username);

  var users = adminUsers();
  var u = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].username.toLowerCase() === username.toLowerCase()) { u = users[i]; break; }
  }
  if (!u || !safeEqual(u.password, password) || u.role !== role) {
    throw fail('ชื่อผู้ใช้ รหัสผ่าน หรือตำแหน่งไม่ถูกต้อง', 'auth_failed');
  }

  CacheService.getScriptCache().remove('lg:' + username.toLowerCase());
  var user = { username: u.username, name: u.name, role: u.role, roleRaw: u.roleRaw };
  return {
    token: makeToken(user),
    user: user,
    meta: metaAll(),
    pending: pendingCount(),
    system: 'SCI108 API',
    version: VERSION
  };
}

/* =====================================================================
   META
   ===================================================================== */
function uniq(list) {
  var seen = {}, out = [];
  for (var i = 0; i < list.length; i++) {
    var v = str(list[i]);
    if (v && !seen[v]) { seen[v] = 1; out.push(v); }
  }
  return out;
}

function metaAll() {
  var s = ss().getSheetByName(SH.ADMIN);
  var rooms = [], cats = [], units = [];
  if (s) {
    var last = s.getLastRow();
    if (last >= 2) {
      var g = s.getRange(2, 7, last - 1, 3).getValues(); // G,H,I
      var r = [], c = [], u = [];
      for (var i = 0; i < g.length; i++) {
        r.push(g[i][0]); c.push(g[i][1]); u.push(g[i][2]);
      }
      rooms = uniq(r); cats = uniq(c); units = uniq(u);
    }
  }
  return { categories: cats, units: units, rooms: rooms };
}

function pendingCount() {
  var n = 0, i;
  var t = readRows(SH.TRANSACTION);
  for (i = 0; i < t.length; i++) if (str(t[i][16]) === 'รออนุมัติ') n++;
  var o = readRows(SH.OVEN);
  for (i = 0; i < o.length; i++) if (str(o[i][10]) === 'รอพิจารณา') n++;
  var s = readRows(SH.SCHEDULES);
  for (i = 0; i < s.length; i++) if (str(s[i][10]) === 'รอพิจารณา') n++;
  var b = readRows(SH.BROKEN);
  for (i = 0; i < b.length; i++) if (str(b[i][9]) === 'รอตรวจสอบ') n++;
  return n;
}

function publicUser(u) {
  return { username: u.username, name: u.name, role: u.role, roleRaw: u.roleRaw };
}

function requireRole(user, roles) {
  if (roles.indexOf(user.role) < 0) throw fail('คุณไม่มีสิทธิ์ดำเนินการนี้', 'forbidden');
}

/* =====================================================================
   INVENTORY
   ===================================================================== */
function inventoryList() {
  var rows = readRows(SH.INVENTORY);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str(r[2])) continue;
    out.push({
      id: str(r[0]) || String(i + 2),
      no: str(r[0]) || (i + 1),
      category: str(r[1]),
      name: str(r[2]),
      size: num(r[3]),
      unit: str(r[4]),
      cabinet: str(r[5]),
      expiry: toISO(r[6])
    });
  }
  out.sort(function (a, b) {
    var na = parseFloat(a.no), nb = parseFloat(b.no);
    if (isFinite(na) && isFinite(nb)) return na - nb;
    return String(a.no).localeCompare(String(b.no));
  });
  return { items: out };
}

function inventorySave(p, user) {
  requireRole(user, ['admin', 'labboy', 'teacher']);
  var it = p.item || {};
  var name = cleanName(it.name);
  if (!name || !plain(name)) throw fail('กรุณากรอกชื่ออุปกรณ์/สารเคมี', 'validation');
  if (!str(it.category)) throw fail('กรุณาเลือกประเภท', 'validation');
  if (!str(it.unit)) throw fail('กรุณาเลือกหน่วย', 'validation');

  var s = sheetOf(SH.INVENTORY, HEADERS.inventory);
  var rows = s.getDataRange().getValues();
  var stamp = nowISO();
  var id = str(it.id);

  if (id) {
    for (var i = 1; i < rows.length; i++) {
      if (str(rows[i][0]) === id) {
        s.getRange(i + 1, 2, 1, 7).setValues([[
          str(it.category), name, it.size === '' ? '' : num(it.size), str(it.unit),
          str(it.cabinet), it.expiry ? toISO(it.expiry) : '', stamp
        ]]);
        s.getRange(i + 1, 9).setValue(user.name);
        return { item: { id: id } };
      }
    }
    throw fail('ไม่พบรายการที่ต้องการแก้ไข', 'not_found');
  }

  var maxNo = 0;
  for (var j = 1; j < rows.length; j++) {
    var n = Number(rows[j][0]);
    if (isFinite(n) && n > maxNo) maxNo = n;
  }
  var no = maxNo + 1;
  s.appendRow([no, str(it.category), name, it.size === '' ? '' : num(it.size), str(it.unit),
    str(it.cabinet), it.expiry ? toISO(it.expiry) : '', stamp, user.name]);
  return { item: { id: String(no), no: no } };
}

function inventoryDelete(p, user) {
  requireRole(user, ['admin']);
  var s = sheetOf(SH.INVENTORY, HEADERS.inventory);
  var rows = s.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (str(rows[i][0]) === str(p.id)) {
      s.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  throw fail('ไม่พบรายการ', 'not_found');
}

function findInventoryItem(name, size) {
  var rows = readRows(SH.INVENTORY);
  for (var i = 0; i < rows.length; i++) {
    if (str(rows[i][2]) === str(name) && String(num(rows[i][3])) === String(num(size))) {
      return { row: i + 2, data: rows[i] };
    }
  }
  return null;
}

/* =====================================================================
   TRANSACTION (ขอยืม / คืน)
   ===================================================================== */
function nextBorrowId() {
  var rows = readRows(SH.TRANSACTION);
  var year = new Date().getFullYear() + 543;
  var prefix = 'SCI108/' + year + '/';
  var max = 0;
  for (var i = 0; i < rows.length; i++) {
    var id = str(rows[i][0]);
    if (id.indexOf(prefix) === 0) {
      var n = parseInt(id.slice(prefix.length), 10);
      if (isFinite(n) && n > max) max = n;
    }
  }
  return prefix + ('000' + (max + 1)).slice(-4);
}

function transactionList() {
  var rows = readRows(SH.TRANSACTION);
  var map = {}, order = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var id = str(r[0]);
    if (!id) continue;
    if (!map[id]) {
      order.push(id);
      map[id] = {
        id: id,
        borrowedAt: toISODateTime(r[1], r[1]) || toISO(r[1]),
        useAt: toISODateTime(r[2], r[2]),
        borrower: str(r[3]),
        className: str(r[4]),
        phone: str(r[5]),
        category: str(r[6]),
        categories: [],
        items: [],
        purpose: str(r[12]),
        room: str(r[13]),
        returnAt: toISODateTime(r[14], r[14]),
        photos: str(r[15]) ? str(r[15]).split(/[\n,]+/).filter(function (x) { return x; }) : [],
        status: str(r[16]),
        prep: str(r[17]),
        prepStatus: str(r[18]),
        prepNote: str(r[19]),
        labboy: str(r[20]),
        approver: str(r[21]),
        passcode: str(r[22]),
        rowIndex: i + 2
      };
    }
    var name = str(r[7]);
    if (name) {
      map[id].items.push({
        name: name, size: num(r[8]), unit: str(r[9]), qty: num(r[10]), unitUsed: str(r[11]),
        category: str(r[6])
      });
    }
    var cat = str(r[6]);
    if (cat && map[id].categories.indexOf(cat) < 0) map[id].categories.push(cat);
  }
  var out = order.map(function (k) {
    if (map[k].categories.length > 1) map[k].category = map[k].categories.join(' / ');
    else if (map[k].categories.length === 1) map[k].category = map[k].categories[0];
    return map[k];
  });
  out.sort(function (a, b) { return a.borrowedAt < b.borrowedAt ? 1 : -1; });
  return { items: out };
}

function transactionFind(id) {
  var rows = readRows(SH.TRANSACTION);
  var idx = [];
  for (var i = 0; i < rows.length; i++) if (str(rows[i][0]) === str(id)) idx.push(i + 2);
  return idx;
}

function borrowCreate(p, user) {
  var d = p.data || {};
  var items = d.items || [];
  if (!str(d.borrower)) throw fail('กรุณากรอกชื่อผู้ขอยืม', 'validation');
  if (!items.length) throw fail('กรุณาเพิ่มรายการอุปกรณ์/สารเคมี', 'validation');

  if (str(d.phone) && !/^\d{3}-\d{3}-\d{4}$/.test(str(d.phone))) {
    throw fail('เบอร์โทรต้องอยู่ในรูปแบบ 0XX-XXX-XXXX', 'validation');
  }
  for (var q = 0; q < items.length; q++) {
    if (!(Number(items[q].qty) > 0)) throw fail('จำนวนที่ยืมต้องมากกว่า 0', 'validation');
    if (!str(items[q].category || d.category)) throw fail('กรุณาเลือกประเภทให้ครบทุกรายการ', 'validation');
  }

  var id = nextBorrowId();
  var borrowedAt = nowISO();
  var useAt = d.useAt ? str(d.useAt) : borrowedAt;
  var passcode = str(d.passcode) || String(Math.floor(100000 + Math.random() * 900000));

  var rowsOut = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (!str(it.name)) throw fail('กรุณาเลือกรายการอุปกรณ์/สารเคมีให้ครบ', 'validation');
    var inv = findInventoryItem(it.name, it.size);
    var regUnit = inv ? str(inv.data[4]) : (str(it.regUnit) || str(it.unitUsed));
    rowsOut.push([
      id, borrowedAt, useAt, str(d.borrower), str(d.className), str(d.phone), str(it.category || d.category),
      str(it.name), it.size === '' ? '' : num(it.size), regUnit, num(it.qty), str(it.unitUsed) || regUnit,
      str(d.purpose), str(d.room), '', '', 'รออนุมัติ', str(d.prep) || 'เตรียมเอง',
      '', '', '', passcode
    ]);
  }

  var s = sheetOf(SH.TRANSACTION, HEADERS.transaction);
  var start = s.getLastRow() + 1;
  // ตั้งรูปแบบเป็นข้อความก่อนเขียน เพื่อรักษาเลข 0 นำหน้า (เบอร์โทร / รหัสผ่าน)
  s.getRange(start, 1, rowsOut.length, 1).setNumberFormat('@');
  s.getRange(start, 6, rowsOut.length, 1).setNumberFormat('@');
  s.getRange(start, 23, rowsOut.length, 1).setNumberFormat('@');
  s.getRange(start, 1, rowsOut.length, 23).setValues(rowsOut);

  return { id: id, passcode: passcode, borrowedAt: borrowedAt };
}

function borrowUpdate(p, user) {
  var id = str(p.id);
  var patch = p.patch || {};
  var idx = transactionFind(id);
  if (!idx.length) throw fail('ไม่พบรายการยืม', 'not_found');

  var s = sheetOf(SH.TRANSACTION, HEADERS.transaction);
  var rows = s.getDataRange().getValues();
  var first = rows[idx[0] - 1];
  var prep = str(first[17]);

  // --- สถานะการยืม (admin / teacher / labboy)
  if (patch.status !== undefined) {
    requireRole(user, ['admin', 'labboy', 'teacher']);
    var st = str(patch.status);
    var allowed = ['รออนุมัติ', 'อนุมัติการยืม', 'ไม่อนุมัติ', 'คืนแล้ว'];
    if (allowed.indexOf(st) < 0) throw fail('สถานะไม่ถูกต้อง', 'validation');
    for (var i = 0; i < idx.length; i++) {
      s.getRange(idx[i], 17).setValue(st);
      if (st === 'อนุมัติการยืม' || st === 'ไม่อนุมัติ' || st === 'คืนแล้ว') {
        s.getRange(idx[i], 22).setValue(str(patch.approver) || user.name);
      }
    }
  }

  // --- ช่องของ Lab boy (เฉพาะเมื่อเลือก "ให้ Lab boy เตรียม")
  if (patch.prepStatus !== undefined || patch.prepNote !== undefined || patch.labboy !== undefined) {
    requireRole(user, ['labboy']);
    if (prep !== 'ให้ Lab boy เตรียม') throw fail('รายการนี้ไม่ได้ขอให้ Lab Boy เตรียม', 'forbidden');
    var ps = str(patch.prepStatus);
    if (ps && ['ทราบแล้ว', 'กำลังจัดเตรียม', 'เตรียมเสร็จสิ้น'].indexOf(ps) < 0) {
      throw fail('สถานะการเตรียมไม่ถูกต้อง', 'validation');
    }
    var prevLabboy = str(first[20]);
    for (var j = 0; j < idx.length; j++) {
      if (ps) s.getRange(idx[j], 19).setValue(ps);
      if (patch.prepNote !== undefined) s.getRange(idx[j], 20).setValue(str(patch.prepNote));
      s.getRange(idx[j], 21).setValue(prevLabboy || user.name);
    }
  }

  return { updated: true };
}

function borrowVerify(p) {
  var idx = transactionFind(p.id);
  if (!idx.length) throw fail('ไม่พบรายการยืม', 'not_found');
  var s = sheetOf(SH.TRANSACTION, HEADERS.transaction);
  var code = str(s.getRange(idx[0], 23).getDisplayValue() || s.getRange(idx[0], 23).getValue());
  if (!safeEqual(code, str(p.passcode))) throw fail('รหัสผ่านไม่ถูกต้อง', 'wrong_passcode');
  return { verified: true };
}

function borrowReturn(p, user) {
  var idx = transactionFind(p.id);
  if (!idx.length) throw fail('ไม่พบรายการยืม', 'not_found');
  var s = sheetOf(SH.TRANSACTION, HEADERS.transaction);
  var code = str(s.getRange(idx[0], 23).getDisplayValue() || s.getRange(idx[0], 23).getValue());
  if (!safeEqual(code, str(p.passcode))) throw fail('รหัสผ่านไม่ถูกต้อง', 'wrong_passcode');

  var photos = p.photos || [];
  if (photos.length > 5) throw fail('อัปโหลดได้สูงสุด 5 รูป', 'validation');

  var urls = [];
  for (var i = 0; i < photos.length; i++) {
    urls.push(saveUpload(photos[i], 'return_' + str(p.id).replace(/[^\w]+/g, '-') + '_' + (i + 1), true));
  }

  var at = nowISO();
  for (var j = 0; j < idx.length; j++) {
    if (urls.length) s.getRange(idx[j], 16).setValue(urls.join(', '));
    s.getRange(idx[j], 15).setValue(at);
    s.getRange(idx[j], 17).setValue('คืนแล้ว');
    s.getRange(idx[j], 22).setValue((user && user.name) || str(p.by) || 'คืนผ่านหน้าเว็บ');
  }
  return { returnAt: at, photos: urls };
}

/* =====================================================================
   BROKEN
   ===================================================================== */
function brokenList() {
  var rows = readRows(SH.BROKEN);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str(r[0]) && !str(r[4])) continue;
    out.push({
      id: 'BK-' + (i + 2),
      rowIndex: i + 2,
      reporter: str(r[0]),
      className: str(r[1]),
      phone: str(r[2]),
      category: str(r[3]),
      itemName: str(r[4]),
      size: num(r[5]),
      unit: str(r[6]),
      cabinet: str(r[7]),
      expiry: toISO(r[8]),
      status: str(r[9]) || 'รอตรวจสอบ',
      reviewer: str(r[10]),
      note: str(r[11]),
      at: ''
    });
  }
  out.sort(function (a, b) { return b.rowIndex - a.rowIndex; });
  return { items: out };
}

function brokenCreate(p, user) {
  var d = p.data || {};
  if (!str(d.reporter)) throw fail('กรุณากรอกชื่อผู้แจ้ง', 'validation');
  if (!str(d.itemName)) throw fail('กรุณาเลือกอุปกรณ์/สารเคมี', 'validation');

  var s = sheetOf(SH.BROKEN, HEADERS.broken);
  var row = [
    str(d.reporter), str(d.className), str(d.phone), str(d.category), str(d.itemName),
    d.size === '' ? '' : num(d.size), str(d.unit), str(d.cabinet),
    d.expiry ? toISO(d.expiry) : '', 'รอตรวจสอบ', '', str(d.note)
  ];
  var at = s.getLastRow() + 1;
  s.getRange(at, 3).setNumberFormat('@');
  s.getRange(at, 1, 1, row.length).setValues([row]);
  return { id: 'BK-' + at };
}

function brokenReview(p, user) {
  requireRole(user, ['admin', 'labboy', 'teacher']);
  var id = str(p.id).replace('BK-', '');
  var row = Number(id);
  if (!isFinite(row) || row < 2) throw fail('ไม่พบรายการ', 'not_found');

  var s = sheetOf(SH.BROKEN, HEADERS.broken);
  var vals = s.getRange(row, 1, 1, 12).getValues()[0];
  if (!str(vals[4])) throw fail('ไม่พบรายการ', 'not_found');

  var valid = !!p.valid;
  s.getRange(row, 10).setValue(valid ? 'ตรวจสอบแล้ว ถูกต้อง' : 'ตรวจสอบแล้ว ไม่ถูกต้อง');
  s.getRange(row, 11).setValue(user.name);

  var removed = false;
  if (valid) {
    var hit = findInventoryItem(vals[4], vals[5]);
    if (hit) { sheetOf(SH.INVENTORY, HEADERS.inventory).deleteRow(hit.row); removed = true; }
  }
  return { reviewed: true, removedFromInventory: removed };
}

/* =====================================================================
   OVEN
   ===================================================================== */
function ovenList() {
  var rows = readRows(SH.OVEN);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str(r[0])) continue;
    out.push({
      id: 'OV-' + (i + 2),
      rowIndex: i + 2,
      name: str(r[0]),
      className: str(r[1]),
      phone: str(r[2]),
      start: toISODateTime(r[3], r[4]),
      end: toISODateTime(r[5], r[6]),
      duration: str(r[7]),
      temp: num(r[8]),
      purpose: str(r[9]),
      status: str(r[10]) || 'รอพิจารณา',
      approver: str(r[11]),
      at: toISODateTimeLoose(r[12]) || toISODateTime(r[12], r[12])
    });
  }
  out.sort(function (a, b) { return a.start < b.start ? 1 : -1; });
  return { items: out };
}

function ovenCreate(p, user) {
  var d = p.data || {};
  var start = str(d.start), end = str(d.end);
  if (!start || !end) throw fail('กรุณาเลือกวันและเวลาให้ครบ', 'validation');
  if (!(start < end)) throw fail('วันและเวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น', 'validation');
  if (!str(d.name)) throw fail('กรุณากรอกชื่อผู้ยืม', 'validation');
  if (!str(d.purpose)) throw fail('กรุณากรอกวัตถุประสงค์การใช้', 'validation');

  // ตรวจเวลาทับซ้อนกับรายการที่ไม่อนุมัติ/ยกเลิกไม่ได้
  var exists = ovenList().items;
  for (var i = 0; i < exists.length; i++) {
    var o = exists[i];
    if (o.status === 'ไม่อนุมัติ') continue;
    if (start < o.end && o.start < end) {
      throw fail('ช่วงเวลานี้ทับซ้อนกับรายการของ ' + o.name + ' (' + o.start.replace('T', ' ') +
        ' – ' + o.end.replace('T', ' ') + ') จึงไม่สามารถบันทึกได้', 'conflict');
    }
  }

  var s = sheetOf(SH.OVEN, HEADERS.oven);
  var sd = start.slice(0, 10), st = start.slice(11, 16);
  var ed = end.slice(0, 10), et = end.slice(11, 16);
  var mins = (parseISO(end) - parseISO(start)) / 60000;
  var row = [str(d.name), str(d.className), str(d.phone), sd, st, ed, et,
    durationText(mins), num(d.temp), str(d.purpose), 'รอพิจารณา', '', nowISO()];
  var at = s.getLastRow() + 1;
  s.getRange(at, 3).setNumberFormat('@');
  s.getRange(at, 1, 1, row.length).setValues([row]);
  return { id: 'OV-' + at };
}

function ovenUpdate(p, user) {
  requireRole(user, ['admin', 'labboy', 'teacher']);
  var row = Number(str(p.id).replace('OV-', ''));
  if (!isFinite(row) || row < 2) throw fail('ไม่พบรายการ', 'not_found');
  var st = str(p.status);
  if (['อนุมัติ', 'ไม่อนุมัติ', 'รอพิจารณา'].indexOf(st) < 0) throw fail('สถานะไม่ถูกต้อง', 'validation');

  var s = sheetOf(SH.OVEN, HEADERS.oven);
  s.getRange(row, 11).setValue(st);
  s.getRange(row, 12).setValue(st === 'รอพิจารณา' ? '' : user.name);
  return { updated: true };
}

/* =====================================================================
   SCHEDULES (ขอใช้ห้องนอกตารางเรียน)
   ===================================================================== */
function schedulesList() {
  var rows = readRows(SH.SCHEDULES);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str(r[1]) && !str(r[4])) continue;
    out.push({
      id: 'RM-' + (i + 2),
      rowIndex: i + 2,
      at: toISODateTime(r[0], r[0]),
      name: str(r[1]),
      className: str(r[2]),
      phone: str(r[3]),
      date: toISO(r[4]),
      start: toTime(r[5]),
      end: toTime(r[6]),
      teacher: str(r[7]),
      purpose: str(r[8]),
      doc: str(r[9]),
      status: str(r[10]) || 'รอพิจารณา',
      approver: str(r[11])
    });
  }
  out.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  return { items: out };
}

function dataroomLessons(dateISO) {
  var day = dayNameOf(dateISO);
  var rows = readRows(SH.DATAROOM);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!str(r[1]) && !str(r[2])) continue;
    if (normDay(r[0]) !== day) continue;
    out.push({
      day: day,
      code: str(r[1]),
      name: str(r[2]),
      teacher: str(r[3]),
      start: toTime(r[4]),
      end: toTime(r[5])
    });
  }
  out.sort(function (a, b) { return minutesOfDay(a.start) - minutesOfDay(b.start); });
  return out;
}

function roomTimetable(p, user) {
  var date = toISO(p.date);
  if (!date) throw fail('กรุณาระบุวันที่', 'validation');
  var bookings = schedulesList().items.filter(function (b) {
    return b.date === date && b.status !== 'ไม่อนุมัติ';
  }).map(function (b) {
    return { id: user ? b.id : '', name: user ? b.name : 'มีผู้ขอใช้ห้องแล้ว', start: b.start, end: b.end, status: b.status };
  });
  return { date: date, day: dayNameOf(date), lessons: dataroomLessons(date), bookings: bookings };
}

function roomCreate(p, user) {
  var d = p.data || {};
  var date = toISO(d.date);
  var start = toTime(d.start), end = toTime(d.end);
  if (!str(d.name)) throw fail('กรุณากรอกชื่อผู้ขอ', 'validation');
  if (!date) throw fail('กรุณาเลือกวันที่ขอใช้', 'validation');
  if (!start || !end || minutesOfDay(end) <= minutesOfDay(start)) {
    throw fail('เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น', 'validation');
  }
  if (!str(d.teacher)) throw fail('กรุณากรอกชื่อครูผู้ควบคุม', 'validation');
  if (!str(d.purpose)) throw fail('กรุณากรอกวัตถุประสงค์', 'validation');

  var s1 = minutesOfDay(start), e1 = minutesOfDay(end);

  // 1) เทียบกับตารางเรียนของวันนั้น
  var lessons = dataroomLessons(date);
  for (var i = 0; i < lessons.length; i++) {
    var l = lessons[i];
    if (s1 < minutesOfDay(l.end) && minutesOfDay(l.start) < e1) {
      throw fail('ช่วงเวลาทับกับตารางเรียน ' + l.code + ' ' + l.name + ' (' + l.start + '–' + l.end + ' น.)', 'conflict');
    }
  }

  // 2) เทียบกับการขอใช้ห้องที่มีอยู่
  var exists = schedulesList().items;
  for (var j = 0; j < exists.length; j++) {
    var b = exists[j];
    if (b.date !== date || b.status === 'ไม่อนุมัติ') continue;
    if (s1 < minutesOfDay(b.end) && minutesOfDay(b.start) < e1) {
      throw fail('ช่วงเวลาทับกับการขอใช้ห้องของ ' + b.name + ' (' + b.start + '–' + b.end + ' น.)', 'conflict');
    }
  }

  var docUrl = '';
  if (p.doc && p.doc.data) {
    docUrl = saveUpload(p.doc, 'room_doc_' + date, false);
  }

  var s = sheetOf(SH.SCHEDULES, HEADERS.schedules);
  var at = s.getLastRow() + 1;
  s.getRange(at, 4).setNumberFormat('@');
  s.getRange(at, 1, 1, 12).setValues([[nowISO(), str(d.name), str(d.className), str(d.phone), date, start, end,
    str(d.teacher), str(d.purpose), docUrl, 'รอพิจารณา', '']]);
  return { id: 'RM-' + at, doc: docUrl };
}

function roomUpdate(p, user) {
  requireRole(user, ['admin', 'labboy', 'teacher']);
  var row = Number(str(p.id).replace('RM-', ''));
  if (!isFinite(row) || row < 2) throw fail('ไม่พบรายการ', 'not_found');
  var st = str(p.status);
  if (['อนุมัติ', 'ไม่อนุมัติ', 'รอพิจารณา'].indexOf(st) < 0) throw fail('สถานะไม่ถูกต้อง', 'validation');

  var s = sheetOf(SH.SCHEDULES, HEADERS.schedules);
  s.getRange(row, 11).setValue(st);
  s.getRange(row, 12).setValue(st === 'รอพิจารณา' ? '' : user.name);
  return { updated: true };
}

/* =====================================================================
   UPLOAD (Google Drive)
   ===================================================================== */
function saveUpload(file, prefix, imageOnly) {
  if (!file || !file.data) throw fail('ไม่พบไฟล์', 'validation');
  var mime = str(file.mime) || 'application/octet-stream';
  if (imageOnly && mime.indexOf('image/') !== 0) throw fail('รองรับเฉพาะไฟล์รูปภาพ', 'validation');
  if (!imageOnly && mime.indexOf('image/') !== 0 && mime !== 'application/pdf') {
    throw fail('รองรับเฉพาะไฟล์ PDF หรือรูปภาพ', 'validation');
  }

  var bytes;
  try { bytes = Utilities.base64Decode(file.data); }
  catch (e) { throw fail('ไฟล์เสียหาย ไม่สามารถอ่านได้', 'validation'); }
  if (bytes.length > 9 * 1024 * 1024) throw fail('ไฟล์ใหญ่เกิน 9 MB', 'validation');

  var folderId = prop('DRIVE_FOLDER_ID', true);
  var folder = DriveApp.getFolderById(folderId);

  var ext = '.jpg';
  if (mime === 'application/pdf') ext = '.pdf';
  else if (mime.indexOf('png') >= 0) ext = '.png';
  else if (mime.indexOf('webp') >= 0) ext = '.webp';

  var name = String(prefix + '_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + ext)
    .replace(/[\\\/:*?"<>|]/g, '-');

  var blob = Utilities.newBlob(bytes, mime, name);
  var created = folder.createFile(blob);
  try {
    created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) { /* องค์กรอาจปิดการแชร์ลิงก์ */ }

  return 'https://lh3.googleusercontent.com/d/' + created.getId();
}

/* =====================================================================
   ACTIONS
   ===================================================================== */
/* ---------------------------------------------------------------------
   PUBLIC (ไม่ต้องล็อกอิน) — ใช้สำหรับนักเรียน/ครูที่เข้ามายืมของ แจ้งชำรุด
   ขอใช้ตู้อบ และขอใช้ห้อง โดยไม่เห็นข้อมูลส่วนตัวของผู้อื่น
   --------------------------------------------------------------------- */
var PUBLIC_ACTIONS = {
  'bootstrap.public': 1,
  'inventory.public': 1,
  'inventory.list': 1, // ดูทะเบียนได้โดยไม่ต้องล็อกอิน (แก้ไข/ลบยังต้องเข้าสู่ระบบ)
  'borrow.public': 1, 'oven.public': 1, 'room.public': 1, // ดูรายการ+สถานะของทุกคนแบบอ่านอย่างเดียว
  'borrow.create': 1, 'borrow.verify': 1, 'borrow.return': 1, 'borrow.track': 1,
  'broken.create': 1, 'broken.track': 1,
  'oven.create': 1, 'oven.track': 1, 'oven.busy': 1,
  'room.create': 1, 'room.track': 1, 'room.timetable': 1
};

/** ทะเบียนสำหรับหน้าเว็บสาธารณะ: ไม่ส่งตู้เก็บ/ข้อมูลภายใน */
function publicInventory() {
  var list = inventoryList().items.map(function (i) {
    return { id: i.id, no: i.no, category: i.category, name: i.name, size: i.size, unit: i.unit, expiry: i.expiry };
  });
  return { items: list };
}

/**
 * รายการสาธารณะ (อ่านอย่างเดียว) — ให้ผู้ใช้ทั่วไปเห็นคำขอของทุกคน/สถานะ
 * แต่ตัดเบอร์โทร รหัสผ่าน และรูปภาพออก เพื่อไม่ให้ข้อมูลส่วนตัวรั่ว
 */
function publicBorrowList() {
  var items = transactionList().items.slice(0, 200).map(function (t) {
    return {
      id: t.id, borrower: t.borrower, className: t.className,
      borrowedAt: t.borrowedAt, useAt: t.useAt, status: t.status,
      prep: t.prep, prepStatus: t.prepStatus, returnAt: t.returnAt,
      purpose: t.purpose, room: t.room, approver: t.approver,
      items: (t.items || []).map(function (i) {
        return { name: i.name, category: i.category, size: i.size, unit: i.unit, qty: i.qty, unitUsed: i.unitUsed };
      })
    };
  });
  return { items: items };
}

function publicOvenList() {
  var items = ovenList().items.slice(0, 200).map(function (o) {
    return {
      id: o.id, name: o.name, className: o.className,
      start: o.start, end: o.end, duration: o.duration, temp: o.temp,
      purpose: o.purpose, status: o.status, approver: o.approver, at: o.at
    };
  });
  return { items: items };
}

function publicRoomList() {
  var items = schedulesList().items.slice(0, 200).map(function (r) {
    return {
      id: r.id, at: r.at, name: r.name, className: r.className,
      date: r.date, start: r.start, end: r.end, teacher: r.teacher,
      purpose: r.purpose, status: r.status, approver: r.approver
    };
  });
  return { items: items };
}

function digits(v) { return str(v).replace(/\D+/g, ''); }

function borrowTrack(p) {
  var id = str(p.id), code = str(p.passcode);
  var idx = transactionFind(id);
  if (!idx.length) throw fail('ไม่พบรายการขอยืมนี้', 'not_found');
  var s = sheetOf(SH.TRANSACTION, HEADERS.transaction);
  var stored = str(s.getRange(idx[0], 23).getDisplayValue() || s.getRange(idx[0], 23).getValue());
  if (!safeEqual(stored, code)) throw fail('รหัสผ่านไม่ถูกต้อง', 'wrong_passcode');
  var t = transactionList().items.filter(function (x) { return x.id === id; })[0];
  return {
    item: {
      id: t.id, borrower: t.borrower, className: t.className, useAt: t.useAt,
      status: t.status, prep: t.prep, prepStatus: t.prepStatus,
      returnAt: t.returnAt, borrowedAt: t.borrowedAt,
      items: t.items.map(function (i) { return { name: i.name, size: i.size, unit: i.unit, qty: i.qty, unitUsed: i.unitUsed }; })
    }
  };
}

function brokenTrack(p) {
  var row = Number(str(p.id).replace('BK-', ''));
  if (!isFinite(row) || row < 2) throw fail('ไม่พบรายการแจ้งชำรุดนี้', 'not_found');
  var s = sheetOf(SH.BROKEN, HEADERS.broken);
  var v = s.getRange(row, 1, 1, 12).getValues()[0];
  if (!str(v[4])) throw fail('ไม่พบรายการแจ้งชำรุดนี้', 'not_found');
  if (digits(v[2]) !== digits(p.phone)) throw fail('เบอร์โทรไม่ตรงกับที่แจ้งไว้', 'forbidden');
  return { item: { id: 'BK-' + row, itemName: str(v[4]), status: str(v[9]) || 'รอตรวจสอบ', note: str(v[11]) } };
}

function ovenTrack(p) {
  var row = Number(str(p.id).replace('OV-', ''));
  if (!isFinite(row) || row < 2) throw fail('ไม่พบคำขอใช้ตู้อบนี้', 'not_found');
  var s = sheetOf(SH.OVEN, HEADERS.oven);
  var v = s.getRange(row, 1, 1, 13).getValues()[0];
  if (!str(v[0])) throw fail('ไม่พบคำขอใช้ตู้อบนี้', 'not_found');
  if (digits(v[2]) !== digits(p.phone)) throw fail('เบอร์โทรไม่ตรงกับที่แจ้งไว้', 'forbidden');
  return {
    item: {
      id: 'OV-' + row, status: str(v[10]) || 'รอพิจารณา',
      start: toISODateTime(v[3], v[4]), end: toISODateTime(v[5], v[6]), temp: num(v[8])
    }
  };
}

function ovenBusy(p) {
  var d = toISO(p.date);
  if (!d) throw fail('กรุณาระบุวันที่', 'validation');
  var busy = ovenList().items.filter(function (o) {
    return String(o.start).slice(0, 10) === d && o.status !== 'ไม่อนุมัติ';
  }).map(function (o) {
    return { start: String(o.start).slice(11, 16), end: String(o.end).slice(11, 16) };
  });
  return { date: d, busy: busy };
}

function roomTrack(p) {
  var row = Number(str(p.id).replace('RM-', ''));
  if (!isFinite(row) || row < 2) throw fail('ไม่พบคำขอใช้ห้องนี้', 'not_found');
  var s = sheetOf(SH.SCHEDULES, HEADERS.schedules);
  var v = s.getRange(row, 1, 1, 12).getValues()[0];
  if (!str(v[1])) throw fail('ไม่พบคำขอใช้ห้องนี้', 'not_found');
  if (digits(v[3]) !== digits(p.phone)) throw fail('เบอร์โทรไม่ตรงกับที่แจ้งไว้', 'forbidden');
  return {
    item: {
      id: 'RM-' + row, status: str(v[10]) || 'รอพิจารณา',
      date: toISO(v[4]), start: toTime(v[5]), end: toTime(v[6])
    }
  };
}

var ACTIONS = {
  bootstrap: function (p, user) {
    return { user: publicUser(user), meta: metaAll(), pending: pendingCount(), version: VERSION };
  },
  'inventory.list': function () { return inventoryList(); },
  'inventory.save': inventorySave,
  'inventory.delete': inventoryDelete,

  'borrow.list': function () { return transactionList(); },
  'borrow.create': borrowCreate,
  'borrow.update': borrowUpdate,
  'borrow.verify': borrowVerify,
  'borrow.return': borrowReturn,

  'broken.list': function () { return brokenList(); },
  'broken.create': brokenCreate,
  'broken.review': brokenReview,

  'oven.list': function () { return ovenList(); },
  'oven.create': ovenCreate,
  'oven.update': ovenUpdate,

  'room.list': function () { return schedulesList(); },
  'room.timetable': function (p, user) { return roomTimetable(p, user); },
  'room.create': roomCreate,
  'room.update': roomUpdate,

  'meta.get': function () { return { meta: metaAll(), pending: pendingCount() }; },

  /* --- public --- */
  'bootstrap.public': function () { return { meta: metaAll(), inventory: publicInventory().items, version: VERSION, guest: true }; },
  'inventory.public': function () { return publicInventory(); },
  'borrow.public': publicBorrowList,
  'oven.public': publicOvenList,
  'room.public': publicRoomList,
  'borrow.track': borrowTrack,
  'broken.track': brokenTrack,
  'oven.track': ovenTrack,
  'oven.busy': ovenBusy,
  'room.track': roomTrack
};

/* =====================================================================
   HELPERS FOR FIRST-TIME SETUP (รันใน Editor ด้วยมือ)
   ===================================================================== */
/**
 * ตั้งค่า Secret ครั้งแรก
 * 1) เปิด Apps Script editor → เลือกฟังก์ชัน setSecrets
 * 2) แก้ค่าด้านล่าง แล้วกด Run หนึ่งครั้ง
 * 3) ค่าเหล่านี้จะถูกเก็บใน Script Properties (Project Settings) และไม่ปรากฏในหน้าเว็บ
 */
function setSecrets() {
  var SHEET_ID = 'ใส่_ID_ของ_Google_Sheet_ที่นี่';
  var FOLDER_ID = 'ใส่_ID_ของ_โฟลเดอร์_Drive_ที่นี่';
  if (SHEET_ID.indexOf('ใส่') === 0 || FOLDER_ID.indexOf('ใส่') === 0) {
    throw new Error('โปรดแก้ SHEET_ID และ FOLDER_ID ในฟังก์ชัน setSecrets ก่อนกด Run');
  }
  var p = PropertiesService.getScriptProperties();
  p.setProperty('SHEET_ID', SHEET_ID);
  p.setProperty('DRIVE_FOLDER_ID', FOLDER_ID);
  p.setProperty('SECRET_KEY', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('บันทึก Secret เรียบร้อย');
}

/**
 * ตรวจสอบการติดตั้ง: เปิด/สร้างแผ่นงานที่จำเป็น และทดสอบสิทธิ์เข้าถึง
 */
function setupCheck() {
  var report = [];
  try {
    var book = ss();
    report.push('Spreadsheet: ' + book.getName());
    var names = [SH.ADMIN, SH.INVENTORY, SH.TRANSACTION, SH.BROKEN, SH.OVEN, SH.SCHEDULES, SH.DATAROOM];
    names.forEach(function (n) {
      var exists = !!book.getSheetByName(n);
      if (!exists && n !== SH.ADMIN && n !== SH.DATAROOM) {
        sheetOf(n, HEADERS[n]);
        report.push('สร้างแผ่นงานใหม่: ' + n);
      } else {
        report.push((exists ? 'พบแผ่นงาน: ' : 'ไม่พบแผ่นงาน: ') + n);
      }
    });
    var folder = DriveApp.getFolderById(prop('DRIVE_FOLDER_ID', true));
    report.push('โฟลเดอร์ Drive: ' + folder.getName());
    report.push('ผู้ใช้ในแผ่นงาน admin: ' + adminUsers().length + ' คน');
  } catch (e) {
    report.push('ผิดพลาด: ' + e.message);
  }
  Logger.log(report.join('\n'));
  return report.join('\n');
}

/**
 * (ทางเลือก) เสิร์ฟหน้าเว็บผ่าน Apps Script พร้อม favicon ของระบบ
 * - ตั้งค่า Script Property ชื่อ APP_URL = URL ของเว็บที่ deploy บน GitHub Pages
 * - deploy เป็น Web app แล้วเปิด URL /exec?app=1
 * แนะนำให้ใช้ GitHub Pages เป็นหลัก และใช้ฟังก์ชันนี้เฉพาะเมื่อต้องการ favicon/แท็บของ Apps Script
 */
function serveApp() {
  var appUrl = prop('APP_URL');
  if (!appUrl) {
    throw new Error('ยังไม่ได้ตั้งค่า APP_URL ใน Script Properties (URL ของเว็บ GitHub Pages)');
  }
  var html = HtmlService.createHtmlOutput(
    '<!DOCTYPE html><html lang="th"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>SCI108 · ระบบบริหารห้องปฏิบัติการเคมี</title>' +
    '<style>html,body{margin:0;height:100%;background:#F3F8FD}iframe{border:0;width:100%;height:100%}</style>' +
    '</head><body><iframe src="' + appUrl + '" title="SCI108 LIMS" allow="clipboard-write"></iframe></body></html>'
  )
    .setTitle('SCI108 · ระบบบริหารห้องปฏิบัติการเคมี')
    .setFaviconUrl(FAVICON)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  return html;
}
