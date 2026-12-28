import NodeImage from '../NodeImage.js';
import DitherProperties from './DitherProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { createTable } from '../../../lib/pixelOps.js';

// how much brighter pixels are, for each 4 x 4 pixels.  Same as image.dither()
const MATRIX = [1, 9, 3, 11, 13, 5, 15, 7, 4, 12, 2, 10, 16, 8, 14, 6];


export default class Dither extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Dither', DitherProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      const image = this.inputs[0].image.clone();
      const { data, width, height } = image.bitmap;
      const tables = MATRIX.map(dither => createTable(value => Math.min(value + dither, 255)));
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const table = tables[((y & 3) << 2) + (x & 3)];
          const idx = (y * width + x) * 4;
          data[idx] = table[data[idx]];
          data[idx + 1] = table[data[idx + 1]];
          data[idx + 2] = table[data[idx + 2]];
        }
      }
      this.image = image;
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }
}
