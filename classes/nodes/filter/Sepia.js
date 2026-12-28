import NodeImage from '../NodeImage.js';
import SepiaProperties from './SepiaProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';

export default class Sepia extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Sepia', SepiaProperties, settings);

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
      // the same as image.sepia()
      const data = image.bitmap.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const red = r * 0.393 + g * 0.769 + b * 0.189;
        const green = r * 0.349 + g * 0.686 + b * 0.168;
        const blue = r * 0.272 + g * 0.534 + b * 0.131;
        data[i] = red < 255 ? red : 255;
        data[i + 1] = green < 255 ? green : 255;
        data[i + 2] = blue < 255 ? blue : 255;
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
