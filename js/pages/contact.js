/* صفحة الشكاوى والمقترحات ومتابعتها */
(async () => {
  Layout.render();

  const STATUS = { new: 'جديدة', in_progress: 'قيد المعالجة', closed: 'مغلقة' };
  const STATUS_CLS = { new: 'info', in_progress: 'amber', closed: 'ok' };

  const form = $('#complaint-form');
  const msg = $('#contact-msg');
  const subject = $('#subject');
  const message = $('#message');
  const kind = $('#kind');

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const s = subject.value.trim();
    const m = message.value.trim();
    if (s.length < 3 || m.length < 10) {
      showAlert(msg, 'اكتب عنوانًا من 3 أحرف على الأقل ورسالة أوضح من 10 أحرف من فضلك.', 'bad');
      (s.length < 3 ? subject : message).focus();
      return;
    }
    const k = ['complaint', 'suggestion'].includes(kind.value) ? kind.value : 'complaint';
    try {
      const me = Auth.current();
      const row = await DB.add('complaints', {
        member_id: me ? (me.member_id || null) : null,
        kind: k, subject: s, message: m,
        status: 'new', reply: '', created: today()
      });
      await DB.log('create', 'complaints', row.id);
      msg.innerHTML = '<div class="alert ok" role="status">' + Icons.svg('check') +
        '<div class="alert__text"><strong>تم الاستلام.</strong> رقم المتابعة: <span class="code-chip">' + esc(row.id) + '</span>' +
        ' — احتفظ بالرقم لمتابعة الحالة والرد من خانة «تابع شكواك».</div></div>';
      msg.hidden = false;
      form.reset();
      $('#track-id').value = row.id;
    } catch (err) {
      console.error(err);
      showAlert(msg, 'تعذر إرسال الرسالة حاليًا. حاول مرة أخرى.', 'bad');
    }
  });

  const trackForm = $('#track-form');
  const trackInput = $('#track-id');
  const trackResult = $('#track-result');

  async function track() {
    const id = trackInput.value.trim().toUpperCase();
    if (!id) {
      trackResult.innerHTML = '<div class="alert warn" role="status">أدخل رقم المتابعة أولًا.</div>';
      return;
    }
    let row = null;
    try { row = await DB.get('complaints', id); } catch (e) { console.error(e); }
    if (!row) {
      trackResult.innerHTML = '<div class="alert bad" role="alert">' + Icons.svg('alert') +
        '<div class="alert__text">لا توجد شكوى أو مقترح برقم المتابعة <span class="code-chip">' + esc(id) + '</span>. تأكد من الرقم وحاول مرة أخرى.</div></div>';
      return;
    }
    const st = STATUS[row.status] || row.status;
    const cls = STATUS_CLS[row.status] || 'info';
    trackResult.innerHTML = '<div class="card card--flat card--pad-sm">' +
      '<p class="meta m-0"><strong>رقم المتابعة:</strong> <span class="code-chip">' + esc(row.id) + '</span> ' +
      '<span class="badge ' + cls + '">' + esc(st) + '</span></p>' +
      '<div class="info-row"><span class="k">تاريخ التقديم</span><span class="v">' + esc(row.created) + '</span></div>' +
      '<div class="info-row"><span class="k">الرد</span><span class="v">' + (row.reply ? esc(row.reply) : 'لم يتم الرد بعد.') + '</span></div>' +
      '</div>';
  }
  trackForm.addEventListener('submit', e => { e.preventDefault(); track(); });

  /* إن جاء المستخدم برابط متابعة مباشر: contact.html?track=Q-0001 */
  const pre = new URLSearchParams(location.search).get('track');
  if (pre) { trackInput.value = pre; track(); $('#track').scrollIntoView(); }
})();
