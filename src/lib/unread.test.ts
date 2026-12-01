import { describe, expect, it } from 'vitest';
import { formatUnreadCount, getUnreadMenuLabel, mergeUnreadCounts } from './unread';

describe('formatUnreadCount', () => {
  it.each([[0, '0'], [1, '1'], [99, '99'], [100, '99+']] as const)(
    'formata %i como %s', (count, expected) => {
      expect(formatUnreadCount(count)).toBe(expected);
    },
  );
});

describe('getUnreadMenuLabel', () => {
  it('oferece marcar como lida quando há mensagens ou marcação manual', () => {
    expect(getUnreadMenuLabel(1, false)).toBe('Marcar como lida');
    expect(getUnreadMenuLabel(0, true)).toBe('Marcar como lida');
  });

  it('oferece marcar como não lida quando não há mensagens por ler', () => {
    expect(getUnreadMenuLabel(0, false)).toBe('Marcar como não lida');
  });
});

describe('mergeUnreadCounts', () => {
  it('actualiza as salas recebidas e preserva valores quando não há linha do servidor', () => {
    const rooms = [
      { roomId: 'a', unreadCount: 4, markedUnread: true, name: 'A' },
      { roomId: 'b', unreadCount: 2, markedUnread: false, name: 'B' },
    ];
    expect(mergeUnreadCounts(rooms, [{ room_id: 'a', unread_count: 100, marked_unread: false }])).toEqual([
      { roomId: 'a', unreadCount: 100, markedUnread: false, name: 'A' },
      rooms[1],
    ]);
  });
});
