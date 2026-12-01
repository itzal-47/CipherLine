import { describe, expect, it } from 'vitest';
import { shouldShowRoom } from './roomVisibility';

const NOW = new Date('2026-12-01T12:00:00.000Z');

describe('shouldShowRoom', () => {
  it('mantém salas sem expiração', () => {
    expect(shouldShowRoom(null, false, NOW)).toBe(true);
  });

  it('mantém salas permanentes', () => {
    expect(shouldShowRoom('2026-11-01T12:00:00.000Z', true, NOW)).toBe(true);
  });

  it('mantém salas expiradas há 1 hora', () => {
    expect(shouldShowRoom('2026-12-01T11:00:00.000Z', false, NOW)).toBe(true);
  });

  it('mantém salas expiradas há 23 horas', () => {
    expect(shouldShowRoom('2026-11-30T13:00:00.000Z', false, NOW)).toBe(true);
  });

  it('esconde salas expiradas há 25 horas', () => {
    expect(shouldShowRoom('2026-11-30T11:00:00.000Z', false, NOW)).toBe(false);
  });

  it('mantém salas cuja expiração ainda está no futuro', () => {
    expect(shouldShowRoom('2026-12-02T12:00:00.000Z', false, NOW)).toBe(true);
  });
});
