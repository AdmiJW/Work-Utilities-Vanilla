import { validScrollPositions } from '../functions/validate-document-options.js';

const prefix = 'work-utilities-vanilla:scroll:';

export function readBrowserScroll(document) {
  try {
    const stored = JSON.parse(globalThis.localStorage.getItem(prefix + document.id));
    if (stored?.revision === document.revision && validScrollPositions(stored.positions))
      return { ...document, options: { ...document.options, scrollPositions: stored.positions } };
  } catch {
    // Use the session's saved options when browser storage is unavailable.
  }
  return document;
}

export function writeBrowserScroll(document) {
  try {
    // A navigation can end before the asynchronous session write finishes.
    globalThis.localStorage.setItem(
      prefix + document.id,
      JSON.stringify({ revision: document.revision, positions: document.options.scrollPositions }),
    );
  } catch {
    // The normal session save still contains the latest position.
  }
}

export function removeBrowserScroll(ids) {
  try {
    const storage = globalThis.localStorage;
    if (ids) {
      for (const id of ids) storage.removeItem(prefix + id);
    } else
      for (let index = storage.length - 1; index >= 0; index--) {
        const key = storage.key(index);
        if (key?.startsWith(prefix)) storage.removeItem(key);
      }
  } catch {
    // The workspace can still be updated when browser storage is unavailable.
  }
}
