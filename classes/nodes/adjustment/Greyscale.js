import NodeImage from '../NodeImage.js';
import GreyscaleProperties from './GreyscaleProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { greyscale } from '../../../lib/pixelOps.js';

export default class Greyscale extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Greyscale', GreyscaleProperties, settings);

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
      greyscale(image);
      this.image = image;
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }
}
