import NodeImage from '../NodeImage.js';
import HexagonGridProperties from './HexagonGridProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { getWords, greyWord } from '../../../lib/pixelOps.js';


export default class HexagonGrid extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Hexagon Grid', HexagonGridProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidth'),
      new InputNumber(this, 1, 'Height', 'hasHeight'),
      new InputNumber(this, 2, 'Cell Size', 'hasCellSize'),
      new InputNumber(this, 3, 'Gap', 'hasGap')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height')
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.cellSize = typeof settings.cellSize !== 'undefined' ? settings.cellSize : 30;
    this.gap = typeof settings.gap !== 'undefined' ? settings.gap : 2;
  }


  toJson() {
    let json = super.toJson();

    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.cellSize = this.cellSize;
    json.settings.gap = this.gap;

    return json;
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let cellSize = this.cellSize;
    let gap = this.gap;

    if (this.inputs[0].number != null) {
      width = this.inputs[0].number;
    }

    if (this.inputs[1].number != null) {
      height = this.inputs[1].number;
    }

    if (this.inputs[2].number != null) {
      cellSize = this.inputs[2].number;
    }

    if (this.inputs[3].number != null) {
      gap = this.inputs[3].number;
    }

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    cellSize = Math.max(1, cellSize);
    gap = Math.max(0, gap);

    const image = new Jimp({ width, height });
    const size = cellSize;
    const sqrt3 = Math.sqrt(3);

    const words = getWords(image);
    const innerRadius = size * sqrt3 / 2 - gap;

    for (let y = 0; y < height; y++) {
      const r = (y * 2 / 3) / size;
      const roundedR = Math.round(r);
      const rDiff = Math.abs(roundedR - r);

      for (let x = 0; x < width; x++) {
        // Convert pixel to axial hex coordinates
        const q = (x * sqrt3 / 3 - y / 3) / size;

        // Round to nearest hex
        let rx = Math.round(q);
        let ry = roundedR;
        const rz = Math.round(-q - r);

        const qDiff = Math.abs(rx - q);
        const zDiff = Math.abs(rz - (-q - r));

        if (qDiff > rDiff && qDiff > zDiff) {
          rx = -ry - rz;
        } else if (rDiff > zDiff) {
          ry = -rx - rz;
        }

        // Distance from the center of the hex
        const distX = x - size * (sqrt3 * rx + sqrt3 / 2 * ry);
        const distY = y - size * (3 / 2 * ry);
        const dist = Math.sqrt(distX * distX + distY * distY);

        words[y * width + x] = greyWord(dist < innerRadius ? 255 : 0);
      }
    }

    this.image = image;
    super.run(inputThatTriggered);
  }


  passToChildren() {
    if (this.image) {
      this.outputs[1].connections.forEach(conn => {
        conn.number = this.image.bitmap.width;
        conn.runNode();
      })
      this.outputs[2].connections.forEach(conn => {
        conn.number = this.image.bitmap.height;
        conn.runNode();
      })
    }

    super.passToChildren();
  }
}
