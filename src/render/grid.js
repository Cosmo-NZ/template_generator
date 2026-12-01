// Geometry of a layout grid: which page area each block occupies.
// Shared by the renderer and the editor so what you arrange is exactly what gets drawn.
//
// A grid has `columns` × `rows` cells across its frame, with `gap` points between columns and
// `rowGap` points between rows. Rows are proportional to the frame's height, so the same layout
// fills a taller page shape automatically.

/** Distance in points from the start of one column (row) to the start of the next. */
export function gridPitch(frame, grid) {
  return {
    col: (frame.w + grid.gap) / grid.columns,
    row: (frame.h + grid.rowGap) / grid.rows
  };
}

/**
 * Page area of a block. With `mirrored` (left-handed), columns are counted from the right.
 * @returns {{x:number, y:number, w:number, h:number}}
 */
export function blockFrame(frame, grid, block, mirrored = false) {
  const p = gridPitch(frame, grid);
  const col = mirrored ? grid.columns - block.col - block.colSpan : block.col;
  return {
    x: frame.x + col * p.col,
    y: frame.y + block.row * p.row,
    w: block.colSpan * p.col - grid.gap,
    h: block.rowSpan * p.row - grid.rowGap
  };
}
