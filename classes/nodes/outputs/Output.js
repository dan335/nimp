import NodeImage from '../NodeImage.js';
import OutputProperties from './OutputProperties.jsx';
import InputImage from '../InputImage.js';



export default class Output extends NodeImage {
  constructor(className, graph, x, y, settings) {
    super(className, graph, x, y, 'Output', OutputProperties, settings);
    this.runsInPage = true;

    this.inputs = [
      new InputImage(this, 0, 'Input')
    ];
    this.outputs = [];

    this.component = null;

    this.type = typeof settings.type !== 'undefined' ? settings.type : "image/jpeg";
    this.filename = typeof settings.filename !== 'undefined' ? settings.filename : 'NimpDownload';
  }


  toJson() {
    let json = super.toJson();

    json.settings.type = this.type;
    json.settings.base64 = null;
    json.settings.filename = this.filename;

    return json;
  }


  setComponent(component) {
    this.component = component;
  }


  run(inputThatTriggered) {
    this.runTimer = Date.now();
    this.image = this.inputs[0].image;
    super.run(inputThatTriggered);

    if (this.component) {
      this.component.imageChanged();
    }
  }
}
