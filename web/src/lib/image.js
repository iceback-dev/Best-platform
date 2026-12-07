/** Resize and compress an image file in the browser, returning a data URL we can store. */
export function readImageFile(file, { max = 900, quality = 0.75 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Choose an image first.'));
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return reject(new Error('Choose a PNG, JPG or WebP image.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('That file could not be read.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That image could not be opened.'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/** Verification documents may be a PDF or an image; PDFs are stored as-is (small files only). */
export function readDocumentFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Attach a document first.'));
    if (file.type === 'application/pdf') {
      if (file.size > 700000) return reject(new Error('That PDF is too large. Keep it under 700 KB.'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('That file could not be read.'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
      return;
    }
    readImageFile(file, { max: 1400, quality: 0.8 }).then(resolve, reject);
  });
}
