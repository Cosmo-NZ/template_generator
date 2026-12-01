// Turns an element's `frame` (as written in the template) into concrete coordinates for the
// current page height and handedness.
//
// Frame fields (all in points, origin top-left):
//   x, y, w, h        position and size. Widgets that only need a point (text) use x and y.
//   y: {below: id, offset}  place relative to an earlier element's reported bottom edge.
//   y: {fromBottom: n}      n points above the bottom of the page.
//   bottom: n         stretch the element down to n points above the bottom of the page.
//   anchor: "center"  shift a numeric y so the layout stays vertically centred when the page is
//                     taller than the template's design height (used by the cover).
// Element field `mirror: true` flips the frame horizontally for left-handed users (and flips
// left/right alignment); the element's internal layout stays the same.

/**
 * @returns {{x:number, y:number, w?:number, h?:number, bottomY?:number, mirrored:boolean}}
 */
export function resolveFrame(el, env, placed) {
  const f = el.frame || {};
  const PW = env.pageWidth, PH = env.pageHeight;
  // Page chrome (see tabLayout): content shifts up when the month tabs leave the top, and keeps
  // clear of them when they sit at the bottom.
  const dy = env.chrome ? env.chrome.dy : 0;
  const extraBottom = env.chrome ? env.chrome.extraBottom : 0;
  let x = f.x ?? 0;
  const w = f.w;
  let h = f.h;
  let y;
  if (f.y && typeof f.y === 'object') {
    if ('below' in f.y) {
      if (!(f.y.below in placed)) throw new Error(`Element "${el.id || el.type}" is placed below "${f.y.below}", which hasn't been drawn yet on this page.`);
      y = placed[f.y.below] + (f.y.offset || 0);
    } else if ('fromBottom' in f.y) {
      y = PH - f.y.fromBottom - extraBottom;
    } else {
      throw new Error(`Element "${el.id || el.type}" has an unrecognised y position.`);
    }
  } else {
    y = f.y ?? 0;
    if (f.anchor === 'center') y += (PH - env.template.page.designHeight) / 2;
    else y += dy;
  }
  let bottomY;
  if (f.bottom != null) { bottomY = PH - f.bottom - extraBottom; if (h == null) h = bottomY - y; }
  else if (h != null) bottomY = y + h;

  const mirrored = !!(el.mirror && env.options.leftHanded);
  if (mirrored) x = PW - x - (w || 0);
  return { x, y, w, h, bottomY, mirrored };
}

/**
 * Where the month tabs go for the chosen tab position, and how the rest of the page moves.
 * The template places the tabs along the top; for the other positions:
 *   bottom      the same row along the bottom edge; content shifts up into the freed space
 *               and stops `gap` points above the tabs
 *   left/right  a column of tabs inside the page margin (sideWidth wide, sideInset from the
 *               edge), running from the top margin down to the content's bottom; content shifts up
 * @param {object} tabsEl  the page's monthTabs element (props: gap, sideWidth, sideInset)
 * @returns {{ dy:number, extraBottom:number, tabs:object }}  content shift, extra bottom inset,
 *   and the tabs' frame (with `vertical: true` for a column)
 */
export function tabLayout(env, tabsEl) {
  const top = resolveFrame(tabsEl, { ...env, chrome: null }, {});
  const pos = env.options.tabPosition || 'top';
  if (pos === 'top') return { dy: 0, extraBottom: 0, tabs: top };
  const PW = env.pageWidth, PH = env.pageHeight;
  const gap = tabsEl.gap ?? 12;
  const margin = env.template.page.margin ?? 36;
  const dy = -(top.h + gap);
  if (pos === 'bottom') {
    return {
      dy, extraBottom: Math.max(0, top.y + top.h + gap - margin),
      tabs: { ...top, y: PH - top.y - top.h }
    };
  }
  const w = tabsEl.sideWidth ?? 24, inset = tabsEl.sideInset ?? 8;
  return {
    dy, extraBottom: 0,
    tabs: { x: pos === 'left' ? inset : PW - inset - w, y: top.y, w, h: PH - top.y - margin, vertical: true, mirrored: false }
  };
}
