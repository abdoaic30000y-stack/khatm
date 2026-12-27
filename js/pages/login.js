/* صفحة تسجيل الدخول */
(async () => {
  Layout.render();

  const form = $('#login-form');
  const email = $('#email');
  const password = $('#password');
  const errBox = $('#login-error');
  const notice = $('#login-notice');
  const submit = $('#login-submit');
  const toggle = $('#toggle-pass');

  const params = new URLSearchParams(location.search);
  const denied = params.get('denied') === '1';
  const nextParam = params.get('next');
  const safeNext = /^[a-z-]+\.html$/.test(nextParam || '') ? nextParam : null;

  function portalOf(role) {
    if (role === 'member') return 'member.html';
    if (role === 'editor') return 'admin-content.html';
    return 'admin.html';
  }
  function allowedNext(role, page) {
    if (!page) return false;
    if (page.startsWith('admin')) {
      if (page === 'admin-content.html') return role === 'admin' || role === 'editor';
      return role === 'admin';
    }
    if (page === 'member.html' || page === 'requests.html') return role === 'member';
    return ['index.html', 'list.html', 'item.html', 'contact.html', 'verify.html', 'assistant.html', 'login.html', 'register.html'].includes(page);
  }

  const me = Auth.current();
  if (denied) {
    showAlert(notice, me
      ? 'ليس لديك صلاحية للوصول إلى تلك الصفحة. حسابك الحالي غير مسموح له بها؛ يمكنك تسجيل الدخول بحساب آخر.'
      : 'ليس لديك صلاحية للوصول إلى تلك الصفحة. سجّل الدخول بحساب مناسب.', 'warn');
  }
  if (me && !denied) {
    const dest = (safeNext && allowedNext(me.role, safeNext)) ? safeNext : portalOf(me.role);
    location.replace(dest);
    return;
  }

  function showError(msg) {
    errBox.textContent = msg;
    errBox.hidden = false;
  }
  function clearError() { errBox.textContent = ''; errBox.hidden = true; }

  /* إظهار / إخفاء كلمة المرور */
  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.textContent = show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور';
  });

  /* حسابات تجريبية */
  $$('.use-demo').forEach(btn => {
    btn.addEventListener('click', () => {
      email.value = btn.dataset.email;
      password.value = btn.dataset.pass;
      clearError();
      submit.focus();
    });
  });

  [email, password].forEach(el => el.addEventListener('input', clearError));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearError();
    const em = email.value.trim();
    const pw = password.value;
    if (!em || !pw) { showError('أدخل البريد الإلكتروني وكلمة المرور.'); (!em ? email : password).focus(); return; }
    submit.disabled = true;
    const old = submit.textContent;
    submit.textContent = 'جارٍ التحقق…';
    try {
      const r = await Auth.login(em, pw);
      if (!r.ok) { showError(r.error); password.focus(); return; }
      const dest = (safeNext && allowedNext(r.role, safeNext)) ? safeNext : portalOf(r.role);
      location.href = dest;
    } catch (err) {
      console.error(err);
      showError('تعذر تسجيل الدخول حاليًا. حاول مرة أخرى.');
    } finally {
      submit.disabled = false;
      submit.textContent = old;
    }
  });
})();
