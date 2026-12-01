import { describe, expect, it } from 'vitest';
import { exceedsMoveTolerance } from './useLongPress';

describe('exceedsMoveTolerance', () => {
  it('aceita movimentos dentro da tolerância', () => {
    expect(exceedsMoveTolerance({ x: 0, y: 0 }, { x: 5, y: 0 }, 8)).toBe(false);
  });

  it('detecta movimentos fora da tolerância', () => {
    expect(exceedsMoveTolerance({ x: 0, y: 0 }, { x: 9, y: 0 }, 8)).toBe(true);
  });

  it('mede o movimento diagonal pela distância total', () => {
    expect(exceedsMoveTolerance({ x: 0, y: 0 }, { x: 6, y: 6 }, 8)).toBe(true);
  });
});
