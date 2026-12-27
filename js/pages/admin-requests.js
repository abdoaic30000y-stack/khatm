/* إدارة الطلبات — تحديث المرحلة والأوراق الناقصة + إشعار تلقائي للعضو */
(async () => {
  const me = Admin.start(['admin']);
  if (!me) return;

  const alertBox = $('#requests-alert');
  const rowsBox = $('#rows');
  const searchInput = $('#search');
  const filterStage = $('#filter-stage');
  const chipsBox = $('#stage-chips');

  let requests = [];
  let members = [];

  const params = new URLSearchParams(location.search);
  if (STAGES.includes(params.get('stage'))) filterStage.value = params.get('stage');

  async function updateRequest(id, stage, missing) {
    const r = await DB.get('requests', id);
    if (!r) throw new Error('الطلب غير موجود');
    const m = String(missing || '').trim();
    await DB.update('requests', id, { stage, missing_docs: m, updated: today() });
    const changed = stage !== r.stage || m !== (r.missing_docs || '');
    if (changed) {
      await DB.add('notifications', {
        title: 'تحديث على طلبك ' + id,
        body: m ? 'أوراق ناقصة: ' + m : 'المرحلة الآن: ' + STAGE_LABEL[stage],
        audience: r.member_id, publish_at: today(), expires: '', created_by: me.id
      });
    }
    await DB.log('update', 'requests', id, 'stage=' + stage + (m ? ' | missing=' + m : ''));
    return { changed, stage };
  }

  function memberName(mid) {
    const m = members.find(x => x.id === mid);
    return m ? m.name : 'عضو غير معروف';
  }

  function paintChips() {
    chipsBox.innerHTML = '<span class="count-pill">الإجمالي <strong>' + requests.length + '</strong></span>' +
      STAGES.map(s => '<span class="count-pill">' + esc(STAGE_LABEL[s]) + ' <strong>' + requests.filter(r => r.stage === s).length + '</strong></span>').join('');
  }

  function paintRows() {
    const q = searchInput.value.trim();
    const words = norm(q).split(/\s+/).filter(Boolean);
    const st = filterStage.value;
    const list = requests.filter(r => {
      if (st && r.stage !== st) return false;
      if (words.length) {
        const hay = norm([r.id, r.member_id, memberName(r.member_id), Member.SERVICES[r.service] ? Member.SERVICES[r.service].label : r.service, r.missing_docs, r.note].join(' '));
        if (!words.every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(b.created).localeCompare(String(a.created)) || String(b.id).localeCompare(String(a.id)));

    rowsBox.innerHTML = list.length
      ? list.map(r => {
        const svc = Member.SERVICES[r.service];
        const opts = STAGES.map(s => '<option value="' + s + '"' + (s === r.stage ? ' selected' : '') + '>' + esc(STAGE_LABEL[s]) + '</option>').join('');
        return '<tr data-id="' + esc(r.id) + '">' +
          '<td><strong class="code-chip">' + esc(r.id) + '</strong><div class="sub">تقديم: ' + esc(r.created) + '</div><div class="sub">آخر تحديث: ' + esc(r.updated || r.created) + '</div></td>' +
          '<td>' + esc(memberName(r.member_id)) + '<div class="sub"><span class="code-chip">' + esc(r.member_id) + '</span></div></td>' +
          '<td>' + esc(svc ? svc.label : r.service) + '</td>' +
          '<td>' + Member.stageBadge(r.stage) + '</td>' +
          '<td><label class="visually-hidden" for="stage-' + esc(r.id) + '">المرحلة الجديدة للطلب ' + esc(r.id) + '</label>' +
          '<select class="inline-input" id="stage-' + esc(r.id) + '" data-role="stage">' + opts + '</select></td>' +
          '<td><label class="visually-hidden" for="missing-' + esc(r.id) + '">الأوراق الناقصة للطلب ' + esc(r.id) + '</label>' +
          '<input class="inline-input" id="missing-' + esc(r.id) + '" data-role="missing" type="text" maxlength="160" placeholder="لا يوجد" value="' + esc(r.missing_docs || '') + '"></td>' +
          '<td><button class="btn btn-sm" type="button" data-act="save" data-id="' + esc(r.id) + '" aria-label="حفظ تحديث الطلب ' + esc(r.id) + '">' + Icons.svg('check', 'icon icon-sm') + ' حفظ</button></td>' +
          '</tr>';
      }).join('')
      : '<tr><td colspan="7"><div class="empty-state"><strong>لا توجد طلبات مطابقة.</strong><p>جرّب مسح البحث أو تغيير فلتر المرحلة.</p></div></td></tr>';

    $('#table-foot').textContent = 'عرض ' + list.length + ' من ' + requests.length + ' طلبًا';
  }

  async function refresh() {
    [requests, members] = await Promise.all([DB.all('requests'), DB.all('members')]);
    paintChips();
    paintRows();
  }

  rowsBox.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-act="save"]');
    if (!btn) return;
    const id = btn.dataset.id;
    const tr = rowsBox.querySelector('tr[data-id="' + CSS.escape(id) + '"]');
    if (!tr) return;
    const stage = tr.querySelector('[data-role="stage"]').value;
    const missing = tr.querySelector('[data-role="missing"]').value;
    btn.disabled = true;
    try {
      const res = await updateRequest(id, stage, missing);
      if (res.changed) {
        showAlert(alertBox, 'تم حفظ تحديث الطلب ' + id + ' — المرحلة الآن: ' + STAGE_LABEL[stage] +
          (missing.trim() ? '. أُرسل إشعار للعضو بالأوراق الناقصة: ' + missing.trim() : '. أُرسل إشعار للعضو بالمرحلة الجديدة.'), 'ok');
      } else {
        showAlert(alertBox, 'لم تتغير بيانات الطلب ' + id + '؛ سُجّلت المراجعة في سجل العمليات فقط.', 'info');
      }
      await refresh();
      alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      console.error(err);
      showAlert(alertBox, err.message || 'تعذر حفظ التحديث. حاول مرة أخرى.', 'bad');
    } finally { btn.disabled = false; }
  });

  rowsBox.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input[data-role="missing"]')) {
      e.preventDefault();
      const tr = e.target.closest('tr');
      const btn = tr && tr.querySelector('button[data-act="save"]');
      if (btn) btn.click();
    }
  });

  searchInput.addEventListener('input', paintRows);
  filterStage.addEventListener('change', paintRows);

  await refresh();
})();
