// The layout grid widget and the content blocks it holds.
//
// A `grid` element divides its frame into cells (see render/grid.js) and draws each block in
// its area. Blocks are described in core/blocks.js; this file draws them.

import { blockSettings } from '../../core/blocks.js';
import { blockFrame } from '../grid.js';
import { colorOf, drawText } from '../draw.js';
import { rect } from './basic.js';
import { taskList, schedule, ruledLines } from './content.js';

// Title placement within a block, measured from the block's top edge (matches the original
// Daily Plan headings: label baseline 6 pt down, rule 5 pt below that, content 9 pt below the rule).
const TITLE_BASELINE = 6, RULE_Y = 11, CONTENT_Y = 20, LABEL_ONLY_CONTENT_Y = 12;

/**
 * Draw the block's title, if it has one. `style` is 'heading' (label with a rule under it) or
 * 'label' (label only). Returns the y where the block's content starts.
 */
function drawTitle(env, b, f, style = 'heading') {
  if (!b.title) return f.y;
  drawText(env, b.title, f.x, f.y + TITLE_BASELINE, 9, { color: b.titleColor, charSpace: 1.8 });
  if (style === 'label') return f.y + LABEL_ONLY_CONTENT_Y;
  const { doc } = env;
  doc.setDrawColor(colorOf(env, b.titleColor));
  doc.setLineWidth(0.9);
  doc.line(f.x, f.y + RULE_Y, f.x + f.w, f.y + RULE_Y);
  return f.y + CONTENT_Y;
}

/** Where writing lines start: right on the title rule when there is one, so spacing runs from it. */
const linesTop = (b, f) => (b.title ? f.y + RULE_Y : f.y);

const BLOCKS = {
  checklist(env, page, b, f) {
    const top = drawTitle(env, b, f);
    taskList(env, page, { rowHeight: b.rowHeight, lineColor: b.lineColor }, { x: f.x, y: top, w: f.w, bottomY: f.y + f.h });
  },

  schedule(env, page, b, f) {
    const top = drawTitle(env, b, f);
    schedule(env, page, { halfLines: b.halfLines, lineColor: b.lineColor }, { x: f.x, y: top, w: f.w, bottomY: f.y + f.h });
  },

  lined(env, page, b, f) {
    drawTitle(env, b, f);
    ruledLines(env, page, { spacing: b.spacing, color: b.lineColor }, { x: f.x, y: linesTop(b, f), w: f.w, bottomY: f.y + f.h });
  },

  dotGrid(env, page, b, f) {
    const top = drawTitle(env, b, f);
    const { doc } = env;
    const s = b.spacing, d = 0.9;                       // dot size in points
    const cols = Math.floor(f.w / s) + 1, rows = Math.floor((f.y + f.h - top) / s);
    const x0 = f.x + (f.w - (cols - 1) * s) / 2;          // centre the dots across the block
    doc.setFillColor(colorOf(env, b.lineColor));
    for (let r = 1; r <= rows; r++) {
      for (let c = 0; c < cols; c++) doc.rect(x0 + c * s - d / 2, top + r * s - d / 2, d, d, 'F');
    }
  },

  box(env, page, b, f) {
    const top = drawTitle(env, b, f, 'label');
    rect(env, page, { stroke: b.lineColor, lineWidth: 0.7 }, { x: f.x, y: top, w: f.w, h: f.y + f.h - top });
  },

  numbered(env, page, b, f) {
    const top = drawTitle(env, b, f);
    const { doc } = env;
    const step = 22, bottom = f.y + f.h;
    for (let i = 0; i < b.count; i++) {
      const y = top + (i + 1) * step;
      if (y > bottom) break;
      drawText(env, String(i + 1), f.x + 1, y - 5, 9, { color: b.titleColor, charSpace: 1 });
      doc.setDrawColor(colorOf(env, b.lineColor));
      doc.setLineWidth(0.6);
      doc.line(f.x + 15, y, f.x + f.w, y);
    }
  },

  tracker(env, page, b, f) {
    const top = drawTitle(env, b, f);
    const { doc } = env;
    const n = b.count, gap = 6;
    const size = Math.max(4, Math.min(16, (f.w - (n - 1) * gap) / n, f.y + f.h - top - 8));
    doc.setDrawColor(colorOf(env, b.lineColor));
    doc.setLineWidth(0.7);
    for (let i = 0; i < n; i++) {
      const x = f.x + i * (size + gap), y = top + 4;
      if (b.shape === 'square') doc.roundedRect(x, y, size, size, 2, 2);
      else doc.circle(x + size / 2, y + size / 2, size / 2);
    }
  },

  labelled(env, page, b, f) {
    const top = drawTitle(env, b, f);
    const { doc } = env;
    const labels = String(b.labels).split(',').map(s => s.trim()).filter(Boolean);
    if (!labels.length) return;
    const rowH = (f.y + f.h - top) / labels.length;
    labels.forEach((label, i) => {
      const y = top + (i + 1) * rowH - 3;
      drawText(env, label, f.x, y - 3, 7, { color: 'muted', charSpace: 1.2 });
      const labelW = doc.getTextWidth(label) + 1.2 * Math.max(0, label.length - 1);
      doc.setDrawColor(colorOf(env, b.lineColor));
      doc.setLineWidth(0.6);
      doc.line(Math.min(f.x + labelW + 8, f.x + f.w), y, f.x + f.w, y);
    });
  }
};

export const BLOCK_RENDERERS = BLOCKS;

/**
 * Layout grid holding content blocks.
 * Props: columns, rows, gap, rowGap, blocks: [{ kind, col, row, colSpan, rowSpan, ...settings }].
 * With `mirror: true`, left-handed users get the columns mirrored; each block's content isn't.
 */
export function grid(env, page, el, f) {
  for (const block of el.blocks || []) {
    const draw = BLOCKS[block.kind];
    if (!draw) throw new Error(`Unknown block type "${block.kind}" in the "${page.type}" page's grid.`);
    draw(env, page, blockSettings(block), blockFrame(f, el, block, f.mirrored));
  }
}
