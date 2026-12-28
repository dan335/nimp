import NodeImage from '../NodeImage.js';
import ChannelMergeProperties from './ChannelMergeProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import { Jimp } from "jimp";
import { luminance } from '../../../lib/pixelOps.js';


export default class ChannelMerge extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Channel Merge', ChannelMergeProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Red'),
      new InputImage(this, 1, 'Green'),
      new InputImage(this, 2, 'Blue'),
      new InputImage(this, 3, 'Alpha'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image && this.inputs[1].image && this.inputs[2].image && this.inputs[3].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      const [red, green, blue, alpha] = this.inputs.map(input => input.image);
      this.image = this.createImage(red, green, blue, alpha);
      super.run(inputThatTriggered);
    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  // each channel is the brightness of one of the images
  createImage(...images) {
    const { width, height } = images[0].bitmap;
    const image = new Jimp({ width, height });
    const data = image.bitmap.data;

    images.forEach((source, c) => {
      const srcData = source.bitmap.data;
      // the other images can be smaller
      const end = Math.min(data.length, srcData.length);
      for (let i = 0; i < end; i += 4) {
        data[i + c] = luminance(srcData[i], srcData[i + 1], srcData[i + 2]);
      }
    });

    return image;
  }


  toJson() {
    let json = super.toJson();

    json.settings.radius = this.radius;

    return json;
  }
}
