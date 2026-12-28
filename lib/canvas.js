// Draws Jimp images to canvases.

import { getPixels } from './pixels.js';


export function toImageData(bitmap) {
  const width = Math.floor(bitmap.width);
  const height = Math.floor(bitmap.height);
  const length = width * height * 4;
  const data = getPixels(bitmap);

  if (data.length == length) {
    // same memory, not a copy
    return new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, length), width, height);
  }

  const copy = new Uint8ClampedArray(length);
  copy.set(data.subarray(0, length));
  return new ImageData(copy, width, height);
}


// image can be null.  returns false if there is nothing to show
export function drawImage(canvas, image) {
  const context = canvas.getContext ? canvas.getContext('2d') : null;

  if (!context || !image || !(image.bitmap.width >= 1 && image.bitmap.height >= 1)) {
    canvas.style.display = 'none';
    return false;
  }

  canvas.width = Math.floor(image.bitmap.width);
  canvas.height = Math.floor(image.bitmap.height);
  context.putImageData(toImageData(image.bitmap), 0, 0);
  canvas.style.display = 'block';
  return true;
}


// small version of image as a data url
export function createPreview(image, width) {
  const full = document.createElement('canvas');
  if (!drawImage(full, image)) return '';

  const small = document.createElement('canvas');
  small.width = width;
  small.height = Math.max(1, Math.round(width * full.height / full.width));
  const context = small.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.imageSmoothingEnabled = full.width > width; // keep pixels sharp when enlarging
  context.drawImage(full, 0, 0, small.width, small.height);
  return small.toDataURL();
}
