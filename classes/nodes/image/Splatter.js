import NodeImage from '../NodeImage.js';
import SplatterProperties from './SplatterProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import { Jimp } from "jimp";
import InputNumber from '../InputNumber.js';
import { getWords, greyWord, mulberry32 } from '../../../lib/pixelOps.js';


export default class Splatter extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Splatter', SplatterProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidthInput'),
      new InputNumber(this, 1, 'Height', 'hasHeightInput'),
      new InputNumber(this, 2, 'Count', 'hasCountInput'),
      new InputNumber(this, 3, 'Seed', 'hasSeedInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height'),
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.count = typeof settings.count !== 'undefined' ? settings.count : 50;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 0;
    this.minRadius = typeof settings.minRadius !== 'undefined' ? settings.minRadius : 3;
    this.maxRadius = typeof settings.maxRadius !== 'undefined' ? settings.maxRadius : 20;
  }


  toJson() {
    let json = super.toJson();
    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.count = this.count;
    json.settings.seed = this.seed;
    json.settings.minRadius = this.minRadius;
    json.settings.maxRadius = this.maxRadius;
    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let count = this.count;
    let seed = this.seed;

    if (this.inputs[0].number != null) width = this.inputs[0].number;
    if (this.inputs[1].number != null) height = this.inputs[1].number;
    if (this.inputs[2].number != null) count = this.inputs[2].number;
    if (this.inputs[3].number != null) seed = this.inputs[3].number;

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    count = Math.max(1, Math.min(500, Math.round(count)));

    const rand = mulberry32(seed);
    const image = new Jimp({ width, height });
    const words = getWords(image);

    const minR = Math.max(1, this.minRadius);
    const maxR = Math.max(minR, this.maxRadius);

    // Generate blobs
    const blobs = [];
    for (let i = 0; i < count; i++) {
      blobs.push({
        x: rand() * width,
        y: rand() * height,
        r: minR + rand() * (maxR - minR),
        brightness: Math.round(128 + rand() * 127),
      });
    }

    // draw each blob over the previous ones, only where it is
    const values = new Float64Array(width * height);
    for (const { x: centerX, y: centerY, r, brightness } of blobs) {
      const x0 = Math.max(0, Math.floor(centerX - r));
      const x1 = Math.min(width - 1, Math.ceil(centerX + r));
      const y0 = Math.max(0, Math.floor(centerY - r));
      const y1 = Math.min(height - 1, Math.ceil(centerY + r));

      for (let y = y0; y <= y1; y++) {
        const dy = y - centerY;
        for (let x = x0; x <= x1; x++) {
          const dx = x - centerX;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < r) {
            const falloff = 1 - dist / r;
            const val = falloff * falloff * brightness;
            const i = y * width + x;
            if (val > values[i]) values[i] = val;
          }
        }
      }
    }

    for (let i = 0; i < values.length; i++) {
      words[i] = greyWord(Math.min(255, Math.round(values[i])));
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
