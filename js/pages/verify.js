/* صفحة التحقق من العضوية — تعمل بدون تسجيل دخول */
(async () => {
  Layout.render();
  const form = $('#verify-form');
  const input = $('#code');
  const box = $('#verify-result');
  const ICONS = { active: 'check', soon: 'clock', expired: 'clock', suspended: 'lock', none: 'x' };

  function render(m, s) {
    const cls = STATUS_CLASS[s] || 'bad';
    const icon = ICONS[s] || 'x';
    let html = '<div class="verify-result ' + cls + '" role="status">' +
      '<div class="verify-icon">' + Icons.svg(icon) + '</div>' +
      '<p class="verify-status">' + esc(STATUS_LABEL[s]) + '</p>';
    if (m) {
      html += '<p class="verify-sub">' + (s === 'active' ? 'العضوية سارية ومسجلة لدى النقابة.' :
        s === 'soon' ? 'العضوية سارية لكنها تنتهي خلال 30 يومًا أو أقل.' :
          s === 'expired' ? 'يرجى تجديد العضوية لاستعادة الخدمات.' :
            'العضوية موقوفة حاليًا. يرجى مراجعة النقابة.') + '</p>' +
        '<div class="verify-person">' +
        '<div class="info-row"><span class="k">الاسم</span><span class="v">' + esc(m.name) + '</span></div>' +
        '<div class="info-row"><span class="k">التخصص</span><span class="v">' + esc(m.field) + '</span></div>' +
        '<div class="info-row"><span class="k">الفرع</span><span class="v">' + esc(m.branch) + '</span></div>' +
        '<div class="info-row"><span class="k">حالة العضوية</span><span class="v">' + esc(STATUS_LABEL[s]) + '</span></div>' +
        '<div class="info-row"><span class="k">تاريخ الفحص</span><span class="v">' + esc(today()) + '</span></div>' +
        '</div>';
    } else {
      html += '<p class="verify-sub">تأكد من كتابة الكود بشكل صحيح (8 حروف أو أرقام إنجليزية).</p>';
    }
    html += '</div>';
    box.innerHTML = html;
  }

  async function verify(raw) {
    const code = String(raw || '').trim();
    if (!/^[A-Za-z0-9]{8}$/.test(code)) return render(null, 'none');
    try {
      const matches = await DB.where('members', m => m.verify_code === code);
      const m = matches[0] || null;
      render(m, memberStatus(m));
    } catch (e) {
      console.error(e);
      box.innerHTML = '<div class="alert bad" role="alert">' + Icons.svg('alert') +
        '<div class="alert__text">تعذر التحقق حاليًا. حاول مرة أخرى.</div></div>';
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const code = input.value.trim();
    const u = new URL(location.href);
    if (code) u.searchParams.set('c', code); else u.searchParams.delete('c');
    history.replaceState(null, '', u.pathname + u.search);
    verify(code);
  });

  input.addEventListener('input', () => { input.value = input.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 8); });

  const code = new URLSearchParams(location.search).get('c') || '';
  if (code) { input.value = code; await verify(code); }
})();
