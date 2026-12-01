// Catalogue of the content blocks that can be placed on a page's layout grid.
// Shared by the renderer (defaults) and the editor (palette, default sizes, settings panel).
//
// Sizes are in grid cells: [columns, rows] on a 12 × 24 grid.

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, String(from + i)]);

export const BLOCK_KINDS = {
  checklist: {
    label: 'Checklist', hint: 'Rows with tick boxes',
    size: [5, 12], min: [2, 3],
    defaults: { title: 'TASKS', rowHeight: 22 },
    settings: [{ key: 'rowHeight', label: 'Row spacing', type: 'select', options: [[18, 'Tight'], [22, 'Regular'], [26, 'Roomy'], [30, 'Spacious']] }]
  },
  schedule: {
    label: 'Schedule', hint: 'Timed rows for your planner hours',
    size: [7, 24], min: [3, 6],
    defaults: { title: 'SCHEDULE', halfLines: true },
    settings: [{ key: 'halfLines', label: 'Dashed half-way lines', type: 'checkbox' }]
  },
  lined: {
    label: 'Lined notes', hint: 'Writing lines',
    size: [6, 8], min: [2, 3],
    defaults: { title: 'NOTES', spacing: 24 },
    settings: [{ key: 'spacing', label: 'Line spacing', type: 'select', options: [[18, 'Narrow'], [24, 'Regular'], [30, 'Wide']] }]
  },
  dotGrid: {
    label: 'Dot grid', hint: 'Dots for sketching or bullet journaling',
    size: [6, 8], min: [2, 3],
    defaults: { title: '', spacing: 14 },
    settings: [{ key: 'spacing', label: 'Dot spacing', type: 'select', options: [[10, 'Fine'], [14, 'Regular'], [18, 'Wide']] }]
  },
  box: {
    label: 'Box', hint: 'An open box with a label',
    size: [5, 5], min: [2, 2],
    defaults: { title: 'REMINDERS' },
    settings: []
  },
  numbered: {
    label: 'Numbered list', hint: 'A short numbered list, like top priorities',
    size: [5, 5], min: [2, 2],
    defaults: { title: 'TOP PRIORITIES', count: 3 },
    settings: [{ key: 'count', label: 'Items', type: 'select', options: range(1, 10) }]
  },
  tracker: {
    label: 'Tracker', hint: 'Shapes to fill in, like glasses of water',
    size: [5, 3], min: [2, 2],
    defaults: { title: 'WATER', count: 8, shape: 'circle', lineColor: 'ink' },
    settings: [
      { key: 'count', label: 'How many', type: 'select', options: range(3, 12) },
      { key: 'shape', label: 'Shape', type: 'select', options: [['circle', 'Circles'], ['square', 'Squares']] }
    ]
  },
  labelled: {
    label: 'Labelled lines', hint: 'A line for each label, like meals',
    size: [5, 6], min: [2, 3],
    defaults: { title: 'MEALS', labels: 'BREAKFAST, LUNCH, DINNER, SNACKS' },
    settings: [{ key: 'labels', label: 'Labels (comma-separated)', type: 'text' }]
  }
};

/** Settings every block has, shown above its type-specific ones. */
export const COMMON_SETTINGS = [
  { key: 'title', label: 'Title', type: 'text', hint: 'Leave empty for no title.' },
  { key: 'titleColor', label: 'Title colour', type: 'color' },
  { key: 'lineColor', label: 'Line colour', type: 'color' }
];

export const COMMON_DEFAULTS = { titleColor: 'ink', lineColor: 'rule' };

/** A block's settings with defaults filled in for anything not set. */
export function blockSettings(block) {
  const kind = BLOCK_KINDS[block.kind];
  return { ...COMMON_DEFAULTS, ...(kind ? kind.defaults : {}), ...block };
}
