// Browser: straightens clips recorded without lens correction while they play, with the car's own strength setting
// (shared/lens-dewarp.js): each video frame is drawn through a WebGL shader onto a canvas over the video.
import type { Sidecar } from '@api/endpoints/recordings';
import { clamp } from '@lib/values';

const VERT = `
attribute vec2 aPos;
varying vec2 vUV;
void main() { vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

// Picture space runs down from the top of the frame. The telemetry strip there is shown as recorded.
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform float uK1, uK2, uAspect, uStrip;
uniform vec2 uHalfTexel;
varying vec2 vUV;
vec2 rectify(vec2 t) {
  vec2 n = t * 2.0 - 1.0;
  vec2 a = vec2(n.x, n.y * uAspect);
  float r2 = dot(a, a);
  float invD = 1.0 / (1.0 + uK1 * r2 + uK2 * r2 * r2);
  float a2 = uAspect * uAspect;
  float zoom = 1.0 + uK1 * a2 + uK2 * a2 * a2;
  vec2 src = (a * invD) * zoom;
  return clamp(vec2(src.x, src.y / uAspect) * 0.5 + 0.5, vec2(0.0), vec2(1.0));
}
void main() {
  vec2 p = vec2(vUV.x, 1.0 - vUV.y);
  if (p.y < uStrip) { gl_FragColor = texture2D(uTex, p); return; }
  vec2 tile = step(vec2(0.5), p) * 0.5;
  vec2 src = clamp(tile + rectify((p - tile) * 2.0) * 0.5, tile + uHalfTexel, tile + 0.5 - uHalfTexel);
  src.y = max(src.y, uStrip + uHalfTexel.y);
  gl_FragColor = texture2D(uTex, src);
}`;

interface LensSpec {
  k1: number;
  k2: number;
  aspect: number;
  strip: number;
}

/** Null for a clip that needs nothing: already straightened, another lens model, or the setting at zero. */
export function lensSpec(sidecar: Sidecar, strength: number): LensSpec | null {
  const lens = sidecar.lens as
    | {
        raw?: boolean;
        model?: string;
        aspect?: number;
        strip?: number;
        frame?: { height?: number };
      }
    | undefined;
  if (lens?.raw !== true || lens.model !== 'divide') return null;
  const k = clamp(Number(strength) || 0, 0, 100) / 100;
  const aspect = Number(lens.aspect);
  if (k === 0 || !(aspect >= 0.25 && aspect <= 1)) return null;
  const rows = Number(lens.strip);
  const height = Number(lens.frame?.height ?? 0);
  return {
    k1: 0.3 * k,
    k2: 0.1 * k,
    aspect,
    strip: rows > 0 && height > 0 && rows * 2 < height ? rows / height : 0,
  };
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(`lens shader: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

const WAKE = ['loadeddata', 'canplay', 'seeked', 'pause', 'ended', 'resize'];

/**
 * Draws `video` straightened onto `canvas` until the returned function is called. Throws when WebGL isn't there;
 * onFail: it stopped later on. Either way the video itself is still under it.
 */
export function straighten(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  spec: LensSpec,
  onFail: () => void,
): () => void {
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) throw new Error('WebGL unavailable');
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(`lens link: ${gl.getProgramInfoLog(program)}`);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at('uTex'), 0);
  gl.uniform1f(at('uK1'), spec.k1);
  gl.uniform1f(at('uK2'), spec.k2);
  gl.uniform1f(at('uAspect'), spec.aspect);
  gl.uniform1f(at('uStrip'), spec.strip);
  const halfTexel = at('uHalfTexel');

  let live = true;
  let frame = 0;
  let videoFrame = 0;
  let checked = false;
  const perFrame = 'requestVideoFrameCallback' in video;
  const stop = () => {
    if (!live) return;
    live = false;
    cancelAnimationFrame(frame);
    if (videoFrame) video.cancelVideoFrameCallback(videoFrame);
    WAKE.forEach(e => video.removeEventListener(e, wake));
    canvas.removeEventListener('webglcontextlost', fail);
  };
  const fail = () => {
    if (!live) return;
    stop();
    onFail();
  };
  const draw = () => {
    if (!live || video.readyState < 2 || !video.videoWidth) return;
    if (
      canvas.width !== video.videoWidth ||
      canvas.height !== video.videoHeight
    ) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(halfTexel, 0.5 / canvas.width, 0.5 / canvas.height);
    }
    try {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        video,
      );
    } catch {
      return fail();
    }
    if (!checked && gl.getError() !== gl.NO_ERROR) return fail();
    checked = true;
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  function wake() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  const follow = () => {
    if (!live) return;
    draw();
    if (perFrame) videoFrame = video.requestVideoFrameCallback(follow);
    else frame = requestAnimationFrame(follow);
  };
  canvas.addEventListener('webglcontextlost', fail);
  WAKE.forEach(e => video.addEventListener(e, wake));
  follow();
  return stop;
}
