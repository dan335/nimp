import NodeImage from '../NodeImage.js';
import SimplexProperties from './SimplexProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import InputNumber from '../InputNumber.js';
import { createNoise2D } from 'simplex-noise';
import alea from 'alea';
import { Jimp } from "jimp";
import { getWords, greyWord } from '../../../lib/pixelOps.js';



export default class Simplex extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Simplex Noise', SimplexProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidth'),
      new InputNumber(this, 1, 'Height', 'hasHeight'),
      new InputNumber(this, 2, 'Seed', 'hasSeed'),
      new InputNumber(this, 3, 'Scale', 'hasScale')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height')
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 1;
    this.scale = typeof settings.scale !== 'undefined' ? settings.scale : 0.05;
  }


  toJson() {
    let json = super.toJson();

    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.seed = this.seed;
    json.settings.scale = this.scale;

    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let seed = this.seed;
    let scale = this.scale;

    if (this.inputs[0].number != null) {
      width = this.inputs[0].number;
    }

    if (this.inputs[1].number != null) {
      height = this.inputs[1].number;
    }

    if (this.inputs[2].number != null) {
      seed = this.inputs[2].number;
    }

    if (this.inputs[3].number != null) {
      scale = this.inputs[3].number;
    }

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    scale = Math.max(0.00001, scale);
    scale = Math.min(5, scale);

    const image = new Jimp({ width, height });
    this.image = this.writeSimplexToImage(image, seed, scale);
    super.run(inputThatTriggered);
  }


  writeSimplexToImage(image, seed, scale) {
    const { width, height } = image.bitmap;
    const noise2D = createNoise2D(alea(seed));
    const words = getWords(image);


    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const noise = Math.round((noise2D(x*scale, y*scale) + 1) / 2 * 255);
        words[y * width + x] = greyWord(noise);
      }
    }


    return image;
  }


  passToChildren() {
    if (this.image) {
      this.outputs[1].connections.forEach(conn => {
        conn.number = this.image.bitmap.width;
        conn.runNode();
      })
      this.outputs[2].connections.forEach(conn => {
        conn.number = this.image.bitmap.height;
        conn.runNode();
      })
    }

    super.passToChildren();
  }
}
