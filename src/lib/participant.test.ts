import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('./supabase', () => ({ supabase: { rpc } }));

import { verifyParticipant } from './participant';

describe('verifyParticipant', () => {
  beforeEach(() => rpc.mockReset());

  it('lança quando o RPC devolve erro', async () => {
    const error = new Error('Falha de rede');
    rpc.mockResolvedValue({ data: null, error });
    await expect(verifyParticipant('participant-id', 'secret')).rejects.toBe(error);
  });

  it('devolve false quando o servidor responde false', async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(verifyParticipant('participant-id', 'secret')).resolves.toBe(false);
  });

  it('devolve true quando o servidor responde true', async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    await expect(verifyParticipant('participant-id', 'secret')).resolves.toBe(true);
  });
});
