/**
 * Reads an image file, crops it to a centred square and returns a compact JPEG data URL.
 * 256 px keeps the photo around 15–30 KB, small enough to be stored with the profile.
 */
export async function fileToAvatarDataUrl(file: File, size = 256): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Le fichier choisi n’est pas une image.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Image trop lourde (8 Mo maximum).');

  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Votre navigateur ne peut pas traiter cette image.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    bitmap.close();
  }
}
