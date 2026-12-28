import NodeImage from '../NodeImage.js';
import AnisotropicBlurProperties from './AnisotropicBlurProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';


// Math.exp(-difference ** 2 / KAPPA ** 2), but faster.
// The table has the values for whole steps, and the rest of the step is small
// enough to use the first terms of the series of exp.
const KAPPA = 30;
const STEPS = 256;
const conductances = new Float64Array(Math.ceil(256 * 256 / (KAPPA * KAPPA)) * STEPS + 1);
for (let i = 0; i < conductances.length; i++) {
  conductances[i] = Math.exp(-i / STEPS);
}

function getConductance(difference) {
  const power = difference * difference * (1 / (KAPPA * KAPPA));
  const step = (power * STEPS) | 0;
  const rest = power - step * (1 / STEPS);
  return conductances[step] * (1 + rest * (-1 + rest * (1 / 2 + rest * (-1 / 6 + rest * (1 / 24 - rest * (1 / 120))))));
}


export default class AnisotropicBlur extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Anisotropic Blur', AnisotropicBlurProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Iterations', 'hasIterationsInput'),
      new InputNumber(this, 2, 'Strength', 'hasStrengthInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.iterations = typeof settings.iterations !== 'undefined' ? settings.iterations : 5;
    this.strength = typeof settings.strength !== 'undefined' ? settings.strength : 0.15;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let iterations = this.iterations;
      let strength = this.strength;
      if (this.inputs[1].number != null) iterations = this.inputs[1].number;
      if (this.inputs[2].number != null) strength = this.inputs[2].number;
      iterations = Math.max(1, Math.min(30, Math.round(iterations)));
      strength = Math.max(0.01, Math.min(0.5, strength));

      const src = this.inputs[0].image;
      const w = src.bitmap.width;
      const h = src.bitmap.height;

      // Work with float buffers
      let current = new Float32Array(w * h * 3);
      const srcData = src.bitmap.data;

      for (let i = 0, j = 0; i < srcData.length; i += 4, j += 3) {
        current[j] = srcData[i];
        current[j + 1] = srcData[i + 1];
        current[j + 2] = srcData[i + 2];
      }

      // Perona-Malik anisotropic diffusion
      const next = new Float32Array(w * h * 3);

      for (let iter = 0; iter < iterations; iter++) {
        // The first time is from one array to the other, after that pixels are
        // changed in place
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 3;
            const above = y > 0 ? idx - w * 3 : idx;
            const below = y < h - 1 ? idx + w * 3 : idx;
            const left = x > 0 ? idx - 3 : idx;
            const right = x < w - 1 ? idx + 3 : idx;
            for (let c = 0; c < 3; c++) {
              const center = current[idx + c];
              const north = current[above + c] - center;
              const south = current[below + c] - center;
              const east = current[right + c] - center;
              const west = current[left + c] - center;
              next[idx + c] = center + strength * (
                getConductance(north) * north
                + getConductance(south) * south
                + getConductance(east) * east
                + getConductance(west) * west
              );
            }
          }
        }
        current = next;
      }

      const image = src.clone();
      const outData = image.bitmap.data;

      for (let i = 0, j = 0; i < outData.length; i += 4, j += 3) {
        outData[i] = Math.max(0, Math.min(255, Math.round(current[j])));
        outData[i + 1] = Math.max(0, Math.min(255, Math.round(current[j + 1])));
        outData[i + 2] = Math.max(0, Math.min(255, Math.round(current[j + 2])));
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
    json.settings.iterations = this.iterations;
    json.settings.strength = this.strength;
    return json;
  }
}
