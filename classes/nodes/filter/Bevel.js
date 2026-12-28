import NodeImage from '../NodeImage.js';
import BevelProperties from './BevelProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { Jimp } from "jimp";
import { forEachSobelRow, getHeights, getWords, greyWord } from '../../../lib/pixelOps.js';


export default class Bevel extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Bevel', BevelProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Height Map'),
      new InputNumber(this, 1, 'Strength', 'hasStrength'),
      new InputNumber(this, 2, 'Light Angle', 'hasLightAngle')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.strength = typeof settings.strength !== 'undefined' ? settings.strength : 2;
    this.lightAngle = typeof settings.lightAngle !== 'undefined' ? settings.lightAngle : 45;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      this.bg.classList.add('running');
      this.runTimer = Date.now();

      let strength = this.strength;
      let lightAngle = this.lightAngle;
      if (this.inputs[1].number != null) strength = this.inputs[1].number;
      if (this.inputs[2].number != null) lightAngle = this.inputs[2].number;
      strength = Math.max(0.01, strength);

      const src = this.inputs[0].image;
      const w = src.bitmap.width;
      const h = src.bitmap.height;
      const image = new Jimp({ width: w, height: h });
      const words = getWords(image);

      // Light direction from angle
      const rad = lightAngle * Math.PI / 180;
      const lx = Math.cos(rad);
      const ly = Math.sin(rad);
      const lz = 0.5;
      const lMag = Math.sqrt(lx*lx + ly*ly + lz*lz);
      const nlx = lx / lMag;
      const nly = ly / lMag;
      const nlz = lz / lMag;

      const dz = 1 / strength;

      forEachSobelRow(getHeights(src), w, h, (y, slopesX, slopesY) => {
        for (let x = 0; x < w; x++) {
          const dx = slopesX[x];
          const dy = slopesY[x];
          const mag = Math.sqrt(dx*dx + dy*dy + dz*dz);

          const dot = dx / mag * nlx + dy / mag * nly + dz / mag * nlz;
          words[y * w + x] = greyWord(Math.max(0, Math.min(255, Math.round(dot * 255))));
        }
      });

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
    json.settings.lightAngle = this.lightAngle;
    return json;
  }
}
