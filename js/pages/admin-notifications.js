/* إدارة الإشعارات — إضافة (للجميع / لعضو) + حالات: مجدول، ساري، منتهي */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const state = n => n.publish_at > today() ? 'مجدول'
    : (n.expires && n.expires < today()) ? 'منتهي' : 'ساري';
  const STATE_CLS = { 'ساري': 'ok', 'مجدول': 'info', 'منتهي': 'muted' };

  const alertBox = $('#notif-alert');
  const form = $('#notif-form');
  const rowsBox = $('#rows');
  const searchInput = $('#search');
  const filterState = $('#filter-state');
  const chipsBox = $('#state-chips');
  const audienceSel = $('#n-audience');

  let notifications = [];
  let members = [];

  function fillAudience() {
    const prev = audienceSel.value || 'all';
    audienceSel.textContent = '';
    const all = document.createElement('option');
    all.value = 'all'; all.textContent = 'الكل (جميع الأعضاء)';
    audienceSel.appendChild(all);
    members.slice().sort((a, b) => a.id.localeCompare(b.id)).forEach(m => {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = 'عضو: ' + m.name + ' (' + m.id + ')';
      audienceSel.appendChild(o);
    });
    audienceSel.value = [...audienceSel.options].some(o => o.value === prev) ? prev : 'all';
  }

  function clearErrors() {
    $('#form-errors').hidden = true;
    $('#form-errors').innerHTML = '';
    $$('#notif-form .field').forEach(f => f.classList.remove('invalid'));
    $$('#notif-form .error').forEach(e => { e.textContent = ''; });
  }
  function resetForm() {
    form.reset();
    $('#n-publish').value = today();
    fillAudience();
    clearErrors();
  }
  $('#btn-reset-form').addEventListener('click', resetForm);

  function validate(f) {
    const fields = {};
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));
    const title = String(f.title || '').trim();
    const body = String(f.body || '').trim();
    const publish = String(f.publish_at || '').trim();
    const expires = String(f.expires || '').trim();
    if (title.length < 5) fields.title = 'العنوان قصير (5 أحرف على الأقل)';
    if (body.length < 10) fields.body = 'النص قصير (10 أحرف على الأقل)';
    if (f.audience !== 'all' && !members.some(m => m.id === f.audience)) fields.audience = 'اختر جمهورًا صحيحًا';
    if (!okDate(publish)) fields.publish_at = 'تاريخ بداية النشر غير صالح';
    if (expires) {
      if (!okDate(expires)) fields.expires = 'تاريخ الانتهاء غير صالح';
      else if (okDate(publish) && expires < publish) fields.expires = 'تاريخ الانتهاء قبل تاريخ بداية النشر';
    }
    return fields;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearErrors();
    const f = Object.fromEntries(new FormData(form));
    const fields = validate(f);
    if (Object.keys(fields).length) {
      const msgs = Object.values(fields);
      const box = $('#form-errors');
      box.innerHTML = Icons.svg('alert') + '<div class="alert__text"><strong>تحقق من البيانات:</strong><ul class="m-0">' +
        msgs.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul></div>';
      box.hidden = false;
      Object.keys(fields).forEach(key => {
        const fw = $('#fw-' + key);
        const err = $('[data-err="' + key + '"]');
        if (fw) fw.classList.add('invalid');
        if (err) err.textContent = fields[key];
      });
      const first = ['title', 'body', 'audience', 'publish_at', 'expires'].find(k => fields[k]);
      if (first) $('#n-' + (first === 'publish_at' ? 'publish' : first)).focus();
      return;
    }
    const btn = $('#btn-add');
    btn.disabled = true;
    try {
      const row = await DB.add('notifications', {
        title: String(f.title).trim(),
        body: String(f.body).trim(),
        audience: f.audience,
        publish_at: String(f.publish_at).trim(),
        expires: String(f.expires || '').trim(),
        created_by: me.id
      });
      await DB.log('create', 'notifications', row.id, 'audience=' + row.audience);
      const st = state(row);
      showAlert(alertBox, 'تمت إضافة الإشعار ' + row.id + ' — الحالة: ' + st +
        (f.audience === 'all' ? ' (للجميع)' : ' (للعضو ' + f.audience + ')') + '.', 'ok');
      resetForm();
      await refresh();
      alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر إضافة الإشعار. حاول مرة أخرى.', 'bad');
    } finally { btn.disabled = false; }
  });

  rowsBox.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act="delete"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const n = notifications.find(x => x.id === id);
    if (!n) return;
    if (!(await confirmBox('هل تريد حذف الإشعار «' + n.title + '» (' + id + ')؟ لا يمكن التراجع.'))) return;
    try {
      await DB.remove('notifications', id);
      await DB.log('delete', 'notifications', id, n.title);
      showAlert(alertBox, 'تم حذف الإشعار ' + id + '.', 'ok');
      await refresh();
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر حذف الإشعار.', 'bad');
    }
  });

  function audienceLabel(a) {
    if (a === 'all') return '<span class="badge info">الكل</span>';
    const m = members.find(x => x.id === a);
    return m ? esc(m.name) + ' <span class="code-chip">' + esc(a) + '</span>' : '<span class="code-chip">' + esc(a) + '</span>';
  }

  function paintChips() {
    const states = ['ساري', 'مجدول', 'منتهي'];
    chipsBox.innerHTML = '<span class="count-pill">الإجمالي <strong>' + notifications.length + '</strong></span>' +
      states.map(s => '<span class="count-pill">' + s + ' <strong>' + notifications.filter(n => state(n) === s).length + '</strong></span>').join('');
  }

  function paintRows() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    const st = filterState.value;
    const list = notifications.filter(n => {
      if (st && state(n) !== st) return false;
      if (words.length) {
        const hay = norm([n.id, n.title, n.body, n.audience].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(b.publish_at).localeCompare(String(a.publish_at)) || String(b.id).localeCompare(String(a.id)));

    rowsBox.innerHTML = list.length
      ? list.map(n => {
        const s = state(n);
        return '<tr>' +
          '<td><strong>' + esc(n.title) + '</strong><div class="sub">' + esc(n.body) + '</div><div class="sub"><span class="code-chip">' + esc(n.id) + '</span> أنشأه: ' + esc(n.created_by || '—') + '</div></td>' +
          '<td>' + audienceLabel(n.audience) + '</td>' +
          '<td class="nowrap">' + esc(n.publish_at) + '</td>' +
          '<td class="nowrap">' + (n.expires ? esc(n.expires) : '<span class="muted">بدون انتهاء</span>') + '</td>' +
          '<td><span class="badge ' + STATE_CLS[s] + '">' + s + '</span></td>' +
          '<td><div class="table-actions"><button class="btn btn-sm btn-danger" type="button" data-act="delete" data-id="' + esc(n.id) + '" aria-label="حذف الإشعار ' + esc(n.title) + '">' + Icons.svg('trash', 'icon icon-sm') + ' حذف</button></div></td>' +
          '</tr>';
      }).join('')
      : '<tr><td colspan="6"><div class="empty-state"><strong>لا توجد إشعارات مطابقة.</strong><p>جرّب مسح البحث أو تغيير فلتر الحالة.</p></div></td></tr>';

    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + notifications.length + ' إشعارًا — الحالات تُحسب مقارنة بتاريخ اليوم (' + today() + ')';
  }

  async function refresh() {
    [notifications, members] = await Promise.all([DB.all('notifications'), DB.all('members')]);
    paintChips();
    paintRows();
  }

  searchInput.addEventListener('input', paintRows);
  filterState.addEventListener('change', paintRows);

  resetForm();
  await refresh();
})();
