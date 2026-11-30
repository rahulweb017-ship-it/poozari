/**
 * Strips the parts of an SVG that can run code or reach the network, so a
 * chart from a third party can be shown on our pages.
 *
 * The web app also renders the result through an <img> data URI, where
 * browsers never run scripts, so this is the first of two layers rather
 * than the only one.
 */
export function sanitizeSvg(input: string): string {
  let svg = input;

  // Keep only the <svg> element itself: drop the XML prolog, doctype (which
  // can declare entities) and anything around the root.
  const start = svg.search(/<svg[\s>]/i);
  const end = svg.toLowerCase().lastIndexOf('</svg>');
  if (start === -1 || end === -1 || end < start) {
    throw new Error('Not an SVG document');
  }
  svg = svg.slice(start, end + '</svg>'.length);

  // Comments and CDATA can hide markup from the rules below.
  svg = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');

  // Elements that execute, embed or animate attribute values.
  for (const tag of ['script', 'foreignObject', 'iframe', 'embed', 'object', 'handler', 'listener', 'animate', 'set', 'animateTransform', 'animateMotion']) {
    svg = svg
      .replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '')
      .replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi'), '');
  }

  // Event handlers (onload=, onclick=, …), quoted or not.
  svg = svg.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Links: keep in-document references (#id), drop everything else,
  // including javascript:, data: and remote URLs.
  svg = svg.replace(
    /\s+(xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (match, _attr, _raw, dq, sq, bare) => {
      const value = String(dq ?? sq ?? bare ?? '').trim();
      return value.startsWith('#') ? match : '';
    },
  );

  // url(...) in styles may point off-site; only #fragment targets survive.
  svg = svg.replace(/url\(\s*(['"]?)(?!#)[^)]*\1\s*\)/gi, 'none');
  svg = svg.replace(/@import[^;]*;?/gi, '');
  svg = svg.replace(/expression\s*\(/gi, '');

  return svg;
}
