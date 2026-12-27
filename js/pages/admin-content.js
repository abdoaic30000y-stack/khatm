/* إدارة المحتوى — نموذج ديناميكي + دورة مراجعة واعتماد + جدول وصلاحيات */
(async () => {
  const me = Admin.start(['admin', 'editor']);
  if (!me) return;
  const isAdmin = me.role === 'admin';

  const NEXT = { draft: 'draft', review: 'pending', publish: 'published' };
  const statusFor = (role, intent) => (role !== 'admin' && intent === 'publish') ? 'pending' : NEXT[intent];
  const STATUS_BADGE = { draft: 'info', pending: 'amber', published: 'ok', archived: 'muted' };
  const STATUS_LABEL_C = { draft: 'مسودة', pending: 'بانتظار الاعتماد', published: 'منشور', archived: 'مؤرشف' };
  const TABS = ['all', 'pending', 'draft', 'published', 'archived'];
  const LONG_EXTRA = ['conditions', 'terms', 'license'];
  const LTR_EXTRA = ['contact', 'file_url', 'apply', 'deadline'];

  const alertBox = $('#content-alert');
  const panel = $('#content-form-panel');
  const form = $('#content-form');
  const extraBox = $('#extra-fields');
  const typeSel = $('#f-type');
  const committeeSel = $('#f-committee');
  const rowsBox = $('#rows');
  const tabsBox = $('#tabs');
  const searchInput = $('#search');
  const filterType = $('#filter-type');
  const confirmDlg = $('#confirm');
  const rejectDlg = $('#reject-dialog');
  const rejectNote = $('#reject-note');
  const rejectError = $('#reject-error');
  const publishBtn = $('#btn-publish-direct');

  let items = [];
  let currentTab = 'all';
  let editingId = null;
  let rejectTarget = null;
  let rejectNoteText = '';

  const params = new URLSearchParams(location.search);
  if (TABS.includes(params.get('tab'))) currentTab = params.get('tab');

  $('#page-desc').textContent = isAdmin
    ? 'أضف وعدّل وانشر أو أرجع المحتوى، واحذف العناصر. المحتوى المنشور غير المنتهي فقط يظهر للزوار.'
    : 'أضف محتوى للجانك أو أخبارًا عامة، واحفظه كمسودة أو أرسله للمراجعة. النشر يحتاج اعتماد مدير النظام.';
  $('#scope-note').textContent = isAdmin
    ? 'صلاحيتك: مدير النظام — كل العناصر ظاهرة، ويمكنك الاعتماد والإرجاع والنشر المباشر والحذف.'
    : 'صلاحيتك: محرر — تظهر عناصرك ومحتوى لجانك والأخبار العامة. لا يمكنك النشر المباشر أو الحذف.';
  const reviewBtn = $('.btn-intent[data-intent="review"]');
  if (!isAdmin) {
    publishBtn.hidden = true;
    reviewBtn.textContent = 'إرسال للاعتماد';
  }

  /* ---------- خيارات القوائم ---------- */
  fillSelect(typeSel, Object.entries(Content.TYPES));
  fillSelect(filterType, [['', 'كل الأنواع'], ...Object.entries(Content.TYPES)]);

  async function committeeNames() {
    const all = await DB.all('content');
    return [...new Set(all.filter(c => c.type === 'committee').map(c => c.title))].sort((a, b) => a.localeCompare(b, 'ar'));
  }

  async function fillCommittees(selected = '', extraName = '') {
    let names = isAdmin ? await committeeNames() : (me.committees || []).slice();
    if (extraName && !names.includes(extraName)) names = [extraName, ...names];
    fillSelect(committeeSel, [['', 'بدون لجنة (خبر عام)'], ...names.map(n => [n, n])], selected);
  }

  /* ---------- بناء الحقول الإضافية حسب النوع ---------- */
  function buildExtras(type, values = {}) {
    extraBox.textContent = '';
    (Content.EXTRA_FIELDS[type] || []).forEach(([key, label]) => {
      const wrap = document.createElement('div');
      wrap.className = 'field';
      const id = 'x_' + key;
      const lab = document.createElement('label');
      lab.setAttribute('for', id);
      lab.textContent = label;
      wrap.appendChild(lab);
      let input;
      if (LONG_EXTRA.includes(key)) {
        input = document.createElement('textarea');
        input.rows = 2;
        wrap.classList.add('span-2');
      } else {
        input = document.createElement('input');
        input.type = 'text';
        if (LTR_EXTRA.includes(key)) input.dir = 'ltr';
        if (key === 'discount') input.placeholder = 'مثال: 15%';
        if (key === 'deadline') input.type = 'date';
        if (key === 'file_url') input.placeholder = 'assets/files/book.pdf';
        if (key === 'contact' || key === 'apply') input.placeholder = 'offers@demo.test';
      }
      input.id = id;
      input.name = 'x_' + key;
      input.autocomplete = 'off';
      input.value = values[key] || '';
      wrap.appendChild(input);
      if (key === 'deadline' || key === 'file_url') {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = key === 'deadline'
          ? 'يمكن تركه فارغًا؛ تاريخ انتهاء الإعلان يُضبط من حقل تاريخ انتهاء الصلاحية.'
          : 'مسار ملف محلي داخل assets/files/ أو رابط https صالح.';
        wrap.appendChild(hint);
      }
      extraBox.appendChild(wrap);
    });
  }

  typeSel.addEventListener('change', () => {
    /* نقل القيم الحالية للحقول المشتركة عند تغيير النوع */
    const current = {};
    $$('#extra-fields [name^="x_"]').forEach(el => { current[el.name.slice(2)] = el.value; });
    buildExtras(typeSel.value, current);
  });

  /* ---------- فتح / إغلاق النموذج ---------- */
  function showReviewNote(text) {
    const box = $('#review-note');
    if (text) {
      box.innerHTML = Icons.svg('alert') + '<div class="alert__text"><strong>ملاحظة المراجعة من مدير النظام:</strong> ' + esc(text) + '</div>';
      box.hidden = false;
    } else { box.hidden = true; box.innerHTML = ''; }
  }

  function clearFormErrors() {
    $('#form-errors').hidden = true;
    $('#form-errors').innerHTML = '';
    $$('#content-form .field').forEach(f => f.classList.remove('invalid'));
    $$('#content-form .error').forEach(e => { e.textContent = ''; });
  }

  async function openForm(id = null) {
    clearFormErrors();
    editingId = null;
    form.reset();
    const c = id ? await DB.get('content', id) : null;
    if (id && !c) { showAlert(alertBox, 'العنصر المطلوب غير موجود.', 'bad'); return; }
    if (id && !Auth.canEditContent(me, c)) {
      showAlert(alertBox, 'لا يمكنك تعديل هذا العنصر: التعديل متاح لصاحبه أو المدير فقط.', 'bad');
      return;
    }
    if (id) {
      editingId = id;
      $('#form-title').textContent = 'تعديل العنصر ' + c.id;
      typeSel.value = Content.TYPES[c.type] ? c.type : 'news';
      $('#f-title').value = c.title || '';
      $('#f-summary').value = c.summary || '';
      $('#f-body').value = c.body || '';
      $('#f-date').value = c.date || today();
      $('#f-expires').value = c.expires || '';
      $('#f-image').value = c.image || '';
      await fillCommittees(c.committee || '', c.committee || '');
      buildExtras(typeSel.value, c.extra || {});
      showReviewNote(c.review_note || '');
      if (c.status === 'published' && !isAdmin) {
        showAlert(alertBox, 'هذا العنصر منشور حاليًا. أي تعديل من المحرر يُعيده إلى «بانتظار الاعتماد» ولا يظهر للزوار حتى يعتمده المدير.', 'info');
      } else {
        alertBox.hidden = true;
      }
    } else {
      $('#form-title').textContent = 'إضافة عنصر جديد';
      typeSel.value = 'news';
      $('#f-date').value = today();
      await fillCommittees('', '');
      buildExtras('news', {});
      showReviewNote('');
      alertBox.hidden = true;
    }
    panel.classList.remove('form-panel--hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#f-title').focus({ preventScroll: true });
  }

  function closeForm() {
    panel.classList.add('form-panel--hidden');
    editingId = null;
    clearFormErrors();
    showReviewNote('');
    const u = new URL(location.href);
    u.searchParams.delete('edit');
    history.replaceState(null, '', u.pathname + u.search);
  }

  $('#btn-new').addEventListener('click', () => openForm(null));
  $('#btn-cancel').addEventListener('click', closeForm);
  $('#btn-cancel-2').addEventListener('click', closeForm);

  /* ---------- التحقق ---------- */
  function validate(f) {
    const errors = [];
    const fields = {};
    const add = (key, msg) => { if (!fields[key]) fields[key] = msg; };
    const title = (f.title || '').trim();
    const body = (f.body || '').trim();
    const date = (f.date || '').trim();
    const expires = (f.expires || '').trim();
    if (!Content.TYPES[f.type]) add('type', 'اختر نوعًا صحيحًا');
    if (title.length < 5) add('title', 'العنوان قصير (5 أحرف على الأقل)');
    if (body.length < 20) add('body', 'النص قصير (20 حرفًا على الأقل)');
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(new Date(date + 'T00:00:00Z'));
    if (!dateOk) add('date', 'التاريخ غير صالح');
    if (expires) {
      const expOk = /^\d{4}-\d{2}-\d{2}$/.test(expires) && !isNaN(new Date(expires + 'T00:00:00Z'));
      if (!expOk) add('expires', 'تاريخ الانتهاء غير صالح');
      else if (dateOk && expires < date) add('expires', 'تاريخ الانتهاء قبل تاريخ النشر');
    }
    Object.keys(fields).forEach(k => errors.push(fields[k]));
    return { errors, fields };
  }

  function errorFieldKey(key) {
    return ['type', 'title', 'body', 'date', 'expires'].includes(key) ? key : 'title';
  }

  /* ---------- الحفظ ---------- */
  async function saveContent(intent) {
    clearFormErrors();
    const f = Object.fromEntries(new FormData(form));
    const { errors, fields } = validate(f);
    if (errors.length) {
      const box = $('#form-errors');
      box.innerHTML = Icons.svg('alert') + '<div class="alert__text"><strong>تحقق من البيانات:</strong><ul class="m-0">' +
        errors.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul></div>';
      box.hidden = false;
      Object.keys(fields).forEach(key => {
        const fw = $('#fw-' + errorFieldKey(key));
        const err = $('[data-err="' + key + '"]');
        if (fw) fw.classList.add('invalid');
        if (err) err.textContent = fields[key];
      });
      const first = ['type', 'title', 'body', 'date', 'expires'].find(k => fields[k]);
      if (first) {
        const input = $('#f-' + first);
        if (input) input.focus();
      }
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const type = f.type;
    const extra = {};
    (Content.EXTRA_FIELDS[type] || []).forEach(([key]) => { extra[key] = String(f['x_' + key] || '').trim(); });

    const row = {
      type,
      title: String(f.title).trim(),
      summary: String(f.summary || '').trim(),
      body: String(f.body).trim(),
      committee: f.committee || '',
      date: String(f.date).trim(),
      expires: String(f.expires || '').trim(),
      image: String(f.image || '').trim(),
      extra,
      status: statusFor(me.role, intent),
      review_note: ''
    };

    const submitBtns = $$('.btn-intent');
    submitBtns.forEach(b => { b.disabled = true; });
    try {
      let id;
      if (editingId) {
        const old = await DB.get('content', editingId);
        if (!old) { showAlert(alertBox, 'العنصر غير موجود.', 'bad'); return; }
        if (!Auth.canEditContent(me, old)) {
          showAlert(alertBox, 'لا يمكنك تعديل هذا العنصر: التعديل متاح لصاحبه أو محتوى لجانه.', 'bad'); return;
        }
        if (row.status === 'published') row.reviewer = me.id;
        await DB.update('content', editingId, row);
        await DB.log('update', 'content', editingId, 'status=' + row.status);
        id = editingId;
      } else {
        row.author = me.id;
        row.reviewer = row.status === 'published' ? me.id : '';
        const created = await DB.add('content', row);
        await DB.log('create', 'content', created.id, 'status=' + row.status);
        id = created.id;
      }
      closeForm();
      const msg = row.status === 'published'
        ? 'تم نشر العنصر وأصبح ظاهرًا للزوار (ما لم ينته تاريخ صلاحيته): ' + id
        : row.status === 'pending'
          ? 'تم إرسال العنصر للمراجعة والاعتماد: ' + id
          : 'تم حفظ العنصر كمسودة (غير ظاهر للزوار): ' + id;
      showAlert(alertBox, msg, 'ok');
      await refresh();
      alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر حفظ العنصر. حاول مرة أخرى.', 'bad');
    } finally {
      submitBtns.forEach(b => { b.disabled = false; });
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const intent = (e.submitter && e.submitter.dataset && e.submitter.dataset.intent) || 'draft';
    saveContent(intent);
  });

  /* ---------- الاعتماد والإرجاع والحذف (مدير فقط) ---------- */
  async function approve(id) {
    await DB.update('content', id, { status: 'published', reviewer: me.id, review_note: '' });
    await DB.log('publish', 'content', id);
    showAlert(alertBox, 'تم اعتماد العنصر ونشره: ' + id, 'ok');
    await refresh();
  }

  async function reject(id, note) {
    await DB.update('content', id, { status: 'draft', review_note: note });
    await DB.log('reject', 'content', id, note);
    showAlert(alertBox, 'تم إرجاع العنصر إلى المسودات مع إرسال الملاحظة للمحرر: ' + id, 'warn');
    await refresh();
  }

  async function removeContent(id) {
    if (!(await confirmBox('هل تريد حذف هذا العنصر نهائيًا؟'))) return;
    await DB.remove('content', id);
    await DB.log('delete', 'content', id);
    if (editingId === id) closeForm();
    showAlert(alertBox, 'تم حذف العنصر: ' + id, 'ok');
    await refresh();
  }

  rejectDlg.addEventListener('close', async () => {
    const id = rejectTarget;
    rejectTarget = null;
    if (rejectDlg.returnValue === 'yes' && id) {
      try { await reject(id, rejectNoteText); }
      catch (e) { console.error(e); showAlert(alertBox, 'تعذر إرجاع العنصر.', 'bad'); }
    }
  });
  $('#reject-confirm').addEventListener('click', () => {
    const note = rejectNote.value.trim();
    if (note.length < 3) {
      rejectError.textContent = 'اكتب سبب الإرجاع (3 أحرف على الأقل) ليعرف المحرر ما المطلوب تعديله.';
      $('#reject-field').classList.add('invalid');
      rejectNote.focus();
      return;
    }
    rejectError.textContent = '';
    $('#reject-field').classList.remove('invalid');
    rejectNoteText = note;
    rejectDlg.close('yes');
  });
  rejectNote.addEventListener('input', () => { rejectError.textContent = ''; $('#reject-field').classList.remove('invalid'); });

  /* ---------- جدول العناصر ---------- */
  function statusCell(c) {
    let html = '<span class="badge ' + STATUS_BADGE[c.status] + '">' + STATUS_LABEL_C[c.status] + '</span>';
    if (c.status === 'published' && c.expires && c.expires < today()) {
      html = '<span class="badge warn">منشور — منتهي الصلاحية</span>';
    }
    return html;
  }

  function actionsHtml(c) {
    let h = '';
    const canPreview = isAdmin || Auth.canEditContent(me, c) || Content.visible(c);
    if (canPreview) {
      h += '<a class="btn btn-sm btn-ghost" href="item.html?id=' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener" aria-label="معاينة ' + esc(c.title) + '">' + Icons.svg('eye', 'icon icon-sm') + ' معاينة</a>';
    }
    if (Auth.canEditContent(me, c)) {
      h += '<button class="btn btn-sm btn-secondary" type="button" data-act="edit" data-id="' + esc(c.id) + '" aria-label="تعديل ' + esc(c.title) + '">' + Icons.svg('edit', 'icon icon-sm') + ' تعديل</button>';
    }
    if (isAdmin && c.status === 'pending') {
      h += '<button class="btn btn-sm btn-success" type="button" data-act="approve" data-id="' + esc(c.id) + '" aria-label="اعتماد ونشر ' + esc(c.title) + '">' + Icons.svg('check', 'icon icon-sm') + ' اعتماد</button>';
      h += '<button class="btn btn-sm btn-secondary" type="button" data-act="reject" data-id="' + esc(c.id) + '" aria-label="إرجاع ' + esc(c.title) + ' للمراجعة">' + Icons.svg('x', 'icon icon-sm') + ' إرجاع</button>';
    }
    if (isAdmin) {
      h += '<button class="btn btn-sm btn-danger" type="button" data-act="delete" data-id="' + esc(c.id) + '" aria-label="حذف ' + esc(c.title) + '">' + Icons.svg('trash', 'icon icon-sm') + ' حذف</button>';
    }
    return h;
  }

  function scoped() { return items.filter(c => Auth.canSeeContent(me, c)); }

  function paintTabs() {
    const list = scoped();
    TABS.forEach(t => {
      const n = t === 'all' ? list.length : list.filter(c => c.status === t).length;
      const pill = tabsBox.querySelector('[data-count="' + t + '"]');
      if (pill) pill.textContent = n;
      const btn = tabsBox.querySelector('[data-tab="' + t + '"]');
      const sel = t === currentTab;
      btn.setAttribute('aria-selected', String(sel));
      btn.tabIndex = sel ? 0 : -1;
    });
  }

  function paintRows() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    const type = filterType.value;
    const list = scoped().filter(c => {
      if (currentTab !== 'all' && c.status !== currentTab) return false;
      if (type && c.type !== type) return false;
      if (words.length) {
        const hay = norm([c.id, c.title, c.summary, c.body, c.committee, ...Object.values(c.extra || {})].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));

    rowsBox.innerHTML = list.length
      ? list.map(c =>
        '<tr>' +
        '<td><strong>' + esc(c.title) + '</strong>' +
        (c.review_note ? '<div class="sub"><span class="review-note">' + Icons.svg('alert', 'icon icon-sm') + ' ملاحظة المراجعة: ' + esc(c.review_note) + '</span></div>' : '') +
        '<div class="sub"><span class="code-chip">' + esc(c.id) + '</span></div></td>' +
        '<td><span class="badge info">' + esc(Content.TYPES[c.type] || c.type) + '</span></td>' +
        '<td>' + (c.committee ? esc(c.committee) : '<span class="muted">عام</span>') + '</td>' +
        '<td>' + statusCell(c) + '</td>' +
        '<td class="nowrap">' + esc(c.date) + (c.expires ? '<div class="sub">حتى ' + esc(c.expires) + '</div>' : '') + '</td>' +
        '<td><div class="table-actions">' + actionsHtml(c) + '</div></td>' +
        '</tr>').join('')
      : '<tr><td colspan="6"><div class="empty-state"><strong>لا توجد عناصر مطابقة.</strong><p>جرّب تبويبًا آخر أو امسح البحث والتصفية، أو أضف عنصرًا جديدًا.</p></div></td></tr>';

    const total = scoped().length;
    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + total + ' عنصرًا' +
      (currentTab === 'pending' ? ' — العناصر المنتظرة لاعتماد المدير' : '');
  }

  async function refresh() {
    items = await DB.all('content');
    paintTabs();
    paintRows();
  }

  /* تبويبات: نقر + أسهم لوحة المفاتيح */
  function selectTab(tab) {
    if (!TABS.includes(tab)) return;
    currentTab = tab;
    const u = new URL(location.href);
    if (tab === 'all') u.searchParams.delete('tab'); else u.searchParams.set('tab', tab);
    history.replaceState(null, '', u.pathname + u.search);
    paintTabs();
    paintRows();
  }
  tabsBox.addEventListener('click', e => {
    const btn = e.target.closest('[data-tab]');
    if (btn) selectTab(btn.dataset.tab);
  });
  tabsBox.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = TABS.indexOf(currentTab);
    let n = i;
    if (e.key === 'ArrowLeft') n = (i + 1) % TABS.length;
    if (e.key === 'ArrowRight') n = (i - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = TABS.length - 1;
    selectTab(TABS[n]);
    tabsBox.querySelector('[data-tab="' + TABS[n] + '"]').focus();
  });

  searchInput.addEventListener('input', paintRows);
  filterType.addEventListener('change', paintRows);

  rowsBox.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    try {
      if (act === 'edit') { await openForm(id); }
      else if (act === 'approve') { btn.disabled = true; await approve(id); }
      else if (act === 'reject') {
        const c = await DB.get('content', id);
        if (!c) return;
        rejectTarget = id;
        rejectNoteText = '';
        rejectNote.value = '';
        rejectError.textContent = '';
        $('#reject-field').classList.remove('invalid');
        $('#reject-item').textContent = 'العنصر: ' + c.title + ' (' + c.id + ') — سيُعاد إلى المسودات مع ملاحظتك.';
        rejectDlg.returnValue = '';
        rejectDlg.showModal();
        rejectNote.focus();
      }
      else if (act === 'delete') { await removeContent(id); }
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر تنفيذ الإجراء. حاول مرة أخرى.', 'bad');
    }
  });

  /* ---------- البدء ---------- */
  await refresh();
  const editParam = params.get('edit');
  if (editParam) await openForm(editParam);
})();
