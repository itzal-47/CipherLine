const DELETE_CONFIRMATION_WORD = 'eliminar';

export function matchesDeleteConfirmation(value: string): boolean {
  return value.trim().toLowerCase() === DELETE_CONFIRMATION_WORD;
}
