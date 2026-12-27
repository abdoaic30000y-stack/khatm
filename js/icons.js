/* =========================================================
   ختم — مجموعة أيقونات خطية موحدة (مرسومة خصيصًا للمشروع)
   الاستخدام: Icons.svg('news')  أو  Icons.svg('news', 'icon icon-lg')
   ========================================================= */
const Icons = (() => {
  const PATHS = {
    brand: '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.7 2.7 5.4-5.8"/>',
    news: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 9h7M7 13h10M7 17h6"/>',
    committee: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.3"/><path d="M16 14.3c2.9.3 5 2.5 5 5.2"/>',
    offer: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
    job: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.2A2.2 2.2 0 0 1 11.2 3h1.6A2.2 2.2 0 0 1 15 5.2V7M3 12.5h18M10.5 12.5v2h3v-2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5z"/><path d="M6 19h14M8 7h8"/>',
    edu: '<path d="M2.5 9L12 4l9.5 5L12 14 2.5 9z"/><path d="M6.5 11.3V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.7M21.5 9v5.5"/>',
    verify: '<path d="M12 3l7.5 2.8v5.7c0 4.3-3 7.4-7.5 8.7-4.5-1.3-7.5-4.4-7.5-8.7V5.8L12 3z"/><path d="M8.6 12l2.3 2.3 4.5-4.7"/>',
    contact: '<path d="M21 14.5a2 2 0 0 1-2 2H8.5L4 20.5V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v9.5z"/><path d="M8 8h9M8 12h6"/>',
    assistant: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4.5V8M9 13h.01M15 13h.01M9 16h6"/><circle cx="12" cy="3" r="1.2"/>',
    spark: '<path d="M11 3l1.7 5 5 1.7-5 1.7L11 16.5l-1.7-5.1-5-1.7 5-1.7L11 3zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8" cy="11" r="2"/><path d="M5 16c.6-1.3 1.7-2 3-2s2.4.7 3 2M14 10h4M14 14h3"/>',
    requests: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    bell: '<path d="M18 8.5a6 6 0 0 0-12 0c0 6.5-2.5 6.5-2.5 8.5h17c0-2-2.5-2-2.5-8.5z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    logout: '<path d="M9.5 21H5.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 16.5l4.5-4.5L16 7.5M20.5 12H9.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5L16.2 16.2"/>',
    filter: '<path d="M3 5h18l-7 8.2V19l-4 2v-7.8L3 5z"/>',
    sort: '<path d="M7 4v16M3.5 7.5L7 4l3.5 3.5M17 20V4M13.5 16.5L17 20l3.5-3.5"/>',
    'arrow-left': '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    dashboard: '<rect x="3" y="3" width="7.5" height="9.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.8"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.8"/><rect x="3" y="15.5" width="7.5" height="5.5" rx="1.8"/>',
    content: '<path d="M14 3H6.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5L14 3z"/><path d="M14 3v5.5h5.5M8 13h8M8 17h5"/>',
    members: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7"/>',
    complaints: '<path d="M12 3.5l9 16H3l9-16z"/><path d="M12 10v4.2M12 17.2h.01"/>',
    audit: '<path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3"/><path d="M3.5 4.5v5h5M12 7.5v5l3.2 2"/>',
    reports: '<path d="M4 20V10M10 20V4M16 20v-7M21.5 20h-19"/>',
    backup: '<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 20.5h16"/>',
    restore: '<path d="M12 21V9M7.5 13.5L12 9l4.5 4.5M4 3.5h16"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3"/><path d="M3.5 4.5v5h5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19.5 6.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5l3 2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    info: '<circle cx="12" cy="12" r="8.7"/><path d="M12 11v5.2M12 7.8h.01"/>',
    alert: '<path d="M12 3.5l9 16H3l9-16z"/><path d="M12 10v4.2M12 17.2h.01"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5.5 9.8V20h13V9.8M10 20v-5.5h4V20"/>',
    print: '<path d="M7 9V3.5h10V9M7 18H4.5a2 2 0 0 1-2-2v-4.5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2H17"/><rect x="7" y="14" width="10" height="6.5" rx="1"/>',
    send: '<path d="M21.5 2.5L10.8 13.2M21.5 2.5l-6.8 19-3.9-8.3-8.3-3.9 19-6.8z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 20.5h16"/>',
    upload: '<path d="M12 16V4M7.5 8.5L12 4l4.5 4.5M4 20.5h16"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2H10"/>',
    lock: '<rect x="4" y="10.5" width="16" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5"/>',
    user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7"/>'
  };

  function svg(name, cls = 'icon') {
    return '<svg class="' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (PATHS[name] || '') + '</svg>';
  }
  return { svg, has: name => Object.prototype.hasOwnProperty.call(PATHS, name) };
})();
