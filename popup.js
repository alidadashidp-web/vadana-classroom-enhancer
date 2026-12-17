(() => {
  globalThis.VadampFont();
  for (const element of document.querySelectorAll('[data-icon]')) {
    element.append(globalThis.VadampIcons.render(element.dataset.icon));
  }
  const toggle = document.querySelector('.toggle');
  const label = document.querySelector('.status-text');
  const feedback = document.querySelector('.feedback');
  const contact = document.querySelector('.contact a');
  let active = false;
  function notify(message) {
    feedback.textContent = message;
    feedback.hidden = !message;
  }
  function render(reply) {
    const available = reply?.available === true;
    active = reply?.active === true;
    toggle.setAttribute('aria-checked',String(active));
    label.textContent = active ? 'روشن' : available ? 'خاموش' : 'در این تب در دسترس نیست';
    toggle.disabled = !available;
    if (reply?.error === 'no-room') notify('ابتدا وارد اتاق کلاس وادامپ شو.');
    else if (!available) notify('اتاق کلاس را در یک تب عادی کروم باز کن.');
  }
  async function request(message) {
    toggle.disabled = true;
    try {
      render(await chrome.runtime.sendMessage(message));
    } catch {
      render(null);
    }
  }
  toggle.addEventListener('click',() => {
    notify('');
    request({type:'vadampSetEnabled',enabled:!active});
  });
  document.querySelector('.copy').addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText(contact.textContent.trim());
      notify('شناسهٔ تلگرام کپی شد.');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(contact);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      notify('شناسه انتخاب شد. برای کپی Ctrl+C را بزن.');
    }
  });
  request({type:'vadampStatus'});
})();
