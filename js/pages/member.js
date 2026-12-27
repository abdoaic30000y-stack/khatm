/* صفحة كارت العضو الرقمي + الإشعارات + معاينة الطلبات */
(async () => {
  const me = Auth.guard(['member']);
  if (!me) return;
  Layout.renderApp('كارت العضو', 'card');
  document.body.hidden = false;

  const root = $('#member-root');

  /* شارة الحالة بنص + لون (وليس اللون وحده) */
  function statusBadgeHtml(s) {
    return '<span class="badge ' + (STATUS_CLASS[s] || 'bad') + '">' + esc(STATUS_LABEL[s]) + '</span>';
  }

  /* ---------- الإشعارات ---------- */
  function noticeHtml(n, unread) {
    return '<article class="notice' + (unread ? ' unread' : '') + '">' +
      '<span class="notice__icon" aria-hidden="true">' + Icons.svg(n.auto ? 'clock' : 'bell') + '</span>' +
      '<div class="grow">' +
      '<h3>' + esc(n.title) + (unread ? ' <span class="badge amber">جديد</span>' : '') + '</h3>' +
      '<p>' + esc(n.body) + '</p>' +
      '<time datetime="' + esc(n.publish_at) + '">' + esc(n.publish_at) + '</time>' +
      '</div></article>';
  }

  async function initNotifications(me) {
    const list = await Member.notifications(me);
    const read = Member.readSet(me.id);
    const box = $('#notices');
    const badge = $('#unread-badge');
    const markBtn = $('#mark-read');
    const navBadge = $('#nav-unread');

    function paint() {
      if (!list.length) {
        box.innerHTML = '<div class="empty-state"><strong>لا توجد إشعارات حاليًا.</strong><p>ستظهر هنا إشعارات النقابة وتحديثات طلباتك.</p></div>';
        badge.hidden = true; markBtn.hidden = true;
        if (navBadge) navBadge.hidden = true;
        return;
      }
      const r = Member.readSet(me.id);
      const unread = list.filter(n => !r.has(n.id)).length;
      box.innerHTML = list.map(n => noticeHtml(n, !r.has(n.id))).join('');
      badge.hidden = unread === 0;
      badge.textContent = unread + ' غير مقروء';
      markBtn.hidden = unread === 0;
      if (navBadge) {
        navBadge.hidden = unread === 0;
        navBadge.textContent = unread > 9 ? '9+' : String(unread);
        navBadge.setAttribute('aria-label', 'لديك ' + unread + ' إشعارات غير مقروءة');
      }
    }

    markBtn.addEventListener('click', () => {
      Member.markAllRead(me.id, list.map(n => n.id));
      paint();
      $('#notices').setAttribute('tabindex', '-1');
      $('#notices').focus({ preventScroll: true });
    });

    paint();
  }

  /* ---------- الكارت ---------- */
  function paintCard(m) {
    const s = memberStatus(m);
    $('#greet').textContent = 'أهلًا، ' + m.name;
    $('#greet-sub').textContent = 'كارنيك الرقمي وحالة العضوية — ' + m.field + ' | ' + m.branch;
    $('#card-name').textContent = m.name;
    $('#card-field').textContent = m.field + ' | ' + m.branch;
    $('#card-id').textContent = m.id;
    $('#card-expires').textContent = m.expires;
    $('#card-joined').textContent = m.joined;
    $('#card-status').innerHTML = statusBadgeHtml(s);

    /* رمز QR يحتوي رابط التحقق المباشر */
    const verifyUrl = new URL('verify.html?c=' + encodeURIComponent(m.verify_code), location.href).href;
    const qr = qrcode(0, 'M');
    qr.addData(verifyUrl);
    qr.make();
    const qrBox = $('#card-qr');
    qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true, alt: { text: 'رمز QR للتحقق من عضوية ' + m.name } });
    $('#card-code').textContent = m.verify_code;
    $('#open-verify').href = 'verify.html?c=' + encodeURIComponent(m.verify_code);

    const alertBox = $('#member-alert');
    if (s === 'soon') {
      showAlert(alertBox, 'اشتراكك ينتهي خلال ' + daysUntil(m.expires) + ' يومًا (بتاريخ ' + m.expires + '). بادر بتقديم طلب تجديد العضوية من صفحة الطلبات.', 'warn');
    } else if (s === 'expired') {
      showAlert(alertBox, 'انتهت صلاحية اشتراكك بتاريخ ' + m.expires + '. قدّم طلب تجديد العضوية لاستعادة الخدمات.', 'bad');
    } else if (s === 'suspended') {
      showAlert(alertBox, 'العضوية موقوفة حاليًا. يرجى مراجعة النقابة لمعرفة السبب.', 'bad');
    } else {
      alertBox.hidden = true;
    }

    /* قلب الكارت: aria-pressed + إخفاء الوجه غير الظاهر عن قارئ الشاشة */
    const card = $('#id-card');
    const flipBtn = $('#flip-btn');
    const flipLabel = $('#flip-label');
    const front = card.querySelector('.id-card__front');
    const back = card.querySelector('.id-card__back');
    function setFlipped(flipped) {
      card.classList.toggle('flipped', flipped);
      flipBtn.setAttribute('aria-pressed', String(flipped));
      flipLabel.textContent = flipped ? 'إظهار بيانات العضو' : 'إظهار رمز QR';
      $('#card-hint').textContent = flipped
        ? 'أظهر هذا الرمز لجهة التحقق لتؤكد صحة عضويتك.'
        : 'اضغط «إظهار رمز QR» لقلب الكارت وعرض رمز التحقق.';
      front.setAttribute('aria-hidden', String(flipped));
      back.setAttribute('aria-hidden', String(!flipped));
    }
    flipBtn.addEventListener('click', () => setFlipped(!card.classList.contains('flipped')));

    /* نسخ رابط التحقق */
    const msg = $('#copy-msg');
    $('#copy-link').addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(verifyUrl);
        else {
          const ta = document.createElement('textarea');
          ta.value = verifyUrl;
          ta.setAttribute('readonly', '');
          ta.className = 'visually-hidden';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        msg.textContent = 'تم نسخ رابط التحقق.';
      } catch (e) {
        msg.textContent = 'تعذر النسخ التلقائي. الكود: ' + m.verify_code;
      }
    });
  }

  /* ---------- معاينة الطلبات ---------- */
  async function paintRequests(me) {
    const box = $('#requests-preview');
    const rows = await Member.myRequests(me);
    if (!rows.length) {
      box.innerHTML = '<div class="empty-state"><strong>لا توجد طلبات بعد.</strong>' +
        '<p>يمكنك تقديم طلب تجديد العضوية أو بدل فاقد أو شهادة ومتابعة مرحلته.</p>' +
        '<p><a class="btn btn-sm" href="requests.html">تقديم طلب جديد</a></p></div>';
      return;
    }
    box.innerHTML = rows.slice(0, 3).map(r =>
      '<div class="mini-request">' +
      '<div class="mini-request__head"><strong>' + esc(Member.SERVICES[r.service] ? Member.SERVICES[r.service].label : r.service) + '</strong>' +
      Member.stageBadge(r.stage) + '</div>' +
      '<p class="meta m-0">رقم الطلب: <span class="code-chip">' + esc(r.id) + '</span> — آخر تحديث: ' + esc(r.updated || r.created) + '</p>' +
      (r.missing_docs ? '<p class="small m-0 mt-1"><strong>أوراق ناقصة:</strong> ' + esc(r.missing_docs) + '</p>' : '') +
      stepper(r.stage, true) +
      '</div>').join('') +
      (rows.length > 3 ? '<p class="small muted mt-2 mb-0"><a href="requests.html">عرض كل الطلبات (' + rows.length + ')</a></p>' : '');
  }

  try {
    const m = me.member_id ? await DB.get('members', me.member_id) : null;
    root.hidden = true;
    if (!m) {
      /* حساب عضو بلا رقم عضوية: إشعارات عامة فقط */
      $('#member-empty').hidden = false;
      document.title = 'كارت العضو | ختم';
      const list = (await Member.notifications({ ...me, member_id: null }));
      const box = $('#notices-generic');
      box.innerHTML = list.length
        ? list.map(n => noticeHtml(n, false)).join('')
        : '<div class="empty-state"><strong>لا توجد إشعارات حاليًا.</strong></div>';
      return;
    }
    $('#member-content').hidden = false;
    paintCard(m);
    await initNotifications(me);
    await paintRequests(me);
  } catch (err) {
    console.error(err);
    root.classList.remove('loading');
    root.innerHTML = '<div class="alert bad" role="alert">' + Icons.svg('alert') +
      '<div class="alert__text">تعذر تحميل بيانات الكارت. حاول تحديث الصفحة.</div></div>';
  }
})();
