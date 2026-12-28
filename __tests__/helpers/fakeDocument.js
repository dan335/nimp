// nodes create svg elements, which don't exist in node.  give them something that does nothing
class FakeElement {
  constructor() {
    this.classList = { add() {}, remove() {}, contains() { return false; } };
    this.style = {};
  }

  setAttribute() {}
  setAttributeNS() {}
  appendChild() {}
  removeChild() {}
  prepend() {}
}

global.document = {
  createElement: () => new FakeElement(),
  createElementNS: () => new FakeElement(),
  getElementById: () => null,
  querySelector: () => null
};
