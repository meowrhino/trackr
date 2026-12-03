/* ================================================
 * TRACKR — App core
 * Estado, navegación, modales compartidos,
 * modal de proyecto, facturas, export/import
 * Globales: App
 * Dependencias: colors.js, utils.js, lang.js, store.js,
 *               billing.js, tracking.js, facturas.js,
 *               toast.js
 *
 * Los módulos de vista (app.info.js, app.dash.js,
 * app.detail.js, app.calendar.js, app.config.js,
 * app.gastos.js) extienden App con Object.assign.
 * ================================================ */

const App = {

  /* ── Estado de la app ── */
  cv: 'info',         /* vista actual */
  cp: null,           /* proyecto en detalle */
  pf: 'externos',     /* filtro de proyectos */
  calY: null,         /* año del calendario */
  calM: null,         /* mes del calendario 0-11 */
  calView: 'week',   /* 'month' | 'week' */
  calWeekStart: null,  /* Date del lunes de la semana */
  infoPeriod: 'mes',  /* periodo del resumen Info: 'mes' | 'trim' | 'año' (solo actual) */
  _editPid: null,     /* ID del proyecto siendo editado (para preview facturación) */

  /* ══════════════════════════════════════════════
   *  INICIALIZACIÓN Y NAVEGACIÓN
   * ══════════════════════════════════════════════ */

  init() {
    if (!D.init()) D.create();
    /* Estadísticas de uso anónimas (qué pantallas y acciones se usan; nunca datos): apagadas
       hasta que la persona las marca (al crear cuenta o en Configuración). */
    this.applyStats();
    if (D._broken) setTimeout(() => Toast.show(t('msg.dataBroken'), 'error', 0, [{ label: t('btn.close'), fn: () => {} }]), 500);

    /* Aplicar tema e idioma guardados */
    this._applyPrefs();

    /* Cerrar modal con Escape / Enter para submit */
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.cmSoft();
      /* Enter guarda… salvo con el foco en un botón o enlace: ahí pulsa ESE (antes, Enter sobre «Cancelar» creaba el proyecto) */
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && !(e.target.closest && e.target.closest('button, a, summary')) && document.getElementById('mO').classList.contains('on')) {
        e.preventDefault();
        document.getElementById('mC').querySelector('.bt-p')?.click();
      }
    });

    /* Cerrar modal solo con click limpio en backdrop (no drag) */
    const mo = document.getElementById('mO');
    let mdTarget = null;
    mo.addEventListener('mousedown', e => { mdTarget = e.target; });
    mo.addEventListener('mouseup', e => {
      if (e.target === mo && mdTarget === mo) this.cmSoft();
      mdTarget = null;
    });
    /* Algo tecleado en el modal: cerrarlo sin querer (fuera, Escape, cerrar pestaña) lo perdería */
    const mc = document.getElementById('mC');
    mc.addEventListener('input', () => { this._mDirty = true; });
    mc.addEventListener('change', () => { this._mDirty = true; });
    window.addEventListener('beforeunload', e => {
      if (this._mDirty && mo.classList.contains('on')) { e.preventDefault(); e.returnValue = ''; return ''; }
    });

    /* A11y: la barra lateral (divs con onclick) navegable por teclado. */
    document.querySelectorAll('.sb-nav .ni').forEach(el => {
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });
    document.querySelector('.sb-nav')?.addEventListener('keydown', e => {
      const ni = e.target.closest && e.target.closest('.ni');
      if (ni && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ni.click(); }
    });

    /* Atrás/adelante: ir a la sección de esa dirección (un enlace «#» suelto no es ninguna: se ignora) */
    window.addEventListener('popstate', () => { this._navReplace = true; this._route(); this._navReplace = false; });

    this.enter();
    this._maybeWelcome();
    if (typeof Acc !== 'undefined') { Acc.detectLocked(); if (this.refreshAccountNav) this.refreshAccountNav(); }
    /* Cuenta recordada sin sesión: pantalla de "hola de nuevo" con el estado de esta copia */
    if (this._accWelcomeBack) this._accWelcomeBack();

    /* Otra pestaña guardó: adoptar sus datos. Sin esto, cada pestaña guarda SU copia en
       memoria entera y la última en guardar pisa a la otra sin avisar. Con un modal
       abierto no se repinta (se perdería lo tecleado); su guardado ya cae sobre lo nuevo. */
    window.addEventListener('storage', e => {
      if (e.key === 'trackr_acct' && typeof Acc !== 'undefined' && Acc.adoptMeta) { Acc.adoptMeta(); return; }
      if (e.key !== 'trackr_data' || !e.newValue || D._readOnly) return;
      try { D.d = JSON.parse(e.newValue); D.ensure(); } catch { return; }
      D.lastSaved = parseInt(localStorage.getItem('trackr_saved_at'), 10) || Date.now();
      this._renderSaved();
      if (!document.getElementById('mO').classList.contains('on')) { this._applyPrefs(); this.go(this.cv); }
    });

    /* Indicador "Guardado hace…" en el pie del sidebar */
    this._renderSaved();

    /* Cada minuto: reposicionar la línea "ahora" del calendario y refrescar el "Guardado hace…" */
    setInterval(() => { this._tickNow(); this._renderSaved(); }, 60000);
  },

  /** Formato relativo del último guardado (i18n) */
  _fmtSaved(ts) {
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 45) return t('saved.now');
    const min = Math.round(sec / 60);
    if (min < 60) return t('saved.mins', min);
    const h = Math.round(min / 60);
    if (h < 24) return t('saved.hours', h);
    return t('saved.days', Math.round(h / 24));
  },

  /** Pinta "Guardado hace…" en el pie del sidebar (con la fecha exacta en el title) */
  _renderSaved() {
    const el = document.getElementById('footSaved');
    if (!el) return;
    const ts = D.lastSaved;
    let txt, title = '';
    if (!ts) {
      /* Sin timestamp: distinguir usuario con datos previos (guardado en sesión
         anterior, hora desconocida) de uno realmente sin nada. */
      const hasData = D.d && ((D.d.projects || []).length || (D.d.clientes || []).length || (D.d.gastos || []).length);
      txt = t(hasData ? 'saved.unknown' : 'saved.never');
    } else {
      txt = this._fmtSaved(ts);
      try { title = new Date(ts).toLocaleString(typeof currentLocale === 'function' ? currentLocale() : 'es-ES'); } catch (e) { /* noop */ }
    }
    /* Punto (visible en móvil) + texto (visible en escritorio). */
    el.innerHTML = '<span class="sv-dot"></span><span class="sv-tx">' + esc(txt) + '</span>';
    if (title) el.title = title; else el.removeAttribute('title');
  },

  /** Tap en el indicador "Guardado": muestra la hora exacta (útil en móvil, sin hover). */
  _savedTap() {
    if (typeof Toast === 'undefined') return;
    const ts = D.lastSaved;
    if (!ts) {
      const hasData = D.d && ((D.d.projects || []).length || (D.d.clientes || []).length || (D.d.gastos || []).length);
      Toast.info(t(hasData ? 'saved.unknown' : 'saved.never'));
      return;
    }
    let exact = '';
    try { exact = new Date(ts).toLocaleString(typeof currentLocale === 'function' ? currentLocale() : 'es-ES'); } catch (e) { /* noop */ }
    Toast.info(this._fmtSaved(ts) + (exact ? ' · ' + exact : ''));
  },

  /** Aplica tema e idioma guardados en settings (con fallbacks legacy tema/idioma) */
  _applyPrefs() {
    applyTheme(D.d.settings.theme || D.d.settings.tema || 'oscuro');
    setLang(D.d.settings.lang || D.d.settings.idioma || 'es');
  },

  /** Reposiciona la línea horizontal "ahora" si el calendario está visible */
  _tickNow() {
    const el = document.querySelector('.cal-now-line');
    if (!el) return;
    const startHour = (D.d.settings && D.d.settings.calStartHour) || 0;
    const slotH = 60;
    const n = new Date();
    const mins = n.getHours() * 60 + n.getMinutes();
    el.style.top = (((mins - startHour * 60 + 24 * 60) % (24 * 60)) / 60 * slotH) + 'px';
  },

  enter() {
    /* La primera dirección sustituye a la de entrada (sin #): así «atrás» desde aquí sale de la app */
    this._navReplace = true;
    if (!this._route()) this.go('info');
    this._navReplace = false;
  },

  /* ── Direcciones por sección (#dineros/fiscal, #proyecto/<id>…): recargar te deja donde
     estabas, atrás/adelante del navegador funcionan y se puede guardar o abrir en otra pestaña ── */
  ROUTES: { info: 'info', dash: 'proyectos', cal: 'calendario', gas: 'dineros', cli: 'clientes', fac: 'facturas', bud: 'presupuestos', cfg: 'configuracion', guide: 'guia', det: 'proyecto' },
  DIN_TABS: { ing: 'ingresos', gas: 'gastos', fis: 'fiscal' },
  _hashFor(v) {
    if (v === 'det') return this.cp ? '#proyecto/' + encodeURIComponent(this.cp) : '#proyectos';
    if (v === 'gas') return '#dineros/' + this.DIN_TABS[this.dinTab()];
    return this.ROUTES[v] ? '#' + this.ROUTES[v] : '';
  },
  /** '#dineros/fiscal' → { v: 'gas', tab: 'fis' }; null si no es una dirección de la app */
  _parseHash(h) {
    const [slug, arg] = String(h || '').replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return ''; } });
    const v = Object.keys(this.ROUTES).find(k => this.ROUTES[k] === slug);
    if (!v) return null;
    if (v === 'det') return /^[A-Za-z0-9_-]+$/.test(arg || '') ? { v, d: arg } : { v: 'dash' };
    if (v === 'gas') return { v, tab: Object.keys(this.DIN_TABS).find(k => this.DIN_TABS[k] === arg) };
    return { v };
  },
  /** Va a la sección de la dirección actual; false si no hay ninguna válida */
  _route() {
    const r = this._parseHash(location.hash);
    if (!r) return false;
    if (r.tab) this._dt = r.tab;
    this.go(r.v, r.d);
    return true;
  },
  _syncHash(v) {
    const h = this._hashFor(v);
    if (!h || location.hash === h) return;
    try { history[this._navReplace ? 'replaceState' : 'pushState'](null, '', h); } catch (e) { /* file:// o sandbox: sin direcciones */ }
  },

  /** Muestra modal de bienvenida solo en la primera visita (sin datos previos) */
  _maybeWelcome() {
    if (localStorage.getItem('trackr_welcomed') === '1') return;
    if (D.d.projects.length > 0) { localStorage.setItem('trackr_welcomed', '1'); return; }
    this.om(`<div class="mt">${t('welcome.title')}</div>`
      + `<p style="line-height:1.55;color:var(--t1);margin-bottom:.75rem">${t('welcome.claim')}</p>`
      + `<ul style="line-height:1.55;color:var(--t2);margin:0 0 1rem 1.1rem;padding:0;font-size:.9rem">`
      +   `<li style="margin-bottom:.35rem">${t('welcome.bullet1')}</li>`
      +   `<li style="margin-bottom:.35rem">${t('welcome.bullet2')}</li>`
      +   `<li>${t('welcome.bullet3')}</li>`
      + `</ul>`
      + `<div class="ma" style="gap:.5rem">`
      +   `<button class="bt" onclick="App._welcomeGuide()">${t('welcome.seeGuide')}</button>`
      +   `<button class="bt bt-p" onclick="App._welcomeDone()">${t('welcome.start')}</button>`
      + `</div>`);
    T.ev('action', 'welcome_show');
  },

  _welcomeDone() {
    localStorage.setItem('trackr_welcomed', '1');
    T.ev('action', 'welcome_dismiss', 'start');
    this.cm();
  },

  _welcomeGuide() {
    localStorage.setItem('trackr_welcomed', '1');
    T.ev('action', 'welcome_dismiss', 'guide');
    this.cm();
    this.go('guide');
  },

  /** Navega a una vista */
  go(v, d) {
    /* 'jrn' ya no es vista: es Proyectos en modo tablero (alias para enlaces viejos) */
    if (v === 'jrn') { this.sm('board', true); v = 'dash'; }
    T.ev('nav', 'view', v);
    this.cv = v;
    if (this.refreshAccountNav) this.refreshAccountNav();

    /* Toggle clases .on en vistas y nav */
    document.querySelectorAll('.vw').forEach(el => el.classList.remove('on'));
    document.querySelectorAll('.ni').forEach(el => el.classList.remove('on'));

    const viewMap = {
      info: 'vInfo', dash: 'vDash', cal: 'vCal',
      gas: 'vGas', cli: 'vCli', fac: 'vFac', bud: 'vBud', cfg: 'vCfg', guide: 'vGuide', det: 'vDet'
    };
    const viewEl = document.getElementById(viewMap[v]);
    if (viewEl) viewEl.classList.add('on');
    const navEl = document.querySelector(`.ni[data-v="${v}"]`);
    if (navEl) navEl.classList.add('on');

    /* Renderizar vista */
    if (v === 'info') this.rInfo();
    else if (v === 'dash') this.rDash();
    else if (v === 'cal') this.rCal();
    else if (v === 'gas') this.rGas();
    else if (v === 'cli') this.rCli();
    else if (v === 'fac') this.rFac();
    else if (v === 'bud') this.rBud();
    else if (v === 'cfg') this.rCfg();
    else if (v === 'guide') this.rGuide();
    else if (v === 'det') this.rDet(d);

    if (this.cv === v) this._syncHash(v);   /* si rDet redirigió a Proyectos, esa ya puso su dirección */
    if (viewEl) this._linkLabels(viewEl);
    this._exampleBanner();
    if (this.timerRender) this.timerRender();
  },

  /* ── Cuenta de ejemplo: banda arriba mientras se mira, con salida clara ── */
  EXAMPLE_NAMES: { marina_traductora: 'Marina', ana_musica: 'Ana', dani_formador: 'Dani' },
  _exampleName() { try { return localStorage.getItem('trackr_example') || ''; } catch (e) { return ''; } },
  _exampleBanner() {
    const el = document.getElementById('exampleBanner'); if (!el) return;
    const name = this._exampleName();
    if (!name || !D.ps().length) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = '';
    el.innerHTML = `<span class="pwa-ico">👀</span><span class="pwa-txt">${t('ex.banner', this.EXAMPLE_NAMES[name] || name)}</span>`
      + `<button class="bt bt-p bt-s" onclick="App.exampleStart()">${t('ex.start')}</button>`
      + `<button class="pwa-x" onclick="App.exampleKeep()" title="${t('ex.keep')}" aria-label="${t('ex.keep')}">&times;</button>`;
  },
  /** Vacía el ejemplo y deja la app lista para los datos propios (sin volver a mostrar la bienvenida) */
  exampleStart() {
    T.ev('action', 'example_start_own');
    try { localStorage.removeItem('trackr_data'); localStorage.removeItem('trackr_example'); localStorage.removeItem('trackr_timer'); localStorage.setItem('trackr_welcomed', '1'); } catch (e) { /* noop */ }
    location.reload();
  },
  exampleKeep() {
    try { localStorage.removeItem('trackr_example'); } catch (e) { /* noop */ }
    this._exampleBanner();
  },


  /* ══════════════════════════════════════════════
   *  MODALES COMPARTIDOS
   * ══════════════════════════════════════════════ */

  om(h) {
    this._mDirty = false;
    const mc = document.getElementById('mC'), mo = document.getElementById('mO');
    /* Quién tenía el foco, para devolvérselo al cerrar (solo al abrir, no al cambiar de ventana) */
    if (!mo.classList.contains('on')) this._mFocus = document.activeElement;
    mc.innerHTML = h;
    this._linkLabels(mc);
    /* Lector de pantalla: es un diálogo, y se llama como su título */
    const tt = mc.querySelector('.mt');
    if (tt) { tt.id = 'mT'; mc.setAttribute('aria-labelledby', 'mT'); } else mc.removeAttribute('aria-labelledby');
    mo.classList.add('on');
    /* El foco entra en la ventana (sin abrir el teclado del móvil: va a la ventana, no a un campo) */
    try { mc.focus({ preventScroll: true }); } catch (e) { /* noop */ }
  },

  /** A11y: asocia cada <label> de un .fg con su control (for/id) si no lo está, para lectores de pantalla. */
  _fldSeq: 0,
  _linkLabels(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('.fg > label').forEach(label => {
      if (label.htmlFor || label.querySelector('input,select,textarea')) return; // ya asociado o input anidado
      const ctrl = label.nextElementSibling;
      if (ctrl && /^(INPUT|SELECT|TEXTAREA)$/.test(ctrl.tagName) && ctrl.type !== 'hidden') {
        if (!ctrl.id) ctrl.id = 'fld-' + (++this._fldSeq);
        label.htmlFor = ctrl.id;
      }
    });
  },
  /** Cierre "sin querer" (click fuera, Escape): si hay algo tecleado, pregunta antes de tirarlo. */
  cmSoft() {
    if (!document.getElementById('mO').classList.contains('on')) return;
    if (this._mDirty && !this._accChoose && !confirm(t('msg.discardModal'))) return;
    this.cm();
  },
  cm() {
    /* Conflicto local/nube pendiente (app.account-ui.js): no se cierra sin elegir */
    if (this._accChoose) return;
    /* Si venimos del flujo facModal→clModal, volver a facModal en lugar de cerrar */
    if (this._facReturn) {
      const r = this._facReturn;
      this._facReturn = null;
      this.facModal(r.pid);
      this._mDirty = r.dirty;
      return;
    }
    /* Si venimos del flujo pModal→clModal, volver a pModal preservando estado */
    if (this._projReturn) {
      const r = this._projReturn;
      this._projReturn = null;
      this.pModal(r.eid || undefined);
      this._mDirty = r.dirty;
      return;
    }
    document.getElementById('mO').classList.remove('on');
    try { if (this._mFocus && document.contains(this._mFocus)) this._mFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    this._mFocus = null;
    this._mDirty = false;
    this._editPid = null;
    this._accInModal = false;
  },
  selT(el) { this._mDirty = true; el.parentElement.querySelectorAll('.to').forEach(o => o.classList.remove('on')); el.classList.add('on'); },




  /* ══════════════════════════════════════════════
   *  EXPORT / IMPORT
   * ══════════════════════════════════════════════ */

  /* Exportar: modal con la copia JSON de siempre + los libros registro AEAT (TODO/23) */
  exp() {
    const now = new Date();
    const years = [];
    for (let yy = now.getFullYear() + 1; yy >= now.getFullYear() - 5; yy--) years.push(yy);
    const defQ = Math.floor(now.getMonth() / 3);
    this.om(`<div class="mt">${t('exp.title')}</div>`
      + `<div class="fg"><button class="bt bt-p" style="width:100%" onclick="App.expJson()">${t('exp.jsonBtn')}</button>`
      + `<p class="small" style="color:var(--t3);margin-top:.4rem">${t('exp.jsonDesc')}</p></div>`
      + `<div class="fg" style="margin-top:1rem;border-top:1px solid var(--b1);padding-top:.9rem"><label>${t('exp.librosTitle')}</label>`
      + `<p class="small" style="color:var(--t3);margin:.2rem 0 .6rem">${t('exp.librosDesc')}</p>`
      + `<div class="fr"><div class="fg"><label>${t('exp.year')}</label><select id="expY">${years.map(yy => `<option value="${yy}" ${yy === now.getFullYear() ? 'selected' : ''}>${yy}</option>`).join('')}</select></div>`
      + `<div class="fg"><label>${t('exp.upTo')}</label><select id="expQ">${[0, 1, 2, 3].map(qq => `<option value="${qq}" ${qq === defQ ? 'selected' : ''}>${qq === 3 ? t('exp.fullYear') : (qq + 1) + 'T'}</option>`).join('')}</select></div></div>`
      + `<button class="bt" style="width:100%" onclick="App.expLibros()">${t('exp.librosBtn')}</button></div>`
      + `<div class="ma"><button class="bt" onclick="App.cm()">${t('btn.cancel')}</button></div>`);
  },

  expJson() {
    T.ev('action', 'export');
    const now = new Date();
    const ts = `${localDateStr(now)}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
    downloadFile(new Blob([JSON.stringify(D.d, null, 2)], { type: 'application/json' }), `trackr_backup_${ts}.json`);
    try { localStorage.setItem('trackr_last_export', String(Date.now())); } catch (e) { /* noop */ }
    this.cm();
    if (this.cv === 'info') this.rInfo();
  },

  expLibros() {
    if (typeof LR === 'undefined') return;
    const y = +document.getElementById('expY').value;
    const q = +document.getElementById('expQ').value;
    const r = LR.download(y, q);
    if (!r.ok) {
      Toast.error(r.error === 'sin_nif' ? t('exp.needNif') : t('exp.noData'));
      return;
    }
    this.cm();
    Toast.ok(t('exp.librosDone', r.filas.exp, r.filas.rec));
    if (r.avisos.length) setTimeout(() => Toast.warn(r.avisos[0] + (r.avisos.length > 1 ? ` (+${r.avisos.length - 1})` : '')), 2400);
  },

  imp(ev) {
    const f = ev.target.files[0]; if (!f) return;
    /* Validar tamaño (máx 5MB) */
    if (f.size > MAX_IMPORT_BYTES) {
      Toast.error(t('msg.fileTooLarge', (f.size / 1024 / 1024).toFixed(1)));
      ev.target.value = '';
      return;
    }
    const r = new FileReader();
    r.onload = e => {
      try {
        const d = JSON.parse(e.target.result);
        if (!d.projects || !Array.isArray(d.projects)) { Toast.error(t('msg.invalidJsonProjects')); return; }
        for (const p of d.projects) {
          if (!p.id || !p.nombre) { Toast.error(t('msg.invalidJsonProjectId')); return; }
          if (p.horas && !Array.isArray(p.horas)) { Toast.error(t('msg.invalidJsonHoras')); return; }
        }
        if (d.clientes && !Array.isArray(d.clientes)) { Toast.error(t('msg.invalidJsonClientes')); return; }
        if (d.gastos && !Array.isArray(d.gastos)) { Toast.error(t('msg.invalidJsonGastos')); return; }
        if (badIds(d).length) { Toast.error(t('msg.invalidJsonIds')); return; }
        if (!d.settings) d.settings = { defaultIva: 21, defaultIrpf: 15 };
        /* Importar SUSTITUYE todo: si hay datos, enseñar qué cambia y pedir confirmación */
        const cur = (D.d.projects || []).length + (D.d.gastos || []).length + (D.d.clientes || []).length;
        if (!cur) return this._impGo(d, false);
        this._impData = d;
        this.om(`<div class="mt">${t('nav.import')}</div>`
          + `<p class="small" style="color:var(--t2)">${t('msg.importConfirm', D.d.projects.length, d.projects.length)}</p>`
          + this._importDiff(D.d, d)
          + `<div class="ma"><button class="bt" onclick="App.cm()">${t('btn.cancel')}</button><button class="bt bt-p" onclick="App._impGo()">${t('nav.import')}</button></div>`);
      } catch (err) { Toast.error(t('msg.importError') + err.message); }
    };
    r.readAsText(f); ev.target.value = '';
  },

  /** Sustituye los datos por los importados (antes, copia en Copias de seguridad si había algo). */
  _impGo(d = this._impData, snap = true) {
    this._impData = null;
    try {
      /* Sin copia previa no se sustituye nada (almacenamiento lleno): importar no se puede deshacer de otra forma */
      if (snap && typeof H !== 'undefined' && H.snapshot && !H.snapshot()) { Toast.error(t('msg.noBackup')); return; }
      D.load(d); T.ev('action', 'import');
      this._applyPrefs();
      document.getElementById('mO').classList.remove('on');
      Toast.ok(t('msg.importSuccess'));
      this.go(this.cv);
    } catch (err) { Toast.error(t('msg.importError') + err.message); }
  },

  /** Qué cambia al importar, como HTML: un desplegable por lista (proyectos, clientes, gastos,
   *  facturas y, aparte, presupuestos) con lo que entra, lo que sale y lo que cambia y en qué. */
  _importDiff(a, b) {
    const hrs = (p) => Math.round((p.horas || []).reduce((x, h) => x + (h.cantidad || 0), 0) * 100) / 100;
    const sgn = (n) => (n > 0 ? '+' : '') + n;
    const cname = (d, id) => ((d.clientes || []).find(c => c.id === id) || {}).nombre || '';
    /* Facturas = proyectos con número; presupuestos = su lista. Clave: número/año; _n solo se enseña */
    const facs = (d) => (d.projects || []).filter(p => p.facturacion?.facturaNum).map(p => ({
      id: `${p.facturacion.facturaNum}/${yearShort(p.facturacion.facturaFecha || todayStr())}`, _n: p.nombre,
      fecha: p.facturacion.facturaFecha, total: p.facturacion.totalFactura, pagado: p.facturacion.pagado }));
    const buds = (d) => (d.presupuestos || []).map(x => ({ id: `${x.num}/${yearShort(x.fecha)}`, _n: cname(d, x.clienteId), clienteId: x.clienteId,
      fecha: x.fecha, total: x.total, estado: x.estado, lineas: x.lineas, descripcion: x.descripcion }));
    const lists = [
      [t('imp.diff.projects'), a.projects, b.projects],
      [t('imp.diff.clients'), a.clientes, b.clientes],
      [t('imp.diff.expenses'), a.gastos, b.gastos],
      [t('imp.diff.invoices'), facs(a), facs(b), true],
      /* Un save viejo sin la lista los recrea al cargar (store.js): no decir que desaparecen */
      ...(Array.isArray(b.presupuestos) ? [[t('imp.diff.budgets'), buds(a), buds(b), true]] : [])
    ];
    const field = (k) => { const l = t('imp.f.' + k); return l === esc('imp.f.' + k) ? esc(k) : l; };
    const label = (x, num) => num ? `${esc(x.id)}${x._n ? ' · ' + esc(x._n) : ''}` : esc(x.nombre || x.id);
    const diffKeys = (o, x) => [...new Set([...Object.keys(o), ...Object.keys(x)])].filter(k => k[0] !== '_' && JSON.stringify(o[k]) !== JSON.stringify(x[k]));
    /* Facturas ya emitidas que el archivo cambia o quita: en rojo y arriba, fuera de los desplegables */
    const facLbl = { num: t('field.invoiceNum'), fecha: t('field.date'), baseImponible: t('billing.base'), iva: 'IVA %', irpf: 'IRPF %', totalFactura: t('billing.total'), anulada: t('fac.st.void') };
    const facVal = (k, v) => (k === 'baseImponible' || k === 'totalFactura' ? fmtMoney(v) : k === 'fecha' ? fmtDate(v) : k === 'anulada' ? t(v ? 'btn.yes' : 'btn.no') : esc(v));
    const facCh = B.facturasCambiadas(a, b);
    let html = !facCh.length ? '' : `<div class="acc-warn" role="alert" style="margin-top:.6rem;border-color:var(--bad);color:var(--bad);font-size:.82rem;line-height:1.45"><strong>&#9888; ${t('imp.diff.invWarn')}</strong>`
      + `<ul style="margin:.35rem 0 0 1rem;padding:0">${facCh.map(x => `<li>${esc(x.num)} · ${esc(x.nombre)}: `
        + (x.gone ? t('imp.diff.invGone') : x.cambios.map(c => `${facLbl[c.campo]} ${facVal(c.campo, c.antes)} → ${facVal(c.campo, c.despues)}`).join(', ')) + `</li>`).join('')}</ul></div>`;
    for (const [title, xa, xb, num] of lists) {
      const A = new Map((xa || []).map(x => [x.id, x])), Bm = new Map((xb || []).map(x => [x.id, x]));
      const add = [...Bm.values()].filter(x => !A.has(x.id));
      const del = [...A.values()].filter(x => !Bm.has(x.id));
      const chg = [...Bm.values()].filter(x => A.has(x.id) && diffKeys(A.get(x.id), x).length);
      if (!add.length && !del.length && !chg.length) continue;
      const parts = [];
      if (add.length) parts.push(t('imp.diff.add', add.length));
      if (del.length) parts.push(t('imp.diff.del', del.length));
      if (chg.length) parts.push(t('imp.diff.chg', chg.length));
      const li = [
        ...add.map(x => `<li><span style="color:var(--ok)">+</span> ${label(x, num)}</li>`),
        ...del.map(x => `<li><span style="color:var(--bad)">−</span> ${label(x, num)}</li>`),
        ...chg.map(x => {
          const o = A.get(x.id);
          const what = diffKeys(o, x).map(k => k === 'horas' && hrs(x) !== hrs(o) ? `${field(k)} (${sgn(Math.round((hrs(x) - hrs(o)) * 100) / 100)} h)` : field(k));
          return `<li>~ ${label(x, num)}: <span style="color:var(--t3)">${what.join(', ')}</span></li>`;
        })
      ];
      html += `<details class="fg" style="margin-top:.5rem"><summary style="cursor:pointer"><strong>${title}</strong> · ${parts.join(' · ')}</summary>`
        + `<ul class="small" style="margin:.4rem 0 0 .9rem;padding:0;list-style:none">${li.join('')}</ul></details>`;
    }
    const dh = Math.round(((b.projects || []).reduce((s, p) => s + hrs(p), 0) - (a.projects || []).reduce((s, p) => s + hrs(p), 0)) * 100) / 100;
    if (dh) html += `<p class="small" style="margin-top:.5rem">${t('imp.diff.hours', sgn(dh))}</p>`;
    /* Configuración: qué ajustes cambian (el IVA por defecto de 21 a 10 no salía en ningún sitio) */
    const sk = diffKeys(a.settings || {}, b.settings || {}).filter(k => !['verifactu', 'gestorGrant', 'gestorCode'].includes(k));
    if (sk.length) html += `<p class="small" style="margin-top:.5rem"><strong>${t('nav.config')}</strong>: <span style="color:var(--t3)">${sk.map(esc).join(', ')}</span></p>`;
    return html || `<p class="small" style="margin-top:.5rem">${t('imp.diff.same')}</p>`;
  },

  /** Enciende o apaga el envío de estadísticas según settings.compartirUso. Desmarcado por defecto
   *  (opt-in): solo se envía si la persona lo ha marcado. */
  applyStats() {
    const on = D.d?.settings?.compartirUso === true && typeof Acc !== 'undefined' && Acc.apiBase;
    T.init(on ? Acc.apiBase() + '/v1/usage' : null);
  },
  setStats(on) {
    D.d.settings.compartirUso = !!on;
    D.save();
    this.applyStats();
    Toast.ok(t(on ? 'stats.on' : 'stats.off'));
  },

  resetData() {
    if (!confirm(t('msg.resetConfirm'))) return;
    /* Primero una copia descargada (la red de seguridad ya no se queda aquí); luego fuera
       todo lo de este navegador: datos, copias de seguridad y la cuenta recordada. La nube no se toca. */
    if ((D.d.projects || []).length || (D.d.gastos || []).length) this.expJson(); /* descarga directa (exp() solo abre el modal) */
    /* trackr_data_broken se queda: son datos ilegibles apartados para recuperarlos */
    ['trackr_data', 'trackr_example', 'trackr_history', 'trackr_saved_at', 'trackr_last_export', 'trackr_acct', 'trackr_timer']
      .forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* */ } });
    try { sessionStorage.removeItem('trackr_token'); } catch (e) { /* */ }
    setTimeout(() => location.reload(), 300); /* deja arrancar la descarga */
  },

  logoutModal() {
    this.om(`<div class="mt">${t('msg.logoutTitle')}</div>`
      + `<p style="font-size:.88rem;color:var(--t2);line-height:1.5;margin-bottom:1rem">${t('msg.logoutBody')}</p>`
      + `<div style="display:flex;gap:.5rem;margin-bottom:.5rem">`
      + `<button class="bt" onclick="App.exp()" style="flex:1">${t('nav.export')} JSON</button>`
      + `</div>`
      + `<div class="ma"><button class="bt" onclick="App.cm()">${t('btn.cancel')}</button><button class="bt bt-d" onclick="App.resetData()">${t('msg.clearBtn')}</button></div>`);
  },

  /* ══════════════════════════════════════════════
   *  CARGAR EJEMPLOS
   * ══════════════════════════════════════════════ */

  async loadExample(name) {
    try {
      const res = await fetch(`examples/${name}.json`);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      D.load(data);
      try { localStorage.setItem('trackr_example', name); } catch (e) { /* noop */ }
      this._applyPrefs();
      Toast.ok(t('msg.exampleLoaded'));
      this.go('info');
    } catch (err) {
      Toast.error(t('msg.importError') + err.message);
    }
  }
};

/* ── Arranque ── */
document.addEventListener('DOMContentLoaded', () => {
  App.init();
  if (typeof H !== 'undefined') H.maybeAutoSnapshot();
  /* Con datos dentro, pedir al navegador que no los borre por su cuenta (Safari vacía el
     almacenamiento de una web sin instalar tras 7 días sin abrirla). */
  try { if ((D.d.projects || []).length && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* noop */ }
});

/* ── Tooltip flotante para segmentos de barras ── */
(function(){
  const tip = document.createElement('div');
  tip.id = 'barTip';
  document.body.appendChild(tip);
  document.addEventListener('pointerenter', e => {
    if (!(e.target instanceof Element)) return;
    const seg = e.target.closest('.pbar-seg[data-tip]');
    if (!seg) return;
    tip.textContent = seg.getAttribute('data-tip');
    const r = seg.getBoundingClientRect();
    tip.style.opacity = '1';
    tip.style.left = (r.left + r.width / 2) + 'px';
    tip.style.top = (r.top - 8) + 'px';
    tip.style.transform = 'translate(-50%,-100%)';
  }, true);
  document.addEventListener('pointerleave', e => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('.pbar-seg[data-tip]')) tip.style.opacity = '0';
  }, true);
})();
