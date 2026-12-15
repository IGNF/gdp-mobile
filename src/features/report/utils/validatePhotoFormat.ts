/** Valeur de l'attribut `accept` des champs photo : seul le JPEG est proposé au sélecteur. */
export const PHOTO_ACCEPT = 'image/jpeg,.jpg,.jpeg';

const JPEG_REQUIRED_MESSAGE = 'Seules les photos au format JPEG (.jpg, .jpeg) sont acceptées.';

/** Signature des fichiers JPEG (SOI + début du premier marqueur). */
const JPEG_MAGIC_BYTES = [0xff, 0xd8, 0xff];

/**
 * Vérifie le contenu réel du fichier : l'extension et le type MIME ne suffisent pas
 * (type vide sur certaines WebViews Android, fichier renommé, etc.).
 */
async function hasJpegSignature(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, JPEG_MAGIC_BYTES.length).arrayBuffer());
    return JPEG_MAGIC_BYTES.every((byte, index) => header[index] === byte);
  } catch {
    return false;
  }
}

/** Refuse tout fichier qui n'est pas un JPEG (TIFF, BMP, PNG, HEIC, WebP…) : aucune conversion n'est faite. */
export async function validatePhotoFormat(
  file: File,
): Promise<{ valid: true } | { valid: false; message: string }> {
  if (await hasJpegSignature(file)) {
    return { valid: true };
  }

  return { valid: false, message: JPEG_REQUIRED_MESSAGE };
}
