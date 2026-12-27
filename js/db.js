/* =========================================================
   ختم — طبقة البيانات (db.js)
   ملفات JSON = البيانات الأصلية (seed)، وlocalStorage = التعديلات.
   كل الصفحات تتعامل مع DB فقط (بوابة واحدة).
   ========================================================= */
const DB = (() => {
  const SEED_VERSION = '1';
  const FILES = ['members', 'users', 'content', 'requests', 'complaints', 'notifications', 'faq'];
  const NO_SEED = ['audit_log', 'chat_log'];
  const ALL = [...FILES, ...NO_SEED];
  const PREFIX = {
    members: 'M', users: 'U', content: 'C', requests: 'R',
    complaints: 'Q', notifications: 'N', audit_log: 'A', faq: 'F', chat_log: 'L'
  };
  const SEQ = ['members', 'content', 'requests', 'complaints', 'notifications', 'faq'];
  const cache = {};
  const key = name => 'khatm:' + name;

  /* لو رفعنا نسخة البيانات الأصلية نمسح النسخ المحلية القديمة */
  if (localStorage.getItem('khatm:version') !== SEED_VERSION) {
    Object.keys(localStorage).filter(k => k.startsWith('khatm:'))
      .forEach(k => localStorage.removeItem(k));
    localStorage.setItem('khatm:version', SEED_VERSION);
  }

  function save(name) {
    try { localStorage.setItem(key(name), JSON.stringify(cache[name])); }
    catch (e) { console.error('تعذر الحفظ في التخزين المحلي', e); }
  }

  async function load(name) {
    if (cache[name]) return cache[name];
    let rows = null;
    try { rows = JSON.parse(localStorage.getItem(key(name))); } catch (e) { /* تجاهل */ }
    if (!Array.isArray(rows)) {
      rows = [];
      if (!NO_SEED.includes(name)) {
        try {
          const res = await fetch('data/' + name + '.json');
          if (res.ok) rows = await res.json();
          else console.error('تعذر تحميل', name, res.status);
        } catch (e) { console.error('تعذر تحميل', name, e); }
      }
      cache[name] = rows;
      save(name);
    }
    cache[name] = rows;
    return rows;
  }

  return {
    SEED_VERSION, FILES, NO_SEED, ALL, PREFIX,
    all: name => load(name),
    async get(name, id) {
      return (await load(name)).find(r => r.id === id) || null;
    },
    async where(name, test) {
      return (await load(name)).filter(test);
    },
    async add(name, row) {
      const rows = await load(name);
      /* الكيانات ذات الأرقام التسلسلية في البيانات الأصلية تحصل على الرقم التالي (Q-0006، R-0010…) */
      if (!row.id) row.id = SEQ.includes(name) ? await this.nextSeq(name, PREFIX[name], 4) : uid(PREFIX[name] || 'X');
      rows.push(row);
      save(name);
      return row;
    },
    async update(name, id, patch) {
      const rows = await load(name);
      const i = rows.findIndex(r => r.id === id);
      if (i < 0) return null;
      rows[i] = { ...rows[i], ...patch };
      save(name);
      return rows[i];
    },
    async remove(name, id) {
      const rows = await load(name);
      const i = rows.findIndex(r => r.id === id);
      if (i < 0) return false;
      rows.splice(i, 1);
      save(name);
      return true;
    },
    async log(action, entity, entityId, details = '') {
      const user = typeof Auth !== 'undefined' ? Auth.current() : null;
      await this.add('audit_log', {
        ts: new Date().toISOString(),
        user: user ? user.email : 'guest',
        action, entity, entity_id: entityId, details
      });
    },
    /* يعطي رقمًا تسلسليًا تاليًا مثل M-0021 (لأرقام العضوية) */
    async nextSeq(name, prefix, pad = 4) {
      const rows = await load(name);
      let max = 0;
      rows.forEach(r => {
        const m = new RegExp('^' + prefix + '-(\\d+)$').exec(r.id || '');
        if (m) max = Math.max(max, parseInt(m[1], 10));
      });
      return prefix + '-' + String(max + 1).padStart(pad, '0');
    },
    async exportAll() {
      const data = {};
      for (const n of ALL) data[n] = await load(n);
      return JSON.stringify({ version: SEED_VERSION, exported: new Date().toISOString(), data }, null, 2);
    },
    async importAll(text) {
      let obj;
      try { obj = JSON.parse(text); } catch (e) { throw new Error('ملف النسخة الاحتياطية غير صالح'); }
      if (!obj || typeof obj !== 'object' || !obj.data || typeof obj.data !== 'object')
        throw new Error('ملف النسخة الاحتياطية غير صالح');
      let count = 0;
      for (const n of Object.keys(obj.data)) {
        if (!ALL.includes(n) || !Array.isArray(obj.data[n])) continue;
        cache[n] = obj.data[n];
        save(n);
        count++;
      }
      if (!count) throw new Error('لا يحتوي الملف على جداول صالحة');
    },
    reset() {
      Object.keys(localStorage).filter(k => k.startsWith('khatm:'))
        .forEach(k => localStorage.removeItem(k));
      location.reload();
    }
  };
})();
