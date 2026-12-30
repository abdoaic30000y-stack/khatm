/* لوحة التحكم — مؤشرات + رسوم + محتاج انتباه + نسخ احتياطي */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  $('#today-label').textContent = 'تاريخ اليوم: ' + today();

  const [members, content, requests, complaints, audit] = await Promise.all([
    DB.all('members'), DB.all('content'), DB.all('requests'), DB.all('complaints'), DB.all('audit_log')
  ]);

  const ACTIONS = Admin.ACTIONS;
  const ENTITIES = Admin.ENTITIES;

  const stats = {
    members: members.length,
    active: members.filter(m => ['active', 'soon'].includes(memberStatus(m))).length,
    expired: members.filter(m => memberStatus(m) === 'expired').length,
    soon: members.filter(m => memberStatus(m) === 'soon').length,
    newRequests: requests.filter(r => r.stage === 'received').length,
    newComplaints: complaints.filter(c => c.status === 'new').length,
    pending: content.filter(c => c.status === 'pending').length
  };
  $('#kpi-members').textContent = stats.members;
  $('#kpi-active').textContent = stats.active;
  $('#kpi-expired').textContent = stats.expired;
  $('#kpi-newreq').textContent = stats.newRequests;
  $('#kpi-newcomp').textContent = stats.newComplaints;
  $('#kpi-pending').textContent = stats.pending;

  /* ---------- «محتاج انتباه» ---------- */
  const attention = [];
  if (stats.newRequests) attention.push(['طلبات جديدة بانتظار البدء في الإجراء', stats.newRequests, 'requests', 'admin-requests.html?stage=received']);
  if (stats.pending) attention.push(['عناصر محتوى بانتظار الاعتماد أو الإرجاع', stats.pending, 'content', 'admin-content.html?tab=pending']);
  if (stats.newComplaints) attention.push(['شكاوى ومقترحات جديدة بدون رد', stats.newComplaints, 'complaints', 'admin-complaints.html']);
  if (stats.expired) attention.push(['عضويات منتهية تحتاج متابعة التجديد', stats.expired, 'clock', 'admin-members.html?filter=expired']);
  if (stats.soon) attention.push(['عضويات تنتهي خلال 30 يومًا', stats.soon, 'bell', 'admin-members.html?filter=soon']);
  const attBox = $('#attention');
  attBox.innerHTML = attention.length
    ? attention.map(([label, n, icon, href]) =>
      '<a class="attention-row" href="' + href + '"><span class="attention-row__main">' + Icons.svg(icon) +
      '<span>' + esc(label) + '</span></span><strong>' + n + '</strong></a>').join('')
    : '<div class="empty-state"><strong>لا توجد عناصر تحتاج انتباهًا حاليًا.</strong><p>كل الطلبات والشكاوى والمحتوى في وضع جيد.</p></div>';

  /* ---------- آخر العمليات ---------- */
  const recent = audit.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 6);
  $('#recent-log').innerHTML = recent.length
    ? recent.map(a => '<li><span><strong>' + esc(ACTIONS[a.action] || a.action) + '</strong> — ' +
      esc(ENTITIES[a.entity] || a.entity || '') + (a.entity_id ? ' <span class="code-chip">' + esc(a.entity_id) + '</span>' : '') +
      ' <span class="muted">(' + esc(a.user || '') + ')</span></span><time datetime="' + esc(a.ts) + '">' + esc(fmtDateTime(a.ts)) + '</time></li>').join('')
    : '<li class="muted">لا توجد عمليات مسجلة بعد.</li>';

  /* ---------- الرسوم البيانية (Chart.js محلي) ---------- */
  function drawCharts() {
    if (typeof Chart === 'undefined') {
      ['#typeChart', '#stageChart'].forEach(sel => { const c = $(sel); if (c) c.parentElement.hidden = true; });
      $('#typeFallback').hidden = false;
      $('#stageFallback').hidden = false;
      $('#typeFallback').textContent = 'تعذر تحميل مكتبة الرسوم البيانية؛ الأرقام معروضة في لوحة «محتاج انتباه» وفي التقارير.';
      return;
    }
    Chart.defaults.font.family = "'IBM Plex Sans Arabic', system-ui, 'Segoe UI', Tahoma, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.color = '#675C76';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rtlLegend = { rtl: true, textDirection: 'rtl', position: 'bottom', labels: { boxWidth: 14, padding: 14, usePointStyle: true } };

    const byType = {};
    content.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
    const typeKeys = Object.keys(Content.TYPES).filter(k => byType[k]);
    new Chart($('#typeChart'), {
      type: 'bar',
      data: {
        labels: typeKeys.map(k => Content.TYPES[k]),
        datasets: [{ label: 'عدد العناصر', data: typeKeys.map(k => byType[k]), backgroundColor: '#3B2667', borderRadius: 5, maxBarThickness: 42 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: reduce ? false : { duration: 450 },
        plugins: { legend: { display: false, rtl: true, textDirection: 'rtl' },
          tooltip: { rtl: true, textDirection: 'rtl' } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#E6DAC5' } },
          x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: false, callback: function (v) { const l = this.getLabelForValue(v); return l.length > 14 ? l.slice(0, 13) + '…' : l; } } }
        }
      }
    });

    const colors = ['#B57A1E', '#3B2667', '#1E7A46', '#241640'];
    new Chart($('#stageChart'), {
      type: 'doughnut',
      data: {
        labels: STAGES.map(s => STAGE_LABEL[s]),
        datasets: [{ data: STAGES.map(s => requests.filter(r => r.stage === s).length), backgroundColor: colors, borderColor: '#FFFDF8', borderWidth: 2 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '58%',
        animation: reduce ? false : { duration: 450 },
        plugins: { legend: rtlLegend, tooltip: { rtl: true, textDirection: 'rtl' } }
      }
    });
  }
  drawCharts();

  /* ---------- النسخ الاحتياطي / الاسترجاع / إعادة التهيئة ---------- */
  const msg = $('#backup-msg');
  $('#btn-backup').addEventListener('click', async () => {
    try {
      await Admin.exportBackup();
      showAlert(msg, 'تم تنزيل النسخة الاحتياطية: khatm-backup-' + today() + '.json', 'ok');
    } catch (e) {
      console.error(e);
      showAlert(msg, 'تعذر إنشاء النسخة الاحتياطية.', 'bad');
    }
  });
  $('#restore-file').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      await Admin.restoreBackup(file);
    } catch (err) {
      console.error(err);
      showAlert(msg, err.message || 'تعذر استرجاع النسخة الاحتياطية. تأكد من أن الملف صالح.', 'bad');
    }
  });
  $('#btn-reset').addEventListener('click', async () => {
    try { await Admin.resetAll(); }
    catch (e) { console.error(e); showAlert(msg, 'تعذرت إعادة التهيئة.', 'bad'); }
  });
})();
