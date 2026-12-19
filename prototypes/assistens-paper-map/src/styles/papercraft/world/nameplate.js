/**
 * A small paper nameplate over another player's walker: a canvas sprite that always faces the camera.
 */
export function createNameplate(H, text) {
  if (typeof document === 'undefined') return null;
  const label = String(text ?? '').slice(0, 24);
  if (!label) return null;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#f3ead6';
  g.strokeStyle = '#b99f74';
  g.lineWidth = 4;
  roundRect(g, 4, 8, 248, 48, 8);
  g.fill();
  g.stroke();
  g.fillStyle = '#2e241c';
  g.font = '600 28px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 128, 34, 230);
  const tex = new H.THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  const mat = new H.THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const spr = new H.THREE.Sprite(mat);
  spr.scale.set(2.2, 0.55, 1);
  spr.position.set(0, 3.5, 0);
  spr.center.set(0.5, 0);
  return spr;
}

/** Free a nameplate's canvas texture and sprite material. */
export function disposeNameplate(spr) {
  if (!spr) return;
  spr.material?.map?.dispose();
  spr.material?.dispose();
  spr.removeFromParent();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
