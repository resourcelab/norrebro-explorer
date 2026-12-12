/**
 * The way to the spot picked on the big map (game.state.route, core/route.js), in the street: a trail of red paper
 * dots on the ground from the walker to the end, and a paper flag on a pole standing at the end (taller than the
 * walker, so it shows over the cars from down the street). The dots are one instanced mesh, laid out from the end
 * back to the walker, so the part he has walked goes by showing fewer of them; they are laid anew only when the route
 * is made anew (state.route.version). The flag waves a little.
 */
import * as THREE from 'three';

const SPACING = 0.32; // units between dots
const DOT = 0.075; // units, the dot's radius (with its pale rim)
const LIFT = 0.012; // units over the ground (over the detail squares' print)
const CAPACITY = 4000; // dots (about 1.3 km of route)
const POLE = 1.3; // units: about twice the walker
const RED = '#d6452f';

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf6ea';
  g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  g.fillStyle = RED;
  g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flagTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = RED;
  g.beginPath(); g.moveTo(0, 4); g.lineTo(124, 30); g.lineTo(0, 92); g.closePath(); g.fill();
  g.fillStyle = '#fbf6ea';
  g.beginPath(); g.arc(34, 46, 13, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createRouteLayer(H, game) {
  const dotGeo = new THREE.PlaneGeometry(DOT * 2, DOT * 2);
  dotGeo.rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicMaterial({ map: dotTexture(), transparent: true, alphaTest: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, CAPACITY);
  dots.count = 0;
  dots.frustumCulled = false;
  dots.matrixAutoUpdate = false;
  dots.renderOrder = 2;
  H.scene.add(dots);

  // the flag: a pole, a waving pennant, a ring on the ground
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, POLE, 6), new THREE.MeshLambertMaterial({ color: '#4a3a2a' }));
  pole.position.y = POLE / 2;
  pole.castShadow = true;
  const pennantGeo = new THREE.PlaneGeometry(0.5, 0.375, 6, 1);
  pennantGeo.translate(0.25, 0, 0);
  const pennant = new THREE.Mesh(pennantGeo, new THREE.MeshLambertMaterial({ map: flagTexture(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  pennant.position.y = POLE - 0.2;
  pennant.castShadow = true;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  ring.position.y = LIFT;
  ring.renderOrder = 2;
  flag.add(pole, pennant, ring);
  flag.visible = false;
  H.scene.add(flag);
  const rest = pennantGeo.attributes.position.array.slice();

  let laid = -1; // the route version laid out
  let laidLength = 0; // units from the walker's end to the end, when laid
  const m = new THREE.Matrix4();

  function lay(r) {
    // from the end back along the route, a dot every SPACING
    const pts = r.pts;
    let n = 0;
    let carry = 0;
    let total = 0;
    for (let k = pts.length - 1; k > 0 && n < CAPACITY; k--) {
      const [a, b] = [pts[k], pts[k - 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let s = carry;
      for (; s < L && n < CAPACITY; s += SPACING) {
        const u = s / L;
        m.makeTranslation(a[0] + (b[0] - a[0]) * u, LIFT, a[1] + (b[1] - a[1]) * u);
        dots.setMatrixAt(n++, m);
      }
      carry = s - L;
      total += L;
    }
    dots.instanceMatrix.needsUpdate = true;
    dots.userData.laid = n;
    laid = r.version;
    laidLength = total;
    flag.position.set(r.to[0], 0, r.to[1]);
    flag.updateMatrixWorld(true);
  }

  H.onStep((time) => {
    const r = game.state.route;
    if (!r || r.arrived) {
      if (r?.arrived && flag.visible) { flag.position.y = Math.min(0.6, flag.position.y + 0.02); flag.updateMatrixWorld(true); } // it hops when he gets there
      if (!r) { dots.count = 0; flag.visible = false; laid = -1; }
      else dots.count = 0;
      return;
    }
    if (r.version !== laid) lay(r);
    // the walked part: only the dots within what is left (counted from the end)
    dots.count = Math.min(dots.userData.laid, Math.max(0, Math.floor(Math.min(r.left, laidLength) / SPACING)));
    flag.visible = true;
    // the pennant waves: a travelling wave along it, more at the free end
    const p = pennantGeo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = rest[i];
      p[i + 2] = Math.sin(time * 4 - x * 9) * 0.05 * (x / 0.5);
    }
    pennantGeo.attributes.position.needsUpdate = true;
    flag.rotation.y = -(game.state.view.yaw * Math.PI) / 180 + Math.PI / 2; // turned side-on to the camera
    flag.updateMatrixWorld(true);
  });

  return { stats: () => ({ dots: dots.count }) };
}
