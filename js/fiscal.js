/* ================================================
 * TRACKR — Motor fiscal (cálculo puro, sin DOM)
 * Modelos 303 y 130 a partir de los datos del store:
 * agregados por trimestre, arrastre de saldo a compensar
 * y acumulado del año. La vista (app.gastos.js) solo pinta.
 * Referencia de casillas: TODO/20-modelos-fiscales-casillas.md
 * Globales: F
 * Dependencias: store.js (D), billing.js (B), utils.js
 * ================================================ */

const F = {

  /** Casillas del 303 por tipo de IVA: [base, tipo, cuota] — numeración oficial vigente */
  CODES303: { 4: ['01', '02', '03'], 10: ['04', '05', '06'], 21: ['07', '08', '09'], 0: ['150', '151', '152'] },

  /** Config fiscal del usuario con defaults (schema en store.ensure) */
  cfg() {
    const f = D.d.settings.fiscal || {};
    return {
      eds: f.eds !== false,
      rendAnterior: (f.rendAnterior == null || f.rendAnterior === '') ? null : +f.rendAnterior,
      saldoIvaInicial: +f.saldoIvaInicial || 0,
      /* Años en cuyo 4T se pidió la devolución del saldo (en vez de compensar): { 2026: true } */
      devolver: f.devolver || {}
    };
  },

  /**
   * Datos fiscales brutos de un trimestre (q: 0-3).
   * Criterio de devengo: fecha de emisión de factura, bases sin IVA.
   * Las "deducciones" (cuota autónomos, etc.) cuentan como gasto.
   */
  quarter(y, q) { return this.periodo('trim', y, q * 3); },

  /** Lo mismo que quarter() para cualquier periodo de inPeriod ('mes' | 'trim' | 'año');
   *  porProyecto: base devengada por proyecto (para las barras del resumen de Dineros). */
  periodo(type, y, m) {
    const ivaRep = {}, ivaSop = {}, porProyecto = {};
    let ingresos = 0, gastos = 0, retenciones = 0;
    /* Operaciones exteriores (según zonaFiscal de cliente/gasto):
       extUE/extNoUE = bases de servicios a clientes fuera de España sin IVA español
       (informativas 59/120); ispUE/ispNoUE = inversión del sujeto pasivo de gastos
       con proveedor extranjero (devengado 10-13, deducible 36-37 o 28-29). */
    let extUE = 0, extNoUE = 0;
    const ispUE = { base: 0, cuota: 0, tipos: {} }, ispNoUE = { base: 0, cuota: 0, tipos: {} };
    const sinFecha = [];
    D.ps().forEach(p => {
      B.calc(p);
      const f = p.facturacion;
      p.horas.forEach(h => {
        if (h.fecha && inPeriod(h.fecha, type, y, m) && h.monto) { ingresos += h.monto; porProyecto[p.id] = (porProyecto[p.id] || 0) + h.monto; }
      });
      /* Una factura anulada no cuenta: ni ingreso, ni IVA, ni retención. */
      if (f.facturaFecha && inPeriod(f.facturaFecha, type, y, m) && f.baseImponible && D.facturaVigente(p.id)) {
        ingresos += f.baseImponible || 0;
        porProyecto[p.id] = (porProyecto[p.id] || 0) + (f.baseImponible || 0);
        retenciones += f.importeIrpf || 0;
        const zona = (p.clienteId && D.cl(p.clienteId)?.zonaFiscal) || 'es';
        if (zona !== 'es' && !(f.importeIva > 0)) {
          /* B2B exterior sin IVA español: no devenga IVA aquí; solo informativa.
             Si la factura SÍ lleva IVA español (B2C exterior) sigue la vía normal. */
          if (zona === 'ue') extUE += f.baseImponible || 0;
          else extNoUE += f.baseImponible || 0;
        } else {
          const tipo = f.iva || 0;
          if (!ivaRep[tipo]) ivaRep[tipo] = { base: 0, cuota: 0 };
          ivaRep[tipo].base += f.baseImponible || 0;
          ivaRep[tipo].cuota += f.importeIva || 0;
        }
      }
      /* Rectificativas: cada una cuenta en el trimestre de SU fecha, con signo (±),
         por la misma vía que la factura original (IVA por tipo o exterior). */
      if (f.facturaFecha && D.facturaVigente(p.id)) (f.rectificativas || []).forEach(r => {
        if (!r.fecha || !inPeriod(r.fecha, type, y, m)) return;
        ingresos += r.base || 0;
        porProyecto[p.id] = (porProyecto[p.id] || 0) + (r.base || 0);
        retenciones += r.importeIrpf || 0;
        const zona = (p.clienteId && D.cl(p.clienteId)?.zonaFiscal) || 'es';
        if (zona !== 'es' && !(f.importeIva > 0)) {
          if (zona === 'ue') extUE += r.base || 0; else extNoUE += r.base || 0;
        } else {
          const tipo = f.iva || 0;
          if (!ivaRep[tipo]) ivaRep[tipo] = { base: 0, cuota: 0 };
          ivaRep[tipo].base += r.base || 0;
          ivaRep[tipo].cuota += r.importeIva || 0;
        }
      });
      /* Facturas con importe pero sin fecha: no entran en ningún periodo */
      if (!f.facturaFecha && (f.baseImponible || 0) > 0 && f.modo !== 'gratis' && p.estado !== 'potencial') {
        sinFecha.push(p.nombre);
      }
    });
    D.gs().forEach(g => {
      if (!g.desgravable) return;
      const zona = g.zonaFiscal || 'es';
      /* Una línea por tipo de IVA (ticket mixto → varias líneas de la misma entrada) */
      (g.entradas || []).forEach(e => {
        if (!e.fecha || !inPeriod(e.fecha, type, y, m)) return;
        gastoLineasIva(g, e).forEach(l => {
          const base = l.base || 0, iva = l.iva || 0;
          if (!(base > 0 || iva > 0)) return;
          const tipo = l.tipoIva || 21;
          if (zona === 'es') {
            /* Sin IVA (cuota de autónomos, recibos, exentos): es gasto para el 130 pero no
               va al 303. Antes su base engordaba la casilla 28 sin cuota que deducir. */
            if (iva > 0) {
              if (!ivaSop[tipo]) ivaSop[tipo] = { base: 0, cuota: 0 };
              ivaSop[tipo].base += base;
              ivaSop[tipo].cuota += iva;
            }
          } else {
            /* Proveedor extranjero, factura sin IVA español → ISP: se autoliquida la
               cuota al tipo del gasto (general si el usuario dejó 0%). */
            const rate = [21, 10, 4].includes(tipo) ? tipo : 21;
            const isp = zona === 'ue' ? ispUE : ispNoUE;
            const cuota = roundMoney(base * rate / 100);
            isp.base += base;
            isp.cuota += cuota;
            if (!isp.tipos[rate]) isp.tipos[rate] = { base: 0, cuota: 0 };
            isp.tipos[rate].base += base; isp.tipos[rate].cuota += cuota;   /* el 390 lo pide por tipo */
          }
          gastos += gastoImporteFiscal(zona, base, iva);
        });
      });
    });
    const deds = D.deds().filter(d => d.fecha && inPeriod(d.fecha, type, y, m));
    gastos += deds.reduce((s, d) => s + (d.cantidad || 0), 0);
    return { ivaRep, ivaSop, ingresos, gastos, retenciones, deds, sinFecha, extUE, extNoUE, ispUE, ispNoUE, porProyecto };
  },

  /** Primer año con datos fiscales (para el arrastre de saldo IVA) */
  firstYear() {
    let min = null;
    D.ps().forEach(p => {
      const f = p.facturacion?.facturaFecha;
      if (f) { const yy = +f.slice(0, 4); if (!min || yy < min) min = yy; }
    });
    D.gs().forEach(g => (g.entradas || []).forEach(e => {
      if (e.fecha) { const yy = +e.fecha.slice(0, 4); if (!min || yy < min) min = yy; }
    }));
    return min;
  },

  /**
   * Modelo 130 del año y, trimestres 0..uptoQ — ACUMULATIVO como el modelo real:
   * casillas 01/02/06 acumuladas desde el 1 de enero; 05 = Σ07 positivas anteriores;
   * negativos de 19 se arrastran vía 15 dentro del año.
   * No soportadas (= 0): 08-11 agrícolas, 16 vivienda pre-2013, 18 complementarias.
   */
  /* ── Fórmulas puras (sin datos de la app): las usan la app y las calculadoras públicas
         /130 y /303, para que una regla no pueda cambiar en un sitio y no en el otro. ── */

  /** Casilla 13: minoración art. 110.3.c RIRPF según el rendimiento neto del año anterior */
  minoracion130(rn) {
    return rn == null || rn === '' || isNaN(rn) ? 0 : rn <= 9000 ? 100 : rn <= 10000 ? 75 : rn <= 11000 ? 50 : rn <= 12000 ? 25 : 0;
  },
  /**
   * Casillas de UN 130 a partir de lo acumulado del año:
   * c01 ingresos, gas gastos reales, eds (5 % de difícil justificación), c05 = Σ07 positivos
   * anteriores, c06 retenciones, rn rendimiento neto del año anterior, neg = negativos del
   * año pendientes de descontar (casilla 15).
   * Cada casilla se redondea a céntimos antes de seguir, como en el modelo oficial:
   * si no, 04 = 321,024 daba un 07 de 40,00 donde el presentado decía 39,99.
   */
  casillas130({ c01, gas, eds, c05 = 0, c06 = 0, rn = null, neg = 0 }) {
    /* EDS: 5 % de difícil justificación sobre la diferencia positiva, tope 2.000 €/año */
    const dj = eds ? roundMoney(Math.min(0.05 * Math.max(c01 - gas, 0), 2000)) : 0;
    const c02 = roundMoney(gas + dj);
    const c03 = roundMoney(c01 - c02);
    const c04 = c03 > 0 ? roundMoney(c03 * 0.20) : 0;
    c05 = roundMoney(c05); c06 = roundMoney(c06);
    const c07 = roundMoney(c04 - c05 - c06);
    const c12 = Math.max(c07, 0);
    const c13 = this.minoracion130(rn);
    const c14 = roundMoney(c12 - c13);
    const c15 = c14 > 0 && neg > 0 ? roundMoney(Math.min(neg, c14)) : 0;
    const c17 = roundMoney(c14 - c15);
    return { c01, c02, dj, c03, c04, c05, c06, c07, c12, c13, c14, c15, c17, c19: c17 };
  },
  /** Compensación del 303: con saldo a compensar c110, cuánto se aplica (78), lo que queda (87)
   *  y el resultado (69 = 71 en nuestro perfil). */
  compensar303(c46, c110) {
    const c78 = c46 > 0 ? roundMoney(Math.min(c110, c46)) : 0;
    return { c78, c87: roundMoney(c110 - c78), c69: roundMoney(c46 - c78) };
  },

  calc130Year(y, uptoQ, qData) {
    const cfg = this.cfg();
    const out = [];
    let acumIng = 0, acumGas = 0, acumRet = 0, pendNeg = 0;
    for (let q = 0; q <= uptoQ; q++) {
      const d = (qData && qData[q]) || this.quarter(y, q);
      acumIng += d.ingresos; acumGas += d.gastos; acumRet += d.retenciones;
      const c = this.casillas130({
        c01: acumIng, gas: acumGas, eds: cfg.eds, c06: acumRet, rn: cfg.rendAnterior, neg: pendNeg,
        c05: out.reduce((s, prev) => s + Math.max(prev.c07, 0), 0)
      });
      pendNeg -= c.c15;
      if (c.c19 < 0 && q < 3) pendNeg += -c.c19;
      out.push({ q, ...c });
    }
    return out;
  },

  /** 130 pagado en el año y hasta el final del mes mFin (0-11), acumulado desde enero como el
   *  real: trimestres cerrados con sus casillas y el trimestre en curso como si cerrase en mFin.
   *  Devuelve { total, c } con c = casillas del último trimestre contado. */
  acum130(y, mFin) {
    if (mFin < 0) return { total: 0, c: null };
    const q = Math.floor(mFin / 3), qData = [];
    for (let i = 0; i < q; i++) qData.push(this.quarter(y, i));
    const parcial = { ingresos: 0, gastos: 0, retenciones: 0 };
    for (let k = q * 3; k <= mFin; k++) {
      const d = this.periodo('mes', y, k);
      parcial.ingresos += d.ingresos; parcial.gastos += d.gastos; parcial.retenciones += d.retenciones;
    }
    qData.push(parcial);
    const r = this.calc130Year(y, q, qData);
    return { total: roundMoney(r.reduce((s, c) => s + Math.max(0, c.c19), 0)), c: r[q] };
  },

  /** Parte del 130 que corresponde a un periodo ('mes' | 'trim' | 'año'): lo acumulado al final
   *  menos lo acumulado justo antes. Trimestre = el 130 real de ese trimestre; los meses suman
   *  su trimestre y los trimestres el año (un mes puede salir negativo: rebaja el pago). */
  pago130(type, y, m) {
    const [ini, fin] = type === 'mes' ? [m, m] : type === 'trim' ? [Math.floor(m / 3) * 3, Math.floor(m / 3) * 3 + 2] : [0, 11];
    const end = this.acum130(y, fin);
    return { pago: roundMoney(end.total - this.acum130(y, ini - 1).total), c: end.c };
  },

  /**
   * Modelo 303 de (y, q) con arrastre de saldo a compensar (casillas 110/78/87)
   * desde el primer dato registrado + saldo inicial configurable.
   * En el 4T de un año marcado en cfg.devolver se pide la devolución de todo el saldo
   * (c98) y el arrastre al año siguiente empieza en cero. No modela la caducidad (4 años).
   */
  calc303(y, q, qDataOfY) {
    const cfg = this.cfg();
    /* El saldo pendiente se lleva en dos bolsas: lo generado en años anteriores y lo
       del año en curso. Al 303 le da igual; el 390 lo separa (85 y 662). Se consume
       primero lo más viejo (caduca a los 4 años). */
    let carryPrev = cfg.saldoIvaInicial, carryCur = 0;
    const first = this.firstYear() ?? y;
    let res = null;
    for (let yy = Math.min(first, y); yy <= y; yy++) {
      carryPrev += carryCur; carryCur = 0;
      const lastQ = yy === y ? q : 3;
      for (let qq = 0; qq <= lastQ; qq++) {
        const d = (yy === y && qDataOfY && qDataOfY[qq]) || this.quarter(yy, qq);
        const repCuota = Object.values(d.ivaRep).reduce((s, x) => s + x.cuota, 0);
        const sopCuota = Object.values(d.ivaSop).reduce((s, x) => s + x.cuota, 0);
        /* Las cuotas ISP (10-13) no entran: se devengan y deducen por el mismo
           importe (36-37 / 28-29), así que el 46 no cambia. Se muestran aparte. */
        /* A céntimos: sumar muchas cuotas en coma flotante dejaba restos (0,1 + 0,2 = 0,30000000000000004)
           que podían hacer aparecer una casilla 110 «con saldo» de 0,00 € */
        const c46 = roundMoney(repCuota - sopCuota);
        const c110 = roundMoney(carryPrev + carryCur);
        const { c78, c87, c69 } = this.compensar303(c46, c110);  /* 78 aplicada, 87 pendiente, 69 resultado */
        const c78Prev = Math.min(c78, carryPrev);          /* …de la que viene de años anteriores */
        carryPrev = roundMoney(carryPrev - c78Prev); carryCur = roundMoney(carryCur - (c78 - c78Prev));
        if (c46 < 0) carryCur += -c46;                     /* el negativo nuevo alimenta el 110 siguiente */
        let c98 = 0;
        if (qq === 3 && cfg.devolver[yy] && carryPrev + carryCur > 0) {   /* 4T: devolución de todo el saldo */
          c98 = roundMoney(carryPrev + carryCur); carryPrev = 0; carryCur = 0;
        }
        res = { c46, c110, c78, c78Prev, c87, c69, c71: c69, c98, pendCur: carryCur, carryNext: carryPrev + carryCur };
      }
    }
    return res;
  },

  /** Casillas del 390 (resumen anual) por tipo: régimen general devengado, adquisiciones
   *  intracomunitarias de servicios, deducible interior y deducible intracomunitario. */
  CODES390: {
    rep:    { 4: ['01', '02'], 10: ['03', '04'], 21: ['05', '06'], 0: ['700', '701'], 5: ['702', '703'] },
    ispUE:  { 4: ['545', '546'], 10: ['547', '548'], 21: ['551', '552'] },
    sop:    { 4: ['190', '191'], 10: ['603', '604'], 21: ['605', '606'], 5: ['724', '725'] },
    ispDed: { 4: ['587', '588'], 10: ['635', '636'], 21: ['637', '638'] }
  },

  /**
   * Modelo 390 del año y (perfil: régimen general, servicios, territorio común, sin
   * bienes de inversión ni prorrata). Devuelve importes por tipo y las casillas de
   * totales; la vista pone números y etiquetas. Lo que no se modela queda a 0 y a mano:
   * datos estadísticos (IAE), modificaciones de bases, bienes de inversión, prorrata.
   */
  calc390(y) {
    const qData = [0, 1, 2, 3].map(i => this.quarter(y, i));
    const add = (acc, src) => Object.entries(src).forEach(([tp, v]) => {
      if (!acc[tp]) acc[tp] = { base: 0, cuota: 0 };
      acc[tp].base += v.base; acc[tp].cuota += v.cuota;
    });
    const rep = {}, sop = {}, ispUE = {};
    let noUEBase = 0, noUECuota = 0, extUE = 0, extNoUE = 0;
    qData.forEach(d => {
      add(rep, d.ivaRep); add(sop, d.ivaSop); add(ispUE, d.ispUE.tipos);
      add(sop, d.ispNoUE.tipos);                 /* ISP no UE se deduce como interior (28/29 del 303) */
      noUEBase += d.ispNoUE.base; noUECuota += d.ispNoUE.cuota;
      extUE += d.extUE; extNoUE += d.extNoUE;
    });
    const sum = (o, k) => roundMoney(Object.values(o).reduce((s, x) => s + x[k], 0));
    const c33 = roundMoney(sum(rep, 'base') + sum(ispUE, 'base') + noUEBase);
    const c47 = roundMoney(sum(rep, 'cuota') + sum(ispUE, 'cuota') + noUECuota);   /* = 34: sin recargo de equivalencia */
    const c48 = sum(sop, 'base'), c49 = sum(sop, 'cuota');
    const c597 = sum(ispUE, 'base'), c598 = sum(ispUE, 'cuota');
    const c64 = roundMoney(c49 + c598);
    const c65 = roundMoney(c47 - c64);
    /* Resultado de las liquidaciones: lo que dijeron los cuatro 303 */
    let c85 = 0, c95 = 0, last = null;
    for (let q = 0; q < 4; q++) {
      last = this.calc303(y, q, qData);
      c85 += last.c78Prev;
      if (last.c71 > 0) c95 += last.c71;
    }
    c85 = roundMoney(c85); c95 = roundMoney(c95);
    const c86 = roundMoney(c65 - c85);
    const c98 = last.c98 || 0;                                               /* devolución pedida en el 4T */
    const c97 = !c98 && last.c71 < 0 ? roundMoney(-last.c71) : 0;           /* a compensar en el último periodo */
    const c662 = c98 ? 0 : roundMoney(Math.max(0, last.pendCur - c97));     /* pendiente del año fuera del 97 */
    const c99 = sum(rep, 'base');
    const c108 = roundMoney(c99 + extUE + extNoUE);
    return { rep, ispUE, sop, noUE: { base: roundMoney(noUEBase), cuota: roundMoney(noUECuota) },
      c33, c47, c48, c49, c597, c598, c64, c65, c84: c65, c85, c86, c95, c97, c98, c662,
      c99, c103: roundMoney(extUE), c110: roundMoney(extNoUE), c108,
      empty: c33 === 0 && c48 === 0 && c597 === 0 && c108 === 0 };
  }
};
