/* =========================================================
   ختم — منطق بوابة العضو (member.js)
   الخدمات + الطلبات + الإشعارات + حالة القراءة
   ========================================================= */
const Member = (() => {
  const SERVICES = {
    renew: {
      label: 'تجديد العضوية', icon: 'restore',
      desc: 'تجديد اشتراك العضوية السنوي بعد سداد الرسوم.',
      docs: ['إيصال سداد الاشتراك', 'رقم العضوية']
    },
    replace_card: {
      label: 'بدل فاقد للكارنيه', icon: 'card',
      desc: 'استخراج بدل فاقد لكارنيه العضوية.',
      docs: ['إثبات الشخصية', 'إيصال سداد الرسوم']
    },
    certificate: {
      label: 'طلب شهادة', icon: 'content',
      desc: 'شهادة قيد أو خبرة أو بيان حالة.',
      docs: ['بيانات الشهادة المطلوبة', 'إيصال السداد']
    }
  };
  const STAGE_BADGE = { received: 'muted', review: 'amber', approved: 'info', ready: 'ok' };

  /* ---------- الإشعارات ---------- */
  function readKey(userId) { return 'khatm:read:' + userId; }
  function readSet(userId) {
    try {
      const arr = JSON.parse(localStorage.getItem(readKey(userId)) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) { return new Set(); }
  }
  function saveRead(userId, set) {
    try { localStorage.setItem(readKey(userId), JSON.stringify([...set])); } catch (e) { /* تجاهل */ }
  }
  function markRead(userId, ids) {
    const set = readSet(userId);
    ids.forEach(id => set.add(id));
    saveRead(userId, set);
  }
  function markAllRead(userId, ids) { markRead(userId, ids); }

  /* الإشعارات الظاهرة لعضو معيّن حسب التاريخ + تنبيه تلقائي بانتهاء الاشتراك */
  async function notifications(me) {
    const list = await DB.where('notifications', n =>
      (n.audience === 'all' || (n.audience && n.audience === me.member_id)) &&
      n.publish_at <= today() && (!n.expires || n.expires >= today()));
    list.sort((a, b) => String(b.publish_at).localeCompare(String(a.publish_at)));
    const m = me.member_id ? await DB.get('members', me.member_id) : null;
    if (m) {
      const s = memberStatus(m);
      if (s === 'soon' || s === 'expired') {
        list.unshift({
          id: 'auto-expiry',
          title: s === 'soon' ? 'اشتراكك ينتهي قريبًا' : 'انتهى اشتراكك',
          body: 'تاريخ الانتهاء: ' + m.expires,
          publish_at: today(),
          expires: '',
          created_by: 'system',
          auto: true
        });
      }
    }
    return list;
  }

  async function unreadCount(me, list) {
    const items = list || await notifications(me);
    const read = readSet(me.id);
    return items.filter(n => !read.has(n.id)).length;
  }

  /* إشعار جديد لعضو (يُستخدم عند تقديم الطلبات) */
  async function notify(title, body, audience, createdBy = 'system') {
    if (!audience) return null;
    return DB.add('notifications', {
      title, body, audience,
      publish_at: today(), expires: '', created_by: createdBy
    });
  }

  /* ---------- الطلبات ---------- */
  async function myRequests(me) {
    if (!me.member_id) return [];
    const rows = await DB.where('requests', r => r.member_id === me.member_id);
    rows.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    return rows;
  }

  async function submitRequest(me, service) {
    const s = SERVICES[service];
    if (!s) throw new Error('خدمة غير معروفة');
    if (!me.member_id) throw new Error('حسابك غير مرتبط برقم عضوية، تواصل مع النقابة أولًا.');
    const id = await DB.nextSeq('requests', 'R');
    const row = await DB.add('requests', {
      id, member_id: me.member_id, service,
      stage: 'received', missing_docs: '', note: '',
      created: today(), updated: today()
    });
    await DB.log('create', 'requests', id, s.label);
    await notify('تم استلام طلبك', s.label + '، رقم الطلب ' + id, me.member_id, 'system');
    return row;
  }

  /* شارة المرحلة */
  function stageBadge(stage) {
    return '<span class="badge ' + (STAGE_BADGE[stage] || 'info') + '">' + esc(STAGE_LABEL[stage] || stage) + '</span>';
  }

  return {
    SERVICES, STAGE_BADGE,
    readSet, markRead, markAllRead, notifications, unreadCount, notify,
    myRequests, submitRequest, stageBadge
  };
})();
