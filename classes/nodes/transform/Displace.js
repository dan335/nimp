import NodeImage from '../NodeImage.js';
import DisplaceProperties from './DisplaceProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { getWords } from '../../../lib/pixelOps.js';

export default class Displace extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Displace', DisplaceProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputImage(this, 1, 'Map'),
      new InputNumber(this, 2, 'Offset', 'hasOffsetInput')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.offset = typeof settings.offset !== 'undefined' ? settings.offset : 20;
  }


  toJson() {
    let json = super.toJson();

    json.settings.offset = this.offset;

    return json;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image && this.inputs[1].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let offset = this.offset;

      if (this.inputs[2].number != null) {
        offset = this.inputs[2].number;
      }

      let image = this.inputs[0].image.clone();
      // the same as image.displace(), which moves each pixel to the right
      const map = this.inputs[1].image.bitmap;
      const { width: w, height: h } = image.bitmap;
      const srcWords = getWords(this.inputs[0].image);
      const words = getWords(image);

      const distances = new Float64Array(256);
      for (let i = 0; i < distances.length; i++) {
        distances[i] = Math.round((i / 256) * offset);
      }

      for (let y = 0; y < h; y++) {
        // The map is stretched to the size of the image
        const mapRow = Math.floor((y * map.height) / h) * map.width;
        for (let x = 0; x < w; x++) {
          const mapX = Math.floor((x * map.width) / w);
          const distance = distances[map.data[(mapRow + mapX) * 4]];
          const dstX = Math.min(Math.max(x + distance, 0), w - 1);
          words[y * w + dstX] = srcWords[y * w + x];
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
