import { MapMode } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { element, button } from '../../shared/dom.js';
import { icon } from '../../shared/icons.js';
import { markdownParser } from '../functions/markdown.js';
import { renderInline } from './inline-content.js';

const headingMargin = 20;

export function createMarkdownOutline(owner, host, options, changed) {
  const list = element('nav', { 'aria-label': 'Document headings', className: 'md-outline-list' });
  const collapseAll = button(
    icon('collapseAll', 14),
    () => setCollapsed(branches.map(({ from }) => from)),
    {
      'aria-label': 'Collapse all',
      title: 'Collapse all',
    },
  );
  const expandAll = button(icon('expandAll', 14), () => setCollapsed([]), {
    'aria-label': 'Expand all',
    title: 'Expand all',
  });
  const overlay = element(
    'aside',
    { className: 'md-outline', 'aria-label': 'Table of contents', hidden: true },
    element(
      'div',
      { className: 'md-outline-heading' },
      element('strong', {}, 'Contents'),
      element(
        'div',
        { className: 'md-outline-actions' },
        collapseAll,
        expandAll,
        button(icon('close', 14), () => changed({ toc: false }), {
          'aria-label': 'Close table of contents',
          title: 'Close table of contents',
        }),
      ),
    ),
    list,
  );
  host.append(overlay);

  const outlineId = crypto.randomUUID();
  let enabled = false,
    doc = null,
    rendered = null,
    headings = [],
    roots = [],
    branches = [],
    collapsed = new Set(options.collapsedHeadings),
    highlighted,
    frame,
    jump;

  function highlight() {
    if (!enabled) return;
    const view = owner.outer;
    const scrollTop = view.scrollDOM.scrollTop;
    if (jump) {
      if (jump.top === undefined) jump.top = scrollTop;
      else if (Math.abs(jump.top - scrollTop) > 1) jump = null;
    }
    const top = view.lineBlockAtHeight(
      Math.max(0, scrollTop - view.documentPadding.top + headingMargin + 1),
    ).from;
    let current =
      jump?.heading ?? headings.findLast((heading) => heading.lineStart <= top) ?? headings[0];
    for (let parent = current?.parent; parent; parent = parent.parent)
      if (collapsed.has(parent.from)) current = parent;
    highlighted?.removeAttribute('aria-current');
    highlighted = current?.target;
    highlighted?.setAttribute('aria-current', 'location');
  }

  function parse() {
    const next = owner.outer.state.doc;
    if (doc === next) return;
    doc = next;
    jump = null;
    roots = [];
    headings = [];
    const ancestors = [];
    markdownParser.parse(doc.toString()).iterate({
      enter(ref) {
        if (['HTMLBlock', 'FencedCode', 'CodeBlock'].includes(ref.name)) return false;
        if (!/^(ATXHeading|SetextHeading)[1-6]$/.test(ref.name)) return;
        const raw = doc
          .sliceString(ref.from, ref.to)
          .split('\n')[0]
          .replace(/^#{1,6}\s+/, '')
          .replace(/\s+#+\s*$/, '');
        const level = Number(ref.name.at(-1));
        while (ancestors.at(-1)?.level >= level) ancestors.pop();
        const parent = ancestors.at(-1);
        const heading = {
          from: ref.from,
          lineStart: doc.lineAt(ref.from).from,
          level,
          text: renderInline(raw).textContent || '(Untitled heading)',
          parent,
          children: [],
        };
        (parent?.children ?? roots).push(heading);
        ancestors.push(heading);
        headings.push(heading);
        return false;
      },
    });
    branches = headings.filter(({ children }) => children.length);
    collapsed = new Set(branches.filter(({ from }) => collapsed.has(from)).map(({ from }) => from));
  }

  function showBranches() {
    for (const branch of branches) {
      const expanded = !collapsed.has(branch.from);
      branch.group.hidden = !expanded;
      branch.disclosure.setAttribute('aria-expanded', String(expanded));
      const label = `${expanded ? 'Collapse' : 'Expand'} ${branch.text}`;
      branch.disclosure.setAttribute('aria-label', label);
      branch.disclosure.title = label;
    }
    expandAll.disabled = collapseAll.disabled = branches.length === 0;
  }

  function setCollapsed(positions) {
    collapsed = new Set(positions);
    showBranches();
    highlight();
    changed({ collapsedHeadings: [...collapsed].sort((a, b) => a - b) });
  }

  function render(items) {
    const group = element('ul');
    for (const heading of items) {
      heading.target = button(
        heading.text,
        () => {
          const view = owner.outer;
          owner.activeTable?.leave(false);
          jump = { heading };
          view.dispatch({
            ...(owner.mode === 'reading' ? {} : { selection: { anchor: heading.from } }),
            effects: EditorView.scrollIntoView(heading.from, {
              y: 'start',
              yMargin: headingMargin,
            }),
          });
          if (owner.mode !== 'reading') view.focus();
          update();
        },
        { className: 'md-outline-jump', 'data-position': heading.from, title: heading.text },
      );
      const row = element('div', { className: 'md-outline-row' });
      const item = element('li', {}, row);
      if (heading.children.length) {
        heading.group = render(heading.children);
        heading.group.id = `outline-${outlineId}-${heading.from}`;
        heading.disclosure = button(
          icon('down', 13),
          () => {
            const next = new Set(collapsed);
            if (!next.delete(heading.from)) next.add(heading.from);
            setCollapsed(next);
          },
          { className: 'md-outline-disclosure', 'aria-controls': heading.group.id },
        );
        row.append(heading.disclosure);
        item.append(heading.group);
      } else row.append(element('span', { className: 'md-outline-indent', 'aria-hidden': 'true' }));
      row.append(heading.target);
      group.append(item);
    }
    return group;
  }

  function update() {
    if (!enabled) return;
    parse();
    if (rendered !== doc) {
      rendered = doc;
      list.replaceChildren(
        headings.length ? render(roots) : element('p', { className: 'muted' }, 'No headings'),
      );
      showBranches();
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(highlight);
  }

  const search = host.querySelector('.md-find-overlay');
  const resize = new ResizeObserver(() => {
    overlay.style.setProperty(
      '--md-outline-top',
      `${search.getBoundingClientRect().height + 16}px`,
    );
  });
  if (search) resize.observe(search);
  return {
    update,
    followScroll() {
      jump = null;
      update();
    },
    mapChanges(changes) {
      if (!collapsed.size) return;
      const previous = [...collapsed].sort((a, b) => a - b);
      let replaced = false;
      changes.iterChangedRanges((from, to) => {
        if (from === 0 && to === changes.length) replaced = true;
      }, true);
      collapsed = new Set(
        replaced
          ? []
          : previous
              .map((from) => changes.mapPos(from, 1, MapMode.TrackAfter))
              .filter((from) => from !== null),
      );
      parse();
      const next = [...collapsed];
      if (next.length !== previous.length || next.some((from, index) => from !== previous[index]))
        return next;
    },
    setEnabled(value) {
      enabled = value;
      if (!value) jump = null;
      overlay.hidden = !value;
      update();
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      overlay.remove();
    },
  };
}
