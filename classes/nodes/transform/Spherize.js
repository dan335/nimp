import NodeImage from '../NodeImage.js';
import SpherizeProperties from './SpherizeProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { getWords } from '../../../lib/pixelOps.js';

export default class Spherize extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Spherize', SpherizeProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Radius', 'hasRadiusInput')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.radius = typeof settings.radius !== 'undefined' ? settings.radius : 2;
  }


  toJson() {
    let json = super.toJson();

    json.settings.radius = this.radius;

    return json;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let radius = this.radius;

      if (this.inputs[1].number != null) {
        radius = this.inputs[1].number;
      }

      radius = Math.max(0.1, radius);

      const image = this.inputs[0].image.clone();
      // the same as image.fisheye({ radius })
      const { width: w, height: h } = image.bitmap;
      const srcWords = getWords(this.inputs[0].image);
      const words = getWords(image);

      // Measure from the middle of the pixel, so the lens is centered
      const getOffsets = size => Float64Array.from({ length: size }, (_, i) => (i + 0.5) / size - 0.5);
      const offsetsX = getOffsets(w);
      const offsetsY = getOffsets(h);
      const squaresX = offsetsX.map(offset => Math.pow(offset, 2));
      const squaresY = offsetsY.map(offset => Math.pow(offset, 2));

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const distance = Math.sqrt(squaresX[x] + squaresY[y]);
          // The center pixel has no direction, and keeps its color
          if (distance === 0) continue;

          const rn = 2 * Math.pow(distance, radius);
          const newX = Math.round((rn * (offsetsX[x] / distance) + 0.5) * w - 0.5);
          const newY = Math.round((rn * (offsetsY[y] / distance) + 0.5) * h - 0.5);
          const srcX = Math.min(Math.max(newX, 0), w - 1);
          const srcY = Math.min(Math.max(newY, 0), h - 1);
          words[y * w + x] = srcWords[srcY * w + srcX];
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
