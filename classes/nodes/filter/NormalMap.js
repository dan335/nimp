import NodeImage from '../NodeImage.js';
import NormalMapProperties from './NormalMapProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { forEachSobelRow, getHeights } from '../../../lib/pixelOps.js';

// https://stackoverflow.com/questions/2368728/can-normal-maps-be-generated-from-a-texture/2368794#2368794


export default class NormalMap extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Normal Map', NormalMapProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Height Input'),
      new InputNumber(this, 1, 'Strength', 'hasStrength')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.strength = typeof settings.strength !== 'undefined' ? settings.strength : 2;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      let strength = this.strength;

      if (this.inputs[1].number != null) {
        strength = this.inputs[1].number;
      }

      this.bg.classList.add('running');
      this.runTimer = Date.now();

      this.image = this.heightToNormal(this.inputs[0].image.clone(), strength);
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  mapComponent(px) {
    return (px + 1) * (255 / 2);
  }


  heightToNormal(image, pStrength = 2) {
    const { data, width, height } = image.bitmap;
    const heights = getHeights(image);
    const dz = 1 / pStrength;

    forEachSobelRow(heights, width, height, (y, slopesX, slopesY) => {
      for (let x = 0; x < width; x++) {
        const dx = slopesX[x];
        const dy = slopesY[x];

        // normalize vector
        const magnitude = Math.sqrt(dx * dx + dy * dy + dz * dz);

        const index = (y * width + x) * 4;
        data[index] = this.mapComponent(dx / magnitude);
        data[index+1] = this.mapComponent(dy / magnitude);
        data[index+2] = this.mapComponent(dz / magnitude);
      }
    });

    return image;
  }
}
