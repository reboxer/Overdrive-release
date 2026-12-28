/*
 * The 3D car, on a page of its own: an iframe in the browser, a WebView in the car (CarScenePackage.kt).
 * Taken from the classic vehicle control page. It only draws; the app says what, as JSON:
 *   { set: { view, car, background, color, model, windows, doors, ac, seats, still } }  only what changed
 *   { effect: SceneEffect }   { surround: address | null }
 * and hears back { state: 'ready' | 'loaded' | 'picture' | 'progress' | 'error' | 'surround', ... }.
 */
(function () {
  'use strict';

  var GROUND_Y = -0.01;
  var SKY = 0xf2f4f8;
  var GROUND = 0x26262c;
  var LOAD_MS = 60000;
  // The car faces -Z in its file, but these are where the classic page puts them.
  var DOORS = {
    lf: [1, 0.6, 0.5],
    rf: [-1, 0.6, 0.5],
    lr: [1, 0.6, -0.5],
    rr: [-1, 0.6, -0.5],
  };
  var WINDOWS = {
    lf: [1, 0.9, 0.5],
    rf: [-1, 0.9, 0.5],
    lr: [1, 0.9, -0.5],
    rr: [-1, 0.9, -0.5],
    sunroof: [0, 1.4, -0.5],
    sunshade: [0, 1.4, -0.5],
  };
  var AMBER = 0xf59e0b;
  var BLUE = 0x38bdf8;
  var RED = 0xff0055;

  function tell(message) {
    var text = JSON.stringify(message);
    if (window.CarHost) window.CarHost.post(text);
    else window.parent.postMessage({ carScene: text }, window.location.origin);
  }

  if (
    !window.THREE ||
    !THREE.GLTFLoader ||
    !THREE.OrbitControls ||
    !window.gsap
  ) {
    tell({ state: 'error', why: 'engine' });
    return;
  }

  var canvas = document.getElementById('car');
  /** still: one picture on nothing, from above or from the side. In the car: one pixel per pixel and half the pictures. */
  var top = /[?&]view=top/.test(window.location.search);
  var side = /[?&]view=side/.test(window.location.search);
  var still = top || side;
  var inCar = !!window.CarHost;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    tell({ state: 'error', why: 'engine' });
    return;
  }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = still ? 1.1 : 0.95;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(
    inCar && !still ? 1 : Math.min(window.devicePixelRatio || 1, 2),
  );

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
  var controls = null;
  var grid = null;
  var lights = [];
  var surround = null;

  function light(l, x, y, z) {
    if (x !== undefined) l.position.set(x, y, z);
    scene.add(l);
    lights.push({ light: l, base: l.intensity });
    return l;
  }

  var compact = function () {
    return !inCar && window.innerWidth < 768;
  };

  if (still) {
    camera.fov = 26;
    // The front points up, as the camera buttons around it expect.
    if (top) camera.up.set(0, 0, -1);
    camera.position.set(0, top ? 3 : 0.3, top ? 0 : 3);
    camera.lookAt(0, 0, 0);
    light(new THREE.HemisphereLight(0xffffff, 0x222244, 1.1));
    light(new THREE.DirectionalLight(0xffffff, 1.1), 5, 6, 4);
    light(new THREE.DirectionalLight(0x8899bb, 0.5), -3, 2, -2);
    if (top) light(new THREE.DirectionalLight(0xffffff, 0.8), 0.5, 8, 0.5);
  } else {
    if (inCar) camera.position.set(4.6, 2.8, 6);
    else if (compact()) camera.position.set(5, 3, 6.5);
    else camera.position.set(4, 2.5, 5);
    controls = new THREE.OrbitControls(camera, canvas);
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
    controls.addEventListener('start', function () {
      controls.autoRotate = false;
    });
    light(new THREE.HemisphereLight(SKY, GROUND, 0.78));
    light(new THREE.DirectionalLight(0xffffff, 0.8), 5, 8, 5);
    light(new THREE.DirectionalLight(0xfdfdff, 0.4), -5, 4, -3);
    light(new THREE.DirectionalLight(0xf6f6fa, 0.22), 0, 3, -6);
    light(new THREE.PointLight(0xf4f4f8, 0.42, 15), 0, -1.5, 0);
    grid = new THREE.GridHelper(20, 40, 0x1a1a2e, 0x1a1a2e);
    grid.position.y = GROUND_Y;
    grid.material.opacity = 0.15;
    grid.material.transparent = true;
    scene.add(grid);
  }
  /** Under the car, in its paint. */
  var rim = still ? null : lights[4].light;

  // ---- What is shown

  var now = { color: '#E8E8EC', windows: [], doors: [], seats: [] };
  var paint = new THREE.Color();
  var car = null;
  /** As in its file, and as shown. */
  var carScale = null;
  var fitted = null;
  var painted = [];
  var loads = 0;

  function mix(hex) {
    return new THREE.Color(hex).convertSRGBToLinear();
  }
  function applyPaint() {
    paint = mix(now.color);
    painted.forEach(function (node) {
      gsap.killTweensOf(node.material.color);
      node.material.color.copy(paint).multiplyScalar(node.userData.shade || 1);
    });
    if (rim && !(surround && surround.active())) rim.color.copy(paint);
  }

  function dispose(root) {
    root.traverse(function (node) {
      if (!node.isMesh) return;
      node.geometry.dispose();
      [].concat(node.material).forEach(function (m) {
        Object.keys(m).forEach(function (k) {
          if (m[k] && m[k].isTexture) m[k].dispose();
        });
        m.dispose();
      });
    });
  }

  /** The body: named by the model list or by "paint" in the file, else what looks like paint. */
  function findPaint(root, hint) {
    var meshes = [];
    root.traverse(function (n) {
      var m = n.isMesh && n.material;
      if (m && m.color && !m.transparent && m.opacity > 0.9) meshes.push(n);
    });
    var named = function (what) {
      return meshes.filter(function (n) {
        var name = (n.name || '') + ' ' + (n.material.name || '');
        return name.toLowerCase().indexOf(what) >= 0;
      });
    };
    if (hint) return named(hint.toLowerCase());
    var out = named('paint');
    if (out.length) {
      var p = out[0].material.color;
      var len = function (c) {
        return Math.sqrt(c.r * c.r + c.g * c.g + c.b * c.b);
      };
      var pl = len(p);
      var coloured = Math.max(p.r, p.g, p.b) - Math.min(p.r, p.g, p.b) > 0.08;
      // Darker or lighter panels of the same colour follow it.
      if (pl > 1e-4 && coloured)
        meshes.forEach(function (n) {
          var m = n.material;
          if (out.indexOf(n) >= 0 || m.map || m.metalness > 0.6) return;
          var c = m.color;
          var cl = len(c);
          if (cl < 1e-4) return;
          if ((c.r * p.r + c.g * p.g + c.b * p.b) / (cl * pl) <= 0.995) return;
          n.userData.shade = cl / pl;
          out.push(n);
        });
      return out;
    }
    return meshes.filter(function (n) {
      var c = n.material.color;
      var bright = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
      return (
        n.material.opacity >= 0.95 &&
        bright >= 0.08 &&
        bright <= 0.85 &&
        (n.material.metalness || 0) < 0.95
      );
    });
  }

  function fit() {
    if (!car) return;
    var fix = now.model.displayScale || [];
    var by = function (i) {
      return fix[i] > 0 ? fix[i] : 1;
    };
    car.scale.set(carScale.x * by(0), carScale.y * by(1), carScale.z * by(2));
    car.position.set(0, 0, 0);
    var box = new THREE.Box3().setFromObject(car);
    var size = box.getSize(new THREE.Vector3());
    if (top) {
      var seen = 2 * camera.position.y * Math.tan((camera.fov * Math.PI) / 360);
      car.scale.multiplyScalar(
        0.98 *
          Math.min(
            (seen * camera.aspect) / Math.max(size.x, 1e-6),
            seen / Math.max(size.z, 1e-6),
          ),
      );
    } else if (side) {
      fillWidth(box);
    } else {
      var length = Math.max(size.x, size.z);
      if (length > 1e-4)
        car.scale.multiplyScalar((compact() ? 4.65 : 5.25) / length);
    }
    fitted = car.scale.clone();
    box.setFromObject(car);
    car.position.sub(box.getCenter(new THREE.Vector3()));
    if (still) return;
    box.setFromObject(car);
    car.position.y += GROUND_Y - box.min.y;
  }

  /** From the side: as large as the picture holds. The near side looks larger, so its corners decide. */
  function fillWidth(box) {
    camera.updateMatrixWorld();
    for (var pass = 0; pass < 4; pass++) {
      var half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      var most = 0;
      [-1, 1].forEach(function (x) {
        [-1, 1].forEach(function (y) {
          var corner = new THREE.Vector3(x * half.x, y * half.y, half.z);
          corner.project(camera);
          most = Math.max(most, Math.abs(corner.x), Math.abs(corner.y));
        });
      });
      // Nearer than the camera sees: start from smaller.
      car.scale.multiplyScalar(
        half.z > camera.position.z - 0.5 || !(most > 0) ? 0.3 : 0.96 / most,
      );
      box.setFromObject(car);
    }
  }

  function drop() {
    Object.keys(rings).forEach(stopRings);
    Object.keys(glows).forEach(dim);
    if (!car) return;
    gsap.killTweensOf(car.scale);
    scene.remove(car);
    dispose(car);
    car = null;
    painted = [];
  }

  function load() {
    var mine = ++loads;
    var model = now.model;
    if (surround) surround.stop();
    drop();
    draw();
    if (!model) return;
    var draco = new THREE.DRACOLoader();
    draco.setDecoderPath('/shared/vendor/draco/');
    draco.setDecoderConfig({
      type: typeof WebAssembly === 'object' ? 'wasm' : 'js',
    });
    var loader = new THREE.GLTFLoader();
    loader.setDRACOLoader(draco);
    var over = function (why) {
      clearTimeout(timer);
      draco.dispose();
      if (mine !== loads) return true;
      if (why) {
        // Whatever still arrives is too late.
        loads++;
        tell({ state: 'error', why: why });
      }
      return false;
    };
    var timer = setTimeout(function () {
      over('timeout');
    }, LOAD_MS);
    loader.load(
      '/shared/models/' + model.file,
      function (file) {
        if (over()) return dispose(file.scene);
        car = file.scene;
        painted = findPaint(car, model.paintMeshHint);
        car.traverse(function (n) {
          var m = n.isMesh && n.material;
          if (m && m.isMeshStandardMaterial) m.envMapIntensity = 0.6;
        });
        if (top) car.rotation.y = Math.PI;
        if (side) car.rotation.y = Math.PI / 2;
        carScale = car.scale.clone();
        fit();
        applyPaint();
        scene.add(car);
        showStates();
        draw();
        tell(
          still
            ? { state: 'picture', url: canvas.toDataURL('image/webp', 0.9) }
            : { state: 'loaded' },
        );
      },
      function (p) {
        if (mine === loads && p.total > 0)
          tell({
            state: 'progress',
            percent: Math.round((p.loaded / p.total) * 100),
          });
      },
      function () {
        over('load');
      },
    );
  }

  // ---- Rings and glows on the car

  function ring(inner, outer, color, opacity, at) {
    var mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 32),
      new THREE.MeshBasicMaterial({
        color: color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: opacity,
      }),
    );
    mesh.position.set(at[0], at[1], at[2]);
    mesh.rotation.x = Math.PI / 2;
    car.add(mesh);
    return mesh;
  }
  function remove(mesh) {
    [mesh.scale, mesh.position, mesh.material].forEach(function (o) {
      gsap.killTweensOf(o);
    });
    if (mesh.parent) mesh.parent.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  /** A ring that grows (or travels) and fades. */
  function wave(inner, outer, color, opacity, at, seconds, move) {
    if (!car) return;
    var mesh = ring(inner, outer, color, opacity, at);
    var ease =
      move.z !== undefined && move.x === undefined ? 'none' : 'power2.out';
    gsap.to(
      ease === 'none' ? mesh.position : mesh.scale,
      Object.assign({ duration: seconds, ease: ease }, move),
    );
    gsap.to(mesh.material, {
      opacity: 0,
      duration: seconds,
      ease: ease,
      onComplete: function () {
        remove(mesh);
      },
    });
  }
  function sonar(at, color) {
    wave(0.1, 0.15, color, 1, at, 1.2, { x: 6, y: 6, z: 6 });
  }

  /** name -> { timer, key }: waves repeated while something is on. */
  var rings = {};
  function stopRings(name) {
    if (!rings[name]) return;
    clearInterval(rings[name].timer);
    delete rings[name];
  }
  function keepRings(name, key, everyMs, make) {
    if (rings[name] && rings[name].key === key) return;
    stopRings(name);
    if (!key || !car) return;
    make();
    rings[name] = {
      key: key,
      timer: setInterval(function () {
        if (!document.hidden) make();
      }, everyMs),
    };
  }

  var glows = {};
  function dim(name) {
    var g = glows[name];
    if (!g) return;
    remove(g.ring);
    if (g.light.parent) g.light.parent.remove(g.light);
    delete glows[name];
  }
  function glow(name, on, at, color) {
    if (!on || !car) return dim(name);
    if (glows[name]) return;
    var mesh = ring(0.08, 0.14, color, 0.85, at);
    var lamp = new THREE.PointLight(color, 0.6, 2.5);
    lamp.position.set(at[0], at[1], at[2]);
    car.add(lamp);
    gsap.to(mesh.material, {
      opacity: 0.3,
      duration: 1,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
    glows[name] = { ring: mesh, light: lamp };
  }

  function showStates() {
    if (still || !car) return;
    Object.keys(DOORS).forEach(function (a) {
      glow('door_' + a, now.doors.indexOf(a) >= 0, DOORS[a], AMBER);
    });
    Object.keys(WINDOWS).forEach(function (a) {
      glow('window_' + a, now.windows.indexOf(a) >= 0, WINDOWS[a], BLUE);
    });
    keepRings('ac', now.ac ? 'on' : '', 2000, function () {
      wave(0.1, 0.15, BLUE, 0.8, [0, 0.5, 1.5], 1.5, { z: -2 });
    });
    // Left, right: the colour of each seat's rings, or nothing.
    [0.5, -0.5].forEach(function (x, i) {
      var color = now.seats[i];
      keepRings('seat' + i, color || '', 1500, function () {
        wave(0.08, 0.12, color, 0.8, [x, 0.4, 0.2], 1, { x: 4, y: 4, z: 4 });
      });
    });
  }

  // ---- Short effects

  function flash(color, seconds, repeats) {
    var to = mix(color);
    painted.forEach(function (node) {
      var c = node.material.color;
      gsap.killTweensOf(c);
      c.copy(paint).multiplyScalar(node.userData.shade || 1);
      gsap.to(c, {
        r: to.r,
        g: to.g,
        b: to.b,
        duration: seconds,
        yoyo: true,
        repeat: repeats,
        ease: 'power2.out',
        // An even count would end on the flash's colour.
        onComplete: function () {
          c.copy(paint).multiplyScalar(node.userData.shade || 1);
        },
      });
    });
  }
  function pulse(by, seconds) {
    var s = car.scale;
    gsap.killTweensOf(s);
    s.copy(fitted);
    gsap.to(s, {
      x: s.x * by,
      y: s.y * by,
      z: s.z * by,
      duration: seconds,
      yoyo: true,
      repeat: 1,
      ease: 'power2.out',
    });
  }
  var EFFECTS = {
    unlock: function () {
      flash(0xffffff, 0.12, 3);
      pulse(1.02, 0.2);
    },
    lock: function () {
      flash(RED, 0.12, 1);
      pulse(0.98, 0.15);
    },
    lights: function () {
      flash(0xffffff, 0.08, 5);
    },
    flash: function (e) {
      flash(e.color, e.intensity, e.count);
    },
    sonar: function (e) {
      sonar(e.at, e.color);
    },
    trunk: function (e) {
      var at = [0, 0.8, -2.2];
      sonar(at, e.open ? paint : RED);
      if (e.open)
        setTimeout(function () {
          sonar(at, paint);
        }, 200);
    },
    window: function (e) {
      sonar(WINDOWS[e.area], e.open ? BLUE : paint);
    },
  };

  // ---- Surround view

  function sky(mean) {
    var dome = lights[0].light;
    var hsky = new THREE.Color(SKY);
    var ground = new THREE.Color(GROUND);
    lights.forEach(function (l) {
      l.light.intensity = l.base * (mean ? 0.32 : 1);
    });
    grid.visible = !mean;
    if (mean) {
      hsky
        .multiplyScalar(0.55)
        .add(new THREE.Color(mean.x * 0.45, mean.y * 0.45, mean.z * 0.45));
      ground.lerp(
        new THREE.Color(mean.x * 0.4, mean.y * 0.4, mean.z * 0.4),
        0.6,
      );
    }
    dome.color.copy(hsky);
    dome.groundColor.copy(ground);
  }
  function script(src, done) {
    var s = document.createElement('script');
    s.src = src;
    s.onload = done;
    s.onerror = function () {
      tell({ state: 'surround', is: 'failed', message: src });
    };
    document.body.appendChild(s);
  }
  var wanted = null;
  function setSurround(address) {
    wanted = address;
    if (!address) return surround && surround.stop();
    var go = function () {
      if (!wanted) return;
      surround =
        surround ||
        window.Surround({
          scene: scene,
          camera: camera,
          controls: controls,
          renderer: renderer,
          groundY: GROUND_Y,
          sky: sky,
          carHalf: function () {
            if (!car) return { x: 0.95, z: 2.35 };
            var size = new THREE.Box3()
              .setFromObject(car)
              .getSize(new THREE.Vector3());
            return { x: size.x / 2 + 0.1, z: size.z / 2 + 0.15 };
          },
          onState: function (is, message) {
            if (is === 'active') sky(new THREE.Vector3(0.5, 0.5, 0.5));
            if (is === 'off') applyPaint();
            tell({ state: 'surround', is: is, message: message });
          },
        });
      surround.start(wanted);
    };
    if (window.Surround) return go();
    script('/shared/SotaPlayer.js?v=17', function () {
      script('surround.js', go);
    });
  }

  // ---- Drawing

  function resize() {
    var w = canvas.clientWidth;
    var h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    if (!still && !(surround && surround.active()))
      camera.fov = compact() ? 50 : 45;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (still) fit();
    draw();
  }
  function draw() {
    renderer.render(scene, camera);
  }
  var last = 0;
  var running = false;
  function frame(time) {
    running = !now.still;
    if (!running) return;
    requestAnimationFrame(frame);
    if (inCar && time - last < 32) return;
    last = time;
    controls.update();
    draw();
  }
  function run() {
    if (still || running || now.still) return;
    running = true;
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost', function () {
    tell({ state: 'error', why: 'engine' });
  });

  window.carScene = function (text) {
    var m = JSON.parse(text);
    if (m.effect) {
      if (car && EFFECTS[m.effect.kind]) EFFECTS[m.effect.kind](m.effect);
      return;
    }
    if ('surround' in m) return setSurround(m.surround);
    var set = m.set;
    Object.assign(now, set);
    if ('background' in set)
      renderer.setClearColor(set.background, still ? 0 : 1);
    if ('model' in set) load();
    if ('color' in set) applyPaint();
    showStates();
    run();
  };
  window.addEventListener('message', function (e) {
    if (e.origin === window.location.origin && e.data && e.data.toScene)
      window.carScene(e.data.toScene);
  });

  resize();
  run();
  tell({ state: 'ready' });
})();
