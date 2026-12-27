/* إدارة الأعضاء — إضافة، تجديد، إيقاف/تفعيل، رمز تحقق جديد */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  function newVerifyCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return [...bytes].map(b => ALPHABET[b % ALPHABET.length]).join('');
  }
  /* تجديد: سنة من آخر تاريخ صالح (UTC) */
  function renewDate(expires) {
    const base = expires > today() ? expires : today();
    const d = new Date(base + 'T00:00:00Z');
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d.toISOString().slice(0, 10);
  }
  function addYear(dateStr) {
    const d = new Date(dateStr + 'T00:00:00Z');
    if (isNaN(d)) return '';
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d.toISOString().slice(0, 10);
  }

  const alertBox = $('#members-alert');
  const panel = $('#member-form-panel');
  const form = $('#member-form');
  const rowsBox = $('#rows');
  const searchInput = $('#search');
  const filterStatus = $('#filter-status');
  const chipsBox = $('#status-chips');

  let members = [];

  const params = new URLSearchParams(location.search);
  if (['active', 'soon', 'expired', 'suspended'].includes(params.get('filter'))) filterStatus.value = params.get('filter');

  /* ---------- نموذج الإضافة ---------- */
  function clearFormErrors() {
    $('#form-errors').hidden = true;
    $('#form-errors').innerHTML = '';
    $$('#member-form .field').forEach(f => f.classList.remove('invalid'));
    $$('#member-form .error').forEach(e => { e.textContent = ''; });
  }

  function openForm() {
    clearFormErrors();
    form.reset();
    const t = today();
    $('#m-joined').value = t;
    $('#m-expires').value = addYear(t);
    panel.classList.remove('form-panel--hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#m-name').focus({ preventScroll: true });
  }
  function closeForm() {
    panel.classList.add('form-panel--hidden');
    clearFormErrors();
  }
  $('#btn-new').addEventListener('click', openForm);
  $('#btn-cancel').addEventListener('click', closeForm);
  $('#btn-cancel-2').addEventListener('click', closeForm);

  function validate(f) {
    const fields = {};
    const title = String(f.name || '').trim();
    const field = String(f.field || '').trim();
    const branch = String(f.branch || '').trim();
    const joined = String(f.joined || '').trim();
    const expires = String(f.expires || '').trim();
    const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z'));
    if (title.length < 5) fields.name = 'اكتب الاسم الكامل (5 أحرف على الأقل)';
    if (field.length < 2) fields.field = 'أدخل التخصص';
    if (branch.length < 2) fields.branch = 'أدخل الفرع';
    if (!okDate(joined)) fields.joined = 'تاريخ الانضمام غير صالح';
    if (!okDate(expires)) fields.expires = 'تاريخ الانتهاء غير صالح';
    else if (okDate(joined) && expires < joined) fields.expires = 'تاريخ الانتهاء قبل تاريخ الانضمام';
    if (!fields.name && !fields.field && !fields.branch) {
      const dup = members.find(m =>
        String(m.name).trim() === title &&
        String(m.field).trim() === field &&
        String(m.branch).trim() === branch);
      if (dup) fields.name = 'هذا العضو مسجل بالفعل بنفس التخصص والفرع (' + dup.id + ')';
    }
    return fields;
  }

  function showFieldErrors(fields) {
    const msgs = Object.values(fields);
    if (!msgs.length) return;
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
    const first = ['name', 'field', 'branch', 'joined', 'expires'].find(k => fields[k]);
    if (first) $('#m-' + first).focus();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormErrors();
    const f = Object.fromEntries(new FormData(form));
    const fields = validate(f);
    if (Object.keys(fields).length) { showFieldErrors(fields); return; }
    const btn = $('#btn-save-member');
    btn.disabled = true;
    try {
      const id = await DB.nextSeq('members', 'M', 4);
      const row = {
        id,
        name: String(f.name).trim(),
        field: String(f.field).trim(),
        branch: String(f.branch).trim(),
        joined: String(f.joined).trim(),
        expires: String(f.expires).trim(),
        verify_code: newVerifyCode(),
        suspended: false
      };
      await DB.add('members', row);
      await DB.log('create', 'members', id, row.name);
      closeForm();
      showAlert(alertBox, 'تمت إضافة العضو ' + row.name + ' برقم عضوية ' + id + '. كود التحقق: ' + row.verify_code, 'ok');
      await refresh();
      alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر حفظ العضو. حاول مرة أخرى.', 'bad');
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- الإجراءات ---------- */
  async function renew(id) {
    const m = await DB.get('members', id);
    if (!m) return;
    const old = m.expires;
    const next = renewDate(old);
    await DB.update('members', id, { expires: next });
    await DB.log('renew', 'members', id, old + ' -> ' + next);
    showAlert(alertBox, 'تم تجديد عضوية ' + m.name + ' (' + id + '). تاريخ الانتهاء الجديد: ' + next + (m.suspended ? ' — تنبيه: العضوية موقوفة، أعد تفعيلها لتظهر سارية.' : ''), 'ok');
    await refresh();
  }

  async function toggleSuspend(id) {
    const m = await DB.get('members', id);
    if (!m) return;
    if (!m.suspended) {
      const ok = await confirmBox('إيقاف عضوية ' + m.name + ' (' + id + ') سيظهر «العضوية موقوفة» في صفحة التحقق. هل تريد المتابعة؟');
      if (!ok) return;
    }
    const next = !m.suspended;
    await DB.update('members', id, { suspended: next });
    await DB.log(next ? 'suspend' : 'activate', 'members', id, m.name);
    showAlert(alertBox, (next ? 'تم إيقاف عضوية ' : 'تمت إعادة تفعيل عضوية ') + m.name + ' (' + id + ').', next ? 'warn' : 'ok');
    await refresh();
  }

  async function newCode(id) {
    const m = await DB.get('members', id);
    if (!m) return;
    const ok = await confirmBox('توليد كود تحقق جديد لـ ' + m.name + ' سيلغي رمز QR القديم فورًا. هل تريد المتابعة؟');
    if (!ok) return;
    const code = newVerifyCode();
    await DB.update('members', id, { verify_code: code });
    await DB.log('new_code', 'members', id, code);
    showAlert(alertBox, 'تم توليد كود تحقق جديد لـ ' + m.name + ' (' + id + '): ' + code + ' — رمز QR القديم لم يعد صالحًا.', 'ok');
    await refresh();
  }

  rowsBox.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    try {
      if (btn.dataset.act === 'renew') await renew(id);
      else if (btn.dataset.act === 'toggle') await toggleSuspend(id);
      else if (btn.dataset.act === 'newcode') await newCode(id);
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر تنفيذ الإجراء. حاول مرة أخرى.', 'bad');
    }
  });

  /* ---------- العرض ---------- */
  function paintChips() {
    const counts = { active: 0, soon: 0, expired: 0, suspended: 0 };
    members.forEach(m => { counts[memberStatus(m)]++; });
    chipsBox.innerHTML =
      '<span class="count-pill">الإجمالي <strong>' + members.length + '</strong></span>' +
      '<span class="count-pill">سارية <strong>' + counts.active + '</strong></span>' +
      '<span class="count-pill">تنتهي قريبًا <strong>' + counts.soon + '</strong></span>' +
      '<span class="count-pill">منتهية <strong>' + counts.expired + '</strong></span>' +
      '<span class="count-pill">موقوفة <strong>' + counts.suspended + '</strong></span>';
  }

  function paintRows() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    const st = filterStatus.value;
    const list = members.filter(m => {
      if (st && memberStatus(m) !== st) return false;
      if (words.length) {
        const hay = norm([m.id, m.name, m.field, m.branch, m.verify_code].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(a.id).localeCompare(String(b.id)));

    rowsBox.innerHTML = list.length
      ? list.map(m => {
        const s = memberStatus(m);
        return '<tr>' +
          '<td><strong>' + esc(m.name) + '</strong><div class="sub"><span class="code-chip">' + esc(m.id) + '</span></div></td>' +
          '<td>' + esc(m.field) + '<div class="sub">' + esc(m.branch) + '</div></td>' +
          '<td class="nowrap">' + esc(m.joined) + '</td>' +
          '<td class="nowrap">' + esc(m.expires) + (s === 'soon' ? '<div class="sub">خلال ' + daysUntil(m.expires) + ' يومًا</div>' : '') + '</td>' +
          '<td><span class="badge ' + STATUS_CLASS[s] + '">' + esc(STATUS_LABEL[s]) + '</span></td>' +
          '<td><span class="code-chip">' + esc(m.verify_code) + '</span></td>' +
          '<td><div class="table-actions">' +
          '<button class="btn btn-sm btn-secondary" type="button" data-act="renew" data-id="' + esc(m.id) + '" aria-label="تجديد عضوية ' + esc(m.name) + '">' + Icons.svg('restore', 'icon icon-sm') + ' تجديد</button>' +
          '<button class="btn btn-sm btn-secondary" type="button" data-act="toggle" data-id="' + esc(m.id) + '" aria-label="' + (m.suspended ? 'إعادة تفعيل عضوية ' : 'إيقاف عضوية ') + esc(m.name) + '">' + Icons.svg(m.suspended ? 'check' : 'lock', 'icon icon-sm') + (m.suspended ? ' تفعيل' : ' إيقاف') + '</button>' +
          '<button class="btn btn-sm btn-ghost" type="button" data-act="newcode" data-id="' + esc(m.id) + '" aria-label="توليد كود تحقق جديد لـ ' + esc(m.name) + '">' + Icons.svg('reset', 'icon icon-sm') + ' رمز جديد</button>' +
          '</div></td></tr>';
      }).join('')
      : '<tr><td colspan="7"><div class="empty-state"><strong>لا يوجد أعضاء مطابقون.</strong><p>جرّب مسح البحث أو تغيير فلتر الحالة.</p></div></td></tr>';

    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + members.length + ' عضوًا' +
      (st ? ' — الحالة: ' + (filterStatus.options[filterStatus.selectedIndex].textContent) : '');
  }

  async function refresh() {
    members = await DB.all('members');
    paintChips();
    paintRows();
  }

  let searchTimer = null;
  searchInput.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(paintRows, 120); });
  filterStatus.addEventListener('change', paintRows);

  await refresh();
})();
