import { supabase } from './supabase';

export interface MediaCredentials { participantId: string; secret: string }
const BUCKET = 'cipherline-media';

export function isRoomMediaPath(path: string): boolean {
  return /^(audio|images|rooms)\//.test(path);
}

export function isMediaAuthError(error: unknown): boolean {
  const e = error as { status?: number; message?: string; context?: { status?: number; body?: unknown } } | null;
  const body = typeof e?.context?.body === 'string' ? e.context.body : '';
  return e?.status === 401 || e?.context?.status === 401 || /UNAUTHORIZED|INVALID_SECRET|NOT_IN_ROOM/.test(`${e?.message ?? ''} ${body}`);
}

async function invoke(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('media-access', { body });
  if (error) throw error;
  return data as Record<string, unknown>;
}

function credentials(creds: MediaCredentials) {
  return { participantId: creds.participantId, participantSecret: creds.secret };
}

export async function getRoomMediaUrls(creds: MediaCredentials, paths: string[]): Promise<Record<string, string | null>> {
  if (!paths.length) return {};
  const result: Record<string, string | null> = {};
  for (let i = 0; i < paths.length; i += 50) {
    const batch = paths.slice(i, i + 50);
    const data = await invoke({ action: 'download', ...credentials(creds), paths: batch });
    Object.assign(result, data.urls as Record<string, string | null>);
  }
  return result;
}

export async function downloadRoomMedia(creds: MediaCredentials, path: string): Promise<Blob> {
  const url = (await getRoomMediaUrls(creds, [path]))[path];
  if (!url) throw new Error('O ficheiro da sala não está disponível.');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Falha ao descarregar ficheiro da sala (${response.status}).`);
  return response.blob();
}

export async function uploadRoomMedia(creds: MediaCredentials, path: string, blob: Blob, contentType: string): Promise<void> {
  const data = await invoke({ action: 'upload', ...credentials(creds), path });
  const { error } = await supabase.storage.from(BUCKET).uploadToSignedUrl(path, data.token as string, blob, { contentType, upsert: true });
  if (error) throw error;
}

export async function removeRoomMedia(creds: MediaCredentials, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 50) {
    await invoke({ action: 'remove', ...credentials(creds), paths: paths.slice(i, i + 50) });
  }
}
