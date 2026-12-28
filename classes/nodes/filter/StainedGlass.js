// https://github.com/EmilianStankov/ImageFilters/blob/master/src/com/imagefilters/StainedGlassFilter.java

import NodeImage from '../NodeImage.js';
import StainedGlassProperties from './StainedGlassProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import InputNumber from '../InputNumber.js';
import { getNearestPoints } from '../../../lib/nearestPoints.js';


export default class StainedGlass extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Stained Glass', StainedGlassProperties, settings);

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new InputNumber(this, 1, 'Num Regions', 'hasNumPoints')
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output')
    ];

    this.numPoints = typeof settings.numPoints !== 'undefined' ? settings.numPoints : 20;
  }


  run(inputThatTriggered) {
    if (this.inputs[0].image) {
      let numPoints = this.numPoints;

      if (this.inputs[1].number != null) {
        numPoints = this.inputs[1].number;
      }

      this.bg.classList.add('running');
      this.runTimer = Date.now();

      this.image = this.applyFilter(this.inputs[0].image.clone(), numPoints);
      super.run(inputThatTriggered);

    } else {
      this.runTimer = Date.now();
      this.image = null;
      super.run(inputThatTriggered);
    }
  }


  applyFilter(image, numPoints) {
    const { data, width, height } = image.bitmap;

    // create center points
    const xs = [];
    const ys = [];
    for (let i = 0; i < numPoints; i++) {
      xs.push(Math.round(Math.random() * width));
      ys.push(Math.round(Math.random() * height));
    }

    if (xs.length === 0) {
      return image;
    }

    // split pixels into regions
    const regions = getNearestPoints(xs, ys, width, height);
    const red = new Float64Array(xs.length);
    const green = new Float64Array(xs.length);
    const blue = new Float64Array(xs.length);
    const counts = new Float64Array(xs.length);
    for (let i = 0; i < regions.length; i++) {
      const region = regions[i];
      red[region] += data[i * 4];
      green[region] += data[i * 4 + 1];
      blue[region] += data[i * 4 + 2];
      counts[region]++;
    }

    // give each region its average color
    for (let i = 0; i < regions.length; i++) {
      const region = regions[i];
      data[i * 4] = red[region] / counts[region];
      data[i * 4 + 1] = green[region] / counts[region];
      data[i * 4 + 2] = blue[region] / counts[region];
    }

    return image;
  }
}
