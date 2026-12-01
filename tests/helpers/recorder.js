// Wraps jsPDF so every document records what it draws, page by page.
//
// Each drawing call (text, line, rect, roundedRect, triangle, link) is logged together with the
// graphics state that affects it (font, size, colours, line width, dash). Pure state changes are
// not logged themselves, so two renderers that draw the same thing compare equal even if they set
// colours or line widths in a different order or more often than needed.

const num = n => {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};
const pt = (...ns) => ns.map(num).join(',');
const col = c => String(c).toLowerCase();

export function makeRecordingJsPDF(jsPDF, { compress } = {}) {
  const docs = [];

  function RecordingJsPDF(opts = {}) {
    const real = new jsPDF(compress === undefined ? opts : { ...opts, compress });
    // Fixed metadata so two builds of the same content produce identical bytes.
    real.setCreationDate(new Date(Date.UTC(2026, 0, 1)));
    real.setFileId('0'.repeat(32));

    const s = { font: '', style: '', size: 16, text: '#000000', draw: '#000000', fill: '#000000', lw: 1, dash: '[]' };
    const rec = { real, pages: [[`page ${pt(...opts.format)}`]] };
    docs.push(rec);
    const log = line => rec.pages[rec.pages.length - 1].push(line);
    const strokeState = () => `stroke=${s.draw} w=${num(s.lw)} dash=${s.dash}`;
    const shapeState = style => {
      const st = style == null ? 'S' : style;
      const parts = [];
      if (/F/.test(st)) parts.push(`fill=${s.fill}`);
      if (/[SD]/.test(st)) parts.push(strokeState());
      return `style=${st} ${parts.join(' ')}`;
    };

    const observe = {
      setFont: (name, style) => { s.font = name; s.style = style; },
      setFontSize: size => { s.size = size; },
      setTextColor: c => { s.text = col(c); },
      setDrawColor: c => { s.draw = col(c); },
      setFillColor: c => { s.fill = col(c); },
      setLineWidth: w => { s.lw = w; },
      setLineDashPattern: (arr, phase) => { s.dash = JSON.stringify(arr) + (phase ? '@' + phase : ''); },
      addPage: format => { rec.pages.push([`page ${pt(...(format || opts.format))}`]); },
      text: (str, x, y, o = {}) => log(`text ${JSON.stringify(str)} @${pt(x, y)} font=${s.font}/${s.style} size=${num(s.size)} color=${s.text} cs=${num(o.charSpace ?? 0)}`),
      line: (x1, y1, x2, y2) => log(`line ${pt(x1, y1)}→${pt(x2, y2)} ${strokeState()}`),
      rect: (x, y, w, h, style) => log(`rect ${pt(x, y, w, h)} ${shapeState(style)}`),
      roundedRect: (x, y, w, h, rx, ry, style) => log(`roundedRect ${pt(x, y, w, h)} r=${pt(rx, ry)} ${shapeState(style)}`),
      triangle: (x1, y1, x2, y2, x3, y3, style) => log(`triangle ${pt(x1, y1, x2, y2, x3, y3)} ${shapeState(style)}`),
      circle: (x, y, r, style) => log(`circle ${pt(x, y)} r=${num(r)} ${shapeState(style)}`),
      link: (x, y, w, h, o = {}) => log(`link ${pt(x, y, w, h)} → page ${o.pageNumber}`)
    };

    return new Proxy(real, {
      get(target, prop) {
        const v = target[prop];
        if (typeof v !== 'function') return v;
        return (...args) => {
          if (observe[prop]) observe[prop](...args);
          return v.apply(target, args);
        };
      }
    });
  }

  return { RecordingJsPDF, docs };
}
