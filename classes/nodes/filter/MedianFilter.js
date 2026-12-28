import NodeImage from '../NodeImage.js';
import MedianFilterProperties from './MedianFilterProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';


export default class MedianFilter extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Median Filter', MedianFilterProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Radius', 'hasRadiusInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.radius = typeof settings.radius !== 'undefined' ? settings.radius : 1;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let radius = this.radius;
      if (this.inputs[1].number != null) radius = this.inputs[1].number;
      radius = Math.max(1, Math.min(10, Math.round(radius)));

      const src = this.inputs[0].image;
      const w = src.bitmap.width;
      const h = src.bitmap.height;
      const srcData = src.bitmap.data;
      const image = src.clone();
      const outData = image.bitmap.data;

      const side = 2 * radius + 1;
      const middle = (side * side) >> 1;

      // Move over each row and keep count of the values around the pixel. Most
      // of them are the same for the next pixel.
      const counts = new Uint16Array(256);
      for (let c = 0; c < 3; c++) {
        for (let y = 0; y < h; y++) {
          counts.fill(0);
          let median = 0;
          let below = 0; // how many values are less than median

          for (let kx = -radius; kx <= radius; kx++) {
            const sx = Math.min(w - 1, Math.max(0, kx));
            for (let ky = -radius; ky <= radius; ky++) {
              const sy = Math.min(h - 1, Math.max(0, y + ky));
              counts[srcData[(sy * w + sx) * 4 + c]]++;
            }
          }

          for (let x = 0; x < w; x++) {
            if (x > 0) {
              const enters = Math.min(w - 1, x + radius);
              const leaves = Math.max(0, x - radius - 1);
              for (let ky = -radius; ky <= radius; ky++) {
                const row = Math.min(h - 1, Math.max(0, y + ky)) * w;
                const added = srcData[(row + enters) * 4 + c];
                const removed = srcData[(row + leaves) * 4 + c];
                counts[added]++;
                counts[removed]--;
                if (added < median) below++;
                if (removed < median) below--;
              }
            }

            while (below > middle) {
              median--;
              below -= counts[median];
            }
            while (below + counts[median] <= middle) {
              below += counts[median];
              median++;
            }
            outData[(y * w + x) * 4 + c] = median;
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


  toJson() {
    let json = super.toJson();
    json.settings.radius = this.radius;
    return json;
  }
}
