import Node from './Node.js';
import OutputImage from './OutputImage.js';
var debounce = require('lodash.debounce');
import settings from '../../lib/settings.js';
import { drawImage, createPreview } from '../../lib/canvas.js';



export default class NodeImage extends Node {
  constructor(className, graph, x, y, name, propertiesComponent, settings) {
    super(className, graph, x, y, name, propertiesComponent, settings);

    this.image = null;

    // true for nodes that can't run in a worker, because they need the page or
    // run asynchronously, and for nodes that only choose one of their inputs
    this.runsInPage = false;

    this.debouncedRenderPreview = debounce(this.renderPreview, 300);
  }


  view() {
    this.bg.classList.add('viewed');
    const elm = document.getElementById('nodeViewImage');
    if (elm) {
      drawImage(elm, this.image);
    }
  }


  deView() {
    this.bg.classList.remove('viewed');
    const elm = document.getElementById('nodeViewImage');
    if (elm) {
      drawImage(elm, null);
    }
  }


  passToChildren() {
    this.outputs.forEach(output => {
      if (output instanceof OutputImage) {
        output.connections.forEach(conn => {
          if (this.image) {
            conn.image = this.image;
            conn.runNode();
          } else {
            conn.image = null;
            conn.runNode();
          }
        })
      }
    })
  }


  // subclasses set this.image and then call this
  run(inputThatTriggered) {
    if (this.onFinished) {
      // running in a worker
      this.onFinished();
    } else {
      this.finishRun();
    }
  }


  // show the image and run children
  finishRun() {
    this.timer.textContent = (Date.now() - this.runTimer) + 'ms';
    this.bg.classList.remove('running');

    if (this.image) {
      this.bmpSize.textContent = this.image.bitmap.width+'x'+this.image.bitmap.height;
    } else {
      this.bmpSize.textContent = '';
    }

    if (this.graph.viewedNode == this) {
      this.view();
    }

    if (this.image) {
      this.debouncedRenderPreview();
    } else {
      this.preview.setAttributeNS(null, 'href', '');
    }

    this.passToChildren();
  }


  onRunError() {
    this.image = null;
    this.finishRun();
  }


  renderPreview() {
    // debounced, so the image may have been cleared since this was scheduled
    if (!this.image) return;

    this.preview.setAttributeNS(null, 'href', createPreview(this.image, settings.nodeWidth));
  }
}
