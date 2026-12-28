var ObjectId = require('bson-objectid');
import functions from '../lib/functions.js';
import settings from '../lib/settings.js';
import Scheduler from './Scheduler.js';
import NodeImage from './nodes/NodeImage.js';
import { hasWorkers, runInWorker } from '../lib/worker/pool.js';


export default class Graph {
  constructor(svg, component) {
    this.id = new ObjectId().toHexString();
    this.svg = svg;
    this.component = component; // link to GraphView.jsx
    this.nodes = [];
    this.selectedNode = null;
    this.viewedNode = null;
    this.scheduler = new Scheduler();

    this.title = 'New Graph';
    this.isPublic = true;
    this.anyoneCanOverwrite = false;
    this.userId = null;

    // set after graph is saved
    this.url = null;
    this.slug = null;

    // update name in GraphProperties.jsx
    const elm = document.getElementById('graphTitleInput');
    if (elm) {
      elm.value = this.title;
    }
  }


  createNode(className, classObject, x, y, settings, run) {
    let node = new classObject(className, this, x, y, settings);
    this.nodes.push(node);

    // node.run() asks the scheduler to run the node, node.execute() really runs it
    const runNode = node.run;
    node.execute = input => this.executeNode(node, runNode, input);
    node.run = () => this.scheduler.requestSoon(node);

    if (run) {
      this.scheduler.request(node, null);
    }
    return node;
  }


  // returns a promise if the node runs in a worker
  executeNode(node, runNode, input) {
    if (!(node instanceof NodeImage) || node.runsInPage || !hasWorkers()) {
      return runNode(input);
    }

    return runInWorker(node).then(hasRun => {
      if (hasRun) {
        node.finishRun();
      } else {
        return runNode(input);
      }
    });
  }


  deleteNode(node) {
    this.nodes = this.nodes.filter(n => {
      return n != node;
    })

    this.scheduler.remove(node);
    node.delete();
  }


  selectNode(node) {
    if (this.selectedNode) {
      this.selectedNode.deselect();
    }
    this.selectedNode = node;
    node.select();
  }


  viewNode(node) {
    if (this.viewedNode) {
      this.viewedNode.deView();
    }
    this.viewedNode = node;
    node.view();
  }


  toJson() {
    let json = {
      id: this.id,
      title: this.title,
      nodes: []
    };

    this.nodes.forEach(node => {
      json.nodes.push(node.toJson());
    })

    return json;
  }


  fromJson(json) {
    this.id = json.id;
    this.title = json.title;

    // // update name in GraphProperties.jsx
    // const elm = document.getElementById('graphTitleInput');
    // if (elm) {
    //   elm.value = this.title;
    // }

    // create nodes
    json.nodes.forEach(node => {
      const classObject = functions.getClassFromName(node.className);
      if (classObject) {
        const createdNode = this.createNode(node.className, classObject, node.x, node.y, node.settings, false);

        createdNode.id = node.id;

        // assign ids to inputs
        for (let n = 0; n < createdNode.inputs.length; n++) {
          if (node.inputs[n]) {
            createdNode.inputs[n].id = node.inputs[n].id;
          } else {
            console.error('Load error: Could not get input.');
          }
        }

        // assign ids to outputs
        for (let n = 0; n < createdNode.outputs.length; n++) {
          if (node.outputs[n]) {
            createdNode.outputs[n].id = node.outputs[n].id;
          } else {
            console.error('Load error: Could not get output.  Probably an old graph.', createdNode.outputs[n], node);
          }
        }

        createdNode.tempJson = node;  // store so that later we can create connections

      } else {
        console.error('Could not find class', node.className);
      }
    })

    // create connections, then run all nodes
    this.scheduler.load(() => this.createConnections(), () => this.nodes);

    // view output node
    const outputNode = this.getOutputNode();
    if (outputNode) {
      this.viewNode(outputNode);
    }
  }


  createConnections() {
    this.nodes.forEach(node => {
      for (let n = 0; n < node.outputs.length; n++) {
        if (node.tempJson.outputs[n]) {
          const connectedInputIds = node.tempJson.outputs[n].connections;
          connectedInputIds.forEach(id => {

            // find input with id
            let input = null;
            this.nodes.forEach(n => {
              n.inputs.forEach(i => {
                if (i.id == id) {
                  input = i;
                }
              })
            })

            if (input) {
              node.outputs[n].makeConnection(input);
            } else {
              console.error('Load error: Could not find input with id.');
            }
          })
        }
      }
    })
  }


  async getThumbnail() {
    // don't save an image that is about to be replaced
    await this.scheduler.whenIdle(15000);

    return new Promise((resolve, reject) => {

      const outputNode = this.getOutputNode();

      if (outputNode && outputNode.image) {
        const image = outputNode.image.clone().cover({ w: settings.thumbnailWidth, h: settings.thumbnailHeight });
        image.getBuffer("image/jpeg").then(i => {
          resolve('data:image/jpeg;base64,'+i.toString('base64'));
        })
      } else {
        resolve(null);
      }
    })
  }


  getOutputNode() {
    for (let n = 0; n < this.nodes.length; n++) {
      if (this.nodes[n].className == 'Output') {
        return this.nodes[n];
      }
    }
    return null;
  }
}
