import Node from './Node.js';
import OutputImage from './OutputImage.js';
var debounce = require('lodash.debounce');
import settings from '../../lib/settings.js';
import { Jimp } from "jimp";



export default class NodeImage extends Node {
  constructor(className, graph, x, y, name, propertiesComponent, settings) {
    super(className, graph, x, y, name, propertiesComponent, settings);

    this.image = null;

    this.debouncedRenderPreview = debounce(this.renderPreview, 300);
  }


  view() {
    this.bg.classList.add('viewed');
    const elm = document.getElementById('nodeViewImage');
    if (elm) {
      if (this.image) {
        this.image.getBuffer("image/png").then(i => {
          elm.src = 'data:image/png;base64,'+i.toString('base64');
        })
      } else {
        elm.src = '';
      }
    }
  }


  deView() {
    this.bg.classList.remove('viewed');
    const elm = document.getElementById('nodeViewImage');
    if (elm) {
      elm.src = '';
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


  run(inputThatTriggered) {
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
    NodeImage.prototype.run.call(this, null);
  }


  renderPreview() {
    // debounced, so the image may have been cleared since this was scheduled
    if (!this.image) return;

    const image = this.image.clone().resize({ w: settings.nodeWidth });
    image.getBuffer("image/png").then(i => {
      this.preview.setAttributeNS(null, 'href', 'data:image/png;base64,'+i.toString('base64'));
    })
  }
}
