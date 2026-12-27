/* إدارة الشكاوى والمقترحات — فتح العنصر، تحديث الحالة، الرد، إشعار العضو */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const STATUS = { new: 'جديدة', in_progress: 'قيد المعالجة', closed: 'مغلقة' };
  const STATUS_CLS = { new: 'info', in_progress: 'amber', closed: 'ok' };
  const KIND = { complaint: 'شكوى', suggestion: 'مقترح' };

  const alertBox = $('#complaints-alert');
  const panel = $('#detail-panel');
  const detailBody = $('#detail-body');
  const replyForm = $('#reply-form');
  const rowsBox = $('#rows');
  const searchInput = $('#search');
  const filterKind = $('#filter-kind');
  const filterStatus = $('#filter-status');
  const chipsBox = $('#status-chips');

  let complaints = [];
  let members = [];
  let openId = null;

  function memberOf(mid) {
    return mid ? members.find(m => m.id === mid) : null;
  }

  function clearErrors() {
    replyForm.querySelectorAll('.field').forEach(f => f.classList.remove('invalid'));
    replyForm.querySelectorAll('.error').forEach(e => { e.textContent = ''; });
    $('#c-reply').removeAttribute('aria-invalid');
  }

  function openItem(id) {
    const q = complaints.find(c => c.id === id);
    if (!q) return;
    openId = id;
    clearErrors();
    $('#detail-title').textContent = 'تفاصيل ' + (KIND[q.kind] || 'شكوى') + ' — ' + q.id;
    const m = memberOf(q.member_id);
    detailBody.innerHTML =
      '<div class="info-row"><span class="k">النوع</span><span class="v"><span class="badge ' + (q.kind === 'complaint' ? 'warn' : 'info') + '">' + esc(KIND[q.kind] || q.kind) + '</span></span></div>' +
      '<div class="info-row"><span class="k">مقدّم الطلب</span><span class="v">' + (q.member_id ? esc(m ? m.name + ' (' + q.member_id + ')' : q.member_id) : 'زائر غير مسجل (بدون بيانات)') + '</span></div>' +
      '<div class="info-row"><span class="k">تاريخ التقديم</span><span class="v">' + esc(q.created) + '</span></div>' +
      '<div class="info-row"><span class="k">العنوان</span><span class="v"><strong>' + esc(q.subject) + '</strong></span></div>' +
      '<div class="info-row"><span class="k">نص الرسالة</span><span class="v">' + esc(q.message) + '</span></div>' +
      (q.reply ? '<div class="info-row"><span class="k">الرد الحالي</span><span class="v">' + esc(q.reply) + '</span></div>' : '');
    $('#c-status').value = q.status;
    $('#c-reply').value = q.reply || '';
    panel.classList.remove('form-panel--hidden');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#c-status').focus({ preventScroll: true });
  }

  function closeDetail() {
    panel.classList.add('form-panel--hidden');
    openId = null;
    clearErrors();
  }
  $('#btn-close-detail').addEventListener('click', closeDetail);
  $('#btn-cancel-reply').addEventListener('click', closeDetail);

  async function saveReply() {
    clearErrors();
    const q = complaints.find(c => c.id === openId);
    if (!q) { closeDetail(); return; }
    const status = $('#c-status').value;
    const reply = $('#c-reply').value.trim();
    let bad = false;
    if (!STATUS[status]) { bad = true; }
    if (status === 'closed' && reply.length < 3) {
      bad = true;
      $('#fw-reply').classList.add('invalid');
      $('[data-err="reply"]').textContent = 'لا يمكن إغلاق الشكوى دون كتابة رد لصاحبها (3 أحرف على الأقل).';
      $('#c-reply').setAttribute('aria-invalid', 'true');
    }
    if (bad) {
      if (!$('[data-err="reply"]').textContent) {
        $('#fw-status').classList.add('invalid');
        $('[data-err="status"]').textContent = 'اختر حالة صحيحة.';
      }
      ($('#c-reply').getAttribute('aria-invalid') ? $('#c-reply') : $('#c-status')).focus();
      return;
    }
    const changed = status !== q.status || reply !== (q.reply || '');
    const btn = $('#btn-save-reply');
    btn.disabled = true;
    try {
      await DB.update('complaints', q.id, { status, reply });
      await DB.log('update', 'complaints', q.id, 'status=' + status);
      if (q.member_id) {
        await DB.add('notifications', {
          title: 'تحديث على شكواك ' + q.id,
          body: reply ? 'الرد: ' + reply : 'الحالة الآن: ' + STATUS[status],
          audience: q.member_id, publish_at: today(), expires: '', created_by: me.id
        });
        await DB.log('notify', 'complaints', q.id, 'audience=' + q.member_id);
      }
      closeDetail();
      const parts = ['تم حفظ الحالة (' + STATUS[status] + ')'];
      if (q.member_id) parts.push('وأُرسل إشعار للعضو ' + q.member_id + ' بالرد');
      showAlert(alertBox, parts.join(' ') + (changed ? '.' : ' (لم تتغير البيانات).'), 'ok');
      await refresh();
      alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert(alertBox, 'تعذر حفظ الرد. حاول مرة أخرى.', 'bad');
    } finally { btn.disabled = false; }
  }

  replyForm.addEventListener('submit', e => { e.preventDefault(); saveReply(); });

  function paintChips() {
    chipsBox.innerHTML = '<span class="count-pill">الإجمالي <strong>' + complaints.length + '</strong></span>' +
      Object.keys(STATUS).map(s => '<span class="count-pill">' + STATUS[s] + ' <strong>' + complaints.filter(c => c.status === s).length + '</strong></span>').join('');
  }

  function paintRows() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    const kind = filterKind.value;
    const st = filterStatus.value;
    const list = complaints.filter(c => {
      if (kind && c.kind !== kind) return false;
      if (st && c.status !== st) return false;
      if (words.length) {
        const hay = norm([c.id, c.subject, c.message, c.reply, KIND[c.kind] || ''].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(b.created).localeCompare(String(a.created)) || String(b.id).localeCompare(String(a.id)));

    rowsBox.innerHTML = list.length
      ? list.map(c =>
        '<tr>' +
        '<td><strong class="code-chip">' + esc(c.id) + '</strong>' + (c.member_id ? '<div class="sub">' + esc(c.member_id) + '</div>' : '<div class="sub">زائر</div>') + '</td>' +
        '<td><span class="badge ' + (c.kind === 'complaint' ? 'warn' : 'info') + '">' + esc(KIND[c.kind] || c.kind) + '</span></td>' +
        '<td><strong>' + esc(c.subject) + '</strong><div class="sub">' + esc(c.message.length > 70 ? c.message.slice(0, 70) + '…' : c.message) + '</div>' +
        (c.reply ? '<div class="sub"><strong>الرد:</strong> ' + esc(c.reply.length > 70 ? c.reply.slice(0, 70) + '…' : c.reply) + '</div>' : '') + '</td>' +
        '<td><span class="badge ' + (STATUS_CLS[c.status] || 'info') + '">' + esc(STATUS[c.status] || c.status) + '</span></td>' +
        '<td class="nowrap">' + esc(c.created) + '</td>' +
        '<td><div class="table-actions"><button class="btn btn-sm btn-secondary" type="button" data-act="open" data-id="' + esc(c.id) + '" aria-label="فتح والرد على ' + esc(c.id) + '">' + Icons.svg('edit', 'icon icon-sm') + ' فتح ورد</button></div></td>' +
        '</tr>').join('')
      : '<tr><td colspan="6"><div class="empty-state"><strong>لا توجد شكاوى أو مقترحات مطابقة.</strong><p>جرّب مسح البحث أو تغيير الفلاتر.</p></div></td></tr>';

    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + complaints.length + ' عنصرًا';
  }

  async function refresh() {
    [complaints, members] = await Promise.all([DB.all('complaints'), DB.all('members')]);
    paintChips();
    paintRows();
  }

  rowsBox.addEventListener('click', e => {
    const btn = e.target.closest('button[data-act="open"]');
    if (!btn) return;
    openItem(btn.dataset.id);
  });
  searchInput.addEventListener('input', paintRows);
  filterKind.addEventListener('change', paintRows);
  filterStatus.addEventListener('change', paintRows);

  await refresh();
})();
