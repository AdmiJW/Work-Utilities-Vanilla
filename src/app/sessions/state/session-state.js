import { createSession } from './session-creation.js';
import { SessionAutosave } from './session-autosave.js';
import { SessionLifecycle } from './session-lifecycle.js';
import { nextViewedAt, recentSessions } from '../functions/session-recency.js';
import { SessionImages } from './session-images.js';
import { normalizeBaseName, sessionFileName } from '../functions/session-filename.js';
import { SessionLibrary } from './session-library.js';
import { emptyToolCounters } from '../../shared/tool-details.js';
import {
  readBrowserScroll,
  removeBrowserScroll,
  writeBrowserScroll,
} from '../adapters/browser-scroll.js';

export class SessionState extends EventTarget {
  constructor(repository) {
    super();
    this.repository = repository;
    this.summaries = [];
    this.documents = new Map();
    this.order = [];
    this.temporary = new Set();
    this.lastSavedActive = null;
    this.counters = emptyToolCounters();
    this.activeId = null;
    this.openingId = null;
    this.openingError = '';
    this.error = '';
    this.ready = false;
    this.busy = false;
    this.navigation = 0;
    this.generation = 0;
    this.appearance = { theme: 'light', collapsed: false };
    this.preferenceQueue = Promise.resolve();
    this.lifecycle = new SessionLifecycle(this);
    this.images = new SessionImages(this);
    this.library = new SessionLibrary(this);
    this.autosave = new SessionAutosave(
      repository,
      () => this.notify(),
      (snapshot) => this.library.savePlacement(snapshot),
    );
  }

  notify() {
    this.dispatchEvent(new Event('change'));
  }
  captureScroll() {
    if (!this.busy) this.dispatchEvent(new Event('capturescroll'));
  }
  get activeSession() {
    return this.summaries.find((item) => item.id === this.activeId);
  }
  get openSessions() {
    return this.order
      .map((id) => this.summaries.find((item) => item.id === id))
      .filter((item) => item?.isOpen);
  }
  get recentSessions() {
    return recentSessions(this.savedSessions);
  }
  get savedSessions() {
    return this.summaries.filter((item) => !this.temporary.has(item.id));
  }
  document(id) {
    return this.documents.get(id);
  }
  async readDocument(id) {
    const document = await this.repository.read(id);
    return document && this.repository.mode === 'browser' ? readBrowserScroll(document) : document;
  }
  workspace({
    order = this.order,
    activeId = this.activeId,
    library = this.library.tree,
    destinationId = this.library.destinationId,
    committedOnly = false,
    savingId,
  } = {}) {
    const uncommitted = (id) =>
      committedOnly && id !== savingId && this.library.pendingPlacements.has(id);
    const savedOrder = order.filter((id) => !this.temporary.has(id) && !uncommitted(id));
    const snapshot = {
      order: savedOrder,
      activeId: savedOrder.includes(activeId)
        ? activeId
        : (savedOrder.find((id) => id === this.lastSavedActive) ?? savedOrder[0] ?? null),
      counters: { ...this.counters },
    };
    if (library.folders.length) {
      snapshot.library = {
        folders: structuredClone(library.folders),
        placements: Object.fromEntries(
          Object.entries(library.placements).filter(([id]) => !uncommitted(id)),
        ),
      };
      if (library.folders.some(({ id }) => id === destinationId))
        snapshot.newSessionFolderId = destinationId;
    }
    return snapshot;
  }
  fail(error) {
    this.error = error.message || 'Browser storage is unavailable.';
    this.notify();
  }

  async initialize() {
    await this.repository.initialize();
    if (await this.persistence?.restoreConnection()) {
      this.ready = true;
      this.notify();
      return;
    }
    await this.load();
    this.ready = true;
    this.notify();
  }

  async load() {
    this.summaries = await this.repository.list();
    const saved = await this.repository.getPreference('workspace');
    this.library.load(saved);
    this.appearance = (await this.repository.getPreference('appearance')) ?? {
      theme: 'light',
      collapsed: false,
    };
    const open = this.summaries.filter((item) => item.isOpen).map((item) => item.id);
    this.order = [...new Set([...(saved?.order ?? []).filter((id) => open.includes(id)), ...open])];
    this.counters = { ...emptyToolCounters(), ...saved?.counters };
    const activeId = this.order.includes(saved?.activeId) ? saved.activeId : this.order[0];
    if (activeId) await this.activate(activeId);
  }

  cancelNavigation() {
    this.navigation++;
    this.openingId = null;
    this.openingError = '';
  }

  adoptWorkspace(backup) {
    this.cancelNavigation();
    if (this.repository.mode === 'browser') removeBrowserScroll();
    this.documents = new Map(structuredClone(backup.documents).map((doc) => [doc.id, doc]));
    this.summaries = structuredClone(backup.summaries);
    this.order = [...backup.workspace.order];
    this.temporary.clear();
    this.library.load(backup.workspace);
    this.counters = { ...emptyToolCounters(), ...backup.workspace.counters };
    this.appearance = structuredClone(backup.appearance);
    this.activeId = backup.workspace.activeId;
    this.lastSavedActive = this.activeId;
    this.images.cache.clear();
    this.error = '';
    this.openingError = '';
    this.generation++;
  }

  create(toolId, name, source = '', initial = {}) {
    this.captureScroll();
    return createSession(this, toolId, name, source, initial);
  }

  async activate(id, recordView = true, persist = true) {
    if (this.busy) return false;
    if (this.activeId === id) {
      this.cancelNavigation();
      this.notify();
      return true;
    }
    if (this.openingId === id || !this.summaries.some((item) => item.id === id)) return false;
    this.captureScroll();
    const request = ++this.navigation;
    this.openingId = id;
    this.openingError = '';
    this.notify();
    try {
      const document = this.document(id) ?? (await this.readDocument(id));
      if (request !== this.navigation) return false;
      if (!document)
        throw new Error(
          'The saved document could not be found. Select the session again to retry.',
        );
      const summary = this.summaries.find((item) => item.id === id);
      if (!summary || this.busy) return false;
      const temporary = this.temporary.has(id);
      const lastViewedAt =
        recordView && !temporary ? nextViewedAt(this.savedSessions) : summary.lastViewedAt;
      this.documents.set(
        id,
        this.document(id) ?? {
          ...document,
          fileBaseName: sessionFileName(document, summary),
          fileNameCustomized: document.fileNameCustomized ?? false,
        },
      );
      this.summaries = this.summaries.map((item) =>
        item.id === id
          ? { ...item, isOpen: true, ...(lastViewedAt === undefined ? {} : { lastViewedAt }) }
          : item,
      );
      if (!summary.isOpen) this.order = [...this.order.filter((item) => item !== id), id];
      this.activeId = id;
      if (temporary) return true;
      this.lastSavedActive = id;
      if (persist) this.persistWorkspace();
      if (recordView || !summary.isOpen) {
        const access = this.repository.recordAccess(id, lastViewedAt);
        this.preferenceQueue = Promise.all([this.preferenceQueue, access])
          .then(() => {})
          .catch((error) => this.fail(error));
      }
      return true;
    } catch (error) {
      if (request === this.navigation)
        this.openingError = error.message || 'This session could not be opened.';
      return false;
    } finally {
      if (request === this.navigation) {
        this.openingId = null;
        this.notify();
      }
    }
  }

  updateSource(id, source, viewOptions) {
    if (this.busy) return;
    const document = this.document(id);
    if (!document || document.source === source) return;
    const options = { ...document.options, ...viewOptions, analyzed: false };
    delete options.rowHighlights;
    this.documents.set(id, {
      ...document,
      source,
      revision: document.revision + 1,
      options,
    });
    this.touch(id, !this.temporary.has(id) || !!source.trim());
  }

  updateDiffText(id, source, rightText) {
    if (this.busy) return;
    const document = this.document(id);
    if (
      !document ||
      (document.source === source && (document.options.rightText ?? '') === rightText)
    )
      return;
    this.documents.set(id, {
      ...document,
      source,
      revision: document.revision + 1,
      options: { ...document.options, rightText },
    });
    this.touch(id, !!(source.trim() || rightText.trim()));
  }

  retainImportedSession(id) {
    if (!this.busy && this.temporary.has(id)) this.touch(id);
  }

  fileName(id) {
    return sessionFileName(
      this.document(id),
      this.summaries.find((item) => item.id === id),
    );
  }

  setFileName(id, value, customized = true) {
    const document = this.document(id);
    const fileBaseName = normalizeBaseName(value);
    if (this.busy || !document || !fileBaseName || (!customized && document.fileNameCustomized))
      return;
    if (document.fileBaseName === fileBaseName && (!customized || document.fileNameCustomized))
      return;
    this.documents.set(id, { ...document, fileBaseName, fileNameCustomized: customized });
    this.touch(id);
  }

  updateOptions(id, options) {
    if (this.busy) return;
    const document = this.document(id);
    if (!document) return;
    if (
      Object.entries(options).every(
        ([key, value]) => JSON.stringify(document.options[key]) === JSON.stringify(value),
      )
    )
      return;
    this.documents.set(id, { ...document, options: { ...document.options, ...options } });
    this.touch(id, false);
  }

  updateScroll(id, scrollPositions) {
    if (this.busy || !this.document(id)) return;
    this.updateOptions(id, { scrollPositions });
    if (this.repository.mode === 'browser' && this.repository.persistent && !this.temporary.has(id))
      writeBrowserScroll(this.document(id));
  }

  rename(id, name) {
    const current = this.summaries.find((item) => item.id === id);
    if (this.busy || !current || !name?.trim() || current.name === name.trim()) return;
    this.summaries = this.summaries.map((item) =>
      item.id === id
        ? {
            ...item,
            legacyFileBaseName: item.legacyFileBaseName ?? this.fileName(id),
            name: name.trim(),
          }
        : item,
    );
    this.touch(id);
    if (!this.document(id)) {
      const summary = this.summaries.find((item) => item.id === id);
      if (summary)
        this.preferenceQueue = this.preferenceQueue
          .then(() => this.repository.saveSummary(summary))
          .catch((error) => this.fail(error));
    }
  }

  touch(id, promote = true) {
    const temporary = this.temporary.has(id);
    const lastViewedAt = temporary && promote ? nextViewedAt(this.savedSessions) : undefined;
    if (temporary) {
      if (!promote) {
        this.notify();
        return;
      }
      this.temporary.delete(id);
      this.library.placeNew(id);
      if (this.activeId === id) this.lastSavedActive = id;
      this.persistWorkspace();
    }
    this.summaries = this.summaries.map((item) =>
      item.id === id
        ? {
            ...item,
            updatedAt: Date.now(),
            ...(lastViewedAt === undefined ? {} : { lastViewedAt }),
          }
        : item,
    );
    const summary = this.summaries.find((item) => item.id === id);
    if (summary && this.document(id))
      this.autosave.schedule(summary, this.document(id), this.images.pending(this.document(id)));
    this.notify();
  }

  reorder(ids) {
    if (
      this.busy ||
      ids.length !== this.order.length ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !this.order.includes(id))
    )
      return;
    const previous = this.workspace().order;
    this.order = [...ids];
    if (this.workspace().order.some((id, index) => id !== previous[index])) this.persistWorkspace();
    this.notify();
  }

  close(id) {
    return this.closeMany([id]);
  }

  saveActive(extraSessionId) {
    if (this.busy || this.openingId) return Promise.resolve({ status: 'busy', ids: [] });
    this.captureScroll();
    if (this.persistence?.mode === 'file')
      return this.persistence.flush().then((success) => ({
        status: success ? 'saved' : 'error',
        ids: [],
        error: this.persistence.error,
      }));
    const ids = [
      ...new Set(
        [this.activeId, extraSessionId].filter(
          (id) => id && !this.temporary.has(id) && this.summaries.some((s) => s.id === id),
        ),
      ),
    ];
    if (!ids.length)
      return Promise.resolve({
        status: this.temporary.has(this.activeId) ? 'temporary' : 'no-session',
        ids: [],
      });
    this.manualSaveIds ??= new Set();
    for (const id of ids) this.manualSaveIds.add(id);
    if (this.manualSavePromise) return this.manualSavePromise;
    const generation = this.generation,
      previousError = this.error;
    this.manualSavePromise = (async () => {
      const saved = new Set();
      while (this.manualSaveIds.size) {
        const batch = [...this.manualSaveIds];
        this.manualSaveIds.clear();
        await this.preferenceQueue;
        if (this.busy || this.generation !== generation) return { status: 'busy', ids: [...saved] };
        if (this.error && this.error !== previousError)
          return { status: 'error', ids: [...saved], error: this.error };
        for (const id of batch) {
          if (!this.summaries.some((s) => s.id === id)) continue;
          if (!(await this.autosave.flush(id)))
            return { status: 'error', ids: [...saved], error: this.autosave.error };
          saved.add(id);
        }
      }
      return { status: this.repository.persistent ? 'saved' : 'memory-only', ids: [...saved] };
    })()
      .catch((error) => ({ status: 'error', ids: [], error: error.message }))
      .finally(() => {
        this.manualSavePromise = null;
        this.manualSaveIds.clear();
      });
    return this.manualSavePromise;
  }
  closeMany(ids) {
    return this.lifecycle.remove(ids, false);
  }
  deleteMany(ids) {
    return this.lifecycle.remove(ids, true);
  }

  queueWorkspaceWrite(write) {
    const task = this.preferenceQueue.then(write);
    this.preferenceQueue = task.catch(() => {});
    return task;
  }

  persistWorkspace() {
    return this.queueWorkspaceWrite(async () => {
      try {
        await this.repository.setPreference('workspace', this.workspace({ committedOnly: true }));
      } catch (error) {
        this.fail(error);
      }
    });
  }

  setAppearance(changes) {
    if (this.busy) return;
    this.appearance = { ...this.appearance, ...changes };
    const snapshot = structuredClone(this.appearance),
      repository = this.repository;
    this.preferenceQueue = this.preferenceQueue
      .then(() => repository.setPreference('appearance', snapshot))
      .catch((error) => this.fail(error));
    this.notify();
  }
}
