// 操作画面。状態は持たず、app の値を表示し、app に命令を渡すだけ。
import { words, layers as layerList, parents } from './text.mjs';
import { groups, settings, board, isColor } from './settings.mjs';
import { peeks } from './renderer.mjs';

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const icon = d => { const n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.setAttribute('viewBox', '0 0 24 24'); n.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(n.namespaceURI, 'path'); p.setAttribute('d', d); n.append(p); return n; };

export function createUI(app, asked) {
  let lang = asked === 'en' ? 'en' : 'ja', tab = 'layers';
  const t = () => words[lang], compact = matchMedia('(max-width: 820px), (max-height: 520px)');
  const switches = new Map(), sliders = new Map(), lookButtons = [], passButtons = new Map();
  const panel = $('#panel');

  function open(value) { panel.classList.toggle('open', value); $('#expand').setAttribute('aria-expanded', String(value)); $('#sheet').inert = !value; }
  $('#expand').onclick = () => open(!panel.classList.contains('open'));
  document.addEventListener('pointerdown', e => { if (compact.matches && !panel.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') app.tour.stage !== null ? (app.endTour(), app.setAll(true)) : open(false); });
  $('#play').onclick = () => { if (compact.matches) open(false); app.toggleTour(); };
  $('#lang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; const u = new URL(location); u.searchParams.set('lang', lang); history.replaceState(null, '', u); build(); };

  function slider(key) {
    const item = settings.find(s => s[0] === key), [, ja, en, value, min, max] = item, color = isColor(value);
    const input = el('input', color ? { type: 'color' } : { type: 'range', min, max, step: (max - min) / 200 }), out = el('output');
    const row = el('label', { className: color ? 'tint' : 'slide' }, el('span', { textContent: lang === 'ja' ? ja : en }), out, input);
    input.oninput = () => { app.setValue(key, color ? input.value : +input.value); sync(); };
    if (!sliders.has(key)) sliders.set(key, []);
    sliders.get(key).push({ input, out, color });
    return row;
  }
  function choose(name) {
    tab = name;
    for (const n of ['layers', 'tune', 'works']) { $('#tab-' + n).setAttribute('aria-selected', String(n === tab)); $('#' + n).hidden = n !== tab; }
  }
  function build() {
    const w = t(); document.documentElement.lang = lang; document.title = w.title + ' · 2d-water-fx-lab';
    switches.clear(); sliders.clear(); passButtons.clear(); lookButtons.length = 0;
    $('canvas').setAttribute('aria-label', w.canvas); $('#lang').textContent = w.other; $('#source').textContent = w.source;
    $('#expand span').textContent = w.panel; $('#looks').setAttribute('aria-label', w.looks);
    for (const n of ['layers', 'tune', 'works']) { $('#tab-' + n).textContent = w[n]; $('#tab-' + n).onclick = () => choose(n); }

    const all = el('button', { className: 'wide', id: 'all' }); all.onclick = () => app.setAll(!Object.values(app.on).every(Boolean));
    $('#layers').replaceChildren(all, ...layerList.map(([key, text, path]) => {
      const input = el('input', { type: 'checkbox' }); input.setAttribute('role', 'switch');
      input.onchange = () => app.setLayer(key, input.checked);
      const row = el('label', { className: 'layer' }, icon(path), el('span', {}, el('b', { textContent: text[lang][0] }), el('small', { textContent: text[lang][1] })), input);
      switches.set(key, { row, input }); return row;
    }));
    const reset = el('button', { className: 'wide', textContent: w.reset }); reset.onclick = () => app.setLook(app.look);
    $('#tune').replaceChildren(reset, el('h2', { textContent: w.main }), ...board.map(slider), ...groups.map(g => el('details', {}, el('summary', { textContent: g[lang] }), ...g.items.map(i => slider(i[0])))));
    $('#works').replaceChildren(el('p', { textContent: w.worksNote }), ...peeks.map(key => {
      const b = el('button', { className: 'pass' }, el('b', { textContent: w.passes[key][0] }), el('small', { textContent: w.passes[key][1] }));
      b.onclick = () => { app.peek = key; refresh(); }; passButtons.set(key, b); return b;
    }));
    $('#looks').replaceChildren(...app.looks.map((look, i) => {
      const chip = el('i'); chip.style.background = `linear-gradient(160deg,${look.swatch[0]} 0 34%,${look.swatch[1]} 34% 62%,${look.swatch[2]} 62%)`;
      const b = el('button', {}, chip, el('span', { textContent: look[lang] })); b.onclick = () => { if (app.tour.stage !== null) { app.endTour(); app.setAll(true); } app.setLook(i); };
      lookButtons.push(b); return b;
    }));
    choose(tab); if (app.values) refresh();
  }
  function sync() {
    for (const [key, list] of sliders) for (const { input, out, color } of list) {
      const v = app.values[key]; if (color) input.value = v; else { input.value = v; out.textContent = (+v).toFixed(Math.abs(input.max - input.min) > 9 ? 1 : 2); }
    }
  }
  function refresh() {
    const w = t(), { tour } = app;
    lookButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === app.look)));
    passButtons.forEach((b, key) => b.setAttribute('aria-pressed', String(key === app.peek)));
    for (const [key, { row, input }] of switches) {
      const need = parents[key] && !app.on[parents[key]];
      input.checked = app.on[key]; input.disabled = !!need;
      row.title = need ? w.need(layerList.find(l => l[0] === parents[key])[1][lang][0]) : '';
      const now = tour.stage !== null && layerList[tour.stage]?.[0] === key; row.classList.toggle('now', now);
      if (now && panel.classList.contains('open') && tab === 'layers') row.scrollIntoView({ block: 'nearest' });
    }
    const all = $('#all'); if (all) all.textContent = Object.values(app.on).every(Boolean) ? w.none : w.all;
    const text = app.peek !== 'final' ? w.passes[app.peek] : tour.stage === null ? (app.look ? [app.looks[app.look][lang], app.looks[app.look].about[lang]] : [w.title, w.hint]) : tour.stage < 0 ? w.flat : layerList[tour.stage][1][lang];
    $('h1').textContent = text[0]; $('#about').textContent = text[1];
    $('#step').textContent = tour.stage === null ? '' : `${Math.max(0, tour.stage + 1)} / ${layerList.length}`;
    $('#play span').textContent = tour.running ? w.pause : tour.stage !== null ? w.resume : tour.done ? w.replay : w.play;
    $('#play path').setAttribute('d', tour.running ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z');
    sync();
  }
  build(); $('#status').textContent = t().loading; open(!compact.matches && innerWidth > 1100);
  return { refresh, sync, ready() { $('#status').hidden = true; document.body.classList.add('ready'); }, fail() { $('#status').textContent = t().failed; $('#status').classList.add('failed'); } };
}
