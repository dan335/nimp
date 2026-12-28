import NodeImage from '../NodeImage.js';
import FlipVerticalProperties from './FlipVerticalProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { getWords } from '../../../lib/pixelOps.js';

export default class FlipVertical extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Flip Vertically', FlipVerticalProperties, settings);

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
      const srcWords = getWords(this.inputs[0].image);
      const words = getWords(image);
      const { width, height } = image.bitmap;
      for (let y = 0; y < height; y++) {
        const row = srcWords.subarray(y * width, (y + 1) * width);
        words.set(row, (height - 1 - y) * width);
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
