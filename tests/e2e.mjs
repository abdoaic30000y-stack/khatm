/* =========================================================
   ختم — اختبار شامل آلي (E2E) عبر Playwright-core + Microsoft Edge
   يغطي سيناريوهات خطة الاختبار T01–T28 والتدفقات الإضافية.
   التشغيل:
     node tests/e2e.mjs
   المتطلبات:
     - خادم محلي: python -m http.server 8765 --directory .
     - playwright-core (داخل المشروع أو في مجلد مؤقت) + Edge/Chrome
   الخيارات (متغيرات بيئة): KHATM_BASE, EDGE_PATH, KHATM_OUT
   ========================================================= */
import { createRequire } from 'module';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch {
  ({ chromium } = require(path.join(os.tmpdir(), 'khatm-tools', 'node_modules', 'playwright-core')));
}
const BASE = process.env.KHATM_BASE || 'http://127.0.0.1:8765/';
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT_JSON = process.env.KHATM_OUT || path.join(__dirname, 'results.json');
const SEED = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', name + '.json'), 'utf8'));

const results = [];
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const dialogs = [];
let currentId = 'setup';
const log = (...a) => console.log(...a);

async function T(id, title, fn) {
  currentId = id;
  const before = consoleErrors.length + pageErrors.length + failedRequests.length;
  try {
    const r = await fn();
    const pass = typeof r === 'object' && r !== null ? !!r.pass : !!r;
    const note = typeof r === 'object' && r !== null ? (r.note || '') : '';
    const partial = typeof r === 'object' && r !== null && !!r.partial;
    const status = !pass ? 'FAIL' : (partial ? 'PARTIAL' : 'PASS');
    const errs = (consoleErrors.length + pageErrors.length + failedRequests.length) - before;
    results.push({ id, title, pass, status, note, consoleErrors: errs });
    log(status, id, '-', title, note ? '[' + note + ']' : '', errs ? '!! errors=' + errs : '');
  } catch (e) {
    const note = 'استثناء: ' + e.message;
    results.push({ id, title, pass: false, note, consoleErrors: 0 });
    log('FAIL', id, '-', title, '[' + note + ']');
  }
}

/* ---------- تشغيل المتصفح ---------- */
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') consoleErrors.push({ id: currentId, text: m.text() }); });
page.on('pageerror', e => pageErrors.push({ id: currentId, text: e.message }));
page.on('requestfailed', r => {
  const u = r.url();
  const err = r.failure() && r.failure().errorText;
  if (err === 'net::ERR_ABORTED') return; /* مقاطعة طبيعية عند الانتقال بين الصفحات (favicon/طلب معلّق) */
  if (!u.startsWith('blob:') && !u.startsWith('data:')) failedRequests.push({ id: currentId, url: u, err });
});
page.on('dialog', async d => { dialogs.push({ id: currentId, type: d.type(), message: d.message() }); await d.dismiss(); });

/* ---------- أدوات مساعدة ---------- */
const txt = async sel => ((await page.locator(sel).first().textContent().catch(() => '')) || '').trim();
const count = sel => page.locator(sel).count();
const visible = sel => page.locator(sel).first().isVisible().catch(() => false);
const sleep = ms => page.waitForTimeout(ms);
const S = {};

async function goto(url, wait = 'networkidle') {
  const resp = await page.goto(BASE + url, { waitUntil: wait });
  return resp ? resp.status() : 0;
}
async function clearSession() {
  await goto('index.html', 'domcontentloaded');
  await page.evaluate(() => sessionStorage.removeItem('khatm:session'));
}
async function login(email, pass, expectRe) {
  await clearSession();
  await goto('login.html');
  await page.fill('#email', email);
  await page.fill('#password', pass);
  await Promise.all([
    page.waitForURL(expectRe, { timeout: 10000 }),
    page.click('#login-submit')
  ]);
  await page.waitForLoadState('networkidle');
  await sleep(350);
}
async function logout() { await clearSession(); }
async function confirmYes() {
  await page.waitForSelector('#confirm[open]', { timeout: 4000 });
  await page.click('#confirm button[value="yes"]');
  await sleep(250);
}
async function downloadByClick(selector) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click(selector)]);
  const p = await dl.path();
  return { name: dl.suggestedFilename(), text: fs.readFileSync(p, 'utf8') };
}
function dPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
const MEMBERS = SEED('members');
const CONTENT = SEED('content');
const codeOf = id => MEMBERS.find(m => m.id === id).verify_code;

/* ---------- تهيئة: بيانات اصلية نظيفة ---------- */
await goto('index.html');
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await goto('index.html');
log('== بدء الاختبار الشامل —', new Date().toISOString(), '==');

/* =========================================================
   أولًا: الموقع العام والحسابات (T01–T06, T12–T16, T18)
   ========================================================= */

await T('T06', 'فتح admin.html من غير دخول يحوّل لصفحة الدخول', async () => {
  await goto('admin.html', 'domcontentloaded');
  await page.waitForURL(/login\.html\?next=admin\.html/, { timeout: 6000 });
  await sleep(400);
  return { pass: page.url().includes('login.html?next=admin.html'), note: page.url().split('/').pop() };
});

await T('T12', 'المسودة والمحتوى المنتظر لا يظهران للزوار ولا في البحث', async () => {
  await goto('list.html?type=news');
  const body = await txt('#list');
  const absent = !body.includes('خطة أنشطة النقابة في الربع الأول') && !body.includes('تعاون جديد مع جامعة دمنهور');
  await page.fill('#search', 'الربع الأول');
  await sleep(150);
  const emptyMsg = await txt('#list');
  await goto('item.html?id=C-0012');
  const draftItem = await txt('#item-root');
  await goto('item.html?id=C-0013');
  const pendingItem = await txt('#item-root');
  return {
    pass: absent && emptyMsg.includes('لا توجد نتائج مطابقة') && draftItem.includes('المحتوى غير متاح') && pendingItem.includes('المحتوى غير متاح'),
    note: 'المسودة C-0012 والمنتظر C-0013 مخفيان'
  };
});

await T('T13', 'المحتوى المنشور المنتهي الصلاحية لا يظهر في القائمة', async () => {
  await goto('list.html?type=news');
  const body = await txt('#list');
  const absent = !body.includes('إعلان منتهي الصلاحية');
  await goto('item.html?id=C-0011');
  const item = await txt('#item-root');
  return { pass: absent && item.includes('المحتوى غير متاح'), note: 'C-0011 منتهي 2026-08-31' };
});

await T('T14', 'البحث بكلمة غير مشكولة أو بحرف مختلف (ة/ه، ى/ي)', async () => {
  await goto('list.html?type=news');
  await page.fill('#search', 'ورشه');
  await sleep(200);
  const r1 = await txt('#list');
  const info1 = await txt('#list-info');
  await page.fill('#search', 'التسجيل فى مؤتمر');
  await sleep(200);
  const r2 = await txt('#list');
  return {
    pass: r1.includes('ورشة مجانية') && info1.includes('نتائج البحث') && r2.includes('بدء التسجيل في مؤتمر المهندسين الشباب'),
    note: '«ورشه» طابقت «ورشة»، و«فى» طابقت «في»'
  };
});

await T('T15', 'item.html?id=غلط يعرض «المحتوى غير متاح»', async () => {
  await goto('item.html?id=BAD-999');
  const body = await txt('#item-root');
  return { pass: body.includes('المحتوى غير متاح'), note: '' };
});

await T('T03', 'كلمة مرور من 5 أحرف تُرفض برسالة السياسة', async () => {
  await goto('register.html');
  await page.fill('#email', 'newuser1@demo.test');
  await page.fill('#password', 'abc12');
  await page.fill('#confirm', 'abc12');
  await page.click('#register-submit');
  await sleep(250);
  const err = await txt('#err-password');
  return { pass: err.includes('8 أحرف'), note: err };
});

await T('T02', 'إنشاء حساب ببريد مسجل يعرض «هذا البريد مسجل بالفعل»', async () => {
  await page.fill('#email', 'member@demo.test');
  await page.fill('#password', 'Test@1234');
  await page.fill('#confirm', 'Test@1234');
  await page.click('#register-submit');
  await sleep(350);
  const err = await txt('#err-email');
  return { pass: err.includes('هذا البريد مسجل بالفعل'), note: err };
});

await T('T01', 'إنشاء حساب ببريد وكلمة مرور صحيحين ثم الدخول به', async () => {
  await page.fill('#email', 'newuser1@demo.test');
  await page.fill('#password', 'Test@1234');
  await page.fill('#confirm', 'Test@1234');
  await page.click('#register-submit');
  await page.waitForSelector('#register-success:not([hidden])', { timeout: 5000 });
  const succ = await visible('#register-success');
  await login('newuser1@demo.test', 'Test@1234', /member\.html/);
  const empty = await visible('#member-empty');
  S.newUser = true;
  return { pass: succ && empty, note: 'حساب بدون رقم عضوية يعرض حالة «الحساب غير مرتبط بعضوية»' };
});

await T('T04', 'دخول عضو بكلمة صحيحة يحوّل لصفحة الكارت', async () => {
  await login('member@demo.test', 'Member@2026', /member\.html/);
  const name = await txt('#card-name');
  return { pass: page.url().endsWith('member.html') && name.includes('محمود السيد عبد الرحمن'), note: name };
});

await T('T17', 'كارت العضو: بيانات صحيحة + QR + قلب الكارت وإتاحته', async () => {
  const name = await txt('#card-name');
  const id = await txt('#card-id');
  const code = await txt('#card-code');
  const svg = await count('#card-qr svg');
  const href = await page.getAttribute('#open-verify', 'href');
  const flippedBefore = await page.locator('#id-card').evaluate(el => el.classList.contains('flipped'));
  await page.click('#flip-btn');
  await sleep(500);
  const st = await page.locator('#id-card').evaluate(el => ({
    flipped: el.classList.contains('flipped'),
    pressed: document.querySelector('#flip-btn').getAttribute('aria-pressed'),
    label: document.querySelector('#flip-label').textContent,
    frontHidden: el.querySelector('.id-card__front').getAttribute('aria-hidden'),
    backHidden: el.querySelector('.id-card__back').getAttribute('aria-hidden')
  }));
  const qrVisible = await visible('#card-qr');
  await page.click('#flip-btn');
  await sleep(300);
  const back = await page.locator('#id-card').evaluate(el => !el.classList.contains('flipped'));
  const passes = name.includes('محمود') && id === 'M-0001' && code === codeOf('M-0001') && svg === 1 &&
    href === 'verify.html?c=' + codeOf('M-0001') && !flippedBefore && st.flipped && st.pressed === 'true' &&
    st.label === 'إظهار بيانات العضو' && st.frontHidden === 'true' && st.backHidden === 'false' && qrVisible && back;
  return { pass: passes, note: 'QR = ' + code + ' — القلب يعمل مع aria-pressed وaria-hidden' };
});

await T('T18', 'صفحة التحقق: سارية، تنتهي قريبًا، منتهية، موقوفة، وكود غير صحيح', async () => {
  const cases = [
    ['M-0001', 'active', 'العضوية سارية', 'ok'],
    ['M-0006', 'soon', 'تنتهي قريبًا', 'warn'],
    ['M-0005', 'expired', 'العضوية منتهية', 'warn'],
    ['M-0010', 'suspended', 'العضوية موقوفة', 'bad']
  ];
  const notes = [];
  let pass = true;
  for (const [mid, key, label, cls] of cases) {
    await goto('verify.html?c=' + codeOf(mid));
    await page.waitForSelector('.verify-result', { timeout: 5000 });
    const c = await page.locator('.verify-result').getAttribute('class');
    const t = await txt('.verify-result');
    const ok = c.includes(cls) && c.includes('verify-result') && t.includes(label);
    if (!ok) { pass = false; notes.push(mid + ':FAIL(' + c + ')'); } else notes.push(mid + '=' + key);
    if (key === 'active') {
      const rows = await page.locator('.verify-person .info-row .k').allTextContents();
      const keys = rows.map(s => s.trim());
      const wanted = ['الاسم', 'التخصص', 'الفرع', 'حالة العضوية', 'تاريخ الفحص'];
      const minimal = JSON.stringify(keys) === JSON.stringify(wanted) && !t.includes(codeOf(mid)) && !t.includes('تاريخ الانتهاء');
      if (!minimal) { pass = false; notes.push('privacy:FAIL'); }
    }
  }
  await goto('verify.html?c=ZZZZ9999');
  await page.waitForSelector('.verify-result');
  const badCls = await page.locator('.verify-result').getAttribute('class');
  const badTxt = await txt('.verify-result');
  const badOk = badCls.includes('bad') && badTxt.includes('غير مسجل في النقابة');
  /* إدخال يدوي عبر النموذج (كود قصير) */
  await page.fill('#code', 'ABC');
  await page.click('#verify-form button[type="submit"]');
  await sleep(200);
  const shortTxt = await txt('.verify-result');
  const shortOk = shortTxt.includes('غير مسجل في النقابة');
  if (!badOk || !shortOk) pass = false;
  return { pass, note: notes.join('، ') + '، كود خاطئ=غير مسجل' };
});

await T('T16', 'إرسال شكوى ومتابعتها برقمها (والرد عليها لاحقًا من الإدارة)', async () => {
  await page.goto(BASE + 'contact.html', { waitUntil: 'networkidle' });
  await page.selectOption('#kind', 'complaint');
  await page.fill('#subject', 'استفسار تجريبي عن خطوات التجديد');
  await page.fill('#message', 'أرغب في معرفة خطوات تجديد العضوية للعام القادم والأوراق المطلوبة من فضلكم.');
  await page.click('#complaint-form button[type="submit"]');
  await page.waitForSelector('#contact-msg .alert.ok', { timeout: 5000 });
  const msg = await txt('#contact-msg');
  const id = (msg.match(/Q-\d{4}/) || [''])[0];
  S.complaintId = id;
  const trackVal = await page.inputValue('#track-id');
  await page.click('#track-form button[type="submit"]');
  await sleep(300);
  const tr = await txt('#track-result');
  return {
    pass: /^Q-\d{4}$/.test(id) && trackVal === id && tr.includes(id) && tr.includes('جديدة'),
    note: 'رقم المتابعة ' + id
  };
});

await T('T07', 'عضو يفتح admin.html يُرفض ويُحوَّل لصفحة الدخول برسالة صلاحية', async () => {
  await goto('admin.html', 'domcontentloaded');
  await page.waitForURL(/login\.html\?denied=1/, { timeout: 6000 });
  await sleep(400);
  const notice = await txt('#login-notice');
  return { pass: page.url().includes('denied=1') && notice.includes('ليس لديك صلاحية'), note: 'الحساب الحالي عضو' };
});

await T('T05', '5 محاولات دخول خاطئة متتالية تقفل الحساب 5 دقائق برسالة واضحة', async () => {
  await clearSession();
  await goto('login.html');
  let last = '';
  let lockedAt = 0;
  for (let i = 1; i <= 6; i++) {
    await page.fill('#email', 'expired@demo.test');
    await page.fill('#password', 'Wrong@' + i + 'xx');
    await page.click('#login-submit');
    await sleep(320);
    last = await txt('#login-error');
    if (last.includes('تعليق المحاولات')) { lockedAt = i; break; }
  }
  await page.evaluate(() => localStorage.removeItem('khatm:attempts'));
  return { pass: lockedAt === 6, note: 'أول 5 محاولات: «البريد أو كلمة المرور غير صحيحة»، والسادسة: ' + last };
});

/* =========================================================
   ثانيًا: المساعد الذكي والإشعارات كعضو (T23, T22)
   ========================================================= */

await T('T23', '15 سؤالًا للمساعد بصياغات مختلفة: 12 إجابة صحيحة على الأقل والباقي «لم أجد»', async () => {
  await goto('assistant.html');
  const questions = [
    ['كيف أجدد عضويتي؟', true],
    ['الكارته ضايعه مني أعمل إيه؟', true],
    ['عايز أستخرج شهادة قيد', true],
    ['إجراءات المعاش والتقاعد', true],
    ['هل يوجد إعانة زواج؟', true],
    ['التأمين الصحي والعلاج', true],
    ['إزاي أسجل في السجل الهندسي؟', true],
    ['كيف أقدم شكوى؟', true],
    ['كيف أستخدم الكارت الرقمي؟', true],
    ['كيف أتحقق من صحة العضوية عبر مسح رمز QR؟', true],
    ['كم قيمة الاشتراك السنوي؟', true],
    ['كيف أنقل ملف عضويتي إلى فرع آخر؟', true],
    ['إزاي أثبت التطبيق على الموبايل؟', true],
    ['ما هو سعر الدولار اليوم؟', false],
    ['اكتب لي قصيدة عن البحر', false]
  ];
  let hits = 0, misses = 0, wrong = [];
  let prevMe = 0;
  for (const [q, expectHit] of questions) {
    await page.fill('#chat-input', q);
    await page.click('#chat-send');
    await page.waitForFunction(n => document.querySelectorAll('.msg.me').length === n && document.querySelectorAll('.msg.bot').length === n + 1, prevMe + 1, { timeout: 4000 });
    prevMe++;
    const bot = await page.locator('.msg.bot .msg__bubble').last().textContent();
    const hit = !bot.includes('لم أجد إجابة مناسبة');
    if (hit) hits++; else misses++;
    if (hit !== expectHit) wrong.push(q + ' => ' + (hit ? 'إجابة' : 'لم أجد'));
    await sleep(80);
  }
  const total = await page.evaluate(() => JSON.parse(localStorage.getItem('khatm:chat_log') || '[]').length);
  S.assistantHits = hits; S.assistantMisses = misses;
  return {
    pass: hits >= 12 && misses === 2 && total === 15,
    note: 'من إجمالي ' + questions.length + ' سؤالًا: ' + hits + ' إجابة صحيحة، ' + misses + ' «لم أجد إجابة»، سُجّلت ' + total + ' في chat_log' + (wrong.length ? ' | تباين متوقع: ' + wrong.join('؛ ') : '')
  };
});

await T('T22', 'الإشعار المنتهي والمجدول لا يظهران للعضو، والساري يظهر', async () => {
  await login('member@demo.test', 'Member@2026', /member\.html/);
  const notices = await txt('#notices');
  const ok = notices.includes('بدء عمل الكارت الرقمي') && !notices.includes('إشعار منتهي') && !notices.includes('إشعار مجدول');
  /* وصول إشعار تلقائي بقرب انتهاء الاشتراك لعضو M-0006 */
  await logout();
  await login('soon@demo.test', 'Soon@2026', /member\.html/);
  const soonNotices = await txt('#notices');
  const soonAlert = await txt('#member-alert');
  const ok2 = soonNotices.includes('تنبيه: اشتراكك ينتهي خلال أيام') && soonNotices.includes('اشتراكك ينتهي خلال') && soonAlert.includes('ينتهي خلال');
  return {
    pass: ok && ok2,
    note: 'M-0001 لا يرى N-0004 المنتهي ولا N-0005 المجدول؛ وM-0006 يرى إشعار التجديد + تنبيه تلقائي'
  };
});

/* =========================================================
   ثالثًا: المحرر ودورة الاعتماد (T08–T11)
   ========================================================= */

await T('T08', 'محرر يفتح admin-members.html يُرفض', async () => {
  await login('editor@demo.test', 'Editor@2026', /admin-content\.html/);
  await goto('admin-members.html', 'domcontentloaded');
  await page.waitForURL(/login\.html\?denied=1/, { timeout: 6000 });
  await sleep(300);
  return { pass: page.url().includes('denied=1'), note: 'صفحة العضويات لمدير النظام فقط' };
});

await T('T09', 'محرر ينشئ خبرًا ويضغط «إرسال للاعتماد»: الحالة «بانتظار الاعتماد» ولا يظهر للزوار', async () => {
  await login('editor@demo.test', 'Editor@2026', /admin-content\.html/);
  /* نطاق رؤية المحرر: لا يرى محتوى لجنة الكهرباء (C-0039) */
  const allRows = await txt('#rows');
  const scopedOk = !allRows.includes('خطة تطوير شبكة الكهرباء') && allRows.includes('تعاون جديد مع جامعة دمنهور');
  await page.click('#btn-new');
  await sleep(300);
  await page.selectOption('#f-type', 'news');
  await page.selectOption('#f-committee', 'لجنة الهندسة المدنية');
  await page.fill('#f-title', 'خبر تجريبي آلي: صيانة مبنى النقابة');
  await page.fill('#f-summary', 'ملخص تجريبي للخبر الآلي.');
  await page.fill('#f-body', 'نص تجريبي كامل لخبر آلي يُستخدم للتحقق من دورة المراجعة والاعتماد داخل لوحة التحكم، وهو محتوى تجريبي بالكامل.');
  await page.click('.btn-intent[data-intent="review"]');
  await page.waitForSelector('#content-alert .alert', { timeout: 5000 });
  await sleep(450);
  const msg = await txt('#content-alert');
  const id = (msg.match(/C-\d{4}/) || [''])[0];
  S.pendingId = id;
  const pendingTab = await txt('#tab-pending');
  /* نتحقق كزائر غير مسجل (المحرر يرى معاينة خاصة به فقط) */
  await page.evaluate(() => sessionStorage.removeItem('khatm:session'));
  await goto('item.html?id=' + id);
  const pub = await txt('#item-root');
  /* نطاق المحرر: المنتظر المرئي له = C-0013 و C-0040 (اثنان)، أما C-0039 فلجنة أخرى */
  const conds = {
    reviewMsg: msg.includes('للمراجعة'), idFormat: /^C-\d{4}$/.test(id), pendingCount: pendingTab.includes('2'),
    hiddenFromVisitor: pub.includes('المحتوى غير متاح'), scoped: scopedOk
  };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | msg=' + msg.slice(0, 70) + ' | tab=' + pendingTab.replace(/\s+/g, ' ') + ' | pub=' + pub.slice(0, 70)
      : 'العنصر ' + id + ' بانتظار الاعتماد؛ تبويب المنتظر (نطاق المحرر) = 2؛ مخفي عن الزائر وغير ظاهر للمحرر خارج نطاقه'
  };
});

await T('T10', 'المدير يعتمد العنصر المنتظر فيظهر للزوار فورًا', async () => {
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-content.html?tab=pending');
  await sleep(300);
  const id = S.pendingId;
  const row = page.locator('#rows tr', { hasText: id });
  await row.locator('button[data-act="approve"]').click();
  await sleep(500);
  const msg = await txt('#content-alert');
  await goto('list.html?type=news');
  const listTxt = await txt('#list');
  await goto('item.html?id=' + id);
  const itemTxt = await txt('#item-root');
  return {
    pass: msg.includes('تم اعتماد العنصر ونشره') && listTxt.includes('خبر تجريبي آلي') && itemTxt.includes('نص تجريبي كامل') && !itemTxt.includes('المحتوى غير متاح'),
    note: 'ظهر ' + id + ' في القائمة وفي صفحته'
  };
});

await T('T11', 'محرر يعدّل عنصرًا منشورًا فيرجع «بانتظار الاعتماد» ويختفي حتى يعتمده المدير', async () => {
  await login('editor@demo.test', 'Editor@2026', /admin-content\.html/);
  await goto('admin-content.html?edit=C-0005');
  await sleep(500);
  const noteVisible = await txt('#content-alert');
  const formOpen = await page.locator('#content-form-panel').evaluate(el => !el.classList.contains('form-panel--hidden'));
  await page.fill('#f-summary', 'ملخص محدَّث بواسطة المحرر للتحقق من دورة إعادة الاعتماد.');
  await page.click('.btn-intent[data-intent="review"]');
  await page.waitForFunction(() => document.querySelector('#content-alert').textContent.includes('للمراجعة والاعتماد'), null, { timeout: 6000 });
  await sleep(350);
  const msg = await txt('#content-alert');
  /* نتحقق كزائر غير مسجل: العنصر المنشور سابقًا صار بانتظار الاعتماد ولا يظهر للعموم */
  await page.evaluate(() => sessionStorage.removeItem('khatm:session'));
  await goto('item.html?id=C-0005');
  const pub = await txt('#item-root');
  const passEditor = formOpen && msg.includes('للمراجعة والاعتماد: C-0005') && pub.includes('المحتوى غير متاح');
  /* المدير يعيد الاعتماد */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-content.html?tab=pending');
  await sleep(300);
  const row = page.locator('#rows tr', { hasText: 'C-0005' });
  await row.locator('button[data-act="approve"]').click();
  await sleep(600);
  const adminMsg = await txt('#content-alert');
  await goto('item.html?id=C-0005');
  const pub2 = await txt('#item-root');
  const conds = {
    formOpen, reviewAlert: msg.includes('للمراجعة والاعتماد: C-0005'), hiddenWhilePending: pub.includes('المحتوى غير متاح'),
    adminApproved: adminMsg.includes('تم اعتماد العنصر ونشره'), visibleAgain: !pub2.includes('المحتوى غير متاح'),
    updatedSummary: pub2.includes('ملخص محدَّث بواسطة المحرر')
  };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | msg=' + msg.slice(0, 80) + ' | adminMsg=' + adminMsg.slice(0, 60) + ' | pub=' + pub.slice(0, 60) + ' | pub2=' + pub2.slice(0, 80)
      : 'ظهر تنبيه «إعادة الاعتماد» للمحرر، واختفى C-0005 ثم عاد بعد اعتماد المدير'
  };
});

await T('T09b', 'إرجاع المدير لعنصر بملاحظة تظهر للمحرر، ثم إعادة الإرسال والحذف', async () => {
  /* 1) المحرر ينشئ عنصرًا جديدًا ويضغط إرسال للاعتماد */
  await login('editor@demo.test', 'Editor@2026', /admin-content\.html/);
  await page.click('#btn-new');
  await sleep(250);
  const publishHiddenForEditor = await page.locator('#btn-publish-direct').isHidden();
  await page.selectOption('#f-type', 'news');
  await page.selectOption('#f-committee', '');
  await page.fill('#f-title', 'خبر تجريبي آلي: إرجاع بملاحظة');
  await page.fill('#f-body', 'نص تجريبي لاختبار إرجاع العنصر من المدير إلى المحرر مع ملاحظة مراجعة واضحة، ثم إعادة الإرسال.');
  await page.click('.btn-intent[data-intent="review"]');
  await page.waitForSelector('#content-alert .alert', { timeout: 5000 });
  const m1 = await txt('#content-alert');
  const id = (m1.match(/C-\d{4}/) || [''])[0];
  S.rejectedId = id;
  await sleep(300);
  const editorNoAdminBtns = (await count('#rows button[data-act="approve"]')) === 0 && (await count('#rows button[data-act="delete"]')) === 0;

  /* 2) المدير يحاول الإرجاع بدون ملاحظة ثم بملاحظة */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-content.html?tab=pending');
  await sleep(300);
  await page.locator('#rows tr', { hasText: id }).locator('button[data-act="reject"]').click();
  await page.waitForSelector('#reject-dialog[open]', { timeout: 3000 });
  await page.click('#reject-confirm');
  await sleep(150);
  const emptyNoteErr = await txt('#reject-error');
  await page.fill('#reject-note', 'يرجى إضافة مصدر الصورة وتوضيح تاريخ الفعالية.');
  await page.click('#reject-confirm');
  await page.waitForSelector('#content-alert .alert', { timeout: 5000 });
  await sleep(350);
  const m2 = await txt('#content-alert');
  /* بعد الإرجاع يعود العنصر مسودة: ننتقل لتبويب المسودات للتحقق من ظهور ملاحظة المراجعة */
  await goto('admin-content.html?tab=draft');
  await sleep(350);
  const rowAfterReject = await txt('#rows');
  const rejectedOk = m2.includes('تم إرجاع العنصر') && rowAfterReject.includes(id) &&
    rowAfterReject.includes('ملاحظة المراجعة') && rowAfterReject.includes('توضيح تاريخ الفعالية');

  /* 3) المحرر يرى الملاحظة عند فتح العنصر ويعيد الإرسال */
  await login('editor@demo.test', 'Editor@2026', /admin-content\.html/);
  await goto('admin-content.html?edit=' + id);
  await sleep(500);
  const noteTxt = await txt('#review-note');
  const formOpen = await page.locator('#content-form-panel').evaluate(el => !el.classList.contains('form-panel--hidden'));
  await page.fill('#f-body', 'نص تجريبي معدَّل بعد ملاحظة المراجعة: أُضيف مصدر الصورة وتاريخ الفعالية بوضوح داخل النص.');
  await page.click('.btn-intent[data-intent="review"]');
  await page.waitForSelector('#content-alert .alert', { timeout: 5000 });
  await sleep(350);
  const m3 = await txt('#content-alert');
  const rowsAfterEdit = await txt('#rows');

  /* 4) المدير يحذف العنصر بعد تأكيد */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-content.html');
  await sleep(300);
  await page.locator('#rows tr', { hasText: id }).locator('button[data-act="delete"]').click();
  await confirmYes();
  await sleep(400);
  const m4 = await txt('#content-alert');
  const rowGone = !(await txt('#rows')).includes(id);
  const conds = {
    editorPublishHidden: publishHiddenForEditor, editorNoAdminBtns, emptyNoteRejected: emptyNoteErr.includes('اكتب سبب الإرجاع'),
    rejectedWithNote: rejectedOk, editorFormOpen: formOpen, editorSeesNote: noteTxt.includes('توضيح تاريخ الفعالية'),
    resubmitted: m3.includes('للمراجعة والاعتماد: ' + id), noteCleared: !rowsAfterEdit.includes('توضيح تاريخ الفعالية'),
    deleted: m4.includes('تم حذف العنصر'), rowGone
  };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | id=' + id + ' | m2=' + m2.slice(0, 70) + ' | m3=' + m3.slice(0, 70) + ' | m4=' + m4.slice(0, 70)
      : 'رفض الإرجاع بدون ملاحظة، ثم إرجاع بملاحظة ظهرت للمحرر، وإعادة إرسال، وحذف نهائي لـ ' + id
  };
});

/* =========================================================
   رابعًا: إدارة الأعضاء (T21)
   ========================================================= */

await T('T21', 'تجديد عضوية منتهية + إضافة عضو + منع التكرار + إيقاف/تفعيل + رمز تحقق جديد', async () => {
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-members.html?filter=expired');
  await sleep(350);
  const expTxt = await txt('#rows');
  const onlyExpired = expTxt.includes('M-0005') && !expTxt.includes('M-0001');
  const row5 = page.locator('#rows tr', { hasText: 'M-0005' });
  const badgeBefore = ((await row5.locator('.badge').textContent()) || '').trim();
  const oldExpires = await row5.locator('td').nth(3).textContent();
  await row5.locator('button[data-act="renew"]').click();
  await page.waitForSelector('#members-alert .alert.ok', { timeout: 5000 });
  await sleep(350);
  const renewMsg = await txt('#members-alert');
  await page.selectOption('#filter-status', '');
  await sleep(250);
  const badgeAfter = ((await page.locator('#rows tr', { hasText: 'M-0005' }).locator('.badge').textContent()) || '').trim();
  /* صفحة التحقق تعرض «سارية» */
  await goto('verify.html?c=' + codeOf('M-0005'));
  await page.waitForSelector('.verify-result');
  const verifyTxt = await txt('.verify-result');
  const verifyCls = await page.locator('.verify-result').getAttribute('class');
  /* حساب العضو المنتهي يسجل الدخول ويرى الكارت ساريًا */
  await login('expired@demo.test', 'Expired@2026', /member\.html/);
  const cardBadge = await txt('#card-status');

  /* إضافة عضو جديد */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-members.html');
  await sleep(350);
  await page.click('#btn-new');
  await sleep(300);
  const defJoined = await page.inputValue('#m-joined');
  const defExpires = await page.inputValue('#m-expires');
  await page.fill('#m-name', 'م. تجريبي اختبار آلي');
  await page.fill('#m-field', 'هندسة مدنية');
  await page.fill('#m-branch', 'فرع دمنهور');
  await page.click('#btn-save-member');
  await page.waitForSelector('#members-alert .alert.ok', { timeout: 5000 });
  await sleep(400);
  const addMsg = await txt('#members-alert');
  const newCode = (addMsg.match(/كود التحقق: ([A-Za-z0-9]{8})/) || [])[1] || '';
  const newId = (addMsg.match(/M-\d{4}/) || [''])[0];
  S.newMemberId = newId; S.newMemberCode = newCode;
  /* تكرار نفس الاسم والتخصص والفرع */
  await page.click('#btn-new');
  await sleep(250);
  await page.fill('#m-name', 'م. تجريبي اختبار آلي');
  await page.fill('#m-field', 'هندسة مدنية');
  await page.fill('#m-branch', 'فرع دمنهور');
  await page.click('#btn-save-member');
  await sleep(300);
  const dupErr = await txt('#form-errors');
  await page.click('#btn-cancel-2');
  /* العضو الجديد ساري */
  await goto('verify.html?c=' + newCode);
  await page.waitForSelector('.verify-result');
  const nv1 = await txt('.verify-result');
  /* إيقاف */
  await goto('admin-members.html');
  await sleep(350);
  await page.locator('#rows tr', { hasText: newId }).locator('button[data-act="toggle"]').click();
  await confirmYes();
  await sleep(400);
  const susMsg = await txt('#members-alert');
  await goto('verify.html?c=' + newCode);
  await page.waitForSelector('.verify-result');
  const nv2 = await txt('.verify-result');
  const nv2cls = await page.locator('.verify-result').getAttribute('class');
  /* إعادة تفعيل */
  await goto('admin-members.html');
  await sleep(350);
  await page.locator('#rows tr', { hasText: newId }).locator('button[data-act="toggle"]').click();
  await sleep(400);
  const actMsg = await txt('#members-alert');
  /* رمز تحقق جديد */
  await page.locator('#rows tr', { hasText: newId }).locator('button[data-act="newcode"]').click();
  await confirmYes();
  await sleep(400);
  const ncMsg = await txt('#members-alert');
  const code2 = (ncMsg.match(/\(([A-Za-z0-9]{8})\)|: ([A-Za-z0-9]{8})\b/) || []).slice(1).find(Boolean) || '';
  /* الرمز القديم لم يعد صالحًا والجديد يعمل */
  await goto('verify.html?c=' + newCode);
  await page.waitForSelector('.verify-result');
  const oldCodeTxt = await txt('.verify-result');
  await goto('verify.html?c=' + code2);
  await page.waitForSelector('.verify-result');
  const newCodeTxt = await txt('.verify-result');

  const pass = onlyExpired && badgeBefore === 'العضوية منتهية' && renewMsg.includes('تم تجديد عضوية') && renewMsg.includes('M-0005') &&
    badgeAfter === 'العضوية سارية' && verifyTxt.includes('العضوية سارية') && verifyCls.includes('ok') && cardBadge.includes('العضوية سارية') &&
    newId === 'M-0021' && defJoined.length === 10 && defExpires.length === 10 && /^[A-Za-z0-9]{8}$/.test(newCode) &&
    addMsg.includes('تمت إضافة العضو') && dupErr.includes('هذا العضو مسجل بالفعل بنفس التخصص والفرع') &&
    nv1.includes('العضوية سارية') && susMsg.includes('تم إيقاف عضوية') && nv2.includes('العضوية موقوفة') && nv2cls.includes('bad') &&
    actMsg.includes('تمت إعادة تفعيل عضوية') && ncMsg.includes('تم توليد كود تحقق جديد') && code2 && code2 !== newCode &&
    oldCodeTxt.includes('غير مسجل في النقابة') && newCodeTxt.includes('العضوية سارية');
  return {
    pass,
    note: 'M-0005 جُددت (' + oldExpires.trim() + ' ← سارية)؛ ' + newId + ' أُضيف بكود ' + newCode + ' ثم أُوقف وأُعيد تفعيله؛ الرمز الجديد ' + code2 + ' حلّ محل القديم؛ التكرار مرفوض'
  };
});

/* =========================================================
   خامسًا: العضو يقدم طلبًا، والإدارة تحدّثه (T19, T20)
   ========================================================= */

await T('T19', 'عضو يقدّم طلب تجديد: يظهر في «طلباتي» مع شريط المراحل وإشعار استلام', async () => {
  await login('member@demo.test', 'Member@2026', /member\.html/);
  await goto('requests.html');
  const before = await count('#my-requests .request-card');
  await page.click('#services button[data-service="renew"]');
  await page.waitForSelector('#requests-alert .alert.ok', { timeout: 5000 });
  const msg = await txt('#requests-alert');
  const rid = (msg.match(/R-\d{4}/) || [''])[0];
  S.requestId = rid;
  await sleep(350);
  const after = await count('#my-requests .request-card');
  const card = page.locator('#my-requests .request-card', { hasText: rid }).first();
  const cardTxt = (await card.textContent()) || '';
  const current = ((await card.locator('.stepper li[aria-current="step"]').textContent()) || '').trim();
  await goto('member.html');
  const notices = await txt('#notices');
  const pass = /^R-\d{4}$/.test(rid) && after === before + 1 && cardTxt.includes('تجديد العضوية') &&
    current.includes('تم الاستلام') && notices.includes('تم استلام طلبك') && notices.includes(rid) && notices.includes('تجديد العضوية');
  return { pass, note: 'الطلب ' + rid + ' في مرحلة «تم الاستلام» + إشعار استلام' };
});

await T('T20', 'المدير يغيّر مرحلة الطلب ويضيف أوراقًا ناقصة: يظهران للعضو مع إشعار', async () => {
  const rid = S.requestId;
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-requests.html?stage=received');
  await sleep(300);
  const filteredTxt = await txt('#rows');
  const filterOk = filteredTxt.includes(rid) && !filteredTxt.includes('R-0001');
  const row = page.locator('#rows tr[data-id="' + rid + '"]');
  await row.locator('[data-role="stage"]').selectOption('review');
  await row.locator('[data-role="missing"]').fill('صورة البطاقة الشخصية وإيصال السداد');
  await row.locator('button[data-act="save"]').click();
  await page.waitForSelector('#requests-alert .alert.ok', { timeout: 5000 });
  const am = await txt('#requests-alert');
  await sleep(300);
  /* العضو يرى التحديث */
  await login('member@demo.test', 'Member@2026', /member\.html/);
  await goto('requests.html');
  const card = page.locator('#my-requests .request-card', { hasText: rid }).first();
  const cardTxt = (await card.textContent()) || '';
  const current = ((await card.locator('.stepper li[aria-current="step"]').textContent()) || '').trim();
  await goto('member.html');
  const notices = await txt('#notices');
  const pass = filterOk && am.includes('تم حفظ تحديث الطلب ' + rid) && am.includes('أُرسل إشعار للعضو') &&
    cardTxt.includes('أوراق ناقصة:') && cardTxt.includes('صورة البطاقة الشخصية وإيصال السداد') && current.includes('قيد المراجعة') &&
    notices.includes('تحديث على طلبك ' + rid) && notices.includes('أوراق ناقصة: صورة البطاقة الشخصية وإيصال السداد');
  return { pass, note: 'المرحلة «قيد المراجعة» + أوراق ناقصة + إشعار تلقائي للعضو M-0001' };
});

/* =========================================================
   خامسًا: الشكاوى والإشعارات الإدارية وسجل العمليات
   ========================================================= */

await T('T16b', 'المدير يرد على الشكوى ويغلقها فتظهر للعضو ويصله إشعار', async () => {
  const qid = S.complaintId;
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-complaints.html');
  await sleep(300);
  /* التحقق من منع الإغلاق بدون رد على شكوى زائر */
  await page.locator('#rows tr', { hasText: 'Q-0002' }).locator('button[data-act="open"]').click();
  await sleep(300);
  await page.selectOption('#c-status', 'closed');
  await page.click('#btn-save-reply');
  await sleep(200);
  const closeErr = await txt('[data-err="reply"]');
  await page.click('#btn-cancel-reply');
  /* الرد على شكوى العضو */
  await page.locator('#rows tr', { hasText: qid }).locator('button[data-act="open"]').click();
  await sleep(300);
  const panelTitle = await txt('#detail-title');
  await page.selectOption('#c-status', 'closed');
  await page.fill('#c-reply', 'شكرًا لتواصلك. تم مراجعة طلبك وتجديد العضوية متاح الآن من صفحة الطلبات.');
  await page.click('#btn-save-reply');
  await page.waitForSelector('#complaints-alert .alert.ok', { timeout: 5000 });
  const am = await txt('#complaints-alert');
  /* المتابعة العامة برقم المتابعة */
  await goto('contact.html?track=' + qid);
  await sleep(400);
  const tr = await txt('#track-result');
  await login('member@demo.test', 'Member@2026', /member\.html/);
  const notices = await txt('#notices');
  const pass = panelTitle.includes(qid) && closeErr.includes('لا يمكن إغلاق الشكوى دون كتابة رد') &&
    am.includes('تم حفظ الحالة (مغلقة)') && am.includes('وأُرسل إشعار للعضو M-0001') &&
    tr.includes('مغلقة') && tr.includes('تجديد العضوية متاح الآن') &&
    notices.includes('تحديث على شكواك ' + qid) && notices.includes('تجديد العضوية متاح الآن');
  return { pass, note: qid + ': رد + حالة «مغلقة» + إشعار للعضو + منع الإغلاق بلا رد' };
});

await T('T22b', 'إدارة الإشعارات: إضافة ساري ومجدول ومنتهي، والتحقق من ظهور الساري فقط للعضو', async () => {
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-notifications.html');
  await sleep(300);

  async function addNotif(title, body, audience, publish, expires) {
    await page.fill('#n-title', title);
    await page.fill('#n-body', body);
    await page.selectOption('#n-audience', audience);
    await page.fill('#n-publish', publish);
    await page.fill('#n-expires', expires);
    await page.click('#btn-add');
    await page.waitForFunction(() => !document.querySelector('#notif-alert').hidden, null, { timeout: 5000 });
    await sleep(300);
    return await txt('#notif-alert');
  }
  /* تحقق: تاريخ الانتهاء قبل النشر */
  await page.fill('#n-title', 'إشعار تحقق الحقول');
  await page.fill('#n-body', 'نص تجريبي للتحقق من صحة التواريخ المدخلة.');
  await page.fill('#n-publish', dPlus(5));
  await page.fill('#n-expires', dPlus(1));
  await page.click('#btn-add');
  await sleep(250);
  const dateErr = await txt('[data-err="expires"]');
  await page.click('#btn-reset-form');

  const mA = await addNotif('إشعار تجريبي: مواعيد المكتب في يناير', 'نحيطكم علمًا بمواعيد العمل الجديدة خلال شهر يناير القادم.', 'all', dPlus(0), '');
  const idA = (mA.match(/N-\d{4}/) || [''])[0];
  const mB = await addNotif('إشعار مجدول تجريبي: حملة التبرع', 'تفاصيل حملة التبرع بالدم المقررة الشهر القادم.', 'all', dPlus(1), '');
  const idB = (mB.match(/N-\d{4}/) || [''])[0];
  const mC = await addNotif('إشعار منتهي تجريبي: تسجيل الورشة', 'انتهى التسجيل في الورشة التجريبية هذا الشهر.', 'M-0001', dPlus(-5), dPlus(-1));
  const idC = (mC.match(/N-\d{4}/) || [''])[0];
  S.notifScheduledId = idB;

  /* العضو: يرى الساري فقط دون المجدول والمنتهي */
  await login('member@demo.test', 'Member@2026', /member\.html/);
  const notices = await txt('#notices');
  const memberOk = notices.includes('إشعار تجريبي: مواعيد المكتب في يناير') && !notices.includes('إشعار مجدول تجريبي') && !notices.includes('إشعار منتهي تجريبي');

  /* المدير يحذف الإشعار المجدول بعد التأكيد */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-notifications.html');
  await sleep(300);
  const chipsTxt = await txt('#state-chips');
  await page.locator('#rows tr', { hasText: idB }).locator('button[data-act="delete"]').click();
  await confirmYes();
  await sleep(400);
  const delMsg = await txt('#notif-alert');
  const rowsTxt = await txt('#rows');
  const pass = dateErr.includes('تاريخ الانتهاء قبل تاريخ بداية النشر') &&
    mA.includes('الحالة: ساري') && mB.includes('الحالة: مجدول') && mC.includes('الحالة: منتهي') &&
    idA && idB && idC && memberOk && chipsTxt.includes('ساري') && chipsTxt.includes('مجدول') && chipsTxt.includes('منتهي') &&
    delMsg.includes('تم حذف الإشعار ' + idB) && !rowsTxt.includes('إشعار مجدول تجريبي');
  return {
    pass,
    note: 'ساري ' + idA + ' ظهر للعضو؛ المجدول ' + idB + ' حُذف؛ المنتهي ' + idC + ' مخفي؛ تحقق التواريخ يعمل'
  };
});

await T('X-audit', 'سجل العمليات: الأحدث أولًا + فلاتر + تصدير CSV', async () => {
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-audit.html');
  await sleep(400);
  const total = await count('#rows tr');
  const topRows = await page.locator('#rows tr').evaluateAll(rows => rows.slice(0, 6).map(r => r.textContent));
  const newestOk = topRows[0].includes('تسجيل دخول') && topRows[0].includes('admin@demo.test') && topRows.some(t => t.includes('حذف') && t.includes('admin@demo.test'));
  await page.selectOption('#filter-action', 'publish');
  await sleep(200);
  const pubRows = await page.locator('#rows tr').allTextContents();
  const pubOk = pubRows.length >= 2 && pubRows.every(t => t.includes('نشر / اعتماد'));
  await page.selectOption('#filter-action', '');
  await page.fill('#search', 'C-0005');
  await sleep(200);
  const searchTxt = await txt('#rows');
  const searchOk = searchTxt.includes('C-0005') && !searchTxt.includes('M-0021');
  await page.fill('#search', '');
  await sleep(200);
  const dl = await downloadByClick('#btn-export');
  S.auditCsv = dl;
  const csvOk = dl.name.startsWith('khatm-audit-') && dl.name.endsWith('.csv') && dl.text.startsWith('\uFEFF') &&
    dl.text.includes('"الوقت","المستخدم","الإجراء","الكيان","المعرف","التفاصيل"') &&
    dl.text.includes('إرجاع بملاحظة') && dl.text.includes('editor@demo.test') && dl.text.includes('تجديد عضوية');
  const conds = { total: total > 25, newestOk, pubOk, searchOk, csvOk, csvName: dl.name.startsWith('khatm-audit-') };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | total=' + total + ' | pub=' + pubRows.length + ' | search=' + searchTxt.slice(0, 60) + ' | csvHasReject=' + dl.text.includes('إرجاع بملاحظة') + ' csvHasRenew=' + dl.text.includes('تجديد عضوية')
      : total + ' عملية مسجلة؛ الفلاتر تعمل؛ CSV بـ BOM وترويسة عربية (' + dl.name + ')'
  };
});

await T('X-reports', 'التقارير الإحصائية: أرقام مجمّعة بلا أسماء + المساعد + المحتوى المنتظر', async () => {
  await goto('admin-reports.html');
  await page.waitForSelector('#summary-kpis .kpi', { timeout: 6000 });
  await sleep(400);
  const kpiCount = await count('#summary-kpis .kpi');
  const mTotal = await txt('#m-total');
  const rTotal = await txt('#r-total');
  const qTotal = await txt('#q-total');
  const avgVisible = await visible('#r-avg');
  const avgTxt = await txt('#r-avg');
  const aKpis = await txt('#assistant-kpis');
  const expectedPct = Math.round((S.assistantHits / (S.assistantHits + S.assistantMisses)) * 100) + '%';
  const assistantOk = aKpis.includes(String(S.assistantHits + S.assistantMisses)) && aKpis.includes(String(S.assistantHits)) &&
    aKpis.includes(String(S.assistantMisses)) && aKpis.includes(expectedPct);
  const topTxt = await txt('#rep-assistant-top');
  const missTxt = await txt('#rep-assistant-miss');
  const pendingTxt = await txt('#rep-content-pending');
  const bodyText = await page.locator('body').innerText();
  const memberNames = [...MEMBERS.map(m => m.name), 'م. تجريبي اختبار آلي'];
  const leaked = memberNames.filter(n => bodyText.includes(n));
  const overflow = await page.evaluate(() => Array.from(document.querySelectorAll('.progress-cell')).filter(el => el.scrollWidth > el.clientWidth + 1).length);
  const pass = kpiCount === 14 && mTotal === '21' && rTotal === '10' && qTotal === '6' &&
    avgVisible && avgTxt.includes('متوسط مدة الإنجاز') && assistantOk &&
    topTxt.includes('كيف أجدد عضويتي؟') && missTxt.includes('سعر الدولار') && missTxt.includes('قصيدة') &&
    pendingTxt.includes('C-0013') && pendingTxt.includes('C-0039') && !pendingTxt.includes('C-0012') &&
    leaked.length === 0 && overflow === 0;
  return {
    pass,
    note: 'KPIs=14، أعضاء=' + mTotal + '، طلبات=' + rTotal + '، شكاوى=' + qTotal +
      '، المساعد=' + S.assistantHits + ' إجابة/' + S.assistantMisses + ' بدون (' + expectedPct + ')، لا أسماء أعضاء، أشرطة التقدم غير مقتطعة'
  };
});

await T('T28', 'تصدير CSV للتقرير وفتحه بترميز عربي سليم (BOM)', async () => {
  const dl = await downloadByClick('[data-export="members"]');
  const lines = dl.text.split('\r\n');
  const statusCounts = [...dl.text.matchAll(/"حالة العضوية","[^"]+","(\d+)","(\d+)%"/g)].map(m => +m[1]);
  const statusSum = statusCounts.reduce((a, b) => a + b, 0);
  const conds = {
    name: /^khatm-report-members-\d{4}-\d{2}-\d{2}\.csv$/.test(dl.name), bom: dl.text.startsWith('\uFEFF'),
    header: lines[0].replace('\uFEFF', '') === '"التصنيف","البند","العدد","النسبة"',
    groups: dl.text.includes('"حالة العضوية"') && dl.text.includes('"التخصص"') && dl.text.includes('"الفرع"'),
    total: statusSum === 21, auditCsv: !!(S.auditCsv && S.auditCsv.text.startsWith('\uFEFF'))
  };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | header=' + JSON.stringify(lines[0].slice(0, 60)) + ' | sum=' + statusSum + ' | audit=' + !!S.auditCsv
      : dl.name + ' — ' + (lines.length - 1) + ' صفًا؛ مجموع حالات العضوية = ' + statusSum + '؛ BOM موجود (UTF-8 يفتح عربيًا في Excel) + CSV سجل العمليات'
  };
});

/* =========================================================
   سادسًا: النسخ الاحتياطي والاسترجاع وإعادة التهيئة (T24)
   ========================================================= */

await T('T24', 'نسخة احتياطية ثم إعادة تهيئة ثم استرجاع: رجوع البيانات كاملة', async () => {
  await goto('admin-reports.html');
  await page.waitForSelector('#summary-kpis .kpi');
  const dl = await downloadByClick('#btn-backup');
  const backupPath = path.join(os.tmpdir(), 'opencode', 'khatm-backup-e2e.json');
  fs.writeFileSync(backupPath, dl.text, 'utf8');
  S.backupPath = backupPath;
  const backupOk = /^khatm-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.name);
  let parsed = null;
  try { parsed = JSON.parse(dl.text); } catch (e) { /* تجاهل */ }
  const parsedOk = parsed && parsed.data && parsed.data.content.length === 40 && parsed.data.members.length === 21 && parsed.data.chat_log.length === 15;
  const bmsg = await txt('#backup-msg');

  /* إعادة التهيئة */
  await page.click('#btn-reset');
  await page.waitForSelector('#confirm[open]', { timeout: 3000 });
  const confirmTxt = await txt('#confirm .modal__body p');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), page.click('#confirm button[value="yes"]')]);
  await sleep(900);
  const afterReset = await page.evaluate(() => ({
    content: JSON.parse(localStorage.getItem('khatm:content') || '[]').length,
    members: JSON.parse(localStorage.getItem('khatm:members') || '[]').length,
    chat: JSON.parse(localStorage.getItem('khatm:chat_log') || '[]').length
  }));
  const resetOk = afterReset.content === 39 && afterReset.members === 20 && afterReset.chat === 0 && confirmTxt.includes('إعادة التهيئة ستحذف');

  /* الاسترجاع من الملف */
  await page.setInputFiles('#restore-file', backupPath);
  await page.waitForSelector('#confirm[open]', { timeout: 4000 });
  const restoreConfirm = await txt('#confirm .modal__body p');
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), page.click('#confirm button[value="yes"]')]);
  await page.waitForSelector('#summary-kpis .kpi', { timeout: 6000 });
  await sleep(500);
  const afterRestore = await page.evaluate(pid => ({
    content: JSON.parse(localStorage.getItem('khatm:content') || '[]').length,
    members: JSON.parse(localStorage.getItem('khatm:members') || '[]').length,
    chat: JSON.parse(localStorage.getItem('khatm:chat_log') || '[]').length,
    hasNew: JSON.parse(localStorage.getItem('khatm:content') || '[]').some(c => c.id === pid),
    hasMember: JSON.parse(localStorage.getItem('khatm:members') || '[]').some(m => m.id === 'M-0021')
  }), S.pendingId);
  const totalTxt = await txt('#m-total');
  const pass = backupOk && parsedOk && bmsg.includes('تم تنزيل النسخة الاحتياطية') && resetOk &&
    restoreConfirm.includes('الاسترجاع سيستبدل البيانات الحالية') &&
    afterRestore.content === 40 && afterRestore.members === 21 && afterRestore.chat === 15 && afterRestore.hasNew && afterRestore.hasMember && totalTxt === '21';
  return { pass, note: dl.name + ': بعد التهيئة (39 محتوى/20 عضو/0 محادثة) ثم الاسترجاع (40/21/15) والمحتوى ' + S.pendingId + ' والعضو M-0021 عادا' };
});

await T('X-backup-invalid', 'استرجاع ملف غير صالح يُرفض برسالة واضحة دون استبدال البيانات', async () => {
  const bad = path.join(os.tmpdir(), 'opencode', 'khatm-bad-backup.json');
  fs.writeFileSync(bad, '{ "not": "a backup" }', 'utf8');
  await page.setInputFiles('#restore-file', bad);
  await page.waitForSelector('#confirm[open]', { timeout: 4000 });
  await page.click('#confirm button[value="yes"]');
  await page.waitForSelector('#backup-msg .alert.bad', { timeout: 5000 });
  const msg = await txt('#backup-msg');
  const members = await page.evaluate(() => JSON.parse(localStorage.getItem('khatm:members') || '[]').length);
  return { pass: msg.includes('ملف النسخة الاحتياطية غير صالح') && members === 21, note: msg };
});

/* =========================================================
   سابعًا: PWA والإتاحة والموبايل (T25–T27)
   ========================================================= */

await T('T25', 'PWA: manifest + أيقونات + Service Worker + العمل دون إنترنت (التثبيت الفعلي على هاتف خطوة يدوية)', async () => {
  await goto('index.html');
  const swState = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, reason: 'no-sw' };
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(res => setTimeout(() => res(null), 9000))
    ]);
    if (!reg) return { ok: false, reason: 'ready-timeout' };
    return { ok: true, scope: reg.scope, active: !!(reg.active && reg.active.state === 'activated') };
  });
  let controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  if (!controlled) { await page.reload({ waitUntil: 'networkidle' }); controlled = await page.evaluate(() => !!navigator.serviceWorker.controller); }
  const manifest = await page.evaluate(async () => {
    const res = await fetch('manifest.json');
    const j = await res.json();
    const sizes = {};
    for (const src of ['icons/192.png', 'icons/512.png', 'icons/512-maskable.png']) {
      const r = await fetch(src);
      const bmp = await createImageBitmap(await r.blob());
      sizes[src] = r.status + ':' + bmp.width + 'x' + bmp.height;
    }
    const fav = await fetch('icons/favicon.svg');
    return { status: res.status, name: j.name, short: j.short_name, start: j.start_url, scope: j.scope, display: j.display, dir: j.dir, lang: j.lang, sizes, fav: fav.status, icons: (j.icons || []).length };
  });
  const cacheInfo = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open('khatm-v2');
    const reqs = await c.keys();
    const has = async u => !!(await c.match(u));
    return { keys, count: reqs.length, index: await has('index.html'), css: await has('css/components.css'), data: await has('data/faq.json'), sw: await has('sw.js'), pdf: await has('assets/files/safety-guide.pdf') };
  });
  /* اختبار العمل دون إنترنت */
  let offlineOk = false, offlineTitle = '';
  try {
    await ctx.setOffline(true);
    await page.goto(BASE + 'index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await sleep(900);
    offlineTitle = await page.title();
    const stat = await txt('#stat-members');
    offlineOk = offlineTitle.includes('ختم') && (await visible('#quick-verify'));
  } catch (e) { offlineTitle = 'ERR:' + e.message; }
  await ctx.setOffline(false);
  await goto('index.html');
  const manifestOk = manifest.status === 200 && manifest.start === 'member.html' && manifest.display === 'standalone' &&
    manifest.dir === 'rtl' && manifest.lang === 'ar' && manifest.sizes['icons/192.png'] === '200:192x192' &&
    manifest.sizes['icons/512.png'] === '200:512x512' && manifest.fav === 200;
  const cacheOk = swState.ok && swState.active && controlled && cacheInfo.keys.includes('khatm-v2') &&
    cacheInfo.count >= 80 && cacheInfo.index && cacheInfo.css && cacheInfo.data && cacheInfo.pdf;
  return {
    pass: manifestOk && cacheOk && offlineOk,
    partial: true,
    note: 'manifest سليم وأيقونات 192/512 + SW مفعّل ومتحكم + ذاكرة ' + cacheInfo.count + ' أصلًا + فتح index دون إنترنت=' + offlineOk +
      ' | التثبيت الفعلي على هاتف (Android/iOS) وإيقاف شريط المتصفح يتطلب جهازًا حقيقيًا وHTTPS'
  };
});

await T('T26', 'كل الصفحات على عرض 360 بكسل: لا تمرير أفقي ولا محتوى مقطوع', async () => {
  await page.setViewportSize({ width: 360, height: 760 });
  const problems = [];
  let checked = 0;
  async function check(url, label) {
    await goto(url, 'networkidle');
    await sleep(350);
    checked++;
    const o = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      iw: window.innerWidth,
      skip: !!document.querySelector('.skip-link'),
      lang: document.documentElement.lang,
      dir: document.documentElement.dir
    }));
    if (o.sw > o.iw + 1) problems.push(label + ':' + o.sw + '>' + o.iw);
    if (!o.skip) problems.push(label + ':no-skip');
    if (o.lang !== 'ar' || o.dir !== 'rtl') problems.push(label + ':lang/dir');
  }
  const adminPages = ['admin.html', 'admin-content.html', 'admin-members.html', 'admin-requests.html', 'admin-complaints.html', 'admin-notifications.html', 'admin-audit.html', 'admin-reports.html'];
  for (const p of ['index.html', 'list.html?type=news', 'list.html?type=job', 'item.html?id=C-0001', 'contact.html', 'verify.html?c=' + codeOf('M-0001'), 'assistant.html']) await check(p, p);
  for (const p of adminPages) await check(p, p);
  await login('member@demo.test', 'Member@2026', /member\.html/);
  for (const p of ['member.html', 'requests.html']) await check(p, p);
  await logout();
  for (const p of ['login.html', 'register.html']) await check(p, p);
  await page.setViewportSize({ width: 1366, height: 900 });
  return { pass: problems.length === 0, note: problems.length ? problems.join('، ') : checked + ' صفحة بلا تمرير أفقي (بما فيها صفحات الإدارة) مع lang=ar dir=rtl ورابط تخطي' };
});

await T('T27', 'التنقل بالكيبورد فقط في صفحتين: رابط التخطي، حقول الدخول، وتبويبات المحتوى بالأسهم', async () => {
  await logout();
  await goto('index.html');
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => ({ cls: document.activeElement.className, text: document.activeElement.textContent.trim() }));
  const skipOk = String(first.cls).includes('skip-link') && first.text.includes('تخطي');
  await page.keyboard.press('Enter');
  await sleep(150);
  const mainFocused = await page.evaluate(() => document.activeElement.id === 'main');
  /* نموذج الدخول: الترتيب المرئي من أعلى لأسفل: البريد ← زر إظهار كلمة المرور (بجانب العنوان) ← حقل كلمة المرور ← زر الدخول */
  await goto('login.html');
  await page.focus('#email');
  await page.keyboard.press('Tab');
  const f1 = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Tab');
  const f2 = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.type('x');
  await page.keyboard.press('Tab');
  const f3 = await page.evaluate(() => document.activeElement.id);
  const loginOrder = f1 === 'toggle-pass' && f2 === 'password' && f3 === 'login-submit';
  /* تبويبات إدارة المحتوى: أسهم لوحة المفاتيح تغيّر التبويب المحدد */
  await login('admin@demo.test', 'Admin@2026', /admin\.html/);
  await goto('admin-content.html');
  await sleep(300);
  await page.focus('#tab-all');
  await page.keyboard.press('ArrowLeft');
  await sleep(200);
  const tab1 = await page.evaluate(() => ({ sel: document.querySelector('#tab-pending').getAttribute('aria-selected'), active: document.activeElement.id }));
  await page.keyboard.press('End');
  await sleep(200);
  const tab2 = await page.evaluate(() => ({ sel: document.querySelector('#tab-archived').getAttribute('aria-selected'), active: document.activeElement.id }));
  const tabsOk = tab1.sel === 'true' && tab1.active === 'tab-pending' && tab2.sel === 'true' && tab2.active === 'tab-archived';
  const focusCss = await page.evaluate(() => {
    let found = false;
    for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) { if (r.selectorText && r.selectorText.includes('focus-visible')) found = true; } } catch (e) { /* تجاهل */ } }
    return found;
  });
  const conds = { skipOk, mainFocused, loginOrder, tabsOk, focusCss };
  const failed = Object.keys(conds).filter(k => !conds[k]);
  return {
    pass: failed.length === 0,
    note: failed.length
      ? 'فشل: ' + failed.join('، ') + ' | f=' + [f1, f2, f3].join('→') + ' | tabs=' + JSON.stringify([tab1, tab2])
      : 'Tab الأول = رابط التخطي ثم Enter ينقل للتركيز على main؛ ترتيب حقول الدخول (' + [f1, f2, f3].join(' ← ') + ')؛ أسهم التبويبات تنقل التحديد والتركيز؛ أنماط :focus-visible موجودة'
  };
});

/* =========================================================
   الملخص النهائي
   ========================================================= */
const summary = {
  total: results.length,
  pass: results.filter(r => r.status === 'PASS').length,
  partial: results.filter(r => r.status === 'PARTIAL').length,
  fail: results.filter(r => r.status === 'FAIL').length,
  consoleErrors: consoleErrors.length,
  pageErrors: pageErrors.length,
  failedRequests: failedRequests.length,
  nativeDialogs: dialogs.length
};
log('\n== SUMMARY ==', JSON.stringify(summary));
if (consoleErrors.length) log('CONSOLE ERRORS:', JSON.stringify(consoleErrors, null, 2));
if (pageErrors.length) log('PAGE ERRORS:', JSON.stringify(pageErrors, null, 2));
if (failedRequests.length) log('FAILED REQUESTS:', JSON.stringify(failedRequests, null, 2));
if (dialogs.length) log('NATIVE DIALOGS:', JSON.stringify(dialogs, null, 2));
fs.writeFileSync(OUT_JSON, JSON.stringify({
  ranAt: new Date().toISOString(), base: BASE, browser: 'Microsoft Edge (Chromium) headless via playwright-core',
  viewport: '1366x900 (desktop), 360x760 (mobile)', summary, results,
  consoleErrors, pageErrors, failedRequests, nativeDialogs: dialogs
}, null, 2), 'utf8');
log('results →', OUT_JSON);
await browser.close();
process.exit(summary.fail > 0 || summary.consoleErrors > 0 || summary.pageErrors > 0 ? 1 : 0);
