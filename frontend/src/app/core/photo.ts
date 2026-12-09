/** Shrinks a chosen picture to a small JPEG (longest side 320 px) plus a tiny copy (96 px) for lists. Returns data URLs, a few dozen KB at most. */
export function resizePhoto(file: File): Promise<{ photo: string; thumb: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new Error('Choose a picture (JPEG or PNG).')); return; }
    const url = URL.createObjectURL(file); const img = new Image();
    const draw = (max: number, q: number) => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const x = c.getContext('2d'); if (!x) throw new Error('This browser cannot prepare the photo.');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', q);
    };
    img.onload = () => { URL.revokeObjectURL(url); try { resolve({ photo: draw(320, 0.82), thumb: draw(96, 0.7) }); } catch (e) { reject(e); } };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That picture could not be opened. Try another one.')); };
    img.src = url;
  });
}
