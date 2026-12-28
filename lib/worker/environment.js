// Has to be imported before anything else in the worker.

// nodes create svg elements and styled-jsx looks for meta tags when it's loaded.
// neither exist in a worker, so give them something that does nothing
class FakeElement {
  constructor() {
    this.classList = { add() {}, remove() {}, contains() { return false; } };
    this.style = {};
  }

  setAttribute() {}
  setAttributeNS() {}
  appendChild() {}
  prepend() {}
}

export const createElement = () => new FakeElement();

self.document = {
  createElement,
  createElementNS: createElement,
  getElementById: () => null,
  querySelector: () => null
};

// Next's dev server adds calls to these to all components
self.$RefreshReg$ = self.$RefreshReg$ || (() => {});
self.$RefreshSig$ = self.$RefreshSig$ || (() => type => type);
