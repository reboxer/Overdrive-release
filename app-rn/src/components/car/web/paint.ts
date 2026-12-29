// Browser: which parts of a car's model are its paint.
import type * as THREE from 'three';

export type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const length = (c: THREE.Color) => Math.hypot(c.r, c.g, c.b);

export function eachPart(root: THREE.Object3D, visit: (part: Part) => void) {
  root.traverse(node => {
    if ((node as Part).isMesh) visit(node as Part);
  });
}

/** Darker or lighter panels of the paint's colour follow it. */
function companions(parts: Part[], named: Part[]) {
  const p = named[0].material.color;
  const pl = length(p);
  const coloured = Math.max(p.r, p.g, p.b) - Math.min(p.r, p.g, p.b) > 0.08;
  if (pl <= 1e-4 || !coloured) return [];
  return parts.filter(part => {
    const { color: c, map, metalness } = part.material;
    if (named.includes(part) || map || metalness > 0.6) return false;
    const cl = length(c);
    if (cl < 1e-4) return false;
    if ((c.r * p.r + c.g * p.g + c.b * p.b) / (cl * pl) <= 0.995) return false;
    part.userData.shade = cl / pl;
    return true;
  });
}

/** Named by the model list or by "paint" in the file, else what looks like paint. */
export function findPaint(root: THREE.Object3D, hint?: string | null): Part[] {
  const parts: Part[] = [];
  eachPart(root, part => {
    const m = part.material;
    if (m.color && !m.transparent && m.opacity > 0.9) parts.push(part);
  });
  const named = (what: string) =>
    parts.filter(p =>
      `${p.name} ${p.material.name}`.toLowerCase().includes(what),
    );
  if (hint) return named(hint.toLowerCase());
  const paint = named('paint');
  if (paint.length) return [...paint, ...companions(parts, paint)];
  return parts.filter(({ material: { color: c, opacity, metalness } }) => {
    const bright = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
    return (
      opacity >= 0.95 && bright >= 0.08 && bright <= 0.85 && metalness < 0.95
    );
  });
}
