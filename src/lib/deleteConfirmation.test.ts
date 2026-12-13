import { describe, expect, it } from 'vitest';
import { matchesDeleteConfirmation } from './deleteConfirmation';

describe('matchesDeleteConfirmation', () => {
  it('matches ELIMINAR without case or surrounding whitespace sensitivity', () => {
    expect(matchesDeleteConfirmation('ELIMINAR')).toBe(true);
    expect(matchesDeleteConfirmation('  eLiMiNaR  ')).toBe(true);
  });

  it('rejects other values', () => {
    expect(matchesDeleteConfirmation('ELIMINAR AGORA')).toBe(false);
    expect(matchesDeleteConfirmation('')).toBe(false);
  });
});
