(() => {
  if (globalThis.VadampShell) return;
  const css = `
    :host{all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483640;
      --base:#151421;--surface:#201e2e;--raised:#292638;--border:#443f56;--fg:#faf7ff;
      --muted:#c0bacd;--accent:#b4edda;--ink:#152e27;--warn:#ffd4d7;
      --glass-panel:rgba(31,35,49,.81);--glass-edge:rgba(217,222,255,.21);
      --glass-icon:linear-gradient(145deg,#d9e8ff48,#92e8ca10 76%);
      --glass-glow:0 12px 32px #080b1945;--stream-bg:rgba(18,26,38,.91);--stream-ink:#f4fffb;
      color:var(--fg);font:500 13px/1.65 Vazirmatn,Tahoma,Arial,sans-serif;direction:rtl}
    :host([data-theme=light]){--base:#f3f1fa;--surface:#fff;--raised:#f1eef8;
      --border:#d9d4e5;--fg:#252033;--muted:#625975;--accent:#c5f1e2;--ink:#133b2d;--warn:#8b253f;
      --glass-panel:rgba(248,252,255,.80);--glass-edge:rgba(76,99,130,.24);
      --glass-icon:linear-gradient(145deg,#fff,#b9ded752 76%);
      --glass-glow:0 12px 32px #3a526a21;--stream-bg:rgba(245,253,250,.94);--stream-ink:#182d29}
    :host([data-theme=ocean]){--base:#071523;--surface:#10253a;--raised:#17344d;--border:#395773;
      --fg:#edf8ff;--muted:#bad2e4;--accent:#9ce3ff;--ink:#103146;--warn:#ffd3d9;
      --glass-panel:rgba(15,35,54,.85);--glass-edge:#a8ddff45;--glass-icon:linear-gradient(145deg,#b5e5ff51,#89ddff14);
      --glass-glow:0 12px 36px #07152263;--stream-bg:rgba(10,31,49,.92);--stream-ink:#effaff;
      --chat-bg:#0d2032;--bubble:#1c3b54;--bubble-border:#4c6982}
    :host([data-theme=plum]){--base:#21142d;--surface:#332044;--raised:#482e5c;--border:#765986;
      --fg:#fff2ff;--muted:#e3c9ed;--accent:#f0cafc;--ink:#422052;--warn:#ffd5d1;
      --glass-panel:rgba(49,31,67,.85);--glass-edge:#efcdff45;--glass-icon:linear-gradient(145deg,#fae5ff50,#f1b6ff16);
      --glass-glow:0 12px 36px #24132d66;--stream-bg:rgba(46,27,64,.93);--stream-ink:#fff5ff;
      --chat-bg:#281a38;--bubble:#4a325e;--bubble-border:#806295}
    :host([data-theme=mint]){--base:#e5f2ea;--surface:#f6fff8;--raised:#e8f4eb;--border:#afcbbb;
      --fg:#18332a;--muted:#45685a;--accent:#b5edce;--ink:#123b2b;--warn:#8b253f;
      --glass-panel:rgba(242,255,247,.86);--glass-edge:#37654d49;--glass-icon:linear-gradient(145deg,#fff,#a9dbc963);
      --glass-glow:0 12px 36px #40665828;--stream-bg:rgba(244,255,249,.95);--stream-ink:#17392c;
      --chat-bg:#f1faf3;--bubble:#e1f1e7;--bubble-border:#a9c5b4}
    :host([data-theme=sand]){--base:#f3e8d9;--surface:#fffaf0;--raised:#f3e6d4;--border:#d0ba9c;
      --fg:#392b21;--muted:#715946;--accent:#eccb9c;--ink:#462b17;--warn:#8f2940;
      --glass-panel:rgba(255,249,234,.86);--glass-edge:#7453384e;--glass-icon:linear-gradient(145deg,#fff7e9,#e7bd884f);
      --glass-glow:0 12px 36px #735b3d2c;--stream-bg:rgba(255,248,232,.95);--stream-ink:#3a281c;
      --chat-bg:#fcf4e7;--bubble:#f1e3cc;--bubble-border:#ccb391}
    :host(:is([data-theme=light],[data-theme=mint],[data-theme=sand])){--avatar-ring:40%;--avatar-fill:94%}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    header,footer,.drawer-bar,.settings,.grip,.empty button,.stage-bar button{pointer-events:auto}
    button,select{font:inherit;color:inherit;background:var(--raised);border:1px solid var(--border);
      border-radius:11px;padding:7px 12px;min-height:36px}
    button{cursor:pointer;white-space:nowrap;line-height:1.55;display:inline-flex;
      align-items:center;justify-content:center;gap:7px}
    button:hover:not(:disabled){border-color:var(--accent);filter:brightness(1.09)}
    button:focus-visible,select:focus-visible,.grip:focus-visible{outline:2px solid #6cc5ae;outline-offset:3px}
    button:disabled{opacity:.42;cursor:default}
    button[aria-pressed=true]:not([data-audio]),button[data-audio][aria-pressed=true]{color:var(--ink);background:var(--accent);border-color:var(--accent)}
    button[data-audio][aria-pressed=false]{color:var(--warn)}
     .vd-icon{display:inline-grid;place-items:center;flex:none;width:25px;height:25px;
      padding:3px;border-radius:8px;color:inherit;background:var(--glass-icon);border:1px solid var(--glass-edge);
      box-shadow:inset 0 1px 0 #ffffff35,0 2px 6px #171e3318}
    .vd-icon svg{display:block;width:100%;height:100%}
    button[aria-pressed=true] .vd-icon{background:linear-gradient(150deg,#ffffff85,#74a59031);border-color:#32675345}
    .icon:has(.vd-icon){padding:2px;min-width:29px}
    .button-text:empty{display:none}
    .icon{min-width:36px;padding:4px 8px;font-size:17px}
    .brand,.top-set,.footer-set,.drawer-actions{display:flex;align-items:center;gap:8px;min-width:0}
    .top{position:absolute;inset:0 0 auto;height:62px;padding:0 22px;background:var(--base);
      border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:10px}
    :host([data-tools]) .top{top:48px}
    .brand strong{font-size:15px;white-space:nowrap}
    .mark{display:grid;place-items:center;background:var(--accent);color:var(--ink);
      border-radius:11px;width:33px;height:33px;flex:none}
    .top-set{justify-content:flex-end}
    .workspace{position:absolute;inset:74px 16px var(--dock-reserve,76px);display:grid;direction:ltr;
      grid-template-columns:minmax(0,1fr);grid-template-areas:'stage';min-height:0}
    :host([data-tools]) .workspace{top:120px}
    .workspace[data-chat]{grid-template-columns:minmax(0,1fr) 12px var(--chat-width,364px);
      grid-template-areas:'stage chat-grip chat'}
    .workspace[data-people]{grid-template-columns:var(--people-width,320px) 12px minmax(0,1fr);
      grid-template-areas:'people people-grip stage'}
    .workspace[data-chat][data-people]{grid-template-columns:var(--people-width,320px) 12px minmax(0,1fr) 12px var(--chat-width,364px);
      grid-template-areas:'people people-grip stage chat-grip chat'}
    .stage{grid-area:stage;min-width:0;min-height:0;display:grid;grid-template-rows:40px minmax(0,1fr);
      direction:rtl;border:1px solid var(--border);border-radius:16px;overflow:hidden}
    .stage-bar,.drawer-bar{align-items:center;display:flex;justify-content:space-between;gap:8px;
      background:var(--surface);padding:0 11px 0 8px;min-width:0}
    .stage-bar{background:var(--raised);justify-content:flex-start}
    .stage-bar .stage-options{margin-inline-start:auto}
    .stage-bar .caption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:12px}
    .stage-bar strong,.drawer-bar strong{white-space:nowrap;font-size:13px;font-weight:700}
    .bare-close,.bare-close:hover:not(:disabled){min-height:29px;min-width:29px;padding:2px;
      background:transparent;border:0;box-shadow:none}
    .bare-close .vd-icon{background:transparent;border:0;box-shadow:none;padding:2px;width:21px;height:21px}
    .bare-close:hover .vd-icon{color:var(--muted)}
    .drawer-bar strong{border-inline-start:3px solid #72cdb2;padding-inline-start:8px}
    [data-drawer=chat]{grid-area:chat}
    [data-drawer=people]{grid-area:people}
    .drawer{direction:rtl;border:1px solid var(--border);border-radius:15px;overflow:hidden;
      min-width:0;min-height:0;display:grid;grid-template-rows:41px minmax(0,1fr)}
    .slot{min-width:0;min-height:0;position:relative}
    .custom-panel{min-height:0;min-width:0;background:var(--surface);pointer-events:auto;
      display:flex;flex-direction:column;direction:rtl;font-size:var(--panel-size,15px)}
    .chat-target,.roster-tools{min-height:37px;display:flex;align-items:center;justify-content:space-between;
      gap:6px;padding:3px 11px;border-bottom:1px solid var(--border)}
    .chat-target:has(select[hidden]){min-height:30px}
    .chat-target select{min-width:0;max-width:60%;padding:2px 6px;min-height:27px}
    .panel-link{border:0;background:transparent;color:var(--muted);font-size:11px;min-height:27px;padding:4px 5px}
    .message-zone{position:relative;display:flex;flex-direction:column;min-height:0;flex:1;
      background:color-mix(in srgb,var(--chat-bg,var(--surface)) 84%,transparent)}
    .messages,.people-list{overflow:auto;overscroll-behavior:contain;min-height:0;flex:1;padding:12px;
      scrollbar-width:thin;scrollbar-color:var(--border) transparent}
    .messages{overflow-anchor:none}
    .message-row{display:flex;align-items:flex-start;gap:6px;margin:0 0 9px;margin-inline-end:8%;width:fit-content;max-width:92%}
    .message-row.own{flex-direction:row-reverse;margin-inline:8% 0;margin-inline-start:auto}
    .message-row .avatar{margin-top:3px}
    .message{padding:7px 10px 8px;border:1px solid var(--bubble-border,var(--border));
      border-radius:14px 5px 14px 14px;background:var(--bubble,var(--raised));min-width:0;overflow-wrap:anywhere}
    .message-row.own .message{border-radius:5px 14px 14px 14px;background:var(--accent);color:var(--ink);border-color:transparent}
    .jump-latest{position:absolute;left:50%;bottom:9px;transform:translateX(-50%);z-index:1;
      background:var(--accent);color:var(--ink);border-color:var(--accent);box-shadow:0 5px 18px #131c3052;font-size:12px}
    .jump-latest .vd-icon{width:20px;height:20px;border-radius:6px}
    .message-meta{display:flex;justify-content:space-between;align-items:baseline;gap:15px;margin-bottom:2px;font-size:11px}
    .message-meta time{opacity:.72;font-size:10px; white-space:nowrap}
    .message-body{white-space:pre-wrap;line-height:1.75;text-align:start}
    .message-body a{color:inherit;text-decoration:underline;text-underline-offset:2px}
    .composer{margin:0;padding:9px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:7px;
      border-top:1px solid var(--border)}
    .composer textarea,.roster-tools input{font:inherit;background:var(--raised);color:var(--fg);
      resize:vertical;min-height:42px;width:100%;border:1px solid var(--border);border-radius:11px;padding:7px 9px}
    .composer textarea{max-height:105px}
    .composer textarea::placeholder,.roster-tools input::placeholder{color:var(--muted)}
    .composer button{background:var(--accent);color:var(--ink);border-color:var(--accent);min-height:42px}
    .chat-status,.roster-status{margin:0;color:var(--muted);font-size:11px;padding:0 10px 7px}
    .chat-status:empty,.roster-status:empty{display:none}
    .roster-tools{display:grid;grid-template-columns:minmax(0,1fr) auto;padding-block:6px}
    .roster-tools input{min-height:34px}
    .person{display:flex;align-items:center;gap:9px;min-height:44px;padding:4px 7px;
      border-bottom:1px solid var(--border)}
    .avatar{background:hsl(var(--initial-hue) 36% var(--avatar-fill,21%));border:1.6px solid hsl(var(--initial-hue) 73% var(--avatar-ring,66%));
      color:var(--fg);display:grid;place-items:center;width:29px;height:29px;border-radius:50%;
      font-size:12px;font-weight:720;flex:none;line-height:1}
    .person-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .group-name{font-size:11px;color:var(--muted);margin:8px 0 3px;padding-inline:5px}
    .panel-copy{color:var(--muted);font-size:12px;margin:6px}
    .empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;background:var(--surface);color:var(--muted);padding:16px}
    .grip{position:relative;cursor:col-resize;touch-action:none;user-select:none;border-radius:4px}
    .grip::after{content:'';position:absolute;left:5px;width:4px;top:calc(50% - 28px);height:56px;
      border-radius:9px;background:var(--border)}
    .grip:hover::after,.grip:focus-visible::after{background:#72cdb2}
    [data-grip=chat]{grid-area:chat-grip}
    [data-grip=people]{grid-area:people-grip}
    .dock{position:absolute;bottom:0;left:0;right:0;min-height:64px;display:flex;align-items:center;
      justify-content:center;gap:18px;padding:7px 12px;background:var(--base);border-top:1px solid var(--border)}
    .dock .footer-set + .footer-set:not([hidden]){border-inline-start:1px solid var(--border);padding-inline-start:13px}
    .count{color:inherit;opacity:.8;font-weight:700}
    .notice{position:absolute;bottom:70px;right:20px;max-width:min(360px,calc(100% - 40px));
      padding:8px 11px;background:var(--surface);border:1px solid var(--border);border-radius:10px}
    .settings{position:absolute;z-index:10;left:16px;top:68px;width:min(375px,calc(100% - 32px));padding:16px;
      max-height:calc(100% - 153px);overflow:auto;background:var(--surface);border:1px solid var(--border);
      border-radius:16px;box-shadow:0 12px 40px #06050c69}
    :host([data-tools]) .settings{top:114px;max-height:calc(100% - 195px)}
    .settings header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
    .settings h2{font-size:16px;margin:0}
    .settings fieldset{margin:0 0 12px;padding:8px;border:1px solid var(--glass-edge);border-radius:13px;
      min-inline-size:0;background:color-mix(in srgb,var(--raised) 53%,transparent)}
    .settings legend{margin-inline:4px;padding-inline:5px;font-size:12px;font-weight:650;color:var(--fg)}
    .pref-options{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:5px}
    .theme-options{grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}
    .theme-options :is([value=ocean],[value=plum],[value=mint],[value=sand]) + .pref-value::before{
      content:'';width:11px;height:11px;border-radius:50%;background:var(--swatch);flex:none;border:1px solid #fff9}
    [value=ocean] + .pref-value{--swatch:#2f779c}[value=plum] + .pref-value{--swatch:#a269b7}
    [value=mint] + .pref-value{--swatch:#51a780}[value=sand] + .pref-value{--swatch:#ba8b52}
    .pref-choice{position:relative;display:grid;place-items:center;cursor:pointer;min-width:0}
    .pref-choice input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
    .pref-choice span.pref-value{display:flex;min-height:38px;align-items:center;justify-content:center;gap:4px;
      text-align:center;border-radius:9px;border:1px solid transparent;width:100%;padding:4px 3px;color:var(--muted);
      font-size:12px;line-height:1.55}
    .pref-choice input:checked + .pref-value{background:var(--accent);color:var(--ink);border-color:var(--accent);font-weight:680}
    .pref-choice input:focus-visible + .pref-value{outline:2px solid #6cc5ae;outline-offset:1px}
    .pref-choice .vd-icon{width:21px;height:21px;border-radius:6px;padding:2px}
    .settings details{border-top:1px solid var(--border);padding-top:8px}
    .settings .actions button,.settings .mappings button{white-space:normal;text-align:center}
    .settings p{color:var(--muted);margin:7px 0}
    .bind-controls{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
    .settings summary{cursor:pointer;color:var(--muted)}
    .ring{position:absolute;outline:3px solid #72cdb2;box-shadow:0 0 0 3px var(--base);border-radius:5px}
    :host([data-compat]) .workspace{visibility:hidden}
    :host([data-fallback]) :is(.workspace,.dock){display:none}
    :host([data-fallback]) .top{width:max-content;height:auto;inset:auto auto 12px 12px;padding:5px;
      border:1px solid var(--border);border-radius:11px}
    :host([data-fallback]) :is(.brand,.top-set button:first-child){display:none}
    :host([data-fallback]) .settings{top:auto;bottom:60px}
    :host([data-fallback]) .notice{bottom:59px}
    @media(max-width:850px){
      .top{padding:0 12px}.workspace{inset-inline:9px}.dock{gap:7px}
      .dock .footer-set + .footer-set:not([hidden]){padding-inline-start:7px}
      .footer-set{gap:4px}.dock button{padding-inline:7px}}
    @media(max-width:760px){
      .top{height:53px;padding:0 8px;gap:4px}.top-set,.brand{gap:5px}
      .top-set button{padding-inline:7px}.brand strong{font-size:12px}.mark{width:26px;height:28px}
      .workspace{inset:61px 7px var(--dock-reserve,97px)}:host([data-tools]) .workspace{top:109px}
      .workspace:is([data-chat],[data-people]){grid-template-columns:minmax(0,1fr);
        grid-template-rows:minmax(115px,.83fr) minmax(145px,1fr);gap:8px}
      .workspace[data-chat]{grid-template-areas:'stage' 'chat'}
      .workspace[data-people]{grid-template-areas:'stage' 'people'}
      .workspace[data-chat][data-people]{grid-template-columns:minmax(0,.84fr) minmax(0,1.16fr);
        grid-template-areas:'stage stage' 'people chat'}
      .workspace > .grip{display:none}.stage{grid-template-rows:31px minmax(0,1fr)}
      .drawer{grid-template-rows:34px minmax(0,1fr)}
      .drawer:has(.roster-tools) .roster-tools{grid-template-columns:minmax(0,1fr)}
      
      .dock .vd-icon{width:20px;height:20px}
      .dock{min-height:88px;flex-wrap:wrap;gap:4px;padding-block:5px}
      .footer-set{flex-wrap:wrap;justify-content:center}
      .notice{bottom:92px}.settings{top:58px}}
    :host([data-effect=glass]) :is(.top,.drawer,.dock,.settings,.stage-bar,.notice){
      background:var(--glass-panel);border-color:var(--glass-edge);backdrop-filter:blur(19px) saturate(145%);
      box-shadow:var(--glass-glow),inset 0 1px 0 #ffffff18}
    :host([data-effect=glass]) :is(.drawer-bar,.custom-panel){background:transparent}
    :host([data-effect=glass]) .dock{inset-inline:clamp(7px,3vw,34px);bottom:6px;border:1px solid var(--glass-edge);
      border-radius:17px;min-height:58px}
    :host([data-effect=glass]) .settings{border-radius:20px}
    .stream-shell{position:absolute;inset:10px 13px 13px auto;width:min(365px,calc(100% - 26px));
      display:grid;grid-template-rows:minmax(0,1fr) auto;gap:7px;pointer-events:none;z-index:3;isolation:isolate}
    .stream{position:relative;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;
      gap:6px;overflow:hidden;padding:0 3px 4px;mask-image:linear-gradient(transparent,black 16%)}
    .stream-message{display:flex;align-items:flex-start;gap:5px;flex:none;max-width:100%;
      opacity:var(--fade-opacity,1);filter:blur(var(--fade-blur,0px))}
    .stream-message .avatar{margin-top:4px}
    .stream-bubble,.stream-composer{background:var(--stream-bg);color:var(--stream-ink);border:1px solid var(--glass-edge);
      border-radius:13px;box-shadow:0 4px 16px #151e304d;backdrop-filter:blur(16px) saturate(128%)}
    .stream-bubble{padding:5px 9px;font-size:clamp(11px,var(--panel-size,15px),16px);line-height:1.55;min-width:0}
    .stream-message bdi{display:block;font-size:.81em;font-weight:760;opacity:.86}
    .stream-message p{margin:1px 0;white-space:pre-wrap;overflow-wrap:anywhere;display:-webkit-box;
      -webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
    .stream-composer{pointer-events:auto}
    .stream-recipient{display:block;color:var(--stream-ink);font-size:10px;padding:5px 9px 0}
    .stream-composer .composer{border:0;padding:4px 6px 6px}
    .stream-composer textarea{background:color-mix(in srgb,var(--raised) 86%,var(--stream-bg));min-height:33px;padding:5px 8px}
    .stream-composer .composer button{min-height:33px;padding-block:4px}
    @media(max-width:760px){:host([data-effect=glass]) .dock{min-height:83px}
      .stream-shell{inset:5px 6px 5px auto;width:min(285px,calc(100% - 12px))}
      .stream-message .avatar{width:23px;height:23px;font-size:10px}}
    .cinema-controls{display:none}
    :host([data-cinema]) :is(.top,.dock,.stage-bar,.grip){display:none}
    :host([data-cinema]) .workspace{inset:0;gap:0;grid-template-columns:minmax(0,1fr);
      grid-template-rows:minmax(0,1fr);grid-template-areas:'stage'}
    :host([data-cinema]) .stage{grid-template-rows:minmax(0,1fr);border:0;border-radius:0}
    :host([data-cinema]) .cinema-controls{display:flex;position:absolute;inset:11px 12px auto;
      direction:ltr;align-items:flex-start;justify-content:space-between;pointer-events:none;z-index:6}
    .cinema-controls button,.workspace[data-cinema] [data-drawer=people]{
      background:var(--glass-panel);backdrop-filter:blur(20px) saturate(145%);
      border:1px solid var(--glass-edge);box-shadow:0 6px 21px #0810173b;pointer-events:auto}
    .cinema-controls button{min-height:33px;padding:4px 8px;direction:rtl}
    .cinema-controls .members-toggle{justify-content:flex-start;gap:6px;border-radius:11px}
    .cinema-count{display:inline-grid;place-items:center;min-width:24px;padding:0 5px;
      border-radius:7px;background:var(--raised);font-size:11px;line-height:1.55;color:var(--fg)}
    .cinema-controls .members-toggle [data-icon=expand] .vd-icon{border:0;background:transparent;
      box-shadow:none;width:19px;height:19px;padding:1px}
    .cinema-controls .members-toggle[aria-expanded=true] [data-icon=expand]{transform:rotate(180deg)}
    .cinema-controls .cinema-exit{min-width:34px;padding:4px}
    .cinema-controls .cinema-exit .vd-icon{border:0;background:none;box-shadow:none;width:22px;height:22px;padding:2px}
    .workspace[data-cinema] [data-drawer=people] .custom-panel{background:transparent}
    :host([data-cinema]) .stream-shell{inset:52px 12px 12px auto;width:min(320px,calc(100% - 24px))}
    :host([data-cinema]) .stream-composer{position:relative;border-radius:12px;
      background:color-mix(in srgb,var(--stream-bg) 78%,transparent);backdrop-filter:blur(17px) saturate(125%)}
    :host([data-cinema]) .stream-composer .composer{position:relative;display:block;padding:0}
    :host([data-cinema]) .stream-composer textarea{display:block;box-sizing:border-box;border:0;border-radius:11px;
      min-height:32px;max-height:62px;padding:5px 8px 5px 36px;background:transparent;font-size:12px;line-height:1.65}
    :host([data-cinema]) .stream-composer .composer button{position:absolute;left:4px;bottom:3px;display:grid;
      min-height:25px;width:25px;height:25px;border:0;padding:2px;border-radius:8px;
      background:color-mix(in srgb,var(--accent) 78%,transparent)}
    :host([data-cinema]) .stream-composer button .vd-icon{width:20px;height:20px;padding:2px;border:0;
      box-shadow:none;background:none}
    :host([data-cinema]) .stream-composer .send-label{display:none}
    :host([data-cinema]) .stream-recipient:not([data-private]){position:absolute;width:1px;height:1px;
      padding:0;overflow:hidden;clip-path:inset(50%)}
    :host([data-cinema]) .stream-recipient[data-private]{position:absolute;bottom:calc(100% + 3px);right:4px;
      background:var(--stream-bg);padding:2px 6px;border-radius:6px;max-width:95%;
      text-overflow:ellipsis;overflow:hidden;white-space:nowrap;pointer-events:none}
    :host([data-cinema]) .notice{bottom:51px;right:12px}
    @media(max-width:600px){
      :host([data-cinema]) .stream-shell{width:min(272px,67vw);right:8px;bottom:8px}
    }
    .room-side-tabs{display:flex;align-items:center;gap:4px;min-width:0}
    .room-side-tabs button{min-height:29px;font-size:12px;padding:3px 8px;gap:4px;border-radius:8px}
    .room-side-tabs button[aria-selected=true]{background:var(--accent);border-color:var(--accent);color:var(--ink)}
    .room-side-tabs .side-count{font-size:10px;opacity:.78}
    .captions-panel{display:grid;grid-template-rows:minmax(0,1fr) auto;min-height:0;
      pointer-events:auto;background:var(--surface);font-size:var(--panel-size,15px)}
    .captions-panel:has(header:not([hidden])){grid-template-rows:auto minmax(0,1fr) auto}
    .captions-panel header{display:flex;align-items:center;justify-content:space-between;gap:5px;
      padding:6px 9px;border-bottom:1px solid var(--border);font-size:11px;color:var(--muted)}
    .captions-history{overflow:auto;overscroll-behavior:contain;min-height:0;scrollbar-width:thin;padding:8px 11px 12px}
    .captions-history p{margin:0;line-height:1.75;overflow-wrap:anywhere}
    .captions-text p+p{margin-top:7px}
    .captions-text h3{margin:0 0 7px;color:var(--muted);font:600 11px/1.5 monospace;text-align:right}
    .captions-text section+section{padding-top:9px;border-top:1px solid var(--border);margin-top:10px}
    .captions-history .captions-question{border-inline-start:2px solid var(--accent);padding-inline-start:6px;font-weight:650}
    .captions-history .captions-draft{opacity:.75;margin-top:8px}
    .captions-jump{justify-self:center;margin:5px 0 7px;min-height:26px;padding:3px 9px;font-size:11px}
    :host([data-cinema]) .workspace[data-people]{grid-template-columns:var(--people-width,285px) minmax(0,1fr);
      grid-template-areas:'people stage';grid-template-rows:minmax(0,1fr)}
    .workspace[data-cinema] [data-drawer=people]{position:relative;inset:auto;width:auto;height:auto;
      margin:53px 8px 10px 10px;grid-template-rows:40px minmax(0,1fr)}
    .workspace[data-cinema] [data-drawer=people] .drawer-bar{display:flex}
    @media(max-width:600px){
      :host([data-cinema]) .workspace[data-people]{grid-template-columns:min(45vw,var(--people-width,285px)) minmax(0,1fr)}
      .room-side-tabs button{padding-inline:5px;font-size:11px}
      .captions-panel{font-size:13px}
    }
    @media(prefers-reduced-motion:no-preference){button{transition:filter .15s,background-color .15s,border-color .15s}}
  `;

  const option = (name,value,label,icon = '') => '<label class="pref-choice"><input type="radio" name="' +
    name + '" value="' + value + '"><span class="pref-value">' +
    (icon ? '<span data-icon="' + icon + '"></span>' : '') + label + '</span></label>';
  const choices = (title,items) => '<fieldset><legend>' + title + '</legend><div class="pref-options' +
    (items[0][0] === 'theme' ? ' theme-options' : '') + '">' +
    items.map(item => option(...item)).join('') + '</div></fieldset>';
  const markup = `
    <header class="top">
      <div class="brand"><span class="mark" data-icon="room" aria-hidden="true"></span><strong>کلاس وادامپ</strong></div>
      <div class="top-set"></div>
    </header>
    <main class="workspace" aria-label="چیدمان کلاس">
      <div class="cinema-controls">
        <button type="button" class="members-toggle" aria-expanded="false" aria-controls="vadamp-roster">
          <span data-icon="people"></span><span>پنل کلاس</span><strong class="cinema-count">—</strong><span data-icon="expand"></span>
        </button>
        <button type="button" class="cinema-exit" aria-label="خروج از تمام‌صفحه" title="خروج از تمام‌صفحه">
          <span data-icon="shrink"></span>
        </button>
      </div>
      <section class="stage" aria-label="ارائه">
        <div class="stage-bar"><strong>ارائه</strong><span class="caption" dir="auto"></span>
          <button type="button" class="panel-link stage-options" data-original="stage">گزینه‌های ارائه</button></div>
        <div class="slot" data-anchor="stage"><div class="empty" hidden>ارائه‌ای در این چیدمان فعال نیست.</div>
          <div class="stream-shell" hidden><div class="stream" aria-label="پیام‌های شناور" aria-live="off" hidden></div>
            <div class="stream-composer"><small class="stream-recipient"></small></div></div></div>
      </section>
      <div class="grip" data-grip="chat" role="separator" aria-label="تغییر عرض گفت‌وگو" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" tabindex="0" hidden></div>
        <section class="drawer" data-drawer="chat" aria-label="گفت‌وگو">
          <div class="drawer-bar"><strong>گفت‌وگو</strong><div class="drawer-actions"></div></div>
          <div class="slot custom-panel" data-anchor="chat">
            <div class="chat-target"><select aria-label="گفت‌وگوی فعال" hidden></select>
              <button type="button" class="panel-link" data-original="chat">گزینه‌های گفت‌وگو</button></div>
            <div class="message-zone"><div class="messages" role="log" aria-label="پیام‌های کلاس" aria-live="off" tabindex="0"></div>
              <button type="button" class="jump-latest" title="رفتن به آخرین پیام" hidden><span data-icon="down"></span><span class="jump-text">آخرین پیام</span></button></div>
            <div class="input-dock"><form class="composer"><textarea rows="1" aria-label="متن پیام" placeholder="پیامت را بنویس…"></textarea>
              <button type="submit" aria-label="ارسال پیام" disabled><span data-icon="send"></span><span class="send-label">ارسال</span></button></form>
            <p class="chat-status" role="status"></p></div>
          </div>
        </section>
        <div class="grip" data-grip="people" role="separator" aria-label="تغییر عرض اعضا" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" tabindex="0" hidden></div>
        <section class="drawer" data-drawer="people" id="vadamp-roster" aria-label="اعضا و متن جلسه">
          <div class="drawer-bar">
            <div class="room-side-tabs" role="tablist" aria-label="پنل سمت چپ">
              <button type="button" role="tab" id="vadana-roster-tab" aria-controls="vadana-roster-panel" aria-selected="true">اعضا <span class="side-count"></span></button>
              <button type="button" role="tab" id="vadana-text-tab" aria-controls="vadana-live-captions" aria-selected="false" tabindex="-1">متن جلسه</button>
            </div>
            <div class="drawer-actions"></div>
          </div>
          <div class="slot custom-panel" id="vadana-roster-panel" role="tabpanel" aria-labelledby="vadana-roster-tab" data-anchor="people">
            <div class="roster-tools"><input type="search" aria-label="جست‌وجوی اعضا" placeholder="جست‌وجوی نام">
              <button type="button" class="panel-link" data-original="people">گزینه‌های اعضا</button></div>
            <div class="people-list" aria-label="فهرست اعضا" tabindex="0"></div>
            <p class="roster-status" role="status"></p>
          </div>
          <section class="captions-panel" id="vadana-live-captions" role="tabpanel" aria-labelledby="vadana-text-tab" hidden>
            <header><span class="captions-notice" role="status">در حال بررسی متن جلسه…</span></header>
            <div class="captions-history" role="region" aria-label="متن جلسه بر اساس زمان" tabindex="0">
              <div class="captions-text"></div>
              <p class="captions-draft" dir="auto" hidden></p>
            </div>
            <button type="button" class="captions-jump" hidden>رفتن به آخرین متن</button>
          </section>
        </section>
    </main>
    <footer class="dock" aria-label="کنترل‌های کلاس">
      <div class="footer-set panels"></div><div class="footer-set controls"></div>
    </footer>
    <aside class="settings" aria-label="تنظیمات نما" hidden>
      <header><h2>تنظیمات نما</h2><button type="button" class="bare-close" data-settings-close aria-label="بستن تنظیمات"><span data-icon="close"></span></button></header>
      ${choices('رنگ‌بندی',[['theme','dark','تیره','moon'],['theme','light','روشن','sun'],['theme','ocean','آبی تیره'],['theme','plum','بنفش تیره'],['theme','mint','سبز روشن'],['theme','sand','کرم روشن']])}
      ${choices('سطح پنل‌ها',[['effect','glass','شیشه‌ای','glass'],['effect','solid','یکدست','solid']])}
      ${choices('نمای گفت‌وگو',[['chatView','panel','پنل کناری','chat'],['chatView','stream','شناور روی ارائه','stream']])}
      ${choices('اندازهٔ نوشته',[['textSize','13','کوچک'],['textSize','15','معمولی'],['textSize','17','بزرگ'],['textSize','19','خیلی بزرگ']])}
      <div class="bind-controls actions"></div>
      <details><summary>تنظیم دستی پنل‌ها و دکمه‌ها</summary>
        <p>نام بخش را انتخاب کن و روی همان بخش در کلاس بزن.</p>
        <div class="bind-controls mappings"></div><div class="bind-controls pick-actions"></div>
      </details>
      <p class="status" role="status"></p>
    </aside>
    <div class="notice" role="status" hidden></div><div class="ring" hidden></div>
  `;

  function create(host) {
    const shadow = host.attachShadow({mode:'open'});
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
    shadow.innerHTML = markup;
    for (const element of shadow.querySelectorAll('[data-icon]')) element.append(globalThis.VadampIcons.render(element.dataset.icon));
    const find = selector => shadow.querySelector(selector);
    return {
      shadow, find,
      top:find('.top-set'), workspace:find('.workspace'), dock:find('.dock'),
      panels:find('.panels'), controls:find('.controls'), settings:find('.settings'),
      settingsActions:find('.actions'), mappings:find('.mappings'),
      pickActions:find('.pick-actions'), ring:find('.ring'), status:find('.status'),
      grips:Object.fromEntries(['chat','people'].map(key => [key,find('[data-grip="'+key+'"]')])),
      anchors:Object.fromEntries(['stage','chat','people'].map(key => [key,find('[data-anchor="'+key+'"]')])),
      drawer:Object.fromEntries(['chat','people'].map(key => [key,find('[data-drawer="'+key+'"]')]))
    };
  }
  globalThis.VadampShell = {create};
})();
