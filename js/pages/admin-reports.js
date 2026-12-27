/* التقارير الإحصائية — تقارير مجمعة بدون أسماء + تصدير CSV + طباعة + نسخ احتياطي */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const alertBox = $('#reports-alert');
  const backupMsg = $('#backup-msg');

  const [members, requests, complaints, content, faq, chat, users] = await Promise.all([
    DB.all('members'), DB.all('requests'), DB.all('complaints'), DB.all('content'),
    DB.all('faq'), DB.all('chat_log'), DB.all('users')
  ]);

  /* ---------- أدوات مساعدة ---------- */
  const pct = (n, total) => total ? Math.round((n / total) * 100) : 0;
  const countBy = (arr, fn) => arr.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
  const sorted = obj => Object.entries(obj).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'ar'));
  const sum = arr => arr.reduce((s, x) => s + x, 0);

  function tableHtml(entries, total, emptyMsg) {
    if (!entries.length) return '<div class="empty-state"><strong>' + esc(emptyMsg || 'لا توجد بيانات.') + '</strong></div>';
    return '<table><thead><tr><th scope="col">البند</th><th scope="col" class="num">العدد</th><th scope="col">النسبة</th></tr></thead><tbody>' +
      entries.map(([label, n]) => {
        const p = pct(n, total);
        return '<tr><td>' + esc(label) + '</td><td class="num">' + n + '</td>' +
          '<td><div class="progress-cell"><progress max="' + Math.max(total, 1) + '" value="' + n + '" aria-label="' + p + '%">' + p + '%</progress><span>' + p + '%</span></div></td></tr>';
      }).join('') + '</tbody></table>';
  }

  const SERVICE_LABEL = { renew: 'تجديد العضوية', replace_card: 'بدل فاقد للكارنيه', certificate: 'طلب شهادة' };
  const Q_STATUS = { new: 'جديدة', in_progress: 'قيد المعالجة', closed: 'مغلقة' };
  const Q_KIND = { complaint: 'شكوى', suggestion: 'مقترح' };

  /* ---------- 2. الأعضاء ---------- */
  const mTotal = members.length;
  $('#m-total').textContent = mTotal;
  const mStatus = countBy(members, m => memberStatus(m));
  const mStatusEntries = ['active', 'soon', 'expired', 'suspended']
    .map(s => [STATUS_LABEL[s], mStatus[s] || 0]);
  const mFieldEntries = sorted(countBy(members, m => m.field || 'غير محدد'));
  const mBranchEntries = sorted(countBy(members, m => m.branch || 'غير محدد'));
  $('#rep-members-status').innerHTML = tableHtml(mStatusEntries, mTotal);
  $('#rep-members-field').innerHTML = tableHtml(mFieldEntries, mTotal);
  $('#rep-members-branch').innerHTML = tableHtml(mBranchEntries, mTotal);

  /* ---------- 3. الطلبات ---------- */
  const rTotal = requests.length;
  $('#r-total').textContent = rTotal;
  const rServiceEntries = sorted(countBy(requests, r => SERVICE_LABEL[r.service] || r.service));
  const rStageEntries = STAGES.map(s => [STAGE_LABEL[s], requests.filter(r => r.stage === s).length]);
  $('#rep-requests-service').innerHTML = tableHtml(rServiceEntries, rTotal);
  $('#rep-requests-stage').innerHTML = tableHtml(rStageEntries, rTotal);

  const ready = requests.filter(r => r.stage === 'ready');
  let avgDays = null;
  if (ready.length) {
    const sumDays = sum(ready.map(r => Math.max(0, (new Date(r.updated + 'T00:00:00Z') - new Date(r.created + 'T00:00:00Z')) / 86400000)));
    avgDays = sumDays / ready.length;
  }
  const avgText = avgDays === null ? 'لا توجد طلبات جاهزة للاستلام بعد' : avgDays.toFixed(1) + ' يوم';
  const avgEl = $('#r-avg');
  avgEl.innerHTML = Icons.svg('info') + '<div class="alert__text"><strong>متوسط مدة الإنجاز:</strong> ' +
    (avgDays === null
      ? 'لا توجد طلبات جاهزة للاستلام بعد لحساب المتوسط.'
      : avgText + ' للطلبات الجاهزة للاستلام (' + ready.length + ' طلبًا)، محسوبة من تاريخ التقديم حتى آخر تحديث.') + '</div>';
  avgEl.hidden = false;

  /* ---------- 4. الشكاوى والمقترحات ---------- */
  const qTotal = complaints.length;
  $('#q-total').textContent = qTotal;
  const qStatusEntries = Object.keys(Q_STATUS).map(k => [Q_STATUS[k], complaints.filter(c => c.status === k).length]);
  const qKindEntries = Object.keys(Q_KIND).map(k => [Q_KIND[k], complaints.filter(c => c.kind === k).length]);
  $('#rep-complaints-status').innerHTML = tableHtml(qStatusEntries, qTotal);
  $('#rep-complaints-kind').innerHTML = tableHtml(qKindEntries, qTotal);

  /* ---------- 5. المحتوى ---------- */
  const cTotal = content.length;
  const cTypeObj = countBy(content, c => Content.TYPES[c.type] || c.type);
  const cTypeEntries = Object.keys(Content.TYPES).map(k => [Content.TYPES[k], cTypeObj[Content.TYPES[k]] || 0]).sort((a, b) => b[1] - a[1]);
  const visibleCount = content.filter(c => Content.visible(c)).length;
  const expiredPub = content.filter(c => c.status === 'published' && c.expires && c.expires < today()).length;
  const pendingCount = content.filter(c => c.status === 'pending').length;
  const draftCount = content.filter(c => c.status === 'draft').length;
  const archivedCount = content.filter(c => c.status === 'archived').length;
  const cStateEntries = [
    ['منشور وظاهر للزوار', visibleCount],
    ['منشور منتهي الصلاحية (مخفي تلقائيًا)', expiredPub],
    ['بانتظار الاعتماد', pendingCount],
    ['مسودة', draftCount],
    ['مؤرشف', archivedCount]
  ];
  $('#rep-content-type').innerHTML = tableHtml(cTypeEntries, cTotal, 'لا يوجد محتوى.');
  $('#rep-content-state').innerHTML = tableHtml(cStateEntries, cTotal, 'لا يوجد محتوى.');

  const emailOf = id => { const u = users.find(x => x.id === id); return u ? u.email : (id || '—'); };
  const pendingRows = content.filter(c => c.status === 'pending')
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('#rep-content-pending').innerHTML = pendingRows.length
    ? '<table><thead><tr><th scope="col">العنوان</th><th scope="col">القسم</th><th scope="col">أعدّه</th><th scope="col">التاريخ</th></tr></thead><tbody>' +
      pendingRows.map(c => '<tr><td><strong>' + esc(c.title) + '</strong> <span class="code-chip">' + esc(c.id) + '</span></td>' +
        '<td><span class="badge info">' + esc(Content.TYPES[c.type] || c.type) + '</span></td>' +
        '<td><span class="code-chip">' + esc(emailOf(c.author)) + '</span></td><td class="nowrap">' + esc(c.date) + '</td></tr>').join('') +
      '</tbody></table>'
    : '<div class="empty-state"><strong>لا يوجد محتوى بانتظار الاعتماد حاليًا.</strong></div>';

  /* ---------- 6. المساعد الذكي ---------- */
  const aTotal = chat.length;
  const hits = chat.filter(l => l.faq_id);
  const misses = chat.filter(l => !l.faq_id && l.q && l.q.trim());
  const answerRate = pct(hits.length, aTotal);
  const faqMap = {};
  faq.forEach(f => { faqMap[f.id] = f; });
  const topFaqEntries = sorted(countBy(hits, l => l.faq_id))
    .slice(0, 8)
    .map(([id, n]) => [faqMap[id] ? faqMap[id].question : 'سؤال محذوف (' + id + ')', n]);
  const missEntries = sorted(countBy(misses, l => String(l.q).trim())).slice(0, 8);

  $('#assistant-kpis').innerHTML =
    '<div class="kpi kpi--navy"><span class="kpi__body"><span class="kpi__num">' + aTotal + '</span><span class="kpi__label">إجمالي الأسئلة المسجلة</span></span></div>' +
    '<div class="kpi kpi--ok"><span class="kpi__body"><span class="kpi__num">' + hits.length + ' <small class="kpi-sub">(' + answerRate + '%)</small></span><span class="kpi__label">أسئلة تمت الإجابة عليها من قاعدة المعرفة</span></span></div>' +
    '<div class="kpi kpi--warn"><span class="kpi__body"><span class="kpi__num">' + misses.length + '</span><span class="kpi__label">أسئلة لم يجد لها المساعد إجابة</span></span></div>';

  $('#rep-assistant-top').innerHTML = aTotal
    ? tableHtml(topFaqEntries, Math.max(hits.length, 1), 'لم يُجب المساعد عن أي سؤال بعد.')
    : '<div class="empty-state"><strong>لا توجد أسئلة مسجلة بعد.</strong><p>اطرح سؤالًا من صفحة المساعد ليظهر هنا في التقارير.</p></div>';
  $('#rep-assistant-miss').innerHTML = aTotal
    ? (missEntries.length
      ? '<table><thead><tr><th scope="col">السؤال كما كُتب</th><th scope="col" class="num">التكرار</th></tr></thead><tbody>' +
        missEntries.map(([q, n]) => '<tr><td>' + esc(q) + '</td><td class="num">' + n + '</td></tr>').join('') + '</tbody></table>'
      : '<div class="empty-state"><strong>ممتاز — لم يُسجَّل أي سؤال بدون إجابة.</strong></div>')
    : '<div class="empty-state"><strong>لا توجد أسئلة مسجلة بعد.</strong></div>';

  /* ---------- 1. الملخص التنفيذي ---------- */
  const kpi = (num, label, cls) =>
    '<div class="kpi kpi--' + cls + '"><span class="kpi__body"><span class="kpi__num">' + num + '</span><span class="kpi__label">' + esc(label) + '</span></span></div>';
  const activeCount = (mStatus.active || 0) + (mStatus.soon || 0);
  $('#summary-kpis').innerHTML =
    kpi(mTotal, 'إجمالي الأعضاء', 'navy') +
    kpi(activeCount, 'عضويات سارية', 'ok') +
    kpi(mStatus.soon || 0, 'تنتهي خلال 30 يومًا', 'warn') +
    kpi(mStatus.expired || 0, 'عضويات منتهية', 'bad') +
    kpi(mStatus.suspended || 0, 'عضويات موقوفة', 'bad') +
    kpi(rTotal, 'إجمالي الطلبات', 'navy') +
    kpi(ready.length, 'طلبات جاهزة للاستلام', 'ok') +
    kpi(avgDays === null ? '—' : avgDays.toFixed(1), 'متوسط أيام إنجاز الطلب', 'navy') +
    kpi(qTotal, 'شكاوى ومقترحات واردة', 'navy') +
    kpi(complaints.filter(c => c.status === 'closed').length, 'شكاوى مغلقة', 'ok') +
    kpi(visibleCount, 'محتوى ظاهر للزوار', 'ok') +
    kpi(pendingCount, 'محتوى بانتظار الاعتماد', 'warn') +
    kpi(aTotal, 'أسئلة المساعد الذكي', 'navy') +
    kpi(answerRate + '%', 'نسبة إجابة المساعد', 'ok');

  /* ---------- تصدير CSV ---------- */
  function buildRows(kind) {
    const g = (group, entries, total) => entries.map(([label, n]) => ({ group, label, count: n, pct: pct(n, total) + '%' }));
    if (kind === 'members') return [...g('حالة العضوية', mStatusEntries, mTotal), ...g('التخصص', mFieldEntries, mTotal), ...g('الفرع', mBranchEntries, mTotal)];
    if (kind === 'requests') return [
      ...g('الخدمة', rServiceEntries, rTotal),
      ...g('المرحلة', rStageEntries, rTotal),
      { group: 'ملاحظة', label: 'متوسط أيام الإنجاز للطلبات الجاهزة (' + ready.length + ' طلبًا)', count: avgDays === null ? '—' : avgDays.toFixed(1), pct: '' }
    ];
    if (kind === 'complaints') return [...g('الحالة', qStatusEntries, qTotal), ...g('النوع', qKindEntries, qTotal)];
    if (kind === 'content') return [...g('القسم', cTypeEntries, cTotal), ...g('حالة النشر والظهور', cStateEntries, cTotal)];
    if (kind === 'assistant') return [
      ...g('أكثر الأسئلة المفهومة', topFaqEntries, Math.max(hits.length, 1)),
      ...g('أسئلة بدون إجابة', missEntries, Math.max(misses.length, 1))
    ];
    return [];
  }
  function exportKind(kind) {
    const rows = buildRows(kind);
    if (!rows.length) { showAlert(alertBox, 'لا توجد بيانات لتصديرها في هذا التقرير.', 'warn'); return; }
    const csv = toCSV(rows, ['group', 'label', 'count', 'pct'], ['التصنيف', 'البند', 'العدد', 'النسبة']);
    download('khatm-report-' + kind + '-' + today() + '.csv', csv, 'text/csv;charset=utf-8');
    showAlert(alertBox, 'تم تصدير التقرير إلى ملف CSV (يفتح في Excel بالعربية).', 'ok');
    alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $$('[data-export]').forEach(btn => btn.addEventListener('click', () => exportKind(btn.dataset.export)));

  /* ---------- طباعة ونسخ احتياطي ---------- */
  $('#btn-print').addEventListener('click', () => window.print());

  $('#btn-backup').addEventListener('click', async () => {
    try {
      await Admin.exportBackup();
      showAlert(backupMsg, 'تم تنزيل النسخة الاحتياطية: khatm-backup-' + today() + '.json', 'ok');
    } catch (e) { console.error(e); showAlert(backupMsg, 'تعذر إنشاء النسخة الاحتياطية.', 'bad'); }
  });
  $('#restore-file').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { await Admin.restoreBackup(file); }
    catch (err) { showAlert(backupMsg, err.message || 'تعذر استرجاع النسخة الاحتياطية. تأكد من أن الملف صالح.', 'bad'); }
  });
  $('#btn-reset').addEventListener('click', async () => {
    try { await Admin.resetAll(); }
    catch (e) { console.error(e); showAlert(backupMsg, 'تعذرت إعادة التهيئة.', 'bad'); }
  });
})();
