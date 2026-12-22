const MAX_DIMENSION = 1920;
const JPEG_QUALITY = 0.8;

/** Nombre de points échantillonnés par côté pour contrôler le résultat du décodage. */
const SAMPLE_GRID_SIZE = 16;
/** En dessous de cet écart-type (sur 255), l'image est jugée uniforme : une vraie photo a toujours du bruit. */
const FLAT_IMAGE_MAX_STD_DEV = 2;

type ImageSource = CanvasImageSource & { width: number; height: number };

/**
 * Certains décodeurs JPEG (matériels, WebView anciennes…) échouent sans lever d'erreur sur des JPEG
 * atypiques (largeur impaire en 4:2:0, qualité 100, photos retouchées) et rendent une image uniforme,
 * typiquement verte (plans YUV à zéro). On détecte ce cas en échantillonnant le canvas.
 */
function isUniformCanvas(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = context.getImageData(0, 0, width, height);
  const sums = [0, 0, 0];
  const squares = [0, 0, 0];
  let count = 0;

  for (let row = 0; row < SAMPLE_GRID_SIZE; row += 1) {
    const y = Math.min(height - 1, Math.floor(((row + 0.5) * height) / SAMPLE_GRID_SIZE));
    for (let column = 0; column < SAMPLE_GRID_SIZE; column += 1) {
      const x = Math.min(width - 1, Math.floor(((column + 0.5) * width) / SAMPLE_GRID_SIZE));
      const offset = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        const value = data[offset + channel];
        sums[channel] += value;
        squares[channel] += value * value;
      }
      count += 1;
    }
  }

  return sums.every((sum, channel) => {
    const mean = sum / count;
    const variance = squares[channel] / count - mean * mean;
    return Math.sqrt(Math.max(0, variance)) < FLAT_IMAGE_MAX_STD_DEV;
  });
}

async function decodeWithImageBitmap(file: File): Promise<ImageSource | null> {
  if (typeof createImageBitmap !== 'function') {
    return null;
  }
  return createImageBitmap(file).catch(() => null);
}

/** Second chemin de décodage (élément <img>), utilisé quand createImageBitmap rend une image uniforme. */
function decodeWithImageElement(file: File): Promise<ImageSource | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    image.src = objectUrl;
  });
}

function releaseSource(source: ImageSource): void {
  if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
    source.close();
  }
}

/**
 * Dessine la source redimensionnée dans un canvas.
 * Renvoie null si le canvas est indisponible, 'uniform' si le décodage semble avoir échoué.
 */
function drawToCanvas(source: ImageSource): HTMLCanvasElement | 'uniform' | null {
  const scale = Math.min(1, MAX_DIMENSION / Math.max(source.width, source.height));
  const targetWidth = Math.round(source.width * scale);
  const targetHeight = Math.round(source.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return null;
  }

  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  return isUniformCanvas(context, targetWidth, targetHeight) ? 'uniform' : canvas;
}

/**
 * Redimensionne et ré-encode en JPEG pour réduire le poids avant envoi.
 * Lève une erreur si aucun chemin de décodage ne donne une image exploitable (image uniforme/verte).
 */
export async function compressPhotoFile(file: File): Promise<File> {
  const decoders = [decodeWithImageBitmap, decodeWithImageElement];
  let canvas: HTMLCanvasElement | null = null;
  let sawUniformImage = false;

  for (const decode of decoders) {
    const source = await decode(file);
    if (!source || !source.width || !source.height) {
      continue;
    }

    const result = drawToCanvas(source);
    releaseSource(source);

    if (result === 'uniform') {
      sawUniformImage = true;
      continue;
    }
    if (!result) {
      return file;
    }
    canvas = result;
    break;
  }

  if (!canvas) {
    if (sawUniformImage) {
      throw new Error('Décodage de la photo invalide (image uniforme)');
    }
    // Aucun décodeur n'a pu lire l'image : comportement historique, on envoie le fichier tel quel.
    return file;
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
  });
  if (!blob) {
    return file;
  }

  const fileName = `${file.name.replace(/\.\w+$/, '')}.jpg`;
  return new File([blob], fileName, { type: 'image/jpeg', lastModified: file.lastModified });
}
