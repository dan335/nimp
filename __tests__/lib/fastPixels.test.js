/**
 * @jest-environment node
 */
// The fast versions must give the same pixels as Jimp

import { Jimp } from 'jimp';
import { blur, gaussianBlur } from '../../lib/blur.js';
import composite from '../../lib/composite.js';
import { convolve, greyscale } from '../../lib/pixelOps.js';
import { forEachRegion, getNearestPoints } from '../../lib/nearestPoints.js';


function createImage(width, height, seed, isTransparent) {
  const image = new Jimp({ width, height });
  let random = seed;
  image.bitmap.data.forEach((_, i, data) => {
    random = random * 48271 % 2147483647;
    data[i] = i % 4 === 3 && !isTransparent ? 255 : random % 256;
  });
  return image;
}


function maxDifference(a, b) {
  expect(b.bitmap.width).toBe(a.bitmap.width);
  expect(b.bitmap.data.length).toBe(a.bitmap.data.length);
  let max = 0;
  a.bitmap.data.forEach((value, i) => {
    max = Math.max(max, Math.abs(value - b.bitmap.data[i]));
  });
  return max;
}


const images = [
  ['opaque', createImage(31, 22, 1, false)],
  ['transparent', createImage(23, 34, 2, true)],
  ['1 x 1', createImage(1, 1, 3, false)]
];


describe.each(images)('%s image', (name, image) => {
  test.each([1, 2, 7, 60])('blur %i', radius => {
    expect(maxDifference(image.clone().blur(radius), blur(image.clone(), radius))).toBe(0);
  });

  test.each([1, 4, 5, 20])('gaussian blur %i', radius => {
    const expected = image.clone().gaussian(radius);
    expect(maxDifference(expected, gaussianBlur(image.clone(), radius))).toBeLessThanOrEqual(2);
  });

  test.each([
    [[[0, -1.5, 0], [-1.5, 7, -1.5], [0, -1.5, 0]]],
    [[[0.2, 0.1, 0, 0, 0.3], [0, 0, 1, 0, 0], [0, 0, 0, -0.4, 0], [0, 0, 0, 0, 0], [0.1, 0, 0, 0, 0]]]
  ])('convolution %#', kernel => {
    expect(maxDifference(image.clone().convolution(kernel), convolve(image.clone(), kernel))).toBe(0);
  });

  test('greyscale', () => {
    expect(maxDifference(image.clone().greyscale(), greyscale(image.clone()))).toBe(0);
  });

  describe.each([
    'srcOver', 'dstOver', 'multiply', 'screen', 'overlay',
    'darken', 'lighten', 'hardLight', 'difference', 'exclusion', 'add'
  ])('blend mode %s', mode => {
    test.each([
      [0, 0, 1, 1],
      [-5, 7, 0.4, 1],
      [6.5, -3, 0.7, 0.3]
    ])('at %d, %d with opacity %d and %d', (x, y, opacitySource, opacityDest) => {
      const options = { mode, opacitySource, opacityDest };
      images.forEach(([, source]) => {
        const expected = image.clone().composite(source, x, y, options);
        expect(maxDifference(expected, composite(image.clone(), source, x, y, options))).toBe(0);
      });
    });
  });
});


test('finds the nearest points', () => {
  // on whole pixels, so that some are at the same distance
  const xs = [], ys = [];
  for (let i = 0; i < 60; i++) {
    xs.push(i * 37 % 71);
    ys.push(i * 53 % 47);
  }
  const width = 71, height = 47;
  const nearest = getNearestPoints(xs, ys, width, height);
  const seen = new Uint8Array(width * height);
  const wrong = [];

  forEachRegion(xs, ys, width, height, 2, (x0, y0, x1, y1, candidates, count) => {
    const found = Array.from(candidates.subarray(0, count));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const sorted = xs
          .map((_, i) => ({ i, distance: (x - xs[i]) ** 2 + (y - ys[i]) ** 2 }))
          .sort((a, b) => a.distance - b.distance || a.i - b.i);
        if (nearest[y * width + x] !== sorted[0].i || !found.includes(sorted[0].i) || !found.includes(sorted[1].i)) {
          wrong.push([x, y]);
        }
        seen[y * width + x]++;
      }
    }
  });

  expect(wrong).toEqual([]);
  // every pixel exactly once
  expect(seen.every(count => count === 1)).toBe(true);
});
