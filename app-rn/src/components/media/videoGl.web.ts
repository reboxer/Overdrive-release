// Browser: draws video frames through a WebGL shader onto a canvas over the video.

const VERT = `
attribute vec2 aPos;
varying vec2 vUV;
void main() { vUV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

/** Straightens a point of one camera's picture. */
export const RECTIFY = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float uK1, uK2, uAspect;
vec2 rectify(vec2 t) {
  vec2 n = t * 2.0 - 1.0;
  vec2 a = vec2(n.x, n.y * uAspect);
  float r2 = dot(a, a);
  float invD = 1.0 / (1.0 + uK1 * r2 + uK2 * r2 * r2);
  float a2 = uAspect * uAspect;
  float zoom = 1.0 + uK1 * a2 + uK2 * a2 * a2;
  vec2 src = (a * invD) * zoom;
  return clamp(vec2(src.x, src.y / uAspect) * 0.5 + 0.5, vec2(0.0), vec2(1.0));
}`;

/** The shader's bend for the car's strength setting, 0 to 100. */
export const bend = (strength: number) => {
  const k = Math.max(0, Math.min(100, Number(strength) || 0)) / 100;
  return { k1: 0.3 * k, k2: 0.1 * k };
};

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    throw new Error(`video shader: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

/** A shader that fills the canvas from one texture per name. Throws when WebGL isn't there. */
export class VideoShader {
  readonly gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private buffer: WebGLBuffer;
  private textures: WebGLTexture[];
  private checked: boolean[];
  private places = new Map<string, WebGLUniformLocation | null>();

  constructor(canvas: HTMLCanvasElement, fragment: string, videos: string[]) {
    const gl = canvas.getContext('webgl', { antialias: false });
    if (!gl || gl.isContextLost()) throw new Error('WebGL unavailable');
    this.gl = gl;
    const program = gl.createProgram()!;
    this.program = program;
    for (const s of [
      compile(gl, gl.VERTEX_SHADER, VERT),
      compile(gl, gl.FRAGMENT_SHADER, fragment),
    ]) {
      gl.attachShader(program, s);
      // It goes with the program.
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(`video link: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    this.textures = videos.map((name, i) => {
      const texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.at(name), i);
      return texture;
    });
    this.checked = videos.map(() => false);
  }

  private at(name: string) {
    let place = this.places.get(name);
    if (place === undefined) {
      place = this.gl.getUniformLocation(this.program, name);
      this.places.set(name, place);
    }
    return place;
  }

  set(name: string, x: number, y?: number) {
    if (y === undefined) this.gl.uniform1f(this.at(name), x);
    else this.gl.uniform2f(this.at(name), x, y);
  }

  /** Takes the video's frame; false when this browser can't. */
  take(i: number, video: HTMLVideoElement): boolean {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + i);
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
      return false;
    }
    if (!this.checked[i] && gl.getError() !== gl.NO_ERROR) return false;
    this.checked[i] = true;
    return true;
  }

  /** Takes one plane of a picture that was decoded into memory: a single value for each point. */
  plane(i: number, values: Uint8Array, width: number, height: number) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      width,
      height,
      0,
      gl.LUMINANCE,
      gl.UNSIGNED_BYTE,
      values,
    );
  }

  draw() {
    const { gl } = this;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  close() {
    const { gl } = this;
    this.textures.forEach(t => gl.deleteTexture(t));
    gl.deleteBuffer(this.buffer);
    gl.deleteProgram(this.program);
  }
}

const WAKE = ['loadeddata', 'canplay', 'seeked', 'pause', 'ended', 'resize'];

/** Calls back with each frame the video shows (its time in seconds), until the returned function is called. */
export function eachFrame(
  video: HTMLVideoElement,
  onFrame: (time: number) => void,
): () => void {
  // Older browsers don't tell.
  const exact = !!video.requestVideoFrameCallback;
  let live = true;
  let next = 0;
  let woken = 0;
  let last = -1;
  const ask = () => {
    if (!live) return;
    next = exact
      ? video.requestVideoFrameCallback((_, frame) => {
          onFrame(frame.mediaTime);
          ask();
        })
      : requestAnimationFrame(() => {
          if (video.currentTime !== last) {
            last = video.currentTime;
            onFrame(last);
          }
          ask();
        });
  };
  const wake = () => {
    cancelAnimationFrame(woken);
    woken = requestAnimationFrame(() => {
      if (live && video.readyState >= 2) onFrame(video.currentTime);
    });
  };
  WAKE.forEach(e => video.addEventListener(e, wake));
  wake();
  ask();
  return () => {
    live = false;
    if (exact) video.cancelVideoFrameCallback(next);
    else cancelAnimationFrame(next);
    cancelAnimationFrame(woken);
    WAKE.forEach(e => video.removeEventListener(e, wake));
  };
}
