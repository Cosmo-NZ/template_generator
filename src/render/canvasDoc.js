// A stand-in for a jsPDF document that draws onto an HTML canvas instead. It implements just
// the drawing calls the widgets use, so the live preview runs exactly the same widget code as
// the PDF. Coordinates are in points; the canvas is scaled to fit.

export class CanvasDoc {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {number} pageWidth  page width in points
   * @param {number} pageHeight page height in points
   * @param {number} cssWidth   displayed width in CSS pixels
   */
  constructor(canvas, pageWidth, pageHeight, cssWidth) {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const scale = cssWidth / pageWidth;
    canvas.width = Math.round(pageWidth * scale * dpr);
    canvas.height = Math.round(pageHeight * scale * dpr);
    canvas.style.width = cssWidth + 'px';
    canvas.style.height = (pageHeight * scale) + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    if ('fontKerning' in ctx) ctx.fontKerning = 'none';   // jsPDF doesn't kern, so measure the same way
    this.ctx = ctx;
    this.font = { name: 'sans-serif', style: 'normal', size: 16 };
    this.textColor = '#000000';
  }

  // --- state ---
  setFont(name, style) { this.font.name = name; this.font.style = style; this._applyFont(); }
  setFontSize(size) { this.font.size = size; this._applyFont(); }
  _applyFont() {
    const weight = this.font.style === 'bold' ? 700 : 400;
    this.ctx.font = `${weight} ${this.font.size}px "${this.font.name}"`;
  }
  setTextColor(c) { this.textColor = c; }
  setDrawColor(c) { this.ctx.strokeStyle = c; }
  setFillColor(c) { this.ctx.fillStyle = c; }
  setLineWidth(w) { this.ctx.lineWidth = w; }
  setLineDashPattern(dash) { this.ctx.setLineDash(dash || []); }

  // --- text ---
  getTextWidth(str) { return this.ctx.measureText(String(str)).width; }
  /** Draws glyph by glyph so letter spacing matches jsPDF's charSpace. */
  text(str, x, y, opts = {}) {
    const ctx = this.ctx, cs = opts.charSpace || 0;
    const fill = ctx.fillStyle;
    ctx.fillStyle = this.textColor;
    let cx = x;
    for (const ch of String(str)) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + cs;
    }
    ctx.fillStyle = fill;
  }

  // --- shapes ---
  line(x1, y1, x2, y2) {
    const ctx = this.ctx;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  rect(x, y, w, h, style) {
    this.ctx.beginPath(); this.ctx.rect(x, y, w, h); this._paint(style);
  }
  roundedRect(x, y, w, h, rx, ry, style) {
    const ctx = this.ctx, r = Math.min(rx, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    this._paint(style);
  }
  circle(x, y, r, style) {
    this.ctx.beginPath(); this.ctx.arc(x, y, r, 0, Math.PI * 2); this._paint(style);
  }
  triangle(x1, y1, x2, y2, x3, y3, style) {
    const ctx = this.ctx;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
    this._paint(style);
  }
  /** jsPDF style codes: 'F' fill, 'FD'/'DF' fill and stroke, anything else (or none) stroke. */
  _paint(style) {
    if (style === 'F' || style === 'FD' || style === 'DF') this.ctx.fill();
    if (style !== 'F') this.ctx.stroke();
  }

  // --- links: nothing to do on a canvas ---
  link() {}
}
