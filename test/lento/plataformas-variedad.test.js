// Prueba lenta (npm run test:lento): variedad del mundo pequeño. Con 30 semillas lejanas por bioma (mundo: true, dificultad
// 0,3 y 0,8): al menos 5 finales distintos (los 3 últimos tramos que no son llanos), ningún final en más del 35 % de las
// semillas, y al menos 6 comienzos distintos (los 3 primeros tramos tras los tejados). Todas jugables.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { Worker } = require('node:worker_threads');

const BIOMAS = ['templado', 'otono', 'desierto', 'nevado', 'volcanico'];
const N = +(process.env.SEMILLAS_VARIEDAD || 30);

const CODIGO = `
const { parentPort, workerData } = require('node:worker_threads');
const E = require(workerData.core);
const { bioma, d, n } = workerData, finales = {}, comienzos = new Set(), malos = [];
for (let k = 0; k < n; k++) {
  const sem = 1000 + k * 48611;
  const j = E.crear({ plantilla: 'plataformas', semilla: sem, bioma, dificultad: d, mundo: true }).juego;
  const noL = j.tramos.filter(t => t.tipo !== 'llano');
  const f = noL.slice(-3).map(t => t.tipo).join(' > ');
  finales[f] = (finales[f] || 0) + 1;
  const i = noL.findIndex(t => t.tipo === 'tejados');
  comienzos.add(noL.slice(i + 1, i + 4).map(t => t.tipo).join(' > '));
  if (!j.jugable) malos.push(sem);
}
parentPort.postMessage({ bioma, d, finales, comienzos: [...comienzos], malos });
`;

test(`variedad del mundo pequeño: ${N} semillas por bioma y dificultad`, { timeout: 30 * 60 * 1000 }, async () => {
  const casos = [];
  for (const bioma of BIOMAS) for (const d of [0.3, 0.8]) casos.push({ bioma, d, n: N });
  const res = await Promise.all(casos.map(c => new Promise((ok, mal) => {
    const w = new Worker(CODIGO, { eval: true, workerData: Object.assign({ core: path.join(__dirname, '../../js/escenario-core.js') }, c) });
    w.on('message', ok); w.on('error', mal);
  })));
  for (const r of res) {
    const nom = `${r.bioma} ${r.d}`, cuenta = Object.values(r.finales);
    assert.deepStrictEqual(r.malos, [], `${nom}: semillas no jugables`);
    assert.ok(cuenta.length >= 5, `${nom}: solo ${cuenta.length} finales distintos`);
    assert.ok(Math.max(...cuenta) <= 0.35 * N, `${nom}: un final sale en ${Math.max(...cuenta)} de ${N} semillas`);
    assert.ok(r.comienzos.length >= 6, `${nom}: solo ${r.comienzos.length} comienzos distintos`);
  }
});
