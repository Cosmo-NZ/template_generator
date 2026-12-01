// Runs the original single-file planner (tests/reference/planner-v1.html) under Node, so its
// buildPdf() can be compared with the template renderer.
//
// The page's script expects a browser: it fills in form controls and draws a preview when it
// loads. A do-nothing stand-in for `document` absorbs all of that; only buildPdf() is used.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** An object that accepts any property access, call or assignment and does nothing. */
function makeInertStub() {
  const target = function () {};
  const stub = new Proxy(target, {
    get(t, prop) {
      if (prop === Symbol.toPrimitive) return () => '';
      if (prop === Symbol.iterator) return function* () {};
      if (prop === 'then') return undefined;          // not a promise
      if (prop === 'length') return 0;
      if (prop === 'prototype') return t.prototype;
      return stub;
    },
    set: () => true,
    apply: () => stub,
    construct: () => stub
  });
  return stub;
}

/**
 * @param {string}   htmlPath  path to the original planner HTML
 * @param {Function} jsPDF     jsPDF constructor the original code should use
 * @returns {{ buildPdf: (options: object) => Promise<object> }}
 */
export function loadReferencePlanner(htmlPath, jsPDF) {
  const html = readFileSync(htmlPath, 'utf8');
  const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  if (blocks.length !== 1) throw new Error(`Expected one inline <script> in ${htmlPath}, found ${blocks.length}.`);

  const context = { document: makeInertStub(), console, setTimeout, clearTimeout };
  context.window = context;
  context.jspdf = { jsPDF };
  vm.createContext(context);
  vm.runInContext(blocks[0], context, { filename: 'planner-v1.html' });
  if (typeof context.buildPdf !== 'function') throw new Error('The reference planner did not define buildPdf().');
  return { buildPdf: options => context.buildPdf(options, () => {}) };
}
