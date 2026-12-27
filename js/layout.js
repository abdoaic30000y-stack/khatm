/* =========================================================
   ختم — الهيدر والفوتر والقايمة (layout.js)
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

  const brandHtml = (tag = 'a') => {
    const inner = '<span class="brand__mark">' + Icons.svg('brand') + '</span>' +
      '<span class="brand__text"><span class="brand__name">ختم</span>' +
      '<span class="brand__sub">نقابة المهندسين بالبحيرة — نموذج تجريبي</span></span>';
    return tag === 'a'
      ? '<a class="brand" href="index.html" aria-label="ختم — الصفحة الرئيسية">' + inner + '</a>'
      : '<div class="brand">' + inner + '</div>';
  };

  function portalOf(me) {
    if (me.role === 'member') return ['member.html', 'كارت العضو'];
    if (me.role === 'editor') return ['admin-content.html', 'لوحة المحتوى'];
    return ['admin.html', 'لوحة التحكم'];
  }

  function accountHtml(me) {
    if (!me) {
      return '<a class="account__link" href="register.html">حساب جديد</a>' +
        '<a class="btn" href="login.html">دخول</a>';
    }
    const [href, label] = portalOf(me);
    return '<a class="account__link" href="' + href + '">' + Icons.svg('user', 'icon icon-sm') + esc(label) + '</a>' +
      '<button class="btn btn-secondary" id="logout-btn" type="button">خروج</button>';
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
    return '<footer class="site-footer"><div class="wrap">' +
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

  function wireHeader() {
    const btn = $('.menu-btn');
    const nav = $('#site-nav');
    if (btn && nav) {
      btn.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        btn.setAttribute('aria-expanded', String(open));
      });
      nav.addEventListener('click', e => {
        if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && nav.classList.contains('open')) {
          nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus();
        }
      });
    }
    const out = $('#logout-btn');
    if (out) out.addEventListener('click', Auth.logout);
    markActive('#site-nav a');
  }

  /* الهيدر العام + الفوتر لكل صفحات الموقع العام */
  function render() {
    const me = typeof Auth !== 'undefined' ? Auth.current() : null;
    const items = LINKS.map(([href, label]) => '<li><a href="' + href + '">' + esc(label) + '</a></li>').join('');
    document.body.insertAdjacentHTML('afterbegin',
      '<a class="skip-link" href="#main">تخطي إلى المحتوى</a>' +
      '<header class="site-header"><div class="wrap bar">' +
      brandHtml('a') +
      '<button class="menu-btn btn btn-secondary" type="button" aria-expanded="false" aria-controls="site-nav">' +
      Icons.svg('menu', 'icon icon-sm') + ' القائمة</button>' +
      '<nav class="site-nav" id="site-nav" aria-label="القائمة الرئيسية"><ul>' + items + '</ul></nav>' +
      '<div class="account">' + accountHtml(me) + '</div>' +
      '</div></header>');
    document.body.insertAdjacentHTML('beforeend', footerHtml());
    wireHeader();
    registerSW();
  }

  /* هيدر مبسط لصفحات العضو (كارت العضو / الطلبات) + شريط تنقل سفلي */
  function renderApp(title, active) {
    const me = typeof Auth !== 'undefined' ? Auth.current() : null;
    document.body.classList.add('has-bottom-nav');
    document.body.insertAdjacentHTML('afterbegin',
      '<a class="skip-link" href="#main">تخطي إلى المحتوى</a>' +
      '<header class="app-header"><div class="wrap app-bar">' +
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
      '<footer class="site-footer app-foot"><div class="wrap">' +
      'نموذج أولي تجريبي لمسابقة رواد الهندسة الرقمية — كل البيانات المعروضة وهمية.</div></footer>' +
      '<nav class="bottom-nav" aria-label="تنقل سريع">' +
      nav.map(([href, label, icon, key]) =>
        '<a href="' + href + '"' + (active === key ? ' class="active" aria-current="page"' : '') + '>' +
        Icons.svg(icon, 'icon') + '<span>' + label + '</span>' +
        (key === 'notifications' ? '<span class="nav-badge" id="nav-unread" hidden></span>' : '') +
        '</a>').join('') + '</nav>');
    const out = $('#logout-btn');
    if (out) out.addEventListener('click', Auth.logout);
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
