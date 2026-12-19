/** The flat style's things: each kind as a small top-down mark (a crown, a car, a bench...), at its real place. */
import { COLOURS } from './colours.js';
import { SPECIES } from '../../core/trees.js';
import { SCALE } from '../../config.js';
import { PLAY_KINDS } from '../../data/play-places.js';

export function drawThing(p, t) {
  const { g, ppu, W, H: Hh, sx, sz, trace, dot, label, turnedRect } = p;
  const r = 3; // cull with a generous radius
  if (sx(t.x) < -r * ppu - 80 || sx(t.x) > W + r * ppu + 80 || sz(t.z) < -r * ppu - 80 || sz(t.z) > Hh + r * ppu + 80) return;
  switch (t.kind) {
    case 'wall':
      g.strokeStyle = t.wall === 'hedge' ? COLOURS.hedge : COLOURS.wall;
      g.lineWidth = Math.max(1.5, (t.wall === 'hedge' ? 0.6 : 0.5) * ppu);
      trace([t.a, t.b], false);
      g.stroke();
      break;
    case 'tree': { // its real crown: the species' grown crown times this tree's size
      const S = SPECIES[t.species] ?? SPECIES.linden;
      const r = Math.max(0.35, (S.height * S.crown * t.size * SCALE) / 2);
      dot(t.x, t.z, r, COLOURS.tree[t.species] ?? COLOURS.tree.linden);
      dot(t.x - r * 0.25, t.z - r * 0.25, r * 0.45, 'rgba(255,255,255,0.18)');
      if (t.species === 'birch' || t.species === 'cherry') dot(t.x, t.z, 0.12, '#f4f0e6'); // the white trunk / blossom
      break;
    }
    case 'car': { // a car seen from above, at its real angle
      g.save();
      g.translate(sx(t.x), sz(t.z));
      g.rotate(t.yaw);
      const [L, Wd] = [t.len * ppu, t.wid * ppu];
      g.fillStyle = 'rgba(40, 30, 20, 0.25)';
      g.fillRect(-L / 2 + 1, -Wd / 2 + 1.5, L, Wd);
      g.fillStyle = COLOURS.cars[t.paint % COLOURS.cars.length];
      g.beginPath(); g.roundRect(-L / 2, -Wd / 2, L, Wd, Wd * 0.28); g.fill();
      g.fillStyle = 'rgba(120, 150, 165, 0.85)';
      g.fillRect(L * 0.06, -Wd * 0.38, L * 0.12, Wd * 0.76);
      g.fillRect(-L * 0.36, -Wd * 0.36, L * 0.08, Wd * 0.72);
      g.restore();
      break;
    }
    case 'bike': { // a parked bike from above: two wheels and the frame, along its heading; a Christiania's box in front
      g.save();
      g.translate(sx(t.x), sz(t.z));
      g.rotate(Math.atan2(Math.cos(t.heading), Math.sin(t.heading)));
      const u = ppu * 0.2; // ~1 m
      g.strokeStyle = '#2b2724';
      g.lineWidth = Math.max(1.5, u * 0.35);
      g.beginPath(); g.moveTo(-u * 1.0, 0); g.lineTo(u * 1.0, 0); g.stroke();
      g.fillStyle = '#2b2724';
      for (const k of [-1, 1]) g.fillRect(k * u * 0.9 - u * 0.35, -u * 0.1, u * 0.7, u * 0.2);
      if (t.bike === 'christiania' || t.bike === 'longjohn' || t.bike === 'shortjohn') { g.fillStyle = '#c99a5f'; g.fillRect(u * 0.9, -u * 0.5, u * 1.2, u * 1.0); }
      g.restore();
      break;
    }
    case 'grave':
      g.fillStyle = COLOURS.grave;
      g.fillRect(sx(t.x) - 0.35 * ppu, sz(t.z) - 0.18 * ppu, 0.7 * ppu, 0.36 * ppu);
      break;
    case 'notable-grave':
      dot(t.x, t.z, 0.55, COLOURS.notable);
      dot(t.x, t.z, 0.25, '#f2d27a');
      break;
    case 'bench': // along its length, the way it really stands (its facing, core/plan/benches.js), its back a darker line
      g.fillStyle = COLOURS.bench;
      if (t.facing === undefined) { turnedRect(t.x, t.z, -(t.yaw ?? 0), 1.0, 0.3); break; }
      turnedRect(t.x, t.z, Math.atan2(-Math.sin(t.facing), Math.cos(t.facing)), 0.72, 0.24);
      break;
    case 'lamp': dot(t.x, t.z, 0.18, COLOURS.lamp); break;
    case 'street-lamp': dot(t.x, t.z, 0.12, COLOURS.lamp); break;
    case 'bollard': dot(t.x, t.z, 0.05, '#55524c'); break;
    case 'road-sign': dot(t.x, t.z, 0.08, /^E|^D/.test(t.codes[0]) ? '#2f63b0' : '#c4373a'); break;
    case 'tap': dot(t.x, t.z, 0.25, COLOURS.tap); break;
    case 'critter': dot(t.x, t.z, 0.18, '#2f2d2e'); break;
    case 'gate-post': dot(t.x, t.z, 0.35, COLOURS.wall); break;
    case 'playground': {
      const r = { springy: 0.35, sandpit: 0.9, roundabout: 0.55, playhouse: 0.5, 'plane-nose': 1.0, 'plane-wing': 0.8, 'plane-tail': 0.8, galleon: 1.6, hill: 1.1, tent: 0.9 }[t.equipment] ?? 0.75;
      dot(t.x, t.z, r, t.equipment === 'sandpit' ? '#e9cf8e' : COLOURS.kit);
      if (t.equipment !== 'sandpit') dot(t.x, t.z, r * 0.45, '#fff3df');
      break;
    }
    case 'sport-kit': dot(t.x, t.z, t.equipment === 'table' ? 0.5 : 0.3, t.equipment === 'hoop' ? '#e07a2a' : '#f4f1ea'); break;
    case 'flagpole': dot(t.x, t.z, 0.3, '#c8102e'); dot(t.x, t.z, 0.12, '#ffffff'); break;
    case 'fence':
      g.strokeStyle = t.style === 'hedge' ? '#5f8a48' : t.style === 'wall' ? '#b8664a' : '#3f5a44';
      g.lineWidth = Math.max(1, (t.style === 'hedge' ? 0.3 : 0.1) * ppu);
      trace([t.a, t.b], false);
      g.stroke();
      break;
    case 'bin': dot(t.x, t.z, 0.18, '#2f5a3a'); break;
    case 'fixture': dot(t.x, t.z, 0.22, t.model === 'palm' ? '#4f7a3a' : /fountain|rain/.test(t.model) ? '#6fa4c0' : '#7f7c78'); break;
    case 'neon-sign': dot(t.x, t.z, 0.2, '#2a2530'); dot(t.x, t.z, 0.1, '#ff4a5a'); break;
    case 'picnic-table': g.fillStyle = COLOURS.bench; turnedRect(t.x, t.z, -(t.yaw ?? 0), 0.9, 0.6); break;
    case 'bus-stop': g.fillStyle = '#f5c400'; g.fillRect(sx(t.x) - 0.3 * ppu, sz(t.z) - 0.3 * ppu, 0.6 * ppu, 0.6 * ppu); break;
    case 'traffic-light': dot(t.x, t.z, 0.2, COLOURS.ink); dot(t.x, t.z, 0.1, '#3ac46a'); break;
    case 'crossing': break; // painted with the ground (drawMarkings)
    case 'bike-rack': { // hoops across the rack, the rack along its yaw
      g.save();
      g.translate(sx(t.x), sz(t.z));
      g.rotate(-(t.yaw ?? 0));
      g.strokeStyle = COLOURS.rack;
      g.lineWidth = Math.max(1, 0.12 * ppu);
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(k * 0.5 * ppu, -0.4 * ppu); g.lineTo(k * 0.5 * ppu, 0.4 * ppu); g.stroke(); }
      g.restore();
      break;
    }
    case 'chapel': g.fillStyle = COLOURS.chapel; trace(t.pts); g.fill(); break;
    case 'shed': g.fillStyle = COLOURS.shed; trace(t.pts); g.fill(); break;
    case 'block': break; // drawn with the map
    case 'church':
      g.fillStyle = COLOURS.brick;
      trace(t.pts);
      g.fill();
      dot(t.tower[0], t.tower[1], 1.0, COLOURS.copper);
      label(t.name, t.x, t.z + 4, 12, true);
      break;
    case 'flag':
      dot(t.x, t.z, 0.9, t.color);
      dot(t.x, t.z, 0.4, '#fff8ea');
      label(t.name, t.x, t.z + 2.6, 12, true);
      break;
    case 'play-pin': // a round badge in the kind's colour, with its emoji
      dot(t.x, t.z, 1.1, '#fbf6ea');
      dot(t.x, t.z, 0.9, PLAY_KINDS[t.playKind]?.color ?? '#5a6470');
      if (ppu > 6) { g.font = `${Math.round(1.1 * ppu)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(PLAY_KINDS[t.playKind]?.icon ?? '', sx(t.x), sz(t.z)); g.textBaseline = 'alphabetic'; }
      break;
    case 'corner-sign':
      if (ppu > 14) label(t.names.join(' · '), t.x, t.z, 10, false, '#fbfaf5');
      break;
    case 'fingerpost':
      label(t.arms.map((a) => `${a.dx < 0 ? '← ' : ''}${a.name} ${a.metres} m${a.dx >= 0 ? ' →' : ''}`).join('   '), t.x, t.z, 11, true, '#f1e4c4');
      break;
    case 'shopfront': {
      // a coloured strip along the facade, and the name when you are close
      g.strokeStyle = COLOURS.shop[t.group] ?? COLOURS.shop.shop;
      g.lineWidth = Math.max(2, 0.35 * ppu);
      g.lineCap = 'butt';
      trace([t.a, t.b], false);
      g.stroke();
      g.lineCap = 'round';
      if (ppu > 30) label(t.name, t.x + Math.sin(t.yaw) * 1.1, t.z + Math.cos(t.yaw) * 1.1, 10, false, '#fffaf0');
      break;
    }
    default: // a kind this style doesn't know yet: a dot in its category's colour
      dot(t.x, t.z, 0.4, COLOURS.category[t.category] ?? COLOURS.ink);
      break;
  }
}
