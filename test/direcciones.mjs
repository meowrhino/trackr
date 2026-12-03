/* Direcciones por sección: '#dineros/fiscal' ↔ vista + pestaña, '#proyecto/<id>' con id
 * validado, y lo que no es una dirección de la app (un «#» suelto) se ignora.
 * Ejecutar: node test/direcciones.mjs */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
const el = () => ({ style: {}, classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {}, appendChild() {}, setAttribute() {} });
const ctx = {
  console, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, navigator: { language: 'es' },
  window: { addEventListener() {} }, document: { createElement: el, body: el(), addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] }
};
vm.createContext(ctx);
vm.runInContext(read('app.js') + '\n;globalThis.App = App;', ctx, { filename: 'app.js' });
vm.runInContext(read('app.gastos.js'), ctx, { filename: 'app.gastos.js' });
const App = ctx.App;

assert.deepEqual({ ...App._parseHash('#dineros/fiscal') }, { v: 'gas', tab: 'fis' });
assert.deepEqual({ ...App._parseHash('#dineros') }, { v: 'gas', tab: undefined }, 'sin pestaña: la última usada');
assert.deepEqual({ ...App._parseHash('#facturas') }, { v: 'fac' });
assert.deepEqual({ ...App._parseHash('#proyecto/b16c-e17d-5313') }, { v: 'det', d: 'b16c-e17d-5313' });
assert.deepEqual({ ...App._parseHash('#proyecto/x"onclick') }, { v: 'dash' }, 'id raro → Proyectos');
assert.equal(App._parseHash(''), null, 'un «#» suelto no es una dirección');
assert.equal(App._parseHash('#nada'), null);

/* Ida y vuelta: cada vista vuelve a sí misma */
for (const v of Object.keys(App.ROUTES).filter(v => v !== 'det')) assert.equal(App._parseHash(App._hashFor(v)).v, v, v);
App.cp = 'abc-123'; assert.equal(App._hashFor('det'), '#proyecto/abc-123');
App._dt = 'gas'; assert.equal(App._hashFor('gas'), '#dineros/gastos');

console.log('direcciones: OK');
