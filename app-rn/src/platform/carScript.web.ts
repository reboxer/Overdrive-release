// Browser: loads one of the car's own scripts (web/shared) into the page.
import { BASE_URL } from '@api/transport';

export const addScript = (src: string) =>
  new Promise<void>((done, failed) => {
    const script = document.createElement('script');
    script.src = src;
    // In order, though they load together.
    script.async = false;
    script.onload = () => done();
    script.onerror = () => {
      script.remove();
      failed(new Error(src));
    };
    document.head.appendChild(script);
  });

export const carScript = (file: string) =>
  addScript(`${BASE_URL}/shared/${file}`);
