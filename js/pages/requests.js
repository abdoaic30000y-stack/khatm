/* صفحة طلباتي: تقديم طلب جديد + متابعة مراحل الطلبات */
(async () => {
  const me = Auth.guard(['member']);
  if (!me) return;
  Layout.renderApp('طلباتي', 'requests');
  document.body.hidden = false;

  const alertBox = $('#requests-alert');
  const servicesBox = $('#services');
  const listBox = $('#my-requests');
  const countEl = $('#mine-count');

  /* بطاقات الخدمات الثلاث */
  servicesBox.innerHTML = Object.entries(Member.SERVICES).map(([key, s]) =>
    '<article class="request-service">' +
    '<span class="request-service__icon" aria-hidden="true">' + Icons.svg(s.icon) + '</span>' +
    '<h3>' + esc(s.label) + '</h3>' +
    '<p>' + esc(s.desc) + '</p>' +
    '<ul aria-label="الأوراق المطلوبة للتوضيح">' + s.docs.map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>' +
    '<button class="btn" type="button" data-service="' + esc(key) + '"' + (me.member_id ? '' : ' disabled') + '>' +
    Icons.svg('send', 'icon icon-sm') + ' تقديم الطلب</button>' +
    '</article>').join('');

  function reqCard(r) {
    const s = Member.SERVICES[r.service];
    return '<article class="request-card">' +
      '<div class="request-card__head">' +
      '<div><h3>' + esc(s ? s.label : r.service) + '</h3>' +
      '<p class="meta m-0">رقم الطلب: <span class="code-chip">' + esc(r.id) + '</span> — تقديم: ' + esc(r.created) + ' — آخر تحديث: ' + esc(r.updated || r.created) + '</p></div>' +
      Member.stageBadge(r.stage) +
      '</div>' +
      stepper(r.stage) +
      (r.missing_docs ? '<div class="alert warn" role="status">' + Icons.svg('alert') +
        '<div class="alert__text"><strong>أوراق ناقصة:</strong> ' + esc(r.missing_docs) + ' — يرجى استكمالها لدى مكتب خدمة الأعضاء.</div></div>' : '') +
      (r.note ? '<div class="alert info" role="note">' + Icons.svg('info') +
        '<div class="alert__text"><strong>ملاحظات الموظف المختص:</strong> ' + esc(r.note) + '</div></div>' : '') +
      '</article>';
  }

  async function paint() {
    const rows = await Member.myRequests(me);
    countEl.textContent = rows.length ? 'لديك ' + rows.length + ' طلب/طلبات — تُحدَّث المرحلة عند مراجعتها من النقابة.' : '';
    if (!rows.length) {
      listBox.innerHTML = '<div class="empty-state"><strong>لا توجد طلبات بعد.</strong><p>اختر إحدى الخدمات أعلاه واضغط «تقديم الطلب» ليظهر طلبك هنا مع شريط المراحل.</p></div>';
      return;
    }
    listBox.innerHTML = rows.map(reqCard).join('');
  }

  servicesBox.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-service]');
    if (!btn || btn.disabled) return;
    const key = btn.dataset.service;
    const s = Member.SERVICES[key];
    btn.disabled = true;
    try {
      const row = await Member.submitRequest(me, key);
      showAlert(alertBox, 'تم استلام طلبك: ' + s.label + ' — رقم الطلب ' + row.id + '. يمكنك متابعة مرحلته أدناه، وأرسلنا لك إشعارًا.', 'ok');
      await paint();
      const card = Array.from(listBox.querySelectorAll('.request-card')).find(el => el.textContent.includes(row.id));
      if (card) { card.setAttribute('tabindex', '-1'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.focus({ preventScroll: true }); }
    } catch (err) {
      console.error(err);
      showAlert(alertBox, err.message || 'تعذر تقديم الطلب حاليًا. حاول مرة أخرى.', 'bad');
    } finally {
      btn.disabled = false;
    }
  });

  try {
    await paint();
  } catch (err) {
    console.error(err);
    listBox.innerHTML = '<div class="alert bad" role="alert">' + Icons.svg('alert') +
      '<div class="alert__text">تعذر تحميل الطلبات. حاول تحديث الصفحة.</div></div>';
  }
})();
