import NodeImage from '../NodeImage.js';
import BlitProperties from './BlitProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';

// The same as Jimp's blit, but faster
function blit(image, source, { x, y, srcX, srcY, srcW, srcH }) {
  const { data, width, height } = image.bitmap;
  const { data: srcData, width: sourceWidth, height: sourceHeight } = source.bitmap;
  [x, y, srcX, srcY, srcW, srcH] = [x, y, srcX, srcY, srcW, srcH].map(Math.round);

  // the part of source that ends up in the image
  const x0 = Math.max(0, srcX, srcX - x);
  const y0 = Math.max(0, srcY, srcY - y);
  const x1 = Math.min(sourceWidth, srcX + srcW, srcX - x + width);
  const y1 = Math.min(sourceHeight, srcY + srcH, srcY - y + height);

  for (let sy = y0; sy < y1; sy++) {
    for (let sx = x0; sx < x1; sx++) {
      const p = (sy * sourceWidth + sx) * 4;
      const i = ((sy - srcY + y) * width + sx - srcX + x) * 4;
      const alpha = srcData[p + 3];

      if (alpha === 255) {
        data[i] = srcData[p];
        data[i + 1] = srcData[p + 1];
        data[i + 2] = srcData[p + 2];
        data[i + 3] = 255;
      } else if (alpha > 0) {
        const srcA = alpha / 255;
        const dstA = data[i + 3] / 255;
        const outA = srcA + dstA - srcA * dstA;
        for (let c = 0; c < 3; c++) {
          const value = (srcData[p + c] * srcA + data[i + c] * dstA * (1 - srcA)) / outA;
          data[i + c] = Math.round(Math.min(255, value));
        }
        data[i + 3] = Math.round(Math.min(255, outA * 255));
      }
    }
  }
}


export default class Blit extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Blit', BlitProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Dest'),
      new InputImage(this, 1, 'Source'),
      new InputNumber(this, 2, 'X', 'hasXInput'),
      new InputNumber(this, 3, 'Y', 'hasYInput'),
      new InputNumber(this, 4, 'Source X', 'hasSrcXInput'),
      new InputNumber(this, 5, 'Source Y', 'hasSrcYInput'),
      new InputNumber(this, 6, 'Source Width', 'hasSrcWidthInput'),
      new InputNumber(this, 7, 'Source Height', 'hasSrcHeightInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.blitX = typeof settings.blitX !== 'undefined' ? settings.blitX : 0;
    this.blitY = typeof settings.blitY !== 'undefined' ? settings.blitY : 0;
    this.srcX = typeof settings.srcX !== 'undefined' ? settings.srcX : 0;
    this.srcY = typeof settings.srcY !== 'undefined' ? settings.srcY : 0;
    this.srcWidth = typeof settings.srcWidth !== 'undefined' ? settings.srcWidth : 0;
    this.srcHeight = typeof settings.srcHeight !== 'undefined' ? settings.srcHeight : 0;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image && this.inputs[1].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let blitX = this.blitX;
      let blitY = this.blitY;
      let srcX = this.srcX;
      let srcY = this.srcY;
      let srcWidth = this.srcWidth;
      let srcHeight = this.srcHeight;

      if (this.inputs[2].number != null) {
        blitX = this.inputs[2].number;
      }

      if (this.inputs[3].number != null) {
        blitY = this.inputs[3].number;
      }

      if (this.inputs[4].number != null) {
        srcX = this.inputs[4].number;
      }

      if (this.inputs[5].number != null) {
        srcY = this.inputs[5].number;
      }

      if (this.inputs[6].number != null) {
        srcWidth = this.inputs[6].number;
      }

      if (this.inputs[7].number != null) {
        srcHeight = this.inputs[7].number;
      }

      let image = this.inputs[0].image.clone();
      const options = { x: blitX, y: blitY, srcX: srcX, srcY: srcY, srcW: srcWidth, srcH: srcHeight };
      if (image.iccProfile === this.inputs[1].image.iccProfile) {
        blit(image, this.inputs[1].image, options);
      } else {
        // converts the colors
        image.blit({ src: this.inputs[1].image, ...options });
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

    json.settings.blitX = this.blitX;
    json.settings.blitY = this.blitY;
    json.settings.srcX = this.srcX;
    json.settings.srcY = this.srcY;
    json.settings.srcWidth = this.srcWidth;
    json.settings.srcHeight = this.srcHeight;

    return json;
  }
}
