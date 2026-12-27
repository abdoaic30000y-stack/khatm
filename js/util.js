/* =========================================================
   ختم — أدوات مساعدة عامة (util.js)
   ========================================================= */

/* تهريب النصوص الخطرة قبل وضعها داخل HTML */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* التاريخ المحلي بصيغة YYYY-MM-DD (وليس UTC) */
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
};

/* معرّف قصير عشوائي */
const uid = prefix => prefix + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();

/* تنزيل نص كملف (JSON أو CSV ...) */
function download(name, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* تطبيع النص العربي للبحث والمساعد */
const norm = t => String(t ?? '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ة/g, 'ه')
  .replace(/ى/g, 'ي')
  .toLowerCase();

/* حالات العضوية */
const STATUS_LABEL = {
  none: 'غير مسجل في النقابة',
  suspended: 'العضوية موقوفة',
  expired: 'العضوية منتهية',
  soon: 'العضوية سارية وتنتهي قريبًا',
  active: 'العضوية سارية'
};
const STATUS_CLASS = { none: 'bad', suspended: 'bad', expired: 'warn', soon: 'warn', active: 'ok' };

function daysUntil(dateStr) {
  const a = new Date(today() + 'T00:00:00Z');
  const b = new Date(dateStr + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

function memberStatus(m) {
  if (!m) return 'none';
  if (m.suspended) return 'suspended';
  if (m.expires < today()) return 'expired';
  if (daysUntil(m.expires) <= 30) return 'soon';
  return 'active';
}

/* مراحل الطلبات */
const STAGES = ['received', 'review', 'approved', 'ready'];
const STAGE_LABEL = { received: 'تم الاستلام', review: 'قيد المراجعة', approved: 'تم الاعتماد', ready: 'جاهز للاستلام' };

/* شريط المراحل: نص + لون + علامة ✓ للمكتمل (وليس اللون وحده) */
function stepper(stage, small = false) {
  const i = STAGES.indexOf(stage);
  return '<ol class="stepper' + (small ? ' stepper--sm' : '') + '" aria-label="مراحل الطلب">' +
    STAGES.map((s, k) => {
      const cls = k < i ? 'done' : k === i ? 'current' : '';
      const dot = k < i ? '✓' : String(k + 1);
      return '<li class="' + cls + '"' + (k === i ? ' aria-current="step"' : '') + '>' +
        '<span class="step-dot" aria-hidden="true">' + dot + '</span>' + esc(STAGE_LABEL[s]) + '</li>';
    }).join('') + '</ol>';
}

/* نافذة تأكيد جاهزة (dialog#confirm) بدل confirm() */
function confirmBox(message) {
  return new Promise(resolve => {
    const dlg = document.querySelector('#confirm');
    if (!dlg) { resolve(window.confirm(message)); return; }
    dlg.querySelector('p').textContent = message;
    dlg.returnValue = '';
    dlg.showModal();
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true });
  });
}

/* CSV يفتح في Excel بالعربي (BOM + تنصيص) */
function toCSV(rows, cols, headers) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const head = headers && headers.length ? headers.map(q).join(',') : cols.join(',');
  return '\uFEFF' + [head, ...rows.map(r => cols.map(c => q(typeof c === 'function' ? c(r) : r[c])).join(','))].join('\r\n') + '\r\n';
}

/* تنسيق تاريخ ووقت محلي مقروء */
function fmtDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* فحص أن الرابط النسبي/الخارجي آمن للاستخدام في href/src */
function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (!s) return '';
  if (/^(javascript|data|vbscript):/i.test(s)) return '';
  return s;
}
function isHttpUrl(u) { return /^https?:\/\//i.test(String(u ?? '').trim()); }

/* إظهار رسالة تنبيه داخل عنصر */
function showAlert(box, message, kind = 'info') {
  if (!box) return;
  const cls = { info: 'info', ok: 'ok', warn: 'warn', bad: 'bad', error: 'bad' }[kind] || 'info';
  const icon = kind === 'ok' ? 'check' : kind === 'bad' || kind === 'error' ? 'alert' : kind === 'warn' ? 'alert' : 'info';
  box.innerHTML = '<div class="alert ' + cls + '" role="' + (cls === 'bad' || cls === 'warn' ? 'alert' : 'status') + '">' +
    Icons.svg(icon) + '<div class="alert__text">' + esc(message) + '</div></div>';
  box.hidden = false;
}
function clearAlert(box) { if (box) { box.innerHTML = ''; box.hidden = true; } }

/* تحديث شريط عنوان الصفحة */
function setTitle(t) { document.title = t ? (t + ' | ختم') : 'ختم'; }

/* اختصارات استعلام */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* حماية أساسية: وضع النص فقط داخل عنصر */
function setText(sel, text) { const el = typeof sel === 'string' ? $(sel) : sel; if (el) el.textContent = text; }

/* ملء قائمة select بخيارات */
function fillSelect(sel, options, selected) {
  if (!sel) return;
  sel.textContent = '';
  options.forEach(o => {
    const [value, label] = Array.isArray(o) ? o : [o, o];
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    if (String(selected ?? '') === String(value)) opt.selected = true;
    sel.appendChild(opt);
  });
}
