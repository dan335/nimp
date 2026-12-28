import NodeImage from '../NodeImage.js';
import CurvatureProperties from './CurvatureProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';


export default class Curvature extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Curvature', CurvatureProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Strength', 'hasStrength')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.strength = typeof settings.strength !== 'undefined' ? settings.strength : 1;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let strength = this.strength;
      if (this.inputs[1].number != null) {
        strength = this.inputs[1].number;
      }

      const src = this.inputs[0].image;
      const w = src.bitmap.width;
      const h = src.bitmap.height;
      const srcData = src.bitmap.data;
      const image = src.clone();
      const data = image.bitmap.data;

      // average of red, green and blue
      const heights = new Float64Array(w * h);
      for (let i = 0; i < heights.length; i++) {
        heights[i] = (srcData[i * 4] + srcData[i * 4 + 1] + srcData[i * 4 + 2]) / 3;
      }

      for (let y = 0; y < h; y++) {
        const above = Math.max(0, y - 1) * w;
        const row = y * w;
        const below = Math.min(h - 1, y + 1) * w;

        for (let x = 0; x < w; x++) {
          const center = heights[row + x];
          const top = heights[above + x];
          const bottom = heights[below + x];
          const left = heights[row + (x > 0 ? x - 1 : x)];
          const right = heights[row + (x < w - 1 ? x + 1 : x)];

          const curvature = (4 * center - top - bottom - left - right) * strength;
          const val = Math.max(0, Math.min(255, Math.round(128 + curvature)));
          const idx = (row + x) * 4;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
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


  toJson() {
    let json = super.toJson();
    json.settings.strength = this.strength;
    return json;
  }
}
