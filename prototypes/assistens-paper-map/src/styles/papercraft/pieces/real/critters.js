/**
 * Critters, realistic: the hooded crow (gråkrage), Copenhagen's crow: an ash-grey body and belly, a black head, bib,
 * wings and tail; a strong black beak, dark eyes with a glint, thin black legs. A small solid model in the look of the
 * 3D trees, about a unit tall, facing +z, standing on y = 0; the critter life (engine/life.js) hops and pecks it.
 *
 *   crow3d()  -> a THREE.Group (a copy of one model)
 */
import * as THREE from 'three';
import { surface, part, rod } from './materials.js';
import { mergeByMaterial } from '../merge.js';

const BLACK = '#26262c';
const GREY = '#9a9b9e';
let crowModel = null;

export function crow3d() {
  crowModel ??= buildCrow();
  return crowModel.clone();
}

function buildCrow() {
  const g = new THREE.Group();
  const black = surface(BLACK, 'sheen'); // a crow's black has a blue-violet sheen where the light catches it
  const grey = surface(GREY, 'feather');
  const sphere = new THREE.SphereGeometry(1, 24, 16);

  // the body: a long ash-grey egg, nearly level (back and belly are grey on a hooded crow)
  part(sphere, grey, g, { at: [0, 0.43, -0.02], scale: [0.15, 0.15, 0.3], rot: [-0.18, 0, 0] });
  // the black hood: the head, and the throat and bib running down the chest
  part(sphere, black, g, { at: [0, 0.53, 0.17], scale: [0.115, 0.12, 0.12], rot: [-0.5, 0, 0] });
  part(sphere, black, g, { at: [0, 0.65, 0.25], scale: [0.095, 0.09, 0.115] });
  // the beak: long, strong, a little down-curved; the eyes, dark with a glint
  const beak = new THREE.ConeGeometry(0.034, 0.17, 12);
  beak.rotateX(Math.PI / 2 + 0.12);
  part(beak, surface('#141414', 'plastic'), g, { at: [0, 0.635, 0.41], scale: [1, 0.85, 1] });
  for (const s of [-1, 1]) part(new THREE.SphereGeometry(0.018, 10, 8), surface('#0b0b0b', 'chrome'), g, { at: [s * 0.068, 0.67, 0.32] });
  // the wings: folded flat along the sides, black, their tips meeting over the base of the tail
  for (const s of [-1, 1]) part(sphere, black, g, { at: [s * 0.112, 0.46, -0.12], scale: [0.042, 0.095, 0.29], rot: [-0.12, s * 0.1, 0] });
  // the tail: a black fan behind, tipped down a little
  part(sphere, black, g, { at: [0, 0.38, -0.42], scale: [0.075, 0.018, 0.2], rot: [0.22, 0, 0] });
  // the legs, a little apart, three toes forward and one back
  const leg = surface('#1c1c1c', 'matte');
  for (const s of [-1, 1]) {
    const x = s * 0.055;
    rod([x, 0.31, 0], [x, 0.015, 0.02], 0.012, leg, g, 5);
    for (const a of [-0.45, 0, 0.45]) rod([x, 0.012, 0.02], [x + Math.sin(a) * 0.075, 0.008, 0.02 + Math.cos(a) * 0.075], 0.007, leg, g, 4);
    rod([x, 0.012, 0.02], [x, 0.008, -0.045], 0.007, leg, g, 4);
  }
  const merged = mergeByMaterial(g);
  merged.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
  merged.scale.setScalar(1.15); // as tall as the paper crow it stands in for (0.85)
  const holder = new THREE.Group();
  holder.add(merged);
  return holder;
}
