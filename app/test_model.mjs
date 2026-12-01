// Paridade com calc.py. As expectativas vem de app/expected.json, escrito por
// `python3 calc.py --fixture`. Correr: node app/test_model.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, compute, withPreset } from './model.js';

const exp = JSON.parse(readFileSync(new URL('./expected.json', import.meta.url)));
const near = (a, b, tol, label) => {
  const ok = Math.abs(a - b) <= tol;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${a} (esperado ${b})`);
  if (!ok) process.exitCode = 1;
};

const r = compute(DEFAULTS);
const house = { ...DEFAULTS, dwelling: 'house' };
near(compute(house).qGross, exp.moradia.qGross, 0.01, 'moradia inverno W');
near(compute({ ...house, tIn: 26, tOut: 28.8 }).qNet, exp.moradia.veraoQNet, 0.01, 'moradia verão W');
assert.equal(r.geom.facadeLength, 2 * r.geom.w);
assert.equal(r.geom.roofArea, 0);
assert.equal(r.geom.groundArea, 0);
assert.equal(r.losses.roof, 0);
assert.equal(r.losses.floor, 0);
assert.equal(compute({ ...DEFAULTS, uFloor: 6, uRoof: 6 }).eSeason, r.eSeason);
assert.equal(compute({ ...DEFAULTS, area: 20, winM2: 60 }).geom.wallArea, 0);
near(r.geom.footprint, exp.base.footprint, 0.01, 'planta m2');
near(r.qGross, exp.base.qGross, 0.5, 'perdas brutas W');
near(r.gains, exp.base.gains, 0.01, 'ganhos W');
near(r.qNet, exp.base.qNet, 0.5, 'potencia a fornecer W');
near(r.eDay, exp.base.eDay, 0.01, 'kWh/dia');
near(r.tau, exp.base.tau, 0.01, 'tau h');
near(r.coastH, exp.base.coastH, 0.02, 'arrefecimento h');
near(r.eSeason, exp.base.eSeason, 3, 'epoca kWh');
near(r.eSeasonM2, exp.base.eSeasonM2, 0.1, 'kWh/m2');

const by = Object.fromEntries(r.costs.map((c) => [c.id, c.eurDay]));
for (const k of ['hp', 'wood', 'pellet', 'gas', 'el', 'but', 'fire']) {
  near(by[k], exp.base[k], 0.01, `${k} EUR/dia`);
}

near(r.quantities.woodKg, exp.base.woodKg, 0.01, 'lenha kg/dia');
near(r.quantities.butaneEveryH, exp.base.butaneEveryH, 0.1, 'botija cada h');
near(r.equiv.heaters, exp.base.heaters, 0, 'aquecedores de 2 kW');
near(r.equiv.km, exp.base.km, 0.5, 'km carro');

const reab = compute({ ...withPreset(DEFAULTS, 'reab') });
near(reab.qNet, exp.reab.qNet, 1, 'reabilitada W');
near(reab.costs.find((c) => c.id === 'el').eurDay, exp.reab.el, 0.01, 'reabilitada radiador EUR/dia');
near(reab.costs.find((c) => c.id === 'hp').eurDay, exp.reab.hp, 0.01, 'reabilitada + BC EUR/dia');

const frio = compute({ ...DEFAULTS, tOut: 0 });
near(frio.qGross, exp.frio.qGross, 2, 'a 0 C perdas W');

const med = compute({ ...DEFAULTS, tIn: 14.9 });
near(med.qNet, exp.med.qNet, 0.5, '14,9 C potencia W');
near(med.eSeason, exp.med.eSeason, 5, '14,9 C epoca kWh');
near(r.eSeason - med.eSeason, exp.med.degrau, 5, 'degrau 14,9 para 20 kWh');

const oito = compute({ ...DEFAULTS, heatHrs: 8 });
near(oito.eDay, exp.oito.eDay, 0.01, '8 h kWh/dia');
near(oito.tAvg, exp.oito.tAvg, 0.001, '8 h temperatura media');
near(oito.tMin, exp.oito.tMin, 0.001, '8 h temperatura minima');
near(oito.eSeason, exp.oito.eSeason, 5, '8 h epoca kWh');
near(oito.qPeak, exp.oito.qPeak, 0.001, '8 h potencia no periodo');
near(oito.costs.find((c) => c.id === 'el').eurDay, exp.oito.el, 0.01, '8 h electricidade EUR/dia');

// --- Verao: a mesma casa com a rua mais quente do que dentro ---
const cool = compute({ ...DEFAULTS, tIn: 26, tOut: 28.8 });
near(cool.qNet, exp.cool.qNet, 0.5, 'verao carga media W');
near(cool.eDay, exp.cool.eDay, 0.01, 'verao kWh/dia');
near(cool.eSeason, exp.cool.eSeason, 5, 'verao kWh/epoca');
near(cool.tEq, exp.cool.tEq, 0.01, 'verao temperatura de equilibrio');
near(cool.qPeak, exp.cool.qPeak, 0.001, 'verao potencia de pico kW');
assert.equal(cool.solRoof, 0);
assert.equal(cool.losses.floor, 0);
const byCool = Object.fromEntries(cool.costs.map((c) => [c.id, c.eurDay]));
for (const k of ['ac', 'hp', 'old']) near(byCool[k], exp.cool[k], 0.01, `verao ${k} EUR/dia`);

const shade40 = compute({ ...DEFAULTS, tIn: 26, tOut: 28.8, shade: 0.4 });
near(shade40.qNet, exp.cool.shade40, 0.5, 'verao com 40% de sol W');

const hot = compute({ ...DEFAULTS, tIn: 26, tOut: 35 });
for (const [k, v] of Object.entries(exp.cool.hot)) {
  near(hot.losses[k], v, 0.6, `verao 35 C ${k} W`);
}

// A plan may supply a measured envelope independently of the catalogue.
assert.deepEqual(compute(DEFAULTS, { geometry: r.geom, mode: 'heat' }), r);
const measured = { ...r.geom, wallArea: r.geom.wallArea + 10, roofArea: r.geom.footprint };
const measuredWinter = compute(DEFAULTS, { geometry: measured, mode: 'heat' });
const dT = DEFAULTS.tIn - DEFAULTS.tOut;
near(measuredWinter.qNet - r.qNet,
  (10 * DEFAULTS.uWall + measured.roofArea * DEFAULTS.uRoof) * dT * (1 + DEFAULTS.tbShare),
  0.001, 'planta medida: paredes e cobertura, W');
// Solar gains can require cooling even when the outside air is cooler.
const mild = { ...DEFAULTS, tIn: 26, tOut: 25 };
assert.equal(compute(mild).mode, 'heat');
const measuredSummer = compute(mild, { geometry: measured, mode: 'cool' });
assert.equal(measuredSummer.mode, 'cool');
assert.ok(measuredSummer.qNet > 0);
assert.ok(measuredSummer.solRoof > 0);
