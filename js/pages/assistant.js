/* صفحة المساعد الذكي — بناء الرسائل بـcreateElement وtextContent */
(async () => {
  Layout.render();

  const chat = $('#chat');
  const form = $('#chat-form');
  const input = $('#chat-input');
  const sendBtn = $('#chat-send');

  function addMsg(text, who, docs, extra) {
    const wrap = document.createElement('div');
    wrap.className = 'msg ' + (who === 'me' ? 'me' : 'bot');

    const avatar = document.createElement('span');
    avatar.className = 'msg__avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = Icons.svg(who === 'me' ? 'user' : 'assistant');
    wrap.appendChild(avatar);

    const bubble = document.createElement('div');
    bubble.className = 'msg__bubble';

    const p = document.createElement('p');
    p.textContent = text;
    bubble.appendChild(p);

    if (Array.isArray(docs) && docs.length) {
      const list = document.createElement('ul');
      list.className = 'msg__docs';
      const title = document.createElement('strong');
      title.textContent = 'الأوراق المطلوبة (للتوضيح):';
      list.appendChild(title);
      docs.forEach(d => {
        const li = document.createElement('li');
        li.textContent = d;
        list.appendChild(li);
      });
      bubble.appendChild(list);
    }
    if (extra && extra.source) {
      const src = document.createElement('span');
      src.className = 'msg__src';
      src.textContent = 'المصدر: ' + extra.source;
      bubble.appendChild(src);
    }
    if (extra && extra.link) {
      const a = document.createElement('a');
      a.href = extra.link.href;
      a.textContent = extra.link.label;
      bubble.appendChild(document.createTextNode(' '));
      bubble.appendChild(a);
    }

    wrap.appendChild(bubble);
    chat.appendChild(wrap);
    chat.scrollTop = chat.scrollHeight;
  }

  await Assistant.init();
  addMsg('أهلًا بك! أنا مساعد ختم البحثي. اكتب سؤالك عن خدمات النقابة (مثل: تجديد العضوية، بدل فاقد، مواعيد العمل) وسأبحث لك في الأسئلة الشائعة. الإجابات إرشادية وليست بديلًا عن الموظف المختص.', 'bot');

  let busy = false;
  async function send(q) {
    q = String(q || '').trim();
    if (!q || busy) return;
    busy = true;
    addMsg(q, 'me');
    input.value = '';
    try {
      const hit = await Assistant.ask(q);
      if (!hit) {
        addMsg('لم أجد إجابة مناسبة. جرّب صياغة أخرى أو تواصل مع الموظف المختص.', 'bot', null, { link: { href: 'contact.html', label: 'صفحة التواصل' } });
      } else {
        addMsg(hit.answer, 'bot', hit.docs, { source: hit.source });
      }
    } catch (e) {
      console.error(e);
      addMsg('حدث خطأ أثناء البحث. حاول مرة أخرى.', 'bot');
    } finally {
      busy = false;
      input.focus();
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    send(input.value);
  });

  $$('#chips .chip').forEach(btn => {
    btn.addEventListener('click', () => send(btn.textContent));
  });
})();
