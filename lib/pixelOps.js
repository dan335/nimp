// Fast versions of common pixel work.
// They give the same pixels as the Jimp methods with the same names, but don't
// call a function for every pixel.
// The ones that take an image change it.


// Whole pixels, one number each: 0xAABBGGRR.  Shares the image's memory.
export function getWords(image) {
  let data = image.bitmap.data;
  if (!ArrayBuffer.isView(data) || data.byteOffset % 4 !== 0) {
    // Uint32Array needs aligned memory
    const copy = Buffer.alloc(data.length);
    copy.set(data);
    image.bitmap.data = data = copy;
  }
  return new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
}


// Opaque grey pixel for getWords
export function greyWord(value) {
  return ((value & 255) * 0x010101 | 0xff000000) >>> 0;
}


// 256 bytes, one for each value a channel can have
export function createTable(getValue) {
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    table[i] = getValue(i);
  }
  return table;
}


// Replace each channel's value by the one in its table. Doesn't change alpha.
export function applyTables(image, red, green = red, blue = red) {
  const data = image.bitmap.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i] = red[data[i]];
    data[i + 1] = green[data[i + 1]];
    data[i + 2] = blue[data[i + 2]];
  }
  return image;
}


export function applyAlphaTable(image, table) {
  const data = image.bitmap.data;
  for (let i = 3; i < data.length; i += 4) {
    data[i] = table[data[i]];
  }
  return image;
}


export function luminance(r, g, b) {
  return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
}


export function greyscale(image) {
  const words = getWords(image);
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const grey = luminance(word & 255, (word >>> 8) & 255, (word >>> 16) & 255);
    words[i] = (word & 0xff000000) | (grey * 0x010101);
  }
  return image;
}


// Average of red, green and blue for each pixel, from 0 to 1
export function getHeights(image) {
  const { data, width, height } = image.bitmap;
  const table = new Float64Array(766);
  for (let i = 0; i < table.length; i++) {
    table[i] = i / 3 / 255;
  }

  const heights = new Float64Array(width * height);
  for (let i = 0, p = 0; i < heights.length; i++, p += 4) {
    heights[i] = table[data[p] + data[p + 1] + data[p + 2]];
  }
  return heights;
}


// The horizontal and vertical slope at each pixel, one row at a time:
// onRow(y, slopesX, slopesY)
export function forEachSobelRow(heights, w, h, onRow) {
  const slopesX = new Float64Array(w);
  const slopesY = new Float64Array(w);

  for (let y = 0; y < h; y++) {
    const above = Math.max(0, y - 1) * w;
    const row = y * w;
    const below = Math.min(h - 1, y + 1) * w;

    let tl = heights[above], t = tl;
    let l = heights[row], c = l;
    let bl = heights[below], b = bl;

    for (let x = 0; x < w; x++) {
      const right = x < w - 1 ? x + 1 : x;
      const tr = heights[above + right];
      const r = heights[row + right];
      const br = heights[below + right];

      slopesX[x] = (tr + 2 * r + br) - (tl + 2 * l + bl);
      slopesY[x] = (bl + 2 * b + br) - (tl + 2 * t + tr);

      tl = t; t = tr;
      l = c; c = r;
      bl = b; b = br;
    }

    onRow(y, slopesX, slopesY);
  }
}


// Same as image.convolution(kernel)
export function convolve(image, kernel) {
  const { data, width: w, height: h } = image.bitmap;
  const src = Uint8Array.from(data);
  const rows = kernel.length;
  const cols = kernel[0].length;
  const originX = Math.floor((cols - 1) / 2);
  const originY = Math.floor((rows - 1) / 2);

  const weights = [], xs = [], ys = [];
  for (let ky = 0; ky < rows; ky++) {
    for (let kx = 0; kx < cols; kx++) {
      if (kernel[ky][kx] !== 0) {
        weights.push(kernel[ky][kx]);
        xs.push(kx - originX);
        ys.push(ky - originY);
      }
    }
  }
  const count = weights.length;
  const weight = Float64Array.from(weights);
  const offsets = Int32Array.from(weights, (_, i) => (ys[i] * w + xs[i]) * 4);
  const edgeOffsets = new Int32Array(count);

  for (let y = 0; y < h; y++) {
    const isEdgeRow = y < originY || y + rows - originY > h;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      let used = offsets;
      if (isEdgeRow || x < originX || x + cols - originX > w) {
        // use the nearest pixel in the image
        used = edgeOffsets;
        for (let i = 0; i < count; i++) {
          const sx = Math.min(Math.max(x + xs[i], 0), w - 1);
          const sy = Math.min(Math.max(y + ys[i], 0), h - 1);
          edgeOffsets[i] = (sy * w + sx) * 4 - idx;
        }
      }

      let r = 0, g = 0, b = 0;
      for (let i = 0; i < count; i++) {
        const p = idx + used[i];
        const k = weight[i];
        r += src[p] * k;
        g += src[p + 1] * k;
        b += src[p + 2] * k;
      }
      data[idx] = r <= 0 ? 0 : r >= 255 ? 255 : Math.round(r);
      data[idx + 1] = g <= 0 ? 0 : g >= 255 ? 255 : Math.round(g);
      data[idx + 2] = b <= 0 ? 0 : b >= 255 ? 255 : Math.round(b);
    }
  }
  return image;
}


// Fill an image made of a few different rows, like a tile pattern.
// getKey(y) says which rows are the same. fillRow(y, words, start) draws one.
export function fillRows(image, getKey, fillRow) {
  const { width, height } = image.bitmap;
  const words = getWords(image);
  const drawn = new Map();

  for (let y = 0; y < height; y++) {
    const start = y * width;
    const key = getKey(y);
    if (drawn.has(key)) {
      const from = drawn.get(key);
      words.copyWithin(start, from, from + width);
    } else {
      fillRow(y, words, start, width);
      drawn.set(key, start);
    }
  }
  return image;
}


// Random numbers from 0 to 1 that are always the same for the same seed
export function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}
