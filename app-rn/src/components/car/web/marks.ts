// Browser: rings and glows on the 3D car.
import * as THREE from 'three';
import gsap from 'gsap';
import type { SceneSet } from '../carSceneTypes';

export type At = [number, number, number];
type Ring = THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;

// The car faces -Z in its file, but these are where the classic page puts them.
const DOORS: Record<string, At> = {
  lf: [1, 0.6, 0.5],
  rf: [-1, 0.6, 0.5],
  lr: [1, 0.6, -0.5],
  rr: [-1, 0.6, -0.5],
};
export const WINDOWS: Record<string, At> = {
  lf: [1, 0.9, 0.5],
  rf: [-1, 0.9, 0.5],
  lr: [1, 0.9, -0.5],
  rr: [-1, 0.9, -0.5],
  sunroof: [0, 1.4, -0.5],
  sunshade: [0, 1.4, -0.5],
};
const AMBER = 0xf59e0b;
export const BLUE = 0x38bdf8;

export function createMarks(car: THREE.Object3D) {
  const waves = new Set<Ring>();
  /** Waves repeated while something is on. */
  const repeats = new Map<string, { key: string; timer: number }>();
  const glows = new Map<string, { ring: Ring; lamp: THREE.PointLight }>();

  function ring(
    inner: number,
    outer: number,
    color: THREE.ColorRepresentation,
    opacity: number,
    at: At,
  ): Ring {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 32),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity,
      }),
    );
    mesh.position.set(...at);
    mesh.rotation.x = Math.PI / 2;
    car.add(mesh);
    return mesh;
  }
  function remove(mesh: Ring) {
    gsap.killTweensOf([mesh.scale, mesh.position, mesh.material]);
    waves.delete(mesh);
    car.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  /** Fades while it grows or travels. */
  function fade(mesh: Ring, duration: number, ease: string) {
    waves.add(mesh);
    gsap.to(mesh.material, {
      opacity: 0,
      duration,
      ease,
      onComplete: () => remove(mesh),
    });
  }
  function grow(mesh: Ring, by: number, duration: number) {
    const ease = 'power2.out';
    gsap.to(mesh.scale, { x: by, y: by, z: by, duration, ease });
    fade(mesh, duration, ease);
  }

  function repeat(
    name: string,
    key: string,
    everyMs: number,
    make: () => void,
  ) {
    const going = repeats.get(name);
    if (going?.key === key) return;
    window.clearInterval(going?.timer);
    repeats.delete(name);
    if (!key) return;
    make();
    const timer = window.setInterval(() => !document.hidden && make(), everyMs);
    repeats.set(name, { key, timer });
  }

  function dim(name: string) {
    const shown = glows.get(name);
    if (!shown) return;
    remove(shown.ring);
    car.remove(shown.lamp);
    glows.delete(name);
  }
  function glow(name: string, on: boolean, at: At, color: number) {
    if (!on) return dim(name);
    if (glows.has(name)) return;
    const mesh = ring(0.08, 0.14, color, 0.85, at);
    const lamp = new THREE.PointLight(color, 0.6, 2.5);
    lamp.position.set(...at);
    car.add(lamp);
    gsap.to(mesh.material, {
      opacity: 0.3,
      duration: 1,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
    glows.set(name, { ring: mesh, lamp });
  }

  return {
    sonar: (at: At, color: THREE.ColorRepresentation) =>
      grow(ring(0.1, 0.15, color, 1, at), 6, 1.2),
    show({ doors = [], windows = [], ac, seats = [] }: Partial<SceneSet>) {
      Object.entries(DOORS).forEach(([area, at]) =>
        glow(
          `door_${area}`,
          doors.some(d => d === area),
          at,
          AMBER,
        ),
      );
      Object.entries(WINDOWS).forEach(([area, at]) =>
        glow(
          `window_${area}`,
          windows.some(w => w === area),
          at,
          BLUE,
        ),
      );
      repeat('ac', ac ? 'on' : '', 2000, () => {
        const air = ring(0.1, 0.15, BLUE, 0.8, [0, 0.5, 1.5]);
        gsap.to(air.position, { z: -2, duration: 1.5, ease: 'none' });
        fade(air, 1.5, 'none');
      });
      [0.5, -0.5].forEach((x, i) => {
        const color = seats[i] ?? '';
        repeat(`seat${i}`, color, 1500, () =>
          grow(ring(0.08, 0.12, color, 0.8, [x, 0.4, 0.2]), 4, 1),
        );
      });
    },
    dispose() {
      repeats.forEach(r => window.clearInterval(r.timer));
      repeats.clear();
      [...glows.keys()].forEach(dim);
      [...waves].forEach(remove);
    },
  };
}
