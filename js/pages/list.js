/* صفحة القائمة: بحث + تصفية + ترتيب + تقسيم صفحات */
(async () => {
  Layout.render();

  const params = new URLSearchParams(location.search);
  const rawType = params.get('type');
  const type = rawType === 'all' || Content.TYPES[rawType] ? rawType : null;

  const search = $('#search'), filter = $('#filter'), filterField = $('#filter-field');
  const sort = $('#sort'), list = $('#list'), info = $('#list-info'), prev = $('#prev'), next = $('#next');
  const pageInd = $('#page-indicator'), clearBtn = $('#clear-filters');

  $('#list-loading').hidden = true;
  if (!type) { $('#list-invalid').hidden = false; return; }
  $('#list-content').hidden = false;

  const DESC = {
    news: 'آخر أخبار النقابة واللجان والإعلانات الرسمية. تظهر الأخبار المنشورة غير المنتهية فقط.',
    committee: 'اللجان النوعية بالنقابة ومجالات عملها ووسائل التواصل معها.',
    offer: 'عروض وخصومات سارية لأعضاء النقابة مع الشروط وفترة السريان.',
    job: 'فرص العمل المتاحة للمهندسين. التحقق من الإعلان مسؤولية الباحث.',
    book: 'كتب وكتيبات متاحة للتحميل مع التصنيف والترخيص.',
    edu: 'خدمات ومواد تعليمية لأبناء المهندسين بحسب المرحلة الدراسية.',
    all: 'ابحث في كل أقسام المنصة: الأخبار واللجان والعروض والوظائف والمكتبة والخدمات التعليمية.'
  };
  const title = type === 'all' ? 'كل المحتوى' : Content.TYPES[type];
  $('#list-title').textContent = type === 'all' ? 'البحث في كل الأقسام' : title;
  $('#crumb-here').textContent = title;
  $('#list-desc').textContent = DESC[type];
  setTitle(title);
  if (rawType !== type) history.replaceState(null, '', 'list.html?type=' + encodeURIComponent(type));

  const initialQ = params.get('q') || '';
  if (initialQ) search.value = initialQ;

  let page = 1;
  const field = Content.FILTER_FIELD[type];
  const all = await Content.list(type);

  /* ملء قائمة التصفية من القيم الموجودة فعلاً */
  if (field) {
    const values = [...new Set(all.map(c => (c.extra || {})[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
    if (values.length) {
      filterField.hidden = false;
      $('#filter-label').textContent = Content.FILTER_LABEL[type] || 'تصفية';
      fillSelect(filter, [['', 'كل الخيارات'], ...values.map(v => [v, v])], '');
    }
  }

  function card(c) {
    const href = 'item.html?id=' + encodeURIComponent(c.id);
    return '<article class="post-card">' +
      '<a href="' + href + '" tabindex="-1" aria-hidden="true"><img class="post-card__media" src="' + esc(Content.imageOf(c)) + '" alt="" width="640" height="360" loading="lazy"></a>' +
      '<div class="post-card__body">' +
      '<p class="meta"><span class="badge info">' + esc(Content.TYPES[c.type]) + '</span>' +
      (c.committee ? '<span>' + esc(c.committee) + '</span>' : '') + '</p>' +
      '<h3><a href="' + href + '">' + esc(c.title) + '</a></h3>' +
      '<p class="post-card__summary">' + esc(c.summary) + '</p>' +
      '<div class="post-card__foot"><span class="meta">' + Icons.svg('calendar', 'icon icon-sm') + '<span>' + esc(c.date) + '</span></span>' +
      '<a class="post-card__more" href="' + href + '">اقرأ المزيد ' +
      Icons.svg('arrow-left', 'icon icon-sm') + '</a></div>' +
      '</div></article>';
  }

  function draw() {
    const q = search.value.trim();
    const f = filter.value;
    let items = Content.search(all, q);
    if (f && field) items = items.filter(c => (c.extra || {})[field] === f);
    if (!q) {
      items.sort((a, b) => sort.value === 'old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
    }
    const res = Content.paginate(items, page);
    page = res.page;
    list.innerHTML = res.rows.length
      ? res.rows.map(card).join('')
      : '<div class="empty-state span-all"><strong>لا توجد نتائج مطابقة.</strong><p>جرّب كلمات أقل أو تحقق من الإملاء، أو امسح البحث والتصفية لعرض كل العناصر.</p></div>';
    info.textContent = (q ? 'نتائج البحث عن «' + q + '»: ' : 'عدد النتائج: ') + items.length +
      (res.pages > 1 ? ' — صفحة ' + res.page + ' من ' + res.pages : '');
    pageInd.textContent = 'صفحة ' + res.page + ' من ' + res.pages;
    prev.disabled = res.page <= 1;
    next.disabled = res.page >= res.pages;
    clearBtn.hidden = !(q || f);
    const u = new URL(location.href);
    u.searchParams.set('type', type);
    if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
    history.replaceState(null, '', u.pathname + u.search);
  }

  function reset() { page = 1; draw(); }

  search.addEventListener('input', reset);
  filter.addEventListener('change', reset);
  sort.addEventListener('change', reset);
  prev.addEventListener('click', () => { if (page > 1) { page--; draw(); list.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  next.addEventListener('click', () => { page++; draw(); list.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  clearBtn.addEventListener('click', () => { search.value = ''; filter.value = ''; sort.value = 'new'; reset(); search.focus(); });

  draw();
})();
