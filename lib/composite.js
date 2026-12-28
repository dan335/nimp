// Faster version of Jimp's composite, for the modes that blend each channel
// separately.
// https://www.w3.org/TR/compositing-1/


// s and d are the source and destination channel, times their alpha.
// sa and da are the alphas. All from 0 to 1.
const modes = {
  srcOver: (s, d, sa, da) => s + d * (1 - sa),
  dstOver: (s, d, sa, da) => d + s * (1 - da),
  multiply: (s, d, sa, da) => s * d + s * (1 - da) + d * (1 - sa),
  screen: (s, d, sa, da) => s * da + d * sa - s * d + s * (1 - da) + d * (1 - sa),
  overlay: (s, d, sa, da) => 2 * d <= da
    ? 2 * s * d + s * (1 - da) + d * (1 - sa)
    : s * (1 + da) + d * (1 + sa) - 2 * d * s - da * sa,
  darken: (s, d, sa, da) => Math.min(s * da, d * sa) + s * (1 - da) + d * (1 - sa),
  lighten: (s, d, sa, da) => Math.max(s * da, d * sa) + s * (1 - da) + d * (1 - sa),
  hardLight: (s, d, sa, da) => 2 * s <= sa
    ? 2 * s * d + s * (1 - da) + d * (1 - sa)
    : s * (1 + da) + d * (1 + sa) - 2 * d * s - da * sa,
  difference: (s, d, sa, da) => s + d - 2 * Math.min(s * da, d * sa),
  exclusion: (s, d, sa, da) => s * da + d * sa - 2 * s * d + s * (1 - da) + d * (1 - sa)
};


const toByte = value => Math.round(Math.min(Math.max(value * 255, 0), 255));


// The result for every source and destination value: table[source << 8 | destination]
export function createBlendTable(getValue) {
  const table = new Uint8Array(256 * 256);
  for (let s = 0; s < 256; s++) {
    for (let d = 0; d < 256; d++) {
      table[s << 8 | d] = getValue(s, d);
    }
  }
  return table;
}


// Draw source on image. The same as image.composite(source, x, y, options)
export default function composite(image, source, x, y, { mode, opacitySource, opacityDest }) {
  const blend = modes[mode];
  if (!blend || image.iccProfile !== source.iccProfile) {
    // colors of images with different profiles have to be converted
    return image.composite(source, x, y, { mode, opacitySource, opacityDest });
  }

  x = Math.round(x);
  y = Math.round(y);
  const { data, width: w, height: h } = image.bitmap;
  const { data: srcData, width: srcW, height: srcH } = source.bitmap;

  if (opacityDest !== 1) {
    for (let i = 3; i < data.length; i += 4) {
      data[i] = Math.round(data[i] * opacityDest);
    }
  }

  const x0 = Math.max(0, x), x1 = Math.min(w, x + srcW);
  const y0 = Math.max(0, y), y1 = Math.min(h, y + srcH);
  if (x0 >= x1 || y0 >= y1) {
    return image;
  }

  // Most images have the same alpha everywhere, so calculate every possible
  // color for the alphas of the first pixel
  const tableSourceAlpha = srcData[((y0 - y) * srcW + x0 - x) * 4 + 3];
  const tableAlpha = data[(y0 * w + x0) * 4 + 3];
  const table = createBlendTable((s, d) => {
    const sa = tableSourceAlpha / 255 * opacitySource;
    const da = tableAlpha / 255;
    return toByte(blend(s / 255 * sa, d / 255 * da, sa, da) / (da + sa - da * sa));
  });

  for (let row = y0; row < y1; row++) {
    let i = (row * w + x0) * 4;
    let p = ((row - y) * srcW + x0 - x) * 4;
    for (let col = x0; col < x1; col++, i += 4, p += 4) {
      const sourceAlpha = srcData[p + 3];
      const alpha = data[i + 3];
      const sa = sourceAlpha / 255 * opacitySource;
      const da = alpha / 255;
      const a = da + sa - da * sa;

      if (sourceAlpha === tableSourceAlpha && alpha === tableAlpha) {
        data[i] = table[srcData[p] << 8 | data[i]];
        data[i + 1] = table[srcData[p + 1] << 8 | data[i + 1]];
        data[i + 2] = table[srcData[p + 2] << 8 | data[i + 2]];
      } else {
        data[i] = toByte(blend(srcData[p] / 255 * sa, data[i] / 255 * da, sa, da) / a);
        data[i + 1] = toByte(blend(srcData[p + 1] / 255 * sa, data[i + 1] / 255 * da, sa, da) / a);
        data[i + 2] = toByte(blend(srcData[p + 2] / 255 * sa, data[i + 2] / 255 * da, sa, da) / a);
      }
      data[i + 3] = toByte(a);
    }
  }

  return image;
}
