import { describe, expect, it } from 'vitest';
import { computeMenuPosition } from './menuPosition';

const menu = { width: 236, height: 200 };
const viewport = { width: 390, height: 844 };

describe('computeMenuPosition', () => {
  it('places the menu below when there is room', () => {
    expect(computeMenuPosition({
      anchor: { top: 200, left: 40, right: 300, bottom: 260 },
      menu,
      viewport,
    })).toEqual({ top: 268, left: 40, placement: 'below' });
  });

  it('places the menu above when it does not fit below', () => {
    expect(computeMenuPosition({
      anchor: { top: 700, left: 40, right: 300, bottom: 760 },
      menu,
      viewport,
    })).toEqual({ top: 492, left: 40, placement: 'above' });
  });

  it('aligns to the selected edge and clamps both horizontal edges', () => {
    const leftEdge = computeMenuPosition({
      anchor: { top: 100, left: 0, right: 120, bottom: 150 },
      menu,
      viewport,
    });
    const rightEdge = computeMenuPosition({
      anchor: { top: 100, left: 270, right: 390, bottom: 150 },
      menu,
      viewport,
      align: 'right',
    });

    expect(leftEdge.left).toBe(12);
    expect(rightEdge.left).toBe(142);
  });

  it('keeps the menu inside a very short viewport', () => {
    expect(computeMenuPosition({
      anchor: { top: 150, left: 20, right: 200, bottom: 200 },
      menu: { width: 236, height: 420 },
      viewport: { width: 360, height: 360 },
    })).toEqual({ top: 12, left: 20, placement: 'below' });
  });
});
