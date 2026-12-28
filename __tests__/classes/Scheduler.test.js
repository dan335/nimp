import Scheduler from '../../classes/Scheduler.js';

// small stand-ins for the real nodes, which need a browser.
// values are strings that show how they were made

let scheduler, log;

function makeNode(name, numInputs, options = {}) {
  const node = {
    name, runs: 0, value: null, graph: { scheduler },
    canPass: true,
    passToChildren() {
      node.outputs[0].connections.forEach(input => pass(input, node.value));
    },
    onRunError() { node.value = null; node.passToChildren(); },
    execute() {
      node.runs++;
      log.push(name);
      const finish = () => {
        node.value = name + '(' + node.inputs.filter(i => i.parent).map(i => i.value).join(',') + ')' + (options.suffix ? options.suffix() : '');
        if (node.canPass) node.passToChildren();
      };
      if (options.throws) throw new Error('broken');
      if (options.delay != null) return new Promise(r => setTimeout(r, options.delay)).then(finish);
      finish();
    },
    ...options.extra
  };
  node.run = () => scheduler.requestSoon(node);
  node.inputs = Array.from({ length: numInputs }, (_, index) => ({ node, index, parent: null, value: null }));
  node.outputs = Array.from({ length: options.outputs || 1 }, (_, index) => ({ node, index, connections: [] }));
  return node;
}

function pass(input, value) {
  input.value = value;
  scheduler.request(input.node, input);
}

function makeLoop(name, numLoops) {
  const loop = makeNode(name, 3, { outputs: 3, extra: {
    isLoop: true,
    numLoops,
    canLoop() { return Boolean(loop.inputs[0].value && loop.outputs[2].connections.length && loop.inputs[2].parent); },
    getNumLoops() { return loop.numLoops; },
    onLoopStart() { log.push(name + ' start'); },
    startIteration(n) {
      if (n == 0) loop.inputs[2].value = null;
      const value = n == 0 ? loop.inputs[0].value : loop.inputs[2].value;
      loop.outputs[1].connections.forEach(input => pass(input, n));
      loop.outputs[2].connections.forEach(input => pass(input, value));
    },
    onLoopEnd() {
      loop.runs++;
      loop.value = loop.canLoop() ? loop.inputs[2].value : null;
      loop.passToChildren();
    }
  }});
  return loop;
}

function connect(from, output, to, input) {
  from.outputs[output].connections.push(to.inputs[input]);
  to.inputs[input].parent = from.outputs[output];
  scheduler.connectionMade(from.outputs[output], to.inputs[input]);
}

function load(nodes, callback) {
  scheduler.load(callback, () => nodes);
  return scheduler.whenIdle();
}

const clear = nodes => { log.length = 0; nodes.forEach(n => { n.runs = 0; }); };
const wait = ms => new Promise(r => setTimeout(r, ms));

beforeEach(() => {
  scheduler = new Scheduler();
  log = [];
});


describe.each([['sync', undefined], ['async', 1]])('Scheduler with %s nodes', (title, delay) => {
  test('runs each node once in a chain of doubly connected nodes', async () => {
    const nodes = Array.from({ length: 6 }, (_, i) => makeNode('n' + i, i ? 2 : 0, { delay }));
    await load(nodes, () => {
      for (let i = 1; i < 6; i++) { connect(nodes[i - 1], 0, nodes[i], 0); connect(nodes[i - 1], 0, nodes[i], 1); }
    });
    expect(nodes.map(n => n.runs)).toEqual([1, 1, 1, 1, 1, 1]);

    clear(nodes);
    nodes[0].run();
    await scheduler.whenIdle();
    expect(log).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5']);
  });

  test('waits for the longest path', async () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((n, i) => makeNode(n, i ? 2 : 0, { delay }));
    await load([d, c, b, a], () => {
      connect(a, 0, d, 0); connect(a, 0, b, 0); connect(b, 0, c, 0); connect(c, 0, d, 1);
    });
    expect(log).toEqual(['a', 'b', 'c', 'd']);
    expect(d.value).toBe('d(a(),c(b(a())))');
  });

  test('only runs what is below the change', async () => {
    const [a, b, c] = ['a', 'b', 'c'].map(n => makeNode(n, 1, { delay }));
    await load([a, b, c], () => { connect(a, 0, b, 0); connect(b, 0, c, 0); });
    clear([a, b, c]);
    b.run();
    await scheduler.whenIdle();
    expect(log).toEqual(['b', 'c']);
  });

  test('a node that does not pass anything does not run its children', async () => {
    const [a, b] = ['a', 'b'].map(n => makeNode(n, 1, { delay }));
    await load([a, b], () => connect(a, 0, b, 0));
    clear([a, b]);
    a.canPass = false;
    a.run();
    await scheduler.whenIdle();
    expect(log).toEqual(['a']);
  });

  test('a new connection only runs the connected node', async () => {
    const [a, b, c] = ['a', 'b', 'c'].map(n => makeNode(n, 1, { delay }));
    await load([a, b, c], () => connect(a, 0, b, 0));
    clear([a, b, c]);
    connect(a, 0, c, 0);
    await scheduler.whenIdle();
    expect(log).toEqual(['c']);
    expect(c.value).toBe('c(a())');
  });

  test('a loop runs its body once per iteration and its children once', async () => {
    const a = makeNode('a', 0, { delay }), loop = makeLoop('loop', 3), b = makeNode('b', 2, { delay }), c = makeNode('c', 1, { delay }), d = makeNode('d', 2, { delay });
    const nodes = [d, c, b, loop, a];
    await load(nodes, () => {
      connect(a, 0, loop, 0); connect(loop, 2, b, 0); connect(loop, 1, b, 1);
      connect(b, 0, c, 0); connect(c, 0, loop, 2);
      connect(loop, 0, d, 0); connect(c, 0, d, 1);   // d needs the result and the body
    });
    const result = 'c(b(c(b(c(b(a(),0)),1)),2))';
    expect(loop.value).toBe(result);
    expect(d.value).toBe(`d(${result},${result})`);
    expect(log).toEqual(['a', 'loop start', 'b', 'c', 'b', 'c', 'b', 'c', 'd']);

    // changing the body updates the loop
    clear(nodes);
    c.run();
    await scheduler.whenIdle();
    expect(b.runs).toBe(3);
    expect(d.runs).toBe(1);

    // number of loops
    clear(nodes);
    loop.numLoops = 1;
    loop.run();
    await scheduler.whenIdle();
    expect(log).toEqual(['loop start', 'b', 'c', 'd']);
  });

  test('loop inside a loop', async () => {
    const a = makeNode('a', 0, { delay }), outer = makeLoop('outer', 2), inner = makeLoop('inner', 2), b = makeNode('b', 1, { delay }), c = makeNode('c', 1, { delay });
    await load([a, outer, inner, b, c], () => {
      connect(a, 0, outer, 0); connect(outer, 2, inner, 0); connect(inner, 2, b, 0); connect(b, 0, inner, 2);
      connect(inner, 0, c, 0); connect(c, 0, outer, 2);
    });
    expect(outer.value).toBe('c(b(b(c(b(b(a()))))))');
    expect(b.runs).toBe(4);
  });
});


test('a node changed while running runs again and its children see the last result', async () => {
  let n = 0;
  const a = makeNode('a', 0, { delay: 15, suffix: () => String(++n) }), b = makeNode('b', 1);
  await load([a, b], () => connect(a, 0, b, 0));
  clear([a, b]);
  scheduler.request(a, null);
  await wait(5);
  scheduler.request(a, null);
  scheduler.request(a, null);
  await scheduler.whenIdle();
  expect(a.runs).toBe(2);
  expect(b.runs).toBe(1);
  expect(b.value).toBe('b(a()3)');
});

test('changing something outside a running loop restarts the loop', async () => {
  let v = 0;
  const a = makeNode('a', 0), p = makeNode('p', 0, { suffix: () => String(v) }), loop = makeLoop('loop', 3), b = makeNode('b', 2, { delay: 10 });
  await load([a, p, loop, b], () => {
    connect(a, 0, loop, 0); connect(loop, 2, b, 0); connect(p, 0, b, 1); connect(b, 0, loop, 2);
  });
  scheduler.request(loop, null);
  await wait(16);
  v = 1;
  scheduler.request(p, null);
  await scheduler.whenIdle();
  expect(loop.value).toBe('b(b(b(a(),p()1),p()1),p()1)');
});

test('a loop waits for slow nodes connected to its body', async () => {
  const a = makeNode('a', 0), slow = makeNode('slow', 0, { delay: 20 }), loop = makeLoop('loop', 2), b = makeNode('b', 2);
  await load([a, loop, b, slow], () => {
    connect(a, 0, loop, 0); connect(loop, 2, b, 0); connect(slow, 0, b, 1); connect(b, 0, loop, 2);
  });
  expect(log).toEqual(['a', 'slow', 'loop start', 'b', 'b']);
});

test('independent nodes run at the same time', async () => {
  const a = makeNode('a', 0), b = makeNode('b', 1, { delay: 5 }), c = makeNode('c', 1, { delay: 5 });
  scheduler.load(() => { connect(a, 0, b, 0); connect(a, 0, c, 0); }, () => [a, b, c]);
  expect(log).toEqual(['a', 'b', 'c']);
  await scheduler.whenIdle();
});

test('quick changes in a row run once', async () => {
  const a = makeNode('a', 0);
  a.run(); a.run(); a.run();
  await wait(100);
  expect(a.runs).toBe(1);
});

test('an error clears the node and does not block the others', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  const a = makeNode('a', 0, { throws: true }), b = makeNode('b', 1);
  await load([a, b], () => connect(a, 0, b, 0));
  expect(b.value).toBe('b()');
  expect(error).toHaveBeenCalledTimes(1);
  error.mockRestore();
});

test('a loop fed by its own result stops', async () => {
  const a = makeNode('a', 0), loop = makeLoop('loop', 2), b = makeNode('b', 2);
  await load([a, loop, b], () => {
    connect(a, 0, loop, 0); connect(loop, 2, b, 0); connect(loop, 0, b, 1); connect(b, 0, loop, 2);
  });
  expect(b.runs).toBeLessThan(5);
});

test('a deleted node does not run', async () => {
  const a = makeNode('a', 0);
  a.run();
  scheduler.remove(a);
  await wait(100);
  expect(a.runs).toBe(0);
});
