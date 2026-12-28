// The bytes of a Jimp bitmap, sharing its memory if possible.
// Some nodes set bitmap.data to a normal array.
export function getPixels(bitmap) {
  const data = bitmap.data;
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  return Uint8Array.from(data);
}
