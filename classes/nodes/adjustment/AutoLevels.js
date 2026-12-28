import NodeImage from '../NodeImage.js';
import AutoLevelsProperties from './AutoLevelsProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { applyTables, createTable } from '../../../lib/pixelOps.js';

export default class AutoLevels extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Auto Levels', AutoLevelsProperties, settings);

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

      // First pass: find min/max per channel
      const min = [255, 255, 255];
      const max = [0, 0, 0];

      // Find min/max per channel
      for (let c = 0; c < 3; c++) {
        let smallest = 255;
        let largest = 0;
        for (let i = c; i < data.length; i += 4) {
          if (data[i] < smallest) smallest = data[i];
          if (data[i] > largest) largest = data[i];
        }
        min[c] = smallest;
        max[c] = largest;
      }

      // Remap to 0-255
      const tables = min.map((smallest, c) => {
        const range = max[c] - smallest || 1;
        return createTable(value => Math.round((value - smallest) / range * 255));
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
