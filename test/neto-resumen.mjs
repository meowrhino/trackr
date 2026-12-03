/* Neto del resumen de Dineros / Info: base facturada − gastos sin el IVA que se recupera
 * − IRPF retenido − pago 130 (20 % del rendimiento − retenido, mínimo 0). Mismo resultado
 * que el dinero que de verdad te queda después de pagar 303 y 130. Por mes, trimestre y año.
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
const { D, B } = vm.runInContext('({ D, B })', ctx);

const fac = (id, fecha, base, num) => ({ id, nombre: id, clienteId: 'c1', estado: 'completado', fechas: { inicio: fecha }, horas: [],
  facturacion: { modo: 'desde_base', baseImponible: base, iva: 21, irpf: 15, facturaFecha: fecha, facturaNum: num, cobros: [] } });
const load = (projects, gastos) => D.load({
  version: 4, clientes: [{ id: 'c1', nombre: 'Cliente', nif: 'B12345678' }], deducibles: [], presupuestos: [], facturas: [],
  settings: { emisor: { nombre: 'Yo', nif: '12345678Z' }, defaultIva: 21, defaultIrpf: 15, fiscal: {} },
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

console.log('neto-resumen: OK');
