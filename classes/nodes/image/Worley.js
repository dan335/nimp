import NodeImage from '../NodeImage.js';
import WorleyProperties from './WorleyProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import WorleyNoise from 'worley-noise';
import { getWords, greyWord } from '../../../lib/pixelOps.js';
import { forEachRegion } from '../../../lib/nearestPoints.js';



export default class Worley extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Worley Noise', WorleyProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidth'),
      new InputNumber(this, 1, 'Height', 'hasHeight'),
      new InputNumber(this, 2, 'Seed', 'hasSeed'),
      new InputNumber(this, 3, 'Num Points', 'hasNumPoints')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height')
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 1;
    this.numPoints = typeof settings.numPoints !== 'undefined' ? settings.numPoints : 10;
  }


  toJson() {
    let json = super.toJson();

    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.seed = this.seed;
    json.settings.numPoints = this.numPoints;

    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let seed = this.seed;
    let numPoints = this.numPoints;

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
        numPoints = this.inputs[3].number;
    }

    width = Math.max(1, width);
    height = Math.max(1, height);
    numPoints = Math.max(1, numPoints);

    const image = new Jimp({ width, height });
    this.image = this.writeToImage(image, seed, numPoints);
    super.run(inputThatTriggered);
  }


  writeToImage(image, seed, numPoints) {
    const { width, height } = image.bitmap;
    const noise = new WorleyNoise({
        numPoints: numPoints,
        seed: seed
    });

    const img = this.getDistances(noise, width);
    const words = getWords(image);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        words[y * width + x] = greyWord(Math.round(img[y * width + x] * 255));
      }
    }

    return image;
  }


  // Same as noise.renderImage(size, {normalize: true}): how far each pixel of a
  // square is from the nearest point, from 0 to 1
  getDistances(noise, size) {
    if (size < 2) {
      return noise.renderImage(size, { normalize: true });
    }

    const step = 1 / (size - 1);
    const xs = noise._points.map(point => point.x);
    const ys = noise._points.map(point => point.y);
    const distances = new Float64Array(size * size);
    let min = Infinity;
    let max = -Infinity;

    forEachRegion(xs, ys, size, size, 1, (x0, y0, x1, y1, candidates, count) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          let smallest = Infinity;
          for (let i = 0; i < count; i++) {
            const dx = x * step - xs[candidates[i]];
            const dy = y * step - ys[candidates[i]];
            const distance = dx * dx + dy * dy;
            if (distance < smallest) smallest = distance;
          }

          const value = Math.sqrt(smallest);
          distances[y * size + x] = value;
          if (value < min) min = value;
          if (value > max) max = value;
        }
      }
    }, step);

    const scale = 1 / (max - min);
    for (let i = 0; i < distances.length; i++) {
      distances[i] = (distances[i] - min) * scale;
    }
    return distances;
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
