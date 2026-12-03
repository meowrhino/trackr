/* ================================================
 * TRACKR — App: Vista Dinero (ex-Gastos)
 * Ingresos, gastos, resumen financiero, trimestral
 * Globales: extiende App
 * Dependencias: app.js, utils.js, store.js, billing.js, fiscal.js, lang.js
 * ================================================ */

Object.assign(App, {

  dinY: new Date().getFullYear(),
  dinM: new Date().getMonth(),
  dinPeriod: 'mes',

  /** Primera vez en Dineros: si hoy no hay nada y antes sí, abrir en el último mes con
   *  datos. En los primeros días de un trimestre el 303 salía a cero y parecía «no declarado». */
  _dinStart() {
    if (this._dinStarted) return;
    this._dinStarted = true;
    const hoy = todayStr(); let last = '';
    const touch = f => { if (f && f <= hoy && f > last) last = f; };
    D.ps().forEach(p => { touch(p.facturacion?.facturaFecha); (p.facturacion?.cobros || []).forEach(c => touch(c.fecha)); });
    D.gs().forEach(g => (g.entradas || []).forEach(e => touch(e.fecha)));
    if (last && last.slice(0, 7) < hoy.slice(0, 7)) { this.dinY = +last.slice(0, 4); this.dinM = +last.slice(5, 7) - 1; }
  },

  _buildBarSegments(segs, total) {
    if (total <= 0) return '';
    return segs.map(seg => {
      const pct = (seg.total / total * 100).toFixed(1);
      return `<div class="pbar-seg" style="width:${pct}%;background:${seg.color}" data-tip="${esc(seg.nombre)}: ${fmtMoney(seg.total)}"></div>`;
    }).join('');
  },

  _segsColor(segs, fallback = 'var(--ok)') {
    if (segs.length === 1) return segs[0].color;
    if (segs.length > 1) return colorBlendOklab(segs.map(s => ({ color: s.color, weight: s.total })));
    return fallback;
  },

  /** «base + IVA» bajo el total de un gasto; nada si no hay IVA (o es un gasto antiguo sin base) */
  _gasBaseIva(entries) {
    const base = entries.reduce((s, e) => s + (e.base || 0), 0), iva = entries.reduce((s, e) => s + (e.iva || 0), 0);
    return base > 0 && iva > 0 ? `<span class="gas-iva">${fmtMoney(base)} + ${fmtMoney(iva)} ${t('din.vatReturn')}</span>` : '';
  },

  /** Filas del resumen (Dineros e Info): facturado, gastos, retenido, 130 y neto */
  _finRows(s) {
    const maxBar = Math.max(s.facturado, s.sinFactura, s.gastosTotal, 1);
    const w = v => (Math.max(0, v) / maxBar * 100).toFixed(1);
    /* Resta en gris; negativo (un mes que rebaja el 130) sale como «+» */
    const grey = (label, v, tip) => `<div class="fin-row"${tip ? ` title="${esc(tip)}"` : ''}>`
      + `<span class="fin-label">${label}</span>`
      + `<div class="fin-bar"><div class="pbar"><div class="pbar-fill" style="width:${w(v)}%;background:var(--t3);opacity:.5"></div></div></div>`
      + `<span class="fin-value" style="color:var(--t3)">${v < 0 ? '+' : '-'}${fmtMoney(Math.abs(v))}</span></div>`;
    const c = s.c130;
    const tip130 = s.type === 'año' ? t('din.p130Year')
      : s.type === 'mes' ? t('din.p130Month', s.q)
      : t('din.p130Trim', s.q, fmtMoney(c.c03), fmtMoney(c.c04), fmtMoney(c.c05), fmtMoney(c.c06))
        + (c.c13 > 0 ? ` − ${fmtMoney(c.c13)} ${t('din.p130Minor')}` : '') + ` ${t('din.p130Zero')}`;
    return `<div class="fin-row" title="${esc(t('din.invoicedTip'))}">`
      +   `<span class="fin-label">${t('din.invoiced')}</span>`
      +   `<div class="fin-bar"><div class="pbar"><div class="pbar-fill pbar-stacked" style="width:${w(s.facturado)}%">${this._buildBarSegments(s.incomeSegs, s.facturado)}</div></div></div>`
      +   `<span class="fin-value" style="color:${this._segsColor(s.incomeSegs)}">${fmtMoney(s.facturado)}</span>`
      + `</div>`
      + (s.sinFactura > 0 ? `<div class="fin-row" title="${esc(t('din.noInvoiceTip'))}">`
      +   `<span class="fin-label">${t('din.noInvoice')}</span>`
      +   `<div class="fin-bar"><div class="pbar"><div class="pbar-fill pbar-stacked" style="width:${w(s.sinFactura)}%">${this._buildBarSegments(s.sinFacturaSegs, s.sinFactura)}</div></div></div>`
      +   `<span class="fin-value" style="color:${this._segsColor(s.sinFacturaSegs)}">+${fmtMoney(s.sinFactura)}</span>`
      + `</div>` : '')
      + `<div class="fin-row" title="${esc(t('din.expensesNoVatTip'))}">`
      +   `<span class="fin-label">${t('din.expenses')}</span>`
      +   `<div class="fin-bar"><div class="pbar"><div class="pbar-fill pbar-stacked" style="width:${w(s.gastosTotal)}%">${this._buildBarSegments(s.gastoSegs, s.gastosTotal)}</div></div></div>`
      +   `<span class="fin-value" style="color:var(--warn)">-${fmtMoney(s.gastosTotal)}</span>`
      + `</div>`
      + (s.retenciones > 0 ? grey(t('din.irpfWithheld'), s.retenciones, t('din.irpfWithheldTip')) : '')
      + grey(t('din.irpf130'), s.pago130, tip130)
      + `<div class="fin-hint">${tip130}</div>`
      + `<div class="fin-sep"></div>`
      + `<div class="fin-row fin-total">`
      +   `<span class="fin-label">${t('din.net')}</span>`
      +   `<div class="fin-bar"></div>`
      +   `<span class="fin-value" style="color:${s.neto >= 0 ? 'var(--ok)' : 'var(--bad)'}">${fmtMoney(s.neto)}</span>`
      + `</div>`;
  },

  _renderDedList(deds) {
    if (!deds.length) return '';
    let html = `<div class="din-ded-list" style="margin-top:.5rem">`;
    deds.forEach(d => {
      const catLabel = DEDUCIBLE_CAT[d.categoria] || esc(d.categoria || 'Otro');
      html += `<div class="din-ded-item">`
        + `<span class="din-ded-cat">${catLabel}</span>`
        + `<span class="gas-e-date">${fmtDate(d.fecha)}</span>`
        + `<span class="din-ded-desc">${esc(d.descripcion || '')}</span>`
        + `<span class="din-ded-amount m">${fmtMoney(d.cantidad || 0)}</span>`
        + `<div class="gas-actions">`
        +   `<button class="cl-btn" onclick="App.dedModal('${d.id}')" title="${t('btn.edit')}">&#9998;</button>`
        +   `<button class="cl-btn cl-btn-del" onclick="App.delDed('${d.id}')" title="${t('btn.delete')}">&times;</button>`
        + `</div></div>`;
    });
    return html + `</div>`;
  },

  rGas() {
    this._dinStart();
    this._rDinFin();
    this._rDinIngresos();
    this._rDinGastos();
    this._rDinTrim();
    this._rDinRenta();
    /* Pestañas: el resumen (dinFin) siempre arriba; debajo, una sección cada vez */
    const tab = this.dinTab();
    const tabs = [['ing', t('din.income'), ['dinIngresos']], ['gas', t('din.expenses'), ['dinGastos']], ['fis', t('din.tabTax'), ['dinTrim', 'dinRenta']]];
    document.getElementById('dinTabs').innerHTML = tabs.map(([k, l]) =>
      `<button class="fb ${tab === k ? 'on' : ''}" onclick="App.st('${k}')">${l}</button>`).join('');
    tabs.forEach(([k, , ids]) => ids.forEach(id => { document.getElementById(id).style.display = tab === k ? '' : 'none'; }));
  },
  dinTab() {
    if (!this._dt) { try { this._dt = localStorage.getItem('trackr_din_tab') || 'ing'; } catch (e) { this._dt = 'ing'; } }
    return this._dt;
  },
  st(k) {
    this._dt = k;
    try { localStorage.setItem('trackr_din_tab', k); } catch (e) { /* sin storage: solo esta sesión */ }
    this.rGas();
    this._syncHash('gas');
  },

  /* ── Helpers periodo ── */
  _dinPeriodLabel() {
    const { dinPeriod: tp, dinY: y, dinM: m } = this;
    if (tp === 'mes') return `${MESES[m]} ${y}`;
    if (tp === 'trim') return `T${Math.floor(m / 3) + 1} ${y}`;
    return `${y}`;
  },
  _dinHasData(type, y, m) {
    for (const p of D.ps()) {
      for (const h of p.horas) if (h.fecha && inPeriod(h.fecha, type, y, m)) return true;
      const f = p.facturacion;
      if (f.facturaFecha && inPeriod(f.facturaFecha, type, y, m)) return true;   /* el resumen cuenta por fecha de factura */
      if ((f.cobros || []).some(c => c.fecha && inPeriod(c.fecha, type, y, m))) return true;
    }
    for (const g of D.gs()) {
      for (const e of (g.entradas || [])) if (e.fecha && inPeriod(e.fecha, type, y, m)) return true;
    }
    return false;
  },
  _dinPrev() {
    if (this.dinPeriod === 'mes') { this.dinM--; if (this.dinM < 0) { this.dinM = 11; this.dinY--; } }
    else if (this.dinPeriod === 'trim') { this.dinM -= 3; if (this.dinM < 0) { this.dinM += 12; this.dinY--; } }
    else this.dinY--;
    this.rGas();
  },
  _dinNext() {
    if (this.dinPeriod === 'mes') { this.dinM++; if (this.dinM > 11) { this.dinM = 0; this.dinY++; } }
    else if (this.dinPeriod === 'trim') { this.dinM += 3; if (this.dinM > 11) { this.dinM -= 12; this.dinY++; } }
    else this.dinY++;
    this.rGas();
  },
  _dinType(t) { this.dinPeriod = t; this.rGas(); },

  /* ══════════════════════════════════════
   *  RESUMEN FINANCIERO (con navegación)
   * ══════════════════════════════════════ */
  _rDinFin() {
    const el = document.getElementById('dinFin');
    const type = this.dinPeriod, y = this.dinY, m = this.dinM;

    const sum = B.financialSummary(type, y, m);

    /* nav */
    let prevY = y, prevM = m, nextY = y, nextM = m;
    if (type === 'mes') { prevM--; if (prevM < 0) { prevM = 11; prevY--; } nextM++; if (nextM > 11) { nextM = 0; nextY++; } }
    else if (type === 'trim') { prevM -= 3; if (prevM < 0) { prevM += 12; prevY--; } nextM += 3; if (nextM > 11) { nextM -= 12; nextY++; } }
    else { prevY--; nextY++; }
    const hasPrev = this._dinHasData(type, prevY, prevM);
    const hasNext = this._dinHasData(type, nextY, nextM);

    el.innerHTML =
      `<div class="din-fin">`
      + `<div class="din-fin-header">`
      +   `<span class="din-fin-period">${this._dinPeriodLabel()}</span>`
      +   `<div class="din-fin-nav">`
      +     `<button class="bt bt-s" onclick="App._dinPrev()" ${hasPrev ? '' : 'disabled'}>&larr;</button>`
      +     `<div class="info-fin-toggle">`
      +       `<button class="info-fin-tb${type === 'mes' ? ' on' : ''}" onclick="App._dinType('mes')">${t('info.month')}</button>`
      +       `<button class="info-fin-tb${type === 'trim' ? ' on' : ''}" onclick="App._dinType('trim')">${t('info.quarter')}</button>`
      +       `<button class="info-fin-tb${type === 'año' ? ' on' : ''}" onclick="App._dinType('año')">${t('info.year')}</button>`
      +     `</div>`
      +     `<button class="bt bt-s" onclick="App._dinNext()" ${hasNext ? '' : 'disabled'}>&rarr;</button>`
      +   `</div>`
      + `</div>`
      + `<div class="din-fin-body">${this._finRows(sum)}`
      + `</div></div>`;
  },

  /* ══════════════════════════════════════
   *  INGRESOS DEL PERIODO
   * ══════════════════════════════════════ */
  _rDinIngresos() {
    const el = document.getElementById('dinIngresos');
    const type = this.dinPeriod, y = this.dinY, m = this.dinM;
    const ingresos = [];

    D.ps().forEach(p => {
      B.calc(p);
      const hex = colorHex(p.color);
      const f = p.facturacion;
      /* cobros por factura (parciales) */
      (f.cobros || []).forEach(c => {
        if (c.fecha && inPeriod(c.fecha, type, y, m)) {
          const tf = f.totalFactura || 0;
          const ratio = tf > 0 ? (c.cantidad / tf) : 0;
          const ivaP = (f.importeIva || 0) * ratio;
          const neto = roundMoney(c.cantidad - ivaP);
          ingresos.push({ fecha: c.fecha, monto: c.cantidad || 0, neto, proyecto: p.nombre, color: hex, tipo: 'factura' });
        }
      });
      /* cobros por hora */
      p.horas.forEach(h => {
        if (h.monto && h.fecha && inPeriod(h.fecha, type, y, m)) {
          ingresos.push({ fecha: h.fecha, monto: h.monto, neto: h.monto, proyecto: p.nombre, color: hex, tipo: 'hora' });
        }
      });
    });

    ingresos.sort((a, b) => b.fecha.localeCompare(a.fecha));

    let html = `<div class="info-section">`
      + `<div class="info-section-title">${t('din.incomeTitle')}</div>`;
    if (!ingresos.length) {
      html += `<div class="din-empty">${t('din.noIncome')}</div>`;
    } else {
      html += `<div class="hl">`;
      ingresos.forEach(i => {
        const showBoth = i.monto !== i.neto;
        html += `<div class="hr" style="border-left-color:${i.color}">`
          + `<span class="hr-d">${fmtDate(i.fecha)}</span>`
          + `<span style="color:var(--t1);font-size:.82rem;flex:1">${esc(i.proyecto)}</span>`
          + (showBoth ? `<span style="color:var(--t3);font-family:'DM Mono',monospace;font-size:.72rem;text-decoration:line-through;margin-right:.3rem">${fmtMoney(i.monto)}</span>` : '')
          + `<span style="color:var(--ok);font-family:'DM Mono',monospace;font-size:.82rem">${fmtMoney(showBoth ? i.neto : i.monto)}</span>`
          + `</div>`;
      });
      html += `</div>`;
    }
    html += `</div>`;
    el.innerHTML = html;
  },

  /* ══════════════════════════════════════
   *  GASTOS DEL PERIODO (tarjetas existentes)
   * ══════════════════════════════════════ */
  _rDinGastos() {
    const el = document.getElementById('dinGastos');
    const gastos = D.gs();
    const type = this.dinPeriod, y = this.dinY, m = this.dinM;

    let html = `<div class="info-section">`
      + `<div class="din-gastos-header">`
      +   `<span class="info-section-title" style="margin-bottom:0">${t('din.expensesTitle')}</span>`
      +   `<button class="bt bt-s" onclick="App.gModal()">+ ${t('gas.newExpense')}</button>`
      + `</div>`;

    if (!gastos.length) {
      html += `<div class="din-empty">${t('gas.noExpenses')}</div>`;
    } else {
      html += '<div class="gas-list">';
      gastos.forEach(g => {
        const entries = (g.entradas || []).filter(e => e.fecha && inPeriod(e.fecha, type, y, m));
        const total = entries.reduce((s, e) => s + gastoCoste(e), 0);
        const catLabel = GASTO_CAT[g.categoria] || esc(g.categoria || 'Otro');
        const gHex = colorHex(g.color || 'Salmon');
        const isPuntual = !g.recurrente || g.recurrente === 'no';
        /* Ocultar puntuales sin entradas en este periodo */
        if (isPuntual && !entries.length) return;
        /* Ocultar recurrentes finalizados en periodos posteriores */
        if (g.finHasta && !isPuntual && !entries.length) {
          const [fy, fm] = g.finHasta.split('-').map(Number);
          const periodStart = type === 'mes' ? (y * 12 + m) : type === 'trim' ? (y * 12 + Math.floor(m / 3) * 3) : (y * 12);
          const finMonth = (fy * 12 + (fm - 1));
          if (periodStart > finMonth) return;
        }
        const badges = `<div class="gas-badges"><span class="gas-cat">${catLabel}</span>`
          + (isPuntual ? '' : `<span class="gas-rec">${RECURRENCIA[g.recurrente]}</span>`)
          + `${g.desgravable ? `<span class="gas-ded">${t('gas.deductibleBadge')}</span>` : ''}`
          + `${g.finHasta ? `<span class="gas-fin">FIN ${g.finHasta.substring(5)}/${g.finHasta.substring(0, 4)}</span>` : ''}</div>`;
        if (isPuntual) {
          const e0 = entries[0];
          html += `<div class="gas-card" style="border-left:3px solid ${gHex}"><div class="gas-header">`
            + `<span class="gas-name">${esc(g.nombre)}</span>${badges}`
            + `<span class="gas-total m">${fmtMoney(e0 ? gastoCoste(e0) : 0)}</span>${this._gasBaseIva(entries)}`
            + (e0?.irpf > 0 ? `<span class="gas-irpf" title="${t('gas.irpfTip', fmtMoney(e0.irpf), fmtMoney(e0.total || 0))}">IRPF ${fmtMoney(e0.irpf)}</span>` : '')
            + `<span class="gas-date-info">${fmtDate(e0.fecha)}</span>`
            + `<div class="gas-actions"><button class="cl-btn" onclick="App.gModal('${g.id}')" title="${t('btn.edit')}">&#9998;</button><button class="cl-btn cl-btn-del" onclick="App.delG('${g.id}')" title="${t('btn.delete')}">&times;</button></div>`
            + `</div></div>`;
        } else {
          const count = entries.length;
          /* Detectar si falta entrada en el mes actual (solo para recurrente mensual, periodo mes, mes actual) */
          const now = new Date();
          const isMonthly = g.recurrente === 'mensual';
          const isCurrentMonth = type === 'mes' && y === now.getFullYear() && m === now.getMonth();
          const isPaused = g.finHasta && (() => { const [fy, fm] = g.finHasta.split('-').map(Number); return (y * 12 + m) >= (fy * 12 + (fm - 1)); })();
          const needsThisMonth = isMonthly && isCurrentMonth && !isPaused && !entries.length;
          const cardCls = needsThisMonth ? 'gas-card gas-card-pending' : 'gas-card';
          const pendBadge = needsThisMonth ? ` <span class="gas-pend" title="${t('gas.missingThisMonth')}">&#9888;</span>` : '';
          const quickBtn = needsThisMonth
            ? `<button class="cl-btn gas-quick" onclick="event.stopPropagation();App.quickAddRecurring('${g.id}')" title="${t('gas.thisMonth')}">+ ${t('gas.thisMonthShort')}</button>`
            : '';
          html += `<div class="${cardCls}" style="border-left:3px solid ${gHex}"><div class="gas-header gas-expandable" onclick="this.classList.toggle('expanded');this.nextElementSibling.classList.toggle('open')">`
            + `<span class="gas-chevron">&#9656;</span><span class="gas-name">${esc(g.nombre)}${pendBadge}</span>${badges}`
            + `<span class="gas-total m">${fmtMoney(total)}</span>${this._gasBaseIva(entries)}<span class="gas-count">${count} ${t('gas.entries')}</span>`
            + `<div class="gas-actions">${quickBtn}<button class="cl-btn" onclick="event.stopPropagation();App.gModal('${g.id}')" title="${t('btn.edit')}">&#9998;</button><button class="cl-btn cl-btn-del" onclick="event.stopPropagation();App.delG('${g.id}')" title="${t('btn.delete')}">&times;</button></div>`
            + `</div><div class="gas-body">`;
          if (entries.length) {
            entries.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).forEach(e => {
              const irpfBadge = e.irpf > 0 ? `<span class="gas-irpf" title="${t('gas.irpfTip', fmtMoney(e.irpf), fmtMoney(e.total || 0))}">IRPF ${fmtMoney(e.irpf)}</span>` : '';
              html += `<div class="gas-entry"><span class="gas-e-date">${fmtDate(e.fecha)}</span><span class="gas-e-amount m">${fmtMoney(gastoCoste(e))}</span>${this._gasBaseIva([e])}${irpfBadge}<span class="gas-e-nota">${esc(e.nota || '')}</span><button class="gas-e-edit" onclick="App.geModal('${g.id}','${e.id}')" title="${t('btn.edit')}">&#9998;</button><button class="gas-e-del" onclick="App.delGE('${g.id}','${e.id}')" title="${t('btn.delete')}">&times;</button></div>`;
            });
          }
          html += `<button class="bt bt-add" style="margin-top:.5rem" onclick="App.geModal('${g.id}')">${t('btn.addEntry')}</button></div></div>`;
        }
      });
      html += '</div>';
    }
    html += `</div>`;
    el.innerHTML = html;
  },

  /* ══════════════════════════════════════
   *  RESUMEN TRIMESTRAL (Modelo 303/130)
   *  Los cálculos viven en fiscal.js (objeto F); aquí solo se pintan.
   * ══════════════════════════════════════ */

  _rDinTrim() {
    const el = document.getElementById('dinTrim');
    const y = this.dinY, m = this.dinM;
    const isYear = this.dinPeriod === 'año';
    const q = isYear ? 3 : Math.floor(m / 3);

    /* Trimestres del año hasta el visible (el 130 es acumulativo) */
    const qData = [];
    for (let i = 0; i <= q; i++) qData.push(F.quarter(y, i));
    const dQ = qData[q];
    const sinFecha = [...new Set(dQ.sinFecha)];

    const r130 = F.calc130Year(y, q, qData);
    const t130 = r130[q];
    const t303 = F.calc303(y, q, qData);

    /* Vista año: devengado/soportado agregados (informativo, estilo 390) */
    let ivaRep, ivaSop, extUE, extNoUE, ispUE, ispNoUE;
    if (isYear) {
      ivaRep = {}; ivaSop = {};
      extUE = 0; extNoUE = 0;
      ispUE = { base: 0, cuota: 0 }; ispNoUE = { base: 0, cuota: 0 };
      qData.forEach(d => {
        Object.entries(d.ivaRep).forEach(([tp, v]) => {
          if (!ivaRep[tp]) ivaRep[tp] = { base: 0, cuota: 0 };
          ivaRep[tp].base += v.base; ivaRep[tp].cuota += v.cuota;
        });
        Object.entries(d.ivaSop).forEach(([tp, v]) => {
          if (!ivaSop[tp]) ivaSop[tp] = { base: 0, cuota: 0 };
          ivaSop[tp].base += v.base; ivaSop[tp].cuota += v.cuota;
        });
        extUE += d.extUE; extNoUE += d.extNoUE;
        ispUE.base += d.ispUE.base; ispUE.cuota += d.ispUE.cuota;
        ispNoUE.base += d.ispNoUE.base; ispNoUE.cuota += d.ispNoUE.cuota;
      });
    } else {
      ivaRep = dQ.ivaRep; ivaSop = dQ.ivaSop;
      extUE = dQ.extUE; extNoUE = dQ.extNoUE;
      ispUE = dQ.ispUE; ispNoUE = dQ.ispNoUE;
    }
    const qLabel = isYear ? `${y}` : `T${q + 1} ${y}`;
    const dedsShown = isYear ? qData.flatMap(d => d.deds) : dQ.deds;
    const dedsHtml = this._renderDedList(dedsShown);

    /* Stash datos para botones copiar */
    this._lastTrimData = { label: qLabel, isYear, q, ivaRep, ivaSop, t303, t130, extUE, extNoUE, ispUE, ispNoUE, r390: isYear ? F.calc390(y) : null };

    /* Render casillas 303 (numeración en F.CODES303) */
    const codes303 = F.CODES303;
    const tiposRep = Object.keys(ivaRep).map(Number).sort((a, b) => b - a);
    const hayISP = ispUE.base > 0 || ispNoUE.base > 0;
    const hayExt = extUE > 0 || extNoUE > 0;
    let html303 = '';
    if (!tiposRep.length && !Object.keys(ivaSop).length && !(t303.c110 > 0) && !hayISP && !hayExt) {
      html303 = `<div style="font-size:.78rem;color:var(--t3);padding:.5rem 0">${t('din.noInvoicesThisPeriod')}</div>`;
    } else {
      tiposRep.forEach(tipo => {
        const c = codes303[tipo] || ['—', '—', '—'];
        const d = ivaRep[tipo];
        html303 += `<div class="casilla-row"><span class="casilla-num">${c[0]}</span><span class="casilla-label">${t('din.taxBase')} ${tipo}%</span><span class="casilla-val">${fmtMoney(d.base)}</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">${c[1]}</span><span class="casilla-label">${t('din.vatRate')}</span><span class="casilla-val">${tipo} %</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">${c[2]}</span><span class="casilla-label">${t('din.vatChargedAmt')}</span><span class="casilla-val">${fmtMoney(d.cuota)}</span></div>`;
      });
      /* ISP devengado: intracomunitarias 10/11, proveedores no UE 12/13 */
      if (ispUE.base > 0) {
        html303 += `<div class="casilla-row"><span class="casilla-num">10</span><span class="casilla-label">${t('din.intraBase')}</span><span class="casilla-val">${fmtMoney(ispUE.base)}</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">11</span><span class="casilla-label">${t('din.intraCuota')}</span><span class="casilla-val">${fmtMoney(ispUE.cuota)}</span></div>`;
      }
      if (ispNoUE.base > 0) {
        html303 += `<div class="casilla-row"><span class="casilla-num">12</span><span class="casilla-label">${t('din.ispNoUEBase')}</span><span class="casilla-val">${fmtMoney(ispNoUE.base)}</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">13</span><span class="casilla-label">${t('din.ispNoUECuota')}</span><span class="casilla-val">${fmtMoney(ispNoUE.cuota)}</span></div>`;
      }
      /* IVA soportado corriente: base 28, cuota 29 — la ISP de proveedores no UE
         (12/13) se deduce aquí; la intracomunitaria (10/11) en 36/37 */
      const baseSopTot = Object.values(ivaSop).reduce((s, x) => s + x.base, 0) + ispNoUE.base;
      const cuotaSopTot = Object.values(ivaSop).reduce((s, x) => s + x.cuota, 0) + ispNoUE.cuota;
      if (baseSopTot > 0) {
        html303 += `<div class="casilla-row casilla-sep"><span class="casilla-num">28</span><span class="casilla-label">${t('din.inputBase')}</span><span class="casilla-val">${fmtMoney(baseSopTot)}</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">29</span><span class="casilla-label">${t('din.inputVat')}</span><span class="casilla-val">${fmtMoney(cuotaSopTot)}</span></div>`;
      }
      if (ispUE.base > 0) {
        html303 += `<div class="casilla-row"><span class="casilla-num">36</span><span class="casilla-label">${t('din.intraDedBase')}</span><span class="casilla-val">${fmtMoney(ispUE.base)}</span></div>`;
        html303 += `<div class="casilla-row"><span class="casilla-num">37</span><span class="casilla-label">${t('din.intraDedCuota')}</span><span class="casilla-val">${fmtMoney(ispUE.cuota)}</span></div>`;
      }
      {
        html303 += `<div class="casilla-row casilla-sep"><span class="casilla-num">46</span><span class="casilla-label">${t('din.result46')}</span><span class="casilla-val">${fmtMoney(t303.c46)}</span></div>`;
        if (t303.c110 > 0) {
          html303 += `<div class="casilla-row"><span class="casilla-num">110</span><span class="casilla-label">${t('din.prevBalance')}</span><span class="casilla-val">${fmtMoney(t303.c110)}</span></div>`;
          if (t303.c78 > 0) html303 += `<div class="casilla-row"><span class="casilla-num">78</span><span class="casilla-label">${t('din.compApplied')}</span><span class="casilla-val">&minus;${fmtMoney(t303.c78)}</span></div>`;
          if (t303.c87 > 0) html303 += `<div class="casilla-row"><span class="casilla-num">87</span><span class="casilla-label">${t('din.compPending')}</span><span class="casilla-val">${fmtMoney(t303.c87)}</span></div>`;
        }
        if (t303.c98 > 0) {
          html303 += `<div class="casilla-row casilla-result"><span class="casilla-num">73</span><span class="casilla-label">${t('din.toRefund')}</span><span class="casilla-val" style="color:var(--ok)">${fmtMoney(t303.c98)}</span></div>`;
        } else if (t303.c71 >= 0) {
          html303 += `<div class="casilla-row casilla-result"><span class="casilla-num">71</span><span class="casilla-label">${t('din.toPay')}</span><span class="casilla-val" style="color:${t303.c71 > 0 ? 'var(--warn)' : 'var(--ok)'}">${fmtMoney(t303.c71)}</span></div>`;
        } else {
          html303 += `<div class="casilla-row casilla-result"><span class="casilla-num">72</span><span class="casilla-label">${t('din.toCompensate')}</span><span class="casilla-val" style="color:var(--ok)">${fmtMoney(-t303.c71)}</span></div>`;
        }
        /* 4T con saldo a favor: en el 303 real se elige compensar o pedir la devolución */
        if (q === 3 && (t303.c98 > 0 || t303.carryNext > 0)) {
          const dev = !!t303.c98;
          html303 += `<div style="font-size:.72rem;color:var(--t3);margin:.5rem 0 .2rem">${t('din.q4Choice')}</div>`
            + `<div style="display:flex;gap:.35rem"><button class="fb ${dev ? '' : 'on'}" onclick="App.setDevolver(${y}, false)">${t('din.toCompensate')}</button>`
            + `<button class="fb ${dev ? 'on' : ''}" onclick="App.setDevolver(${y}, true)">${t('din.askRefund')}</button></div>`
            + `<div style="font-size:.7rem;color:var(--t3);margin-top:.3rem">${t(dev ? 'din.q4RefundHelp' : 'din.q4CompHelp')}</div>`;
        }
      }
      /* Informativas (no suman al resultado) */
      if (hayExt) {
        html303 += `<div style="font-size:.7rem;color:var(--t3);margin:.4rem 0 .1rem">${t('din.infoTitle')}</div>`;
        if (extUE > 0) html303 += `<div class="casilla-row"><span class="casilla-num">59</span><span class="casilla-label">${t('din.box59')}</span><span class="casilla-val">${fmtMoney(extUE)}</span></div>`;
        if (extNoUE > 0) html303 += `<div class="casilla-row"><span class="casilla-num">120</span><span class="casilla-label">${t('din.box120')}</span><span class="casilla-val">${fmtMoney(extNoUE)}</span></div>`;
      }
      /* Operaciones intracomunitarias (ventas 59 o compras 10/11) → también van al 349 */
      if (extUE > 0 || ispUE.base > 0) {
        html303 += `<div style="font-size:.7rem;color:var(--warn);margin-top:.4rem">&#9888; ${t('din.aviso349')}</div>`;
      }
    }

    /* Render casillas 130 — acumulativo del año */
    let html130 = '';
    if (t130.c01 === 0 && t130.c02 === 0) {
      html130 = `<div style="font-size:.78rem;color:var(--t3);padding:.5rem 0">${t('din.noInvoicesThisPeriod')}</div>`;
    } else {
      const row130 = (num, label, val, extra = '', style = '') =>
        `<div class="casilla-row${extra}"><span class="casilla-num">${num}</span><span class="casilla-label">${label}</span><span class="casilla-val"${style}>${val}</span></div>`;
      html130 += `<div style="font-size:.7rem;color:var(--t3);margin-bottom:.35rem">${t('din.cumulativeNote')}</div>`;
      html130 += row130('01', t('din.income'), fmtMoney(t130.c01));
      html130 += row130('02', t('din.deductibleExp'), fmtMoney(t130.c02));
      if (t130.dj > 0) html130 += `<div style="font-size:.7rem;color:var(--t3);margin:-.15rem 0 .2rem">${t('din.hardToJustify', fmtMoney(t130.dj))}</div>`;
      html130 += row130('03', t('din.netProfit'), fmtMoney(t130.c03));
      html130 += row130('04', t('din.twentyPercent'), fmtMoney(t130.c04));
      if (t130.c05 > 0) html130 += row130('05', t('din.prevPayments'), '&minus;' + fmtMoney(t130.c05));
      html130 += row130('06', t('din.withholdings'), '&minus;' + fmtMoney(t130.c06));
      if (t130.c13 > 0) html130 += row130('13', t('din.minoracion'), '&minus;' + fmtMoney(t130.c13));
      if (t130.c15 > 0) html130 += row130('15', t('din.prevNegatives'), '&minus;' + fmtMoney(t130.c15));
      const label19 = t130.c19 >= 0 ? t('din.toPay') : (q < 3 ? t('din.toDeduct') : t('din.negativeQ4'));
      const color19 = t130.c19 > 0 ? 'var(--warn)' : 'var(--ok)';
      html130 += row130('19', label19, fmtMoney(Math.abs(t130.c19)), ' casilla-result', ` style="color:${color19}"`);
    }

    const warnHtml = sinFecha.length
      ? `<div class="din-trim-warn">&#9888; ${t('din.missingDateWarn', sinFecha.length)} <span class="small" style="color:var(--t3);margin-left:.3rem">${sinFecha.slice(0, 3).map(esc).join(', ')}${sinFecha.length > 3 ? '…' : ''}</span></div>`
      : '';

    el.innerHTML =
      `<div class="info-section">`
      + `<div class="din-gastos-header">`
      +   `<span class="info-section-title" style="margin-bottom:0">${t('din.taxSummary')} — ${qLabel}</span>`
      +   `<button class="bt bt-s" onclick="App.dedModal()">+ ${t('renta.addDeduction')}</button>${itip('tip.deduc')}`
      + `</div>`
      + warnHtml
      + `<div class="din-trim-grid">`
      +   (isYear ? this._html390(this._lastTrimData.r390) : `<div class="din-trim-card">`
      +     `<div class="din-trim-title">${t('din.model303')}${itip('tip.m303')}</div>`
      +     html303
      +     `<div class="din-trim-actions"><button class="bt bt-s" onclick="App.copyTrim303()" title="${t('din.copyBoxes')}">&#128203; ${t('din.copyBoxes')}</button></div>`
      +   `</div>`)
      +   `<div class="din-trim-card">`
      +     `<div class="din-trim-title">${t('din.model130')}${itip('tip.m130')}</div>`
      +     html130
      +     `<div class="din-trim-actions"><button class="bt bt-s" onclick="App.copyTrim130()" title="${t('din.copyBoxes')}">&#128203; ${t('din.copyBoxes')}</button></div>`
      +   `</div>`
      + `</div>`
      + dedsHtml
      + `</div>`;
  },

  /** Filas del 390: [casilla, etiqueta, importe, clase]. Solo lo que tiene importe,
   *  más los totales. Sirve para pintar y para copiar. */
  _rows390(r) {
    const C = F.CODES390, rows = [];
    const sec = (label) => rows.push([null, label]);
    const byTipo = (obj, codes, lbl, lblCuota) => Object.keys(obj).map(Number).sort((a, b) => b - a).forEach(tp => {
      const c = codes[tp]; if (!c || !(obj[tp].base > 0 || obj[tp].cuota > 0)) return;
      rows.push([c[0], `${lbl} ${tp}%`, obj[tp].base]); rows.push([c[1], lblCuota, obj[tp].cuota]);
    });
    sec(t('din.c390.devengado'));
    byTipo(r.rep, C.rep, t('din.taxBase'), t('din.vatChargedAmt'));
    byTipo(r.ispUE, C.ispUE, t('din.intraBase'), t('din.intraCuota'));
    if (r.noUE.base > 0) { rows.push(['27', t('din.ispNoUEBase'), r.noUE.base]); rows.push(['28', t('din.ispNoUECuota'), r.noUE.cuota]); }
    rows.push(['33', t('din.c390.totalBases'), r.c33]); rows.push(['47', t('din.c390.totalCuotas'), r.c47, 'casilla-sep']);
    sec(t('din.c390.deducible'));
    byTipo(r.sop, C.sop, t('din.inputBase'), t('din.inputVat'));
    if (r.c48 > 0) { rows.push(['48', t('din.c390.totalBases'), r.c48]); rows.push(['49', t('din.c390.totalCuotas'), r.c49]); }
    byTipo(r.ispUE, C.ispDed, t('din.intraDedBase'), t('din.intraDedCuota'));
    if (r.c597 > 0) { rows.push(['597', t('din.c390.totalBases'), r.c597]); rows.push(['598', t('din.c390.totalCuotas'), r.c598]); }
    rows.push(['64', t('din.c390.sumaDeducciones'), r.c64, 'casilla-sep']);
    rows.push(['65', t('din.result46'), r.c65, 'casilla-result']);
    sec(t('din.c390.liquidacion'));
    rows.push(['84', t('din.c390.sumaResultados'), r.c84]);
    if (r.c85 > 0) rows.push(['85', t('din.c390.compPrev'), r.c85]);
    rows.push(['86', t('din.c390.result86'), r.c86, 'casilla-result']);
    rows.push(['95', t('din.c390.ingresado'), r.c95]);
    if (r.c97 > 0) rows.push(['97', t('din.c390.c97'), r.c97]);
    if (r.c98 > 0) rows.push(['98', t('din.toRefund'), r.c98]);
    if (r.c662 > 0) rows.push(['662', t('din.c390.c662'), r.c662]);
    sec(t('din.c390.volumen'));
    rows.push(['99', t('din.c390.vol99'), r.c99]);
    if (r.c103 > 0) rows.push(['103', t('din.box59'), r.c103]);
    if (r.c110 > 0) rows.push(['110', t('din.box120'), r.c110]);
    rows.push(['108', t('din.c390.vol108'), r.c108, 'casilla-result']);
    return rows;
  },

  _html390(r) {
    let body = '';
    if (r.empty) body = `<div style="font-size:.78rem;color:var(--t3);padding:.5rem 0">${t('din.noInvoicesThisPeriod')}</div>`;
    else {
      this._rows390(r).forEach(([num, label, val, cls]) => {
        body += num == null
          ? `<div style="font-size:.7rem;color:var(--t3);margin:.5rem 0 .1rem">${label}</div>`
          : `<div class="casilla-row${cls ? ' ' + cls : ''}"><span class="casilla-num">${num}</span><span class="casilla-label">${label}</span><span class="casilla-val">${fmtMoney(val)}</span></div>`;
      });
      body += `<div style="font-size:.7rem;color:var(--t3);margin-top:.5rem">${t('din.c390.note')}</div>`;
    }
    return `<div class="din-trim-card"><div class="din-trim-title">${t('din.model390')}</div>${body}`
      + `<div class="din-trim-actions"><button class="bt bt-s" onclick="App.copyTrim390()" title="${t('din.copyBoxes')}">&#128203; ${t('din.copyBoxes')}</button></div></div>`;
  },

  copyTrim390() {
    const d = this._lastTrimData;
    if (!d || !d.r390) return;
    const lines = [`Modelo 390 — ${d.label}`];
    this._rows390(d.r390).forEach(([num, label, val]) => lines.push(num == null ? `— ${label}` : `${num}  ${label}: ${fmtMoney(val)}`));
    this._copyToClipboard(lines.join('\n'));
  },

  /** 4T: pedir la devolución del saldo de IVA de ese año (o volver a compensar). */
  setDevolver(y, on) {
    const f = D.d.settings.fiscal || (D.d.settings.fiscal = {});
    f.devolver = f.devolver || {};
    if (on) f.devolver[y] = true; else delete f.devolver[y];
    D._audit('editar', 'settings', null, { fiscal: { devolver: f.devolver } });
    D.save(); this.rGas();
  },

  /** Copia las casillas del 303 al portapapeles en formato leíble */
  copyTrim303() {
    const d = this._lastTrimData;
    if (!d) return;
    const lines = [`Modelo 303 — ${d.label}`];
    const codes = F.CODES303;
    const tipos = Object.keys(d.ivaRep).map(Number).sort((a,b)=>b-a);
    tipos.forEach(tipo => {
      const c = codes[tipo] || ['—','—','—'];
      const r = d.ivaRep[tipo];
      lines.push(`${c[0]}  Base ${tipo}%: ${fmtMoney(r.base)}`);
      lines.push(`${c[1]}  Tipo: ${tipo} %`);
      lines.push(`${c[2]}  Cuota: ${fmtMoney(r.cuota)}`);
    });
    if (d.ispUE.base > 0) {
      lines.push(`10  Adquis. intracomunitarias (base): ${fmtMoney(d.ispUE.base)}`);
      lines.push(`11  Adquis. intracomunitarias (cuota): ${fmtMoney(d.ispUE.cuota)}`);
    }
    if (d.ispNoUE.base > 0) {
      lines.push(`12  ISP proveedores no UE (base): ${fmtMoney(d.ispNoUE.base)}`);
      lines.push(`13  ISP proveedores no UE (cuota): ${fmtMoney(d.ispNoUE.cuota)}`);
    }
    const baseSop = Object.values(d.ivaSop).reduce((s,x)=>s+x.base,0) + d.ispNoUE.base;
    const cuoSop = Object.values(d.ivaSop).reduce((s,x)=>s+x.cuota,0) + d.ispNoUE.cuota;
    if (baseSop > 0) {
      lines.push(`28  Base IVA soportado: ${fmtMoney(baseSop)}`);
      lines.push(`29  Cuota IVA soportado: ${fmtMoney(cuoSop)}`);
    }
    if (d.ispUE.base > 0) {
      lines.push(`36  Adquis. intracomunitarias deducibles (base): ${fmtMoney(d.ispUE.base)}`);
      lines.push(`37  Adquis. intracomunitarias deducibles (cuota): ${fmtMoney(d.ispUE.cuota)}`);
    }
    {
      const t3 = d.t303;
      lines.push(`46  Resultado régimen general: ${fmtMoney(t3.c46)}`);
      if (t3.c110 > 0) {
        lines.push(`110 Saldo de periodos anteriores: ${fmtMoney(t3.c110)}`);
        if (t3.c78 > 0) lines.push(`78  Compensado este periodo: ${fmtMoney(t3.c78)}`);
        if (t3.c87 > 0) lines.push(`87  Pendiente para periodos siguientes: ${fmtMoney(t3.c87)}`);
      }
      lines.push(t3.c98 > 0 ? `73  A devolver: ${fmtMoney(t3.c98)}` : t3.c71 >= 0 ? `71  A ingresar: ${fmtMoney(t3.c71)}` : `72  A compensar: ${fmtMoney(-t3.c71)}`);
    }
    if (d.extUE > 0) lines.push(`59  Servicios a clientes UE (informativa): ${fmtMoney(d.extUE)}`);
    if (d.extNoUE > 0) lines.push(`120 Servicios fuera de la UE (informativa): ${fmtMoney(d.extNoUE)}`);
    if (d.extUE > 0 || d.ispUE.base > 0) lines.push(`⚠ Operaciones intracomunitarias: recuerda el modelo 349 (requiere NIF-IVA/ROI)`);
    this._copyToClipboard(lines.join('\n'));
  },

  /** Copia las casillas del 130 al portapapeles */
  copyTrim130() {
    const d = this._lastTrimData;
    if (!d) return;
    const c = d.t130;
    const lines = [`Modelo 130 — ${d.label} (acumulado desde el 1 de enero)`,
      `01  Ingresos: ${fmtMoney(c.c01)}`,
      `02  Gastos deducibles: ${fmtMoney(c.c02)}` + (c.dj > 0 ? ` (incluye ${fmtMoney(c.dj)} del 5% de difícil justificación)` : ''),
      `03  Rendimiento neto: ${fmtMoney(c.c03)}`,
      `04  20%: ${fmtMoney(c.c04)}`,
      `05  Pagos fraccionados anteriores: ${fmtMoney(c.c05)}`,
      `06  Retenciones: ${fmtMoney(c.c06)}`,
      `07  Pago fraccionado previo: ${fmtMoney(c.c07)}`
    ];
    if (c.c13 > 0) lines.push(`13  Minoración rendimientos bajos: ${fmtMoney(c.c13)}`);
    if (c.c15 > 0) lines.push(`15  Negativos de trimestres anteriores: ${fmtMoney(c.c15)}`);
    lines.push(`19  ${c.c19 >= 0 ? 'A ingresar' : (d.q < 3 ? 'A deducir en próximos trimestres' : 'Negativa (se recupera en la Renta)')}: ${fmtMoney(Math.abs(c.c19))}`);
    this._copyToClipboard(lines.join('\n'));
  },

  /** Helper de portapapeles con fallback */
  _copyToClipboard(text) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => Toast.ok(t('din.copied')));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); Toast.ok(t('din.copied')); } catch { Toast.warn('Copy failed'); }
      document.body.removeChild(ta);
    }
  },

  /* ══════════════════════════════════════
   *  RENTA (Modelo 100, apartado D1 — estimación directa)
   *  Mismo criterio que el trimestral: devengo, bases sin IVA.
   * ══════════════════════════════════════ */
  _rDinRenta() {
    const el = document.getElementById('dinRenta');
    const y = this.dinY;
    const cfg = F.cfg();

    const qData = [0, 1, 2, 3].map(q => F.quarter(y, q));
    const ingresos = qData.reduce((s, d) => s + d.ingresos, 0);          /* → 0171/0180 */
    const gastos = qData.reduce((s, d) => s + d.gastos, 0);              /* → 0218 (deducciones incluidas) */
    const dif = ingresos - gastos;                                       /* 0221 */
    const dj = cfg.eds ? Math.min(0.05 * Math.max(dif, 0), 2000) : 0;    /* 0222 */
    const rendimiento = dif - dj;                                        /* 0224 */
    const ret599 = qData.reduce((s, d) => s + d.retenciones, 0);         /* 0599 */
    const pf604 = F.calc130Year(y, 3, qData)
      .reduce((s, c) => s + Math.max(c.c19, 0), 0);                      /* 0604 */
    const deds = qData.flatMap(d => d.deds);

    /* Desglose del 0218 por casilla de destino del D1 (Renta Web pide los gastos
       repartidos, no un total). Mapeo por categoría; lo no mapeado → 0202 "otros
       servicios exteriores". Mismo criterio de importe que F.quarter: base para
       proveedores ES, base+iva para extranjeros (su impuesto no es deducible en 303). */
    const GASTO_R = { cotizacion: '0186', alquiler: '0192', suministros: '0194', gestoria: '0199', seguros: '0200', amortizacion: '0208' };
    const DED_R = { autonomos: '0186', alquiler: '0192', suministros: '0194', asesoria: '0199', seguros: '0200', amortizacion: '0208' };
    const porCasilla = {};
    const addC = (cas, amt) => { if (amt > 0) porCasilla[cas] = (porCasilla[cas] || 0) + amt; };
    D.gs().forEach(g => {
      if (!g.desgravable) return;
      let base = 0, iva = 0;
      (g.entradas || []).forEach(e => {
        if (e.fecha && +e.fecha.slice(0, 4) === y) { base += e.base || 0; iva += e.iva || 0; }
      });
      addC(GASTO_R[g.categoria] || '0202', gastoImporteFiscal(g.zonaFiscal, base, iva));
    });
    deds.forEach(dd => addC(DED_R[dd.categoria] || '0202', dd.cantidad || 0));

    const rowR = (num, label, val, total = false) =>
      `<div class="din-tax-row${total ? ' din-tax-total' : ''}"><span><span class="casilla-num" style="margin-right:.4rem">${num}</span>${label}</span><span class="m">${val}</span></div>`;

    let html = `<div class="info-section">`
      + `<div class="din-gastos-header">`
      +   `<span class="info-section-title" style="margin-bottom:0">${t('renta.title')} — ${y}</span>`
      +   `<button class="bt bt-s" onclick="App.dedModal()">+ ${t('renta.addDeduction')}</button>${itip('tip.deduc')}`
      + `</div>`
      + `<div class="din-trim-card" style="margin-top:.75rem">`
      +   `<div style="font-size:.7rem;color:var(--t3);margin-bottom:.35rem">${t('renta.devengoNote')}</div>`
      +   rowR('0171', t('renta.annualIncome'), fmtMoney(ingresos))
      +   ['0186', '0192', '0194', '0199', '0200', '0202', '0208']
            .filter(cas => porCasilla[cas])
            .map(cas => rowR(cas, t('renta.c' + cas), fmtMoney(porCasilla[cas])))
            .join('')
      +   (porCasilla['0194'] ? `<div style="font-size:.7rem;color:var(--t3);margin:-.15rem 0 .2rem">${t('renta.suministrosNote')}</div>` : '')
      +   rowR('0218', t('renta.businessExpenses'), fmtMoney(gastos))
      +   rowR('0221', t('renta.diff'), fmtMoney(dif))
      +   (dj > 0 ? rowR('0222', t('renta.dj'), '&minus;' + fmtMoney(dj)) : '')
      +   rowR('0224', t('renta.activityProfit'), fmtMoney(rendimiento), true)
      + `</div>`
      + `<div class="din-trim-card" style="margin-top:.75rem">`
      +   rowR('0599', t('renta.withhold599'), fmtMoney(ret599))
      +   rowR('0604', t('renta.pf604'), fmtMoney(pf604))
      + `</div>`;

    const dedListHtml = this._renderDedList(deds);
    if (dedListHtml) {
      html += `<div style="font-size:.72rem;color:var(--t3);margin-top:.75rem">${t('renta.dedsIncluded')}</div>` + dedListHtml;
    } else {
      html += `<div class="din-empty" style="margin-top:.5rem">${t('renta.noDeductions')}</div>`;
    }
    html += `</div>`;

    el.innerHTML = html;
  },

  dedModal(dedId) {
    const isE = !!dedId, d = isE ? D.ded(dedId) : null;
    this.om(`<div class="mt">${isE ? t('renta.editDeduction') : t('renta.addDeduction')}</div>`
      + `<div class="fr"><div class="fg"><label>${t('field.category')}</label><select id="dedCat">${Object.entries(DEDUCIBLE_CAT).map(([k, v]) => `<option value="${k}" ${d?.categoria === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>`
      + `<div class="fg"><label>${t('field.amountEntry')}</label><input type="text" inputmode="decimal" id="dedA" min="0.01" step="0.01" value="${d?.cantidad || ''}" placeholder="0,00"></div></div>`
      + `<div class="fr"><div class="fg"><label>${t('field.date')}</label><input type="date" id="dedF" value="${d?.fecha || todayStr()}"></div>`
      + `<div class="fg"><label>${t('field.note')}</label><input type="text" id="dedD" value="${esc(d?.descripcion || '')}" placeholder="${t('ph.detail')}"></div></div>`
      + `<div class="ma"><button class="bt" onclick="App.cm()">${t('btn.cancel')}</button><button class="bt bt-p" onclick="App.saveDed('${dedId || ''}')">${isE ? t('btn.save') : t('btn.add')}</button></div>`);
  },

  saveDed(dedId) {
    const cant = parseNum(document.getElementById('dedA').value) || 0;
    if (cant <= 0) return;
    const data = {
      categoria: document.getElementById('dedCat').value,
      descripcion: document.getElementById('dedD').value.trim(),
      cantidad: cant,
      fecha: document.getElementById('dedF').value || todayStr()
    };
    if (dedId) D.upDed(dedId, data);
    else { data.id = uid(); D.addDed(data); }
    this.cm(); this.rGas();
  },

  delDed(dedId) {
    const d = D.ded(dedId);
    if (!d) return;
    const label = d.descripcion || DEDUCIBLE_CAT[d.categoria] || d.categoria;
    if (!confirm(t('renta.deleteConfirm', label))) return;
    D.delDed(dedId);
    this.rGas();
  },


});
