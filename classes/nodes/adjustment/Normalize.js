import NodeImage from '../NodeImage.js';
import NormalizeProperties from './NormalizeProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { applyTables, createTable } from '../../../lib/pixelOps.js';

export default class Normalize extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Normalize', NormalizeProperties, settings);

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
      const data = image.bitmap.data;

      // make the lowest value of each channel 0 and the highest 255
      const tables = [0, 1, 2].map(c => {
        let min = 255;
        let max = 0;
        for (let i = c; i < data.length; i += 4) {
          if (data[i] < min) min = data[i];
          if (data[i] > max) max = data[i];
        }
        return createTable(value => min === max ? value : (value - min) * 255 / (max - min));
      });
      applyTables(image, ...tables);
      this.image = image;
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }
}
