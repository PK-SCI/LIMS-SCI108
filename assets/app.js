'use strict';
(function () {
const CFG = window.SCI108_CONFIG;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const DOW = ['อา','จ','อ','พ','พฤ','ศ','ส'];
const PREFIX = ['นาย','นางสาว','นาง','ว่าที่ ร.ต.','ว่าที่ ร.ต.หญิง','ด.ช.','ด.ญ.','ดร.','ครู'];
const ROLES = { admin: 'Admin', labboy: 'Lab Boy', teacher: 'Teacher' };
const st = { token: sessionStorage.getItem('t') || '', user: JSON.parse(sessionStorage.getItem('u') || 'null'), cfg: null, inv: null };

/* ---------- utils ---------- */
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = 'toast', 4200); }
async function api(action, data = {}) {
  if (!CFG.API_URL || CFG.API_URL.includes('ใส่_URL')) throw new Error('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ config.js');
  let res;
  try { res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: st.token || undefined, ...data }), redirect: 'follow' }); }
  catch (e) { throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต'); }
  const j = await res.json();
  if (!j.ok) { if (/เซสชัน/.test(j.error)) logout(true); throw new Error(j.error); }
  return j.data;
}
const thaiNow = () => { const d = new Date(); return { y: d.getFullYear() + 543, m: d.getMonth() + 1, d: d.getDate() }; };
const pad = n => String(n).padStart(2, '0');
const fmtLong = v => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v || ''); return m ? `${+m[1]} ${MONTHS[+m[2] - 1]} ${m[3]}` : (v || ''); };
const isStaff = () => !!st.user;
const can = (...r) => st.user && r.includes(st.user.role);
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; return m; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
function confirmBox(msg, okText = 'ยืนยัน') {
  return new Promise(res => { const m = modal(`<h3>ยืนยันการทำรายการ</h3><p>${esc(msg)}</p><div class="actions"><button class="btn" id="cOk">${esc(okText)}</button><button class="btn ghost" id="cNo">ยกเลิก</button></div>`);
    $('#cOk', m).onclick = () => { closeModal(); res(true); }; $('#cNo', m).onclick = () => { closeModal(); res(false); }; });
}
async function busy(btn, fn) { const t = btn.textContent; btn.disabled = true; btn.textContent = 'กำลังดำเนินการ...'; try { return await fn(); } catch (e) { toast(e.message, true); } finally { btn.disabled = false; btn.textContent = t; } }

/* ---------- Superscript / subscript ---------- */
const SUPm = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ' };
const SUBm = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎','a':'ₐ','e':'ₑ','o':'ₒ','x':'ₓ','n':'ₙ' };
const rev = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k]));
const UNm = { ...rev(SUPm), ...rev(SUBm) };
function convSel(input, map) {
  const a = input.selectionStart, b = input.selectionEnd; if (a === b) return toast('ลากคลุมตัวอักษรที่ต้องการก่อน');
  const seg = [...input.value.slice(a, b)].map(c => map ? (map[c] ?? c) : (UNm[c] ?? c)).join('');
  input.value = input.value.slice(0, a) + seg + input.value.slice(b); input.focus(); input.setSelectionRange(a, a + seg.length);
}
const richTools = id => `<div class="tools" data-for="${id}"><button type="button" data-k="sup" title="ตัวยก">x²</button><button type="button" data-k="sub" title="ตัวห้อย">x₂</button><button type="button" data-k="no" title="ปกติ">ปกติ</button></div>`;
function bindRich(root) { $$('.tools', root).forEach(t => t.onclick = e => { const k = e.target.dataset.k; if (!k) return; convSel($('#' + t.dataset.for), k === 'sup' ? SUPm : k === 'sub' ? SUBm : null); }); }

/* ---------- Thai date picker / time ---------- */
function dateField(id, { value = '', required = true, minYear = -1, maxYear = 5 } = {}) {
  return `<div class="dp" data-id="${id}" data-min="${minYear}" data-max="${maxYear}"><button type="button" class="dp-in" id="${id}" data-v="${esc(value)}" aria-haspopup="dialog">${value ? esc(fmtLong(value)) : '<span class="hint">เลือกวันที่</span>'}</button></div>`;
}
function bindDates(root) {
  $$('.dp', root).forEach(dp => {
    const btn = $('.dp-in', dp); let view, pop;
    const set = v => { btn.dataset.v = v; btn.innerHTML = v ? esc(fmtLong(v)) : '<span class="hint">เลือกวันที่</span>'; btn.dispatchEvent(new Event('change', { bubbles: true })); };
    const draw = () => {
      const { y, m } = view, first = new Date(y - 543, m - 1, 1).getDay(), days = new Date(y - 543, m, 0).getDate(), t = thaiNow(), cur = btn.dataset.v;
      let cells = '<span>' + DOW.join('</span><span>') + '</span>' + '<i></i>'.repeat(first);
      for (let d = 1; d <= days; d++) { const v = `${pad(d)}/${pad(m)}/${y}`; cells += `<button type="button" data-v="${v}" class="${v === cur ? 'sel' : ''} ${(d === t.d && m === t.m && y === t.y) ? 'today' : ''}">${d}</button>`; }
      pop.innerHTML = `<div class="dp-h"><button type="button" data-n="-1" aria-label="เดือนก่อน">‹</button><span>${MONTHS[m - 1]} ${y}</span><button type="button" data-n="1" aria-label="เดือนถัดไป">›</button></div><div class="dp-g">${cells}</div><div class="dp-f"><button type="button" data-today>วันนี้</button><button type="button" data-clear>ล้าง</button></div>`;
    };
    const close = () => { pop && pop.remove(); pop = null; document.removeEventListener('click', out, true); };
    const out = e => { if (!dp.contains(e.target)) close(); };
    btn.onclick = () => {
      if (pop) return close();
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(btn.dataset.v), t = thaiNow(); view = m ? { y: +m[3], m: +m[2] } : { y: t.y, m: t.m };
      pop = document.createElement('div'); pop.className = 'dp-pop'; dp.appendChild(pop); draw();
      pop.onclick = e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.n) { view.m += +b.dataset.n; if (view.m > 12) { view.m = 1; view.y++; } if (view.m < 1) { view.m = 12; view.y--; } draw(); }
        else if (b.dataset.v) { set(b.dataset.v); close(); } else if ('today' in b.dataset) { set(`${pad(t.d)}/${pad(t.m)}/${t.y}`); close(); } else if ('clear' in b.dataset) { set(''); close(); } };
      setTimeout(() => document.addEventListener('click', out, true));
    };
  });
}
const getDate = id => $('#' + id).dataset.v || '';
function timeField(id, def = '08:00') {
  const [h, m] = def.split(':'); let H = '', M = '';
  for (let i = 0; i < 24; i++) H += `<option ${pad(i) === h ? 'selected' : ''}>${pad(i)}</option>`;
  for (let i = 0; i < 60; i += 5) M += `<option ${pad(i) === m ? 'selected' : ''}>${pad(i)}</option>`;
  return `<div class="row2" style="flex-wrap:nowrap;align-items:center"><select id="${id}h" aria-label="ชั่วโมง">${H}</select><span>:</span><select id="${id}m" aria-label="นาที">${M}</select><span>น.</span></div>`;
}
const getTime = id => `${$('#' + id + 'h').value}:${$('#' + id + 'm').value}`;

/* ---------- Reusable field blocks ---------- */
const field = (label, inner, { req = true, hint = '' } = {}) => `<label class="f"><span class="${req ? 'req' : ''}">${label}</span>${inner}${hint ? `<small>${hint}</small>` : ''}</label>`;
const nameBlock = (p, label) => `<div class="f"><span class="req">${label}</span><div class="row2"><input type="text" id="${p}pre" list="prefixes" placeholder="คำนำหน้า" aria-label="คำนำหน้า" autocomplete="off" style="flex:0 1 130px"><input type="text" id="${p}fn" placeholder="ชื่อ" aria-label="ชื่อ" autocomplete="off" style="flex:1 1 140px"><input type="text" id="${p}ln" placeholder="สกุล" aria-label="สกุล" autocomplete="off" style="flex:1 1 140px"></div></div>`;
const getName = p => { const pre = $('#' + p + 'pre').value.trim(), fn = $('#' + p + 'fn').value.trim(), ln = $('#' + p + 'ln').value.trim(); if (!pre || !fn || !ln) throw new Error('กรุณากรอกคำนำหน้า ชื่อ และสกุลให้ครบ'); return (/\.$|หญิง$/.test(pre) ? pre + ' ' : pre) + fn + ' ' + ln; };
const gradeBlock = p => `<div class="f"><span>ระดับชั้น (ถ้ามี)</span><div class="row2" style="flex-wrap:nowrap;align-items:center"><span style="flex:none">ชั้นมัธยมศึกษาปีที่</span><input type="number" id="${p}g1" min="1" max="6" inputmode="numeric" aria-label="ชั้นปี" style="max-width:80px"><span style="flex:none">/</span><input type="number" id="${p}g2" min="1" max="30" inputmode="numeric" aria-label="ห้อง" style="max-width:80px"></div></div>`;
const getGrade = p => { const a = $('#' + p + 'g1').value, b = $('#' + p + 'g2').value; if (!a && !b) return ''; if (!a || !b) throw new Error('กรุณากรอกระดับชั้นให้ครบ (ชั้นปี/ห้อง) หรือเว้นว่าง'); return `ชั้นมัธยมศึกษาปีที่ ${+a}/${+b}`; };
const phoneField = id => field('เบอร์โทรติดต่อ', `<input type="tel" id="${id}" inputmode="numeric" placeholder="###-###-####" maxlength="12" autocomplete="tel">`);
function bindPhone(root) { $$('input[type=tel]', root).forEach(i => i.oninput = () => { const d = i.value.replace(/\D/g, '').slice(0, 10); i.value = d.length > 6 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; }); }
const getPhone = id => { const v = $('#' + id).value; if (!/^\d{3}-\d{3}-\d{4}$/.test(v)) throw new Error('เบอร์โทรต้องเป็นรูปแบบ ###-###-####'); return v; };
const opts = (list, sel, ph) => (ph ? `<option value="">${ph}</option>` : '') + list.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
const datalists = () => `<datalist id="prefixes">${PREFIX.map(p => `<option value="${p}">`).join('')}</datalist>`;

function fileToPayload(file, image) {
  return new Promise((res, rej) => {
    if (file.size > 12 * 1024 * 1024) return rej(new Error('ไฟล์ใหญ่เกินไป'));
    if (file.type === 'application/pdf') { if (file.size > 5 * 1024 * 1024) return rej(new Error('ไฟล์ PDF ต้องไม่เกิน 5 MB')); const r = new FileReader(); r.onload = () => res({ mime: file.type, data: r.result.split(',')[1] }); return r.readAsDataURL(file); }
    if (!file.type.startsWith('image/')) return rej(new Error('รองรับเฉพาะภาพหรือ PDF'));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res({ mime: 'image/jpeg', data: c.toDataURL('image/jpeg', .82).split(',')[1] }); };
    img.onerror = () => rej(new Error('อ่านไฟล์ภาพไม่ได้')); img.src = url;
  });
}
async function loadCfg() { if (!st.cfg) st.cfg = await api('config'); return st.cfg; }
async function loadInv(force) { if (!st.inv || force) st.inv = await api('inventory'); return st.inv; }
const statusBadge = s => { const c = /อนุมัติ$|^อนุมัติ|คืนแล้ว|เสร็จ|ถูกต้องแล้ว/.test(s) && !/ไม่/.test(s) ? 'ok' : /ไม่/.test(s) ? 'bad' : 'warn'; return `<span class="badge ${c}">${esc(s || 'รอดำเนินการ')}</span>`; };
const plain = s => esc(s);

/* ---------- Nav / session ---------- */
const ICON = { home: 'M3 11l9-8 9 8M5 10v10h14V10', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', swap: 'M7 7h13l-4-4M17 17H4l4 4', fire: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z', room: 'M4 21V5l8-2 8 2v16M9 21v-6h6v6', warn: 'M12 3l10 18H2zM12 10v5M12 18v.5', ok: 'M5 12l5 5 9-10', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' };
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[k]}"/></svg>`;
const MENU = [['/', 'แดชบอร์ด', 'home'], ['/inventory', 'ระบบทะเบียนอุปกรณ์', 'box'], ['/transaction', 'ขอยืมอุปกรณ์ และสารเคมี', 'swap'], ['/oven', 'ขอใช้ตู้อบ', 'fire'], ['/schedules', 'ขอใช้ห้องเรียน (นอกตารางเรียน)', 'room'], ['/broken', 'แจ้งลบ (สารหมด/อุปกรณ์ชำรุด)', 'warn'], ['/approvals', 'ระบบอนุมัติ', 'ok']];
function renderChrome() {
  const route = location.hash.slice(1) || '/';
  $('#drawer').innerHTML = `<h2>เมนู</h2>` + MENU.filter(m => m[0] !== '/approvals' || isStaff()).map(m => `<a href="#${m[0]}" class="${m[0] === route ? 'on' : ''}">${ic(m[2])}${m[1]}</a>`).join('');
  $('#userBox').innerHTML = st.user ? `<div class="who"><b>${esc(st.user.name)}</b><small>${ROLES[st.user.role]}</small></div><button class="btn ghost sm" id="outBtn">ออกจากระบบ</button>` : `<a class="btn sm" href="#/login">${ic('user').replace('<svg', '<svg width="18" height="18"')}เข้าสู่ระบบ</a>`;
  const o = $('#outBtn'); if (o) o.onclick = () => logout();
}
function menu(open) { $('#drawer').hidden = false; requestAnimationFrame(() => $('#drawer').classList.toggle('open', open)); $('#scrim').hidden = !open; $('#menuBtn').setAttribute('aria-expanded', open); if (!open) setTimeout(() => { if (!$('#drawer').classList.contains('open')) $('#drawer').hidden = true; }, 230); }
function logout(silent) { st.token = ''; st.user = null; sessionStorage.clear(); if (!silent) toast('ออกจากระบบแล้ว'); location.hash = '#/login'; route(); }

/* ---------- Pages ---------- */
const pageHead = (t, d) => `<h1>${t}</h1><p class="lead">${d || ''}</p>`;

async function pLogin() {
  let role = 'admin';
  $('#app').innerHTML = `<div class="card login">${pageHead('เข้าสู่ระบบ', 'สำหรับผู้ดูแลระบบ ครู และ Lab Boy')}
  <form id="lf" class="grid" style="grid-template-columns:1fr" autocomplete="off"><div class="f"><span>ตำแหน่ง</span><div class="seg" id="seg"><button type="button" data-r="admin" class="on">Admin</button><button type="button" data-r="labboy">Lab Boy</button><button type="button" data-r="teacher">Teacher</button></div></div>
  ${field('Username', '<input type="text" id="lu" autocomplete="username" autocapitalize="none">')}${field('Password', '<input type="password" id="lp" autocomplete="current-password">')}
  <button class="btn" id="lb">เข้าสู่ระบบ</button></form></div>`;
  $('#seg').onclick = e => { const b = e.target.closest('button'); if (!b) return; role = b.dataset.r; $$('#seg button').forEach(x => x.classList.toggle('on', x === b)); };
  $('#lf').onsubmit = e => { e.preventDefault(); busy($('#lb'), async () => {
    const r = await api('login', { role, username: $('#lu').value, password: $('#lp').value });
    st.token = r.token; st.user = r.user; sessionStorage.setItem('t', r.token); sessionStorage.setItem('u', JSON.stringify(r.user));
    toast('ยินดีต้อนรับ ' + r.user.name); location.hash = '#/approvals'; route(); }); };
}

/* Dashboard + lists */
const kv = (rows) => `<dl class="kv">${rows.filter(r => r[1] !== undefined && r[1] !== '').map(r => `<dt>${r[0]}</dt><dd>${r[2] ? r[1] : esc(r[1])}</dd>`).join('')}</dl>`;
const imgs = (arr) => arr && arr.length ? `<div class="thumbs">${arr.map(u => /\/view$/.test(u) ? `<a class="btn ghost sm" target="_blank" rel="noopener noreferrer" href="${esc(u)}">เปิดไฟล์ PDF</a>` : `<a target="_blank" rel="noopener noreferrer" href="${esc(u)}"><img loading="lazy" referrerpolicy="no-referrer" alt="ภาพประกอบ" src="${esc(u)}"></a>`).join('')}</div>` : '';
const L = {
  tx: (t, manage) => `<details data-k="${esc(t.no)}"><summary><span class="t">${esc(t.no)}</span><span class="s">${esc(t.by)} · ${t.items.length} รายการ · ใช้งาน ${esc(t.used)}</span>${statusBadge(t.status || 'รอตรวจสอบ')}${t.returnedAt ? '<span class="badge ok">คืนแล้ว</span>' : ''}</summary><div class="det">
    ${kv([['วันที่ยืม', t.at], ['วันที่ใช้งาน', t.used], ['ผู้ขอยืม', t.by], ['ระดับชั้น', t.grade], ['เบอร์โทร', t.phone], ['ประเภท', t.type]])}
    <div class="tbl-wrap"><table class="items-t" style="min-width:420px"><tr><th>รายการ</th><th>ขนาด</th><th>จำนวนที่ยืม</th></tr>${t.items.map(i => `<tr><td>${plain(i.name)}</td><td>${esc(i.size)} ${esc(i.unit)}</td><td>${esc(i.qty)} ${esc(i.qunit)}</td></tr>`).join('')}</table></div>
    ${kv([['วัตถุประสงค์', t.purpose], ['ห้องที่ใช้', t.room], ['การเตรียม', t.prep], ['สถานะการเตรียม', t.prepStatus], ['หมายเหตุ Lab boy', t.note], ['Lab boy ผู้เตรียม', t.labboy], ['ผู้อนุมัติ', t.approver], ['วันที่คืน', t.returnedAt]])}
    ${imgs(t.images)}
    <div class="actions">${!t.returnedAt ? `<button class="btn ghost sm" data-ret="${esc(t.no)}">คืนอุปกรณ์ / อัปโหลดภาพ</button>` : ''}</div>
    ${manage ? txCtrl(t) : ''}</div></details>`,
  broken: (b, manage) => `<details><summary><span class="t">${plain(b.name)}</span><span class="s">${esc(b.type)} · แจ้งโดย ${esc(b.by)}</span>${statusBadge(b.status || 'รอตรวจสอบ')}</summary><div class="det">
    ${kv([['วันที่แจ้ง', b.at], ['ผู้แจ้ง', b.by], ['ระดับชั้น', b.grade], ['เบอร์โทร', b.phone], ['ประเภท', b.type], ['ขนาด', `${b.size} ${b.unit}`], ['ตู้ที่เก็บ', b.cabinet], ['วันหมดอายุ', fmtLong(b.expiry)], ['ผู้ตรวจสอบ', b.reviewer]])}
    ${manage && !b.status ? `<div class="actions"><button class="btn ok sm" data-bk="1" data-row="${b.row}">ตรวจสอบ ถูกต้องแล้ว (ลบออกจากทะเบียน)</button><button class="btn bad sm" data-bk="0" data-row="${b.row}">ตรวจสอบแล้ว ไม่ถูกต้อง</button></div>` : ''}</div></details>`,
  oven: (o, manage) => `<details><summary><span class="t">${esc(fmtLong(o.d1))} ${esc(o.t1)} – ${esc(fmtLong(o.d2))} ${esc(o.t2)}</span><span class="s">${esc(o.by)}</span>${statusBadge(o.status)}</summary><div class="det">
    ${kv([['ผู้ยืม', o.by], ['ระดับชั้น', o.grade], ['เบอร์โทร', o.phone], ['เริ่มใช้', `${fmtLong(o.d1)} ${o.t1} น.`], ['สิ้นสุด', `${fmtLong(o.d2)} ${o.t2} น.`], ['รวมเวลาอบ', o.total], ['อุณหภูมิ', o.temp], ['วัตถุประสงค์', o.purpose], ['ผู้อนุมัติ', o.approver], ['บันทึกเมื่อ', o.at]])}
    ${manage ? appCtrl('oven', o) : ''}</div></details>`,
  room: (r, manage) => `<details><summary><span class="t">${esc(fmtLong(r.date))} ${esc(r.t1)}–${esc(r.t2)} น.</span><span class="s">${esc(r.by)}</span>${statusBadge(r.status)}</summary><div class="det">
    ${kv([['บันทึกเมื่อ', r.at], ['ผู้ขอ', r.by], ['ระดับชั้น', r.grade], ['เบอร์โทร', r.phone], ['วันที่ขอใช้', fmtLong(r.date)], ['เวลา', `${r.t1} – ${r.t2} น.`], ['ครูผู้ควบคุม', r.supervisor], ['วัตถุประสงค์', r.purpose], ['ผู้อนุมัติ', r.approver]])}
    ${r.file ? imgs([r.file]) : ''}${manage ? appCtrl('room', r) : ''}</div></details>`
};
const appCtrl = (kind, o) => `<div class="ctrl"><label class="f">สถานะ<select data-st>${opts(['อนุมัติ', 'ไม่อนุมัติ', 'รอพิจารณา'], o.status)}</select></label><button class="btn sm" data-save="${kind}" data-row="${o.row}">บันทึกสถานะ</button></div>`;
function txCtrl(t) {
  let h = '';
  if (can('admin', 'teacher')) h += `<div class="ctrl"><label class="f">สถานะการยืม<select data-st>${opts(['อนุมัติการยืม', 'คืนแล้ว'], t.status, '— รอตรวจสอบ —')}</select></label><button class="btn sm" data-save="tx" data-no="${esc(t.no)}">บันทึก / ลงชื่อผู้อนุมัติ</button></div>`;
  if (can('labboy') && /Lab boy/.test(t.prep)) h += `<div class="ctrl"><b>การเตรียม (Lab boy)</b><label class="f">สถานะการเตรียม<select data-ps>${opts(['ทราบแล้ว', 'กำลังจัดเตรียม', 'เตรียมเสร็จสิ้น'], t.prepStatus, '— เลือก —')}</select></label><label class="f">หมายเหตุ<textarea data-note>${esc(t.note)}</textarea></label><button class="btn sm" data-save="prep" data-no="${esc(t.no)}">บันทึกการเตรียม</button></div>`;
  return h;
}
function bindLists(root, reload) {
  $$('[data-ret]', root).forEach(b => b.onclick = () => returnDialog(b.dataset.ret, reload));
  $$('[data-save]', root).forEach(b => b.onclick = () => busy(b, async () => {
    const box = b.closest('.ctrl'), k = b.dataset.save, s = $('[data-st]', box)?.value;
    if (k === 'tx') { if (!s) throw new Error('กรุณาเลือกสถานะ'); await api('txApprove', { no: b.dataset.no, status: s }); }
    else if (k === 'prep') { const p = $('[data-ps]', box).value; if (!p) throw new Error('กรุณาเลือกสถานะการเตรียม'); await api('txPrep', { no: b.dataset.no, prepStatus: p, note: $('[data-note]', box).value }); }
    else await api(k === 'oven' ? 'ovenStatus' : 'roomStatus', { row: +b.dataset.row, status: s });
    toast('บันทึกเรียบร้อย'); reload(); }));
  $$('[data-bk]', root).forEach(b => b.onclick = async () => {
    const ok = b.dataset.bk === '1'; if (!await confirmBox(ok ? 'ยืนยันว่าข้อมูลถูกต้อง? รายการนี้จะถูกลบออกจากทะเบียนอุปกรณ์' : 'ยืนยันว่าข้อมูลไม่ถูกต้อง? ระบบจะไม่ลบรายการในทะเบียน')) return;
    busy(b, async () => { await api('brokenReview', { row: +b.dataset.row, ok }); st.inv = null; toast('บันทึกผลตรวจสอบแล้ว'); reload(); }); });
}
function returnDialog(no, reload) {
  const m = modal(`<h3>คืนอุปกรณ์ ${esc(no)}</h3><p class="hint">ใส่รหัสผ่านที่ตั้งไว้ตอนขอยืม และแนบภาพประกอบการคืน (สูงสุด 5 รูป)</p><div class="grid" style="grid-template-columns:1fr">${field('รหัสผ่านของรายการนี้', '<input type="password" id="rp" autocomplete="off">')}${field('ภาพประกอบการคืน', '<input type="file" id="rf" accept="image/*" multiple>', { hint: 'วันที่และเวลาคืนจะบันทึกอัตโนมัติ' })}</div><div class="actions"><button class="btn" id="rOk">ยืนยันการคืน</button><button class="btn ghost" id="rNo">ปิด</button></div>`);
  $('#rNo', m).onclick = closeModal;
  $('#rOk', m).onclick = e => busy(e.target, async () => {
    const fs = [...$('#rf').files].slice(0, 5); if (!fs.length) throw new Error('กรุณาแนบรูปภาพ');
    const files = await Promise.all(fs.map(f => fileToPayload(f, true)));
    await api('txReturn', { no, password: $('#rp').value, files }); closeModal(); toast('บันทึกการคืนเรียบร้อย'); reload(); });
}
function listTabs(d, manage, only) {
  const T = [['tx', 'ยืมอุปกรณ์/สารเคมี', d.tx], ['oven', 'ตู้อบ', d.oven], ['room', 'ห้องปฏิบัติการ', d.rooms], ['broken', 'แจ้งลบ', d.broken]];
  const pend = (k, x) => k === 'tx' ? !x.status : k === 'broken' ? !x.status : x.status === 'รอพิจารณา';
  return { T, pend, render: (k, filt) => { const arr = T.find(t => t[0] === k)[2].filter(x => !filt || pend(k, x)); return arr.length ? arr.map(x => L[k](x, manage)).join('') : '<div class="empty">ไม่มีรายการ</div>'; } };
}
function mountLists(root, d, manage, withFilter) {
  const lt = listTabs(d, manage); let cur = 'tx', filt = false;
  root.innerHTML = `<div class="tabs" role="tablist">${lt.T.map(t => `<button class="tab ${t[0] === cur ? 'on' : ''}" data-t="${t[0]}" role="tab">${t[1]} (${t[2].length})</button>`).join('')}</div>${withFilter ? '<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="pf"> แสดงเฉพาะรายการรอดำเนินการ</label>' : ''}<div class="list" id="lst"></div>`;
  const show = () => { $('#lst', root).innerHTML = lt.render(cur, filt); bindLists(root, () => route()); };
  root.onclick = e => { const t = e.target.closest('.tab'); if (t) { cur = t.dataset.t; $$('.tab', root).forEach(x => x.classList.toggle('on', x === t)); show(); } };
  const pf = $('#pf', root); if (pf) pf.onchange = () => { filt = pf.checked; show(); };
  show();
}
async function pHome() {
  $('#app').innerHTML = '<div class="loading">กำลังโหลดข้อมูล...</div>';
  const d = await api('dashboard');
  $('#app').innerHTML = `<div class="hero"><img src="${CFG.LOGO_SCHOOL}" alt="โลโก้โรงเรียน" referrerpolicy="no-referrer"><div><h1 style="margin:0">แดชบอร์ด</h1><p class="lead" style="margin:0">ภาพรวมการยืม การใช้ตู้อบ และการใช้ห้องปฏิบัติการ</p></div></div>
  <div class="stats"><div class="stat"><b>${d.stats.items}</b><span>รายการในทะเบียน</span></div><div class="stat red"><b>${d.stats.expired}</b><span>สารหมดอายุ</span></div><div class="stat"><b>${d.stats.txOpen}</b><span>รายการยืมที่ยังไม่คืน</span></div><div class="stat"><b>${d.stats.pending}</b><span>รอดำเนินการ</span></div></div><div id="ml"></div>`;
  mountLists($('#ml'), d, false, false);
}

/* Inventory */
async function pInventory() {
  $('#app').innerHTML = '<div class="loading">กำลังโหลด...</div>';
  const [cfg, inv] = await Promise.all([loadCfg(), loadInv(true)]); let editId = null;
  const manage = isStaff();
  const form = manage ? `<div class="card"><h2 class="sec" style="margin-top:0" id="ft">เพิ่มรายการอุปกรณ์/สารเคมี</h2><div class="grid">
    ${field('ประเภท', `<select id="iT">${opts(cfg.types, '', '— เลือก —')}</select>`)}
    <div>${field('ชื่ออุปกรณ์/สารเคมี', '<input type="text" id="iN" autocomplete="off">')}${richTools('iN')}</div>
    ${field('ขนาด', '<input type="number" id="iS" step="any" min="0" inputmode="decimal">', { req: false })}
    ${field('หน่วย', `<select id="iU">${opts(cfg.units, '', '— เลือก —')}</select>`)}
    ${field('ตู้ที่เก็บ', '<input type="text" id="iC">', { req: false })}
    ${field('วันหมดอายุ (ถ้ามี)', dateField('iE', { required: false }), { req: false })}</div>
    <div class="actions"><button class="btn" id="iSave">บันทึก</button><button class="btn ghost" id="iCancel" hidden>ยกเลิกการแก้ไข</button></div></div>` : `<p class="hint">เข้าสู่ระบบเพื่อเพิ่ม แก้ไข หรือลบรายการ</p>`;
  $('#app').innerHTML = pageHead('ระบบทะเบียนอุปกรณ์', 'ทุกคนสามารถดูทะเบียนได้ รายการที่หมดอายุจะแสดงเป็นสีแดง') + form + `<div class="card"><div class="grid" style="margin-bottom:12px"><input type="search" id="q" placeholder="ค้นหาชื่อ / ตู้ที่เก็บ" aria-label="ค้นหา"><select id="fT">${opts(cfg.types, '', 'ทุกประเภท')}</select></div><div class="tbl-wrap"><table><thead><tr><th>ลำดับที่</th><th>ประเภท</th><th>ชื่ออุปกรณ์/สารเคมี</th><th>ขนาด</th><th>หน่วย</th><th>ตู้ที่เก็บ</th><th>วันหมดอายุ</th>${manage ? '<th></th>' : ''}</tr></thead><tbody id="tb"></tbody></table></div></div>`;
  bindRich($('#app')); bindDates($('#app'));
  const draw = () => { const q = $('#q').value.toLowerCase(), t = $('#fT').value;
    const rows = inv.filter(i => (!t || i.type === t) && (i.name + i.cabinet).toLowerCase().includes(q));
    $('#tb').innerHTML = rows.map(i => `<tr class="${i.expired ? 'expired' : ''}"><td>${esc(i.id)}</td><td>${esc(i.type)}</td><td>${esc(i.name)}</td><td>${esc(i.size)}</td><td>${esc(i.unit)}</td><td>${esc(i.cabinet)}</td><td>${esc(fmtLong(i.expiry))}${i.expired ? ' (หมดอายุ)' : ''}</td>${manage ? `<td style="white-space:nowrap"><button class="btn ghost sm" data-e="${esc(i.id)}">แก้ไข</button> <button class="btn bad sm" data-d="${esc(i.id)}">ลบ</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="8" class="empty">ไม่พบรายการ</td></tr>`; };
  draw(); $('#q').oninput = draw; $('#fT').onchange = draw;
  if (!manage) return;
  const reset = () => { editId = null; ['iN', 'iS', 'iC'].forEach(i => $('#' + i).value = ''); $('#iT').value = ''; $('#iU').value = ''; $('#iE').dataset.v = ''; $('#iE').innerHTML = '<span class="hint">เลือกวันที่</span>'; $('#ft').textContent = 'เพิ่มรายการอุปกรณ์/สารเคมี'; $('#iCancel').hidden = true; };
  $('#iCancel').onclick = reset;
  $('#iSave').onclick = e => busy(e.target, async () => {
    const body = { type: $('#iT').value, name: $('#iN').value, size: $('#iS').value, unit: $('#iU').value, cabinet: $('#iC').value, expiry: getDate('iE') };
    if (!body.type || !body.name.trim() || !body.unit) throw new Error('กรุณากรอกประเภท ชื่อ และหน่วย');
    if (editId) await api('invUpdate', { ...body, id: editId }); else await api('invAdd', body);
    toast('บันทึกเรียบร้อย'); route(); });
  $('#tb').onclick = async e => {
    const ed = e.target.closest('[data-e]'), de = e.target.closest('[data-d]');
    if (ed) { const i = inv.find(x => x.id === ed.dataset.e); editId = i.id; $('#iT').value = i.type; $('#iN').value = i.name; $('#iS').value = i.size; $('#iU').value = i.unit; $('#iC').value = i.cabinet; const b = $('#iE'); b.dataset.v = i.expiry; b.textContent = i.expiry ? fmtLong(i.expiry) : 'เลือกวันที่'; $('#ft').textContent = 'แก้ไขรายการลำดับที่ ' + i.id; $('#iCancel').hidden = false; scrollTo({ top: 0, behavior: 'smooth' }); }
    if (de && await confirmBox('ลบรายการลำดับที่ ' + de.dataset.d + ' ออกจากทะเบียน?', 'ลบ')) busy(de, async () => { await api('invDelete', { id: de.dataset.d }); toast('ลบแล้ว'); route(); });
  };
}

/* Transaction */
async function pTransaction() {
  $('#app').innerHTML = '<div class="loading">กำลังโหลด...</div>';
  const [cfg, inv] = await Promise.all([loadCfg(), loadInv(true)]);
  const live = inv.filter(i => !i.expired);
  $('#app').innerHTML = datalists() + pageHead('ขอยืมอุปกรณ์ และสารเคมี', 'กรอกข้อมูลให้ครบ รายการที่ขอจะแสดงในแดชบอร์ด') + `<div class="card"><div class="grid">
    ${field('วันที่ใช้งาน', dateField('tD', { value: (() => { const n = thaiNow(); return `${pad(n.d)}/${pad(n.m)}/${n.y}`; })() }))}${field('เวลาที่ใช้งาน', timeField('tT'))}
    ${nameBlock('tb', 'ผู้ขอยืม')}${gradeBlock('tg')}${phoneField('tP')}
    ${field('ประเภท', `<select id="tTy">${opts(cfg.types, '', '— เลือก —')}</select>`)}</div>
    <h2 class="sec">รายการที่ต้องการยืม</h2><div class="tbl-wrap"><table class="items-t" style="min-width:640px"><thead><tr><th>อุปกรณ์/สารเคมี (ชื่อ ขนาด หน่วย)</th><th style="width:120px">จำนวนที่ยืม</th><th style="width:140px">หน่วย</th><th style="width:60px"></th></tr></thead><tbody id="itb"></tbody></table></div>
    <div class="actions"><button class="btn ghost" id="addI" type="button">+ เพิ่มรายการ</button><span class="hint" id="cnt" style="align-self:center"></span></div>
    <div class="grid" style="margin-top:14px">${field('วัตถุประสงค์การใช้', '<textarea id="tPu"></textarea>')}
    ${field('ห้องที่ใช้ (ถ้ามี)', `<select id="tR">${opts(cfg.rooms, '', '— ไม่ระบุ —')}</select>`, { req: false })}
    ${field('การเตรียม', `<select id="tPr">${opts(['เตรียมเอง', 'ให้ Lab boy เตรียม'], 'เตรียมเอง')}</select>`, { hint: 'ถ้าเลือก “ให้ Lab boy เตรียม” ข้อมูลจะส่งให้ Lab boy' })}
    ${field('สร้างรหัสผ่านสำหรับคืนอุปกรณ์', '<input type="password" id="tPw" autocomplete="new-password" minlength="4">', { hint: 'ใช้ยืนยันตอนอัปโหลดภาพคืนอุปกรณ์ (อย่างน้อย 4 ตัวอักษร) จดไว้ให้ดี' })}</div>
    <div class="actions"><button class="btn" id="tSend">ส่งคำขอยืม</button></div></div>`;
  bindDates($('#app')); bindPhone($('#app'));
  const optList = () => { const ty = $('#tTy').value; return live.filter(i => !ty || i.type === ty).map(i => `<option value="${esc(i.id)}" data-u="${esc(i.unit)}">${esc(i.name)} ${esc(i.size)} ${esc(i.unit)}</option>`).join(''); };
  const addRow = () => { const tr = document.createElement('tr'); tr.innerHTML = `<td><select class="it" aria-label="รายการ"><option value="">— เลือกรายการ —</option>${optList()}</select></td><td><input type="number" class="qt" min="0" step="any" inputmode="decimal" aria-label="จำนวน"></td><td><select class="un" aria-label="หน่วย">${opts(cfg.units)}</select></td><td><button type="button" class="btn bad sm rm" aria-label="ลบแถว">✕</button></td>`; $('#itb').appendChild(tr); count(); };
  const count = () => $('#cnt').textContent = `รวม ${$$('#itb tr').length} รายการ`;
  $('#addI').onclick = addRow; addRow();
  $('#tTy').onchange = () => $$('.it').forEach(s => { const v = s.value; s.innerHTML = `<option value="">— เลือกรายการ —</option>${optList()}`; s.value = v; });
  $('#itb').onclick = e => { if (e.target.closest('.rm')) { if ($$('#itb tr').length > 1) e.target.closest('tr').remove(); count(); } };
  $('#itb').onchange = e => { if (e.target.classList.contains('it')) { const o = e.target.selectedOptions[0]; if (o && o.dataset.u) $('.un', e.target.closest('tr')).value = o.dataset.u; } };
  $('#tSend').onclick = e => busy(e.target, async () => {
    const items = $$('#itb tr').map(tr => ({ id: $('.it', tr).value, qty: $('.qt', tr).value, unit: $('.un', tr).value }));
    if (items.some(i => !i.id || !(+i.qty > 0))) throw new Error('กรุณาเลือกรายการและกรอกจำนวนให้ครบทุกแถว');
    if (!getDate('tD')) throw new Error('กรุณาเลือกวันที่ใช้งาน'); if (!$('#tTy').value) throw new Error('กรุณาเลือกประเภท');
    const r = await api('txSubmit', { usedDate: getDate('tD'), usedTime: getTime('tT'), borrower: getName('tb'), grade: getGrade('tg'), phone: getPhone('tP'), type: $('#tTy').value, items, purpose: $('#tPu').value, room: $('#tR').value, prep: $('#tPr').value, password: $('#tPw').value });
    const m = modal(`<h3>ส่งคำขอเรียบร้อย</h3><p>เลขที่รายการ: <b>${esc(r.no)}</b></p><p class="hint">เก็บเลขที่และรหัสผ่านไว้ใช้ตอนคืนอุปกรณ์</p><div class="actions"><button class="btn" id="ok">ไปที่แดชบอร์ด</button></div>`); $('#ok', m).onclick = () => { closeModal(); location.hash = '#/'; };
  });
}

/* Broken */
async function pBroken() {
  $('#app').innerHTML = '<div class="loading">กำลังโหลด...</div>';
  const inv = await loadInv(true), types = [...new Set(inv.map(i => i.type))];
  $('#app').innerHTML = datalists() + pageHead('แจ้งลบ (สารหมด / อุปกรณ์ชำรุด แตกหัก)', 'เมื่อ admin ครู หรือ Lab boy ตรวจสอบว่าถูกต้อง รายการจะถูกลบออกจากทะเบียน') + `<div class="card"><div class="grid">
    ${nameBlock('bb', 'ผู้แจ้ง')}${gradeBlock('bg')}${phoneField('bP')}
    ${field('ประเภท', `<select id="bT">${opts(types, '', '— เลือก —')}</select>`)}
    ${field('ชื่ออุปกรณ์/สารเคมี', '<select id="bN" disabled><option value="">— เลือกประเภทก่อน —</option></select>')}
    ${field('ขนาด', '<input type="text" id="bS" readonly>', { req: false })}${field('หน่วย', '<input type="text" id="bU" readonly>', { req: false })}
    ${field('ตู้ที่เก็บ', '<input type="text" id="bC" readonly>', { req: false })}${field('วันหมดอายุ', '<input type="text" id="bE" readonly>', { req: false })}</div>
    <div class="actions"><button class="btn" id="bSend">ส่งแจ้ง</button></div></div>`;
  bindPhone($('#app'));
  $('#bT').onchange = () => { const l = inv.filter(i => i.type === $('#bT').value); $('#bN').disabled = !l.length; $('#bN').innerHTML = '<option value="">— เลือก —</option>' + l.map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${esc(i.size)} ${esc(i.unit)})</option>`).join(''); fill(); };
  const fill = () => { const i = inv.find(x => x.id === $('#bN').value) || {}; $('#bS').value = i.size || ''; $('#bU').value = i.unit || ''; $('#bC').value = i.cabinet || ''; $('#bE').value = i.expiry ? fmtLong(i.expiry) : ''; };
  $('#bN').onchange = fill;
  $('#bSend').onclick = e => busy(e.target, async () => { if (!$('#bN').value) throw new Error('กรุณาเลือกอุปกรณ์/สารเคมี');
    await api('brokenSubmit', { reporter: getName('bb'), grade: getGrade('bg'), phone: getPhone('bP'), invId: $('#bN').value }); toast('ส่งแจ้งเรียบร้อย รอการตรวจสอบ'); location.hash = '#/'; });
}

/* Oven */
async function pOven() {
  const n = thaiNow(), today = `${pad(n.d)}/${pad(n.m)}/${n.y}`;
  $('#app').innerHTML = datalists() + pageHead('ขอใช้ตู้อบ', 'ช่วงเวลาที่ทับซ้อนกับผู้ลงทะเบียนก่อนหน้า ระบบจะยกเลิกคำขอของผู้ลงทะเบียนล่าสุดทันที') + `<div class="card"><div class="grid">
    ${nameBlock('ob', 'ชื่อผู้ยืม')}${gradeBlock('og')}${phoneField('oP')}
    ${field('วันที่เริ่มใช้', dateField('oD1', { value: today }))}${field('เวลาที่เริ่มใช้', timeField('oT1', '08:00'))}
    ${field('วันที่สิ้นสุดการใช้', dateField('oD2', { value: today }))}${field('เวลาที่สิ้นสุดการใช้', timeField('oT2', '16:00'))}
    ${field('อุณหภูมิที่อบ (°C)', '<input type="number" id="oTe" step="any" inputmode="decimal">')}
    <div><b>รวมเวลาอบ</b><div id="oTot" class="badge" style="margin-top:8px"></div></div></div>
    <div style="margin-top:12px">${field('วัตถุประสงค์การใช้', '<textarea id="oPu"></textarea>')}</div>
    <div class="actions"><button class="btn" id="oSend">ส่งคำขอ</button></div></div><h2 class="sec">ตารางการใช้ตู้อบ</h2><div id="ol" class="list"></div>`;
  bindDates($('#app')); bindPhone($('#app'));
  const parse = (d, t) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d); return m ? Date.UTC(+m[3] - 543, +m[2] - 1, +m[1], +t.slice(0, 2), +t.slice(3)) / 60000 : NaN; };
  const tot = () => { const m = parse(getDate('oD2'), getTime('oT2')) - parse(getDate('oD1'), getTime('oT1')); $('#oTot').textContent = isNaN(m) ? '—' : m <= 0 ? 'เวลาไม่ถูกต้อง' : `${m >= 1440 ? Math.floor(m / 1440) + ' วัน ' : ''}${Math.floor(m % 1440 / 60)} ชั่วโมง ${m % 60} นาที`; };
  $('#app').addEventListener('change', tot); tot();
  $('#oSend').onclick = e => busy(e.target, async () => { const r = await api('ovenSubmit', { borrower: getName('ob'), grade: getGrade('og'), phone: getPhone('oP'), startDate: getDate('oD1'), startTime: getTime('oT1'), endDate: getDate('oD2'), endTime: getTime('oT2'), temp: $('#oTe').value, purpose: $('#oPu').value }); toast('ส่งคำขอแล้ว รวมเวลาอบ ' + r.total); route(); });
  api('dashboard').then(d => { $('#ol').innerHTML = d.oven.length ? d.oven.slice(0, 30).map(o => L.oven(o, false)).join('') : '<div class="empty">ยังไม่มีรายการ</div>'; }).catch(() => {});
}

/* Rooms */
async function pRooms() {
  const n = thaiNow(), today = `${pad(n.d)}/${pad(n.m)}/${n.y}`;
  $('#app').innerHTML = '<div class="loading">กำลังโหลด...</div>';
  const tt = await api('timetable');
  const days = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];
  $('#app').innerHTML = datalists() + pageHead('ขอใช้ห้องเรียน (นอกตารางเรียน)', 'ระบบเทียบกับตารางเรียนและการจองอื่น ๆ หากเวลาทับกันจะบันทึกไม่ได้') + `<div class="card"><div class="grid">
    ${nameBlock('rb', 'ชื่อผู้ขอ')}${gradeBlock('rg')}${phoneField('rP')}
    ${field('วันที่ขอใช้', dateField('rD', { value: today }))}${field('เวลาที่เริ่มต้นใช้', timeField('rT1', '16:30'))}${field('เวลาสิ้นสุดการใช้', timeField('rT2', '18:00'))}</div>
    <div id="clash" class="hint" style="margin:10px 0"></div>
    <div class="grid">${nameBlock('rs', 'ครูผู้ควบคุม')}${field('เอกสารบันทึกข้อความ (ถ้ามี)', '<input type="file" id="rF" accept="image/*,application/pdf">', { req: false, hint: 'ไฟล์ PDF หรือภาพ 1 ไฟล์' })}</div>
    <div style="margin-top:12px">${field('วัตถุประสงค์การใช้งาน', '<textarea id="rPu"></textarea>')}</div>
    <div class="actions"><button class="btn" id="rSend">ส่งคำขอ</button></div></div>
    <h2 class="sec">ตารางการใช้ห้องตามตารางเรียน</h2><div class="tabs" id="dtabs">${days.map((d, i) => `<button class="tab ${i ? '' : 'on'}" data-d="${d}">${d}</button>`).join('')}</div><div class="tbl-wrap"><table><thead><tr><th>วัน</th><th>รหัสวิชา</th><th>ชื่อรายวิชา</th><th>ครูผู้สอน</th><th>เริ่ม</th><th>สิ้นสุด</th></tr></thead><tbody id="ttb"></tbody></table></div>
    <h2 class="sec">รายการขอใช้ห้องนอกตารางเรียน</h2><div id="rl" class="list"></div>`;
  bindDates($('#app')); bindPhone($('#app'));
  const showDay = d => { const r = tt.filter(x => x[0].includes(d)); $('#ttb').innerHTML = r.map(x => `<tr>${x.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="6" class="empty">ไม่มีคาบเรียน</td></tr>'; };
  showDay('จันทร์'); $('#dtabs').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; $$('#dtabs .tab').forEach(x => x.classList.toggle('on', x === b)); showDay(b.dataset.d); };
  const wd = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const check = () => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(getDate('rD')); if (!m) return; const dn = wd[new Date(+m[3] - 543, +m[2] - 1, +m[1]).getDay()], a = getTime('rT1'), b = getTime('rT2');
    const hit = tt.filter(x => x[0].includes(dn) && a < x[5].replace('.', ':').slice(0, 5).padStart(5, '0') && x[4].replace('.', ':').slice(0, 5).padStart(5, '0') < b);
    $('#clash').innerHTML = `วัน${dn} ` + (b <= a ? '<span class="badge bad">เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น</span>' : hit.length ? `<span class="badge bad">ทับกับตารางเรียน: ${hit.map(x => esc(x[2])).join(', ')}</span>` : '<span class="badge ok">ไม่ทับกับตารางเรียน</span>'); };
  $('#app').addEventListener('change', check); check();
  $('#rSend').onclick = e => busy(e.target, async () => { const f = $('#rF').files[0], file = f ? await fileToPayload(f) : null;
    await api('roomSubmit', { requester: getName('rb'), grade: getGrade('rg'), phone: getPhone('rP'), date: getDate('rD'), startTime: getTime('rT1'), endTime: getTime('rT2'), supervisor: getName('rs'), purpose: $('#rPu').value, file }); toast('ส่งคำขอเรียบร้อย'); route(); });
  api('dashboard').then(d => { $('#rl').innerHTML = d.rooms.length ? d.rooms.slice(0, 30).map(o => L.room(o, false)).join('') : '<div class="empty">ยังไม่มีรายการ</div>'; }).catch(() => {});
}

/* Approvals */
async function pApprovals() {
  if (!isStaff()) { toast('กรุณาเข้าสู่ระบบก่อน', true); location.hash = '#/login'; return; }
  $('#app').innerHTML = '<div class="loading">กำลังโหลด...</div>';
  const d = await api('dashboard');
  $('#app').innerHTML = pageHead('ระบบอนุมัติ', `ผู้ใช้งาน: ${esc(st.user.name)} (${ROLES[st.user.role]}) — อนุมัติการยืม ใช้ห้อง ใช้ตู้อบ และตรวจสอบการแจ้งลบ`) + '<div id="ml"></div>';
  mountLists($('#ml'), d, true, true);
}

/* ---------- Router ---------- */
const ROUTES = { '/': pHome, '/login': pLogin, '/inventory': pInventory, '/transaction': pTransaction, '/oven': pOven, '/schedules': pRooms, '/broken': pBroken, '/approvals': pApprovals };
async function route() {
  const r = location.hash.slice(1) || '/'; renderChrome(); menu(false); closeModal();
  try { await (ROUTES[r] || pHome)(); } catch (e) { $('#app').innerHTML = `<div class="card"><h1>เกิดข้อผิดพลาด</h1><p>${esc(e.message)}</p><a class="btn" href="#/">กลับหน้าหลัก</a></div>`; }
  scrollTo(0, 0);
}
$('#logoSys').src = CFG.LOGO_SYSTEM; $('#logoSys').referrerPolicy = 'no-referrer';
$('#menuBtn').onclick = () => menu(!$('#drawer').classList.contains('open'));
$('#scrim').onclick = () => menu(false);
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { menu(false); closeModal(); } });
window.addEventListener('hashchange', route);
route();
})();
