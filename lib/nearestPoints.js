// Finding the points nearest to every pixel, without comparing every pixel
// with every point.


// Splits an image in rectangles and calls
//   onRegion(x0, y0, x1, y1, candidates, count)
// for each one. x1 and y1 are not included. The first `count` numbers in
// candidates are the indexes, in order, of all points that can be one of the
// `nearest` closest points of a pixel in the rectangle.
// xs and ys are the points. Pixel x is at x * step.
export function forEachRegion(xs, ys, width, height, nearest, onRegion, step = 1) {
  const all = Int32Array.from(xs, (_, i) => i);
  const buffers = [];
  const farthest = new Float64Array(nearest);

  const split = (x0, y0, x1, y1, parents, parentCount, depth) => {
    if (!buffers[depth]) {
      buffers[depth] = [new Int32Array(xs.length), new Float64Array(xs.length)];
    }
    const [candidates, closest] = buffers[depth];

    const left = x0 * step, right = (x1 - 1) * step;
    const top = y0 * step, bottom = (y1 - 1) * step;

    // every pixel here has `nearest` points at most this far away
    farthest.fill(Infinity);
    for (let i = 0; i < parentCount; i++) {
      const x = xs[parents[i]], y = ys[parents[i]];
      const minX = x < left ? left - x : x > right ? x - right : 0;
      const minY = y < top ? top - y : y > bottom ? y - bottom : 0;
      closest[i] = minX * minX + minY * minY;

      const maxX = Math.max(Math.abs(x - left), Math.abs(x - right));
      const maxY = Math.max(Math.abs(y - top), Math.abs(y - bottom));
      let distance = maxX * maxX + maxY * maxY;
      for (let k = 0; k < nearest; k++) {
        if (distance < farthest[k]) {
          const previous = farthest[k];
          farthest[k] = distance;
          distance = previous;
        }
      }
    }

    // a bit more, for rounding errors
    const limit = farthest[nearest - 1] * (1 + 1e-9) + 1e-12;
    let count = 0;
    for (let i = 0; i < parentCount; i++) {
      if (closest[i] <= limit) {
        candidates[count++] = parents[i];
      }
    }

    const w = x1 - x0;
    const h = y1 - y0;
    if (count <= nearest || (w <= 8 && h <= 8)) {
      onRegion(x0, y0, x1, y1, candidates, count);
    } else if (w > h) {
      const middle = x0 + (w >> 1);
      split(x0, y0, middle, y1, candidates, count, depth + 1);
      split(middle, y0, x1, y1, candidates, count, depth + 1);
    } else {
      const middle = y0 + (h >> 1);
      split(x0, y0, x1, middle, candidates, count, depth + 1);
      split(x0, middle, x1, y1, candidates, count, depth + 1);
    }
  };

  split(0, 0, width, height, all, all.length, 0);
}


// Index of the nearest point for every pixel. The first one if there are more.
export function getNearestPoints(xs, ys, width, height) {
  const result = new Int32Array(width * height);

  forEachRegion(xs, ys, width, height, 1, (x0, y0, x1, y1, candidates, count) => {
    for (let y = y0; y < y1; y++) {
      if (count === 1) {
        result.fill(candidates[0], y * width + x0, y * width + x1);
        continue;
      }
      for (let x = x0; x < x1; x++) {
        let smallest = Infinity;
        let nearest = 0;
        for (let i = 0; i < count; i++) {
          const dx = x - xs[candidates[i]];
          const dy = y - ys[candidates[i]];
          const distance = dx * dx + dy * dy;
          if (distance < smallest) {
            smallest = distance;
            nearest = candidates[i];
          }
        }
        result[y * width + x] = nearest;
      }
    }
  });

  return result;
}
