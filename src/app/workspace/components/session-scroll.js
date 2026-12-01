import { EditorView } from '@codemirror/view';

export function createSessionScroll(options, save) {
  const positions = { ...options.scrollPositions };
  if (!positions.editor && Number.isFinite(options.scrollTop) && options.scrollTop > 0)
    positions.editor = { top: options.scrollTop, left: 0 };
  const surfaces = new Set();
  let attached = false,
    dirty = false,
    saveTimer,
    frame;
  const resize = new ResizeObserver(scheduleRestore);

  function flush() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    dirty = false;
    save({ ...positions });
  }

  function scheduleRestore() {
    if (!attached || frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      for (const surface of surfaces) surface.apply();
    });
  }

  return {
    register(key, element, editor) {
      let pending = true;
      let anchorFrame;
      const ready = () =>
        attached && element.isConnected && element.clientWidth > 0 && element.clientHeight > 0;
      const capture = () => {
        if (pending || !ready()) return;
        let top = Math.max(0, element.scrollTop);
        const left = Math.max(0, element.scrollLeft);
        let anchor, offset;
        if (editor?.lineWrapping && top > 0) {
          const lineAtTop = () =>
            editor.lineBlockAtHeight(Math.max(0, top - editor.documentPadding.top));
          let line = lineAtTop();
          if (top !== element.scrollTop) {
            top = Math.max(0, element.scrollTop);
            line = lineAtTop();
          }
          anchor = line.from;
          offset = top - line.top;
        }
        const previous = positions[key];
        if (
          top === (previous?.top ?? 0) &&
          left === (previous?.left ?? 0) &&
          anchor === previous?.anchor &&
          offset === previous?.offset
        )
          return;
        positions[key] = { top, left, ...(anchor === undefined ? {} : { anchor, offset }) };
        dirty = true;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(flush, 120);
      };
      const surface = {
        capture,
        restore() {
          cancelAnimationFrame(anchorFrame);
          anchorFrame = undefined;
          pending = true;
          scheduleRestore();
        },
        apply() {
          if (!pending || anchorFrame !== undefined || !ready()) return;
          const position = positions[key];
          if (editor && position?.anchor !== undefined) {
            const anchor = Math.min(position.anchor, editor.state.doc.length);
            // Measure the reference line before applying its saved intra-line offset.
            editor.dispatch({
              effects: EditorView.scrollIntoView(anchor, { y: 'start', yMargin: 0 }),
            });
            anchorFrame = requestAnimationFrame(() => {
              anchorFrame = undefined;
              if (!ready()) return;
              element.scrollTop = editor.lineBlockAt(anchor).top + position.offset;
              element.scrollLeft = position.left;
              pending = false;
            });
          } else {
            if (position) {
              element.scrollTop = position.top;
              element.scrollLeft = position.left;
            }
            pending = false;
          }
        },
        dispose() {
          capture();
          cancelAnimationFrame(anchorFrame);
          resize.unobserve(element);
          element.removeEventListener('scroll', capture);
          surfaces.delete(surface);
        },
      };
      surfaces.add(surface);
      resize.observe(element);
      element.addEventListener('scroll', capture, { passive: true });
      scheduleRestore();
      return surface;
    },
    capture() {
      for (const surface of surfaces) surface.capture();
      flush();
    },
    attach() {
      attached = true;
      for (const surface of surfaces) surface.restore();
    },
    detach() {
      for (const surface of surfaces) surface.capture();
      attached = false;
      cancelAnimationFrame(frame);
      frame = undefined;
    },
    dispose() {
      this.detach();
      for (const surface of surfaces) surface.dispose();
      resize.disconnect();
      clearTimeout(saveTimer);
    },
  };
}
