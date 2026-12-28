import NodeImage from '../NodeImage.js';
import WeavePatternProperties from './WeavePatternProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { fillRows, greyWord } from '../../../lib/pixelOps.js';


export default class WeavePattern extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Weave Pattern', WeavePatternProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidth'),
      new InputNumber(this, 1, 'Height', 'hasHeight'),
      new InputNumber(this, 2, 'Thread Size', 'hasThreadSize'),
      new InputNumber(this, 3, 'Gap', 'hasGap')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height')
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.threadSize = typeof settings.threadSize !== 'undefined' ? settings.threadSize : 8;
    this.gap = typeof settings.gap !== 'undefined' ? settings.gap : 1;
  }


  toJson() {
    let json = super.toJson();

    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.threadSize = this.threadSize;
    json.settings.gap = this.gap;

    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let threadSize = this.threadSize;
    let gap = this.gap;

    if (this.inputs[0].number != null) {
      width = this.inputs[0].number;
    }

    if (this.inputs[1].number != null) {
      height = this.inputs[1].number;
    }

    if (this.inputs[2].number != null) {
      threadSize = this.inputs[2].number;
    }

    if (this.inputs[3].number != null) {
      gap = this.inputs[3].number;
    }

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    threadSize = Math.max(1, threadSize);
    gap = Math.max(0, gap);

    const image = new Jimp({ width, height });

    const step = threadSize + gap;
    const isGapRow = y => y % step >= threadSize;

    // all rows of pixels in a row of threads look the same
    fillRows(image, y => isGapRow(y) ? 'gap' : Math.floor(y / step) % 2, (y, words, start, w) => {
      const row = Math.floor(y / step);
      for (let x = 0; x < w; x++) {
        let val = 0;
        if (!isGapRow(y) && x % step < threadSize) {
          // Checkerboard pattern: alternate warp and weft
          const isWarp = (Math.floor(x / step) + row) % 2 === 0;
          val = isWarp ? 220 : 180;
        }
        words[start + x] = greyWord(val);
      }
    });

    this.image = image;
    super.run(inputThatTriggered);
  }


  passToChildren() {
    if (this.image) {
      this.outputs[1].connections.forEach(conn => {
        conn.number = this.image.bitmap.width;
        conn.runNode();
      })
      this.outputs[2].connections.forEach(conn => {
        conn.number = this.image.bitmap.height;
        conn.runNode();
      })
    }

    super.passToChildren();
  }
}
