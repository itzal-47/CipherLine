const ROOM_EXPIRY_GRACE_MS = 24 * 60 * 60 * 1000;

export function shouldShowRoom(
  expiresAt: string | null,
  isPermanent: boolean,
  now: number | Date = Date.now(),
): boolean {
  if (isPermanent || !expiresAt) return true;

  const expiryTime = new Date(expiresAt).getTime();
  if (!Number.isFinite(expiryTime)) return true;

  const nowTime = now instanceof Date ? now.getTime() : now;
  return expiryTime + ROOM_EXPIRY_GRACE_MS >= nowTime;
}
