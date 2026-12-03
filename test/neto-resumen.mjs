/* Neto del resumen de Dineros / Info: base facturada − gastos sin el IVA que se recupera
 * − IRPF retenido − pago 130. Mismo resultado que el dinero que de verdad te queda después
 * de pagar 303 y 130. Por mes, trimestre y año. El 130 acumula desde enero como el real:
 * los meses suman su trimestre y los trimestres el año.
 * Ejecutar: node test/neto-resumen.mjs */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const mem = {};
const ctx = {
  console,
  localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } },
  navigator: { language: 'es' }, window: {}, document: undefined
};
vm.createContext(ctx);
for (const f of ['utils.js', 'colors.js', 'billing.js', 'store.js', 'fiscal.js']) vm.runInContext(read(f), ctx, { filename: f });
const { D, B, F } = vm.runInContext('({ D, B, F })', ctx);

const fac = (id, fecha, base, num, irpf = 15) => ({ id, nombre: id, clienteId: 'c1', estado: 'completado', fechas: { inicio: fecha }, horas: [],
  facturacion: { modo: 'desde_base', baseImponible: base, iva: 21, irpf, facturaFecha: fecha, facturaNum: num, cobros: [] } });
const load = (projects, gastos) => D.load({
  version: 4, clientes: [{ id: 'c1', nombre: 'Cliente', nif: 'B12345678' }], deducibles: [], presupuestos: [], facturas: [],
  settings: { emisor: { nombre: 'Yo', nif: '12345678Z' }, defaultIva: 21, defaultIrpf: 15, fiscal: { eds: false } },  /* sin el 5 %: cuentas redondas */
  projects, gastos
});

/* 1. Factura 1000 + 210 IVA − 150 retenido; gasto 100 + 21 IVA deducible.
 *    Dinero real: entra 1060, sale 121 de gasto, 189 de 303 (210 − 21), 30 de 130 → 720. */
load([fac('p1', '2026-03-10', 1000, 1)], [{ id: 'g', nombre: 'g', categoria: 'otro', desgravable: true, tipoIva: 21, zonaFiscal: 'es',
  entradas: [{ id: 'e', fecha: '2026-03-15', base: 100, iva: 21, irpf: 0, total: 121, tipoIva: 21 }] }]);
for (const [type, m] of [['mes', 2], ['trim', 0], ['año', 0]]) {
  const s = B.financialSummary(type, 2026, m);
  assert.equal(s.facturado, 1000, `${type}: base facturada`);
  assert.equal(s.gastosTotal, 100, `${type}: gasto sin el IVA que vuelve`);
  assert.equal(s.retenciones, 150, `${type}: retenido`);
  assert.equal(s.pago130, 30, `${type}: 20 % de 900 − 150`);
  assert.equal(s.neto, 720, `${type}: neto = dinero que queda`);
}
assert.equal(B.financialSummary('mes', 2026, 1).neto, 0, 'febrero vacío');

/* 2. Con gastos grandes el 130 sale negativo → 0, y el retenido sigue restando */
load([fac('p1', '2026-03-10', 1000, 1)], [{ id: 'g', nombre: 'g', categoria: 'otro', desgravable: true, tipoIva: 21, zonaFiscal: 'es',
  entradas: [{ id: 'e', fecha: '2026-03-15', base: 600, iva: 126, irpf: 0, total: 726, tipoIva: 21 }] }]);
const s2 = B.financialSummary('trim', 2026, 0);
assert.equal(s2.pago130, 0, '20 % de 400 = 80 < 150 retenido → 0');
assert.equal(s2.neto, 1000 - 600 - 150, 'neto sin pago 130');

/* 3. Gasto no desgravable: su IVA no vuelve, cuenta entero como gasto pero no baja el 130 */
load([fac('p1', '2026-03-10', 1000, 1)], [{ id: 'g', nombre: 'g', categoria: 'otro', desgravable: false, tipoIva: 21, zonaFiscal: 'es',
  entradas: [{ id: 'e', fecha: '2026-03-15', base: 100, iva: 21, irpf: 0, total: 121, tipoIva: 21 }] }]);
const s3 = B.financialSummary('trim', 2026, 0);
assert.equal(s3.gastosTotal, 121);
assert.equal(s3.pago130, 50, '20 % de 1000 − 150');
assert.equal(s3.neto, 1000 - 121 - 150 - 50);

/* 4. Acumulado: el 1T en pérdidas rebaja el 130 del 2T (solo con el periodo saldría 400) */
const g4 = (fecha, base) => ({ id: 'g' + fecha, nombre: 'g', categoria: 'otro', desgravable: true, tipoIva: 21, zonaFiscal: 'es',
  entradas: [{ id: 'e', fecha, base, iva: 0, irpf: 0, total: base, tipoIva: 0 }] });
load([fac('p2', '2026-05-10', 2000, 1, 0), fac('p3', '2026-08-10', 1000, 2, 0)], [g4('2026-02-10', 1000)]);
const p130 = (type, m) => B.financialSummary(type, 2026, m).pago130;
assert.equal(p130('trim', 0), 0, '1T en pérdidas');
assert.equal(p130('trim', 3), 200, '2T: 20 % de (2000 − 1000)');
assert.equal(p130('trim', 6), 200, '3T: 20 % de 2000 − 200 ya pagado');
assert.equal(p130('año', 0), 400, 'año = suma de trimestres');
assert.equal(p130('mes', 4), 200, 'mayo lleva el 130 del 2T');
assert.equal(p130('mes', 5), 0, 'junio no añade');
const meses = [...Array(12).keys()].reduce((s, k) => s + p130('mes', k), 0);
assert.equal(Math.round(meses * 100) / 100, 400, 'los meses suman el año');
assert.equal(p130('trim', 3), F.calc130Year(2026, 1)[1].c19, 'trimestre = casilla 19 del 130 de la app');

/* 5. Cobro sin factura (una beca): cuenta en el neto por fecha de cobro, no en el 130 */
const beca = { id: 'beca', nombre: 'Beca', estado: 'activo', horas: [],
  facturacion: { modo: 'desde_base', baseImponible: 5000, iva: 0, irpf: 0, facturaFecha: null, facturaNum: null,
    cobros: [{ id: 'c', fecha: '2026-01-15', cantidad: 5000 }] } };
load([beca, fac('p1', '2026-03-10', 1000, 1)], []);
const s5 = B.financialSummary('trim', 2026, 0);
assert.equal(s5.sinFactura, 5000, 'la beca sale aparte');
assert.equal(s5.facturado, 1000, 'no se suma a lo facturado');
assert.equal(s5.pago130, 50, '130 solo con la factura: 20 % de 1000 − 150');
assert.equal(s5.neto, 5000 + 1000 - 150 - 50);
assert.equal(B.financialSummary('mes', 2026, 0).neto, 5000, 'enero: solo la beca');

console.log('neto-resumen: OK');
