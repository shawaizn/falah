/*
  Lays a section out as pages (CSS columns, turned by sliding) or as one long scroll.

  Paged maths: the visible box is W wide with a margin m on each side. Columns are
  (W - 2m·ppv) / ppv wide with a 2m gap, so one view (one or two pages) is exactly W.
  View v is shown with translateX(-v·W).
*/

const BLOCKS = 'p, li, h1, h2, h3, blockquote, figure, aside, table, dl, header';

export class Paginator {
  constructor(viewport, box, flow) {
    this.viewport = viewport; // fills the reading area; handles scroll mode
    this.box = box;           // centred page box (paged mode)
    this.flow = flow;         // the section content
    this.view = 0;
    this.views = 1;
    this.mode = 'paged';
    this.ppv = 1;
  }

  layout(settings) {
    this.mode = settings.layout;
    const vw = this.viewport.clientWidth;
    const vh = this.viewport.clientHeight;
    const root = this.viewport;
    root.classList.toggle('is-scroll', this.mode === 'scroll');
    root.classList.toggle('is-paged', this.mode === 'paged');

    if (this.mode === 'scroll') {
      this.ppv = 1;
      this.flow.style.cssText = '';
      this.box.style.cssText = '';
      this.views = 1;
      this.view = 0;
      return;
    }

    this.ppv = settings.spread && vw >= 1000 ? 2 : 1;
    const maxW = this.ppv === 2 ? 1480 : 780;
    const W = Math.min(vw, maxW);
    const baseM = vw < 500 ? [16, 24, 34][settings.margins - 1] : [28, 44, 64][settings.margins - 1];
    const m = this.ppv === 2 ? Math.max(baseM, 40) : baseM;
    const padY = vh < 600 ? 18 : 30;
    const colw = (W - 2 * m * this.ppv) / this.ppv;

    this.W = W;
    this.m = m;
    this.box.style.width = W + 'px';
    Object.assign(this.flow.style, {
      position: 'absolute',
      top: padY + 'px',
      left: m + 'px',
      height: (vh - padY * 2) + 'px',
      width: (W - 2 * m) + 'px',
      columnWidth: colw + 'px',
      columnGap: 2 * m + 'px',
      columnFill: 'auto'
    });
    this.box.style.setProperty('--gutter', (2 * m) + 'px');
    this.box.classList.toggle('spread', this.ppv === 2);
    this.measure();
  }

  measure() {
    if (this.mode === 'scroll') { this.views = 1; return; }
    // Allow a pixel of rounding.
    this.views = Math.max(1, Math.ceil((this.flow.scrollWidth + 2 * this.m - 2) / this.W));
    if (this.view > this.views - 1) this.view = this.views - 1;
  }

  show(view, animate) {
    if (this.mode === 'scroll') return;
    this.view = Math.max(0, Math.min(this.views - 1, view));
    this.flow.classList.toggle('animate', !!animate);
    this.flow.style.transform = `translateX(${-this.view * this.W}px)`;
  }

  // ---- Position as a fraction of the section, 0..1 ----
  fraction() {
    if (this.mode === 'scroll') {
      const max = this.viewport.scrollHeight - this.viewport.clientHeight;
      return max > 0 ? this.viewport.scrollTop / max : 0;
    }
    return this.views > 1 ? this.view / (this.views - 1) : 0;
  }

  // The part of the section in view, as [from, to) fractions.
  span() {
    if (this.mode === 'scroll') {
      const h = this.viewport.scrollHeight || 1;
      return [this.viewport.scrollTop / h, (this.viewport.scrollTop + this.viewport.clientHeight) / h];
    }
    return [this.view / this.views, (this.view + 1) / this.views];
  }

  goToFraction(f) {
    if (this.mode === 'scroll') {
      const max = this.viewport.scrollHeight - this.viewport.clientHeight;
      this.viewport.scrollTop = Math.round(f * max);
    } else {
      this.show(Math.round(f * (this.views - 1)), false);
    }
  }

  // The view (page) that holds an element or a range.
  viewOf(target) {
    if (this.mode === 'scroll') return 0;
    const rects = target.getClientRects ? target.getClientRects() : [];
    const r = rects.length ? rects[0] : target.getBoundingClientRect();
    const fr = this.flow.getBoundingClientRect();
    const x = r.left - fr.left;
    return Math.max(0, Math.min(this.views - 1, Math.floor((x + 1) / this.W)));
  }

  reveal(target, animate) {
    if (this.mode === 'scroll') {
      const rects = target.getClientRects ? target.getClientRects() : [];
      const r = rects.length ? rects[0] : target.getBoundingClientRect();
      const vr = this.viewport.getBoundingClientRect();
      this.viewport.scrollTop += r.top - vr.top - vr.height * 0.3;
    } else {
      this.show(this.viewOf(target), animate);
    }
  }

  // ---- Anchors that survive a change of font size ----
  blocks() { return [...this.flow.querySelectorAll(BLOCKS)]; }

  firstVisibleBlock() {
    const vr = this.viewport.getBoundingClientRect();
    const blocks = this.blocks();
    for (const b of blocks) {
      const r = b.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (this.mode === 'scroll') {
        if (r.bottom > vr.top + 4) return b;
      } else if (r.right > vr.left + 2 && r.left < vr.right - 2 && r.bottom > vr.top) {
        return b;
      }
    }
    return blocks[0] || null;
  }

  // The exact first character on screen, as an offset into the section's text.
  // (A block can run across two pages, so a block alone is not precise enough.)
  anchor() {
    const fr = this.flow.getBoundingClientRect();
    const vr = this.viewport.getBoundingClientRect();
    // In pages mode, aim at where the current page will rest, even mid-slide.
    const x = this.mode === 'scroll' ? fr.left + 4 : fr.left + this.view * this.W + 3;
    const top = this.mode === 'scroll' ? vr.top + 6 : fr.top + 3;
    for (let y = top; y < vr.bottom - 4; y += 10) {
      for (const dx of [0, 24, 60, 120]) {
        const pos = caretAt(x + dx, y);
        if (pos && this.flow.contains(pos.node) && pos.node.nodeType === Node.TEXT_NODE && !pos.node.parentElement.closest('svg')) {
          return { offset: textOffset(this.flow, pos.node, pos.offset) };
        }
      }
    }
    const b = this.firstVisibleBlock();
    return { block: b ? this.blocks().indexOf(b) : 0 };
  }

  goToAnchor(a) {
    if (a == null) return;
    if (typeof a === 'number') a = { block: a };
    if (a.offset != null) {
      const r = rangeAtOffset(this.flow, a.offset);
      if (r) { this.reveal(r, false); return; }
    }
    const b = this.blocks()[a.block || 0];
    if (b) this.reveal(b, false);
  }

  // A short piece of text from the top of the current page.
  excerpt() {
    const b = this.firstVisibleBlock();
    const t = (b ? b.textContent : this.flow.textContent).replace(/\s+/g, ' ').trim();
    return t.length > 90 ? t.slice(0, 88) + '…' : t;
  }
}

/* ---- helpers for text positions ---- */

function caretAt(x, y) {
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

function textNodes(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement && n.parentElement.closest('svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  const out = [];
  let n;
  while ((n = w.nextNode())) out.push(n);
  return out;
}

function textOffset(root, node, offset) {
  let total = 0;
  for (const n of textNodes(root)) {
    if (n === node) return total + offset;
    total += n.data.length;
  }
  return 0;
}

function rangeAtOffset(root, offset) {
  const nodes = textNodes(root);
  let total = 0;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (offset < total + n.data.length) {
      // A position in the whitespace between blocks: use the next real word instead.
      if (!n.data.slice(offset - total).trim()) {
        const nextText = nodes.slice(i + 1).find(x => x.data.trim());
        if (!nextText) return null;
        const r = document.createRange();
        const o = nextText.data.search(/\S/);
        r.setStart(nextText, o); r.setEnd(nextText, o + 1);
        return r;
      }
      const r = document.createRange();
      const o = offset - total;
      r.setStart(n, o);
      r.setEnd(n, Math.min(n.data.length, o + 1));
      return r;
    }
    total += n.data.length;
  }
  return null;
}
