/* =========================================================
   ختم — المساعد الذكي (assistant.js)
   «مساعد بحث ذكي» يعمل محليًا بالكامل على قاعدة المعرفة (faq.json)
   بدون أي اتصال بخدمة خارجية. ليس نموذجًا لغويًا توليديًا.
   ========================================================= */
const Assistant = (() => {
  /* مرادفات عامية → كلمات مطبعة (بعد norm) */
  const SYN = {
    'كارت': 'كارنيه', 'كارته': 'كارنيه', 'بطاقه': 'كارنيه',
    'تقاعد': 'معاش', 'معاشات': 'معاش',
    'جواز': 'زواج',
    'علاج': 'رعايه', 'مرض': 'رعايه', 'تامين': 'رعايه',
    'فاقد': 'بدل', 'ضايع': 'بدل', 'مفقود': 'بدل',
    'شكواي': 'شكاوى', 'شكوتي': 'شكاوى', 'اقتراحي': 'اقتراح'
  };
  const stem = w => norm(w).replace(/^ال/, '');
  let faq = [];

  async function init() { faq = await DB.all('faq'); }

  function tokens(q) {
    return norm(q).split(/[\s،,.؟?!:;()«»"'\-/\\]+/)
      .filter(w => w.length > 2)
      .map(w => { const base = stem(w); return SYN[base] || base; });
  }

  /* كلمة مفتاحية = 3 نقاط، مطابقة نص السؤال = نقطة */
  function score(entry, words) {
    const kws = (entry.keywords || []).map(stem);
    const qtext = stem(norm(entry.question));
    let s = 0;
    for (const w of words) {
      /* تطابق كامل، أو احتواء بسيط بشرط ألا تكون الكلمة الأقصر 3 أحرف فقط
         (حتى لا تُطابق «اكتب» كلمة «كتب» في المكتبة مثلًا) */
      if (kws.some(k => k === w || (k.length >= 4 && w.includes(k)) || (w.length >= 4 && k.includes(w)))) s += 3;
      else if (qtext.includes(w)) s += 1;
    }
    return s;
  }

  async function ask(q) {
    const words = tokens(q);
    const ranked = faq.map(e => ({ e, s: score(e, words) }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s); /* الترتيب مستقر: عند التساوي يفوز الأسبق في القاعدة */
    const hit = ranked.length && ranked[0].s >= 3 ? ranked[0].e : null;
    try {
      await DB.add('chat_log', {
        ts: new Date().toISOString(),
        faq_id: hit ? hit.id : null,
        q: hit ? '' : String(q).slice(0, 120)
      });
    } catch (e) { console.error('تعذر تسجيل سؤال المساعد', e); }
    return hit;
  }

  return { init, ask, tokens, score };
})();
