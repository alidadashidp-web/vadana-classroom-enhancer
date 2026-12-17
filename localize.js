(() => {
  if (globalThis.VadampLocale) return;
  const words = new Map([
    ['chat','گفت‌وگو'], ['attendees','اعضا'], ['participants','شرکت‌کنندگان'],
    ['presenters','ارائه‌دهندگان'], ['hosts','میزبان‌ها'], ['host','میزبان'],
    ['everyone','همهٔ اعضا'], ['you','شما'], ['type here','پیامت را بنویس…'],
    ['send','ارسال'], ['send message','ارسال پیام'], ['send the message','ارسال پیام'],
    ['initiate chat','شروع گفت‌وگو'], ['private chat','گفت‌وگوی خصوصی'],
    ['start private chat','شروع گفت‌وگوی خصوصی'], ['new message','پیام جدید'],
    ['new messages','پیام‌های جدید'], ['clear chat','پاک کردن گفت‌وگو'],
    ['email chat history','ارسال تاریخچهٔ گفت‌وگو با ایمیل'],
    ['show timestamps','نمایش زمان پیام‌ها'], ['hide timestamps','پنهان کردن زمان پیام‌ها'],
    ['font size','اندازهٔ نوشته'], ['small','کوچک'], ['medium','متوسط'], ['large','بزرگ'],
    ['my chat color','رنگ پیام‌های من'], ['show chat','نمایش گفت‌وگو'],
    ['hide chat','پنهان کردن گفت‌وگو'], ['go full screen','تمام‌صفحه'],
    ['exit full screen','خروج از تمام‌صفحه'], ['restore','بازگرداندن'],
    ['maximize','بزرگ‌کردن'], ['minimize','جمع کردن'], ['close','بستن'],
    ['cancel','لغو'], ['ok','تأیید'], ['help','راهنما'], ['meeting room help','راهنمای اتاق'],
    ['settings','تنظیمات'], ['options','گزینه‌ها'], ['preferences','ترجیحات'],
    ['raise hand','بالا بردن دست'], ['lower hand','پایین آوردن دست'], ['agree','موافقم'],
    ['disagree','مخالفم'], ['applause','تشویق'], ['laugh','خنده'],
    ['speak louder','بلندتر صحبت کن'], ['speak softer','آرام‌تر صحبت کن'],
    ['speed up','سریع‌تر'], ['slow down','آهسته‌تر'], ['step away','موقتاً دور هستم'],
    ['clear status','پاک کردن وضعیت'], ['user status','وضعیت من'],
    ['default','پیش‌فرض'], ['mute','قطع صدا'], ['unmute','وصل صدا'],
    ['mute speakers','قطع صدای بلندگو'], ['unmute speakers','وصل صدای بلندگو'],
    ['mute microphone','قطع میکروفون'], ['unmute microphone','وصل میکروفون'],
    ['mute my microphone','قطع میکروفون من'], ['unmute my microphone','وصل میکروفون من'],
    ['start my camera','روشن کردن دوربین'], ['stop my camera','خاموش کردن دوربین'],
    ['share my screen','اشتراک‌گذاری صفحهٔ من'], ['share screen','اشتراک‌گذاری صفحه'],
    ['stop sharing','توقف اشتراک'], ['fit to window','اندازهٔ پنجره'], ['zoom in','بزرگ‌نمایی'],
    ['zoom out','کوچک‌نمایی'], ['next page','صفحهٔ بعد'], ['previous page','صفحهٔ قبل'],
    ['download','دریافت فایل'], ['files','فایل‌ها'], ['poll','نظرسنجی'],
    ['notes','یادداشت‌ها'], ['questions and answers','پرسش و پاسخ'], ['q&a','پرسش و پاسخ'],
    ['video','دوربین'], ['web links','پیوندها'], ['layout','چیدمان'],
    ['meeting','جلسه'], ['leave meeting','خروج از کلاس'], ['end meeting','پایان دادن به کلاس'],
    ['about adobe connect','دربارهٔ Adobe Connect']
  ]);
  const attrs = ['aria-label','title','placeholder','data-tooltip'];
  const attrChanges = new Map();
  const textChanges = new Map();
  const numbers = value => String(value).replace(/[0-9]/g, n => '۰۱۲۳۴۵۶۷۸۹'[n]);

  function translate(source) {
    const value = source.trim().replace(/\s+/gu,' ').replace(/\.$/,'');
    const exact = words.get(value.toLowerCase());
    if (exact) return exact;
    const count = value.match(/^(Attendees|Participants|Presenters|Hosts)\s*(?:[-–:]\s*(\d+)|\((\d+)\))$/i);
    if (count) return words.get(count[1].toLowerCase()) + ' · ' + numbers(count[2] || count[3]);
    const options = value.match(/^(.+?) Pod Options\b/i);
    if (options) return 'گزینه‌های ' + (words.get(options[1].toLowerCase()) || options[1]);
    if (/^chat typing area\b/i.test(value)) return 'نوشتن پیام گفت‌وگو. برای ارسال اینتر را بزن';
    if (/^press enter or space to send the message\b/i.test(value)) return 'ارسال پیام';
    if (/^user status (?:icon|drop down button)\b/i.test(value)) return 'وضعیت من و دست‌بلندکردن';
    if (/^device speaker drop down button\b/i.test(value)) return 'تنظیمات بلندگو';
    if (/^speaker volume\b/i.test(value)) return 'بلندگو · ' + (/\bto unmute\b/i.test(value) ? 'بی‌صدا' : 'فعال');
    if (/^connection status information\b/i.test(value)) return 'وضعیت اتصال';
    if (/^initiate (?:private )?chat\b/i.test(value)) return 'شروع گفت‌وگو';
    return null;
  }

  function original(el, key) {
    const raw = el.getAttribute(key);
    const saved = attrChanges.get(el)?.get(key);
    return saved && raw === saved.translated ? saved.original : raw;
  }

  function originalText(node) {
    const saved = textChanges.get(node);
    return saved && node.data === saved.translated ? saved.original : node.data;
  }

  function applyAttributes(el) {
    for (const key of attrs) {
      const from = original(el, key);
      if (!from) continue;
      const translated = translate(from);
      if (!translated || translated === el.getAttribute(key)) continue;
      if (!attrChanges.has(el)) attrChanges.set(el, new Map());
      attrChanges.get(el).set(key, {original:from, translated});
      el.setAttribute(key, translated);
    }
  }

  function applyText(el) {
    const sender = Boolean(el.closest('[class*="chatMessageSender--"],.demo-sender'));
    for (const node of el.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const from = originalText(node);
      const translated = sender ? (/^you\s*:?$/i.test(from.trim()) ? 'شما' : null) : translate(from);
      if (!translated || translated === node.data) continue;
      textChanges.set(node, {original:from, translated});
      node.data = translated;
    }
  }

  const uiText = '[class*="podTitle--"],[class*="customAttendeeGroupText--"],' +
    '[class*="chatTabDisplayName"],[class*="newMessageNotificationContiner"],[class*="chatMessageSender--"],' +
    '.spectrum-Menu-itemLabel,[role="menuitem"],[role="menuitem"] span,[role="menuitemradio"] span,' +
    '[role="menuitemcheckbox"] span,[role="tab"] [class*="customAccordionHeader"],.demo-sender';
  const portal = '[role="menu"],[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="dialog"],[role="tooltip"]';
  const attributeSelector = attrs.map(a => '[' + a + ']').join(',');

  function localize(root) {
    if (!(root instanceof Element)) return;
    if (root.matches(attributeSelector)) applyAttributes(root);
    for (const element of root.querySelectorAll(attributeSelector)) applyAttributes(element);
    if (root.matches(uiText)) applyText(root);
    for (const element of root.querySelectorAll(uiText)) applyText(element);
  }

  function scan(roots) {
    for (const root of roots) localize(root);
    for (const root of document.querySelectorAll(portal)) {
      if (!root.parentElement?.closest(portal)) localize(root);
    }
    for (const node of attrChanges.keys()) if (!node.isConnected) attrChanges.delete(node);
    for (const node of textChanges.keys()) if (!node.isConnected) textChanges.delete(node);
  }

  function restore() {
    for (const [el, changes] of attrChanges) {
      for (const [key, values] of changes) {
        if (el.getAttribute(key) === values.translated) el.setAttribute(key, values.original);
      }
    }
    for (const [node, values] of textChanges) {
      if (node.data === values.translated) node.data = values.original;
    }
    attrChanges.clear();
    textChanges.clear();
  }

  globalThis.VadampLocale = {original, originalText, scan, restore, translate, numbers};
})();
