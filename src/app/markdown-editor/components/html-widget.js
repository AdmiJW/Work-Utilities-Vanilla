import DOMPurify from 'dompurify';
import { WidgetType } from '@codemirror/view';
import { htmlLanguage } from '@codemirror/lang-html';
import { safeLink } from '../functions/markdown.js';
import { readEmbeddedImage } from '../functions/images.js';
import { renderedOffset } from '../functions/inline-offsets.js';

const forbidden = [
  'script',
  'style',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'option',
  'iframe',
  'object',
  'embed',
  'template',
  'link',
  'meta',
  'base',
  'dialog',
  'audio',
  'video',
  'source',
];
const styleProperties =
  /^(color|background-color|font-(family|size|style|weight|variant)|line-height|letter-spacing|word-spacing|text-(align|decoration|transform|indent)|white-space|vertical-align|border(-(top|right|bottom|left))?(-(color|style|width))?|border-(collapse|spacing|radius)|margin(-(top|right|bottom|left))?|padding(-(top|right|bottom|left))?)$/;
const htmlSources = new WeakMap();
const htmlEntities = /&(?:#[xX][\da-fA-F]+|#\d+|[a-zA-Z][a-zA-Z\d]+);?/g;
const excludedText = new Set([
  'audio',
  'head',
  'iframe',
  'math',
  'noembed',
  'noframes',
  'noscript',
  'plaintext',
  'script',
  'style',
  'svg',
  'template',
  'title',
  'video',
  'xmp',
]);

export function htmlSearchSource(host, raw) {
  const source = htmlSources.get(host);
  if (!source) return [];
  raw ??= source.raw;
  if (source.projection?.raw === raw) return source.projection.runs;

  const decoder = document.createElement('textarea');
  const decode = (raw) => {
    if (!raw.includes('&')) return raw;
    decoder.innerHTML = raw.replaceAll('<', '&lt;');
    return decoder.value;
  };
  const spans = [];
  htmlLanguage.parser.parse(raw).iterate({
    enter(ref) {
      if (ref.name === 'OpenTag' || ref.name === 'CloseTag' || ref.name === 'SelfClosingTag')
        return false;
      if (ref.name === 'Element') {
        const name = ref.node.firstChild?.getChild('TagName');
        if (name && excludedText.has(raw.slice(name.from, name.to).toLowerCase())) return false;
      }
      if (!['Text', 'EntityReference', 'CharacterReference'].includes(ref.name)) return;
      const last = spans.at(-1);
      if (last?.to === ref.from) last.to = ref.to;
      else spans.push({ from: ref.from, to: ref.to });
    },
  });
  const byText = new Map();
  for (const span of spans) {
    const text = raw.slice(span.from, span.to);
    for (const trim of text.startsWith('\n') ? [0, 1] : [0]) {
      const piece = text.slice(trim);
      const value = decode(piece);
      if (!byText.has(value)) byText.set(value, { spans: [], index: 0 });
      byText.get(value).spans.push({ from: span.from + trim, raw: piece });
    }
  }

  // Match the browser's decoded text to the parser's spans after sanitizing the DOM.
  const runs = [];
  const walker = document.createTreeWalker(host.shadowRoot, NodeFilter.SHOW_TEXT);
  let minimum = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest('style')) continue;
    const candidates = byText.get(node.data);
    if (!candidates) continue;
    while (candidates.spans[candidates.index]?.from < minimum) candidates.index++;
    const span = candidates.spans[candidates.index++];
    if (!span) continue;
    minimum = span.from + span.raw.length;
    runs.push({
      node,
      ...span,
      offset: (position, assoc) => renderedOffset(span.raw, position, decode, assoc, htmlEntities),
    });
  }
  source.projection = { raw, runs };
  return runs;
}

/** Original markup is never rewritten: only this detached preview is sanitized. */
export function createHTMLDOM(raw, block = false, reading = false) {
  const host = document.createElement(block ? 'div' : 'span');
  htmlSources.set(host, { raw });
  host.className = 'md-html-unit';
  host.contentEditable = 'false';
  host.setAttribute('aria-label', 'HTML element (edit in Source)');
  host.title = 'HTML element · edit in Source';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent =
    ':host{max-width:100%;overflow-wrap:anywhere;color:inherit;font:inherit}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid var(--border,#888);padding:6px}pre{white-space:pre-wrap}a{color:var(--accent,#5685da)}.offline-image{font-size:.85em;border:1px dashed currentColor;padding:4px}::highlight(md-find-hit){background-color:var(--md-find-hit);color:var(--md-find-text)}::highlight(md-find-current){background-color:var(--md-find-current);color:var(--md-find-text)}';
  const fragment = DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: forbidden,
    FORBID_ATTR: ['srcset', 'background', 'poster', 'contenteditable', 'autofocus', 'tabindex'],
    ALLOW_DATA_ATTR: false,
    SANITIZE_NAMED_PROPS: true,
  });
  for (const node of fragment.querySelectorAll('*')) {
    if (node.hasAttribute('style')) {
      const input = node.style,
        output = document.createElement('span').style;
      for (const key of input) {
        const value = input.getPropertyValue(key);
        if (
          styleProperties.test(key) &&
          !/url\s*\(|var\s*\(|env\s*\(|expression\s*\(|[\\@]/i.test(value)
        )
          output.setProperty(key, value);
      }
      node.removeAttribute('style');
      if (output.cssText) node.setAttribute('style', output.cssText);
    }
    if (node.tagName === 'IMG' && !readEmbeddedImage(node.getAttribute('src') ?? '')) {
      const fallback = document.createElement('span');
      fallback.className = 'offline-image';
      fallback.textContent = `Image unavailable offline${node.alt ? ': ' + node.alt : ''}`;
      node.replaceWith(fallback);
    } else if (node.tagName !== 'IMG') node.removeAttribute('src');
    if (node.tagName === 'A') {
      const url = safeLink(node.getAttribute('href') ?? '');
      node.removeAttribute('href');
      if (url) {
        node.href = url;
        node.target = '_blank';
        node.rel = 'noopener noreferrer';
        node.addEventListener('click', (event) => {
          if (!reading && !event.ctrlKey && !event.metaKey) event.preventDefault();
        });
      }
    }
  }
  if (!fragment.childNodes.length)
    fragment.append(document.createTextNode('[HTML content excluded from preview]'));
  shadow.append(style, fragment);
  return host;
}

export class HTMLWidget extends WidgetType {
  constructor(root, reading = false) {
    super();
    this.root = root;
    this.reading = reading;
  }
  eq(other) {
    return (
      this.root.raw === other.root.raw &&
      this.root.block === other.root.block &&
      this.reading === other.reading
    );
  }
  toDOM() {
    const dom = createHTMLDOM(this.root.raw, this.root.block, this.reading);
    dom.dataset.mdSourceLength = this.root.to - this.root.from;
    return dom;
  }
  ignoreEvent() {
    return true;
  }
}
