import NodeImage from '../NodeImage.js';
import CrystallizeProperties from './CrystallizeProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { mulberry32 } from '../../../lib/pixelOps.js';
import { getNearestPoints } from '../../../lib/nearestPoints.js';


export default class Crystallize extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Crystallize', CrystallizeProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Cell Size', 'hasCellSizeInput'),
      new InputNumber(this, 2, 'Seed', 'hasSeedInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.cellSize = typeof settings.cellSize !== 'undefined' ? settings.cellSize : 15;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 0;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let cellSize = this.cellSize;
      let seed = this.seed;
      if (this.inputs[1].number != null) cellSize = this.inputs[1].number;
      if (this.inputs[2].number != null) seed = this.inputs[2].number;
      cellSize = Math.max(2, Math.min(100, Math.round(cellSize)));

      const src = this.inputs[0].image;
      const w = src.bitmap.width;
      const h = src.bitmap.height;
      const srcData = src.bitmap.data;
      const image = src.clone();
      const outData = image.bitmap.data;

      const rand = mulberry32(seed);

      // Generate Voronoi points on a grid with jitter
      const gridW = Math.ceil(w / cellSize) + 2;
      const gridH = Math.ceil(h / cellSize) + 2;
      const xs = [];
      const ys = [];

      for (let gy = -1; gy < gridH; gy++) {
        for (let gx = -1; gx < gridW; gx++) {
          xs.push((gx + 0.5 + (rand() - 0.5) * 0.8) * cellSize);
          ys.push((gy + 0.5 + (rand() - 0.5) * 0.8) * cellSize);
        }
      }

      // Assign each pixel to nearest point
      const cellMap = getNearestPoints(xs, ys, w, h);

      // Average colors per cell
      const cellR = new Float64Array(xs.length);
      const cellG = new Float64Array(xs.length);
      const cellB = new Float64Array(xs.length);
      const cellCount = new Int32Array(xs.length);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ci = cellMap[y * w + x];
          const si = (y * w + x) * 4;
          cellR[ci] += srcData[si];
          cellG[ci] += srcData[si + 1];
          cellB[ci] += srcData[si + 2];
          cellCount[ci]++;
        }
      }

      for (let i = 0; i < xs.length; i++) {
        if (cellCount[i] > 0) {
          cellR[i] = Math.round(cellR[i] / cellCount[i]);
          cellG[i] = Math.round(cellG[i] / cellCount[i]);
          cellB[i] = Math.round(cellB[i] / cellCount[i]);
        }
      }

      // Third pass: assign cell colors
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const ci = cellMap[y * w + x];
          const idx = (y * w + x) * 4;
          outData[idx] = cellR[ci];
          outData[idx + 1] = cellG[ci];
          outData[idx + 2] = cellB[ci];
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
    json.settings.cellSize = this.cellSize;
    json.settings.seed = this.seed;
    return json;
  }
}
