import Graph from '../classes/Graph.js';
import settings from '../lib/settings.js';
import functions from '../lib/functions.js';
import startWorker from '../lib/worker/startWorker.js';
import { setWorkerStarter } from '../lib/worker/pool.js';
import GraphProperties from '../components/GraphProperties.jsx';
import TopBar from '../components/TopBar.jsx';
import Head from 'next/head';
import React from 'react';

// dragging svg
// https://css-tricks.com/creating-a-panning-effect-for-svg/

export default class GraphView extends React.Component {
  constructor(props) {
    super(props);

    this.state = {
      properties: null,
      propertiesKey: Math.random(),  // force react to replace properties
      category: 'Image'
    }

    this.mouseState = null;

    this.svgPointerDownTime = 0;
    this.svgPointerOrigin = {x:0, y:0};
    this.svgZoom = 1;
    this.svgLastMousePos = {x:0,y:0};

    this.newNodeDrag = null;  // set while a node is dragged in from the list
    this.ghostRef = React.createRef();
    this.onNewNodeMove = this.onNewNodeMove.bind(this);
    this.onNewNodeUp = this.onNewNodeUp.bind(this);
    this.onNewNodeKeyDown = this.onNewNodeKeyDown.bind(this);
    this.cancelNewNodeDrag = this.cancelNewNodeDrag.bind(this);

    this.graphProperties = null;  // link to GraphProperties.jsx
  }


  componentDidMount() {
    this.svg = document.getElementById('svg');

    this.svgViewBox = {
      x: 0,
      y: 0,
      width: this.svg.clientWidth,
      height: this.svg.clientHeight
    }

    this.svgNewViewBox = {x:0, y:0};

    this.svgRatio = this.svgViewBox.width / this.svg.getBoundingClientRect().width;

    const viewBoxString = `${this.svgNewViewBox.x} ${this.svgNewViewBox.y} ${this.svgViewBox.width} ${this.svgViewBox.height}`;
    this.svg.setAttribute('viewBox', viewBoxString);

    window.addEventListener("resize", this.resize.bind(this));
    //window.addEventListener('mouseup', this.onMouseUp.bind(this));
    this.resize();

    setWorkerStarter(startWorker);
    this.graph = new Graph(this.svg, this);

    if (this.props.graphToLoad) {
      this.graph.fromJson(this.props.graphToLoad.graph);
      this.graph.title = this.props.graphToLoad.title;
      this.graph.slug = this.props.graphToLoad.slug;
      this.graph.url = this.props.graphToLoad.url;
      this.graph.userId = this.props.graphToLoad.userId;
      this.graph.username = this.props.graphToLoad.username;
      this.graph.isPublic = this.props.graphToLoad.isPublic;
      this.graph.anyoneCanOverwrite = this.props.graphToLoad.anyoneCanOverwrite;

      this.setState({propertiesKey:Math.random()})  // re-render properties
    }

    if (window.PointerEvent) {
      this.svg.addEventListener('pointerdown', this.svgOnMouseDown.bind(this));
      this.svg.addEventListener('pointerup', this.svgOnMouseUp.bind(this));
      this.svg.addEventListener('pointerleave', this.svgOnMouseLeave.bind(this));
      this.svg.addEventListener('pointermove', this.svgOnMouseMove.bind(this));
    } else {
      this.svg.addEventListener('mousedown', this.svgOnMouseDown.bind(this));
      this.svg.addEventListener('mouseup', this.svgOnMouseUp.bind(this));
      this.svg.addEventListener('mouseleave', this.svgOnMouseLeave.bind(this));
      this.svg.addEventListener('mousemove', this.svgOnMouseMove.bind(this));

      this.svg.addEventListener('touchstart', this.svgOnMouseDown.bind(this));
      this.svg.addEventListener('touchend', this.svgOnMouseUp.bind(this));
      this.svg.addEventListener('touchmove', this.svgOnMouseMove.bind(this));
    }

    this.svg.addEventListener('wheel', this.svgOnWheel.bind(this));
    this.svg.addEventListener('contextmenu', this.onContextMenu.bind(this));

    fetch('/api/viewgraph', {
      method: 'post',
      headers: { 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json'},
      body: JSON.stringify({
        graphId: this.graph.id
      })
    })
  }


  componentWillUnmount() {
    this.cancelNewNodeDrag();
    window.removeEventListener("resize", this.resize.bind(this));
  }


  resize() {
    let elm = document.getElementById('mainContainer');
    if (elm) {
      elm.style.height = window.innerHeight + 'px';
    }

    elm = document.getElementById('midLeftNodes');
    if (elm) {
      elm.style.maxHeight = (window.innerHeight - 36) + 'px';
    }

    elm = document.getElementById('midLeftCategories');
    if (elm) {
      elm.style.maxHeight = (window.innerHeight - 36) + 'px';
    }

    elm = document.getElementById('midRightContainer');
    if (elm) {
      elm.style.maxHeight = (window.innerHeight - 36) + 'px';
    }
  }


  svgOnWheel(event) {
    const delta = Math.sign(event.deltaY);
    this.svgViewBox.width *= 1 + delta * 0.05;
    this.svgViewBox.height *= 1 + delta * 0.05;
    this.svgZoom *= 1 + delta * 0.05;

    const viewBoxString = `${this.svgNewViewBox.x} ${this.svgNewViewBox.y} ${this.svgViewBox.width} ${this.svgViewBox.height}`;
    this.svg.setAttribute('viewBox', viewBoxString);
  }


  onContextMenu(event) {
    event.preventDefault();
    return false;
  }


  svgOnMouseDown(event) {
    if (event.target.tagName == 'svg') {
      this.mouseState = {
        type: 'draggingGraph',
        data: this
      };
    }

    const pointerPosition = functions.getPointFromEvent(event);
    this.svgPointerOrigin.x = pointerPosition.x;
    this.svgPointerOrigin.y = pointerPosition.y;
    this.svgPointerDownTime = new Date().getTime()
  }

  svgOnMouseUp(event) {
    event.preventDefault();
    this.removeTempLine();

    let isClick = false;

    if (new Date().getTime() - this.svgPointerDownTime < 300) {
      // check distance
      const pointerPosition = functions.getPointFromEvent(event);
      let a = this.svgPointerOrigin.x - pointerPosition.x;
      let b = this.svgPointerOrigin.y - pointerPosition.y;
      let distance = Math.sqrt(a*a+b*b);

      if (distance < 5) {
        isClick = true
      }
    }

    if (isClick) {
      if (event.target.classList.contains('nodeBg')) {
        // click on node

        if (event.button == 0) {
          if (this.mouseState && this.mouseState.data) {
            this.mouseState.data.onClick();
          }

        } else if (event.button == 2) {
          if (this.mouseState && this.mouseState.data) {
            this.graph.deleteNode(this.mouseState.data);
          }
        }

      } else {
        // click on svg
        if (this.graph.selectedNode) {
          this.graph.selectedNode.deselect();
        }
      }

    } else {
      if (this.mouseState) {
        if (this.mouseState.type == 'draggingNode') {
          isClick = false;
          event.stopPropagation();

        } else if (this.mouseState.type == 'draggingGraph') {
          this.svgViewBox.x = this.svgNewViewBox.x;
          this.svgViewBox.y = this.svgNewViewBox.y;
          isClick = false;
          event.stopPropagation();

        } else if (this.mouseState.type == 'draggingNewConnection') {
          if (event.target.classList.contains('nodeConnection')) {
            this.mouseState.data.from.onMouseUp();
          }
        }
      }
    }

    this.mouseState = null;
  }

  svgOnMouseLeave(event) {
    this.mouseState = null;
    this.svgViewBox.x = this.svgNewViewBox.x;
    this.svgViewBox.y = this.svgNewViewBox.y;
    this.removeTempLine();
  }

  svgOnMouseMove(event) {
    if (this.mouseState) {
      if (this.mouseState.type == 'draggingGraph') {
        event.preventDefault();

        const pointerPosition = functions.getPointFromEvent(event);

        this.svgNewViewBox.x = this.svgViewBox.x - ((pointerPosition.x - this.svgPointerOrigin.x) * this.svgRatio * this.svgZoom);
        this.svgNewViewBox.y = this.svgViewBox.y - ((pointerPosition.y - this.svgPointerOrigin.y) * this.svgRatio * this.svgZoom);

        const viewBoxString = `${this.svgNewViewBox.x} ${this.svgNewViewBox.y} ${this.svgViewBox.width} ${this.svgViewBox.height}`;
        this.svg.setAttribute('viewBox', viewBoxString);

      } else if (this.mouseState.type == 'draggingNode') {

        const mousePos = functions.getPointFromEvent(event);

        const delta = {
          x: (mousePos.x - this.svgLastMousePos.x) * this.svgZoom,
          y: (mousePos.y - this.svgLastMousePos.y) * this.svgZoom
        }

        this.mouseState.data.g.setAttributeNS(null, 'transform', 'translate('+(this.mouseState.data.x+delta.x)+' '+(this.mouseState.data.y+delta.y)+')');
        this.mouseState.data.x += delta.x;
        this.mouseState.data.y += delta.y;

        this.svgLastMousePos = mousePos;

        this.mouseState.data.outputs.forEach(conn => {
          conn.removeConnectionSplines();
          conn.createConnectionSplines();
        })

        this.mouseState.data.inputs.forEach(conn => {
          if (conn.parent) {
            conn.parent.removeConnectionSplines();
            conn.parent.createConnectionSplines();
          }
        })

      } else if (this.mouseState.type == 'draggingNewConnection') {
        this.removeTempLine();
        const svgPos = functions.getPointOnSvg(event, this.svg);
        this.drawTempLineFromConnectionToMouse(this.mouseState.data.from, svgPos);
      }
    }
  }


  drawTempLineFromConnectionToMouse(connection, mousePos) {
    const pos = connection.getPosition();

    this.tempLine = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    let d = 'M'+pos.x+','+pos.y;

    if (connection.isInput) {
      d += ' C'+(pos.x-100)+','+pos.y;
      d += ' '+(mousePos.x+100)+','+mousePos.y;
    } else {
      d += ' C'+(pos.x+100)+','+pos.y;
      d += ' '+(mousePos.x-100)+','+mousePos.y;
    }

    d += ' '+mousePos.x+','+mousePos.y;

    this.tempLine.setAttributeNS(null, 'd', d);
    this.tempLine.classList.add('nodeConnectionSpline');
    this.graph.svg.prepend(this.tempLine);
  }


  removeTempLine() {
    if (this.tempLine) {
      this.tempLine.parentNode.removeChild(this.tempLine);
      this.tempLine = null;
    }
  }


  renderCategoryButtons() {
    return settings.nodes.map(category => {
      return this.renderCategoryButton(category);
    })
  }


  renderCategoryButton(category) {
    return (
      <div key={category.title} className={'nodeButton ' + (category.title == this.state.category ? 'active' : '')} onClick={() => {this.setState({category:category.title})}}>
        {category.title}
      </div>
    )
  }


  renderNodeButtons() {
    const category = settings.nodes.find(c => {
      return c.title == this.state.category;
    })

    if (category) {
      return category.nodes.map(node => {
        return this.renderNodeButton(node);
      })
    }
  }

  renderNodeButton(node) {
    return (
      <div key={node.title} className="nodeButton newNodeButton" title="Drag onto the graph, or click to add" onPointerDown={(event) => {this.startDraggingNewNode(event, node)}}>
        {node.title}
      </div>
    )
  }


  // Dragging a new node in from the list.  Outside of the graph a ghost follows
  // the pointer.  Over the graph it is replaced by the real node, which doesn't
  // run until it is dropped.
  startDraggingNewNode(event, nodeType) {
    if (event.button != 0 || this.newNodeDrag) return;

    this.newNodeDrag = {
      nodeType: nodeType,
      pointerId: event.pointerId,
      origin: {x: event.clientX, y: event.clientY},
      hasMoved: false,
      node: null
    };

    window.addEventListener('pointermove', this.onNewNodeMove);
    window.addEventListener('pointerup', this.onNewNodeUp);
    window.addEventListener('pointercancel', this.cancelNewNodeDrag);
    window.addEventListener('blur', this.cancelNewNodeDrag);
    window.addEventListener('keydown', this.onNewNodeKeyDown);
  }


  onNewNodeMove(event) {
    const drag = this.newNodeDrag;
    if (!drag || event.pointerId != drag.pointerId) return;

    if (!drag.hasMoved) {
      if (Math.hypot(event.clientX - drag.origin.x, event.clientY - drag.origin.y) < 5) return;
      drag.hasMoved = true;
      document.body.classList.add('draggingNewNode');
    }

    const rect = this.svg.getBoundingClientRect();
    const isOverGraph = event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom;

    if (isOverGraph) {
      const pos = functions.getPointOnSvg(event, this.svg);
      if (drag.node) {
        drag.node.x = pos.x - settings.nodeWidth / 2;
        drag.node.y = pos.y - settings.nodeHeight / 2;
        drag.node.g.setAttributeNS(null, 'transform', 'translate('+drag.node.x+' '+drag.node.y+')');
      } else {
        drag.node = this.graph.createNode(drag.nodeType.className, drag.nodeType.classObject, pos.x, pos.y, {}, false);
      }
    } else if (drag.node) {
      this.graph.deleteNode(drag.node);
      drag.node = null;
    }

    const ghost = this.ghostRef.current;
    ghost.style.display = isOverGraph ? 'none' : 'block';
    ghost.textContent = drag.nodeType.title;
    // same size as the node will have in the graph
    ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) scale(${this.svg.getScreenCTM().a}) translate(-50%, -50%)`;
  }


  onNewNodeUp(event) {
    const drag = this.newNodeDrag;
    if (!drag || event.pointerId != drag.pointerId) return;

    this.onNewNodeMove(event);
    const node = drag.hasMoved ? drag.node : this.createNodeInCenter(drag.nodeType);
    this.endNewNodeDrag();

    if (node) {
      this.graph.scheduler.request(node, null);
      this.graph.selectNode(node);
    }
  }


  onNewNodeKeyDown(event) {
    if (event.key == 'Escape') {
      this.cancelNewNodeDrag();
    }
  }


  cancelNewNodeDrag() {
    if (this.newNodeDrag && this.newNodeDrag.node) {
      this.graph.deleteNode(this.newNodeDrag.node);
    }
    this.endNewNodeDrag();
  }


  endNewNodeDrag() {
    this.newNodeDrag = null;
    document.body.classList.remove('draggingNewNode');
    if (this.ghostRef.current) {
      this.ghostRef.current.style.display = 'none';
    }

    window.removeEventListener('pointermove', this.onNewNodeMove);
    window.removeEventListener('pointerup', this.onNewNodeUp);
    window.removeEventListener('pointercancel', this.cancelNewNodeDrag);
    window.removeEventListener('blur', this.cancelNewNodeDrag);
    window.removeEventListener('keydown', this.onNewNodeKeyDown);
  }


  // in the center of the visible part of the graph, moved diagonally if a node is already there
  createNodeInCenter(nodeType) {
    const rect = this.svg.getBoundingClientRect();
    const pos = functions.getPointOnSvg({clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2}, this.svg);
    let x = pos.x - settings.nodeWidth / 2;
    let y = pos.y - settings.nodeHeight / 2;

    while (this.graph.nodes.some(n => Math.abs(n.x - x) < 20 && Math.abs(n.y - y) < 20)) {
      x += 40;
      y += 60;
    }

    return this.graph.createNode(nodeType.className, nodeType.classObject, x + settings.nodeWidth / 2, y + settings.nodeHeight / 2, {}, false);
  }


  renderGraphProperties() {
    let isSaved = false;

    if (this.props.graphToLoad) {
      isSaved = true;
    }

    if (!this.state.properties) {
      return (
        <GraphProperties user={this.props.user} graph={this.graph} key={this.state.propertiesKey} indexComponent={this} isSaved={isSaved} />
      )
    }
  }


  renderProperties() {
    if (this.state.properties && this.state.propertiesKey) {
      const Properties = this.state.properties.component;
      return (
        <Properties node={this.state.properties.node} key={this.state.propertiesKey} />
      );
    } else {
      return null;
    }
  }


  render() {
    return (
      <div>
        <div id="mainContainer">
          <TopBar user={this.props.user} />

          <div id="midContainer">
            <div id="midLeftContainer">
              <div id="midLeftCategories">
                <div className="nodeButtonHeader">Categories</div>
                {this.renderCategoryButtons()}
              </div>
              <div id="midLeftNodes">
                <div className="nodeButtonHeader">{this.state.category} Nodes</div>
                {this.renderNodeButtons()}
              </div>
            </div>
            <div id="innerMidContainer">
              <div id="svgContainer">
                <svg id="svg" version="1.1" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
                      <path d="M 80 0 L 0 0 0 80" fill="none" stroke="hsl(209, 10%, 30%)" strokeWidth="1"/>
                    </pattern>
                  </defs>

                  <rect width="5000" height="5000" fill="url(#grid)" x="-2500" y="-2500" pointerEvents="none" />
                </svg>
                <div id="svgHelpText">Click: Select &nbsp;&nbsp; Double Click: Select and View &nbsp;&nbsp; Right Click: Delete</div>
              </div>
              <div id="viewContainer">
                <canvas id="nodeViewImage" style={{maxHeight:'100%',maxWidth:'100%',display:'none'}} />
              </div>
            </div>

            <div id="midRightContainer">
              {this.renderGraphProperties()}
              {this.renderProperties()}
            </div>
          </div>
        </div>

        <div id="newNodeGhost" ref={this.ghostRef} />

        <style jsx global>{`
          #newNodeGhost {
            display: none;
            position: fixed;
            left: 0;
            top: 0;
            z-index: 100;
            width: ${settings.nodeWidth}px;
            height: ${settings.nodeHeight}px;
            line-height: ${settings.nodeHeight}px;
            background-color: ${settings.nodeBackgroundColor};
            color: #fff;
            text-align: center;
            white-space: nowrap;
            transform-origin: 0 0;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
            opacity: 0.85;
            pointer-events: none;
          }

          body.draggingNewNode, body.draggingNewNode * {
            cursor: grabbing !important;
            user-select: none;
          }

          body.draggingNewNode #svgContainer {
            outline: 2px solid hsl(209, 60%, 50%);
            outline-offset: -2px;
          }

          #mainContainer {
            display: grid;
            grid-template-rows: 36px auto;
          }

          #midLeftContainer {
            display: grid;
            grid-template-columns: 1fr 1fr;
            border-right: 2px solid #000;
            grid-column-gap: 2px;
          }

          #midRightContainer {
            border-left: 2px solid #000;
            overflow-y: auto;
            overflow-x: hidden;
          }

          #midContainer {
            display: grid;
            grid-template-columns: 230px auto 260px;
          }

          #viewContainer {
            background-color: hsl(209, 10%, 8%);
            background-image: url("/static/viewportBg.jpg");
            border-top: 2px solid #000;
          }

          #innerMidContainer {
            display: grid;
            grid-template-rows: 60% 40%;
          }

          #svgContainer {
            background-color: hsl(209, 10%, 10%);
            position: relative;
          }

          #svgHelpText {
            position: absolute;
            right: 10px;
            bottom: 10px;
            color: hsl(209, 10%, 60%);
            font-size: 80%;
          }

          #svg {
            width: 100%;
            height: 100%;
          }

          .nodeButtonHeader {
            padding: 6px 8px;
            background-color: hsl(209, 10%, 5%);
            color: hsl(209, 10%, 60%);
            margin-bottom: 2px;
          }

          .nodeButton {
            padding: 6px 8px;
            background-color: hsl(209, 10%, 30%);
            margin-bottom: 2px;
            cursor: pointer;
          }

          .nodeButton:hover {
            background-color: hsl(209, 10%, 50%);
          }

          .nodeButton.active {
            background-color: hsl(209, 60%, 40%);
          }

          .newNodeButton {
            cursor: grab;
            user-select: none;
            /* touch: up and down scrolls the list, sideways drags the node */
            touch-action: pan-y;
          }

          .nodeBg {
            stroke-linejoin: round;
          }

          .nodeBg.viewed {
            stroke: hsl(209, 10%, 90%);
            stroke-width: 3px;
            stroke-dasharray: 5;
          }

          .nodeBg.selected {
            stroke: hsl(209, 10%, 90%);
            stroke-width: 3px;
          }

          .nodeBg.selected.viewed {
            stroke-dasharray: none;
          }

          .nodeBg.running {
            fill: hsl(0, 60%, 60%);
          }

          .propertiesTitle {
            padding: 10px;
            background-color: hsl(209, 10%, 5%);
          }

          .nodeConnection {
            fill: hsl(209, 10%, 60%);
            stroke: hsl(209, 10%, 90%);
            stroke-width: 2px;
          }

          .nodeConnectionSpline {
            stroke: #fff;
            fill: none;
            stroke-width: 2px;
            pointer-events: visible;
          }

          .nodeConnection.validConnection {
            fill: hsl(100, 60%, 60%);
          }

          .nodeConnection.invalidConnection {
            fill: hsl(0, 60%, 60%);
          }

          #midLeftNodes {
            overflow-y: auto;
            overflow-x: hidden;
          }

          #midLeftCategories {
            overflow-y: auto;
            overflow-x: hidden;
          }
        `}</style>
      </div>
    )
  }
}
