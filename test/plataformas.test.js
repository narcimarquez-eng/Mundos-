// El nivel de plataformas integrado en el terreno se puede pasar con el salto previsto (Escenario.SALTO)
// y los obstáculos no se pueden rodear por el valle.
const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/escenario-core.js');

function nivel(semilla) {
  const esc = E.crearVacio({ tam: 640, res: 513, semilla });
  E.generarTerreno(esc, { tipo: 'colinas', escala: 260, altura: 10, octavas: 4, semilla });
  const n = E.nivelPlataformas(esc, E.crearAzar(semilla * 31 + 7));
  return { esc, n };
}

for (const semilla of [7, 8, 123, 4242, 99]) {
  test('plataformas en el terreno, semilla ' + semilla, () => {
    const { esc, n } = nivel(semilla);
    const { eje, tramos, salto, plataformas } = n;
    const aM = (s, lat) => { const i = Math.max(0, Math.min(eje.length - 2, Math.floor(s))), f = s - i, q = eje[i]; return { x: q.x + q.tx * f - q.tz * lat, z: q.z + q.tz * f + q.tx * lat }; };
    const suelo = (s, lat) => { const q = aM(s, lat); return E.alturaEn(esc, q.x, q.z); };
    // dentro del terreno
    for (const q of eje) assert.ok(E.dentro(esc, q.x, q.z), 'la ruta se sale del terreno');
    for (const tr of tramos) {
      if (tr.tipo === 'llano' || tr.tipo === 'rampa' || tr.tipo === 'escalones') {
        // se camina: entre dos puntos seguidos (0,5 m) no hay más desnivel que un salto y el suelo sigue a la ruta
        let prev = suelo(tr.s0 + 1, 0);
        for (let s = tr.s0 + 1.5; s < tr.s1 - 1; s += 0.5) {
          const h = suelo(s, 0);
          assert.ok(h - prev < salto.alto, `${tr.tipo}: escalón de ${(h - prev).toFixed(2)} m en s=${s}`);
          prev = h;
        }
      }
      if (tr.tipo === 'grieta' || tr.tipo === 'abismo') {
        // el tajo es hondo y ancho: no se puede rodear por los lados
        const sm = (tr.s0 + tr.s1) / 2;
        assert.ok(suelo(sm, 0) < tr.h0 - 6, 'el tajo no es hondo');
        for (const lat of [-14, 14, -25, 25, -40, 40]) assert.ok(suelo(sm, lat) < tr.h0 - 6, `se puede rodear el tajo por el lado ${lat}`);
      }
      if (tr.tipo === 'grieta') {
        // el hueco a saltar (sin suelo a la altura de la ruta) no pasa del salto largo
        let hueco = 0;
        for (let s = tr.s0 - 3; s < tr.s1 + 3; s += 0.1) if (suelo(s, 0) < tr.h0 - 0.6) hueco += 0.1;
        assert.ok(hueco > 2 && hueco <= salto.largo, 'grieta de ' + hueco.toFixed(2) + ' m');
      }
      if (tr.tipo === 'abismo') {
        // cadena de plataformas: del borde a la primera, entre ellas y de la última al otro borde
        const pls = plataformas.filter(p => p.tramo === tr).sort((a, b) => a.s - b.s);
        let sPrev = tr.s0, hPrev = tr.h0;
        for (const p of pls) {
          const gap = (p.s - p.tam / 2) - sPrev;
          assert.ok(gap <= salto.largo, 'hueco entre plataformas de ' + gap.toFixed(2));
          assert.ok(p.h - hPrev <= salto.alto, 'subida entre plataformas de ' + (p.h - hPrev).toFixed(2));
          sPrev = p.s + p.tam / 2; hPrev = p.h;
        }
        assert.ok(tr.s1 - sPrev <= salto.largo, 'último salto de ' + (tr.s1 - sPrev).toFixed(2));
        assert.ok(tr.h1 - hPrev <= salto.alto, 'última subida de ' + (tr.h1 - hPrev).toFixed(2));
      }
      if (tr.tipo === 'muro') {
        // la pared no se sube andando; las repisas sí (cada una a menos de un salto de la anterior)
        assert.ok(suelo(tr.s1 + 1, 0) - suelo(tr.s1 - 6, 0) > 8, 'la pared no es alta');
        const rep = esc.elementos.filter(e => e.tipo === 'plataforma' && e.props.textura === 'madera/t01')
          .map(e => E.alturaEn(esc, e.x, e.z) + e.y + e.props.grosor).filter(h => h > tr.h0 && h < tr.h1 + 0.5).sort((a, b) => a - b);
        let h = tr.h0;
        for (const hr of rep) { assert.ok(hr - h <= salto.alto, 'repisa a ' + (hr - h).toFixed(2) + ' m'); h = hr; }
        assert.ok(tr.h1 - h <= salto.alto, 'de la última repisa arriba: ' + (tr.h1 - h).toFixed(2));
      }
    }
    assert.ok(tramos[tramos.length - 1].h1 - tramos[0].h0 > 40, 'la cumbre queda alta');
    for (const t of ['inicio', 'meta']) assert.strictEqual(esc.elementos.filter(e => e.tipo === t).length, 1);
  });
}

test('cada semilla da un nivel jugable, pida el tamaño que pida', () => {
  const combos = [[undefined, undefined], [1024, 257], [2048, 513], [256, 129]];
  for (let sem = 200; sem < 240; sem++) {
    const [tam, res] = combos[sem % combos.length];
    const esc = E.crear({ plantilla: 'plataformas', semilla: sem, tam, res });
    assert.strictEqual(esc.terreno.tam, 640); assert.strictEqual(esc.terreno.res, 513);
    assert.ok(esc.juego && esc.juego.jugable, 'semilla ' + sem + ': ' + (esc.juego && esc.juego.problemas.join(', ')));
    assert.deepStrictEqual(esc.juego.salto, E.SALTO);
    // agua en la ruta (un río en un cañón y una poza), pueblo y montañas alrededor
    const agua = esc.elementos.filter(e => e.tipo === 'agua');
    assert.ok(agua.some(a => a.props.corriente > 0) && agua.some(a => !a.props.corriente), 'semilla ' + sem + ': falta el río o la poza');
    assert.ok(esc.elementos.some(e => e.tipo === 'pueblo'), 'semilla ' + sem + ': sin pueblo');
    assert.ok(esc.elementos.filter(e => e.tipo === 'plataforma').every(e => e.props.estilo && e.props.estilo !== 'color'), 'plataformas con aspecto del decorado');
  }
  // y se conserva al guardar y abrir
  const e = E.crear({ plantilla: 'plataformas', semilla: 5 });
  const vuelta = E.deserializar(JSON.parse(JSON.stringify(E.serializar(e)))).escenario;
  assert.ok(vuelta.juego && vuelta.juego.jugable);
});
