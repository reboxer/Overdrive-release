// Browser: plays the live stream with a decoder of our own (Broadway), on the processor: for browsers with nothing else.
import { VideoShader } from '../videoGl';
import { show, type Play } from './livePlayer';
import type { FromWorker, ToWorker } from './processorWorker';
import { openStream } from './stream';

/** Brightness and two colours to red, green and blue (Rec. 601). */
const COLOURS = `
precision highp float;
varying vec2 vUV;
uniform sampler2D uY, uU, uV;
const mat3 toRgb = mat3(
  1.16438, 1.16438, 1.16438,
  0.0, -0.39176, 2.01723,
  1.59603, -0.81297, 0.0);
void main() {
  vec2 at = vec2(vUV.x, 1.0 - vUV.y);
  vec3 yuv = vec3(
    texture2D(uY, at).r, texture2D(uU, at).r, texture2D(uV, at).r);
  gl_FragColor = vec4(
    toRgb * yuv + vec3(-0.87079, 0.52959, -1.08139), 1.0);
}`;

export const playOnProcessor: Play = async (host, on) => {
  const canvas = show(host, document.createElement('canvas'));
  const shader = new VideoShader(canvas, COLOURS, ['uY', 'uU', 'uV']);
  const worker = new Worker(new URL('./processorWorker.ts', import.meta.url), {
    type: 'module',
  });
  const send = (message: ToWorker, handOver: ArrayBuffer) =>
    worker.postMessage(message, [handOver]);

  const stream = openStream('/ws?decoder=broadway', {
    ...on,
    data: packet => send({ packet }, packet.buffer),
  });

  function draw(planes: ArrayBuffer, width: number, height: number) {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const all = width * height;
    const half = [width / 2, height / 2] as const;
    shader.plane(0, new Uint8Array(planes, 0, all), width, height);
    shader.plane(1, new Uint8Array(planes, all, all / 4), ...half);
    shader.plane(2, new Uint8Array(planes, all * 1.25, all / 4), ...half);
    shader.draw();
  }

  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if ('failed' in data) {
      console.warn(data.failed);
      stream.fail();
      return;
    }
    draw(data.planes, data.width, data.height);
    send({ spare: data.planes }, data.planes);
    stream.shown();
    on.frame(data.width, data.height);
  };
  worker.onerror = () => stream.fail();

  return () => {
    stream.stop();
    worker.terminate();
    shader.close();
  };
};
