/*
  Text-quote anchoring (the same idea as the W3C Web Annotation "TextQuoteSelector"):
  a highlight is stored as the exact text plus a little text before and after it,
  so it can be found again after the layout or font changes.
*/

const CONTEXT = 32;

function textIndex(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement && n.parentElement.closest('svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  const nodes = [];
  let text = '';
  let n;
  while ((n = walker.nextNode())) {
    nodes.push({ node: n, start: text.length });
    text += n.data;
  }
  return { nodes, text };
}

function offsetOf(index, container, offset) {
  if (container.nodeType !== Node.TEXT_NODE) {
    // Point between child nodes: use the first text node at or after it.
    const child = container.childNodes[offset];
    const after = child ? index.nodes.find(e => child === e.node || (child.contains && child.contains(e.node))) : null;
    if (after) return after.start;
    const before = [...index.nodes].reverse().find(e => container.contains(e.node));
    return before ? before.start + before.node.data.length : 0;
  }
  const e = index.nodes.find(x => x.node === container);
  return e ? e.start + offset : 0;
}

export function quoteFromRange(root, range) {
  const idx = textIndex(root);
  const start = offsetOf(idx, range.startContainer, range.startOffset);
  const end = offsetOf(idx, range.endContainer, range.endOffset);
  if (end <= start) return null;
  return {
    exact: idx.text.slice(start, end),
    prefix: idx.text.slice(Math.max(0, start - CONTEXT), start),
    suffix: idx.text.slice(end, end + CONTEXT)
  };
}

function pointAt(idx, pos) {
  for (let i = idx.nodes.length - 1; i >= 0; i--) {
    const e = idx.nodes[i];
    if (e.start <= pos) return { node: e.node, offset: Math.min(pos - e.start, e.node.data.length) };
  }
  return null;
}

function score(text, at, q) {
  let s = 0;
  const pre = text.slice(Math.max(0, at - q.prefix.length), at);
  const suf = text.slice(at + q.exact.length, at + q.exact.length + q.suffix.length);
  for (let i = 1; i <= Math.min(pre.length, q.prefix.length); i++) { if (pre[pre.length - i] === q.prefix[q.prefix.length - i]) s++; else break; }
  for (let i = 0; i < Math.min(suf.length, q.suffix.length); i++) { if (suf[i] === q.suffix[i]) s++; else break; }
  return s;
}

export function rangeFromQuote(root, q) {
  if (!q || !q.exact) return null;
  const idx = textIndex(root);
  let best = -1, bestScore = -1;
  let at = idx.text.indexOf(q.exact);
  while (at !== -1) {
    const sc = score(idx.text, at, q);
    if (sc > bestScore) { best = at; bestScore = sc; }
    at = idx.text.indexOf(q.exact, at + 1);
  }
  if (best === -1) return null;
  const a = pointAt(idx, best);
  const b = pointAt(idx, best + q.exact.length);
  const range = document.createRange();
  range.setStart(a.node, a.offset);
  range.setEnd(b.node, b.offset);
  return range;
}

// Wraps every text node inside a range in its own <mark>. Returns the marks.
export function wrapRange(range, make) {
  const root = range.commonAncestorContainer.nodeType === Node.TEXT_NODE ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets = [];
  let n;
  while ((n = walker.nextNode())) {
    if (!range.intersectsNode(n)) continue;
    if (!n.data.trim()) continue;
    if (n.parentElement.closest('svg, mark.hl')) continue;
    targets.push(n);
  }
  const marks = [];
  targets.forEach(node => {
    let start = 0, end = node.data.length;
    if (node === range.startContainer) start = range.startOffset;
    if (node === range.endContainer) end = range.endOffset;
    if (end <= start) return;
    let t = node;
    if (start > 0) t = t.splitText(start);
    if (end - start < t.data.length) t.splitText(end - start);
    const m = make();
    t.parentNode.insertBefore(m, t);
    m.appendChild(t);
    marks.push(m);
  });
  return marks;
}

export function unwrap(selector, root) {
  root.querySelectorAll(selector).forEach(m => {
    const p = m.parentNode;
    while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
    p.normalize();
  });
}
