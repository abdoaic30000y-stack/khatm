/* اختبار عبر المتصفحات: Edge (Chromium) + Firefox + WebKit
   يتطلب: خادم محلي على 8765 + playwright-core + المتصفحات الثلاثة.
   التشغيل: PLAYWRIGHT_BROWSERS_PATH=<...> node tests/cross-browser.mjs
   للنسخة المنشورة: KHATM_BASE=https://<الحساب>.github.io/khatm/ KHATM_OUT=tests/cross-browser-live.json */
import { createRequire } from 'module';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { chromium, firefox, webkit } = require(path.join(os.tmpdir(), 'khatm-tools', 'node_modules', 'playwright-core'));
const BASE = process.env.KHATM_BASE || 'http://127.0.0.1:8765/';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const engines = [
  { name: 'Edge 159 (Chromium)', type: chromium, opts: { executablePath: EDGE, headless: true } },
  { name: 'Firefox 162', type: firefox, opts: { headless: true } },
  { name: 'WebKit 27.2 (Safari engine)', type: webkit, opts: { headless: true } }
];

const sleep = ms => new Promise(r => setTimeout(r, ms));
const report = { ranAt: new Date().toISOString(), base: BASE, engines: [] };

for (const eng of engines) {
  const rec = { engine: eng.name, checks: [], consoleErrors: [], pageErrors: [] };
  let browser;
  try {
    browser = await eng.type.launch(eng.opts);
    rec.version = browser.version();
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') rec.consoleErrors.push(m.text()); });
    page.on('pageerror', e => rec.pageErrors.push(e.message));
    let current = '';
    async function check(id, title, fn) {
      current = id;
      try {
        const r = await fn();
        rec.checks.push({ id, title, pass: !!(r === true || (r && r.pass)), note: (r && r.note) || '' });
      } catch (e) {
        rec.checks.push({ id, title, pass: false, note: 'EXCEPTION: ' + String(e.message || e).slice(0, 160) });
      }
    }
    const go = async (url, ms = 450) => { await page.goto(BASE + url, { waitUntil: 'networkidle' }); await sleep(ms); };
    const txt = async sel => (await page.locator(sel).innerText()).replace(/\s+/g, ' ').trim();
    const login = async (email, pass, re) => {
      await go('login.html', 250);
      await page.evaluate(() => sessionStorage.clear());
      await go('login.html', 250);
      await page.fill('#email', email);
      await page.fill('#password', pass);
      await Promise.all([page.waitForURL(re, { timeout: 8000 }), page.click('#login-submit')]);
      await page.waitForLoadState('networkidle'); await sleep(350);
    };

    await go('index.html', 300);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });

    await check('B01', 'الصفحة الرئيسية: العنوان والأقسام والمانيفست', async () => {
      await go('index.html', 600);
      const h1 = await txt('h1');
      const nav = await page.locator('header nav a').count();
      const manifest = await page.locator('link[rel="manifest"]').count();
      const sections = await txt('#sections, main');
      return { pass: h1.length > 5 && nav >= 6 && manifest === 1 && sections.includes('الأخبار'), note: 'h1 + ' + nav + ' روابط تنقل + manifest' };
    });

    await check('B02', 'القائمة والبحث: يظهر C-0001 ولا تظهر المسودة C-0012', async () => {
      await go('list.html?type=news&q=' + encodeURIComponent('مؤتمر'), 600);
      const t = await txt('#list');
      return { pass: t.includes('مؤتمر المهندسين الشباب') && !t.includes('خطة أنشطة النقابة'), note: 'بحث عربي داخل قائمة الأخبار' };
    });

    await check('B03', 'التحقق من العضوية: كود ساري يعرض الاسم والحالة', async () => {
      await go('verify.html?c=ePbyPvYq', 700);
      await page.waitForSelector('.verify-result.ok', { timeout: 5000 });
      const t = await txt('.verify-result');
      return { pass: t.includes('العضوية سارية') && t.includes('محمود السيد عبد الرحمن') && !t.includes('ePbyPvYq'), note: 'نتيجة خضراء + اسم العضو دون إظهار الكود' };
    });

    await check('B04', 'المساعد الذكي: سؤال عامي عن التجديد يعطي إجابة من FAQ', async () => {
      await go('assistant.html', 500);
      await page.fill('#chat-input', 'ازاي اجدد العضوية؟');
      await page.click('#chat-send');
      await page.waitForFunction(() => document.querySelectorAll('#chat .msg.bot').length >= 2, null, { timeout: 6000 });
      await sleep(300);
      const bots = await page.locator('#chat .msg.bot').allInnerTexts();
      const last = bots[bots.length - 1];
      return { pass: last.includes('تجديد') && last.includes('الأوراق المطلوبة'), note: 'إجابة من قاعدة المعرفة مع الأوراق المطلوبة' };
    });

    await check('B05', 'الشكاوى: إرسال شكوى وإصدار رقم متابعة', async () => {
      await go('contact.html', 500);
      await page.selectOption('#kind', 'complaint');
      await page.fill('#subject', 'استفسار عبر اختبار المتصفحات');
      await page.fill('#message', 'رسالة تجريبية للتحقق من إرسال الشكاوى عبر أكثر من محرك متصفح.');
      await page.click('#complaint-form button[type="submit"]');
      await page.waitForSelector('#contact-msg .alert', { timeout: 5000 });
      const t = await txt('#contact-msg');
      return { pass: /Q-\d{4}/.test(t) && t.includes('تم الاستلام'), note: t.match(/Q-\d{4}/)[0] };
    });

    await check('B06', 'إنشاء حساب ثم دخول: حساب بلا رقم عضوية يعرض حالة «غير مرتبط»', async () => {
      const email = 'cb-' + eng.name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '') + '@demo.test';
      await go('register.html', 400);
      await page.fill('#email', email);
      await page.fill('#password', 'Test@2026x');
      await page.fill('#confirm', 'Test@2026x');
      await page.click('#register-submit');
      await page.waitForSelector('#register-success:not([hidden])', { timeout: 5000 });
      await go('login.html', 400);
      await page.fill('#email', email);
      await page.fill('#password', 'Test@2026x');
      await Promise.all([page.waitForURL(/member\.html/, { timeout: 8000 }), page.click('#login-submit')]);
      await sleep(500);
      await page.waitForSelector('#member-empty:not([hidden])', { timeout: 5000 });
      const t = await txt('#member-empty');
      return { pass: t.includes('غير مرتبط برقم عضوية'), note: 'تسجيل + دخول + حالة الحساب غير المرتبط' };
    });

    await check('B07', 'بوابة العضو: الكارت وقلب QR وإتاحة aria', async () => {
      await login('member@demo.test', 'Member@2026', /member\.html/);
      await go('member.html', 700);
      await page.waitForSelector('#member-content:not([hidden])', { timeout: 5000 });
      const name = await txt('#card-name');
      await page.click('#flip-btn');
      await sleep(600);
      const qr = await page.locator('#card-qr svg').count();
      const pressed = await page.locator('#flip-btn').getAttribute('aria-pressed');
      const front = await page.locator('.id-card__front').getAttribute('aria-hidden');
      const back = await page.locator('.id-card__back').getAttribute('aria-hidden');
      return { pass: name.includes('محمود') && qr === 1 && pressed === 'true' && front === 'true' && back === 'false', note: 'QR SVG = 1، القلب يعمل' };
    });

    await check('B08', 'الطلبات: تقديم طلب ثم ظهوره في «طلباتي»', async () => {
      await go('requests.html', 600);
      const btns = await page.locator('#services button[data-service]').count();
      await page.click('#services button[data-service="certificate"]');
      await page.waitForSelector('#requests-alert .alert', { timeout: 5000 });
      await sleep(500);
      const t = await txt('#requests-alert');
      const list = await txt('#my-requests');
      const id = (t.match(/R-\d{4}/) || [''])[0];
      return { pass: btns === 3 && /^R-\d{4}$/.test(id) && list.includes(id), note: '3 خدمات؛ الطلب ' + id + ' ظهر في القائمة' };
    });

    await check('B09', 'لوحة المدير: الرسوم البيانية تُرسم والتقارير تعرض 14 مؤشرًا', async () => {
      await login('admin@demo.test', 'Admin@2026', /admin\.html/);
      await go('admin.html', 1100);
      const canvases = await page.evaluate(() => [...document.querySelectorAll('canvas')].map(c => c.width > 0 && c.height > 0));
      await go('admin-reports.html', 1100);
      const kpis = await page.locator('#summary-kpis .kpi').count();
      return { pass: canvases.length >= 2 && canvases.every(Boolean) && kpis >= 14, note: canvases.length + ' لوحة Chart.js + ' + kpis + ' مؤشرًا' };
    });

    await check('B10', 'دورة الاعتماد: المدير يعتمد C-0013 فيظهر للزائر', async () => {
      await go('admin-content.html?tab=pending', 600);
      const row = page.locator('#rows tr', { hasText: 'C-0013' });
      await row.locator('button[data-act="approve"]').click();
      await sleep(500);
      const msg = await txt('#content-alert');
      await page.evaluate(() => sessionStorage.clear());
      await go('item.html?id=C-0013', 600);
      const item = await txt('#item-root');
      return { pass: msg.includes('تم اعتماد العنصر') && item.includes('جامعة دمنهور') && !item.includes('المحتوى غير متاح'), note: 'اعتماد ثم ظهور علني' };
    });

    await check('B11', 'عرض 360 بكسل: الصفحات الرئيسية وبوابة العضو ولوحة الإدارة بلا تمرير أفقي', async () => {
      await page.setViewportSize({ width: 360, height: 760 });
      const pages = ['index.html', 'verify.html?c=ePbyPvYq', 'assistant.html', 'admin.html', 'admin-content.html', 'admin-reports.html', 'admin-requests.html'];
      const bad = [];
      for (const p of pages) {
        await go(p, 600);
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
        if (o.sw > o.iw + 1) bad.push(p + ':' + o.sw);
      }
      await login('member@demo.test', 'Member@2026', /member\.html/);
      for (const p of ['member.html', 'requests.html']) {
        await go(p, 600);
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
        if (o.sw > o.iw + 1) bad.push(p + ':' + o.sw);
      }
      await page.setViewportSize({ width: 1366, height: 900 });
      return { pass: bad.length === 0, note: bad.length ? 'تجاوز: ' + bad.join('، ') : '9 صفحات على 360px بلا تجاوز' };
    });

    await ctx.close();
  } catch (e) {
    rec.fatal = String(e.message || e);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  report.engines.push(rec);
  console.log(rec.engine + ' => ' + rec.checks.filter(c => c.pass).length + '/' + rec.checks.length + ' pass' + (rec.fatal ? ' FATAL ' + rec.fatal : '') + ' | consoleErr=' + rec.consoleErrors.length + ' pageErr=' + rec.pageErrors.length);
}

const flat = report.engines.flatMap(e => e.checks);
report.summary = {
  engines: report.engines.length,
  checks: flat.length,
  pass: flat.filter(c => c.pass).length,
  fail: flat.filter(c => !c.pass).length,
  consoleErrors: report.engines.reduce((n, e) => n + e.consoleErrors.length, 0),
  pageErrors: report.engines.reduce((n, e) => n + e.pageErrors.length, 0)
};
fs.writeFileSync(process.env.KHATM_OUT || path.join(HERE, 'cross-browser-results.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary));
process.exit(report.summary.fail ? 1 : 0);
