import { test } from 'node:test';
import assert from 'node:assert/strict';

import { classifyColour, nameColour, neutralChroma } from '../site/js/naming.js';
import { PALETTE } from '../site/js/palette.js';
import { CONFIG } from '../site/js/config.js';

const LEVELS = [1, 2, 3];
const NEUTRAL_NAMES = ['White', 'Black', 'Grey', 'Light grey', 'Dark grey', 'Charcoal', 'Ivory'];
const rgb = ([r, g, b]) => ({ r, g, b });

test('slightly tinted greys are Grey, Black or White', () => {
  const tinted = [
    [128, 128, 140], // bluish mid grey
    [140, 132, 124], // warm mid grey
    [60, 66, 60], // greenish dark grey
    [30, 26, 34], // purplish near-black
    [250, 245, 235], // warm white
    [240, 240, 235],
  ];
  for (const colour of tinted) {
    const result = classifyColour(rgb(colour), 1);
    assert.equal(result.neutral, true, `${colour} should be neutral`);
    assert.ok(['Grey', 'Black', 'White'].includes(result.name), `${colour} gave ${result.name}`);
  }
});

test('very dark navy is Blue and very dark green is Green', () => {
  for (const [colour, expected] of [
    [[10, 15, 50], 'Blue'], // was Black before T-019
    [[16, 16, 32], 'Blue'], // low chroma; chromatic by the relative channel rule
    [[10, 45, 20], 'Green'], // was Black before T-019
  ]) {
    const result = classifyColour(rgb(colour), 1);
    assert.equal(result.neutral, false, `${colour} should be chromatic`);
    assert.equal(result.name, expected, `${colour}`);
  }
});

test('a near-black whose channel differences are inside the noise floor is Black', () => {
  // Linear spread 0.004 < noiseFloor, with noise missing or reading zero.
  for (const options of [undefined, {}, { noise: [0, 0, 0] }, { noise: { r: 0, g: 0, b: 0 } }]) {
    const result = classifyColour({ r: 12, g: 4, b: 16 }, 1, options);
    assert.equal(result.neutral, true);
    assert.equal(result.name, 'Black');
  }
  // The same channel ratios, brighter, are well above the floor.
  assert.equal(classifyColour({ r: 48, g: 16, b: 64 }).neutral, false);
});

test('reported noise widens the floor, for near-black and for mid grey', () => {
  // Chromatic without noise, neutral when the differences are within the noise.
  const dark = { r: 20, g: 10, b: 30 };
  assert.equal(classifyColour(dark).neutral, false);
  assert.equal(nameColour(dark, 1, { noise: [0.002, 0.002, 0.002] }), 'Black');
  assert.equal(nameColour(dark, 1, { noise: { r: 0.002, g: 0.002, b: 0.002 } }), 'Black');

  const grey = { r: 112, g: 128, b: 146 };
  assert.equal(classifyColour(grey).neutral, false);
  const noisy = classifyColour(grey, 1, { noise: [0.03, 0.03, 0.03] });
  assert.equal(noisy.neutral, true);
  assert.equal(noisy.name, 'Grey');
});

test('large reported noise does not make a strongly coloured reading neutral', () => {
  const strong = [
    [[35, 176, 7], 'Green'], // was Grey with a moving test camera
    [[200, 20, 30], 'Red'],
    [[20, 40, 200], 'Blue'],
  ];
  for (const [colour, expected] of strong) {
    for (const sigma of [0.2, 1]) {
      const result = classifyColour(rgb(colour), 1, { noise: [sigma, sigma, sigma] });
      assert.equal(result.neutral, false, `${colour} with noise ${sigma}`);
      assert.equal(result.name, expected, `${colour} with noise ${sigma}`);
    }
  }
});

test('a mid grey with differences inside the noise floor stays Grey', () => {
  const cases = [
    [[128, 129, 128], undefined], // linear spread 0.004 < noiseFloor
    [[127, 128, 128], { noise: [0, 0, 0] }],
    [[125, 128, 131], { noise: [0.005, 0.005, 0.005] }], // spread 0.022, inside the noise
  ];
  for (const level of LEVELS) {
    for (const [colour, options] of cases) {
      const result = classifyColour(rgb(colour), level, options);
      assert.equal(result.neutral, true, `${colour} at level ${level}`);
      assert.equal(result.name, 'Grey', `${colour} at level ${level}`);
    }
  }
});

test('pale but clear colours keep a colour name at every shade level', () => {
  const pale = [
    [[250, 215, 220], 'Pink'],
    [[255, 192, 203], 'Pink'], // CSS pink
    [[180, 215, 235], 'Blue'],
    [[173, 216, 230], 'Blue'], // CSS lightblue
  ];
  for (const [colour, basic] of pale) {
    assert.equal(nameColour(rgb(colour), 1), basic, `${colour} at level 1`);
    for (const level of LEVELS) {
      const result = classifyColour(rgb(colour), level);
      assert.equal(result.neutral, false, `${colour} at level ${level}`);
      assert.ok(!NEUTRAL_NAMES.includes(result.name), `${colour} at level ${level} gave ${result.name}`);
    }
  }
});

// Names per hue family, for checks at shade levels 2 and 3.
const FAMILY = {
  Pink: ['Pink', 'Salmon', 'Coral', 'Magenta'],
  Blue: ['Blue', 'Sky blue', 'Royal blue', 'Navy', 'Turquoise', 'Teal', 'Cyan'],
  Yellow: ['Yellow', 'Gold', 'Mustard', 'Amber'],
  Green: ['Green', 'Mint', 'Lime', 'Emerald', 'Dark green', 'Forest green'],
  Purple: ['Purple', 'Lavender', 'Lilac', 'Violet', 'Plum', 'Indigo'],
};

test('pale tints keep their own hue: basic name at level 1, same family above', () => {
  // Before the Material "100" references, (210,240,210) and (225,215,245) were Blue.
  const pale = [
    [[210, 240, 210], 'Green'], // pale green
    [[225, 215, 245], 'Purple'], // pale lilac
    [[255, 249, 196], 'Yellow'], // pale yellow (Material yellow 100)
    [[255, 250, 205], 'Yellow'], // CSS lemonchiffon
    [[250, 215, 220], 'Pink'],
    [[173, 216, 230], 'Blue'], // CSS lightblue
    [[180, 215, 235], 'Blue'],
  ];
  for (const [colour, basic] of pale) {
    assert.equal(nameColour(rgb(colour), 1), basic, `${colour} at level 1`);
    for (const level of [2, 3]) {
      const name = nameColour(rgb(colour), level);
      assert.ok(FAMILY[basic].includes(name), `${colour} at level ${level} gave ${name}`);
    }
  }
});

test('every reference keeps its own name, with a runner-up and a positive margin', () => {
  for (const level of LEVELS) {
    for (const { name, refs } of PALETTE[level]) {
      for (const point of refs) {
        const result = classifyColour(point, level);
        assert.equal(result.name, name, `${name} at level ${level}`);
        assert.notEqual(result.runnerUp, name);
        assert.ok(result.margin > 0, `${name} margin at level ${level}`);
      }
    }
  }
});

test('classifyColour reports the runner-up and margin', () => {
  const white = classifyColour({ r: 255, g: 255, b: 255 });
  assert.deepEqual(Object.keys(white).sort(), ['cutoffMargin', 'margin', 'name', 'neutral', 'runnerUp']);
  assert.equal(white.name, 'White');
  assert.equal(white.runnerUp, 'Grey');
  assert.equal(white.neutral, true);
  assert.ok(white.margin > 0.1);

  // A colour between two references has a small margin.
  const between = classifyColour({ r: 255, g: 200, b: 0 }); // between yellow and orange
  assert.ok(['Yellow', 'Orange'].includes(between.name));
  assert.ok(['Yellow', 'Orange'].includes(between.runnerUp));
  assert.ok(between.margin < white.margin);
});

test('the neutral chroma threshold depends on lightness and has an absolute noise floor', () => {
  const { neutralChroma: points, noiseFloor } = CONFIG.classify;
  assert.ok(noiseFloor > 0);
  assert.equal(neutralChroma(0), points[0][1]);
  assert.equal(neutralChroma(1), points[points.length - 1][1]);
  assert.ok(neutralChroma(0.6) < neutralChroma(0.2));
  assert.ok(neutralChroma(0.6) < neutralChroma(1));
});
