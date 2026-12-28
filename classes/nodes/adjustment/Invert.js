import NodeImage from '../NodeImage.js';
import InvertProperties from './InvertProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { getWords } from '../../../lib/pixelOps.js';

export default class Invert extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Invert', InvertProperties, settings);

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
      const words = getWords(image);
      for (let i = 0; i < words.length; i++) {
        words[i] ^= 0x00ffffff;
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
