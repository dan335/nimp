import NodeImage from '../NodeImage.js';
import LoopProperties from './LoopProperties.jsx';
import OutputImage from '../OutputImage.js';
import InputImage from '../InputImage.js';
import LoopInputNumberNumLoops from './LoopInputNumberNumLoops.js';
import OutputNumber from '../OutputNumber.js';
import LoopInputImageLoopOutput from './LoopInputImageLoopOutput.js';
import LoopOutputImageLoopInput from './LoopOutputImageLoopInput.js'

export default class Loop extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Loop', LoopProperties, settings);
    this.runsInPage = true;

    this.inputs = [
      new InputImage(this, 0, 'Input'),
      new LoopInputNumberNumLoops(this, 1, 'Num Loops'),
      new LoopInputImageLoopOutput(this, 2, 'Loop End'),
    ];
    this.outputs = [
      new OutputImage(this, 0, 'Output'),
      new OutputNumber(this, 1, 'Increment'),
      new LoopOutputImageLoopInput(this, 2, 'Loop Start')
    ];

    this.isLoop = true;

    this.numLoops = typeof settings.numLoops !== 'undefined' ? settings.numLoops : 1;
  }


  toJson() {
    let json = super.toJson();

    json.settings.numLoops = this.numLoops;

    return json;
  }


  // iterations are run by classes/Scheduler.js, which uses the functions below

  canLoop() {
    return Boolean(this.inputs[0].image && !isNaN(this.numLoops) && this.outputs[2].connections.length && this.inputs[2].parent);
  }


  getNumLoops() {
    return Math.max(1, this.inputs[1].number != null ? this.inputs[1].number : this.numLoops);
  }


  onLoopStart() {
    this.bg.classList.add('running');
    this.runTimer = Date.now();
  }


  startIteration(n) {
    if (n == 0) {
      // left over from last time
      this.inputs[2].image = null;
    }

    const source = n == 0 ? this.inputs[0].image : this.inputs[2].image;
    const image = source ? source.clone() : null;

    // increment
    this.outputs[1].connections.forEach(input => {
      input.number = n;
      input.runNode();
    })

    // loop start
    this.outputs[2].connections.forEach(input => {
      input.image = image;
      input.runNode();
    })
  }


  onLoopEnd() {
    this.image = this.canLoop() && this.inputs[2].image ? this.inputs[2].image.clone() : null;
    super.run(null);
  }


  passToChildren() {
    if (this.outputs[0].connections.length) {
      this.outputs[0].connections.forEach(conn => {
        if (this.image) {
          conn.image = this.image;
          conn.runNode();
        } else {
          conn.image = null;
          conn.runNode();
        }
      })
    }
  }
}
