// Browser: pick a local file with a hidden file input.
export const canPickFile = true;

export function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files && input.files[0];
      input.remove();
      resolve(file || null);
    };
    document.body.appendChild(input);
    input.click();
  });
}
