/* =========================================================
   ختم — المنطق المشترك للأقسام (content.js)
   ========================================================= */
const Content = {
  TYPES: {
    news: 'الأخبار والإعلانات',
    committee: 'اللجان',
    offer: 'العروض والخصومات',
    job: 'الوظائف وفرص العمل',
    book: 'المكتبة الإلكترونية',
    edu: 'الخدمات التعليمية لأبناء المهندسين'
  },
  FILTER_FIELD: { edu: 'stage', book: 'category', offer: 'provider', job: 'company' },
  FILTER_LABEL: { edu: 'المرحلة الدراسية', book: 'التصنيف', offer: 'مقدم الخدمة', job: 'جهة العمل' },
  COVERS: {
    news: 'assets/covers/news.svg', committee: 'assets/covers/committee.svg',
    offer: 'assets/covers/offer.svg', job: 'assets/covers/job.svg',
    book: 'assets/covers/book.svg', edu: 'assets/covers/edu.svg'
  },
  EXTRA_FIELDS: {
    news: [['source', 'المصدر']],
    committee: [['head', 'رئيس اللجنة'], ['contact', 'وسيلة التواصل']],
    job: [['company', 'جهة العمل'], ['specialty', 'التخصص المطلوب'], ['conditions', 'الشروط'],
      ['deadline', 'آخر موعد للتقديم'], ['apply', 'طريقة التقديم']],
    offer: [['provider', 'مقدم الخدمة'], ['nature', 'طبيعة العرض'], ['discount', 'نسبة الخصم'],
      ['terms', 'شروط الاستفادة'], ['contact', 'وسيلة التواصل']],
    book: [['category', 'التصنيف'], ['file_url', 'رابط الملف'], ['license', 'الترخيص']],
    edu: [['stage', 'المرحلة الدراسية'], ['subject', 'المادة']]
  },
  /* أسماء عربية موحدة لكل الحقول الإضافية (للعرض في صفحة التفاصيل) */
  EXTRA_LABEL: {
    source: 'المصدر', head: 'رئيس اللجنة', contact: 'وسيلة التواصل',
    company: 'جهة العمل', specialty: 'التخصص المطلوب', conditions: 'الشروط',
    deadline: 'آخر موعد للتقديم', apply: 'طريقة التقديم',
    provider: 'مقدم الخدمة', nature: 'طبيعة العرض', discount: 'نسبة الخصم',
    terms: 'شروط الاستفادة', category: 'التصنيف', file_url: 'رابط الملف', license: 'الترخيص',
    stage: 'المرحلة الدراسية', subject: 'المادة'
  },
  JOB_DISCLAIMER: 'التحقق من الإعلان مسؤولية الباحث، وتعتمد النقابة سياسة لمراجعة الإعلانات.',
  /* القاعدة الذهبية للزوار: منشور فقط وغير منتهي الصلاحية */
  visible: c => c.status === 'published' && (!c.expires || c.expires >= today()),
  async list(type) {
    return DB.where('content', c => (type === 'all' || c.type === type) && Content.visible(c));
  },
  async committeeNames() {
    const items = await DB.where('content', c => c.type === 'committee');
    return items.map(c => c.title).sort((a, b) => a.localeCompare(b, 'ar'));
  },
  /* بحث: كل الكلمات مطلوبة (AND)، العنوان 3 نقاط وباقي الحقول نقطة، ترتيب ثابت */
  search(items, q) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return items.slice();
    return items
      .map(c => {
        const title = norm(c.title);
        const rest = norm([c.summary, c.body, c.committee, Content.TYPES[c.type] || '',
          ...Object.values(c.extra || {})].join(' '));
        let score = 0;
        for (const w of words) {
          if (title.includes(w)) score += 3;
          else if (rest.includes(w)) score += 1;
          else return null;
        }
        return { c, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .map(x => x.c);
  },
  paginate(items, page, size = 6) {
    const pages = Math.max(1, Math.ceil(items.length / size));
    const p = Math.min(Math.max(1, parseInt(page, 10) || 1), pages);
    return { rows: items.slice((p - 1) * size, p * size), page: p, pages };
  },
  imageOf(c) {
    return safeUrl(c && c.image) || Content.COVERS[(c && c.type) || 'news'] || Content.COVERS.news;
  }
};
