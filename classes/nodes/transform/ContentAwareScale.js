import NodeImage from '../NodeImage.js';
import ContentAwareScaleProperties from './ContentAwareScaleProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { getWords } from '../../../lib/pixelOps.js';

export default class ContentAwareScale extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Content Aware Scale', ContentAwareScaleProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Target Width', 'hasTargetWidth')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.targetWidth = typeof settings.targetWidth !== 'undefined' ? settings.targetWidth : 200;
  }


  toJson() {
    let json = super.toJson();

    json.settings.targetWidth = this.targetWidth;

    return json;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let targetWidth = this.targetWidth;

      if (this.inputs[1].number != null) {
        targetWidth = this.inputs[1].number;
      }

      targetWidth = Math.max(10, Math.round(targetWidth));

      const image = this.inputs[0].image.clone();
      if (image.bitmap.width > targetWidth) {
        this.image = this.removeSeams(image, targetWidth);
      } else {
        this.image = image;
      }
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  // Removes the least visible line of pixels from top to bottom until the image
  // is narrow enough.
  // Rows stay at the same place in memory, only their ends move to the left.
  // Only what changed near the last seam is calculated again.
  removeSeams(image, targetWidth) {
    const stride = image.bitmap.width;
    const h = image.bitmap.height;
    const data = image.bitmap.data;
    const words = getWords(image);
    const energy = new Int32Array(stride * h);
    const costs = new Int32Array(stride * h);
    const seam = new Int32Array(h);
    let w = stride;

    const updateEnergy = (y, from, to) => {
      const row = y * stride;
      const above = (y > 0 ? row - stride : row) * 4;
      const below = (y < h - 1 ? row + stride : row) * 4;
      for (let x = from; x <= to; x++) {
        const left = (row + (x > 0 ? x - 1 : x)) * 4;
        const right = (row + (x < w - 1 ? x + 1 : x)) * 4;
        const top = above + x * 4;
        const bottom = below + x * 4;
        energy[row + x] = Math.abs(data[right] - data[left])
          + Math.abs(data[right + 1] - data[left + 1])
          + Math.abs(data[right + 2] - data[left + 2])
          + Math.abs(data[bottom] - data[top])
          + Math.abs(data[bottom + 1] - data[top + 1])
          + Math.abs(data[bottom + 2] - data[top + 2]);
      }
    };

    // cost of the best seam from the top to this pixel
    const getCost = (row, x) => {
      const above = row - stride + x;
      let smallest = costs[above];
      if (x > 0 && costs[above - 1] < smallest) smallest = costs[above - 1];
      if (x < w - 1 && costs[above + 1] < smallest) smallest = costs[above + 1];
      return energy[row + x] + smallest;
    };

    for (let y = 0; y < h; y++) {
      updateEnergy(y, 0, w - 1);
      const row = y * stride;
      for (let x = 0; x < w; x++) {
        costs[row + x] = y > 0 ? getCost(row, x) : energy[row + x];
      }
    }

    while (w > targetWidth) {
      // find the seam from bottom to top
      const lastRow = (h - 1) * stride;
      let x = 0;
      for (let i = 1; i < w; i++) {
        if (costs[lastRow + i] < costs[lastRow + x]) x = i;
      }
      seam[h - 1] = x;
      for (let y = h - 2; y >= 0; y--) {
        const row = y * stride;
        let best = x;
        if (x > 0 && costs[row + x - 1] < costs[row + best]) best = x - 1;
        if (x < w - 1 && costs[row + x + 1] < costs[row + best]) best = x + 1;
        x = best;
        seam[y] = x;
      }

      // remove it
      for (let y = 0; y < h; y++) {
        const row = y * stride;
        const to = row + seam[y];
        words.copyWithin(to, to + 1, row + w);
        energy.copyWithin(to, to + 1, row + w);
        costs.copyWithin(to, to + 1, row + w);
      }
      w--;

      // The seam moves at most one pixel per row, so only pixels this close to
      // it have other neighbours now
      for (let y = 0; y < h; y++) {
        updateEnergy(y, Math.max(0, seam[y] - 3), Math.min(w - 1, seam[y] + 3));
      }

      // Costs also change below a cost that changed
      let changedFrom = Infinity;
      let changedTo = -Infinity;
      for (let y = 0; y < h; y++) {
        const row = y * stride;
        const from = Math.max(0, Math.min(changedFrom - 1, seam[y] - 3));
        const to = Math.min(w - 1, Math.max(changedTo + 1, seam[y] + 3));
        changedFrom = Infinity;
        changedTo = -Infinity;
        for (let x = from; x <= to; x++) {
          const cost = y > 0 ? getCost(row, x) : energy[row + x];
          if (cost !== costs[row + x]) {
            costs[row + x] = cost;
            if (changedFrom === Infinity) changedFrom = x;
            changedTo = x;
          }
        }
      }
    }

    const result = new Jimp({ width: w, height: h });
    const resultWords = getWords(result);
    for (let y = 0; y < h; y++) {
      resultWords.set(words.subarray(y * stride, y * stride + w), y * w);
    }
    return result;
  }
}
