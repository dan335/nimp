import NodeImage from '../NodeImage.js';
import MaskProperties from './MaskProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';

// The rest of this file does the same as Jimp's mask, but faster
const toLinear = Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const linearRed = Float64Array.from(toLinear, v => 0.2224879 * v);
const linearGreen = Float64Array.from(toLinear, v => 0.7169038 * v);
const linearBlue = Float64Array.from(toLinear, v => 0.0606083 * v);

function toSrgb(value) {
  const v = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, Math.round(v * 255)));
}

// Result of toSrgb for each step. Between two steps with the same result it's
// the same too, so toSrgb is only needed for the others.
const STEPS = 4096;
const srgbSteps = Uint8Array.from({ length: STEPS + 2 }, (_, i) => toSrgb(i / STEPS));

function getGrey(r, g, b) {
  if (r === g && g === b) {
    return r;
  }
  const linear = linearRed[r] + linearGreen[g] + linearBlue[b];
  const step = (linear * STEPS) | 0;
  return srgbSteps[step] === srgbSteps[step + 1] ? srgbSteps[step] : toSrgb(linear);
}

function mask(image, source, offsetX, offsetY) {
  const { data, width: w, height: h } = image.bitmap;
  const { data: srcData, width: srcW, height: srcH } = source.bitmap;
  offsetX = Math.round(offsetX);
  offsetY = Math.round(offsetY);

  for (let y = Math.max(0, offsetY); y < Math.min(h, offsetY + srcH); y++) {
    for (let x = Math.max(0, offsetX); x < Math.min(w, offsetX + srcW); x++) {
      const p = ((y - offsetY) * srcW + x - offsetX) * 4;
      const i = (y * w + x) * 4 + 3;
      const grey = getGrey(srcData[p], srcData[p + 1], srcData[p + 2]);
      data[i] = Math.round((data[i] * grey * srcData[p + 3]) / (255 * 255));
    }
  }
}


export default class Mask extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Mask', MaskProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputImage(this, 1, 'Mask'),
      new InputNumber(this, 2, 'X', 'hasXInput'),
      new InputNumber(this, 3, 'Y', 'hasYInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.maskX = typeof settings.maskX !== 'undefined' ? settings.maskX : 0;
    this.maskY = typeof settings.maskY !== 'undefined' ? settings.maskY : 0;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image && this.inputs[1].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let maskX = this.maskX;
      let maskY = this.maskY;

      if (this.inputs[2].number != null) {
        maskX = this.inputs[2].number;
      }

      if (this.inputs[3].number != null) {
        maskY = this.inputs[3].number;
      }

      let image = this.inputs[0].image.clone();
      mask(image, this.inputs[1].image, maskX, maskY);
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

    json.settings.maskX = this.maskX;
    json.settings.maskY = this.maskY;

    return json;
  }
}
