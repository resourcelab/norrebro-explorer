/**
 * The asset workbench: every paper piece of the papercraft style, each made by the game's own code (catalogue.js),
 * so a piece can be worked on alone. Edit its file and reload.
 *
 *   (no query)         everything, in labelled rows, in 3D (bench3d.js)
 *   ?only=trees        one group (people, walker, trees, street, signs, cars, play, cemetery, walls, buildings, critters)
 *   ?only=bench        one piece
 *   ?prints            the flat artwork of the pieces drawn as one card (prints.js); combines with ?only
 *   ?mood=dusk|night   the game's other lights (3D)
 */
import { CATALOGUE, GROUPS } from './catalogue.js';
import { layout } from './layout.js';
import { showBench } from './bench3d.js';
import { showPrints } from './prints.js';
import { preloadImages } from '../assets/images.js';

await preloadImages();

const params = new URLSearchParams(location.search);
const only = params.get('only') ?? window.__WORKBENCH_ONLY ?? null; // dist/tree-lab.html opens on the tree lab
const prints = params.has('prints');
const view = layout(only);

if (prints) showPrints(view.shown);
else window.__workbench = { H: showBench(view, { whole: !only }), view };
if (only === 'bikes' && window.__WORKBENCH_ONLY) showBikeLabCard(); // the bike lab page: a short card, not the panel
else showPanel();

/** The side panel: every group and piece (a link shows it alone) with the file its code is in. */
function showPanel() {
  const query = (o, p) => `?${[o ? `only=${encodeURIComponent(o)}` : '', p ? 'prints' : ''].filter(Boolean).join('&')}`;
  const link = (o, text) => `<a href="${query(o, prints)}">${text}</a>`;
  const modes = `${link(null, 'all')} · <a href="${query(only, !prints)}">${prints ? '3D' : 'print sheet'}</a>`;
  const help = prints ? '' : ' · WASD walk · Shift run · Z zoom · drag to look';
  document.getElementById('panel').innerHTML = `<h1>Asset workbench</h1><p>${modes}${help}</p>`
    + GROUPS.map((g) => `<h2>${link(g.id, g.title)}</h2><ul>${CATALOGUE.filter((e) => e.group === g.id)
      .map((e) => `<li>${link(e.name, e.name)} <code>${e.src}</code></li>`).join('')}</ul>`).join('');
}

/** The bike lab's card: what to do, in place of the workbench's panel. */
function showBikeLabCard() {
  const panel = document.getElementById('panel');
  panel.style.cssText = 'top: 12px; right: 12px; bottom: auto; width: 250px; border-radius: 4px; box-shadow: 0 4px 14px rgba(60,30,10,.2)';
  panel.innerHTML = '<h1>Cykelværkstedet · Bike lab</h1><p>Five bikes to try: the bicycle, the Christiania, the long john, '
    + 'the short john and the e-bike.</p><p><b>WASD</b> or arrows: walk · <b>E</b> get on or off<br>On a bike: ↑ pedal · ↓ brake · '
    + '← → steer · <b>Space</b> hop<br><b>Z</b> zoom · drag to look</p>';
}
