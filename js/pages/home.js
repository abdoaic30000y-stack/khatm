/* الصفحة الرئيسية */
(async () => {
  Layout.render();

  /* شريط التحقق السريع */
  const form = $('#quick-verify');
  const input = $('#qv-code');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const code = input.value.trim();
    if (!/^[A-Za-z0-9]{8}$/.test(code)) {
      input.setCustomValidity('كود التحقق يجب أن يكون 8 حروف أو أرقام إنجليزية');
      input.reportValidity();
      input.setCustomValidity('');
      input.focus();
      return;
    }
    location.href = 'verify.html?c=' + encodeURIComponent(code);
  });

  /* البحث العام */
  const search = $('#home-search');
  search.addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#home-q').value.trim();
    location.href = 'list.html?type=all' + (q ? '&q=' + encodeURIComponent(q) : '');
  });

  try {
    const [members, jobs, offers, committees, news] = await Promise.all([
      DB.all('members'), Content.list('job'), Content.list('offer'),
      Content.list('committee'), Content.list('news')
    ]);

    /* أرقام حقيقية من البيانات */
    $('#stat-members').textContent = members.filter(m => ['active', 'soon'].includes(memberStatus(m))).length;
    $('#stat-jobs').textContent = jobs.length;
    $('#stat-offers').textContent = offers.length;
    $('#stat-committees').textContent = committees.length;

    /* أحدث 3 أخبار منشورة */
    const latest = news.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    const box = $('#latest-news');
    if (!latest.length) {
      box.innerHTML = '<div class="empty-state"><strong>لا توجد أخبار منشورة حاليًا.</strong></div>';
      return;
    }
    box.innerHTML = latest.map(c =>
      '<article class="post-card">' +
      '<a href="item.html?id=' + encodeURIComponent(c.id) + '" tabindex="-1" aria-hidden="true">' +
      '<img class="post-card__media" src="' + esc(Content.imageOf(c)) + '" alt="" width="640" height="360" loading="lazy"></a>' +
      '<div class="post-card__body">' +
      '<p class="meta"><span class="badge info">' + esc(Content.TYPES[c.type]) + '</span>' +
      (c.committee ? '<span>' + esc(c.committee) + '</span>' : '') +
      '<span>' + esc(c.date) + '</span></p>' +
      '<h3><a href="item.html?id=' + encodeURIComponent(c.id) + '">' + esc(c.title) + '</a></h3>' +
      '<p class="post-card__summary">' + esc(c.summary) + '</p>' +
      '<div class="post-card__foot"><span class="meta">' + (c.extra && c.extra.source ? 'المصدر: ' + esc(c.extra.source) : '') + '</span>' +
      '<a class="post-card__more" href="item.html?id=' + encodeURIComponent(c.id) + '">اقرأ التفاصيل ' +
      '<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></a></div>' +
      '</div></article>'
    ).join('');
  } catch (err) {
    console.error(err);
    const box = $('#latest-news');
    if (box) box.innerHTML = '<div class="alert bad" role="alert">' + Icons.svg('alert') + '<div class="alert__text">تعذر تحميل البيانات. تأكد من تشغيل الموقع عبر خادم محلي (Live Server) وليس بفتح الملف مباشرة.</div></div>';
  }
})();
