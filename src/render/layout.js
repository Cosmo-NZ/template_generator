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
  let x = f.x ?? 0;
  const w = f.w;
  let h = f.h;
  let y;
  if (f.y && typeof f.y === 'object') {
    if ('below' in f.y) {
      if (!(f.y.below in placed)) throw new Error(`Element "${el.id || el.type}" is placed below "${f.y.below}", which hasn't been drawn yet on this page.`);
      y = placed[f.y.below] + (f.y.offset || 0);
    } else if ('fromBottom' in f.y) {
      y = PH - f.y.fromBottom;
    } else {
      throw new Error(`Element "${el.id || el.type}" has an unrecognised y position.`);
    }
  } else {
    y = f.y ?? 0;
    if (f.anchor === 'center') y += (PH - env.template.page.designHeight) / 2;
  }
  let bottomY;
  if (f.bottom != null) { bottomY = PH - f.bottom; if (h == null) h = bottomY - y; }
  else if (h != null) bottomY = y + h;

  const mirrored = !!(el.mirror && env.options.leftHanded);
  if (mirrored) x = PW - x - (w || 0);
  return { x, y, w, h, bottomY, mirrored };
}
