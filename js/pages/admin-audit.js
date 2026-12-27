/* سجل العمليات — الأحدث أولًا + فلاتر + تصدير CSV */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const alertBox = $('#audit-alert');
  const rowsBox = $('#rows');
  const searchInput = $('#search');
  const filterAction = $('#filter-action');
  const filterUser = $('#filter-user');
  const filterEntity = $('#filter-entity');

  let logs = [];

  const actionLabel = a => Admin.ACTIONS[a] || a;
  const entityLabel = e => Admin.ENTITIES[e] || e;

  function fillFilters() {
    const actions = [...new Set(logs.map(l => l.action))].sort();
    const users = [...new Set(logs.map(l => l.user || 'guest'))].sort();
    const entities = [...new Set(logs.map(l => l.entity))].sort();
    fillSelect(filterAction, [['', 'كل الإجراءات'], ...actions.map(a => [a, actionLabel(a)])], filterAction.value);
    fillSelect(filterUser, [['', 'كل المستخدمين'], ...users.map(u => [u, u])], filterUser.value);
    fillSelect(filterEntity, [['', 'كل الكيانات'], ...entities.map(e => [e, entityLabel(e)])], filterEntity.value);
  }

  function filtered() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    return logs.filter(l => {
      if (filterAction.value && l.action !== filterAction.value) return false;
      if (filterUser.value && (l.user || 'guest') !== filterUser.value) return false;
      if (filterEntity.value && l.entity !== filterEntity.value) return false;
      if (words.length) {
        const hay = norm([l.user, l.action, actionLabel(l.action), l.entity, entityLabel(l.entity), l.entity_id, l.details, l.ts].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    });
  }

  function paintChips() {
    const todayStr = today();
    const todayCount = logs.filter(l => {
      const d = new Date(l.ts);
      if (isNaN(d)) return false;
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') === todayStr;
    }).length;
    const users = new Set(logs.map(l => l.user)).size;
    $('#log-chips').innerHTML =
      '<span class="count-pill">إجمالي العمليات <strong>' + logs.length + '</strong></span>' +
      '<span class="count-pill">عمليات اليوم <strong>' + todayCount + '</strong></span>' +
      '<span class="count-pill">مستخدمون مميزون <strong>' + users + '</strong></span>';
  }

  function paintRows() {
    const list = filtered();
    rowsBox.innerHTML = list.length
      ? list.map(l =>
        '<tr>' +
        '<td class="nowrap">' + esc(fmtDateTime(l.ts)) + '</td>' +
        '<td><span class="code-chip">' + esc(l.user || 'guest') + '</span></td>' +
        '<td><span class="badge ' + (['delete', 'reject', 'suspend'].includes(l.action) ? 'bad' : ['publish', 'renew', 'activate'].includes(l.action) ? 'ok' : 'info') + '">' + esc(actionLabel(l.action)) + '</span></td>' +
        '<td>' + esc(entityLabel(l.entity)) + '</td>' +
        '<td>' + (l.entity_id ? '<span class="code-chip">' + esc(l.entity_id) + '</span>' : '<span class="muted">—</span>') + '</td>' +
        '<td>' + (l.details ? esc(l.details) : '<span class="muted">—</span>') + '</td>' +
        '</tr>').join('')
      : '<tr><td colspan="6"><div class="empty-state"><strong>' + (logs.length ? 'لا توجد عمليات مطابقة للفلاتر.' : 'لا توجد عمليات مسجلة بعد.') + '</strong>' +
        '<p>' + (logs.length ? 'جرّب مسح البحث أو تغيير الفلاتر.' : 'ستظهر هنا عمليات الدخول والإضافة والتعديل والنشر والحذف والنسخ الاحتياطي تلقائيًا.') + '</p></div></td></tr>';

    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + logs.length + ' عملية — مرتّبة من الأحدث إلى الأقدم';
  }

  $('#btn-export').addEventListener('click', () => {
    const list = filtered();
    if (!list.length) { showAlert(alertBox, 'لا توجد عمليات لتصديرها.', 'warn'); return; }
    const csv = toCSV(list, [
      r => fmtDateTime(r.ts),
      r => r.user || 'guest',
      r => actionLabel(r.action),
      r => entityLabel(r.entity),
      r => r.entity_id || '',
      r => r.details || ''
    ], ['الوقت', 'المستخدم', 'الإجراء', 'الكيان', 'المعرف', 'التفاصيل']);
    download('khatm-audit-' + today() + '.csv', csv, 'text/csv;charset=utf-8');
    showAlert(alertBox, 'تم تصدير ' + list.length + ' عملية إلى ملف CSV (يفتح في Excel بالعربية).', 'ok');
  });

  [searchInput, filterAction, filterUser, filterEntity].forEach(el => {
    el.addEventListener(el === searchInput ? 'input' : 'change', paintRows);
  });

  logs = (await DB.all('audit_log')).slice().reverse();
  $('#log-stamp').textContent = 'آخر تحديث: ' + fmtDateTime(new Date().toISOString());
  fillFilters();
  paintChips();
  paintRows();
})();
