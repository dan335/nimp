import NodeImage from '../NodeImage.js';
import MirrorProperties from './MirrorProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { getWords } from '../../../lib/pixelOps.js';

export default class Mirror extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Mirror', MirrorProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Axis Position', 'hasAxisPosition')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.axis = typeof settings.axis !== 'undefined' ? settings.axis : 'horizontal';
    this.axisPosition = typeof settings.axisPosition !== 'undefined' ? settings.axisPosition : 0.5;
  }


  toJson() {
    let json = super.toJson();

    json.settings.axis = this.axis;
    json.settings.axisPosition = this.axisPosition;

    return json;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let axis = this.axis;
      let axisPosition = this.axisPosition;

      if (this.inputs[1].number != null) {
        axisPosition = this.inputs[1].number;
      }

      const image = this.inputs[0].image.clone();
      const w = image.bitmap.width;
      const h = image.bitmap.height;
      const words = getWords(image);
      const srcWords = getWords(this.inputs[0].image);

      if (axis === 'horizontal') {
        const axisX = Math.floor(w * axisPosition);
        for (let y = 0; y < h; y++) {
          for (let x = Math.max(0, axisX); x < Math.min(w, 2 * axisX); x++) {
            const mirrorX = 2 * axisX - x - 1;
            if (mirrorX < w) {
              words[y * w + x] = srcWords[y * w + mirrorX];
            }
          }
        }
      } else {
        const axisY = Math.floor(h * axisPosition);
        for (let y = Math.max(0, axisY); y < Math.min(h, 2 * axisY); y++) {
          const mirrorY = 2 * axisY - y - 1;
          if (mirrorY < h) {
            words.set(srcWords.subarray(mirrorY * w, (mirrorY + 1) * w), y * w);
          }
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
