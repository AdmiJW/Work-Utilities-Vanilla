import { getSearchQuery, searchPanelOpen } from '@codemirror/search';
import { renderedOffset } from '../functions/inline-offsets.js';
import { htmlSearchSource } from './html-widget.js';
import { markdownText } from './inline-content.js';

const hitName = 'md-find-hit';
const currentName = 'md-find-current';
const widgetSelector = '[data-md-source-length]';
const same = (a, b) => a?.from === b?.from && a?.to === b?.to;

function* visibleTableRows(table, viewport) {
  const rowBounds = (row) => table.cells[row][0].parentElement.getBoundingClientRect();
  let first = 0,
    last = table.cells.length;
  while (first < last) {
    const middle = (first + last) >>> 1;
    if (rowBounds(middle).bottom < viewport.top) first = middle + 1;
    else last = middle;
  }
  for (let row = first; row < table.cells.length && rowBounds(row).top <= viewport.bottom; row++)
    yield row;
}

function textRange(start, end) {
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return range;
}

function reveal(view, element, range) {
  const target = range?.getClientRects()[0] ?? element.getBoundingClientRect();
  const outer = view.scrollDOM.getBoundingClientRect();
  const inner = element.closest('.md-table-scroll, div.md-html-unit');
  if (inner) {
    const bounds = inner.getBoundingClientRect();
    if (target.left < bounds.left || target.right > bounds.right)
      inner.scrollLeft += target.left - bounds.left - 14;
  }
  if (target.top < outer.top || target.bottom > outer.bottom)
    view.scrollDOM.scrollTop += target.top - outer.top - view.scrollDOM.clientHeight / 2;
}

export function createMarkdownSearchHighlights(owner) {
  const registry = CSS.highlights;
  const hits = registry && new Highlight();
  const current = registry && new Highlight();
  if (current) current.priority = 1;
  let frame, marked, navigation;

  function clear() {
    if (registry?.get(hitName) === hits) registry?.delete(hitName);
    if (registry?.get(currentName) === current) registry?.delete(currentName);
    hits?.clear();
    current?.clear();
    marked?.classList.remove('md-find-location');
    marked = undefined;
  }

  function paint(view) {
    clear();
    const { state } = view;
    const query = getSearchQuery(state);
    if (!searchPanelOpen(state) || !query.valid || !view.dom.isConnected) {
      navigation = undefined;
      return;
    }
    if (owner.mode === 'source') return;

    const selected = state.selection.main;
    if (navigation && (!same(navigation.range, selected) || !query.eq(navigation.query)))
      navigation = undefined;
    const active = navigation?.range;
    const margin = query.regexp ? 250 : query.search.length + 2;
    let location, exact;

    // Search the projected text ranges rather than collecting hits in hidden
    // source such as the encoded image data in a table cell or HTML attribute.
    function* matchesIn(from, to) {
      const cursor = query.getCursor(
        state,
        Math.max(0, from - margin),
        Math.min(state.doc.length, to + margin),
      );
      let includedActive = false;
      for (const match of cursor) {
        if (match.to < from || match.from > to) continue;
        includedActive ||= same(match, active);
        yield match;
      }
      if (!includedActive && active && active.to >= from && active.from <= to) yield active;
    }
    const fallback = (element, from, to) => {
      if (selected.from <= to && selected.to >= from) location = element;
    };
    const add = (match, range, element) => {
      if (range.collapsed) return;
      if (same(match, selected)) {
        current?.add(range);
        if (!exact && range.getClientRects().length) exact = { element, range };
      } else hits?.add(range);
    };
    const paintText = (node, raw, from, element, offset) => {
      const to = from + raw.length;
      for (const match of matchesIn(from, to)) {
        const start = offset(Math.max(0, match.from - from), 1);
        const end = offset(Math.min(raw.length, match.to - from), -1);
        if (start < end && end <= node.length)
          add(match, textRange({ node, offset: start }, { node, offset: end }), element);
      }
    };
    const paintWidget = (element, from, to) => {
      fallback(element, from, to);
      if (element.classList.contains('md-image')) return;
      const raw = state.sliceDoc(from, to);
      if (element.classList.contains('md-html-unit')) {
        for (const run of htmlSearchSource(element, raw))
          paintText(run.node, run.raw, from + run.from, element, run.offset);
      } else if (element.firstChild?.nodeType === Node.TEXT_NODE)
        paintText(element.firstChild, raw, from, element, (offset, assoc) =>
          renderedOffset(raw, offset, markdownText, assoc),
        );
    };
    const paintRenderedCell = (element, from, map) => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const span = map.text.get(node);
        if (span)
          paintText(node, span.raw, from + span.from, element, (offset, assoc) =>
            span.literal ? offset : renderedOffset(span.raw, offset, markdownText, assoc),
          );
      }
      for (const widget of element.querySelectorAll('.md-html-unit, .md-image')) {
        const span = map.objects.get(widget);
        if (span) paintWidget(widget, from + span.from, from + span.to);
      }
    };
    const paintEditingCell = (element, { view, range, projection }) => {
      const toSource = (local) => range.from + projection.toSource(local);
      for (const visible of view.visibleRanges) {
        for (const match of matchesIn(toSource(visible.from), toSource(visible.to))) {
          const start = Math.max(visible.from, projection.toEditor(match.from - range.from, 1));
          const end = Math.min(visible.to, projection.toEditor(match.to - range.from, -1));
          if (start < end)
            add(match, textRange(view.domAtPos(start), view.domAtPos(end, -1)), element);
        }
      }
      for (const widget of view.contentDOM.querySelectorAll(widgetSelector)) {
        const start = view.posAtDOM(widget);
        paintWidget(
          widget,
          toSource(start),
          toSource(start + Number(widget.dataset.mdSourceLength)),
        );
      }
    };

    for (const element of view.contentDOM.querySelectorAll(widgetSelector)) {
      if (element.closest('.md-table-widget')) continue;
      const from = view.posAtDOM(element);
      paintWidget(element, from, from + Number(element.dataset.mdSourceLength));
    }

    const viewport = view.scrollDOM.getBoundingClientRect();
    for (const table of owner.tables) {
      if (!table.dom.isConnected) continue;
      const { from, to, rows } = table.model;
      fallback(table.dom, from, to);
      const visible = new Set(visibleTableRows(table, viewport));
      if (navigation?.reveal && selected.from >= from && selected.from <= to) {
        const row = rows.findIndex(({ from, to }) => selected.from >= from && selected.from <= to);
        if (row >= 0) visible.add(row);
      }
      for (const row of visible) {
        for (const [column, cell] of rows[row].cells.entries()) {
          const element = table.cells[row][column];
          if (!element) break;
          const editing =
            table.active?.row === row && table.active.column === column ? table.active : null;
          const cellFrom = editing?.range.from ?? cell.from;
          const cellTo = editing?.range.to ?? cell.to;
          fallback(element, cellFrom, cellTo);
          if (editing) paintEditingCell(element, editing);
          else {
            const map = table.rendered.get(element)?.mapping;
            if (map) paintRenderedCell(element, cellFrom, map);
          }
        }
      }
    }

    if (hits?.size) registry.set(hitName, hits);
    if (current?.size) registry.set(currentName, current);
    const visible = view.contentDOM.querySelector('.cm-searchMatch-selected');
    if (visible?.textContent && !exact) {
      if (navigation) navigation.reveal = false;
      return;
    }
    if (
      !exact &&
      (active ||
        (selected.to - selected.from <= 1000 &&
          [...matchesIn(selected.from, selected.to)].some((match) => same(match, selected))))
    ) {
      if (!location && selected.from >= view.viewport.from && selected.from <= view.viewport.to) {
        const { node } = view.domAtPos(selected.from);
        const element = node instanceof Element ? node : node.parentElement;
        location = element?.closest('.cm-line');
      }
      if (location) {
        marked = location;
        marked.classList.add('md-find-location');
      }
    }
    if (navigation?.reveal && (exact || marked)) {
      reveal(view, exact?.element ?? marked, exact?.range);
      navigation.reveal = false;
    }
  }

  return {
    refresh(view) {
      if (!view || frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        paint(view);
      });
    },
    navigate(range, view) {
      navigation = { range, query: getSearchQuery(view.state), reveal: true };
      this.refresh(view);
    },
    dispose() {
      cancelAnimationFrame(frame);
      clear();
    },
  };
}
