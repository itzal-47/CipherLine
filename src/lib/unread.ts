export interface UnreadCountRow {
  room_id: string;
  unread_count: number;
  marked_unread: boolean;
}

export interface RoomUnreadState {
  roomId: string;
  unreadCount: number;
  markedUnread: boolean;
}

export function formatUnreadCount(count: number): string {
  return count > 99 ? '99+' : String(Math.max(0, count));
}

export function getUnreadMenuLabel(unreadCount: number, markedUnread: boolean): 'Marcar como lida' | 'Marcar como não lida' {
  return unreadCount > 0 || markedUnread ? 'Marcar como lida' : 'Marcar como não lida';
}

export function mergeUnreadCounts<T extends RoomUnreadState>(rooms: T[], rows: UnreadCountRow[]): T[] {
  const counts = new Map(rows.map((row) => [row.room_id, row]));
  return rooms.map((room) => {
    const count = counts.get(room.roomId);
    if (!count) return room;
    return {
      ...room,
      unreadCount: Math.max(0, Number(count.unread_count) || 0),
      markedUnread: Boolean(count.marked_unread),
    };
  });
}
