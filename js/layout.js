/* =========================================================
   ختم — الهيدر والفوتر والقائمة (layout.js)
   هوية نقابة المهندسين بالبحيرة: شعار حقيقي + قائمة جانبية للموبايل
   ========================================================= */
const Layout = (() => {
  const LINKS = [
    ['index.html', 'الرئيسية'],
    ['list.html?type=news', 'الأخبار'],
    ['list.html?type=committee', 'اللجان'],
    ['list.html?type=offer', 'العروض'],
    ['list.html?type=job', 'الوظائف'],
    ['list.html?type=book', 'المكتبة'],
    ['list.html?type=edu', 'خدمات تعليمية'],
    ['assistant.html', 'المساعد'],
    ['contact.html', 'تواصل']
  ];
  const FOOT_LINKS = [
    ['list.html?type=news', 'الأخبار والإعلانات'],
    ['list.html?type=committee', 'اللجان النوعية'],
    ['list.html?type=offer', 'العروض والخصومات'],
    ['list.html?type=job', 'الوظائف وفرص العمل']
  ];
  const FOOT_SERVICES = [
    ['verify.html', 'التحقق من العضوية'],
    ['assistant.html', 'المساعد الذكي'],
    ['requests.html', 'تتبع الطلبات'],
    ['contact.html', 'الشكاوى والمقترحات']
  ];
  const LOGO = 'assets/brand/syndicate-logo.jpg';

  const brandHtml = (tag = 'a') => {
    const inner = '<img class="brand__logo" src="' + LOGO + '" alt="" width="44" height="44">' +
      '<span class="brand__text"><span class="brand__name">ختم</span>' +
      '<span class="brand__sub">نقابة المهندسين بالبحيرة</span></span>';
    return tag === 'a'
      ? '<a class="brand" href="index.html" aria-label="ختم — الصفحة الرئيسية">' + inner + '</a>'
      : '<div class="brand">' + inner + '</div>';
  };

  function portalOf(me) {
    if (me.role === 'member') return ['member.html', 'كارت العضو'];
    if (me.role === 'editor') return ['admin-content.html', 'لوحة المحتوى'];
    return ['admin.html', 'لوحة التحكم'];
  }

  function accountHtml(me, drawer = false) {
    if (drawer) {
      if (!me) {
        return '<a class="nav-account__link" href="register.html">حساب جديد</a>' +
          '<a class="btn btn-block" href="login.html">دخول</a>';
      }
      const [href, label] = portalOf(me);
      return '<a class="nav-account__link" href="' + href + '">' + Icons.svg('user', 'icon icon-sm') + esc(label) + '</a>' +
        '<button class="btn btn-secondary btn-block" data-logout type="button">' + Icons.svg('logout', 'icon icon-sm') + ' خروج</button>';
    }
    if (!me) {
      return '<a class="account__link account__link--register" href="register.html">حساب جديد</a>' +
        '<a class="btn" href="login.html">دخول</a>';
    }
    const [href, label] = portalOf(me);
    return '<a class="account__link" href="' + href + '">' + Icons.svg('user', 'icon icon-sm') + esc(label) + '</a>' +
      '<button class="btn btn-secondary" id="logout-btn" data-logout type="button">خروج</button>';
  }

  function compactAccountHtml(me) {
    if (!me) {
      return '<a class="account__link account__link--register" href="register.html">حساب جديد</a>' +
        '<a class="btn" href="login.html">دخول</a>';
    }
    const [href, label] = portalOf(me);
    return '<a class="account__link" href="' + href + '">' + Icons.svg('user', 'icon icon-sm') + esc(label) + '</a>';
  }

  function currentHere() {
    const seg = location.pathname.split('/').pop();
    return (seg || 'index.html') + location.search;
  }

  function markActive(selector) {
    const here = currentHere();
    $$(selector).forEach(a => {
      const href = a.getAttribute('href');
      if (href === here || (here === 'index.html' && href === 'index.html')) a.setAttribute('aria-current', 'page');
    });
  }

  function footerHtml() {
    return '<footer class="site-footer"><span class="tri-strip" aria-hidden="true"></span><div class="wrap">' +
      '<div class="footer-grid">' +
      '<div class="footer-brand">' + brandHtml('div') +
      '<p>نموذج أولي تجريبي لمنصة «ختم» المقدَّم لمسابقة رواد الهندسة الرقمية. جميع الأسماء والبيانات والإجابات المعروضة وهمية، ولا تمثل النقابة رسميًا.</p></div>' +
      '<div class="footer-col"><h3>الأقسام</h3><ul>' +
      FOOT_LINKS.map(([h, l]) => '<li><a href="' + h + '">' + l + '</a></li>').join('') +
      '</ul></div>' +
      '<div class="footer-col"><h3>خدمات الأعضاء</h3><ul>' +
      FOOT_SERVICES.map(([h, l]) => '<li><a href="' + h + '">' + l + '</a></li>').join('') +
      '</ul></div></div>' +
      '<div class="footer-bottom"><span>© 2026 منصة ختم — نموذج تجريبي لأغراض المسابقة.</span>' +
      '<span>نقابة المهندسين بالبحيرة <span class="dot">•</span> بيانات تجريبية بالكامل</span></div>' +
      '</div></footer>';
  }

  function publicBottomHtml(me) {
    const items = [
      ['index.html', 'الرئيسية', 'home'],
      ['index.html#services', 'الأقسام', 'content'],
      ['verify.html', 'تحقق', 'verify'],
      ['assistant.html', 'المساعد', 'assistant']
    ];
    if (me) {
      const [href, label] = portalOf(me);
      items.push([href, label, 'user']);
    } else {
      items.push(['login.html', 'حسابي', 'user']);
    }
    return '<nav class="bottom-nav bottom-nav--public" aria-label="تنقل سريع">' +
      items.map(([href, label, icon]) =>
        '<a href="' + href + '">' + Icons.svg(icon, 'icon') + '<span>' + esc(label) + '</span></a>').join('') +
      '</nav>';
  }

  function wireHeader() {
    const btn = $('.menu-btn');
    const nav = $('#site-nav');
    const scrim = $('.nav-scrim');
    if (btn && nav) {
      const closeBtn = $('.nav-close', nav);
      const openNav = () => {
        nav.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        btn.setAttribute('aria-label', 'إغلاق القائمة');
        if (scrim) scrim.hidden = false;
        document.body.classList.add('nav-open');
        if (closeBtn) closeBtn.focus();
      };
      const closeNav = refocus => {
        if (!nav.classList.contains('open')) return;
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'فتح القائمة');
        if (scrim) scrim.hidden = true;
        document.body.classList.remove('nav-open');
        if (refocus) btn.focus();
      };
      btn.addEventListener('click', () => {
        if (nav.classList.contains('open')) closeNav(true); else openNav();
      });
      if (closeBtn) closeBtn.addEventListener('click', () => closeNav(true));
      if (scrim) scrim.addEventListener('click', () => closeNav(true));
      nav.addEventListener('click', e => {
        if (e.target.closest('a')) closeNav(false);
      });
      nav.addEventListener('keydown', e => {
        if (e.key !== 'Tab' || !nav.classList.contains('open')) return;
        const f = $$('a[href], button:not([disabled])', nav).filter(el => el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) { e.preventDefault(); closeNav(true); }
      });
      window.addEventListener('resize', () => {
        if (window.innerWidth > 1020 && nav.classList.contains('open')) closeNav(false);
      });
    }
    $$('#logout-btn, [data-logout]').forEach(b => b.addEventListener('click', Auth.logout));
    markActive('#site-nav a');
  }

  /* الهيدر العام + الفوتر + شريط التنقل السفلي لكل صفحات الموقع العام */
  function render() {
    const me = typeof Auth !== 'undefined' ? Auth.current() : null;
    const items = LINKS.map(([href, label]) => '<li><a href="' + href + '">' + esc(label) + '</a></li>').join('');
    const showBottom = !document.body.classList.contains('no-bottom-nav');
    if (showBottom) document.body.classList.add('has-public-nav');
    document.body.insertAdjacentHTML('afterbegin',
      '<a class="skip-link" href="#main">تخطي إلى المحتوى</a>' +
      '<header class="site-header">' +
      '<span class="tri-strip" aria-hidden="true"></span>' +
      '<div class="wrap bar">' +
      brandHtml('a') +
      '<nav class="site-nav" id="site-nav" aria-label="القائمة الرئيسية">' +
      '<div class="nav-head"><span class="nav-head__brand">القائمة الرئيسية</span>' +
      '<button class="nav-close" type="button" aria-label="إغلاق القائمة">' + Icons.svg('x', 'icon') + '</button></div>' +
      '<ul>' + items + '</ul>' +
      '<div class="nav-account">' + accountHtml(me, true) + '</div>' +
      '</nav>' +
      '<div class="account account--desktop">' + accountHtml(me) + '</div>' +
      '<div class="account account--mobile">' + compactAccountHtml(me) + '</div>' +
      '<button class="menu-btn btn btn-secondary" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="فتح القائمة">' +
      Icons.svg('menu', 'icon icon-sm') + '<span>القائمة</span></button>' +
      '</div><div class="nav-scrim" hidden></div></header>');
    document.body.insertAdjacentHTML('beforeend', footerHtml() + (showBottom ? publicBottomHtml(me) : ''));
    wireHeader();
    if (showBottom) markActive('.bottom-nav--public a');
    registerSW();
  }

  /* هيدر مبسط لصفحات العضو (كارت العضو / الطلبات) + شريط تنقل سفلي */
  function renderApp(title, active) {
    const me = typeof Auth !== 'undefined' ? Auth.current() : null;
    document.body.classList.add('has-bottom-nav');
    document.body.insertAdjacentHTML('afterbegin',
      '<a class="skip-link" href="#main">تخطي إلى المحتوى</a>' +
      '<header class="app-header">' +
      '<span class="tri-strip" aria-hidden="true"></span>' +
      '<div class="wrap app-bar">' +
      brandHtml('a') +
      '<span class="app-bar__title">' + esc(title) + '</span>' +
      '<div class="account">' + accountHtml(me) + '</div>' +
      '</div></header>');
    const nav = [
      ['member.html', 'كارت العضو', 'card', 'card'],
      ['requests.html', 'طلباتي', 'requests', 'requests'],
      ['member.html#notifications', 'الإشعارات', 'bell', 'notifications'],
      ['assistant.html', 'المساعد', 'assistant', 'assistant']
    ];
    document.body.insertAdjacentHTML('beforeend',
      '<footer class="site-footer app-foot"><span class="tri-strip" aria-hidden="true"></span><div class="wrap">' +
      'نموذج أولي تجريبي لمسابقة رواد الهندسة الرقمية — كل البيانات المعروضة وهمية.</div></footer>' +
      '<nav class="bottom-nav" aria-label="تنقل سريع">' +
      nav.map(([href, label, icon, key]) =>
        '<a href="' + href + '"' + (active === key ? ' class="active" aria-current="page"' : '') + '>' +
        Icons.svg(icon, 'icon') + '<span>' + label + '</span>' +
        (key === 'notifications' ? '<span class="nav-badge" id="nav-unread" hidden></span>' : '') +
        '</a>').join('') + '</nav>');
    $$('#logout-btn, [data-logout]').forEach(b => b.addEventListener('click', Auth.logout));
    registerSW();
  }

  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.info('SW غير مفعّل', err && err.message));
      });
    }
  }

  return { render, renderApp, registerSW, brandHtml, portalOf };
})();
