/* =====================================================================
   SCI108 — app shell, login, routing
   ===================================================================== */
(function (w) {
  'use strict';
  var U = w.U, App = w.App, UI = App.UI;
  var CFG = App.cfg;

  var ROUTES = {
    dashboard: { title: 'แดชบอร์ด', view: function () { return App.viewDashboard; } },
    inventory: { title: 'ทะเบียนอุปกรณ์', view: function () { return App.viewInventory; } },
    transaction: { title: 'ขอยืมอุปกรณ์และสารเคมี', view: function () { return App.viewBorrow; } },
    oven: { title: 'ขอใช้ตู้อบ', view: function () { return App.viewOven; } },
    schedules: { title: 'ขอใช้ห้องเรียน', view: function () { return App.viewRoom; } },
    broken: { title: 'แจ้งลบ / แจ้งชำรุด', view: function () { return App.viewBroken; } },
    approvals: { title: 'อนุมัติและติดตาม', view: function () { return App.viewApprovals; } }
  };

  var PUBLIC_ROUTES = {}; // ทุกหน้าต้องเข้าสู่ระบบ

  // สิทธิ์: อนุมัติ และเพิ่ม/แก้ไขทะเบียน เฉพาะ Admin (ครูผู้สอน/Lab Boy ใช้บริการขอยืม ขอใช้ และแจ้งชำรุด)
  var baseCan = App.can;
  App.can = function (action) {
    if (!App.user) return false;
    if (action === 'approve' || action === 'inventory.write') return App.user.role === 'admin';
    return baseCan ? baseCan.apply(App, arguments) : false;
  };

  // ช่องชื่อ: ใส่ชื่อผู้เข้าสู่ระบบให้อัตโนมัติ (ล็อกไว้) กด "เปลี่ยนชื่อ" เพื่อแก้ไข
  UI.userNameField = function (label) {
    var nm = (App.user && App.user.name) || '';
    return '<div class="field"><label class="lbl" for="f-name">' + U.esc(label) + ' <span class="req">*</span></label>' +
      '<div class="row" style="gap:8px;flex-wrap:nowrap"><input type="text" id="f-name" name="name" value="' + U.esc(nm) + '" readonly autocomplete="name" style="flex:1;min-width:0" />' +
      '<button type="button" class="btn btn--sm" onclick="var i=this.parentNode.querySelector(\'input\');i.readOnly=false;i.focus();i.select();this.style.display=\'none\'">เปลี่ยนชื่อ</button></div>' +
      '<div class="hint">ใช้ชื่อของผู้เข้าสู่ระบบ — กด "เปลี่ยนชื่อ" หากขอแทนผู้อื่น</div></div>';
  };

  var NAV = [
    { group: 'ภาพรวม', items: [['dashboard', 'แดชบอร์ด', 'grid']] },
    { group: 'ทะเบียนและคลัง', items: [['inventory', 'ทะเบียนอุปกรณ์', 'box']] },
    {
      group: 'บริการยืม–ใช้', items: [
        ['transaction', 'ขอยืมอุปกรณ์/สารเคมี', 'flask'],
        ['oven', 'ขอใช้ตู้อบ', 'oven'],
        ['schedules', 'ขอใช้ห้องเรียน', 'calendar']
      ]
    },
    { group: 'รายงาน', items: [['broken', 'แจ้งลบ / แจ้งชำรุด', 'alert']] },
    { group: 'ผู้ดูแล', items: [['approvals', 'อนุมัติและติดตาม', 'inbox']] }
  ];

  function currentRoute() {
    var h = (w.location.hash || '').replace(/^#\/?/, '').trim();
    if (!h) return App.user ? 'dashboard' : 'transaction';
    if (h.indexOf('sci108/') === 0) h = h.slice(7);
    h = h.replace(/\/+$/, '');
    if (h === 'login') return 'login';
    if (ROUTES[h]) return h;
    return App.user ? 'dashboard' : 'transaction';
  }

  App.navigate = function (route) {
    if (w.location.hash === '#/' + route) { render(); return; }
    w.location.hash = '#/' + route;
  };

  /* =====================================================================
     LOGIN
     ===================================================================== */
  function loginView() {
    var role = 'teacher';
    var demo = App.isDemo();
    var html =
      '<div class="login">' +
      '<section class="login__brand">' +
      '<div class="brandmark"><img src="' + CFG.LOGO_MAIN + '" alt="โลโก้ SCI108" onerror="this.style.visibility=\'hidden\'" />' +
      '<div><div class="brandmark__t">SCI108 · LIMS</div><div class="brandmark__s">' + U.esc(CFG.UNIT) + '</div></div></div>' +
      '<div><h2 class="login__title">ระบบบริหาร<br />ห้องปฏิบัติการเคมี (กลาง)<span>SCI108</span></h2>' +
      '<p class="login__lead">' + U.esc(CFG.UNIT) + ' ' + U.esc(CFG.SCHOOL) + '</p>' +
      '<ul class="login__points">' +
      ['ทะเบียนอุปกรณ์และสารเคมี พร้อมแจ้งเตือนวันหมดอายุ', 'ขอยืม–คืนอุปกรณ์ อนุมัติ และติดตามสถานะได้ในระบบเดียว',
        'จองตู้อบและห้องปฏิบัติการนอกตารางเรียน ตรวจเวลาทับซ้อนอัตโนมัติ'].map(function (t) {
          return '<li><span class="dot">' + U.icon('check') + '</span><span>' + U.esc(t) + '</span></li>';
        }).join('') +
      '</ul></div>' +
      '<div class="login__foot"><img src="' + CFG.LOGO_ALT + '" alt="" onerror="this.style.display=\'none\'" />' +
      '<span>© 2026 LIMS (Laboratory Information System) PHUKHIEO SCHOOL SCI108 ' +
      '<a href="' + U.esc(CFG.OWNER_LINK) + '" target="_blank" rel="noopener">' + U.esc(CFG.OWNER_NAME) + '</a></span></div>' +
      '</section>' +

      '<section class="login__panel"><div class="login__card">' +
      '<h1>เข้าสู่ระบบ</h1><p class="sub">เลือกตำแหน่ง แล้วกรอกชื่อผู้ใช้และรหัสผ่าน</p>' +
      (demo ? '<div class="banner banner--info">' + U.icon('info') + '<div><b>โหมดสาธิต</b> — ข้อมูลตัวอย่างในเบราว์เซอร์<br>ยังไม่เชื่อมต่อฐานข้อมูล Google Sheets</div></div>' : '') +
      '<div id="login-err"></div>' +
      '<div class="role-picker" role="group" aria-label="เลือกตำแหน่ง">' +
      [['admin', 'ผู้ดูแลระบบ', 'shield'], ['teacher', 'ครูผู้สอน', 'user']].map(function (r) {
        return '<button type="button" class="role-btn" data-role="' + r[0] + '" aria-pressed="' + (r[0] === role ? 'true' : 'false') + '">' +
          U.icon(r[2]) + '<span>' + r[1] + '</span></button>';
      }).join('') + '</div>' +

      '<form id="login-form" novalidate>' +
      '<div class="field"><label class="lbl" for="lg-user">Username</label>' +
      '<input id="lg-user" name="username" type="text" autocomplete="username" required placeholder="ชื่อผู้ใช้ตามแผ่นงาน admin" /></div>' +
      '<div class="field"><label class="lbl" for="lg-pass">Password</label>' +
      '<div style="position:relative"><input id="lg-pass" name="password" type="password" autocomplete="current-password" required placeholder="รหัสผ่าน" style="padding-right:44px" />' +
      '<button type="button" class="btn btn--icon btn--ghost" id="lg-eye" aria-label="แสดงรหัสผ่าน" style="position:absolute;right:2px;top:2px;height:38px">' +
      U.icon('info') + '</button></div></div>' +
      '<button class="btn btn--primary btn--block btn--lg" type="submit" data-login>' + U.icon('logout') + 'เข้าสู่ระบบ</button>' +
      '</form>' +

      '<p class="note" style="margin-top:18px;text-align:center">' +
      (demo ? 'บัญชีสาธิต: <b>admin / teacher</b> รหัสผ่าน <b>1234</b>' : 'ต้องเข้าสู่ระบบก่อนใช้งานทุกบริการ · หากไม่สามารถเข้าใช้ได้ โปรดติดต่อผู้ดูแลระบบ SCI108') + '</p>' +
      '</div></section></div>';

    return html;
  }

  function mountLogin(root) {
    var role = 'teacher';
    var form = root.querySelector('#login-form');
    var err = root.querySelector('#login-err');

    U.qsa('[data-role]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        role = b.getAttribute('data-role');
        U.qsa('[data-role]', root).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      });
    });
    root.querySelector('#lg-eye').addEventListener('click', function () {
      var p = root.querySelector('#lg-pass');
      p.type = p.type === 'password' ? 'text' : 'password';
      p.focus();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var user = form.username.value.trim();
      var pass = form.password.value;
      err.innerHTML = '';
      if (!user || !pass) {
        err.innerHTML = '<div class="banner banner--danger">' + U.icon('alert') + '<div>กรุณากรอกชื่อผู้ใช้และรหัสผ่าน</div></div>';
        return;
      }
      var btn = root.querySelector('[data-login]');
      U.withBusy(btn, function () {
        return App.login(role, user, pass).then(function () {
          U.toast('เข้าสู่ระบบเรียบร้อย', 'ok');
          if (currentRoute() === 'login') w.location.hash = '#/dashboard';
          else render();
        });
      }, 'กำลังตรวจสอบสิทธิ์…').catch(function (e2) {
        err.innerHTML = '<div class="banner banner--danger">' + U.icon('alert') + '<div>' + U.esc(e2.message) + '</div></div>';
      });
    });
    form.username.focus();
  }

  /* =====================================================================
     SHELL
     ===================================================================== */
  function navHtml(route) {
    var groups = NAV.map(function (g) {
      var items = g.items.filter(function (it) { return App.user && (it[0] !== 'approvals' || App.user.role === 'admin'); });
      return { group: g.group, items: items };
    }).filter(function (g) { return g.items.length; });
    return groups.map(function (g) {
      return '<div class="navgroup"><div class="navgroup__t">' + U.esc(g.group) + '</div>' +
        g.items.map(function (it) {
          return '<a class="navlink' + (route === it[0] ? ' is-active' : '') + '" href="#/' + it[0] + '" data-nav="' + it[0] + '">' +
            U.icon(it[2]) + '<span>' + U.esc(it[1]) + '</span>' +
            (it[0] === 'approvals' ? '<span class="navlink__badge hidden" id="nav-badge">0</span>' : '') + '</a>';
        }).join('') + '</div>';
    }).join('') +
      '<div class="navfoot">SCI108 LIMS v' + U.esc(CFG.VERSION) + '<br>' + U.esc(CFG.UNIT) + '<br>' + U.esc(CFG.SCHOOL) + '</div>';
  }

  function shellHtml(route) {
    return '<header class="topbar">' +
      '<button class="topbar__menu" id="nav-toggle" aria-label="เปิดเมนู" aria-expanded="false">' + U.icon('menu') + '</button>' +
      '<div class="topbar__brand"><img src="' + CFG.LOGO_MAIN + '" alt="" onerror="this.style.display=\'none\'" />' +
      '<div style="min-width:0"><div class="topbar__tt">ระบบบริหารห้องปฏิบัติการเคมี (กลาง) SCI108</div>' +
      '<div class="topbar__ts">' + U.esc(CFG.UNIT) + ' · ' + U.esc(CFG.SCHOOL) + '</div></div></div>' +
      '<div class="topbar__right">' +
      (App.user ? '' :
        '<span class="userchip userchip--guest"><span class="avatar">' + U.icon('user') + '</span>' +
        '<span style="text-align:left"><span class="userchip__n">ผู้เยี่ยมชม</span>' +
        '<span class="userchip__r">ใช้งานได้โดยไม่ต้องล็อกอิน</span></span></span>' +
        '<a class="btn btn--sm btn--primary" href="#/login">เข้าสู่ระบบเจ้าหน้าที่</a>') +
      (App.user ? ('<button class="userchip" id="userchip" aria-haspopup="true" aria-expanded="false">' +
      '<span class="avatar">' + U.esc(U.initials(App.user.name)) + '</span>' +
      '<span style="text-align:left"><span class="userchip__n">' + U.esc(App.user.name) + '</span><span class="userchip__r">' + U.esc(App.roleShort(App.user.role)) + '</span></span>' +
      U.icon('chevronDown') + '</button>' +
      '<div class="dropdown hidden" id="userdd">' +
      '<div class="dropdown__head"><b>' + U.esc(App.user.name) + '</b><span>' + U.esc(App.roleLabel(App.user.role)) + ' · ' + U.esc(App.user.username) + '</span></div>' +
      '<button data-dd="logout">' + U.icon('logout') + 'ออกจากระบบ</button></div>') : '') +
      '</div></header>' +
      '<div class="shell"><aside class="sidenav" id="sidenav" aria-label="เมนูหลัก">' + navHtml(route) + '</aside>' +
      '<div class="nav-scrim" id="nav-scrim"></div>' +
      '<main class="main" id="main"></main></div>' +
      '<footer class="appfoot">' +
      '<span>© 2026 LIMS (Laboratory Information System) PHUKHIEO SCHOOL SCI108</span>' +
      '<a href="' + U.esc(CFG.OWNER_LINK) + '" target="_blank" rel="noopener">' + U.esc(CFG.OWNER_NAME) + '</a>' +
      '<span class="spacer"></span><span>' + (App.isDemo() ? 'โหมดสาธิต' : 'เชื่อมต่อ Google Sheets') + ' · v' + U.esc(CFG.VERSION) + '</span>' +
      '</footer>';
  }

  function mountShell(route) {
    var toggle = document.getElementById('nav-toggle');
    var nav = document.getElementById('sidenav');
    var scrim = document.getElementById('nav-scrim');
    function openNav(on) {
      nav.classList.toggle('is-open', on);
      scrim.classList.toggle('is-on', on);
      toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
      document.body.classList.toggle('is-locked', on);
    }
    toggle.addEventListener('click', function () { openNav(!nav.classList.contains('is-open')); });
    scrim.addEventListener('click', function () { openNav(false); });

    U.qsa('[data-nav]').forEach(function (a) {
      a.addEventListener('click', function () { openNav(false); });
    });

    var chip = document.getElementById('userchip');
    var dd = document.getElementById('userdd');
    if (!chip || !dd) { App.refreshPending(); return; }
    chip.addEventListener('click', function (e) {
      e.stopPropagation();
      dd.classList.toggle('hidden');
      chip.setAttribute('aria-expanded', dd.classList.contains('hidden') ? 'false' : 'true');
    });
    document.addEventListener('click', function () { dd.classList.add('hidden'); });
    dd.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-dd]');
      if (!b) return;
      dd.classList.add('hidden');
      if (b.getAttribute('data-dd') === 'logout') {
        U.confirm({ title: 'ออกจากระบบ', message: 'ต้องการออกจากระบบ SCI108 หรือไม่', okText: 'ออกจากระบบ' }).then(function (ok) {
          if (ok) App.logout();
        });
      }
    });

    App.refreshPending();
  }

  /* =====================================================================
     ROUTER
     ===================================================================== */
  function render() {
    var route = currentRoute();
    var boot = document.getElementById('boot');
    if (boot) boot.remove();
    var app = document.getElementById('app');

    if (route === 'login') {
      if (App.user) { route = 'dashboard'; }
      else {
        app.innerHTML = loginView();
        mountLogin(app);
        document.title = 'เข้าสู่ระบบ · SCI108';
        return;
      }
    }
    if (!App.user && !PUBLIC_ROUTES[route]) {
      app.innerHTML = loginView();
      mountLogin(app);
      document.title = 'เข้าสู่ระบบ · SCI108';
      return;
    }

    if (route === 'approvals' && App.user.role !== 'admin') route = 'dashboard';
    app.innerHTML = shellHtml(route);
    mountShell(route);
    document.title = ROUTES[route].title + ' · SCI108';
    var main = document.getElementById('main');
    var view = ROUTES[route].view();
    main.innerHTML = view.render();
    if (view.mount) view.mount(main);
    w.scrollTo(0, 0);
  }

  App.refreshPending = function () {
    if (!App.user) return;
    App.call('bootstrap').then(function (d) {
      var b = document.getElementById('nav-badge');
      if (!b) return;
      var n = d.pending || 0;
      b.textContent = n > 99 ? '99+' : n;
      b.classList.toggle('hidden', !n);
    }).catch(function () { });
  };

  w.addEventListener('hashchange', render);
  w.addEventListener('resize', U.debounce(function () {
    if (w.innerWidth > 1024) {
      var nav = document.getElementById('sidenav');
      var scrim = document.getElementById('nav-scrim');
      if (nav) nav.classList.remove('is-open');
      if (scrim) scrim.classList.remove('is-on');
      document.body.classList.remove('is-locked');
    }
  }, 150));

  /* ---------- boot ---------- */
  function boot() {
    var app = document.getElementById('app');
    if (App.isDemo()) {
      // โหมดสาธิต: ไม่คง session ข้ามการโหลดหน้า
      App.token = '';
      U.store.del('sci108_token');
      App.ensureMeta().catch(function () { }).then(render);
      return;
    }
    if (!App.token) {
      App.ensureMeta().catch(function () { }).then(render);
      return;
    }
    App.bootstrap().then(function () {
      if (!w.location.hash || currentRoute() === 'login') w.location.hash = '#/dashboard';
      render();
    }).catch(function () {
      App.setSession('', null);
      render();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
