import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const uploadToSignedUrl = vi.fn();
vi.mock('./supabase', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    storage: { from: () => ({ uploadToSignedUrl: (...args: unknown[]) => uploadToSignedUrl(...args) }) },
  },
}));

import { downloadRoomMedia, getRoomMediaUrls, isMediaAuthError, isRoomMediaPath, removeRoomMedia, uploadRoomMedia } from './mediaGateway';

const creds = { participantId: 'participant', secret: 'secret' };
const roomPath = `audio/room/${crypto.randomUUID()}.webm`;

describe('mediaGateway', () => {
  beforeEach(() => { invoke.mockReset(); uploadToSignedUrl.mockReset(); vi.stubGlobal('fetch', vi.fn()); });

  it('reconhece caminhos de sala e rejeita caminhos de conta', () => {
    expect(isRoomMediaPath(roomPath)).toBe(true);
    expect(isRoomMediaPath(`images/room/${crypto.randomUUID()}.enc`)).toBe(true);
    expect(isRoomMediaPath(`rooms/room/avatar-${crypto.randomUUID()}.jpg`)).toBe(true);
    expect(isRoomMediaPath('avatars/user.jpg')).toBe(false);
    expect(isRoomMediaPath('backgrounds/user/bg.jpg')).toBe(false);
  });

  it('descarrega o blob através do URL devolvido pela função', async () => {
    invoke.mockResolvedValue({ data: { urls: { [roomPath]: 'https://temporary.test/file' } }, error: null });
    const blob = new Blob(['media']);
    vi.mocked(fetch).mockResolvedValue({ ok: true, status: 200, blob: async () => blob } as Response);
    await expect(downloadRoomMedia(creds, roomPath)).resolves.toEqual(blob);
    expect(invoke.mock.calls[0][1]).toMatchObject({ body: { action: 'download', participantId: creds.participantId, participantSecret: creds.secret, paths: [roomPath] } });
  });

  it('usa o token de upload assinado', async () => {
    invoke.mockResolvedValue({ data: { path: roomPath, token: 'signed-token' }, error: null });
    uploadToSignedUrl.mockResolvedValue({ error: null });
    const blob = new Blob(['ciphertext']);
    await uploadRoomMedia(creds, roomPath, blob, 'application/octet-stream');
    expect(uploadToSignedUrl).toHaveBeenCalledWith(roomPath, 'signed-token', blob, { contentType: 'application/octet-stream', upsert: true });
  });

  it('remove em lotes de 50 caminhos', async () => {
    invoke.mockResolvedValue({ data: { removed: 50 }, error: null });
    const paths = Array.from({ length: 101 }, () => `images/room/${crypto.randomUUID()}.enc`);
    await removeRoomMedia(creds, paths);
    expect(invoke).toHaveBeenCalledTimes(3);
    expect(invoke.mock.calls.map((call) => (call[1] as { body: { paths: string[] } }).body.paths.length)).toEqual([50, 50, 1]);
  });

  it('identifica erros 401 de invoke como erros de autorização', async () => {
    invoke.mockResolvedValue({ data: null, error: { status: 401, message: 'Edge Function returned a non-2xx status code' } });
    await expect(getRoomMediaUrls(creds, [roomPath])).rejects.toMatchObject({ status: 401 });
    expect(isMediaAuthError({ context: { status: 401 } })).toBe(true);
  });

  it('não encaminha caminhos de conta para o gateway', async () => {
    expect(isRoomMediaPath('avatars/user.jpg')).toBe(false);
    expect(isRoomMediaPath('backgrounds/user/bg.jpg')).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });
});
