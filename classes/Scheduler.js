// Decides when nodes run.
//
// Nodes ask to be run through request().  A requested node waits until nothing
// above it is waiting or running, so it runs once per change, after all of its
// inputs are ready.  A node's run may return a promise; nodes that don't depend
// on each other can then run at the same time.
//
// Loop nodes (node.isLoop) run the nodes between "loop start" and "loop end"
// once per iteration.  Their outputs are: 0 = result, 1 = increment, 2 = loop start.
// Input 2 is loop end.

const LOOP_END = 2;
const SOON_MS = 60;


export default class Scheduler {
  constructor() {
    this.pending = new Map();   // node => Set of the inputs that triggered it
    this.running = new Set();
    this.loops = new Map();     // running loop node => its state
    this.timers = new Map();    // node => timer of requestSoon()
    this.idleCallbacks = [];
    this.batchDepth = 0;
    this.isPumping = false;
    this.isLoading = false;
    this.onlyInput = null;
  }


  // for changes made by the user.  quick changes in a row become one run
  requestSoon(node) {
    clearTimeout(this.timers.get(node));
    this.timers.set(node, setTimeout(() => {
      this.timers.delete(node);
      this.request(node, null);
    }, SOON_MS));
  }


  // input is the input that triggered the run, or null
  request(node, input) {
    if (this.isLoading || node.isDeleted) return;
    if (this.onlyInput && input != this.onlyInput) return;

    if (node.isLoop && input && input == node.inputs[LOOP_END]) {
      // set by the loop's own iterations
      if (this.loops.has(node)) return;
      // would never stop
      if (this.isFedByOwnResult(node)) return;
    }

    // something outside of a running loop changed a node inside of it
    this.loops.forEach((state, loop) => {
      const body = this.getLoopBody(loop);
      if (body.has(node)) {
        const source = input && input.parent ? input.parent.node : null;
        if (source != loop && !body.has(source)) {
          state.restart = true;
        }
      }
    });

    if (!this.pending.has(node)) {
      this.pending.set(node, new Set());
    }
    this.pending.get(node).add(input || null);

    this.pump();
  }


  // collect all requests made by callback before running anything
  batch(callback) {
    this.batchDepth++;
    try {
      callback();
    } finally {
      this.batchDepth--;
    }
    this.pump();
  }


  // a connection was made.  only the newly connected node needs to run
  connectionMade(output, input) {
    this.connectionsChanged();
    const node = output.node;

    if (this.isLoading) {
      // hand over default values.  nodes run when loading is finished
      try {
        node.passToChildren();
      } catch (error) {
        // node has nothing to pass until it has run
      }
      return;
    }

    if (node.isLoop && output.index > 0) {
      if (node.canLoop()) this.request(node, null);
      return;
    }

    // it will pass its result when finished
    if (this.pending.has(node) || this.running.has(node)) return;

    this.onlyInput = input;
    try {
      this.batch(() => node.passToChildren());
    } finally {
      this.onlyInput = null;
    }
  }


  connectionsChanged() {
    this.loops.forEach(state => {
      state.restart = true;
      state.body = null;
    });
  }


  // make connections in callback without running nodes, then run every node once
  load(callback, getNodes) {
    this.isLoading = true;
    try {
      callback();
    } finally {
      this.isLoading = false;
    }
    this.batch(() => getNodes().forEach(node => this.request(node, null)));
  }


  remove(node) {
    node.isDeleted = true;
    clearTimeout(this.timers.get(node));
    this.timers.delete(node);
    this.pending.delete(node);
    this.pump();
  }


  // resolves when all nodes are finished, or after maxWait ms
  whenIdle(maxWait) {
    return new Promise(resolve => {
      this.idleCallbacks.push(resolve);
      if (maxWait) setTimeout(resolve, maxWait);

      this.batch(() => {
        [...this.timers.keys()].forEach(node => {
          clearTimeout(this.timers.get(node));
          this.timers.delete(node);
          this.request(node, null);
        });
      });
    });
  }


  // run everything that is ready
  pump() {
    if (this.isPumping || this.batchDepth) return;
    this.isPumping = true;

    try {
      while (this.pending.size) {
        let next = null;
        for (const node of this.pending.keys()) {
          if (!this.running.has(node) && !this.isBlocked(node)) {
            next = node;
            break;
          }
        }

        if (!next) {
          if (this.running.size) break;
          // nodes waiting for each other.  should not happen, but don't get stuck
          next = this.pending.keys().next().value;
        }

        this.start(next);
      }
    } finally {
      this.isPumping = false;
    }

    this.loops.forEach((state, loop) => {
      if (state.wake && this.isLoopBodyDone(loop)) {
        const wake = state.wake;
        state.wake = null;
        wake();
      }
    });

    if (!this.pending.size && !this.running.size) {
      const callbacks = this.idleCallbacks;
      this.idleCallbacks = [];
      callbacks.forEach(callback => callback());
    }
  }


  start(node) {
    const triggers = this.pending.get(node);
    this.pending.delete(node);
    this.running.add(node);

    let result;
    try {
      result = node.isLoop ? this.runLoop(node) : this.execute(node, triggers);
    } catch (error) {
      this.onError(node, error);
    }

    if (result && typeof result.then === 'function') {
      result.then(null, error => this.onError(node, error)).then(() => {
        this.running.delete(node);
        this.pump();
      });
    } else {
      this.running.delete(node);
    }
  }


  onError(node, error) {
    console.error(error);
    this.batch(() => node.onRunError());
  }


  execute(node, triggers) {
    const inputs = [...triggers].filter(input => input);

    if (node.runsForEveryInput && inputs.length) {
      inputs.forEach(input => node.execute(input));
      return;
    }

    return node.execute(inputs.length ? inputs[inputs.length - 1] : null);
  }


  async runLoop(loop) {
    const state = { restart: true, hasStarted: false, body: null, wake: null };
    this.loops.set(loop, state);
    loop.onLoopStart();

    try {
      // let the browser show that the node is running
      await new Promise(resolve => setTimeout(resolve, 0));

      while (state.restart && !loop.isDeleted && !this.pending.has(loop)) {
        state.restart = false;
        if (!loop.canLoop()) break;

        const numLoops = loop.getNumLoops();
        for (let n = 0; n < numLoops; n++) {
          await new Promise(resolve => {
            state.wake = resolve;
            state.hasStarted = true;
            this.batch(() => loop.startIteration(n));
          });
          if (state.restart || loop.isDeleted || this.pending.has(loop)) break;
        }
      }
    } finally {
      this.loops.delete(loop);
    }

    // changed while running, so it runs again
    if (loop.isDeleted || this.pending.has(loop)) return;

    this.batch(() => loop.onLoopEnd());
  }


  isLoopBodyDone(loop) {
    for (const node of this.getLoopBody(loop)) {
      if (this.pending.has(node) || this.running.has(node)) return false;
    }
    return true;
  }


  // nodes that run in every iteration.
  // nodes that also need the loop's result have to wait for the loop to finish
  getLoopBody(loop) {
    const state = this.loops.get(loop);
    if (state && state.body) return state.body;

    const body = this.getChildren(loop, loop.outputs.slice(1));
    this.getChildren(loop, loop.outputs.slice(0, 1)).forEach(node => body.delete(node));

    if (state) state.body = body;
    return body;
  }


  // all nodes below outputs, not going through loop
  getChildren(loop, outputs, found = new Set()) {
    outputs.forEach(output => {
      output.connections.forEach(input => {
        if (input.node != loop && !found.has(input.node)) {
          found.add(input.node);
          this.getChildren(loop, input.node.outputs, found);
        }
      });
    });
    return found;
  }


  isFedByOwnResult(loop) {
    const parent = loop.inputs[LOOP_END].parent;
    if (!parent) return false;
    return parent == loop.outputs[0] || this.getChildren(loop, loop.outputs.slice(0, 1)).has(parent.node);
  }


  // is a node above this one waiting or running?
  isBlocked(node) {
    const seen = new Set();
    // a loop runs its own body
    const ownBody = node.isLoop ? this.getLoopBody(node) : null;

    const search = inputs => inputs.some(input => {
      const output = input.parent;
      if (!output || seen.has(output)) return false;
      seen.add(output);

      const parent = output.node;
      if (parent == node) return false;

      const isLoopStart = parent.isLoop && output.index > 0;
      if (isLoopStart && this.loops.has(parent) && this.loops.get(parent).hasStarted) return false;

      if (this.running.has(parent)) return true;
      if (this.pending.has(parent) && !(ownBody && ownBody.has(parent))) return true;

      return search(isLoopStart ? parent.inputs.slice(0, LOOP_END) : parent.inputs);
    });

    return search(node.inputs);
  }
}
