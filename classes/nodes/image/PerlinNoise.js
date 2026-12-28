import NodeImage from '../NodeImage.js';
import PerlinNoiseProperties from './PerlinNoiseProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import { Jimp } from "jimp";
import InputNumber from '../InputNumber.js';
import { getWords, greyWord, mulberry32 } from '../../../lib/pixelOps.js';


export default class PerlinNoise extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Perlin Noise', PerlinNoiseProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidthInput'),
      new InputNumber(this, 1, 'Height', 'hasHeightInput'),
      new InputNumber(this, 2, 'Scale', 'hasScaleInput'),
      new InputNumber(this, 3, 'Seed', 'hasSeedInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height'),
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.scale = typeof settings.scale !== 'undefined' ? settings.scale : 4;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 0;
  }


  toJson() {
    let json = super.toJson();
    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.scale = this.scale;
    json.settings.seed = this.seed;
    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let scale = this.scale;
    let seed = this.seed;

    if (this.inputs[0].number != null) width = this.inputs[0].number;
    if (this.inputs[1].number != null) height = this.inputs[1].number;
    if (this.inputs[2].number != null) scale = this.inputs[2].number;
    if (this.inputs[3].number != null) seed = this.inputs[3].number;

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    scale = Math.max(0.1, scale);

    // Generate permutation table from seed
    const rand = mulberry32(seed);
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    // Gradient vectors
    const gradX = [1, -1, 1, -1, 1, -1, 0, 0];
    const gradY = [1, 1, -1, -1, 0, 0, 1, -1];

    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

    // everything that is the same for a whole column
    const cells = new Uint8Array(width);
    const xfs = new Float64Array(width);
    const us = new Float64Array(width);
    for (let x = 0; x < width; x++) {
      const nx = x / width * scale;
      cells[x] = Math.floor(nx) & 255;
      xfs[x] = nx - Math.floor(nx);
      us[x] = fade(xfs[x]);
    }

    const image = new Jimp({ width, height });
    const words = getWords(image);

    for (let y = 0; y < height; y++) {
      const ny = y / height * scale;
      const Y = Math.floor(ny) & 255;
      const yf = ny - Math.floor(ny);
      const v = fade(yf);

      for (let x = 0; x < width; x++) {
        const X = cells[x];
        const xf = xfs[x];
        const u = us[x];

        const g00 = perm[perm[X] + Y] & 7;
        const g01 = perm[perm[X] + Y + 1] & 7;
        const g10 = perm[perm[X + 1] + Y] & 7;
        const g11 = perm[perm[X + 1] + Y + 1] & 7;
        const n00 = gradX[g00] * xf + gradY[g00] * yf;
        const n10 = gradX[g10] * (xf - 1) + gradY[g10] * yf;
        const n01 = gradX[g01] * xf + gradY[g01] * (yf - 1);
        const n11 = gradX[g11] * (xf - 1) + gradY[g11] * (yf - 1);
        const top = n00 + u * (n10 - n00);
        const bottom = n01 + u * (n11 - n01);

        const val = (top + v * (bottom - top) + 1) * 0.5;
        words[y * width + x] = greyWord(Math.max(0, Math.min(255, Math.round(val * 255))));
      }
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
