import React from 'react';
import Properties from '../Properties.js';
import { drawImage } from '../../../lib/canvas.js';
import { encodeImage } from '../../../lib/worker/pool.js';


export default class OutputProperties extends Properties {

  constructor(props) {
    super(props);

    this.state = {
      hasImage: props.node.image ? true : false,
      isDownloading: false
    }

    this.canvas = React.createRef();
  }


  componentDidMount() {
    this.props.node.setComponent(this);
    this.imageChanged();
  }


  imageChanged() {
    this.setState({hasImage: drawImage(this.canvas.current, this.props.node.image)});
  }


  componentWillUnmount() {
    this.props.node.component = null;
  }


  typeChange() {
    const elm = document.getElementById('typeInput');
    this.props.node.type = elm.value;
  }


  async downloadImage() {
    const node = this.props.node;
    if (!node.image || this.state.isDownloading) return;

    this.setState({isDownloading: true});
    let buffer;
    try {
      buffer = await encodeImage(node.image, node.type);
    } finally {
      this.setState({isDownloading: false});
    }

    let a = document.createElement('a');
    switch(this.props.node.type) {
      case "image/jpeg":
        a.download = this.props.node.filename+'.jpg';
        break;
      case "image/png":
        a.download = this.props.node.filename+'.png';
        break;
      case "image/bmp":
        a.download = this.props.node.filename+'.bmp';
        break;
      case "image/tiff":
        a.download = this.props.node.filename+'.tif';
        break;
    }
    a.href = URL.createObjectURL(new Blob([buffer], {type: node.type}));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }


  renderLink() {
    if (this.state.hasImage) {
      return (
        <button disabled={this.state.isDownloading} onClick={this.downloadImage.bind(this)}>{this.state.isDownloading ? 'Creating file...' : 'Download'}</button>
      )
    } else {
      return null;
    }
  }

  renderImage() {
    return (
      <canvas ref={this.canvas} style={{maxWidth:'100%', maxHeight:'100%', display:'none'}} />
    )
  }


  filenameChange() {
    const elm = document.getElementById('filenameInput');
    this.props.node.filename = elm.value;
  }


  render() {
    return (
      <div>
        <div className="propertiesTitle">Output</div>
        <div style={{padding:'10px'}}>
          Filename
          <br/>
          <input id="filenameInput" defaultValue={this.props.node.filename} onChange={(event) => {this.filenameChange(event)}} type="text" />.
          <select id="typeInput" defaultValue={this.props.node.type} onChange={(event) => {this.typeChange(event);}}>
            <option value="image/jpeg">JPG</option>
            <option value="image/png">PNG</option>
            <option value="image/bmp">BMP</option>
            <option value="image/tiff">TIF</option>
          </select>

          <br/><br/>
          {this.renderLink()}
          <br/><br/>
          {this.renderImage()}
          <br/><br/>
          If you get an error when downloading right click on image and save as.
          {this.renderRun()}
        </div>
      </div>
    )
  }
}
