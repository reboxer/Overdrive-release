/*
 * The surround view: the four cameras laid on a bowl around the car (browser only, needs WebCodecs).
 * Taken from the classic vehicle control page. window.Surround(stage) returns { start(url), stop(), draw() }.
 */
(function () {
  'use strict';

  const WALL = 8;
  const HEIGHT = 5;
  const FLOOR = -0.4;
  /** Flat up to here, then it curves up to the wall. */
  const FLAT = WALL * 0.45;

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

  const VERTEX = `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

  // Array indexes must be constant expressions on the car's own WebView, hence pickFloat4.
  const FRAGMENT = `
precision mediump float;
uniform sampler2D uTexture;
uniform float uFeather;
uniform float uCropBottom[4];
uniform float uCropTop[4];
uniform float uFishStrength[4];
vec2 quadOrigin(int idx) {
  if (idx == 0) return vec2(0.0, 0.0);
  if (idx == 1) return vec2(0.5, 0.0);
  if (idx == 2) return vec2(0.0, 0.5);
  return vec2(0.5, 0.5);
}
float pickFloat4(float a[4], int idx) {
  if (idx == 0) return a[0];
  if (idx == 1) return a[1];
  if (idx == 2) return a[2];
  return a[3];
}
vec2 undistort(vec2 xy, float fishStrength) {
  float r = length(xy);
  if (r < 1e-4 || fishStrength < 0.001) return xy;
  float k = 1.40;
  float rUndist = tan(r * atan(k)) / k;
  float scale = mix(1.0, rUndist / r, fishStrength);
  return xy * scale;
}
vec4 sampleAt(int idx, float centeredOffset, float vSample) {
  vec2 qo = quadOrigin(idx);
  float fishStrength = pickFloat4(uFishStrength, idx);
  float cropBottom   = pickFloat4(uCropBottom,   idx);
  float cropTop    = pickFloat4(uCropTop,    idx);
  float c = centeredOffset;
  if (idx == 1 || idx == 3) c = -c;
  vec2 nxy = vec2(c, vSample * 2.0 - 1.0);
  nxy = undistort(nxy, fishStrength);
  float localU = 0.5 + 0.5 * nxy.x;
  float localV = 0.5 + 0.5 * nxy.y;
  float vMin = cropBottom;
  float vMax = 1.0 - cropTop;
  float vSamp = clamp(localV, vMin, vMax);
  float fadePx = 0.06;
  float bottomFade = smoothstep(vMin - fadePx, vMin + fadePx, localV);
  float topFade  = smoothstep(vMax + fadePx, vMax - fadePx, localV);
  float vMask = bottomFade * topFade;
  float xMask = step(0.0, localU) * step(localU, 1.0);
  float yMask = step(-fadePx, localV) * step(localV, 1.0 + fadePx);
  float mask = vMask * xMask * yMask;
  vec2 uv = vec2(qo.x + clamp(localU, 0.0, 1.0) * 0.5,
           qo.y + vSamp * 0.5);
  vec4 col = texture2D(uTexture, uv);
  col.a = mask;
  return col;
}
vec4 sampleSurround(float bearing, float vSample) {
  float b = mod(bearing + 0.78540, 6.28318);
  if (b < 0.0) b += 6.28318;
  float virtIdx = b / 1.5708;
  float idxFloor = floor(virtIdx);
  float frac = virtIdx - idxFloor;
  float centered = frac * 2.0 - 1.0;
  float feather = uFeather;
  int idxA = int(mod(idxFloor, 4.0));
  vec4 colA = sampleAt(idxA, centered, vSample);
  if (feather > 0.001 && frac < feather) {
    int idxB = int(mod(idxFloor + 3.0, 4.0));
    float centeredB = 1.0 + frac;
    vec4 colB = sampleAt(idxB, centeredB, vSample);
    float w = smoothstep(0.0, feather, frac);
    return mix(colB, colA, w);
  } else if (feather > 0.001 && frac > 1.0 - feather) {
    int idxB = int(mod(idxFloor + 1.0, 4.0));
    float centeredB = -1.0 + (frac - 1.0);
    vec4 colB = sampleAt(idxB, centeredB, vSample);
    float w = smoothstep(1.0, 1.0 - feather, frac);
    return mix(colB, colA, w);
  }
  return colA;
}
vec3 composeSurround(vec3 surround_rgb, float alpha, vec3 bg) {
  return mix(bg, surround_rgb, alpha);
}
uniform float uCamHeight[4];
uniform float uCamTilt[4];
uniform float uCamYaw[4];
uniform float uCamFov[4];
uniform float uNearClip[4];
uniform float uFarClip[4];
uniform float uCamPosX[4];
uniform float uCamPosZ[4];
uniform float uYFloor;
uniform float uBodyHalfX;
uniform float uBodyHalfZ;
uniform vec3 uSkyTint[4];
vec2 camForward(int idx) {
  if (idx == 0) return vec2( 0.0, -1.0);
  if (idx == 1) return vec2( 1.0,  0.0);
  if (idx == 2) return vec2( 0.0,  1.0);
  return vec2(-1.0, 0.0);
}
vec4 sampleGroundFromCam(int worldIdx, vec2 ground) {
  float h   = pickFloat4(uCamHeight, worldIdx);
  float tilt  = pickFloat4(uCamTilt,   worldIdx);
  float yawB  = pickFloat4(uCamYaw,  worldIdx);
  float hfov  = pickFloat4(uCamFov,  worldIdx);
  float near  = pickFloat4(uNearClip,  worldIdx);
  float far   = pickFloat4(uFarClip,   worldIdx);
  vec2 fwd = camForward(worldIdx);
  float cy = cos(yawB), sy = sin(yawB);
  vec2 fwdR = vec2(fwd.x * cy - fwd.y * sy, fwd.x * sy + fwd.y * cy);
  vec2 right = vec2(-fwdR.y, fwdR.x);
  float camX = pickFloat4(uCamPosX, worldIdx);
  float camZ = pickFloat4(uCamPosZ, worldIdx);
  vec2 local = ground - vec2(camX, camZ);
  float zc = dot(local, fwdR);
  float xc = dot(local, right);
  float dist = length(local);
  if (zc <= 0.05) return vec4(0.0);
  if (dist < near || dist > far) return vec4(0.0);
  float ct = cos(tilt), st = sin(tilt);
  float yr = -h * ct + zc * st;
  float zr =  h * st + zc * ct;
  if (zr <= 0.05) return vec4(0.0);
  float k = tan(hfov);
  float u = (xc / zr) / k;
  float v = (yr / zr) / k;
  float r = length(vec2(u, v));
  if (r > 1.0) return vec4(0.0);
  float vSample = 0.5 + 0.5 * v;
  vec4 col = sampleAt(worldIdx, u, vSample);
  float radial = 1.0 - smoothstep(0.55, 0.95, r);
  float nearF  = smoothstep(near, near + 0.4, dist);
  float farF   = 1.0 - smoothstep(far - 1.2, far, dist);
  col.a *= radial * nearF * farF;
  return col;
}
vec4 sampleGround(vec2 ground) {
  vec4 s0 = sampleGroundFromCam(0, ground);
  vec4 s1 = sampleGroundFromCam(1, ground);
  vec4 s2 = sampleGroundFromCam(2, ground);
  vec4 s3 = sampleGroundFromCam(3, ground);
  float w0 = s0.a * s0.a * s0.a;
  float w1 = s1.a * s1.a * s1.a;
  float w2 = s2.a * s2.a * s2.a;
  float w3 = s3.a * s3.a * s3.a;
  float wsum = w0 + w1 + w2 + w3;
  if (wsum < 1e-5) return vec4(0.0);
  vec3 rgb = (s0.rgb * w0 + s1.rgb * w1 +
        s2.rgb * w2 + s3.rgb * w3) / wsum;
  float aSum = clamp(s0.a + s1.a + s2.a + s3.a, 0.0, 1.0);
  return vec4(rgb, aSum);
}
vec4 sampleSpaceFromCam(int worldIdx, vec3 wpos) {
  float h   = pickFloat4(uCamHeight, worldIdx);
  float tilt  = pickFloat4(uCamTilt,   worldIdx);
  float yawB  = pickFloat4(uCamYaw,  worldIdx);
  float hfov  = pickFloat4(uCamFov,  worldIdx);
  float near  = pickFloat4(uNearClip,  worldIdx);
  float far   = pickFloat4(uFarClip,   worldIdx);
  vec2 fwd = camForward(worldIdx);
  float cy = cos(yawB), sy = sin(yawB);
  vec2 fwdR = vec2(fwd.x * cy - fwd.y * sy, fwd.x * sy + fwd.y * cy);
  vec2 right = vec2(-fwdR.y, fwdR.x);
  float camX = pickFloat4(uCamPosX, worldIdx);
  float camZ = pickFloat4(uCamPosZ, worldIdx);
  vec2 local = wpos.xz - vec2(camX, camZ);
  float zc = dot(local, fwdR);
  float xc = dot(local, right);
  float yc = wpos.y - (uYFloor + h);
  float dist = length(vec3(xc, yc, zc));
  if (zc <= 0.05) return vec4(0.0);
  if (dist < near || dist > far * 1.6) return vec4(0.0);
  float ct = cos(tilt), st = sin(tilt);
  float yr = yc * ct + zc * st;
  float zr = -yc * st + zc * ct;
  if (zr <= 0.05) return vec4(0.0);
  float k = tan(hfov);
  float u = (xc / zr) / k;
  float v = (yr / zr) / k;
  float r = length(vec2(u, v));
  if (r > 1.0) return vec4(0.0);
  float vSample = 0.5 + 0.5 * v;
  vec4 col = sampleAt(worldIdx, u, vSample);
  float radial = 1.0 - smoothstep(0.55, 0.95, r);
  float nearF  = smoothstep(near, near + 0.4, dist);
  float farF   = 1.0 - smoothstep(far * 1.6 - 1.2, far * 1.6, dist);
  col.a *= radial * nearF * farF;
  return col;
}
vec4 sampleSpace(vec3 wpos) {
  vec4 s0 = sampleSpaceFromCam(0, wpos);
  vec4 s1 = sampleSpaceFromCam(1, wpos);
  vec4 s2 = sampleSpaceFromCam(2, wpos);
  vec4 s3 = sampleSpaceFromCam(3, wpos);
  float w0 = s0.a * s0.a * s0.a;
  float w1 = s1.a * s1.a * s1.a;
  float w2 = s2.a * s2.a * s2.a;
  float w3 = s3.a * s3.a * s3.a;
  float wsum = w0 + w1 + w2 + w3;
  if (wsum < 1e-5) return vec4(0.0);
  vec3 rgb = (s0.rgb * w0 + s1.rgb * w1 +
        s2.rgb * w2 + s3.rgb * w3) / wsum;
  float aSum = clamp(s0.a + s1.a + s2.a + s3.a, 0.0, 1.0);
  return vec4(rgb, aSum);
}
varying vec3 vWorldPos;
#define R_FLAT  3.600
#define R_WALL  8.000
#define WALL_BOTTOM -0.400
#define WALL_TOP  4.600
void main() {
  float radius = length(vWorldPos.xz);
  float yNorm = clamp(
    (vWorldPos.y - WALL_BOTTOM) / (WALL_TOP - WALL_BOTTOM),
    0.0, 1.0);
  float bodyX = abs(vWorldPos.x) / max(uBodyHalfX, 0.10);
  float bodyZ = abs(vWorldPos.z) / max(uBodyHalfZ, 0.10);
  float bodyR = max(bodyX, bodyZ);
  float carHole = smoothstep(1.00, 1.25, bodyR);
  float curveW = smoothstep(0.02, 0.30, yNorm);
  float skyW   = smoothstep(0.62, 0.95, yNorm);
  float ipmW = clamp(1.0 - smoothstep(0.02, 0.30, yNorm), 0.0, 1.0);
  vec4 g = vec4(0.0);
  vec4 sp = vec4(0.0);
  vec4 srf = vec4(0.0);
  if (curveW < 0.999) {
    g = sampleGround(vWorldPos.xz);
  }
  if (ipmW > 0.001) {
    sp = sampleSpace(vWorldPos);
  }
  if (curveW > 0.001 && skyW < 0.999) {
    float bearing = atan(vWorldPos.x, -vWorldPos.z);
    srf = sampleSurround(bearing, yNorm);
  }
  float reach = smoothstep(0.05, 0.40, sp.a);
  vec4 trans = mix(srf, sp, reach * ipmW);
  vec4 w = mix(srf, trans, ipmW);
  vec4 cam = mix(g, w, curveW);
  float bearingSky = atan(vWorldPos.x, -vWorldPos.z);
  float bSky = mod(bearingSky + 0.78540, 6.28318);
  if (bSky < 0.0) bSky += 6.28318;
  float virtIdxSky = bSky / 1.5708;
  int idxFloorSky = int(mod(floor(virtIdxSky), 4.0));
  int idxNextSky  = int(mod(floor(virtIdxSky) + 1.0, 4.0));
  vec3 tintA = uSkyTint[0]; vec3 tintB = uSkyTint[0];
  if (idxFloorSky == 1) tintA = uSkyTint[1]; else if (idxFloorSky == 2) tintA = uSkyTint[2]; else if (idxFloorSky == 3) tintA = uSkyTint[3];
  if (idxNextSky == 1) tintB = uSkyTint[1]; else if (idxNextSky == 2) tintB = uSkyTint[2]; else if (idxNextSky == 3) tintB = uSkyTint[3];
  float fracSky = virtIdxSky - floor(virtIdxSky);
  vec3 tintBearing = mix(tintA, tintB, smoothstep(0.0, 1.0, fracSky));
  float tintLuma = dot(tintBearing, vec3(0.299, 0.587, 0.114));
  float chroma = length(tintBearing - vec3(tintLuma));
  float hueW   = clamp(chroma * 4.0, 0.0, 0.8);
  vec3 horizonSkyBase = vec3(0.045, 0.055, 0.070);
  vec3 zenithSkyBase  = vec3(0.018, 0.022, 0.030);
  vec3 horizonSky = mix(horizonSkyBase,
              horizonSkyBase * (0.6 + tintLuma * 1.8) + tintBearing * 0.05,
              hueW);
  vec3 zenithSky  = mix(zenithSkyBase,
              zenithSkyBase * (0.7 + tintLuma * 1.4) + tintBearing * 0.02,
              hueW);
  vec3 sky = mix(horizonSky, zenithSky, smoothstep(0.62, 1.0, yNorm));
  vec3 dimmedCam = cam.rgb * 0.35;
  vec3 fadeColor = mix(sky, dimmedCam, 0.55);
  vec3 rgb = composeSurround(cam.rgb, cam.a, fadeColor);
  rgb = mix(rgb, sky, skyW);
  float horizonGlow = smoothstep(0.55, 0.62, yNorm) *
            smoothstep(0.72, 0.62, yNorm);
  rgb += vec3(0.0, 0.06, 0.05) * horizonGlow * 0.25;
  float haze = smoothstep(0.55, 0.95, yNorm);
  vec3 hazeColor = vec3(0.06, 0.09, 0.10);
  rgb = mix(rgb, hazeColor, haze * 0.25);
  float alpha = mix(1.0, carHole, smoothstep(0.0, 0.005, yNorm));
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(rgb, alpha);
}`;

  function bowlShape() {
    const RINGS = 48;
    const STEPS = 96;
    const rise = HEIGHT / ((WALL - FLAT) * (WALL - FLAT));
    const at = [0, FLOOR, 0];
    const faces = [];
    for (let ring = 1; ring <= RINGS; ring++) {
      const r = (ring / RINGS) * WALL;
      const y = FLOOR + rise * Math.pow(Math.max(0, r - FLAT), 2);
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
    shape.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(at), 3),
    );
    shape.setIndex(faces);
    return shape;
  }

  function shadow(groundY) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const pen = canvas.getContext('2d');
    const half = size / 2;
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
    const map = new THREE.CanvasTexture(canvas);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 4.2),
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = groundY + 0.005;
    mesh.renderOrder = -1;
    return mesh;
  }

  /** stage: { scene, camera, controls, renderer, sky, carHalf(), groundY, onState(state, message) } */
  window.Surround = function (stage) {
    const { scene, camera, controls } = stage;
    let on = null;

    function stop() {
      if (!on) return;
      const was = on;
      on = null;
      clearTimeout(was.timeout);
      clearInterval(was.tint);
      was.player.stop();
      [was.bowl, was.shadow].forEach(mesh => {
        scene.remove(mesh);
        mesh.geometry.dispose();
        if (mesh.material.map) mesh.material.map.dispose();
        mesh.material.dispose();
      });
      was.texture.dispose();
      stage.sky(null);
      Object.assign(controls, was.limits);
      fly(was.from, 0.7);
      stage.onState('off');
    }

    function fly(to, duration) {
      [camera, camera.position, controls.target].forEach(o =>
        gsap.killTweensOf(o),
      );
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

    /** The light and the sky take on what the cameras see. */
    function tinter(picture, tints) {
      const small = document.createElement('canvas');
      small.width = small.height = 2;
      const pen = small.getContext('2d', { willReadFrequently: true });
      return () => {
        pen.drawImage(picture, 0, 0, 2, 2);
        const { data } = pen.getImageData(0, 0, 2, 2);
        // In the picture: rear, left, front, right. In the shader: front, right, rear, left.
        [2, 3, 0, 1].forEach((from, i) =>
          tints[i].set(...[0, 1, 2].map(c => data[from * 4 + c] / 255)),
        );
        const mean = new THREE.Vector3();
        tints.forEach(v => mean.add(v));
        stage.sky(mean.multiplyScalar(0.25));
      };
    }

    function start(url) {
      if (on) return;
      if (typeof SotaPlayer === 'undefined' || !SotaPlayer.isSupported())
        return stage.onState('unsupported');
      try {
        const picture = document.createElement('canvas');
        picture.width = 1280;
        picture.height = 960;
        const texture = new THREE.CanvasTexture(picture);
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = Math.min(
          8,
          stage.renderer.capabilities.getMaxAnisotropy() || 1,
        );
        const tints = [0, 1, 2, 3].map(() => new THREE.Vector3(0.5, 0.5, 0.5));
        const half = stage.carHalf();
        const uniforms = {
          uTexture: { value: texture },
          uFeather: { value: 0.3 },
          uYFloor: { value: FLOOR },
          uBodyHalfX: { value: half.x },
          uBodyHalfZ: { value: half.z },
          uSkyTint: { value: tints },
        };
        Object.keys(CAMERAS).forEach(
          k => (uniforms[k] = { value: CAMERAS[k] }),
        );
        const bowl = new THREE.Mesh(
          bowlShape(),
          new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERTEX,
            fragmentShader: FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        bowl.renderOrder = -2;
        const player = new SotaPlayer(picture, url);
        const under = shadow(stage.groundY);
        const { minPolarAngle, maxPolarAngle, minDistance, maxDistance } =
          controls;
        const { dampingFactor, autoRotate, autoRotateSpeed } = controls;
        on = {
          player,
          texture,
          bowl,
          shadow: under,
          limits: {
            minPolarAngle,
            maxPolarAngle,
            minDistance,
            maxDistance,
            dampingFactor,
            autoRotate,
            autoRotateSpeed,
          },
          from: {
            at: camera.position.clone(),
            target: controls.target.y,
            fov: camera.fov,
          },
          tint: setInterval(tinter(picture, tints), 1000),
          timeout: setTimeout(() => {
            stage.onState('silent');
            stop();
          }, 8000),
        };
        const mine = on;
        player.onConnected = () => {
          if (on !== mine) return;
          clearTimeout(mine.timeout);
          stage.onState('connected');
        };
        player.onCanvasChanged = () => {
          if (on === mine) texture.needsUpdate = true;
        };
        player.onDisconnected = player.onError = () => {};
        player.start();
        scene.add(bowl, under);
        Object.assign(controls, {
          minPolarAngle: Math.PI * 0.22,
          maxPolarAngle: Math.PI * 0.52,
          minDistance: 2.4,
          maxDistance: 6.8,
          dampingFactor: 0.05,
          autoRotate: true,
          autoRotateSpeed: 0.18,
        });
        fly(
          {
            at: { x: 2.6, y: 1.7, z: 3.4 },
            target: 0.4,
            fov: window.innerWidth < 768 ? 48 : 56,
          },
          1.1,
        );
        stage.onState('active');
      } catch (e) {
        stop();
        stage.onState('failed', e.message);
      }
    }

    return { start, stop, active: () => !!on };
  };
})();
