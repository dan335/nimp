import NodeImage from '../NodeImage.js';
import VoronoiProperties from './VoronoiProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import { Jimp } from "jimp";
import InputNumber from '../InputNumber.js';
import { getWords, greyWord, mulberry32 } from '../../../lib/pixelOps.js';
import { forEachRegion } from '../../../lib/nearestPoints.js';


export default class Voronoi extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Voronoi', VoronoiProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidthInput'),
      new InputNumber(this, 1, 'Height', 'hasHeightInput'),
      new InputNumber(this, 2, 'Points', 'hasPointsInput'),
      new InputNumber(this, 3, 'Seed', 'hasSeedInput'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height'),
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.points = typeof settings.points !== 'undefined' ? settings.points : 32;
    this.seed = typeof settings.seed !== 'undefined' ? settings.seed : 0;
    this.mode = typeof settings.mode !== 'undefined' ? settings.mode : 'cell';
  }


  toJson() {
    let json = super.toJson();
    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.points = this.points;
    json.settings.seed = this.seed;
    json.settings.mode = this.mode;
    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let numPoints = this.points;
    let seed = this.seed;

    if (this.inputs[0].number != null) width = this.inputs[0].number;
    if (this.inputs[1].number != null) height = this.inputs[1].number;
    if (this.inputs[2].number != null) numPoints = this.inputs[2].number;
    if (this.inputs[3].number != null) seed = this.inputs[3].number;

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    numPoints = Math.max(1, Math.min(1000, Math.round(numPoints)));

    const rand = mulberry32(seed);

    // Generate random points with random colors
    const xs = [];
    const ys = [];
    const colors = [];
    for (let i = 0; i < numPoints; i++) {
      xs.push(rand() * width);
      ys.push(rand() * height);
      colors.push(greyWord(Math.round(rand() * 255)));
    }

    const image = new Jimp({ width, height });
    const words = getWords(image);
    const mode = this.mode;
    const nearest = mode === 'edge' ? 2 : 1;

    forEachRegion(xs, ys, width, height, nearest, (x0, y0, x1, y1, candidates, count) => {
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          let minDist = Infinity;
          let secondDist = Infinity;
          let closestIdx = 0;

          for (let i = 0; i < count; i++) {
            const dx = x - xs[candidates[i]];
            const dy = y - ys[candidates[i]];
            const dist = dx * dx + dy * dy;
            if (dist < minDist) {
              secondDist = minDist;
              minDist = dist;
              closestIdx = candidates[i];
            } else if (dist < secondDist) {
              secondDist = dist;
            }
          }

          let word = 0xff000000;
          if (mode === 'cell') {
            word = colors[closestIdx];
          } else if (mode === 'distance') {
            word = greyWord(Math.min(255, Math.round(Math.sqrt(minDist) * 2)));
          } else if (mode === 'edge') {
            const edge = Math.sqrt(secondDist) - Math.sqrt(minDist);
            word = greyWord(Math.min(255, Math.round(edge * 5)));
          }
          words[y * width + x] = word;
        }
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
      });
      this.outputs[2].connections.forEach(conn => {
        conn.number = this.image.bitmap.height;
        conn.runNode();
      });
    }
    super.passToChildren();
  }
}
