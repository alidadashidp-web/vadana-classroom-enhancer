(() => {
  if (globalThis.VadampIcons) return;
  const paths = {
    room:['M4.5 5.5h15a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V7a1.5 1.5 0 0 1 1.5-1.5Z','M14 6v12m2.8-8.5h1.7m-1.7 4h1.7'],
    tools:['M5 6h14M5 12h14M5 18h14','M8 4v4m8 2v4m-5 2v4'],
    settings:['M4.5 7h15m-15 10h15','M10 4v6m4 4v6'],
    focus:['M3.5 9V5.5A2 2 0 0 1 5.5 3.5H9m6 0h3.5a2 2 0 0 1 2 2V9m0 6v3.5a2 2 0 0 1-2 2H15m-6 0H5.5a2 2 0 0 1-2-2V15','M9 10h6v4H9z'],
    record:['M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z','M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z'],
    pause:['M9 5v14m6-14v14'],
    stop:['M6 6h12v12H6z'],
    caption:['M6 5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z','M7 11h4m2 0h4M7 15h7m2 0h1'],
    chat:['M20 11.5a6.8 6.8 0 0 1-7 6.5H8l-4 3v-6a6.4 6.4 0 0 1-1-3.5A6.7 6.7 0 0 1 10 5h3a6.7 6.7 0 0 1 7 6.5Z','M8 10h7m-7 3.5h4.5'],
    stream:['M5 4h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z','M7 15h8M7 12h5m5-4v3m-1.5-1.5h3'],
    people:['M14.2 8a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0ZM4 19v-1a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v1','M17 5a2.8 2.8 0 0 1 0 5.5m2 3.5a3 3 0 0 1 2 2.8V19'],
    speaker:['M4 10v4h3l5 4V6l-5 4H4Z','M15 9a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10'],
    mic:['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V6Z','M6 10v1a6 6 0 0 0 12 0v-1m-6 7v4m-3 0h6'],
    camera:['M5 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z','m17 10 4-2v8l-4-2'],
    hand:['M8.5 13V6a1.3 1.3 0 1 1 2.6 0v5-7a1.3 1.3 0 1 1 2.6 0v7-5.8a1.3 1.3 0 1 1 2.6 0v6.2-3.7a1.3 1.3 0 1 1 2.6 0v6.6a6 6 0 0 1-6 6h-.6a5.8 5.8 0 0 1-4.9-2.7l-2.7-4a1.5 1.5 0 0 1 2.4-1.7l1.4 1.5Z'],
    share:['M20.5 11v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-5m5 10h7','M12 14V3m-4 4 4-4 4 4'],
    close:['m7 7 10 10M17 7 7 17'],
    fullscreen:['M3.5 9V5.5a2 2 0 0 1 2-2H9m6 0h3.5a2 2 0 0 1 2 2V9m0 6v3.5a2 2 0 0 1-2 2H15m-6 0H5.5a2 2 0 0 1-2-2V15'],
    shrink:['M3.5 8.5h5v-5m12 5h-5v-5m0 17v-5h5m-12 5v-5h-5'],
    expand:['m6 9 6 6 6-6'],
    copy:['M9 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z','M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1'],
    down:['M12 4v13m-5-5 5 5 5-5','M5 21h14'],
    sun:['M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM12 3v2m0 14v2M3 12h2m14 0h2M5.5 5.5 7 7m10 10 1.5 1.5m0-13L17 7M7 17l-1.5 1.5'],
    moon:['M20.8 15a8.6 8.6 0 0 1-11.9-11 8.8 8.8 0 1 0 11.9 11Z','M16.5 3v4m-2-2h4'],
    glass:['M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z','m6.5 14 7.5-7.5m-4 11 7.5-7.5'],
    solid:['M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z','M8 12h8'],
    send:['M4 5l16 7-16 7 2-7-2-7Zm2 7h14']
  };
  function render(name) {
    const icon = document.createElement('span');
    icon.className = 'vd-icon';
    icon.setAttribute('aria-hidden','true');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','1.65');
    svg.setAttribute('stroke-linecap','round');
    svg.setAttribute('stroke-linejoin','round');
    for (const data of paths[name] || []) {
      const path = document.createElementNS(ns,'path');
      path.setAttribute('d',data);
      svg.append(path);
    }
    icon.append(svg);
    return icon;
  }
  const alphabet = Array.from('ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیabcdefghijklmnopqrstuvwxyz0123456789');
  const graphemes = new Intl.Segmenter('fa',{granularity:'grapheme'});
  function avatar(name) {
    const visible = [...graphemes.segment(name.trim())].map(part => part.segment)
      .find(part => /[\p{L}\p{N}]/u.test(part)) || '•';
    const initial = visible.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
      .replace(/[أإآٱ]/g,'ا').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
      .replace(/[۰-۹]/g,c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
      .replace(/[٠-٩]/g,c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
    const known = alphabet.indexOf(initial);
    const index = known < 0 ? (initial.codePointAt(0) || 0) : known;
    const hue = ((index * 137.508 + 164) % 360).toFixed(2);
    const icon = document.createElement('span');
    icon.className = 'avatar';
    icon.textContent = /[a-z]/i.test(visible) ? visible.toUpperCase() : visible;
    icon.setAttribute('aria-hidden','true');
    icon.style.setProperty('--initial-hue',hue);
    return icon;
  }
  globalThis.VadampIcons = {render,avatar};
})();
