/* صفحة تفاصيل المحتوى */
(async () => {
  Layout.render();
  const root = $('#item-root');
  const id = new URLSearchParams(location.search).get('id');
  let c = null;
  try { c = id ? await DB.get('content', id) : null; } catch (e) { console.error(e); }
  const me = Auth.current();
  const canPreview = !!(me && c && (me.role === 'admin' || Auth.canEditContent(me, c)));

  if (!c || (!Content.visible(c) && !canPreview)) {
    setTitle('المحتوى غير متاح');
    root.classList.remove('loading');
    root.innerHTML = '<div class="empty-state">' +
      '<p class="alert bad" role="alert">' + Icons.svg('alert') + '<div class="alert__text"><strong>المحتوى غير متاح.</strong> ' +
      'قد يكون الرابط غير صحيح، أو أن المحتوى غير منشور، أو انتهت صلاحيته.</div></p>' +
      '<p><a class="btn" href="index.html">العودة للرئيسية</a> <a class="btn btn-secondary" href="list.html?type=all">استعراض كل المحتوى</a></p></div>';
    return;
  }

  const typeLabel = Content.TYPES[c.type] || c.type;
  setTitle(c.title);
  $('#crumb-here').textContent = c.title;

  /* الحقول الإضافية حسب النوع */
  function detailsHtml() {
    const extra = c.extra || {};
    const fields = Content.EXTRA_FIELDS[c.type] || [];
    let rows = '';
    fields.forEach(([key]) => {
      if (key === 'file_url') return;
      const val = extra[key];
      if (val !== undefined && String(val).trim() !== '') {
        rows += '<div class="detail"><dt>' + esc(Content.EXTRA_LABEL[key] || key) + '</dt><dd>' + esc(val) + '</dd></div>';
      }
    });
    if (c.type === 'offer') {
      rows += '<div class="detail"><dt>فترة السريان</dt><dd>' + esc(c.expires || 'غير محددة') + '</dd></div>';
    }
    if (c.type === 'job' && extra.deadline && c.expires && extra.deadline !== c.expires) {
      rows += '<div class="detail"><dt>ينتهي الإعلان</dt><dd>' + esc(c.expires) + '</dd></div>';
    }
    return rows ? '<dl class="details">' + rows + '</dl>' : '';
  }

  function actionHtml() {
    const extra = c.extra || {};
    let html = '';
    if (c.type === 'book' && extra.file_url) {
      const url = safeUrl(extra.file_url);
      if (url) {
        html += '<p class="m-0"><a class="btn" href="' + esc(url) + '"' + (isHttpUrl(url) ? ' target="_blank" rel="noopener noreferrer"' : ' download') + '>' +
          Icons.svg('download') + ' تحميل الكتاب (PDF)</a></p>';
      }
    }
    return html;
  }

  async function committeeNewsHtml() {
    if (c.type !== 'committee') return '';
    const news = await DB.where('content', x => x.type === 'news' && x.committee === c.title && Content.visible(x));
    news.sort((a, b) => b.date.localeCompare(a.date));
    if (!news.length) return '<div class="related"><h2>أخبار اللجنة</h2><p class="muted">لا توجد أخبار منشورة لهذه اللجنة حاليًا.</p></div>';
    return '<div class="related"><h2>أخبار اللجنة</h2><ul class="related-list">' +
      news.map(n => '<li><a href="item.html?id=' + encodeURIComponent(n.id) + '">' + esc(n.title) + '</a><span class="meta">' + esc(n.date) + '</span></li>').join('') +
      '</ul></div>';
  }

  async function relatedHtml() {
    const rel = (await Content.list(c.type)).filter(x => x.id !== c.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
    if (!rel.length) return '';
    return '<div class="related"><h2>المزيد في ' + esc(typeLabel) + '</h2><ul class="related-list">' +
      rel.map(n => '<li><a href="item.html?id=' + encodeURIComponent(n.id) + '">' + esc(n.title) + '</a><span class="meta">' + esc(n.date) + '</span></li>').join('') +
      '</ul></div>';
  }

  const preview = !Content.visible(c);
  const statusBadge = (c.status === 'published')
    ? (preview ? '<span class="badge warn">منشور منتهي الصلاحية — مخفي عن الزوار</span>' : '')
    : '<span class="badge ' + (c.status === 'pending' ? 'amber' : c.status === 'archived' ? 'muted' : 'info') + '">' +
      (c.status === 'pending' ? 'بانتظار الاعتماد' : c.status === 'archived' ? 'مؤرشف' : 'مسودة') + '</span>';

  root.classList.remove('loading');
  root.innerHTML = '<article class="article">' +
    '<header class="article__head">' +
    (preview ? '<p class="alert warn" role="status">' + Icons.svg('eye') + '<div class="alert__text"><strong>معاينة:</strong> هذا العنصر غير ظاهر للزوار (' + esc(c.status === 'published' ? 'انتهت صلاحيته' : c.status === 'pending' ? 'بانتظار الاعتماد' : c.status === 'archived' ? 'مؤرشف' : 'مسودة') + ').</div></p>' : '') +
    '<p class="meta"><span class="badge info">' + esc(typeLabel) + '</span>' + statusBadge +
    (c.committee ? '<span>' + Icons.svg('committee', 'icon icon-sm') + ' ' + esc(c.committee) + '</span>' : '') +
    '<span>' + Icons.svg('calendar', 'icon icon-sm') + ' ' + esc(c.date) + '</span>' +
    (c.expires ? '<span>' + Icons.svg('clock', 'icon icon-sm') + ' ساري حتى ' + esc(c.expires) + '</span>' : '') + '</p>' +
    '<h1 class="article__title">' + esc(c.title) + '</h1>' +
    (c.summary ? '<p class="lead-text">' + esc(c.summary) + '</p>' : '') +
    '</header>' +
    '<img class="article__media" src="' + esc(Content.imageOf(c)) + '" alt="" width="900" height="400">' +
    detailsHtml() +
    actionHtml() +
    '<div class="article__body">' + esc(c.body) + '</div>' +
    (c.type === 'job' ? '<p class="alert info" role="note">' + Icons.svg('info') + '<div class="alert__text">' + esc(Content.JOB_DISCLAIMER) + '</div></p>' : '') +
    (c.type === 'offer' ? '<p class="alert info" role="note">' + Icons.svg('info') + '<div class="alert__text">العرض ساري حتى ' + esc(c.expires || 'إشعار آخر') + '. البيانات تجريبية ولأغراض العرض فقط.</div></p>' : '') +
    (c.type === 'edu' ? '<p class="alert info" role="note">' + Icons.svg('info') + '<div class="alert__text">هذه المواد التعليمية لا تتضمن أي حسابات أو أسماء أو صور للأطفال؛ المحتوى فقط.</div></p>' : '') +
    (await (async () => {
      let extra = '';
      if (canPreview) {
        extra += '<p class="alert info no-print" role="note">' + Icons.svg('edit') + '<div class="alert__text">وضع المعاينة متاح لك لأنك تملك صلاحية التعديل. ' +
          '<a href="admin-content.html?edit=' + encodeURIComponent(c.id) + '">فتح في لوحة المحتوى</a></div></p>';
      }
      return extra;
    })()) +
    (await committeeNewsHtml()) +
    (await relatedHtml()) +
    '<div class="article-nav"><a class="btn btn-secondary" href="list.html?type=' + encodeURIComponent(c.type) + '">' +
    Icons.svg('arrow-right') + ' العودة إلى ' + esc(typeLabel) + '</a>' +
    '<a class="btn btn-ghost" href="index.html">' + Icons.svg('home') + ' الرئيسية</a></div>' +
    '</article>';
})();
