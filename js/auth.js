/* =========================================================
   ختم — الحسابات والدخول والصلاحيات (auth.js)
   ملاحظة: هذه محاكاة على الواجهة لأغراض العرض؛ الأمن الحقيقي يتطلب خادمًا.
   ========================================================= */
const Auth = (() => {
  const SESSION_KEY = 'khatm:session';
  const ATTEMPTS_KEY = 'khatm:attempts';
  const MAX_ATTEMPTS = 5;
  const LOCK_MS = 5 * 60 * 1000;
  const IDLE_MS = 30 * 60 * 1000;

  const toHex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
  const randomSalt = () => toHex(crypto.getRandomValues(new Uint8Array(8)));

  async function hash(text, salt) {
    const data = new TextEncoder().encode(salt + ':' + text);
    return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
  }

  function checkPolicy(password) {
    if (typeof password !== 'string' || password.length < 8) return 'كلمة المرور يجب ألا تقل عن 8 أحرف';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'استخدم حروفًا إنجليزية وأرقامًا';
    return '';
  }

  const getAttempts = () => { try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}'); } catch (e) { return {}; } };
  const setAttempts = a => localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(a));

  async function register(email, password, memberId) {
    email = String(email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'البريد الإلكتروني غير صالح' };
    const bad = checkPolicy(password);
    if (bad) return { ok: false, error: bad };
    if ((await DB.where('users', u => u.email === email)).length)
      return { ok: false, error: 'هذا البريد مسجل بالفعل' };
    let member = null;
    const mid = String(memberId || '').trim().toUpperCase();
    if (mid) {
      member = await DB.get('members', mid);
      if (!member) return { ok: false, error: 'رقم العضوية غير موجود' };
    }
    const salt = randomSalt();
    const user = await DB.add('users', {
      email, salt, pass_hash: await hash(password, salt),
      role: 'member', member_id: member ? member.id : null, committees: [], created: today()
    });
    await DB.log('register', 'users', user.id);
    return { ok: true };
  }

  async function login(email, password) {
    email = String(email || '').trim().toLowerCase();
    const attempts = getAttempts();
    const rec = attempts[email] || { n: 0, until: 0 };
    if (Date.now() < rec.until) return { ok: false, error: 'تم تعليق المحاولات مؤقتًا. حاول بعد دقائق' };
    const user = (await DB.where('users', u => u.email === email))[0];
    const good = !!user && (await hash(String(password ?? ''), user.salt)) === user.pass_hash;
    if (!good) {
      rec.n += 1;
      if (rec.n >= MAX_ATTEMPTS) { rec.until = Date.now() + LOCK_MS; rec.n = 0; }
      attempts[email] = rec;
      setAttempts(attempts);
      return { ok: false, error: 'البريد أو كلمة المرور غير صحيحة' };
    }
    delete attempts[email];
    setAttempts(attempts);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      id: user.id, email: user.email, role: user.role,
      member_id: user.member_id || null, committees: user.committees || [], last: Date.now()
    }));
    await DB.log('login', 'users', user.id);
    return { ok: true, role: user.role };
  }

  function current() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      if (!s) return null;
      if (Date.now() - s.last > IDLE_MS) { sessionStorage.removeItem(SESSION_KEY); return null; }
      s.last = Date.now();
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      return s;
    } catch (e) { return null; }
  }

  function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* تجاهل */ }
    location.href = 'login.html';
  }

  /* حراسة الصفحات: visitor → login، والدور غير المسموح → denied=1 */
  function guard(roles) {
    const s = current();
    const page = location.pathname.split('/').pop() || 'index.html';
    if (!s) { location.replace('login.html?next=' + encodeURIComponent(page)); return null; }
    if (roles && !roles.includes(s.role)) { location.replace('login.html?denied=1'); return null; }
    return s;
  }

  async function makeCredentials(password) {
    const salt = randomSalt();
    return { salt, pass_hash: await hash(password, salt) };
  }

  /* هل يستطيع المستخدم الحالي تعديل عنصر محتوى؟ (المدير: الكل، المحرر: عناصره أو محتوى لجانه) */
  function canEditContent(me, c) {
    if (!me || !c) return false;
    if (me.role === 'admin') return true;
    if (me.role !== 'editor') return false;
    const comms = me.committees || [];
    return c.author === me.id || (c.committee && comms.includes(c.committee));
  }

  /* هل يرى المحرر عنصر المحتوى في جدول الإدارة؟ */
  function canSeeContent(me, c) {
    if (!me || !c) return false;
    if (me.role === 'admin') return true;
    if (me.role !== 'editor') return false;
    const comms = me.committees || [];
    if (c.type === 'committee') return c.author === me.id || comms.includes(c.title);
    if (c.type === 'news' && !c.committee) return true;
    return c.author === me.id || (c.committee && comms.includes(c.committee));
  }

  return { register, login, logout, current, guard, makeCredentials, checkPolicy, canEditContent, canSeeContent };
})();
