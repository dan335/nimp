// https://github.com/barisusakli/faultline

import NodeImage from '../NodeImage.js';
import FaultlineProperties from './FaultlineProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import { Jimp } from "jimp";
import InputNumber from '../InputNumber.js';


export default class Faultline extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Faultline Noise', FaultlineProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidthInput'),
      new InputNumber(this, 1, 'Height', 'hasHeightInput'),
      new InputNumber(this, 2, 'Iterations', 'hasIterationsInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height'),
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.iterations = typeof settings.iterations !== 'undefined' ? settings.iterations : 200;
  }


  toJson() {
    let json = super.toJson();

    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.iterations = this.iterations;

    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let iterations = this.iterations;

    if (this.inputs[0].number != null) {
      width = this.inputs[0].number;
    }

    if (this.inputs[1].number != null) {
      height = this.inputs[1].number;
    }

    if (this.inputs[2].number != null) {
      iterations = this.inputs[2].number;
    }

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    iterations = Math.max(1, iterations);

    const image = new Jimp({ width, height, color: 0x808080ff });
    this.image = this.createImage(image, iterations);
    super.run(inputThatTriggered);

  }


  createImage(image, iterations) {
    const { data, width, height } = image.bitmap;

    // how much each pixel is higher than the one to the left
    const changes = new Int32Array(width * height);
    for (let i = 0; i < iterations; i++) {
      this.shiftSide(changes, width, height);
    }

    // find range of data
    const heightData = changes;
    let min = 999999;
    let max = -999999;
    for (let y = 0; y < height; y++) {
      let h = 0;
      for (let x = 0; x < width; x++) {
        const i = x + y * width;
        h += changes[i];
        heightData[i] = h;
        if (h > max) max = h;
        if (h < min) min = h;
      }
    }

    for (let i = 0; i < heightData.length; i++) {
      const value = Math.floor(this.normalize(heightData[i], min, max) * 255);
      data[i * 4] = value;
      data[i * 4 + 1] = value;
      data[i * 4 + 2] = value;
    }

    return image;
  }


  // Raise one side of a random line and lower the other side.
  // Every row crosses the line at most once, so only the start of the row and
  // the pixels at the line change.
  shiftSide(changes, width, height) {
    const x1 = this.getRandomInt(0, width - 1);
    const y1 = this.getRandomInt(0, height - 1);
    const x2 = this.getRandomInt(0, width - 1);
    const y2 = this.getRandomInt(0, height - 1);

    const slope = y2 - y1;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      const first = Math.sign(this.pointSide(0, y, x1, y1, x2, y2));
      changes[row] += first;
      if (slope === 0) continue;

      // Which side a pixel is on is the sign of slope * (x - crossing)
      const crossing = x1 + (y - y1) * (x2 - x1) / slope;
      let side = first;
      const from = Math.max(1, Math.floor(crossing) - 1);
      const to = Math.min(width - 1, Math.floor(crossing) + 2);
      for (let x = from; x <= to; x++) {
        const next = Math.sign(this.pointSide(x, y, x1, y1, x2, y2));
        changes[row + x] += next - side;
        side = next;
      }
    }
  }


  getRandomInt(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }


  pointSide(x, y, x1, y1, x2, y2) {
    return ((x - x1) * (y2 - y1)) - ((y - y1) * (x2 - x1));
  }


  normalize(num, min, max) {
    return (num - min) / (max - min);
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
