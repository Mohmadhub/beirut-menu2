import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHorizontalPillScrollLeft,
  resolveActiveSectionId,
} from './scrollSpy';

const STICKY_OFFSET = 122; // 64px header + ~58px category tabs

test('resolveActiveSectionId returns first section near the top of the page', () => {
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: 260 },
      { id: 'cat-2', top: 820 },
      { id: 'cat-3', top: 1400 },
    ],
    scrollY: 0,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-1');
});

test('resolveActiveSectionId keeps first section active while it is still below trigger line', () => {
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: 185 },
      { id: 'cat-2', top: 745 },
    ],
    scrollY: 75,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-1');
});

test('resolveActiveSectionId selects section 3 cleanly after fast scroll past section 2 without reverting', () => {
  // Section 3 aligned at scroll-margin-top (~136px), which is <= triggerLine (122 + 28 = 150px)
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: -1100 },
      { id: 'cat-2', top: -480 },
      { id: 'cat-3', top: 136 },
      { id: 'cat-4', top: 720 },
    ],
    scrollY: 1236,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-3');
});

test('resolveActiveSectionId selects section 2 during upward scroll when section 3 drops below trigger line', () => {
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: -600 },
      { id: 'cat-2', top: -120 },
      { id: 'cat-3', top: 195 },
      { id: 'cat-4', top: 800 },
    ],
    scrollY: 1170,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-2');
});

test('resolveActiveSectionId highlights final short section when scrolled to page bottom', () => {
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: -2100 },
      { id: 'cat-2', top: -1400 },
      { id: 'cat-3', top: -500 },
      { id: 'cat-4', top: 320 },
    ],
    scrollY: 2356,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-4');
});

test('resolveActiveSectionId keeps targeted section active if bottom is reached while last section sits low in viewport', () => {
  const id = resolveActiveSectionId({
    sections: [
      { id: 'cat-1', top: -1800 },
      { id: 'cat-2', top: -900 },
      { id: 'cat-3', top: 136 },
      { id: 'cat-4', top: 680 },
    ],
    scrollY: 2356,
    viewportHeight: 844,
    scrollHeight: 3200,
    stickyOffset: STICKY_OFFSET,
  });
  assert.equal(id, 'cat-3');
});

test('computeHorizontalPillScrollLeft computes RTL negative delta scrollLeft cleanly', () => {
  const target = computeHorizontalPillScrollLeft({
    containerScrollLeft: 0,
    containerLeft: 0,
    containerWidth: 390,
    containerScrollWidth: 720,
    pillLeft: 30,
    pillWidth: 80,
  });
  // Pill center = 70, Container center = 195 => deltaX = -125
  assert.equal(target, -125);
});

test('computeHorizontalPillScrollLeft returns null when pills fit without horizontal overflow', () => {
  const target = computeHorizontalPillScrollLeft({
    containerScrollLeft: 0,
    containerLeft: 0,
    containerWidth: 1000,
    containerScrollWidth: 720,
    pillLeft: 300,
    pillWidth: 80,
  });
  assert.equal(target, null);
});
