// https://www.gamedev.net/articles/programming/graphics/a-simple-and-practical-approach-to-ssao-r2753/
// 1.5707963267948966 = 90 degrees in radians
// occlusion = Math.max(0, (1.5707963267948966 - Math.atan(h, w))) * (1 / (1 + distance))

import NodeImage from '../NodeImage.js';
import AmbientOcclusionProperties from './AmbientOcclusionProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';


export default class AmbientOcclusion extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Ambient Occlusion', AmbientOcclusionProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Height Map'),
      new InputNumber(this, 1, 'Radius', 'hasRadius')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.radius = typeof settings.radius !== 'undefined' ? settings.radius : 3;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      let radius = this.radius;

      if (this.inputs[1].number != null) {
        radius = this.inputs[1].number;
      }

      this.bg.classList.add('running');
      this.runTimer = Date.now();

      this.image = this.applyFilter(this.inputs[0].image.clone(), radius);
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  applyFilter(image, radius) {
    const { data, width: w, height: h } = image.bitmap;
    const src = Uint8Array.from(data);

    const area = Math.PI * radius * radius;
    const maxOcclusion = 1.5707963267948966 * area * 0.00028;

    // Red + green + blue is the height of a pixel. Column by column, because
    // that's the order in which they are used.
    const heights = new Uint16Array(w * h);
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        heights[x * h + y] = src[i] + src[i + 1] + src[i + 2];
      }
    }

    // How much light a higher pixel takes away, for each height of the pixel
    // itself. Only made for heights that are in the image.
    const tables = new Array(766).fill(null);
    const getTable = height => {
      const table = new Float64Array(766);
      for (let i = height + 1; i < table.length; i++) {
        table[i] = Math.atan(i / 3 / 255 - height / 3 / 255);
      }
      return table;
    };

    // Weights of the pixels around a pixel. The distance is only different per
    // pixel if radius isn't a whole number and the pixel is near an edge.
    const size = Math.max(0, Math.ceil(radius)) * 2;
    const getWeights = (offsetX, offsetY) => {
      const weights = new Float64Array(size * size);
      for (let i = 0; i < size; i++) {
        for (let k = 0; k < size; k++) {
          const a = offsetX + i;
          const b = offsetY + k;
          const distance = Math.sqrt(a * a + b * b);
          weights[i * size + k] = distance <= radius ? 1 / (1 + distance) : 0;
        }
      }
      return weights;
    };
    const innerWeights = getWeights(-radius, -radius);

    for (let x = 0; x < w; x++) {
      const startX = Math.max(0, x - radius);
      const endX = Math.min(w, x + radius);

      for (let y = 0; y < h; y++) {
        const startY = Math.max(0, y - radius);
        const endY = Math.min(h, y + radius);

        const height = heights[x * h + y];
        const table = tables[height] || (tables[height] = getTable(height));

        let weights = innerWeights;
        let skipX = startX - x + radius;
        let skipY = startY - y + radius;
        if (!Number.isInteger(skipX) || !Number.isInteger(skipY)) {
          weights = getWeights(startX - x, startY - y);
          skipX = 0;
          skipY = 0;
        }

        let occlusion = 0;
        for (let px = startX, i = skipX; px < endX; px++, i++) {
          const column = Math.min(w - 1, Math.round(px)) * h;
          for (let py = startY, k = i * size + skipY; py < endY; py++, k++) {
            occlusion += table[heights[column + Math.min(h - 1, Math.round(py))]] * weights[k];
          }
        }

        const index = (y * w + x) * 4;
        const value = Math.round(255 - occlusion / maxOcclusion);
        data[index] = value;
        data[index+1] = value;
        data[index+2] = value;
      }
    }

    return image;
  }
}
