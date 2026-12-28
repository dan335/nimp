import NodeImage from '../NodeImage.js';
import SobelProperties from './SobelProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { forEachSobelRow, getHeights } from '../../../lib/pixelOps.js';

export default class Sobel extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Sobel', SobelProperties, settings);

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

      this.image = this.heightToNormal(this.inputs[0].image.clone());
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  heightToNormal(image) {
    const { data, width, height } = image.bitmap;
    const heights = getHeights(image);

    forEachSobelRow(heights, width, height, (y, slopesX, slopesY) => {
      for (let x = 0; x < width; x++) {
        const dx = slopesX[x];
        const dy = slopesY[x];
        const magnitude = Math.min(1, Math.sqrt(dx * dx + dy * dy));

        const index = (y * width + x) * 4;
        data[index] = magnitude * 255;
        data[index+1] = magnitude * 255;
        data[index+2] = magnitude * 255;
      }
    });

    return image;
  }
}
