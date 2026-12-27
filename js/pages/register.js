/* صفحة إنشاء حساب جديد */
(async () => {
  Layout.render();

  const form = $('#register-form');
  const email = $('#email');
  const memberId = $('#member-id');
  const password = $('#password');
  const confirm = $('#confirm');
  const submit = $('#register-submit');
  const toggle = $('#toggle-pass');
  const FIELDS = {
    email: { wrap: $('#field-email'), input: email, err: $('#err-email') },
    member: { wrap: $('#field-member'), input: memberId, err: $('#err-member') },
    password: { wrap: $('#field-password'), input: password, err: $('#err-password') },
    confirm: { wrap: $('#field-confirm'), input: confirm, err: $('#err-confirm') }
  };

  function clearErrors() {
    Object.values(FIELDS).forEach(f => { f.wrap.classList.remove('invalid'); f.err.textContent = ''; });
  }
  function setError(key, msg) {
    const f = FIELDS[key];
    f.wrap.classList.add('invalid');
    f.err.textContent = msg;
    return f;
  }

  /* إظهار / إخفاء كلمتي المرور */
  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    confirm.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.textContent = show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور';
  });

  Object.values(FIELDS).forEach(f => f.input.addEventListener('input', () => {
    f.wrap.classList.remove('invalid'); f.err.textContent = '';
  }));

  /* توجيه خطأ Auth.register إلى الحقل المناسب */
  function fieldForError(msg) {
    if (/البريد/.test(msg)) return 'email';
    if (/كلمة المرور|حروفًا|أرقامًا/.test(msg)) return 'password';
    if (/رقم العضوية/.test(msg)) return 'member';
    return null;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearErrors();
    const em = email.value.trim();
    if (!em) { const f = setError('email', 'أدخل البريد الإلكتروني.'); f.input.focus(); return; }
    if (password.value !== confirm.value) {
      const f = setError('confirm', 'كلمتا المرور غير متطابقتين.');
      confirm.focus();
      return;
    }
    submit.disabled = true;
    const old = submit.textContent;
    submit.textContent = 'جارٍ إنشاء الحساب…';
    try {
      const r = await Auth.register(em, password.value, memberId.value);
      if (!r.ok) {
        const key = fieldForError(r.error) || 'email';
        const f = setError(key, r.error);
        f.input.focus();
        if (!FIELDS[key]) showAlert($('#register-alert'), r.error, 'bad');
        return;
      }
      form.reset();
      $('#register-form-wrap').hidden = true;
      $('#register-alert').hidden = true;
      $('#register-success').hidden = false;
      $('#register-success').scrollIntoView({ block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert($('#register-alert'), 'تعذر إنشاء الحساب حاليًا. حاول مرة أخرى.', 'bad');
    } finally {
      submit.disabled = false;
      submit.textContent = old;
    }
  });
})();
