// Faster versions of Jimp's blur and gaussian.
// They blur one channel at a time, and whole rows instead of whole columns,
// because that's how the pixels are in memory.


// Used by blur to divide by the size of the blur. From Jimp:
// Superfast Blur 0.5, Copyright (c) 2011 Mario Klingemann, MIT license
// http://www.quasimondo.com/BoxBlurForCanvas/FastBlur.js
const mulTable = [
  1, 57, 41, 21, 203, 34, 97, 73, 227, 91, 149, 62, 105, 45, 39, 137, 241, 107,
  3, 173, 39, 71, 65, 238, 219, 101, 187, 87, 81, 151, 141, 133, 249, 117, 221,
  209, 197, 187, 177, 169, 5, 153, 73, 139, 133, 127, 243, 233, 223, 107, 103,
  99, 191, 23, 177, 171, 165, 159, 77, 149, 9, 139, 135, 131, 253, 245, 119,
  231, 224, 109, 211, 103, 25, 195, 189, 23, 45, 175, 171, 83, 81, 79, 155, 151,
  147, 9, 141, 137, 67, 131, 129, 251, 123, 30, 235, 115, 113, 221, 217, 53, 13,
  51, 50, 49, 193, 189, 185, 91, 179, 175, 43, 169, 83, 163, 5, 79, 155, 19, 75,
  147, 145, 143, 35, 69, 17, 67, 33, 65, 255, 251, 247, 243, 239, 59, 29, 229,
  113, 111, 219, 27, 213, 105, 207, 51, 201, 199, 49, 193, 191, 47, 93, 183,
  181, 179, 11, 87, 43, 85, 167, 165, 163, 161, 159, 157, 155, 77, 19, 75, 37,
  73, 145, 143, 141, 35, 138, 137, 135, 67, 33, 131, 129, 255, 63, 250, 247, 61,
  121, 239, 237, 117, 29, 229, 227, 225, 111, 55, 109, 216, 213, 211, 209, 207,
  205, 203, 201, 199, 197, 195, 193, 48, 190, 47, 93, 185, 183, 181, 179, 178,
  176, 175, 173, 171, 85, 21, 167, 165, 41, 163, 161, 5, 79, 157, 78, 154, 153,
  19, 75, 149, 74, 147, 73, 144, 143, 71, 141, 140, 139, 137, 17, 135, 134, 133,
  66, 131, 65, 129, 1,
];
const shgTable = [
  0, 9, 10, 10, 14, 12, 14, 14, 16, 15, 16, 15, 16, 15, 15, 17, 18, 17, 12, 18,
  16, 17, 17, 19, 19, 18, 19, 18, 18, 19, 19, 19, 20, 19, 20, 20, 20, 20, 20,
  20, 15, 20, 19, 20, 20, 20, 21, 21, 21, 20, 20, 20, 21, 18, 21, 21, 21, 21,
  20, 21, 17, 21, 21, 21, 22, 22, 21, 22, 22, 21, 22, 21, 19, 22, 22, 19, 20,
  22, 22, 21, 21, 21, 22, 22, 22, 18, 22, 22, 21, 22, 22, 23, 22, 20, 23, 22,
  22, 23, 23, 21, 19, 21, 21, 21, 23, 23, 23, 22, 23, 23, 21, 23, 22, 23, 18,
  22, 23, 20, 22, 23, 23, 23, 21, 22, 20, 22, 21, 22, 24, 24, 24, 24, 24, 22,
  21, 24, 23, 23, 24, 21, 24, 23, 24, 22, 24, 24, 22, 24, 24, 22, 23, 24, 24,
  24, 20, 23, 22, 23, 24, 24, 24, 24, 24, 24, 24, 23, 21, 23, 22, 23, 24, 24,
  24, 22, 24, 24, 24, 23, 22, 24, 24, 25, 23, 25, 25, 23, 24, 25, 25, 24, 22,
  25, 25, 25, 24, 23, 24, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 25, 23,
  25, 23, 24, 25, 25, 25, 25, 25, 25, 25, 25, 25, 24, 22, 25, 25, 23, 25, 25,
  20, 24, 25, 24, 25, 25, 22, 24, 25, 24, 25, 24, 25, 25, 24, 25, 25, 25, 25,
  22, 25, 25, 25, 24, 25, 24, 25, 18,
];


function premultiplyAlpha(data) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a !== 255) {
      data[i] = Math.round((data[i] * a) / 255);
      data[i + 1] = Math.round((data[i + 1] * a) / 255);
      data[i + 2] = Math.round((data[i + 2] * a) / 255);
    }
  }
}


function unpremultiplyAlpha(data) {
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
    } else if (a !== 255) {
      data[i] = Math.min(255, Math.round((data[i] * 255) / a));
      data[i + 1] = Math.min(255, Math.round((data[i + 1] * 255) / a));
      data[i + 2] = Math.min(255, Math.round((data[i + 2] * 255) / a));
    }
  }
}


function isOpaque(data) {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 255) return false;
  }
  return true;
}


// Same as image.blur(radius)
export function blur(image, radius) {
  const r = Math.min(mulTable.length - 1, Math.max(1, Math.round(radius)));
  const { data, width: w, height: h } = image.bitmap;
  const scale = mulTable[r] / 2 ** shgTable[r];
  const shrink = sum => Math.min(255, Math.floor(sum * scale));

  const plane = new Uint8Array(w * h);
  const sums = new Int32Array(w * h);
  const columns = new Int32Array(w);
  const opaque = isOpaque(data);

  if (!opaque) {
    premultiplyAlpha(data);
  }

  for (let c = 0; c < (opaque ? 3 : 4); c++) {
    for (let i = 0, p = c; i < plane.length; i++, p += 4) {
      plane[i] = data[p];
    }

    for (let pass = 0; pass < 2; pass++) {
      // sum of the pixels to the left and right
      for (let y = 0; y < h; y++) {
        const start = y * w;
        const end = start + w - 1;
        let sum = plane[start] * (r + 1);
        for (let i = 1; i <= r; i++) {
          sum += plane[Math.min(end, start + i)];
        }
        for (let i = start; i <= end; i++) {
          sums[i] = sum;
          const next = i + r + 1;
          const last = i - r;
          sum += plane[next < end ? next : end] - plane[last > start ? last : start];
        }
      }

      // sum of the rows above and below
      for (let x = 0; x < w; x++) {
        columns[x] = sums[x] * (r + 1);
      }
      for (let i = 1; i <= r; i++) {
        const row = Math.min(h - 1, i) * w;
        for (let x = 0; x < w; x++) {
          columns[x] += sums[row + x];
        }
      }
      for (let y = 0; y < h; y++) {
        const row = y * w;
        const next = Math.min(h - 1, y + r + 1) * w;
        const last = Math.max(0, y - r) * w;
        for (let x = 0; x < w; x++) {
          const sum = columns[x];
          const value = sum * scale;
          plane[row + x] = value > 255 ? 255 : value;
          columns[x] = sum + sums[next + x] - sums[last + x];
        }
      }
    }

    for (let i = 0, p = c; i < plane.length; i++, p += 4) {
      data[p] = plane[i];
    }
  }

  if (opaque) {
    // alpha is the same everywhere, so it only needs to be blurred once
    const size = (2 * r + 1) ** 2;
    const alpha = shrink(shrink(255 * size) * size);
    if (alpha !== 255) {
      for (let i = 3; i < data.length; i += 4) {
        data[i] = alpha;
      }
    }
  }
  unpremultiplyAlpha(data);

  return image;
}


// Almost the same as image.gaussian(sigma): it can differ by a level or so
export function gaussianBlur(image, sigma) {
  const { data, width: w, height: h } = image.bitmap;
  const plane = new Float32Array(w * h);
  const temp = new Float32Array(w * h);
  const blurRows = createGaussian(sigma, w);
  const blurColumns = createGaussian(sigma, h);
  const blurPlane = () => {
    // rows, then columns by turning the image
    blurRows(plane, temp, h);
    blurColumns(temp, plane, w);
  };

  if (isOpaque(data)) {
    for (let c = 0; c < 3; c++) {
      for (let i = 0, p = c; i < plane.length; i++, p += 4) {
        plane[i] = data[p];
      }
      blurPlane();
      for (let i = 0, p = c; i < plane.length; i++, p += 4) {
        const value = plane[i];
        data[p] = value <= 0 ? 0 : value >= 255 ? 255 : value + 0.5;
      }
    }
    return image;
  }

  // transparent pixels count less
  const alphas = new Float32Array(w * h);
  for (let i = 0, p = 3; i < plane.length; i++, p += 4) {
    plane[i] = data[p];
  }
  blurPlane();
  alphas.set(plane);

  for (let c = 0; c < 3; c++) {
    for (let i = 0, p = 0; i < plane.length; i++, p += 4) {
      plane[i] = data[p + c] * data[p + 3];
    }
    blurPlane();
    for (let i = 0, p = c; i < plane.length; i++, p += 4) {
      // fully transparent pixels become transparent black
      const value = alphas[i] < 0.5 ? 0 : plane[i] / alphas[i];
      data[p] = value <= 0 ? 0 : value >= 255 ? 255 : value + 0.5;
    }
  }
  for (let i = 0, p = 3; i < plane.length; i++, p += 4) {
    data[p] = Math.max(0, Math.min(255, Math.round(alphas[i])));
  }
  return image;
}


// Returns a function that blurs `count` rows of `size` numbers and writes them
// as columns.
function createGaussian(sigma, size) {
  // same weights as Jimp: it cuts off the ends of the gaussian
  const radius = Math.ceil(sigma * 2.57);
  const weights = new Float64Array(radius + 1);
  let total = 0;
  for (let i = 0; i <= radius; i++) {
    weights[i] = Math.exp(-(i * i) / (2 * sigma * sigma));
    total += i ? 2 * weights[i] : weights[i];
  }
  for (let i = 0; i <= radius; i++) {
    weights[i] /= total;
  }

  const blurLine = radius <= 12 ? addWeights(weights) : addWaves(weights);

  // room for the pixels outside of the image, which are the same as the
  // nearest one inside
  const pad = radius + 1;
  const line = new Float64Array(size + 2 * pad);
  const result = new Float64Array(size);

  return (src, dst, count) => {
    for (let row = 0; row < count; row++) {
      const start = row * size;
      for (let i = 0; i < size; i++) {
        line[pad + i] = src[start + i];
      }
      line.fill(src[start], 0, pad);
      line.fill(src[start + size - 1], pad + size);

      blurLine(line, pad, result, size);
      for (let i = 0, p = row; i < size; i++, p += count) {
        dst[p] = result[i];
      }
    }
  };
}


function addWeights(weights) {
  return (line, pad, result, size) => {
    for (let i = 0; i < size; i++) {
      const p = pad + i;
      let sum = line[p] * weights[0];
      for (let k = 1; k < weights.length; k++) {
        sum += (line[p - k] + line[p + k]) * weights[k];
      }
      result[i] = sum;
    }
  };
}


// For big blurs. Takes as long for any size.
// The weights are almost a sum of a few cosines. The pixels multiplied by a
// cosine can be summed quickly, because for a cosine with whole periods in the
// kernel sum[i + 1] + sum[i - 1] is 2 * cos(speed) * sum[i], plus a bit for the
// pixels that enter and leave.
function addWaves(weights) {
  const radius = weights.length - 1;
  const size = 2 * radius + 1;
  const numWaves = 7;
  const amount = [], edge = [], twoCos = [], cosines = [];
  for (let k = 0; k < numWaves; k++) {
    const speed = 2 * Math.PI * k / size;
    cosines[k] = Float64Array.from(weights, (_, i) => Math.cos(speed * i));
    let sum = weights[0];
    for (let i = 1; i <= radius; i++) {
      sum += 2 * weights[i] * cosines[k][i];
    }
    amount[k] = sum * (k ? 2 : 1) / size;
    edge[k] = cosines[k][radius];
    twoCos[k] = 2 * Math.cos(speed);
  }
  const [a0, a1, a2, a3, a4, a5, a6] = amount;
  const [, e1, e2, e3, e4, e5, e6] = edge;
  const [, c1, c2, c3, c4, c5, c6] = twoCos;

  const sumAt = (line, p, k) => {
    let sum = line[p];
    for (let i = 1; i <= radius; i++) {
      sum += (line[p - i] + line[p + i]) * cosines[k][i];
    }
    return sum;
  };
  // the sum one pixel before the first one. Everything there is outside of the
  // image, except for the last pixels of the kernel
  const sumBefore = (line, pad, k) => {
    let sum = line[pad - 1];
    for (let i = 1; i <= radius; i++) {
      sum += (line[0] + line[pad - 1 + i]) * cosines[k][i];
    }
    return sum;
  };

  return (line, pad, result, size) => {
    let s0 = sumAt(line, pad, 0);
    let s1 = sumAt(line, pad, 1), p1 = sumBefore(line, pad, 1);
    let s2 = sumAt(line, pad, 2), p2 = sumBefore(line, pad, 2);
    let s3 = sumAt(line, pad, 3), p3 = sumBefore(line, pad, 3);
    let s4 = sumAt(line, pad, 4), p4 = sumBefore(line, pad, 4);
    let s5 = sumAt(line, pad, 5), p5 = sumBefore(line, pad, 5);
    let s6 = sumAt(line, pad, 6), p6 = sumBefore(line, pad, 6);

    for (let i = 0; i < size; i++) {
      result[i] = a0 * s0 + a1 * s1 + a2 * s2 + a3 * s3 + a4 * s4 + a5 * s5 + a6 * s6;

      const p = pad + i;
      const enters = line[p + radius + 1];
      const leaves = line[p - radius];
      const change = enters - leaves + line[p - radius - 1] - line[p + radius];
      s0 += enters - leaves;
      const n1 = c1 * s1 - p1 + e1 * change; p1 = s1; s1 = n1;
      const n2 = c2 * s2 - p2 + e2 * change; p2 = s2; s2 = n2;
      const n3 = c3 * s3 - p3 + e3 * change; p3 = s3; s3 = n3;
      const n4 = c4 * s4 - p4 + e4 * change; p4 = s4; s4 = n4;
      const n5 = c5 * s5 - p5 + e5 * change; p5 = s5; s5 = n5;
      const n6 = c6 * s6 - p6 + e6 * change; p6 = s6; s6 = n6;
    }
  };
}
