// Browser: the surround view, the four live cameras on a bowl around the car (needs WebCodecs).
import * as THREE from 'three';
import gsap from 'gsap';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { carScript } from '@platform/carScript';
import type { SceneState } from '../carSceneTypes';
import { FRAGMENT, VERTEX } from './surroundShader';

/** SotaPlayer.js. */
interface Player {
  onConnected: () => void;
  onCanvasChanged: () => void;
  onDisconnected: () => void;
  onError: () => void;
  start(): void;
  stop(): void;
}
const page = window as unknown as {
  SotaPlayer?: {
    new (canvas: HTMLCanvasElement, url: string): Player;
    isSupported(): boolean;
  };
};

interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  groundY: number;
  /** Light and sky as the cameras see them; null: as usual. */
  sky: (mean: THREE.Vector3 | null) => void;
  carHalf: () => { x: number; z: number };
  /** Nobody sees it: no flight back. */
  hidden: () => boolean;
  onState: (
    is: Extract<SceneState, { state: 'surround' }>['is'],
    message?: string,
  ) => void;
}
interface Place {
  at: THREE.Vector3;
  target: number;
  fov: number;
}

const WALL = 8;
const HEIGHT = 5;
const FLOOR = -0.4;
/** Flat up to here, then it curves up to the wall. */
const FLAT = WALL * 0.45;
const SILENT_MS = 8000;

// Per camera: front, right, rear, left.
const CAMERAS = {
  uCropBottom: [0.42, 0.52, 0.32, 0.52],
  uCropTop: [0.1, 0.08, 0.1, 0.08],
  uFishStrength: [0.55, 0.7, 0.6, 0.7],
  uCamHeight: [0.65, 0.95, 1.05, 0.95],
  uCamTilt: [0.55, 0.75, 0.55, 0.75],
  uCamYaw: [0, 0, 0, 0],
  uCamFov: [1.2, 1.25, 1.2, 1.25],
  uNearClip: [0.4, 0.4, 0.4, 0.4],
  uFarClip: [10.5, 9.5, 10.5, 9.5],
  uCamPosX: [0, 0.95, 0, -0.95],
  uCamPosZ: [-2.2, 0, 2.2, 0],
};
const VIEW = {
  minPolarAngle: Math.PI * 0.22,
  maxPolarAngle: Math.PI * 0.52,
  minDistance: 2.4,
  maxDistance: 6.8,
  dampingFactor: 0.05,
  autoRotate: true,
  autoRotateSpeed: 0.18,
};

function bowlShape() {
  const RINGS = 48;
  const STEPS = 96;
  const rise = HEIGHT / (WALL - FLAT) ** 2;
  const at = [0, FLOOR, 0];
  const faces: number[] = [];
  for (let ring = 1; ring <= RINGS; ring++) {
    const r = (ring / RINGS) * WALL;
    const y = FLOOR + rise * Math.max(0, r - FLAT) ** 2;
    for (let s = 0; s < STEPS; s++) {
      const angle = (s / STEPS) * Math.PI * 2;
      at.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }
  }
  for (let s = 0; s < STEPS; s++) {
    const next = (s + 1) % STEPS;
    faces.push(0, 1 + s, 1 + next);
    for (let ring = 0; ring < RINGS - 1; ring++) {
      const a = 1 + ring * STEPS;
      const b = a + STEPS;
      faces.push(a + s, b + s, b + next, a + s, b + next, a + next);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setIndex(faces);
  return shape;
}

const smooth = (map: THREE.CanvasTexture) => {
  map.minFilter = map.magFilter = THREE.LinearFilter;
  return map;
};

function shadow(groundY: number) {
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d')!;
  const fade = pen.createRadialGradient(
    half,
    half,
    size * 0.08,
    half,
    half,
    half,
  );
  fade.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  fade.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, size, size);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 4.2),
    new THREE.MeshBasicMaterial({
      map: smooth(new THREE.CanvasTexture(canvas)),
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = groundY + 0.005;
  mesh.renderOrder = -1;
  return mesh;
}

/** Reads each camera's mean colour from the picture. */
function tinter(
  picture: HTMLCanvasElement,
  tints: THREE.Vector3[],
  sky: Stage['sky'],
) {
  const small = document.createElement('canvas');
  small.width = small.height = 2;
  const pen = small.getContext('2d', { willReadFrequently: true })!;
  return () => {
    pen.drawImage(picture, 0, 0, 2, 2);
    const { data } = pen.getImageData(0, 0, 2, 2);
    // In the picture: rear, left, front, right. In the shader: front, right, rear, left.
    [2, 3, 0, 1].forEach((from, i) =>
      tints[i].fromArray(data, from * 4).divideScalar(255),
    );
    const mean = new THREE.Vector3();
    tints.forEach(v => mean.add(v));
    sky(mean.multiplyScalar(0.25));
  };
}

export function createSurround(stage: Stage) {
  const { scene, camera, controls } = stage;
  let wanted: string | null = null;
  let leave: (() => void) | null = null;

  function fly(to: Place, duration: number) {
    gsap.killTweensOf([camera, camera.position, controls.target]);
    const go = { duration, ease: 'power3.inOut' };
    const { x, y, z } = to.at;
    gsap.to(camera.position, { x, y, z, ...go });
    gsap.to(controls.target, { x: 0, y: to.target, z: 0, ...go });
    gsap.to(camera, {
      fov: to.fov,
      ...go,
      onUpdate: () => camera.updateProjectionMatrix(),
    });
  }

  function stop() {
    leave?.();
    leave = null;
  }

  function enter(url: string, SotaPlayer: NonNullable<typeof page.SotaPlayer>) {
    const picture = document.createElement('canvas');
    picture.width = 1280;
    picture.height = 960;
    const texture = smooth(new THREE.CanvasTexture(picture));
    texture.anisotropy = Math.min(
      8,
      stage.renderer.capabilities.getMaxAnisotropy() || 1,
    );
    const tints = [0, 1, 2, 3].map(() => new THREE.Vector3(0.5, 0.5, 0.5));
    const half = stage.carHalf();
    const cameras = Object.entries(CAMERAS).map(([k, value]) => [k, { value }]);
    const bowl = new THREE.Mesh(
      bowlShape(),
      new THREE.ShaderMaterial({
        uniforms: {
          uTexture: { value: texture },
          uFeather: { value: 0.3 },
          uYFloor: { value: FLOOR },
          uBodyHalfX: { value: half.x },
          uBodyHalfZ: { value: half.z },
          uSkyTint: { value: tints },
          ...Object.fromEntries(cameras),
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    bowl.renderOrder = -2;
    const under = shadow(stage.groundY);
    const player = new SotaPlayer(picture, url);
    const before = Object.fromEntries(
      Object.keys(VIEW).map(k => [k, controls[k as keyof typeof VIEW]]),
    );
    const from: Place = {
      at: camera.position.clone(),
      target: controls.target.y,
      fov: camera.fov,
    };
    const tint = setInterval(tinter(picture, tints, stage.sky), 1000);
    const timeout = setTimeout(() => {
      stage.onState('silent');
      stop();
    }, SILENT_MS);

    let here = true;
    leave = () => {
      here = false;
      clearTimeout(timeout);
      clearInterval(tint);
      player.stop();
      scene.remove(bowl, under);
      bowl.geometry.dispose();
      bowl.material.dispose();
      under.geometry.dispose();
      under.material.map?.dispose();
      under.material.dispose();
      texture.dispose();
      stage.sky(null);
      Object.assign(controls, before);
      fly(from, stage.hidden() ? 0 : 0.7);
      stage.onState('off');
    };
    player.onConnected = () => {
      if (!here) return;
      clearTimeout(timeout);
      stage.onState('connected');
    };
    player.onCanvasChanged = () => {
      if (here) texture.needsUpdate = true;
    };
    player.onDisconnected = player.onError = () => undefined;
    player.start();
    scene.add(bowl, under);
    Object.assign(controls, VIEW);
    const fov = window.innerWidth < 768 ? 48 : 56;
    fly({ at: new THREE.Vector3(2.6, 1.7, 3.4), target: 0.4, fov }, 1.1);
    stage.onState('active');
  }

  return {
    active: () => !!leave,
    stop,
    async set(url: string | null) {
      wanted = url;
      if (!url) return stop();
      try {
        if (!page.SotaPlayer) await carScript('SotaPlayer.js?v=17');
        if (wanted !== url || leave) return;
        if (!page.SotaPlayer?.isSupported())
          return stage.onState('unsupported');
        enter(url, page.SotaPlayer);
      } catch (e) {
        stop();
        stage.onState('failed', (e as Error)?.message);
      }
    },
    dispose() {
      wanted = null;
      stop();
      gsap.killTweensOf([camera, camera.position, controls.target]);
    },
  };
}
