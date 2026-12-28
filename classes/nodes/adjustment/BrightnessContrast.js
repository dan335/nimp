import NodeImage from '../NodeImage.js';
import BrightnessContrastProperties from './BrightnessContrastProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { applyTables, createTable } from '../../../lib/pixelOps.js';

export default class BrightnessContrast extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Brightness / Contrast', BrightnessContrastProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Brightness', 'hasBrightnessInput'),
      new InputNumber(this, 2, 'Contrast', 'hasContrastInput')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.brightness = typeof settings.brightness !== 'undefined' ? settings.brightness : 0;
    this.contrast = typeof settings.contrast !== 'undefined' ? settings.contrast : 0;
  }


  toJson() {
    let json = super.toJson();

    json.settings.brightness = this.brightness;
    json.settings.contrast = this.contrast;

    return json;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let brightness = this.brightness;
      let contrast = this.contrast;

      if (this.inputs[1].number != null) {
        brightness = this.inputs[1].number;
      }

      if (this.inputs[2].number != null) {
        contrast = this.inputs[2].number;
      }

      brightness = Math.max(-1, brightness);
      brightness = Math.min(1, brightness);

      contrast = Math.max(-1, contrast);
      contrast = Math.min(1, contrast);

      const image = this.inputs[0].image.clone();
      // the same as image.brightness(brightness).contrast(contrast)
      const factor = (contrast + 1) / (1 - contrast);
      applyTables(image, createTable(value => {
        const bright = Math.floor(Math.min(255, Math.max(0, value * brightness)));
        const offset = factor * (bright - 127.5);
        const result = offset < 0
          ? 255 - Math.round(127.5 - offset)
          : Math.round(127.5 + offset);
        return Math.min(255, Math.max(0, result));
      }));
      this.image = image;
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }
}
