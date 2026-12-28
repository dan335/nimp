import NodeImage from '../NodeImage.js';
import CompareProperties from './CompareProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { getWords } from '../../../lib/pixelOps.js';


export default class Compare extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Compare', CompareProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Image A'),
      new InputImage(this, 1, 'Image B'),
      new InputNumber(this, 2, 'Split', 'hasSplitInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.split = typeof settings.split !== 'undefined' ? settings.split : 0.5;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image && this.inputs[1].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let split = this.split;
      if (this.inputs[2].number != null) split = this.inputs[2].number;
      split = Math.max(0, Math.min(1, split));

      const srcA = this.inputs[0].image;
      const srcB = this.inputs[1].image;
      const w = Math.max(srcA.bitmap.width, srcB.bitmap.width);
      const h = Math.max(srcA.bitmap.height, srcB.bitmap.height);

      const image = new Jimp({ width: w, height: h, color: 0x000000ff });
      const words = getWords(image);
      const splitX = Math.round(w * split);

      // copy a part of each row
      const copyColumns = (src, x0, x1) => {
        const srcWords = getWords(src);
        const sw = src.bitmap.width;
        const end = Math.min(sw, x1);
        for (let y = 0; y < src.bitmap.height && x0 < end; y++) {
          words.set(srcWords.subarray(y * sw + x0, y * sw + end), y * w + x0);
        }
      };
      copyColumns(srcA, 0, splitX);
      copyColumns(srcB, splitX, w);

      // Draw divider line
      for (let y = 0; y < h && splitX < w; y++) {
        words[y * w + splitX] = 0xffffffff;
      }

      this.image = image;
      super.run(inputThatTriggered);
    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  toJson() {
    let json = super.toJson();
    json.settings.split = this.split;
    return json;
  }
}
