/* ================================================
 * TRACKR — App: Vista Calendario
 * Globales: extiende App
 * Dependencias: app.js (App base), utils.js, store.js,
 *               billing.js, colors.js, lang.js (t())
 * ================================================ */

Object.assign(App, {

  rCal() {
    if (this.calView === 'week') this.rCalWeek();
    else this.rCalMonth();
  },

  rCalMonth() {
    if (this.calY === null) { const n = new Date(); this.calY = n.getFullYear(); this.calM = n.getMonth(); }
    const year = this.calY, month = this.calM;
    const first = new Date(year, month, 1);
    const daysIn = new Date(year, month + 1, 0).getDate();
    const startDow = (first.getDay() + 6) % 7;
    const totalCells = Math.ceil((startDow + daysIn) / 7) * 7;
    const today = todayStr();
    const mKey = `${year}-${String(month + 1).padStart(2, '0')}`;

    const ps = D.ps();
    const hm = {}; let mt = 0;
    const pStats = {};

    ps.forEach(p => {
      const hex = colorHex(p.color);
      p.horas.forEach(h => {
        if (!h.fecha) return;
        if (!hm[h.fecha]) hm[h.fecha] = [];
        hm[h.fecha].push({ pid: p.id, pn: p.nombre, pc: hex, tipo: h.tipo, cant: h.cantidad, nota: h.nota });
        if (h.fecha.startsWith(mKey)) {
          mt += h.cantidad;
          if (!pStats[p.id]) pStats[p.id] = { pn: p.nombre, pc: hex, h: 0 };
          pStats[p.id].h += h.cantidad;
        }
      });
    });

    const gm = {};
    D.gs().forEach(g => {
      const gc = colorHex(g.color || 'Salmon');
      (g.entradas || []).forEach(e => {
        if (!e.fecha) return;
        if (!gm[e.fecha]) gm[e.fecha] = [];
        gm[e.fecha].push({ gn: g.nombre, gc, cant: gastoCoste(e) });
      });
    });

    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(year, month, 1 + (i - startDow));
      const ds = localDateStr(d);
      cells.push({ date: ds, num: d.getDate(), in: d.getMonth() === month && d.getFullYear() === year, today: ds === today });
    }

    let g = DIAS_SEM.map(d => `<div class="cal-dow">${d}</div>`).join('');
    cells.forEach(c => {
      const cl = ['cal-day'];
      if (!c.in) cl.push('out');
      if (c.today) cl.push('today');
      const dayTotal = (hm[c.date] || []).reduce((s, e) => s + e.cant, 0);
      const es = (hm[c.date] || []).map(e =>
        `<div class="cal-entry" style="border-left-color:${e.pc}"><span class="cal-e-ico">${e.tipo === 'trabajo' ? '💻' : '👥'}</span><span class="cal-e-h m">${e.cant}h</span><span class="cal-e-p">${esc(e.pn)}</span></div>`
      ).join('');
      const ge = (gm[c.date] || []).map(e =>
        `<div class="cal-entry cal-entry-gasto" style="border-left-color:${e.gc}"><span class="cal-e-ico">€</span><span class="cal-e-h m">${fmtMoney(e.cant)}</span><span class="cal-e-p">${esc(e.gn)}</span></div>`
      ).join('');
      g += `<div class="${cl.join(' ')}" onclick="App.calDetail('${c.date}')"><div class="cal-day-header"><span class="cal-num">${c.num}</span>${dayTotal ? `<span class="cal-day-total m">${dayTotal.toFixed(1)}h</span>` : ''}</div>${es}${ge}</div>`;
    });

    /* ── Lista de gastos del mes ── */
    const monthGastos = [];
    D.gs().forEach(gasto => {
      const gc = colorHex(gasto.color || 'Salmon');
      (gasto.entradas || []).forEach(e => {
        if (e.fecha && e.fecha.startsWith(mKey)) {
          monthGastos.push({ gn: gasto.nombre, gc, cant: gastoCoste(e), fecha: e.fecha, nota: e.nota || '' });
        }
      });
    });
    monthGastos.sort((a, b) => a.fecha.localeCompare(b.fecha));
    let mgHtml = '';
    if (monthGastos.length) {
      const mgTotal = monthGastos.reduce((s, e) => s + e.cant, 0);
      mgHtml = `<div class="cal-nt"><div class="cal-nt-title">${t('cal.monthExpenses')} <span class="m" style="font-weight:400;font-size:.78rem;color:var(--warn)">${fmtMoney(mgTotal)}</span></div><div class="hl">${monthGastos.map(e =>
        `<div class="hr" style="border-left-color:${e.gc}"><span class="hr-t">€</span><span class="hr-d">${fmtDate(e.fecha)}</span><span class="hr-a m">${fmtMoney(e.cant)}</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.gn)}</span>${e.nota ? `<span class="hr-n">${esc(e.nota)}</span>` : ''}</div>`
      ).join('')}</div></div>`;
    }

    /* ── Lista de cobros del mes ── */
    const monthCobros = [];
    ps.forEach(p => {
      B.calc(p);
      const f = p.facturacion;
      const hex = colorHex(p.color);
      (f.cobros || []).forEach(c => {
        if (c.fecha && c.fecha.startsWith(mKey)) {
          monthCobros.push({ pn: p.nombre, pc: hex, total: c.cantidad || 0, fecha: c.fecha });
        }
      });
      p.horas.forEach(h => {
        if (h.monto && h.fecha && h.fecha.startsWith(mKey)) {
          monthCobros.push({ pn: p.nombre, pc: hex, total: h.monto, fecha: h.fecha });
        }
      });
    });
    monthCobros.sort((a, b) => a.fecha.localeCompare(b.fecha));
    let mcHtml = '';
    if (monthCobros.length) {
      const mcTotal = monthCobros.reduce((s, e) => s + e.total, 0);
      mcHtml = `<div class="cal-nt"><div class="cal-nt-title">${t('cal.monthCollections')} <span class="m" style="font-weight:400;font-size:.78rem;color:var(--ok)">${fmtMoney(mcTotal)}</span></div><div class="hl">${monthCobros.map(e =>
        `<div class="hr" style="border-left-color:${e.pc}"><span class="hr-t">✓</span><span class="hr-d">${fmtDate(e.fecha)}</span><span class="hr-a m" style="color:var(--ok)">${fmtMoney(e.total)}</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.pn)}</span></div>`
      ).join('')}</div></div>`;
    }

    document.getElementById('calC').innerHTML =
      this._calHeader(`${MESES[month]} ${year}`, `${t('cal.monthTotal')} <span class="m">${fmtH(mt)}h</span>`)
      + `<div class="cal-grid">${g}</div>`
      + mgHtml + mcHtml
      + this._calGoals('month', mt, year, month)
      + this._calProjStats(pStats)
      + this._calFinancial(year, month);
  },

  rCalWeek() {
    if (!this.calWeekStart) {
      const n = new Date(); const dow = (n.getDay() + 6) % 7;
      this.calWeekStart = new Date(n.getFullYear(), n.getMonth(), n.getDate() - dow);
    }
    const ws = this.calWeekStart;
    const today = todayStr();

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i);
      const ds = localDateStr(d);
      days.push({ date: ds, num: d.getDate(), dow: DIAS_SEM[i], today: ds === today, d });
    }

    const d0 = days[0].d, d6 = days[6].d;
    const title = d0.getMonth() === d6.getMonth()
      ? `${days[0].num}–${days[6].num} ${MESES[d0.getMonth()]} ${d0.getFullYear()}`
      : `${days[0].num} ${MESES[d0.getMonth()]} – ${days[6].num} ${MESES[d6.getMonth()]} ${d6.getFullYear()}`;

    const startHour = (D.d.settings && D.d.settings.calStartHour) || 0;
    const dayAfter = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7);
    const dayAfterStr = localDateStr(dayAfter);

    const ps = D.ps();
    const hm = {}; let wt = 0;
    const pStats = {};
    const dateSet = new Set(days.map(d => d.date));
    const renderSet = new Set(dateSet);
    if (startHour > 0) renderSet.add(dayAfterStr);
    ps.forEach(p => {
      const hex = colorHex(p.color);
      p.horas.forEach(h => {
        if (!h.fecha) return;
        if (dateSet.has(h.fecha)) {
          wt += h.cantidad;
          if (!pStats[p.id]) pStats[p.id] = { pn: p.nombre, pc: hex, h: 0 };
          pStats[p.id].h += h.cantidad;
        }
        if (!renderSet.has(h.fecha)) return;
        if (!hm[h.fecha]) hm[h.fecha] = [];
        hm[h.fecha].push({ pid: p.id, hid: h.id, pn: p.nombre, pc: hex, tipo: h.tipo, cant: h.cantidad, nota: h.nota, hi: h.horaInicio });
      });
    });

    const weekGastos = [];
    D.gs().forEach(gasto => {
      const gc = colorHex(gasto.color || 'Salmon');
      (gasto.entradas || []).forEach(e => {
        if (e.fecha && dateSet.has(e.fecha)) {
          weekGastos.push({ gn: gasto.nombre, gc, cant: gastoCoste(e), fecha: e.fecha });
        }
      });
    });

    const slotH = 60;
    const colStartMins = startHour * 60;
    const colEndMins = colStartMins + 24 * 60;

    let hdr = '<div class="cal-wc"></div>';
    days.forEach(d => {
      const dayTotal = (hm[d.date] || []).reduce((s, e) => s + e.cant, 0);
      hdr += `<div class="cal-wh${d.today ? ' today' : ''}"><span class="cal-wh-dow">${d.dow}</span><span class="cal-wh-num">${d.num}</span>${dayTotal ? `<span class="cal-wh-total m">${dayTotal.toFixed(1)}h</span>` : ''}</div>`;
    })

    /* Pushear noTime entries solo una vez por evento (su columna natural di) */
    const noTimeEntries = [];
    days.forEach(d => {
      (hm[d.date] || []).forEach(e => { if (!e.hi) noTimeEntries.push({ ...e, fecha: d.date }); });
    });

    /* Distribuir eventos a columnas con split visual cuando cruzan el borde de columna */
    const colEvts = days.map(() => []);
    const pushEvt = (di, e, top, heightPx, splitFirst, splitSecond) => {
      colEvts[di].push({ ...e, top, height: heightPx, splitFirst, splitSecond });
    };
    days.forEach((d, di) => {
      const nextDate = di < 6 ? days[di + 1].date : dayAfterStr;
      /* Eventos con fecha=d y hi >= startHour */
      (hm[d.date] || []).forEach(e => {
        if (!e.hi) return;
        const [hh, mm] = e.hi.split(':');
        const mins = parseInt(hh) * 60 + parseInt(mm);
        if (mins < colStartMins) return; /* va en la columna anterior */
        const topPx = (mins - colStartMins) / 60 * slotH;
        const durMins = e.cant * 60;
        const endMins = mins + durMins;
        if (endMins > colEndMins) {
          const visibleMins = colEndMins - mins;
          pushEvt(di, e, topPx, visibleMins / 60 * slotH, true, false);
          if (di + 1 < 7) pushEvt(di + 1, e, 0, (endMins - colEndMins) / 60 * slotH, false, true);
        } else {
          pushEvt(di, e, topPx, durMins / 60 * slotH, false, false);
        }
      });
      /* Eventos con fecha=nextDate y hi < startHour (solo si startHour > 0) */
      if (startHour > 0) {
        (hm[nextDate] || []).forEach(e => {
          if (!e.hi) return;
          const [hh, mm] = e.hi.split(':');
          const mins = parseInt(hh) * 60 + parseInt(mm);
          if (mins >= colStartMins) return;
          const adjustedMins = mins + 24 * 60;
          const topPx = (adjustedMins - colStartMins) / 60 * slotH;
          const durMins = e.cant * 60;
          const endMinsAdj = adjustedMins + durMins;
          if (endMinsAdj > colEndMins) {
            const visibleMins = colEndMins - adjustedMins;
            pushEvt(di, e, topPx, visibleMins / 60 * slotH, true, false);
            if (di + 1 < 7) pushEvt(di + 1, e, 0, (endMinsAdj - colEndMins) / 60 * slotH, false, true);
          } else {
            pushEvt(di, e, topPx, durMins / 60 * slotH, false, false);
          }
        });
      }
    });

    let timeLbl = '';
    for (let i = 0; i < 24; i++) {
      const hr = (startHour + i) % 24;
      timeLbl += `<div class="cal-tl"><span>${String(hr).padStart(2, '0')}:00</span></div>`;
    }

    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const nowTop = ((nowMins - colStartMins + 24 * 60) % (24 * 60)) / 60 * slotH;
    /* Columna lógica de "ahora": si la hora real está antes de startHour, pertenece al día anterior */
    let nowDateForCol = today;
    if (startHour > 0 && nowMins < colStartMins) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      nowDateForCol = localDateStr(y);
    }

    let cols = '';
    days.forEach((d, di) => {
      const nextDate = di < 6 ? days[di + 1].date : dayAfterStr;
      let slots = '';
      for (let i = 0; i < 24; i++) {
        const hr = (startHour + i) % 24;
        const slotDate = (startHour > 0 && hr < startHour) ? nextDate : d.date;
        slots += `<div class="cal-slot" data-date="${slotDate}" data-hr="${hr}" data-min="0" data-col="${di}" data-vidx="${i * 2}"></div>`;
        slots += `<div class="cal-slot" data-date="${slotDate}" data-hr="${hr}" data-min="30" data-col="${di}" data-vidx="${i * 2 + 1}"></div>`;
      }
      let evts = '';
      colEvts[di].forEach(e => {
        const isSm = e.cant <= 0.5;
        const smCls = isSm ? ' cal-evt-sm' : '';
        const splitCls = e.splitFirst ? ' cal-evt-split-1' : (e.splitSecond ? ' cal-evt-split-2' : '');
        const ico = isSm ? '' : (e.tipo === 'trabajo' ? '💻 ' : '👥 ');
        evts += `<div class="cal-evt${smCls}${splitCls}" style="top:${e.top}px;height:${Math.max(e.height, 20)}px;--ec:${e.pc}" onclick="event.stopPropagation();App.eHour('${e.pid}','${e.hid}')"><span class="cal-evt-t">${ico}${e.cant}h</span><span class="cal-evt-n">${esc(e.pn)}</span></div>`;
      });
      const nowMarker = d.date === nowDateForCol ? `<div class="cal-now-line" style="top:${nowTop}px"><span class="cal-now-dot"></span></div>` : '';
      cols += `<div class="cal-wcol${d.today ? ' today' : ''}" data-col="${di}">${slots}${evts}${nowMarker}</div>`;
    });

    let ntHtml = '';
    if (noTimeEntries.length) {
      ntHtml = `<div class="cal-nt"><div class="cal-nt-title">${t('cal.noTime')}</div><div class="hl">${noTimeEntries.map(e =>
        `<div class="hr" style="border-left-color:${e.pc}"><span class="hr-t">${e.tipo === 'trabajo' ? '💻' : '👥'}</span><span class="hr-a m">${e.cant}h</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.pn)}</span><span class="hr-n">${esc(e.nota || '')}</span><span class="hr-e" onclick="App.eHour('${e.pid}','${e.hid}')" title="${t('btn.edit')}">&#9998;</span></div>`
      ).join('')}</div></div>`;
    }

    let wgHtml = '';
    if (weekGastos.length) {
      const wgTotal = weekGastos.reduce((s, e) => s + e.cant, 0);
      wgHtml = `<div class="cal-nt"><div class="cal-nt-title">${t('cal.weekExpenses')} <span class="m" style="font-weight:400;font-size:.78rem;color:var(--warn)">${fmtMoney(wgTotal)}</span></div><div class="hl">${weekGastos.map(e =>
        `<div class="hr" style="border-left-color:${e.gc}"><span class="hr-t">€</span><span class="hr-d">${fmtDate(e.fecha)}</span><span class="hr-a m">${fmtMoney(e.cant)}</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.gn)}</span></div>`
      ).join('')}</div></div>`;
    }

    /* ── Cobros de la semana ── */
    const weekCobros = [];
    ps.forEach(p => {
      B.calc(p);
      const f = p.facturacion;
      const hex = colorHex(p.color);
      (f.cobros || []).forEach(c => {
        if (c.fecha && dateSet.has(c.fecha)) {
          weekCobros.push({ pn: p.nombre, pc: hex, total: c.cantidad || 0, fecha: c.fecha });
        }
      });
      p.horas.forEach(h => {
        if (h.monto && h.fecha && dateSet.has(h.fecha)) {
          weekCobros.push({ pn: p.nombre, pc: hex, total: h.monto, fecha: h.fecha });
        }
      });
    });
    let wcHtml = '';
    if (weekCobros.length) {
      const wcTotal = weekCobros.reduce((s, e) => s + e.total, 0);
      wcHtml = `<div class="cal-nt"><div class="cal-nt-title">${t('cal.weekCollections')} <span class="m" style="font-weight:400;font-size:.78rem;color:var(--ok)">${fmtMoney(wcTotal)}</span></div><div class="hl">${weekCobros.map(e =>
        `<div class="hr" style="border-left-color:${e.pc}"><span class="hr-t">✓</span><span class="hr-d">${fmtDate(e.fecha)}</span><span class="hr-a m" style="color:var(--ok)">${fmtMoney(e.total)}</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.pn)}</span></div>`
      ).join('')}</div></div>`;
    }

    /* ── Mobile stacked view ── */
    let mobileWeek = `<div class="cal-week-mobile">`;
    days.forEach((d, di) => {
      const dayEntries = hm[d.date] || [];
      const dayGastos = weekGastos.filter(g => g.fecha === d.date);
      const dayTotal = dayEntries.reduce((s, e) => s + e.cant, 0);
      mobileWeek += `<div class="cal-mday${d.today ? ' today' : ''}" onclick="App.calDetail('${d.date}')">`
        + `<div class="cal-mday-hdr"><span class="cal-mday-dow">${d.dow}</span><span class="cal-mday-num">${d.num}</span>`
        + `${dayTotal ? `<span class="cal-mday-total m">${fmtH(dayTotal)}h</span>` : ''}</div>`;
      if (dayEntries.length || dayGastos.length) {
        mobileWeek += `<div class="cal-mday-entries">`;
        dayEntries.forEach(e => {
          mobileWeek += `<div class="cal-mday-entry" style="border-left-color:${e.pc}"><span>${e.tipo === 'trabajo' ? '💻' : '👥'}</span><span class="m">${e.cant}h</span><span class="cal-mday-pn">${esc(e.pn)}</span>${e.hi ? `<span class="cal-mday-time">${e.hi}</span>` : ''}</div>`;
        });
        dayGastos.forEach(e => {
          mobileWeek += `<div class="cal-mday-entry" style="border-left-color:${e.gc}"><span>€</span><span class="m">${fmtMoney(e.cant)}</span><span class="cal-mday-pn">${esc(e.gn)}</span></div>`;
        });
        mobileWeek += `</div>`;
      }
      mobileWeek += `</div>`;
    });
    mobileWeek += `</div>`;

    document.getElementById('calC').innerHTML =
      this._calHeader(title, `${t('cal.weekTotal')} <span class="m">${fmtH(wt)}h</span>`)
      + `<div class="cal-week" style="--slot-h:${slotH}px"><div class="cal-week-hdr">${hdr}</div><div class="cal-week-body"><div class="cal-week-tl">${timeLbl}</div>${cols}</div></div>`
      + mobileWeek
      + ntHtml + wgHtml + wcHtml
      + this._calGoals('week', wt, ws.getFullYear(), ws.getMonth())
      + this._calProjStats(pStats)
      + this._calFinancial(ws.getFullYear(), ws.getMonth());

    this._calWeekDrag(startHour, slotH);
  },

  _calHeader(title, stat) {
    const isM = this.calView === 'month';
    return `<div class="cal-hd"><button class="bt bt-s" onclick="App.calPrev()">&larr;</button>`
      + `<span class="cal-title">${title}</span>`
      + `<button class="bt bt-s" onclick="App.calNext()">&rarr;</button>`
      + `<button class="bt bt-s" onclick="App.calToday()">${t('cal.today')}</button>`
      + `<div class="cal-vt"><button class="cal-vb${isM ? ' on' : ''}" onclick="App.calSetView('month')">${t('cal.month')}</button><button class="cal-vb${!isM ? ' on' : ''}" onclick="App.calSetView('week')">${t('cal.week')}</button></div>`
      + `<span class="cal-add-hour" style="display:flex;gap:.5rem;flex-wrap:wrap">${this.timerBtn()}<button class="bt bt-s" onclick="App.calAddHour('','')">${t('btn.addHourCal')}</button></span>`
      + `</div>`
      + `<div class="cal-stat"><span class="cal-stat-l">${stat}</span></div>`;
  },

  _calGoals(view, actual, year, month) {
    const tgt = D.d.settings.targets;
    if (!tgt) return '';
    const goals = [];
    let weeklyHtml = '';

    if (view === 'month') {
      if (tgt.horasMes) goals.push({ label: t('cal.hoursMonth'), actual, target: tgt.horasMes, unit: 'h' });
      else if (tgt.horasSemana) goals.push({ label: t('cal.hoursMonth'), actual, target: Math.round(tgt.horasSemana * 4.33), unit: 'h', derived: `${tgt.horasSemana}h/sem × 4.33` });

      /* ── Mini-barras semanales ── */
      if (tgt.horasSemana) {
        const daysIn = new Date(year, month + 1, 0).getDate();
        const weeks = [];
        let ws = 1;
        while (ws <= daysIn) {
          const d = new Date(year, month, ws);
          const dow = (d.getDay() + 6) % 7; /* 0=lun */
          const we = Math.min(ws + (6 - dow), daysIn);
          const nDays = we - ws + 1;
          weeks.push({ from: ws, to: we, nDays, h: 0 });
          ws = we + 1;
        }
        /* Sum hours per week */
        const mKey = `${year}-${String(month + 1).padStart(2, '0')}`;
        D.ps().forEach(p => {
          p.horas.forEach(h => {
            if (!h.fecha || !h.fecha.startsWith(mKey)) return;
            const day = parseInt(h.fecha.split('-')[2]);
            const w = weeks.find(w => day >= w.from && day <= w.to);
            if (w) w.h += h.cantidad;
          });
        });

        const target = tgt.horasSemana;
        weeklyHtml = `<div style="margin-bottom:.6rem"><div style="display:flex;justify-content:space-between;font-size:.78rem;margin-bottom:.25rem"><span style="color:var(--t2)">${t('cal.hoursWeek')}</span><span style="color:var(--t3);font-size:.7rem">${t('cal.target', target + 'h')}</span></div><div class="cal-wseg">`;
        weeks.forEach(w => {
          const adjTarget = target * w.nDays / 7;
          const pct = Math.min(adjTarget > 0 ? (w.h / adjTarget * 100) : 0, 100).toFixed(1);
          const widthPct = (w.nDays / daysIn * 100).toFixed(1);
          weeklyHtml += `<div class="cal-wseg-item" style="width:${widthPct}%"><div class="cal-wseg-bar" title="${fmtH(w.h)}h (${w.from}–${w.to})"><div class="cal-wseg-fill" style="width:${pct}%"></div></div><span class="cal-wseg-lbl">${w.from}–${w.to}</span></div>`;
        });
        weeklyHtml += `</div></div>`;
      }

      if (tgt.ingresosMes) {
        let income = 0;
        D.ps().forEach(p => {
          B.calc(p); const f = p.facturacion;
          (f.cobros || []).forEach(c => { if (c.fecha && inPeriod(c.fecha, 'mes', year, month)) income += c.cantidad || 0; });
          p.horas.forEach(h => { if (h.monto && h.fecha && inPeriod(h.fecha, 'mes', year, month)) income += h.monto; });
        });
        goals.push({ label: t('cal.income'), actual: income, target: tgt.ingresosMes, unit: '€' });
      }
    } else {
      if (tgt.horasSemana) goals.push({ label: t('field.hours'), actual, target: tgt.horasSemana, unit: 'h' });
    }
    if (!goals.length && !weeklyHtml) return `<div class="cal-ps" style="margin-top:1rem"><span style="font-size:.78rem;color:var(--t3)">${t('cal.noGoals')} <a href="#" onclick="event.preventDefault();App.go('cfg')" style="color:var(--t2)">${t('cal.configureLink')}</a></span></div>`;

    let html = `<div class="cal-ps" style="margin-top:1.25rem"><div class="cal-ps-title">${t('cal.goals')}</div>`;
    goals.forEach(g => {
      const pct = g.target > 0 ? (g.actual / g.target * 100) : 0;
      const barColor = pct >= 100 ? 'pbar-ok' : pct >= 50 ? 'pbar-neutral' : 'pbar-warn';
      const valStr = g.unit === '€' ? fmtMoney(g.actual) : `${fmtH(g.actual)}${g.unit}`;
      const tgtStr = g.unit === '€' ? fmtMoney(g.target) : `${g.target}${g.unit}`;
      html += `<div style="margin-bottom:.6rem"><div style="display:flex;justify-content:space-between;font-size:.78rem;margin-bottom:.25rem"><span style="color:var(--t2)">${g.label}${g.derived ? ` <span style="color:var(--t3);font-size:.7rem">(${g.derived})</span>` : ''}</span><span class="m" style="color:var(--t1)">${valStr} / ${tgtStr}</span></div><div class="pbar"><div class="pbar-fill ${barColor}" style="width:${Math.min(pct, 100).toFixed(1)}%"></div></div></div>`;
    });
    html += weeklyHtml;
    return html + '</div>';
  },

  _calProjStats(pStats) {
    const list = Object.entries(pStats).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.h - a.h);
    if (!list.length) return '';
    return `<div class="cal-ps"><div class="cal-ps-title">${t('cal.projectsInPeriod')}</div><div class="cal-ps-list">${
      list.map(p => `<div class="cal-ps-item cal-ps-click" onclick="App.go('det','${p.id}')"><span class="cal-ps-dot" style="background:${p.pc}"></span><span class="cal-ps-name">${esc(p.pn)}</span><span class="cal-ps-h m">${fmtH(p.h)}h</span></div>`).join('')
    }</div></div>`;
  },

  _calFinancial(year, month) {
    let cobrado = 0, horas = 0, gastosTotal = 0;
    D.ps().forEach(p => {
      B.calc(p);
      (p.facturacion.cobros || []).forEach(c => { if (c.fecha && inPeriod(c.fecha, 'mes', year, month)) cobrado += c.cantidad || 0; });
      p.horas.forEach(h => {
        if (h.fecha && inPeriod(h.fecha, 'mes', year, month)) { horas += h.cantidad; if (h.monto) cobrado += h.monto; }
      });
    });
    D.gs().forEach(g => { (g.entradas || []).forEach(e => { if (e.fecha && inPeriod(e.fecha, 'mes', year, month)) gastosTotal += gastoCoste(e); }); });
    if (cobrado === 0 && gastosTotal === 0) return '';
    const neto = cobrado - gastosTotal;
    const eurH = horas > 0 ? neto / horas : 0;
    return `<div class="cal-ps" style="margin-top:1.25rem"><div class="cal-ps-title">${t('cal.monthSummary')}</div>`
      + `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:.5rem;font-size:.82rem">`
      + `<div><span style="color:var(--t3)">${t('cal.collected')}</span><div class="m" style="color:var(--ok)">${fmtMoney(cobrado)}</div></div>`
      + `<div><span style="color:var(--t3)">${t('cal.expensesLabel')}</span><div class="m" style="color:var(--warn)">-${fmtMoney(gastosTotal)}</div></div>`
      + `<div><span style="color:var(--t3)">${t('cal.net')}</span><div class="m" style="color:${neto >= 0 ? 'var(--ok)' : 'var(--bad)'}">${fmtMoney(neto)}</div></div>`
      + `<div><span style="color:var(--t3)">${t('cal.realEurH')}</span><div class="m">${fmtNum(eurH)} &euro;/h</div></div>`
      + `</div></div>`;
  },

  _calWeekDrag(startHour, slotH) {
    const wkBody = document.querySelector('.cal-week-body');
    if (!wkBody) return;

    const colStartMins = startHour * 60;
    const colSpanMins = 24 * 60;

    let drag = null;

    /* Píxel Y dentro de la columna → minutos visuales desde el top de la columna */
    const visMinFromY = (y, wcol) => {
      const rect = wcol.getBoundingClientRect();
      return Math.max(0, Math.min(colSpanMins, Math.floor((y - rect.top) / slotH * 60)));
    };

    /* Slot data-hr/data-min → minutos visuales desde el top de la columna */
    const slotVisMin = (slot) => {
      const real = parseInt(slot.dataset.hr) * 60 + parseInt(slot.dataset.min);
      return (real - colStartMins + colSpanMins) % colSpanMins;
    };

    const snap30 = m => Math.floor(m / 30) * 30;

    /* Minutos visuales → hora de reloj, para escribirla en el preview */
    const clock = visMin => {
      const real = (visMin + colStartMins) % colSpanMins;
      return `${String(Math.floor(real / 60)).padStart(2, '0')}:${String(real % 60).padStart(2, '0')}`;
    };
    const fmtDur = h => (h % 1 === 0 ? String(h) : String(h).replace('.', ',')) + 'h';

    const updatePreview = endVisMin => {
      if (!drag) return;
      const stVis = drag.startVisMin;
      let etVis = snap30(endVisMin) + 30;
      if (etVis <= stVis) etVis = stVis + 30;
      if (etVis > colSpanMins) etVis = colSpanMins;
      drag.preview.style.top = (stVis / 60 * slotH) + 'px';
      drag.preview.style.height = Math.max(((etVis - stVis) / 60) * slotH, 15) + 'px';
      /* Sin esto no sabes si arrancaste en la :00 o en la :30 */
      drag.label.textContent = `${clock(stVis)} – ${clock(etVis)} · ${fmtDur((etVis - stVis) / 60)}`;
      drag.endVisMin = etVis;
    };

    const finishDrag = () => {
      if (!drag) return;
      const d = drag; drag = null;
      document.removeEventListener('mousemove', onDocMove);
      document.removeEventListener('mouseup', onDocUp);
      if (d.preview.parentNode) d.preview.remove();
      const dur = (d.endVisMin - d.startVisMin) / 60;
      App.calAddHour(d.date, `${String(d.startHr).padStart(2, '0')}:${String(d.startMin).padStart(2, '0')}`, dur > 0 ? dur : 0.5);
    };

    const onDocMove = ev => {
      if (!drag) return;
      ev.preventDefault();
      updatePreview(visMinFromY(ev.clientY, drag.wcol));
    };
    const onDocUp = () => finishDrag();

    wkBody.addEventListener('mousedown', ev => {
      const slot = ev.target.closest('.cal-slot');
      if (!slot) return;
      ev.preventDefault();
      const wcol = slot.closest('.cal-wcol');
      const pv = document.createElement('div');
      pv.className = 'cal-drag-pv';
      const lb = document.createElement('span');
      lb.className = 'cal-drag-pv-t';
      pv.appendChild(lb);
      wcol.appendChild(pv);
      const startVisMin = slotVisMin(slot);
      drag = {
        startHr: parseInt(slot.dataset.hr),
        startMin: parseInt(slot.dataset.min),
        date: slot.dataset.date,
        startVisMin,
        preview: pv,
        label: lb,
        wcol,
        endVisMin: startVisMin + 30
      };
      updatePreview(startVisMin);
      document.addEventListener('mousemove', onDocMove);
      document.addEventListener('mouseup', onDocUp);
    });
  },

  calSetView(v) { T.ev('nav', 'cal_view', v); this.calView = v; this.rCal(); },
  calPrev() {
    if (this.calView === 'week') { const ws = this.calWeekStart; this.calWeekStart = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() - 7); }
    else { this.calM--; if (this.calM < 0) { this.calM = 11; this.calY--; } }
    this.rCal();
  },
  calNext() {
    if (this.calView === 'week') { const ws = this.calWeekStart; this.calWeekStart = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7); }
    else { this.calM++; if (this.calM > 11) { this.calM = 0; this.calY++; } }
    this.rCal();
  },
  calToday() {
    const n = new Date(); this.calY = n.getFullYear(); this.calM = n.getMonth();
    const dow = (n.getDay() + 6) % 7;
    this.calWeekStart = new Date(n.getFullYear(), n.getMonth(), n.getDate() - dow);
    this.rCal();
  },

  calDetail(ds) {
    const ps = D.ps(), es = [];
    ps.forEach(p => { const hex = colorHex(p.color); p.horas.forEach(h => { if (h.fecha === ds) es.push({ ...h, pn: p.nombre, pc: hex, pid: p.id }); }); });
    const tot = es.reduce((s, e) => s + e.cantidad, 0);
    const withTime = es.filter(e => e.horaInicio).sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    const noTime = es.filter(e => !e.horaInicio);

    let body = '';
    if (withTime.length) {
      body += `<div class="hl">${withTime.map(e =>
        `<div class="hr" style="border-left-color:${e.pc}"><span class="hr-d m" style="min-width:45px">${esc(e.horaInicio)}</span><span class="hr-t">${e.tipo === 'trabajo' ? '💻' : '👥'}</span><span class="hr-a m">${esc(e.cantidad)}h</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.pn)}</span><span class="hr-n">${esc(e.nota || '')}</span><span class="hr-e" onclick="App.cm();App.eHour('${e.pid}','${e.id}')" title="${t('btn.edit')}">&#9998;</span><span class="hr-e" onclick="App.cm();App.go('det','${e.pid}')" title="Ver proyecto">&rarr;</span></div>`
      ).join('')}</div>`;
    }
    if (noTime.length) {
      body += `<div style="margin-top:.75rem;font-size:.72rem;color:var(--t3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:.4rem">${t('cal.noTime')}</div>`
        + `<div class="hl">${noTime.map(e =>
          `<div class="hr" style="border-left-color:${e.pc}"><span class="hr-t">${e.tipo === 'trabajo' ? '💻' : '👥'}</span><span class="hr-a m">${esc(e.cantidad)}h</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.pn)}</span><span class="hr-n">${esc(e.nota || '')}</span><span class="hr-e" onclick="App.cm();App.eHour('${e.pid}','${e.id}')" title="${t('btn.edit')}">&#9998;</span><span class="hr-e" onclick="App.cm();App.go('det','${e.pid}')" title="Ver proyecto">&rarr;</span></div>`
        ).join('')}</div>`;
    }
    if (!es.length) body += `<div class="es"><div class="tx">${t('cal.noHoursDay')}</div></div>`;

    const dayGastos = [];
    D.gs().forEach(gasto => {
      const gc = colorHex(gasto.color || 'Salmon');
      (gasto.entradas || []).forEach(e => {
        if (e.fecha === ds) dayGastos.push({ gn: gasto.nombre, gc, cant: gastoCoste(e), nota: e.nota || '' });
      });
    });
    if (dayGastos.length) {
      body += `<div style="margin-top:.75rem;font-size:.72rem;color:var(--t3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:.4rem">${t('cal.expensesDay')}</div>`
        + `<div class="hl">${dayGastos.map(e =>
          `<div class="hr" style="border-left-color:${e.gc}"><span class="hr-t">€</span><span class="hr-a m">${fmtMoney(e.cant)}</span><span style="color:var(--t1);font-size:.82rem;flex:1">${esc(e.gn)}</span><span class="hr-n">${esc(e.nota)}</span></div>`
        ).join('')}</div>`;
    }

    this.om(`<div class="mt">${fmtDate(ds)}</div><div style="margin-bottom:.75rem;font-size:.82rem;color:var(--t3)">Total: <span class="m">${fmtH(tot)}h</span></div>${body}<div class="ma"><button class="bt bt-p" onclick="App.cm();App.calAddHour('${ds}','')">${t('btn.addHourCal')}</button><button class="bt" onclick="App.cm()">${t('btn.close')}</button></div>`);
  },

  // Estados que se ocultan del desplegable por defecto (lista larga y poco editada).
  _PROJ_HIDDEN: { completado: 1, abandonado: 1 },

  // Opciones del select de proyecto, agrupadas por estado. Por defecto oculta los
  // estados de _PROJ_HIDDEN; showAll los incluye. El proyecto `selectedId` siempre
  // se muestra aunque su estado esté oculto (para no perder el valor en edición).
  _projOptions(selectedId, showAll) {
    const ps = D.ps();
    const groups = {};
    ps.forEach(p => { if (!groups[p.estado]) groups[p.estado] = []; groups[p.estado].push(p); });
    const labels = { potencial: t('est.potenciales'), activo: t('est.activos'), pausado: t('est.pausados'), completado: t('est.completados'), abandonado: t('est.abandonados') };
    const selProj = selectedId ? ps.find(p => p.id === selectedId) : null;
    let html = '';
    EST_ORDER.forEach(st => {
      const g = groups[st];
      if (!g || !g.length) return;
      const hideGroup = this._PROJ_HIDDEN[st] && !showAll;
      // Si el grupo está oculto, lo incluimos solo para mostrar el proyecto seleccionado (si cae aquí).
      const list = hideGroup ? g.filter(p => selProj && p.id === selProj.id) : g;
      if (!list.length) return;
      html += `<optgroup label="${labels[st]}">`;
      list.forEach(p => {
        const cn = clienteName(p);
        html += `<option value="${p.id}" ${p.id === selectedId ? 'selected' : ''}>${esc(p.nombre)}${cn ? ' — ' + esc(cn) : ''}</option>`;
      });
      html += `</optgroup>`;
    });
    return html;
  },

  // Nº de proyectos en estados ocultos (para etiquetar el toggle).
  _hiddenProjCount() {
    return D.ps().filter(p => this._PROJ_HIDDEN[p.estado]).length;
  },

  // Checkbox "Ver completados/abandonados" bajo un select de proyecto. Vacío si no hay ocultos.
  _projToggle(selectId, withNew) {
    const n = this._hiddenProjCount();
    if (!n) return '';
    return `<label style="margin-top:.4rem;display:flex;align-items:center;gap:.4rem;cursor:pointer;text-transform:none;letter-spacing:0;font-size:.78rem;color:var(--t3)">`
      + `<input type="checkbox" onchange="App._toggleAllProj('${selectId}', this.checked, ${withNew ? 'true' : 'false'})" style="width:auto;accent-color:var(--t2)"> ${t('cal.showCompleted')} (${n})</label>`;
  },

  // Reconstruye las opciones de un select de proyecto al marcar/desmarcar el toggle,
  // preservando la selección actual. withNew añade la opción "+ Crear nuevo proyecto".
  _toggleAllProj(selectId, checked, withNew) {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const cur = sel.value;
    const selId = cur === '_new' ? '' : cur;
    sel.innerHTML = this._projOptions(selId, checked) + (withNew ? `<option value="_new">${t('btn.createNewProject')}</option>` : '');
    sel.value = cur;
  },

  calAddHour(fecha, hora, duracion) {
    const ps = D.ps();
    const dur = duracion || 1;
    const projOpts = this._projOptions();
    this.om(`<div class="mt">${t('cal.addHour')}</div>`
      + `<div class="fg"><label>${t('field.project')}</label><select id="chP" onchange="App._onCalProjChange(this.value)">${projOpts}<option value="_new">${t('btn.createNewProject')}</option></select>${this._projToggle('chP', true)}</div>`
      + `<div id="hSubW"></div>`
      + `<div id="chPNew" style="display:none;background:var(--bg3);border:1px solid var(--b1);border-radius:var(--r);padding:.75rem;margin-bottom:.85rem">`
      +   `<div class="fg"><label>${t('field.projectName')}</label><input type="text" id="chPN" placeholder="${t('ph.newProjectName')}"></div>`
      +   `<div class="fg"><label>${t('field.client')}</label><select id="chPCl" onchange="document.getElementById('chPClNew').style.display=this.value==='_new'?'block':'none'"><option value="">${t('field.noClient')}</option>${D.cls().map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}<option value="_new">${t('btn.newClientOpt')}</option></select></div>`
      +   `<div id="chPClNew" style="display:none"><div class="fg"><label>${t('field.clientName')}</label><input type="text" id="chPClN" placeholder="${t('ph.newClientName')}"></div></div>`
      + `</div>`
      + `<label>Tipo</label><div class="ts2"><div class="to on" data-type="trabajo" onclick="App.selT(this)"><span class="ic">💻</span><span class="la">${t('det.work')}</span></div><div class="to" data-type="reunion" onclick="App.selT(this)"><span class="ic">👥</span><span class="la">${t('det.meeting')}</span></div></div>`
      + `<div class="fr"><div class="fg"><label>${t('field.hours')}</label><input type="text" inputmode="decimal" id="chA" min="0.25" step="0.25" value="${dur}"></div><div class="fg"><label>${t('field.date')}</label><input type="date" id="chD" value="${fecha || todayStr()}"></div></div>`
      + `<div class="fr"><div class="fg"><label>${t('field.startTime')}</label><input type="time" id="chHI" value="${hora || ''}"></div><div class="fg"><label>${t('field.amount')}${itip('tip.horaMonto')}</label><input type="text" inputmode="decimal" id="chMo" min="0" step="0.01" placeholder="0"></div></div>`
      + `<div class="fg"><label>${t('field.note')}</label><input type="text" id="chN" placeholder="${t('ph.whatDidYouDo')}"></div>`
      + `<div class="ma"><button class="bt" onclick="App.cm()">${t('btn.cancel')}</button><button class="bt bt-p" onclick="App.saveCalH()">${t('btn.save')}</button></div>`);
    // Sin proyectos, "_new" ya viene seleccionado y onchange no dispara: mostrar el bloque del nombre.
    this._onCalProjChange(document.getElementById('chP').value);
  },

  _onCalProjChange(val) {
    document.getElementById('chPNew').style.display = val === '_new' ? 'block' : 'none';
    this._subSel(val);
  },

  saveCalH() {
    let pid = document.getElementById('chP').value;
    const subId = document.getElementById('hSub')?.value;
    const tipo = document.querySelector('#mC .to.on')?.dataset.type || 'trabajo';
    const cant = parseNum(document.getElementById('chA').value) || 0;
    const fecha = document.getElementById('chD').value || null;
    const horaInicio = document.getElementById('chHI').value || null;
    const nota = document.getElementById('chN').value.trim();
    const monto = parseNum(document.getElementById('chMo').value) || 0;
    if (cant <= 0) return;

    if (pid === '_new') {
      const pName = document.getElementById('chPN')?.value?.trim();
      if (!pName) { Toast.warn(t('msg.projectNameRequired')); return; }
      let clienteId = document.getElementById('chPCl')?.value || null;
      let projColor = 'CornflowerBlue';
      if (clienteId === '_new') {
        const clName = document.getElementById('chPClN')?.value?.trim();
        if (!clName) { Toast.warn(t('msg.clientNameRequired')); return; }
        const newCl = D.addCl({ id: uid(), nombre: clName, nombreCompleto: '', direccion1: '', direccion2: '', nif: '', color: projColor });
        clienteId = newCl.id;
      } else if (clienteId) {
        const cl = D.cl(clienteId);
        if (cl?.color) projColor = cl.color;
      } else { clienteId = null; }
      const newP = {
        id: uid(), nombre: pName, clienteId, color: projColor,
        estado: 'activo', interno: false, recurrente: false,
        fechas: { inicio: fecha, finEstimada: null, finReal: null },
        facturacion: { modo: 'gratis', baseImponible: 0, total: 0, iva: 0, irpf: 0, importeIva: 0, importeIrpf: 0, totalFactura: 0, netoRecibido: 0, ivaExcepcion: '', pagado: false, fechaPago: null, gastos: 0, facturaNum: null, facturaFecha: null },
        horas: [], notas: ''
      };
      D.add(newP);
      pid = newP.id;
    }
    if (!pid) return;
    const p = D.p(pid); if (!p) return;
    p.horas.push({ id: uid(), fecha, tipo, cantidad: cant, nota, horaInicio, monto, ...(subId && { subId }) });
    T.ev('action', 'hours_add', 'calendar');
    sortHoras(p.horas); D.up(pid, { horas: p.horas }); this.cm(); this.rCal();
  }

});
