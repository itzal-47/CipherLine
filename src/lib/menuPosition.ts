export interface MenuPositionInput {
  anchor: Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom'>;
  menu: Pick<DOMRect, 'width' | 'height'>;
  viewport: { width: number; height: number };
  margin?: number;
  gap?: number;
  align?: 'left' | 'right';
}

export interface MenuPosition {
  top: number;
  left: number;
  placement: 'below' | 'above';
}

export function computeMenuPosition({
  anchor,
  menu,
  viewport,
  margin = 12,
  gap = 8,
  align = 'left',
}: MenuPositionInput): MenuPosition {
  const maxLeft = Math.max(margin, viewport.width - margin - menu.width);
  const alignedLeft = align === 'right' ? anchor.right - menu.width : anchor.left;
  const left = Math.min(maxLeft, Math.max(margin, alignedLeft));
  const belowTop = anchor.bottom + gap;
  const aboveTop = anchor.top - gap - menu.height;
  const fitsBelow = belowTop + menu.height <= viewport.height - margin;
  const fitsAbove = aboveTop >= margin;
  const spaceBelow = viewport.height - margin - belowTop;
  const spaceAbove = anchor.top - gap - margin;
  const placement = fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove) ? 'below' : 'above';
  const preferredTop = placement === 'below' ? belowTop : aboveTop;
  const maxTop = Math.max(margin, viewport.height - margin - menu.height);

  return {
    top: Math.min(maxTop, Math.max(margin, preferredTop)),
    left,
    placement,
  };
}
