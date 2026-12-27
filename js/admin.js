/* =========================================================
   ختم — الإطار المشترك للوحة التحكم (admin.js)
   حراسة بالدور + القائمة الجانبية + تسجيل الخروج
   ========================================================= */
const Admin = (() => {
  const PAGES = [
    ['admin.html', 'الرئيسية', ['admin'], 'dashboard'],
    ['admin-content.html', 'المحتوى', ['admin', 'editor'], 'content'],
    ['admin-members.html', 'الأعضاء', ['admin'], 'members'],
    ['admin-requests.html', 'الطلبات', ['admin'], 'requests'],
    ['admin-complaints.html', 'الشكاوى والمقترحات', ['admin'], 'complaints'],
    ['admin-notifications.html', 'الإشعارات', ['admin'], 'bell'],
    ['admin-audit.html', 'سجل العمليات', ['admin'], 'audit'],
    ['admin-reports.html', 'التقارير والنسخ', ['admin'], 'reports']
  ];
  const ROLE_LABEL = { admin: 'مدير النظام', editor: 'محرر محتوى', member: 'عضو' };
  const ACTIONS = {
    login: 'تسجيل دخول', register: 'حساب جديد', create: 'إضافة', update: 'تعديل', delete: 'حذف',
    publish: 'نشر / اعتماد', reject: 'إرجاع بملاحظة', renew: 'تجديد عضوية', suspend: 'إيقاف عضوية',
    activate: 'إعادة تفعيل عضوية', new_code: 'رمز تحقق جديد', notify: 'إشعار', backup: 'نسخة احتياطية',
    restore: 'استرجاع نسخة احتياطية'
  };
  const ENTITIES = {
    content: 'المحتوى', members: 'الأعضاء', requests: 'الطلبات', complaints: 'الشكاوى والمقترحات',
    notifications: 'الإشعارات', users: 'المستخدمون', system: 'النظام', faq: 'الأسئلة الشائعة'
  };

  function start(roles) {
    const me = Auth.guard(roles);
    if (!me) return null;
    document.body.classList.add('admin');

    const links = PAGES.filter(p => p[2].includes(me.role)).map(p =>
      '<li><a href="' + p[0] + '">' + Icons.svg(p[3]) + '<span>' + esc(p[1]) + '</span></a></li>').join('');

    const brandMark = '<span class="brand__mark"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.7 2.7 5.4-5.8"/></svg></span>';

    document.body.insertAdjacentHTML('afterbegin',
      '<a class="skip-link" href="#main">تخطي إلى المحتوى</a>' +
      '<aside class="sidebar" aria-label="قائمة الإدارة">' +
      '<div class="sidebar__brand">' + brandMark +
      '<div><strong>ختم — لوحة التحكم</strong><span>نموذج تجريبي — نقابة المهندسين بالبحيرة</span></div></div>' +
      '<nav aria-label="أقسام الإدارة"><ul>' + links + '</ul></nav>' +
      '<div class="sidebar__spacer"></div>' +
      '<div class="sidebar__links">' +
      '<a href="index.html">' + Icons.svg('home', 'icon icon-sm') + ' الموقع العام</a>' +
      '<a href="verify.html">' + Icons.svg('verify', 'icon icon-sm') + ' صفحة التحقق</a>' +
      '<a href="assistant.html">' + Icons.svg('assistant', 'icon icon-sm') + ' المساعد الذكي</a>' +
      '</div>' +
      '<div class="sidebar__user"><strong>' + esc(me.email) + '</strong>' + esc(ROLE_LABEL[me.role] || me.role) +
      (me.committees && me.committees.length ? ' — ' + esc(me.committees.join('، ')) : '') + '</div>' +
      '<button class="btn btn-secondary" id="out" type="button">' + Icons.svg('logout', 'icon icon-sm') + ' تسجيل الخروج</button>' +
      '</aside>');

    $('#out').addEventListener('click', Auth.logout);
    const here = location.pathname.split('/').pop() || 'admin.html';
    $$('.sidebar nav a').forEach(a => {
      if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
    });
    document.body.hidden = false;
    return me;
  }

  /* ترويسة صفحة إدارة موحدة */
  function head(title, desc, actionsHtml = '') {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>' +
      (actionsHtml ? '<div class="page-head__actions no-print">' + actionsHtml + '</div>' : '') + '</div>';
  }

  /* نافذة التأكيد الجاهزة */
  function confirmDialog() {
    return '<dialog id="confirm" class="modal"><form method="dialog">' +
      '<div class="modal__head"><h2>تأكيد الإجراء</h2></div>' +
      '<div class="modal__body"><p></p></div>' +
      '<div class="modal__foot"><button value="yes" class="btn btn-danger">نعم، متابعة</button>' +
      '<button value="no" class="btn btn-secondary">إلغاء</button></div>' +
      '</form></dialog>';
  }

  /* ---------- النسخ الاحتياطي والاسترجاع وإعادة التهيئة ---------- */
  async function exportBackup() {
    const text = await DB.exportAll();
    download('khatm-backup-' + today() + '.json', text);
    await DB.log('backup', 'system', 'all', 'تنزيل نسخة احتياطية');
    return text;
  }

  async function restoreBackup(file) {
    if (!file) return false;
    const ok = await confirmBox('الاسترجاع سيستبدل البيانات الحالية. هل تريد المتابعة؟');
    if (!ok) return false;
    const text = await file.text();
    await DB.importAll(text);
    await DB.log('restore', 'system', 'all', file.name || '');
    location.reload();
    return true;
  }

  async function resetAll() {
    const ok = await confirmBox('إعادة التهيئة ستحذف كل التعديلات المحلية (المحتوى والطلبات والأعضاء والإشعارات والسجلات) وتعيد البيانات الأصلية. هل تريد المتابعة؟');
    if (!ok) return false;
    DB.reset();
    return true;
  }

  return { PAGES, ROLE_LABEL, ACTIONS, ENTITIES, start, head, confirmDialog, exportBackup, restoreBackup, resetAll };
})();
