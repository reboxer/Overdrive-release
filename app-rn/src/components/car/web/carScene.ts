// Browser: the 3D car drawn with three.js. It only draws what it is told.
// The car has its own (android/.../car/FilamentStage.kt): a change to light, paint or effects belongs in both.
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import decoder from '@draco/draco_decoder.js?url';
import wasm from '@draco/draco_decoder.wasm?url';
import wrapper from '@draco/draco_wasm_wrapper.js?url';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SceneEffect } from '../effects';
import type { SceneMessage, SceneSet, SceneState } from '../carSceneTypes';
import { BLUE, createMarks, WINDOWS, type At } from './marks';
import { eachPart, findPaint, type Part } from './paint';
import type { createSurround } from './surround';

interface Options {
  /** One still picture on nothing. */
  picture?: 'top' | 'side';
  surround: typeof createSurround;
  tell: (s: SceneState) => void;
}

const GROUND_Y = -0.01;
const SKY = 0xf2f4f8;
const GROUND = 0x26262c;
const RED = 0xff0055;
const LOAD_MS = 60000;

const mix = (color: THREE.ColorRepresentation) =>
  new THREE.Color(color).convertSRGBToLinear();
const sizeOf = (box: THREE.Box3) => box.getSize(new THREE.Vector3());

function dispose(root: THREE.Object3D) {
  eachPart(root, ({ geometry, material }) => {
    geometry.dispose();
    Object.values(material).forEach(v => v?.isTexture && v.dispose());
    material.dispose();
  });
}

function sun(color: number, strength: number, at: At) {
  const light = new THREE.DirectionalLight(color, strength);
  light.position.set(...at);
  return light;
}

function stillLights(top: boolean) {
  const lights: THREE.Light[] = [
    new THREE.HemisphereLight(0xffffff, 0x222244, 1.1),
    sun(0xffffff, 1.1, [5, 6, 4]),
    sun(0x8899bb, 0.5, [-3, 2, -2]),
  ];
  if (top) lights.push(sun(0xffffff, 0.8, [0.5, 8, 0.5]));
  return lights;
}

/** The surroundings of the car that can be turned. */
function room() {
  const dome = new THREE.HemisphereLight(SKY, GROUND, 0.78);
  /** Under the car, in its paint. */
  const rim = new THREE.PointLight(0xf4f4f8, 0.42, 15);
  rim.position.set(0, -1.5, 0);
  const lights = [
    dome,
    sun(0xffffff, 0.8, [5, 8, 5]),
    sun(0xfdfdff, 0.4, [-5, 4, -3]),
    sun(0xf6f6fa, 0.22, [0, 3, -6]),
    rim,
  ];
  const bases = lights.map(l => l.intensity);
  const grid = new THREE.GridHelper(20, 40, 0x1a1a2e, 0x1a1a2e);
  grid.position.y = GROUND_Y;
  const lines = grid.material as THREE.Material;
  lines.opacity = 0.15;
  lines.transparent = true;
  return {
    rim,
    parts: [...lights, grid],
    sky(mean: THREE.Vector3 | null) {
      lights.forEach((l, i) => (l.intensity = bases[i] * (mean ? 0.32 : 1)));
      grid.visible = !mean;
      dome.color.set(SKY);
      dome.groundColor.set(GROUND);
      if (!mean) return;
      const seen = (by: number) =>
        new THREE.Color(mean.x * by, mean.y * by, mean.z * by);
      dome.color.multiplyScalar(0.55).add(seen(0.45));
      dome.groundColor.lerp(seen(0.4), 0.6);
    },
    dispose() {
      grid.geometry.dispose();
      lines.dispose();
    },
  };
}

function orbit(camera: THREE.Camera, canvas: HTMLCanvasElement) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 3;
  controls.maxDistance = 12;
  // Never from straight above, never from below.
  controls.minPolarAngle = Math.PI * 0.2;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.3;
  controls.addEventListener('start', () => (controls.autoRotate = false));
  return controls;
}

/** The unpacker asks for these by name; the build gives them others. */
const DRACO: Record<string, string> = {
  'draco_decoder.js': decoder,
  'draco_decoder.wasm': wasm,
  'draco_wasm_wrapper.js': wrapper,
};
const dracoFiles = new THREE.LoadingManager();
dracoFiles.setURLModifier(url => DRACO[url] ?? url);

async function open(file: string, onPercent: (percent: number) => void) {
  const draco = new DRACOLoader(dracoFiles);
  if (typeof WebAssembly !== 'object') draco.setDecoderConfig({ type: 'js' });
  try {
    const loader = new GLTFLoader().setDRACOLoader(draco);
    const { scene } = await loader.loadAsync(`/shared/models/${file}`, p => {
      if (p.total > 0) onPercent(Math.round((p.loaded / p.total) * 100));
    });
    return scene;
  } finally {
    draco.dispose();
  }
}

/** Throws when the browser has no WebGL. */
export function createCarScene(
  canvas: HTMLCanvasElement,
  { picture, surround: makeSurround, tell }: Options,
) {
  const top = picture === 'top';
  const compact = () => canvas.clientWidth < 768;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = picture ? 1.1 : 0.95;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(picture ? 26 : 45, 1, 0.1, 1000);
  const around = picture ? null : room();
  scene.add(...(around?.parts ?? stillLights(top)));
  if (picture) {
    // The front points up, as the camera buttons around it expect.
    if (top) camera.up.set(0, 0, -1);
    camera.position.set(0, top ? 3 : 0.3, top ? 0 : 3);
    camera.lookAt(0, 0, 0);
  } else if (compact()) camera.position.set(5, 3, 6.5);
  else camera.position.set(4, 2.5, 5);
  const controls = picture ? null : orbit(camera, canvas);

  let now: Partial<SceneSet> = {};
  let paint = mix('#E8E8EC');
  let car: THREE.Object3D | null = null;
  let marks: ReturnType<typeof createMarks> | null = null;
  let painted: Part[] = [];
  /** As in its file, and as shown. */
  let fileScale = new THREE.Vector3();
  let fitted = new THREE.Vector3();
  let loads = 0;
  let frame = 0;

  const draw = () => renderer.render(scene, camera);

  // ---- The car

  const shade = (part: Part) =>
    part.material.color.copy(paint).multiplyScalar(part.userData.shade ?? 1);
  function applyPaint() {
    painted.forEach(part => {
      gsap.killTweensOf(part.material.color);
      shade(part);
    });
    if (!surround?.active()) around?.rim.color.copy(paint);
  }

  /** From the side: as large as the picture holds. The near side looks larger, so its corners decide. */
  function fillWidth(root: THREE.Object3D, box: THREE.Box3) {
    camera.updateMatrixWorld();
    for (let pass = 0; pass < 4; pass++) {
      const half = sizeOf(box).multiplyScalar(0.5);
      const corners = [-1, 1].flatMap(x =>
        [-1, 1].map(y =>
          new THREE.Vector3(x * half.x, y * half.y, half.z).project(camera),
        ),
      );
      const most = Math.max(
        ...corners.flatMap(c => [Math.abs(c.x), Math.abs(c.y)]),
      );
      // Nearer than the camera sees: start from smaller.
      const tooNear = half.z > camera.position.z - 0.5 || !(most > 0);
      root.scale.multiplyScalar(tooNear ? 0.3 : 0.96 / most);
      box.setFromObject(root);
    }
  }

  function fit() {
    if (!car) return;
    const by = (i: number) => {
      const s = now.model?.displayScale?.[i];
      return s && s > 0 ? s : 1;
    };
    car.scale.set(by(0), by(1), by(2)).multiply(fileScale);
    car.position.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(car);
    const size = sizeOf(box);
    if (top) {
      const seen =
        2 * camera.position.y * Math.tan((camera.fov * Math.PI) / 360);
      car.scale.multiplyScalar(
        0.98 *
          Math.min(
            (seen * camera.aspect) / Math.max(size.x, 1e-6),
            seen / Math.max(size.z, 1e-6),
          ),
      );
    } else if (picture) fillWidth(car, box);
    else {
      const length = Math.max(size.x, size.z);
      if (length > 1e-4)
        car.scale.multiplyScalar((compact() ? 4.65 : 5.25) / length);
    }
    fitted = car.scale.clone();
    box.setFromObject(car);
    car.position.sub(box.getCenter(new THREE.Vector3()));
    if (picture) return;
    box.setFromObject(car);
    car.position.y += GROUND_Y - box.min.y;
  }

  function drop() {
    marks?.dispose();
    marks = null;
    if (!car) return;
    gsap.killTweensOf([car.scale, ...painted.map(p => p.material.color)]);
    scene.remove(car);
    dispose(car);
    car = null;
    painted = [];
  }

  async function load() {
    const mine = ++loads;
    const { model } = now;
    surround?.stop();
    drop();
    draw();
    if (!model) return;
    const fail = (why: 'timeout' | 'load') => {
      if (mine !== loads) return;
      // Whatever still arrives is too late.
      loads++;
      tell({ state: 'error', why });
    };
    const timer = setTimeout(() => fail('timeout'), LOAD_MS);
    try {
      const root = await open(model.file, percent => {
        if (mine === loads) tell({ state: 'progress', percent });
      });
      if (mine !== loads) return dispose(root);
      car = root;
      painted = findPaint(root, model.paintMeshHint);
      if (picture) root.rotation.y = top ? Math.PI : Math.PI / 2;
      fileScale = root.scale.clone();
      fit();
      applyPaint();
      scene.add(root);
      if (!picture) {
        marks = createMarks(root);
        marks.show(now);
      }
      draw();
      tell(
        picture
          ? { state: 'picture', url: canvas.toDataURL('image/webp', 0.9) }
          : { state: 'loaded' },
      );
    } catch {
      fail('load');
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Short effects

  function flash(
    color: THREE.ColorRepresentation,
    duration: number,
    repeat: number,
  ) {
    const { r, g, b } = mix(color);
    painted.forEach(part => {
      const c = part.material.color;
      gsap.killTweensOf(c);
      shade(part);
      gsap.to(c, {
        r,
        g,
        b,
        duration,
        yoyo: true,
        repeat,
        ease: 'power2.out',
        // An even count would end on the flash's colour.
        onComplete: () => void shade(part),
      });
    });
  }
  function pulse(by: number, duration: number) {
    if (!car) return;
    gsap.killTweensOf(car.scale);
    car.scale.copy(fitted);
    const { x, y, z } = fitted.clone().multiplyScalar(by);
    const ease = 'power2.out';
    gsap.to(car.scale, { x, y, z, duration, yoyo: true, repeat: 1, ease });
  }
  function play(e: SceneEffect) {
    if (!marks) return;
    const { sonar } = marks;
    switch (e.kind) {
      case 'unlock':
        flash(0xffffff, 0.12, 3);
        return pulse(1.02, 0.2);
      case 'lock':
        flash(RED, 0.12, 1);
        return pulse(0.98, 0.15);
      case 'lights':
        return flash(0xffffff, 0.08, 5);
      case 'flash':
        return flash(e.color, e.intensity, e.count);
      case 'sonar':
        return sonar(e.at, e.color);
      case 'trunk': {
        const at: At = [0, 0.8, -2.2];
        const here = marks;
        sonar(at, e.open ? paint : RED);
        if (e.open) setTimeout(() => here === marks && sonar(at, paint), 200);
        return;
      }
      case 'window':
        return sonar(WINDOWS[e.area], e.open ? BLUE : paint);
    }
  }

  // ---- Surround view

  const surround =
    around && controls
      ? makeSurround({
          scene,
          camera,
          controls,
          renderer,
          groundY: GROUND_Y,
          sky: around.sky,
          hidden: () => !!now.still,
          carHalf() {
            if (!car) return { x: 0.95, z: 2.35 };
            const size = sizeOf(new THREE.Box3().setFromObject(car));
            return { x: size.x / 2 + 0.1, z: size.z / 2 + 0.15 };
          },
          onState(is, message) {
            if (is === 'active') around.sky(new THREE.Vector3(0.5, 0.5, 0.5));
            if (is === 'off') applyPaint();
            tell({ state: 'surround', is, message });
          },
        })
      : null;

  // ---- Drawing

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    camera.aspect = w / h;
    if (!picture && !surround?.active()) camera.fov = compact() ? 50 : 45;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (picture) fit();
    draw();
  }
  function tick() {
    frame = requestAnimationFrame(tick);
    controls?.update();
    draw();
  }
  function run() {
    const moves = !picture && !now.still;
    if (moves && !frame) frame = requestAnimationFrame(tick);
    if (!moves) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  const lost = () => tell({ state: 'error', why: 'engine' });
  canvas.addEventListener('webglcontextlost', lost);
  resize();
  run();

  return {
    hear(m: SceneMessage) {
      if ('effect' in m) return play(m.effect);
      if ('surround' in m) return surround?.set(m.surround);
      const { set } = m;
      now = { ...now, ...set };
      if (set.background)
        renderer.setClearColor(set.background, picture ? 0 : 1);
      if (set.color) paint = mix(set.color);
      if ('model' in set) load();
      if (set.color) applyPaint();
      marks?.show(now);
      run();
    },
    dispose() {
      loads++;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      surround?.dispose();
      drop();
      around?.dispose();
      controls?.dispose();
      canvas.removeEventListener('webglcontextlost', lost);
      renderer.dispose();
      // Browsers keep only a few of these; do not wait for the garbage collector.
      renderer.forceContextLoss();
    },
  };
}
