import { detectEnvelope, detectRooms, measurements, roomAt, SIDES } from './scan.js?v=60cc570ef9';
import { ScanView, rectangle, inside } from './scan-view.js?v=60cc570ef9';

const PARTITION_SHARE = 0.04;
const SCALE_UNITS = { area: 'Área útil (m²)', line: 'Comprimento (m)', room: 'Área da divisão (m²)' };
const HINTS = {
  outline: 'Marca dois cantos do perímetro interior. Deixa varandas e terraços de fora.',
  exclude: 'Marca os cantos da área a retirar, por exemplo, a caixa das escadas.',
  room: 'Toca numa divisão fechada e escreve a área inscrita na planta.',
  line: 'Marca os extremos de um comprimento conhecido e escreve o valor em metros.',
  idle: 'A linha vermelha indica os lados que dão para a rua.',
};

// Owns the editable raster geometry; reports metres and square metres to the page.
export function mountEditor(root, onChange) {
  const $ = id => root.querySelector(`#${id}`);
  const canvas = $('scan'), view = new ScanView(canvas);
  let bounds, matched, candidates, calibration, mode, first, tracking, draft, cursor, exclusions, partitionShare;
  const sides = () => SIDES.filter(id => $(id).checked);
  const hint = message => { $('hint').textContent = message; };
  const paint = () => view.paint({ bounds, matched, exclusions, calibration, sides: sides(), point: first, draft, cursor });
  const zoom = () => {
    const [l, t, r, b] = bounds;
    view.zoom(bounds, Math.max(40, Math.ceil(Math.max(r - l, b - t) * 0.07)));
  };

  function changeMode(next) {
    if (next === 'line') view.zoom(null);
    else if (mode === 'line' && bounds) zoom();
    mode = next;
    first = tracking = draft = cursor = null;
    canvas.toggleAttribute('data-measuring', mode !== 'idle');
    $('outline').setAttribute('aria-pressed', String(mode === 'outline'));
    $('exclude').setAttribute('aria-pressed', String(mode === 'exclude'));
    $('scale-pick').setAttribute('aria-pressed', String(mode === 'room' || mode === 'line'));
    hint(HINTS[mode]);
    paint();
  }
  function start(next, event) {
    changeMode(next);
    if (event.detail === 0) {
      canvas.focus();
      cursor = centre();
      paint();
    } else canvas.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  function setScaleType(type) {
    $('scale-type').value = type;
    $('scale-value').value = '';
    $('scale-unit').textContent = SCALE_UNITS[type];
    $('scale-pick').hidden = type === 'area';
    calibration = null;
  }
  function enableTools() {
    for (const id of ['exclude', 'measure', 'boundaries', 'comfort']) $(id).disabled = !bounds;
    $('undo').disabled = !exclusions.length;
    $('details').hidden = !bounds;
  }
  function load(bitmap, example) {
    view.load(bitmap);
    bounds = example?.bounds ?? null;
    matched = [true, true, true, true];
    candidates = null;
    exclusions = [];
    partitionShare = example ? 0 : PARTITION_SHARE;
    setScaleType('area');
    if (example) $('scale-value').value = example.plan.area;
    for (const side of SIDES) $(side).checked = example?.sides.includes(side) ?? false;
    mode = null;
    enableTools();
    changeMode(bounds ? 'idle' : 'outline');
    onChange();
  }

  function outline(box) {
    const [l, t, r, b] = box;
    if (r - l < 80 || b - t < 80) return hint('Marca um rectângulo maior à volta do apartamento.');
    bounds = box;
    zoom();
    const { pixels, origin: [x, y] } = view.raster();
    const detection = detectEnvelope(pixels, [l - x, t - y, r - x, b - y]);
    matched = detection.matched;
    bounds = detection.bounds.map((v, i) => v + (i % 2 ? y : x));
    candidates = null;
    if ($('scale-type').value === 'room') setScaleType('room');
    exclusions = [];
    enableTools();
    changeMode('idle');
    if (matched.some(v => !v)) hint('Confirma os lados tracejados. O Calor não detectou aí uma parede.');
    onChange();
  }
  function exclude(box) {
    if (exclusions.length >= 12) return hint('Para um contorno mais recortado, indica a área e o comprimento de fachada.');
    const [a, b, c, d] = box, [x, y, u, v] = bounds;
    const clipped = [Math.max(a, x), Math.max(b, y), Math.min(c, u), Math.min(d, v)];
    if (clipped[2] - clipped[0] < 8 || clipped[3] - clipped[1] < 8) return hint('Marca uma zona dentro do contorno.');
    exclusions.push(clipped);
    enableTools();
    changeMode('idle');
    onChange();
  }
  function pickRoom(p) {
    if (!candidates) {
      const { pixels, origin } = view.raster();
      candidates = { ...detectRooms(pixels, 1), origin };
    }
    const [x, y] = candidates.origin, [l, t, a, b] = bounds;
    const r = inside(p, bounds) && roomAt(candidates, p[0] - x, p[1] - y);
    if (!r || r.floor > 0.55 * (a - l) * (b - t)) {
      return hint('Escolhe outra divisão ou marca um comprimento conhecido.');
    }
    calibration = { type: 'room', pixels: r.floor, ...view.roomOverlay(candidates, r) };
    calibrated();
  }
  function calibrated() {
    changeMode('idle');
    $('scale-value').focus();
    onChange();
  }
  function finish(p) {
    if (mode === 'room') return pickRoom(p);
    if (!first) {
      first = p;
      hint(mode === 'line' ? 'Marca o segundo extremo.' : 'Marca o canto oposto.');
    } else if (mode === 'line') {
      const length = Math.hypot(p[0] - first[0], p[1] - first[1]);
      if (length < 16) return hint('Escolhe um comprimento maior para reduzir o erro de escala.');
      calibration = { type: 'line', pixels: length, points: [first, p] };
      calibrated();
    } else {
      const box = rectangle(first, p);
      first = null;
      if (mode === 'outline') outline(box); else exclude(box);
    }
    paint();
  }
  canvas.addEventListener('pointerdown', e => {
    if (mode === 'idle' || !e.isPrimary || e.button !== 0) return;
    cursor = null;
    tracking = { id: e.pointerId, start: view.point(e), client: [e.clientX, e.clientY] };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (tracking?.id !== e.pointerId || (mode !== 'outline' && mode !== 'exclude')) return;
    draft = rectangle(first ?? tracking.start, view.point(e));
    paint();
  });
  canvas.addEventListener('pointerup', e => {
    if (tracking?.id !== e.pointerId) return;
    if (!first && (mode === 'outline' || mode === 'exclude') &&
      Math.hypot(e.clientX - tracking.client[0], e.clientY - tracking.client[1]) >= 5) first = tracking.start;
    tracking = draft = null;
    finish(view.point(e));
  });
  canvas.addEventListener('pointercancel', () => { tracking = draft = null; paint(); });
  const centre = () => [(view.frame[0] + view.frame[2]) >> 1, (view.frame[1] + view.frame[3]) >> 1];
  canvas.addEventListener('keydown', e => {
    if (mode === 'idle') return;
    if (e.key === 'Enter') { e.preventDefault(); finish(cursor ?? centre()); return; }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = Math.max(1, Math.round(view.canvas.width / canvas.clientWidth)) * (e.shiftKey ? 16 : 3);
    cursor = (cursor ?? centre()).map((p, i) => Math.max(view.frame[i], Math.min(view.frame[i + 2] - 1, p + step[i] * n)));
    paint();
  });
  canvas.addEventListener('blur', () => { cursor = null; paint(); });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'idle') changeMode(bounds ? 'idle' : 'outline'); });
  $('outline').addEventListener('click', e => start('outline', e));
  $('exclude').addEventListener('click', e => start('exclude', e));
  $('undo').addEventListener('click', () => { exclusions.pop(); enableTools(); paint(); onChange(); });
  $('scale-pick').addEventListener('click', e => start($('scale-type').value, e));
  $('scale-type').addEventListener('change', () => { setScaleType($('scale-type').value); changeMode('idle'); onChange(); });
  $('scale-value').addEventListener('input', onChange);
  for (const side of SIDES) $(side).addEventListener('change', () => { paint(); onChange(); });

  function measure() {
    if (!bounds) return { error: 'Marca o contorno do apartamento.' };
    const field = $('scale-value'), m = field.valueAsNumber;
    const knownArea = $('scale-type').value === 'area';
    if (!field.validity.valid || !Number.isFinite(m) || (!knownArea && !calibration)) {
      return { error: 'Indica uma medida para dar escala à planta.' };
    }
    const unscaled = measurements(bounds, exclusions, 1, sides(), partitionShare);
    if (unscaled.area <= 0) return { error: 'A área excluída ocupa todo o contorno.' };
    const squared = knownArea || calibration.type === 'room';
    const reference = knownArea ? unscaled.area : calibration.pixels;
    const ratio = squared ? Math.sqrt(m / reference) : m / reference;
    const area = knownArea ? m : unscaled.area * ratio ** 2;
    if (area < 10 || area > 600) return { error: 'Revê a escala e a área assinalada (10 a 600 m²).' };
    return { area, knownArea, facadeLength: unscaled.facadeLength * ratio,
      omittedArea: unscaled.omittedArea * ratio ** 2, partitionShare };
  }
  return { load, measure, paint };
}
