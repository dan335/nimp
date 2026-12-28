import NodeImage from '../NodeImage.js';
import ColorSpaceProperties from './ColorSpaceProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';


// These do the same as tinycolor, including how it rounds, but don't make
// objects and strings for every pixel.

// tinycolor turns 0 - 1 into a percentage with two decimals
const fractions = Float64Array.from({ length: 256 }, (_, i) => {
  return i === 255 ? 1 : Math.trunc(i / 255 * 100 * 100) / 100 / 100;
});
const hues = Float64Array.from({ length: 256 }, (_, i) => i === 255 ? 1 : i / 255 * 360 / 360);

// the result of each conversion
const result = new Float64Array(3);


function hsvToRgb(hue, saturation, value) {
  const h = hues[hue] * 6;
  const s = fractions[saturation];
  const v = fractions[value];

  const i = Math.floor(h);
  const f = h - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  switch (i % 6) {
    case 0: return setRgb(v, t, p);
    case 1: return setRgb(q, v, p);
    case 2: return setRgb(p, v, t);
    case 3: return setRgb(p, q, v);
    case 4: return setRgb(t, p, v);
    default: return setRgb(v, p, q);
  }
}


function hslToRgb(hue, saturation, lightness) {
  const h = hues[hue];
  const s = fractions[saturation];
  const l = fractions[lightness];

  if (s === 0) {
    return setRgb(l, l, l);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  setRgb(hueToRgb(p, q, h + 1 / 3), hueToRgb(p, q, h), hueToRgb(p, q, h - 1 / 3));
}


function hueToRgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}


function setRgb(r, g, b) {
  result[0] = Math.round(r * 255);
  result[1] = Math.round(g * 255);
  result[2] = Math.round(b * 255);
}


// To hsv, or to hsl
function fromRgb(red, green, blue, isHsv) {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    if (isHsv) {
      s = d / max;
    } else {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    }

    if (max === r) {
      h = (g - b) / d + (g < b ? 6 : 0);
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }
    h /= 6;
  }

  result[0] = Math.round(h * 360 / 360 * 255);
  result[1] = Math.round(s * 255);
  result[2] = Math.round((isHsv ? max : l) * 255);
}


export default class ColorSpace extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Color Space', ColorSpaceProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.fromSpace = typeof settings.fromSpace !== 'undefined' ? settings.fromSpace : 'rgb';
    this.toSpace = typeof settings.toSpace !== 'undefined' ? settings.toSpace : 'hsl';
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      const image = this.inputs[0].image.clone();
      const data = image.bitmap.data;

      const { fromSpace, toSpace } = this;

      for (let idx = 0; idx < data.length; idx += 4) {
        result[0] = data[idx];
        result[1] = data[idx + 1];
        result[2] = data[idx + 2];

        // Convert from source space to RGB
        if (fromSpace === 'hsv') {
          hsvToRgb(result[0], result[1], result[2]);
        } else if (fromSpace === 'hsl') {
          hslToRgb(result[0], result[1], result[2]);
        }

        // Convert from RGB to target space
        if (toSpace !== 'rgb') {
          fromRgb(result[0], result[1], result[2], toSpace === 'hsv');
        }

        data[idx] = result[0];
        data[idx + 1] = result[1];
        data[idx + 2] = result[2];
      }

      this.image = image;
      super.run(inputThatTriggered);
    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  toJson() {
    let json = super.toJson();
    json.settings.fromSpace = this.fromSpace;
    json.settings.toSpace = this.toSpace;
    return json;
  }
}
