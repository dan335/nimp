import NodeImage from '../NodeImage.js';
import TileGeneratorProperties from './TileGeneratorProperties.jsx';
import OutputImage from '../OutputImage.js';
import OutputNumber from '../OutputNumber.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { getWords, greyWord, fillRows } from '../../../lib/pixelOps.js';


export default class TileGenerator extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Tile Generator', TileGeneratorProperties, settings);

    this.inputs = [
      new InputNumber(this, 0, 'Width', 'hasWidth'),
      new InputNumber(this, 1, 'Height', 'hasHeight'),
      new InputNumber(this, 2, 'Tile Size', 'hasTileSize'),
      new InputNumber(this, 3, 'Gap', 'hasGap')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Width'),
      new OutputNumber(this, 2, 'Height')
    ];

    this.width = typeof settings.width !== 'undefined' ? settings.width : 256;
    this.height = typeof settings.height !== 'undefined' ? settings.height : 256;
    this.tileSize = typeof settings.tileSize !== 'undefined' ? settings.tileSize : 32;
    this.gap = typeof settings.gap !== 'undefined' ? settings.gap : 2;
    this.mode = typeof settings.mode !== 'undefined' ? settings.mode : 'brick';
  }


  run(inputThatTriggered) {
    this.bg.classList.add('running');
    this.runTimer = Date.now();

    let width = this.width;
    let height = this.height;
    let tileSize = this.tileSize;
    let gap = this.gap;

    if (this.inputs[0].number != null) width = this.inputs[0].number;
    if (this.inputs[1].number != null) height = this.inputs[1].number;
    if (this.inputs[2].number != null) tileSize = this.inputs[2].number;
    if (this.inputs[3].number != null) gap = this.inputs[3].number;

    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
    tileSize = Math.max(1, tileSize);
    gap = Math.max(0, gap);

    const image = new Jimp({ width, height });
    const step = tileSize + gap;

    if (this.mode === 'brick') {
      this.drawTiles(image, step, step, tileSize, tileSize, Math.floor(step / 2));
    } else if (this.mode === 'herringbone') {
      // Rows of wide tiles, every other row is moved
      this.drawTiles(image, tileSize * 2 + gap, step, tileSize * 2, tileSize, tileSize + Math.floor(gap / 2));
    } else if (this.mode === 'basketWeave') {
      this.drawBasketWeave(image, tileSize, gap);
    } else if (this.mode === 'hexagon') {
      this.drawHexagons(image, tileSize, gap);
    } else {
      getWords(image).fill(greyWord(0));
    }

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


  toJson() {
    let json = super.toJson();
    json.settings.width = this.width;
    json.settings.height = this.height;
    json.settings.tileSize = this.tileSize;
    json.settings.gap = this.gap;
    json.settings.mode = this.mode;
    return json;
  }


  // Every other row starts at offset
  drawTiles(image, stepX, stepY, tileWidth, tileHeight, offset) {
    const isGapRow = y => y % stepY >= tileHeight;
    const getRow = y => Math.floor(y / stepY) % 2;

    fillRows(image, y => isGapRow(y) ? 'gap' : getRow(y), (y, words, start, w) => {
      for (let x = 0; x < w; x++) {
        const isTile = !isGapRow(y) && (x + getRow(y) * offset) % stepX < tileWidth;
        words[start + x] = greyWord(isTile ? 255 : 0);
      }
    });
  }


  drawBasketWeave(image, tileSize, gap) {
    // Alternating pairs of horizontal and vertical tiles in 2x2 blocks
    const unit = tileSize * 2 + gap;

    fillRows(image, y => y % unit, (y, words, start, w) => {
      const cy = y % unit;
      for (let x = 0; x < w; x++) {
        const cx = x % unit;
        let isTile = false;
        if (cx < tileSize * 2 && cy < tileSize) {
          // Horizontal pair: two tiles side by side
          isTile = !(gap > 0 && cx >= tileSize && cx < tileSize + gap);
        } else if (cx >= tileSize + gap && cy >= tileSize + gap) {
          // Vertical pair: two tiles stacked
          const lx = cx - tileSize - gap;
          const ly = cy - tileSize - gap;
          isTile = lx < tileSize && ly < tileSize * 2;
          if (gap > 0 && ly >= tileSize && ly < tileSize + gap) isTile = false;
        }
        words[start + x] = greyWord(isTile ? 255 : 0);
      }
    });
  }


  drawHexagons(image, tileSize, gap) {
    const size = tileSize / 2;
    const hexH = size * 2;
    const hexW = Math.sqrt(3) * size;
    const stepY = hexH * 0.75 + gap;
    const stepX = hexW + gap;
    const limit = 0.75 - gap / (hexW + hexH);

    fillRows(image, y => y, (y, words, start, w) => {
      const offset = (Math.floor(y / stepY) % 2) * (stepX / 2);
      const qy = Math.abs((y % stepY) - stepY / 2) / hexH;
      for (let x = 0; x < w; x++) {
        const cx = ((x - offset) % stepX + stepX) % stepX - stepX / 2;
        const qx = Math.abs(cx) / hexW;
        const isTile = qx <= 0.5 && qy <= 0.5 && (qx + qy) <= limit;
        words[start + x] = greyWord(isTile ? 255 : 0);
      }
    });
  }
}
