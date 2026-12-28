import NodeImage from '../NodeImage.js';
import GaborNoiseProperties from './GaborNoiseProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import { Jimp } from "jimp";
import InputNumber from '../InputNumber.js';
import { getWords, greyWord, mulberry32 } from '../../../lib/pixelOps.js';


export default class GaborNoise extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Gabor Noise', GaborNoiseProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidthInput'),
      new InputNumber(this, 1, 'Height', 'hasHeightInput'),
      new InputNumber(this, 2, 'Frequency', 'hasFrequencyInput'),
      new InputNumber(this, 3, 'Angle', 'hasAngleInput'),
      new InputNumber(this, 4, 'Seed', 'hasSeedInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height'),
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.frequency = typeof settings.frequency !== 'undefined' ? settings.frequency : 0.1;
    this.angle = typeof settings.angle !== 'undefined' ? settings.angle : 45;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 0;
  }


  toJson() {
    let json = super.toJson();
    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.frequency = this.frequency;
    json.settings.angle = this.angle;
    json.settings.seed = this.seed;
    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let frequency = this.frequency;
    let angle = this.angle;
    let seed = this.seed;

    if (this.inputs[0].number != null) width = this.inputs[0].number;
    if (this.inputs[1].number != null) height = this.inputs[1].number;
    if (this.inputs[2].number != null) frequency = this.inputs[2].number;
    if (this.inputs[3].number != null) angle = this.inputs[3].number;
    if (this.inputs[4].number != null) seed = this.inputs[4].number;

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    frequency = Math.max(0.01, frequency);

    const rad = angle * Math.PI / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const sigma = 1 / (frequency * 2);

    const rand = mulberry32(seed);

    // Scatter Gabor kernels
    const numKernels = 100;
    const kernels = [];
    for (let i = 0; i < numKernels; i++) {
      kernels.push({
        x: rand() * width,
        y: rand() * height,
        phase: rand() * Math.PI * 2,
      });
    }

    // add up the kernels, each only where it isn't too far away
    const maxDist2 = sigma * sigma * 16;
    const reach = sigma * 4 + 1;
    const sums = new Float64Array(width * height);
    for (const kernel of kernels) {
      const x0 = Math.max(0, Math.floor(kernel.x - reach));
      const x1 = Math.min(width - 1, Math.ceil(kernel.x + reach));
      const y0 = Math.max(0, Math.floor(kernel.y - reach));
      const y1 = Math.min(height - 1, Math.ceil(kernel.y + reach));

      for (let y = y0; y <= y1; y++) {
        const dy = y - kernel.y;
        for (let x = x0; x <= x1; x++) {
          const dx = x - kernel.x;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > maxDist2) continue;

          // Rotate coordinates
          const rotX = dx * cosA + dy * sinA;
          const envelope = Math.exp(-dist2 / (2 * sigma * sigma));
          const wave = Math.cos(2 * Math.PI * frequency * rotX + kernel.phase);
          sums[y * width + x] += envelope * wave;
        }
      }
    }

    const image = new Jimp({ width, height });
    const words = getWords(image);
    for (let i = 0; i < sums.length; i++) {
      words[i] = greyWord(Math.max(0, Math.min(255, Math.round(128 + sums[i] * 20))));
    }

    this.image = image;
    super.run(inputThatTriggered);
  }


  passToChildren() {
    if (this.image) {
      this.outputs[1].connections.forEach(conn => {
        conn.number = this.image.bitmap.width;
        conn.runNode();
      });
      this.outputs[2].connections.forEach(conn => {
        conn.number = this.image.bitmap.height;
        conn.runNode();
      });
    }
    super.passToChildren();
  }
}
