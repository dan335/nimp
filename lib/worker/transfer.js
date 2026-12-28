// Turns the values of a node into something that can be posted between the page
// and a worker, and back.  Only copies what a node needs to run: inputs and
// its own settings.  Not the graph, connections or svg elements.

import { Jimp } from "jimp";
import { getPixels } from '../pixels.js';
const tinycolor = require("tinycolor2");

const INPUT_VALUES = ['image', 'number', 'color', 'string'];

let Buffer = null;


// jimp needs its own kind of Buffer.  this does not copy the pixels
export function createImage(width, height, data) {
  if (!Buffer) {
    Buffer = new Jimp({ width: 1, height: 1 }).bitmap.data.constructor;
  }
  return Jimp.fromBitmap({ width, height, data: Buffer.from(data.buffer, data.byteOffset, data.byteLength) });
}


function isImage(value) {
  return Boolean(value && value.bitmap && value.bitmap.data);
}


// if transfer is an array the pixels are moved instead of copied
function packImage(image, transfer) {
  const { width, height } = image.bitmap;
  let pixels = getPixels(image.bitmap);

  // small images can be a part of a bigger buffer
  if (pixels.byteLength != pixels.buffer.byteLength) {
    pixels = pixels.slice();
  }

  if (transfer && !transfer.includes(pixels.buffer)) {
    transfer.push(pixels.buffer);
  }

  return { type: 'image', width, height, data: pixels };
}


// returns undefined for things that can't be posted
export function pack(value, transfer) {
  if (value === null || ['number', 'string', 'boolean'].includes(typeof value)) {
    return { type: 'plain', value };
  }
  if (isImage(value)) {
    return packImage(value, transfer);
  }
  if (value instanceof tinycolor) {
    return { type: 'color', value: { ...value } };
  }
  if (Array.isArray(value) || (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)) {
    try {
      return { type: 'plain', value: JSON.parse(JSON.stringify(value)) };
    } catch (error) {
      return undefined;
    }
  }
  return undefined;
}


export function unpack(packed) {
  if (packed.type == 'image') {
    return createImage(packed.width, packed.height, packed.data);
  }
  if (packed.type == 'color') {
    return Object.assign(tinycolor('#000'), packed.value);
  }
  return packed.value;
}


export function packInputs(node) {
  return node.inputs.map(input => {
    const values = {};
    INPUT_VALUES.forEach(name => {
      if (input[name] != null) {
        values[name] = pack(input[name]);
      }
    });
    return values;
  });
}


export function unpackInputs(node, inputs) {
  inputs.forEach((values, n) => {
    Object.keys(values).forEach(name => {
      node.inputs[n][name] = unpack(values[name]);
    });
  });
}


// fields every node has, that are about the graph and not about the image
const BASE_FIELDS = ['className', 'id', 'graph', 'inputs', 'outputs', 'x', 'y', 'title', 'lastClick',
  'isMouseDown', 'lastMousePos', 'isHelpTextVisible', 'name', 'runTimer', 'tempJson', 'propertiesComponent',
  'propertiesComponentInstance', 'isDeleted'];


// settings of a node
export function packSettings(node) {
  const fields = {};
  Object.keys(node).forEach(name => {
    if (BASE_FIELDS.includes(name) || isImage(node[name])) return;
    const packed = pack(node[name]);
    if (packed && packed.type == 'plain') {
      fields[name] = packed;
    }
  });
  return fields;
}


// what a node changed about itself while running
export function packResult(node, before, transfer) {
  const fields = {};
  Object.keys(node).forEach(name => {
    if (BASE_FIELDS.includes(name)) return;
    const packed = pack(node[name], transfer);
    if (!packed) return;
    if (packed.type == 'plain' && before[name] && JSON.stringify(before[name].value) === JSON.stringify(packed.value)) return;
    fields[name] = packed;
  });
  return fields;
}


export function unpackFields(node, fields) {
  Object.keys(fields).forEach(name => {
    node[name] = unpack(fields[name]);
  });
}
