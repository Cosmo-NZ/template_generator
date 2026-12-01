// Colour themes. Templates refer to colours by role (ink, rule, highlight…), never by hex, so a
// theme is just a different value for each role and applies to any template or custom layout.
//
// Roles:
//   ink        main text, borders, checkboxes      paper     the page
//   muted      secondary text (times, labels)      faint     days outside the month
//   rule       writing lines and pale borders      highlight today, the current month tab
//   tab        inactive tabs, weekend shading      coverBg   cover background
//   accent     decorative accent (cover divider)
//
// Every theme keeps ink at 7:1 or more against the page, and muted text at 4.5:1 or more on the
// pale fills it sits on (checked by tests/themes.test.js). Navy is the original palette with its
// secondary text darkened from #6b7488 to #5f687f to meet that.

export const THEMES = {
  navy: {
    label: 'Navy', desc: 'The original look',
    colors: { ink: '#212a52', muted: '#5f687f', faint: '#b0b7c3', rule: '#c5cdd9', highlight: '#c7d9ee',
      tab: '#e8edf4', coverBg: '#e9eef5', accent: '#9fbedd', paper: '#ffffff' }
  },
  sage: {
    label: 'Sage', desc: 'Calm and natural',
    colors: { ink: '#2f4a3a', muted: '#5b6f61', faint: '#b5beb7', rule: '#c9d3cb', highlight: '#cfe0d2',
      tab: '#eaf0eb', coverBg: '#e8efe9', accent: '#9cbfa5', paper: '#ffffff' }
  },
  blush: {
    label: 'Blush', desc: 'Soft and warm',
    colors: { ink: '#5a2e3a', muted: '#826169', faint: '#c4b3b7', rule: '#dccbcf', highlight: '#f2d3d9',
      tab: '#f7ebed', coverBg: '#f6e9ec', accent: '#e0a9b5', paper: '#ffffff' }
  },
  lavender: {
    label: 'Lavender', desc: 'Gentle and creative',
    colors: { ink: '#3d2f63', muted: '#6b6582', faint: '#b9b5c6', rule: '#d0cbe0', highlight: '#ddd3f1',
      tab: '#efebf7', coverBg: '#eeeaf7', accent: '#b6a6e0', paper: '#ffffff' }
  },
  terracotta: {
    label: 'Terracotta', desc: 'Earthy and cosy',
    colors: { ink: '#5b3324', muted: '#7e6457', faint: '#c8b9b0', rule: '#ddd0c6', highlight: '#f3d6c6',
      tab: '#f6ede6', coverBg: '#f5ebe3', accent: '#e3a586', paper: '#ffffff' }
  },
  charcoal: {
    label: 'Charcoal', desc: 'Sharpest on black-and-white e-ink',
    colors: { ink: '#1f1f1f', muted: '#5c5c5c', faint: '#a8a8a8', rule: '#bdbdbd', highlight: '#d9d9d9',
      tab: '#ededed', coverBg: '#efefef', accent: '#8f8f8f', paper: '#ffffff' }
  }
};

export const DEFAULT_THEME = 'navy';

/** Plain-language names for each colour role, for the editor's swatches. */
export const ROLE_NAMES = {
  ink: 'Text', muted: 'Secondary text', faint: 'Faded', rule: 'Lines', highlight: 'Highlight',
  tab: 'Tint', coverBg: 'Cover', accent: 'Accent', paper: 'Paper'
};

/** A copy of the template with the theme's colours in place of its own (other colours are kept). */
export function applyTheme(template, themeKey) {
  const theme = THEMES[themeKey] || THEMES[DEFAULT_THEME];
  return { ...template, colors: { ...template.colors, ...theme.colors } };
}
