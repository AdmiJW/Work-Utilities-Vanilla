# Work Utilities Vanilla

A portable, browser-only workspace for SQL Server scripts, DER/DPR execution output, Markdown documents, text comparisons, and JSON formatting. The production application is **one self-contained HTML file** with JavaScript, CSS, icons, libraries, background workers, and license notices. Application processing uses no backend, CDN, account, analytics, or network connection.

This is an independent repository alongside **Work-Utilities-Angular**. It starts with its own saved sessions; it does not read or migrate the Angular application's browser database.

## Open the application

1. Obtain the repository's [index.html](index.html), `dist/work-utilities.html`, or choose **Workspace → Download offline app** on the hosted application.
2. Save the HTML somewhere you can keep it, then open it in desktop **Chrome or Edge**.
3. Use any tool, including file imports and exports, without internet access. No installation, local server, extension, PWA, or DevTools is required.

The download action produces an empty application file. It does not embed the currently displayed SQL, results, or workspace. Saved sessions are handled separately by Browser storage, a connected workspace file, and workspace backups.

Native **Save Page As** may also be used with an HTML save format. **HTML only** is suitable because all application resources are inline. Saving a live page as **Webpage, complete** can also capture currently rendered content; prefer **Download offline app** for a clean application copy. A saved copy clears its serialized interface before opening the workspace. The automated portable-file tests exercise downloading and reopening the complete HTML; a native Save As check on the managed corporate browsers is part of the manual acceptance checklist below.

### Copy the application from GitHub

The complete built application is committed as [index.html on GitHub](https://github.com/AdmiJW/Work-Utilities-Vanilla/blob/master/index.html). To create a local copy:

1. Open that file and select **Raw**, or open the [raw HTML directly](https://raw.githubusercontent.com/AdmiJW/Work-Utilities-Vanilla/master/index.html).
2. Select all and copy the entire raw text into a plain-text editor.
3. Save it as `index.html` using UTF-8 encoding and **All files** as the file type, so the editor does not add `.txt`.
4. Open the saved file in Chrome or Edge. The libraries and workers are already embedded.

Use the raw contents when copying: GitHub may omit the normal preview for large files, and [its Raw view provides the complete file](https://docs.github.com/en/repositories/working-with-files/using-files/viewing-and-understanding-files#viewing-or-copying-the-raw-file-content). Raw contents are served from `raw.githubusercontent.com`, which must be accessible in the browser.

## Use the tools

### SQL Formatter

- Start a session from the sidebar. **Open SQL** or drop one `.sql` file onto the editor. An empty session imports directly; otherwise choose **Replace all**, **Insert at cursor**, or **Cancel**. The session name stays unchanged.
- CodeMirror provides local SQL Server highlighting, line numbers, folding, search/replace, word navigation, selections, and undo/redo. Ctrl+F searches; Ctrl+H replaces; Ctrl+Z undoes; Ctrl+Y or Ctrl+Shift+Z redoes. Tab indents current/selected lines by four spaces; Shift+Tab removes up to four spaces. Escape then Tab moves keyboard focus out of the editor.
- **Prettify** retains comments and formats Transact-SQL with four-space indentation.
- **One-line** removes comments, collapses whitespace outside quoted values, keeps each statement on one physical line, adds its final semicolon, and places one blank line between statements. Statements must already be separated with semicolons. SELECT, INSERT, UPDATE, DELETE, CTEs, and nested expressions are supported.
- Procedural scripts, GO batches, malformed quoting, and physical newlines inside quoted values are rejected instead of silently rewritten. SQL is never executed.
- **Word Wrap** changes display only. **Export SQL** downloads the current text exactly, using the editable export filename. LF/CRLF conventions and file-import undo are preserved. Dragging a file over the editor shows a visible import overlay.
- **DER CONCAT template** opens the bundled SQL script. Use **Copy SQL** to take it into your DER workflow.

### Unit Test screenshots

SQL Formatter's **Unit Test** button opens a collapsible, resizable right panel; narrow screens use an overlay. Paste images with **Ctrl+V while the panel is focused**, upload PNG/JPEG files, or drop one or more images. There is no automatic clipboard polling. Preview images at full size, reorder them with the up/down controls, or remove individual images.

**Export Unit Test** creates one worksheet containing only the screenshots, in order, at original pixel dimensions with 24 px gaps. There is no cropping, captioning, or image rewriting. The same filename field controls both SQL and unit-test exports: `PT-C-DER112233-01` produces `PT-C-DER112233-01.sql` and `UT-PT-C-DER112233-01.xlsx`.

Images persist with the session and workspace backups. Replacing or editing SQL, changing filenames, or closing a tab does not remove them. Permanently deleting a session removes its stored images. The panel's width and visibility are remembered. Export is disabled until an image exists; processing uses an embedded worker with foreground fallback.

### DER/DPR Output Analyzer

Paste execution output, use **Open TXT**, or drop one `.txt` file onto the source section. TXT imports support replacement, insertion at the captured selection, cancellation, and undo. UTF-8 and BOM-marked UTF-16 files are decoded locally; invalid encodings leave current content intact.

Select **Analyze output** to create a sheet for every SELECT, including repeated tables and zero-row results. The first successful analysis collapses the source input. Editing the input clears row highlights and marks results stale until analysis runs again.

- Column recovery supports CONCAT/CONCAT_WS and ordinary SELECT lists, aliases, joins, CTEs, nested expressions, TOP, and DISTINCT. Computed columns retain their aliases or full expressions; qualified names remain qualified.
- Wildcards and unrecoverable projections infer `Column 1…N` from the widest returned pipe-delimited row. All fallback rows are retained; absent trailing fields display as empty, and inconsistent rows retain their raw text in Diagnostics. Known-projection mismatches remain diagnostics rather than guessed data. Unknown projections with zero rows do not invent columns.
- **Search this table** filters the selected statement using a case-insensitive literal phrase within any individual data cell. It combines with column filters and reports matching rows. Search is remembered per statement; Clear removes only the search. It does not search other result tables or change export contents.
- **Download Markdown** and **Download CSV** export every row of the active SELECT sheet in its original order. Markdown includes the SQL statement above the table. CSV contains column headers and data.
- Select a data cell and use **Highlight row** to set or clear its color. Highlights are saved with the session and included in Excel exports.
- Double-click a data-result tab or press F2 to rename it inline. Defaults use the source/table name, with suffixes for duplicates, or `Statement #N` when no reliable source name exists. Custom names are used for Excel worksheets and survive reopening/reanalysis when the trimmed SQL is unchanged, matching repeated statements by occurrence. Statements and Diagnostics keep fixed labels.
- Pipe characters inside valid JSON fields are retained. Leading zeros, long numbers, whitespace, dates, and JSON escaping remain text. Sorting and filtering use text semantics.
- Non-SELECT statements appear under **Statements**. Unsupported projections and malformed records retain their raw source under **Diagnostics**.
- Double-click a cell, or press Enter on a focused cell, to inspect it. Once open, clicks and keyboard navigation update the inspector. The edge toggle reopens the last selected cell.
- Tree and Pretty views support **Shallow** and **Deep** decoding, including nested string inspection and back navigation. Inspection preserves numeric tokens and duplicate JSON properties. Deep decoding stops at the existing 32-layer string budget. Raw copy and exports retain the original value.
- The whole inspector scrolls on short screens, including its controls. Tree/Pretty retain 180px minimum height and their own scrolling. Raw-value resizing, manual collapsing, and desktop width resizing remain available, including in the narrow overlay.
- Ordinary non-JSON text receives a readable explanation and retains raw copying. The hidden-inspector toggle sits near the results area's bottom. Analyzer notices have a dismiss button.

The protocol is documented in [sql_output_format.md](sql_output_format.md). Synthetic SQL and all nine analyzer examples are in [examples](examples/).

### Markdown Editor

- **Live Preview** edits Markdown in one surface: inline syntax appears only when the caret/selection touches that formatted span; block prefixes reveal on their active line. **Source** shows all Markdown; **Reading** is fully formatted and read-only. Mode changes preserve content and undo history.
- Use headings, emphasis, links, quotes, lists, task checkboxes, tables, fenced code, and dividers. The toolbar and Ctrl+B / Ctrl+I / Ctrl+K apply formatting at the selection. With no selection, bold/italic/strike/code toggle the entire enclosing span and preserve the caret. The next press formats only its word. Selections affect only selected text, preserving surrounding formatting. Use the **View** menu to toggle the formatting toolbar, open **Find**, or expand the reading column with **Wide**. Ctrl+F opens or focuses Find and can use selected text. Ctrl+H expands Replace in editable modes. Escape closes Find. Find includes case/whole-word/regex controls, navigation, replacement, and capped match counts. Closing retains its query and options for the open session.
- **Tab / Shift+Tab** indent/outdent current or selected lines by four spaces in all three tools, including Markdown code blocks. Reading mode keeps focus navigation; Escape then Tab leaves an editor. Markdown list edits are guarded: an item needs a preceding sibling to indent, root outdent is blocked, and items with unselected children cannot move. Continuation text follows its item; explicitly selected groups change atomically. Mixed list types are allowed, but invalid four-space changes are blocked with a brief explanation.
- Type a backtick with plain text selected on one logical line to wrap it in inline code in Live Preview, Source, or a table cell. The text stays selected. Visual wraps are fine. Selections through Markdown elements and ordinary caret typing use the normal insertion behavior.
- Click a table cell to edit inline Markdown with a caret at the hit position. Up/Down traverse wrapped lines; entering another cell lands at the end of its first/last visible line. Right at the end moves to the next cell at its start; Left at the start moves to the previous cell at its end. These wrap across rows and exit at table boundaries without modifying source. Shift+arrows select within the cell. Tab / Shift+Tab select the entire destination cell; typing replaces it and Left/Right collapse to its start/end; final-cell Tab adds a row and first-cell Shift+Tab exits backward. Enter moves down; Escape exits. Missing trailing cells are materialized only when edited. Right-click a cell (or use Shift+F10/the menu key) for row, column, and alignment commands, all sharing document undo. Columns size to content, wrap at document width, and scroll horizontally only when their minimum widths cannot fit. Live Preview preserves a blank separator when starting a paragraph immediately below a table.
- **Shift+Enter** and multiline paste create in-cell lines stored as safe `<br>` tokens. Inline code is split into valid spans around breaks; breaks inside link/image destinations are rejected atomically. Existing break-tag spelling is preserved by unrelated edits. Cells support inline formatting and line breaks; merged cells and block content are excluded.
- Use **Open Markdown** in **Markdown actions** or drop one .md, .markdown, or .txt file. Empty sessions load directly; otherwise choose Replace, Insert, or Cancel. The same menu contains **Add image**, **Copy Markdown**, and **Export Markdown**. Copy and export include canonical source. UTF-8 exports preserve LF/CRLF style; untouched Markdown is not autoformatted.
- Add, paste, or drop original PNG/JPEG images, embedded in Markdown for portable offline documents. Each new image is limited to 5 MiB / 16 megapixels; new imports and image insertions must fit within 20 MiB of Markdown. Existing saved/restored oversized documents remain openable and exportable. Image controls edit alt text, replace, and remove.
- Remote/relative images show placeholders without requests. Static HTML supports ordinary inline/block elements, nested containers, HTML tables, details/summary, embedded PNG/JPEG images, safe links, and simple inline presentation styles. Insert or edit HTML in **Source**; Live Preview rejects direct HTML entry. Each complete outermost root is a non-editable unit, deleted with its descendants in one undoable action; siblings remain separate. Malformed HTML stays literal. HTML tables are static; Markdown cells support inline HTML. Preview sanitization excludes scripts, handlers, forms, frames, global CSS, SVG/MathML, custom elements, and external resources, while Source and exports preserve original markup.
- SQL, JavaScript/TypeScript, JSON, Python, HTML, CSS, C# (`cs`, `csharp`, `c#`), and Bash (`bash`, `sh`, `shell`) highlighting is bundled. Unknown languages stay plain text. Math, Mermaid, wiki links, rich HTML paste, image resizing/captions, and HTML/PDF export are outside this version.
- **Find** highlights visible matches in all three modes, including rendered tables and HTML. The current match has a stronger highlight. When preview hides the matched source text, Find marks its location.
- **Line numbers** default on in Source and Live Preview. **Table of contents** defaults off and opens a floating outline of Markdown headings. Click a heading to jump or use its chevron to fold its branch. **Collapse all** and **Expand all** act on the entire outline. Line numbers, panel visibility, and branch choices are remembered per document.
- Use the floating **Go to top** and **Go to bottom** buttons to jump to the first or last line. In Source and Live Preview, the caret moves with you. All modes allow about 20 text lines of visual space after the final content without adding blank source lines.
- Documents, view mode, width, selection, and scroll use normal sessions, autosave, and backups. Existing workspace backups remain supported.

### Diff Checker

Enter or paste text in the numbered **Left** and **Right** editors. **Compare** aligns the changes, highlights changed text, and links vertical scrolling. Case, whitespace, and the final newline count as differences. Windows and Unix line endings compare alike. Editing either pane clears the comparison. Both texts save with the session.

### JSON Formatter

Paste JSON into the numbered editor and choose **Format** or **One-line**. Choose 1 to 8 spaces for indentation. The default is 2 spaces, and each saved session remembers its choice. Formatting preserves token spelling, key order, and numeric precision. Use Undo to restore the previous text. Invalid JSON produces an error beside the editor.

### Excel export

**Export Excel includes every valid parsed row in original order**, regardless of grid sorting or filtering. SELECT sheets include the original SQL, run marker, row counts, and headers. `_Statements` and `_Diagnostics` are included when applicable.

Every recoverable data range is a real **Excel Table** with filters and banded rows; SQL metadata stays above it. Known zero-row results have header-only tables. Unknown zero-row projections retain metadata and an explanation without fabricated columns. Result tabs and Excel worksheets share names, with a 31-character limit and validation when renaming. Table headers are made nonempty and unique and limited to 255 characters; data values are unchanged.

Data cells are literal Excel text, including values beginning with `=`. There is no numeric/date conversion or scientific notation. Excel's row, column, cell-length, and line-feed limits are validated before download. Oversized exports are blocked with sheet/row/column details; original data is retained without truncation.

## Saving and interaction

The workspace adapts to desktop and tablet widths. Below 1024 CSS pixels, the header navigation button opens the tools and Session Library, and secondary tool commands move into labeled menus. The **Workspace** menu contains backup import and export, the offline app download, Browser compatibility, and Debug.

**Ctrl+S** (Cmd+S on macOS) immediately saves the active session in Browser mode or the entire workspace in File mode, including with no active tab. It also commits valid focused filename/tab-name drafts while preserving focus. Renaming an inactive tab saves that session too. Inline feedback identifies the saved session; memory-only mode and storage errors remain visible. Use export actions for portable files and workspace backups.

Dialogs, menus, panels, sidebar changes, and tool switches use subtle motion. Animations follow the system reduced-motion preference; typing, selections, cursor movement, and direct panel resizing remain immediate.

### Workspace file persistence

Use the top-navigation **Browser / File** control. Browser (IndexedDB) is the initial default. File offers **Create from current workspace** or **Open existing workspace file**. One JSON file contains all tools, retained/closed sessions, screenshots, exact source, tabs, filenames, and settings. File mode uses one **10-second idle delay**, with no additional debounce. The header identifies the filename and unsaved/saving/saved/error state; Saved means the write stream closed successfully. Full-file saves rewrite the complete workspace, so large image-heavy workspaces can take longer.

In Browser mode, **Open existing workspace file** validates and opens the chosen file directly after saving the current workspace to Browser storage. If the current sessions are in memory only, use **Create from current workspace** or export a backup first. Returning to Browser asks before replacing different stored data. A previously chosen file can be reused without another picker when its handle/permission survives. Replacing different file contents requires confirmation. Last mode and file handle are remembered separately from backups. File mode can restore automatically with permission, or shows Reconnect/Use Browser storage. **If corporate policy clears browser data, choose File, then Open existing workspace file after reopening.** The JSON remains on disk, but the browser loses its remembered handle.

Permission/disk errors preserve drafts and expose Retry, Reconnect, Save As, and recovery export. External changes stop writes until you explicitly overwrite, reload, or save elsewhere. The existing single-window guard remains; file checking cannot prevent every simultaneous cross-browser write. File mode never silently falls back to IndexedDB. Unsaved edits request the browser leave-page warning; closing-page writes remain best effort. Wait for Saved or press Ctrl+S before closing. If pickers are unavailable or enterprise policy blocks access, Browser storage and manual workspace import/export remain available.

## Tabs, sessions, and backups

- Tabs are independent. Hover over a truncated tab label to see its full name. Double-click or press F2 to rename inline. Enter or blur commits and Escape cancels. Arrow/Home/End keys navigate. Drag horizontally to reorder. Right-click or press Shift+F10 to open the tab menu for closing, renaming, and deleting tabs. **Delete** asks for confirmation on a saved session and discards an untouched tab immediately. Menus support keyboard navigation, Escape, and outside-click dismissal.
- Tools that export files have an independent export basename with a fixed extension. It initially matches the tab name; subsequent tab renames do not change it. Replacement imports adopt the imported basename until the export filename has been manually customized. Insertion, cancelled imports, and failed imports leave it unchanged. Legacy sessions default to their saved tab name.
- New tabs stay temporary until you add content, import a file, attach a screenshot, or change the tab or export name. Closing or reloading discards temporary tabs. Changes to saved sessions autosave **10 seconds after the last edit** and flush when closed. A failed batch-close save leaves the selected tabs open.
- With no tabs open, the homepage shows up to eight recent saved sessions. First meaningful changes, explicit switching, reopening, and initial restoration record viewing time. Entries without viewing history use their update or creation time and show **Updated**.
- In **Session Library**, create nested folders and move sessions by dragging them or using **Move** and **Move selected**. Search spans the library and shows each match’s folder path. Confirming folder deletion removes all descendants and closes their open tabs.
- Use **New session folder** in the top navigation to choose where newly retained sessions go. The workspace remembers this choice in Browser storage, its connected file, and its backups. Library root is the default. A tab takes the selected folder when it first qualifies for saving.
- Source text, tool preferences, and scroll positions in the main panes are persisted per session. Each Analyzer result sheet remembers its own position as the results are rebuilt on reopen. Editor undo history lasts while its tool session remains open; it is not included in backups. Output-source undo uses bounded snapshots: up to 100 entries with a 64 MB budget, retaining the latest undo pair even for a larger edit.
- **Export workspace** includes retained sessions and their options, open-tab order, folder organization, theme, and sidebar settings. It also recovers in-memory edits and screenshots when autosaving fails.
- **Import workspace** validates a versioned JSON backup and asks before replacing the current workspace exactly. It does not merge sessions. Invalid or unsupported backups leave the existing workspace intact; persistent replacement is transactional.

Browser storage is specific to the browser profile and its handling of local files. Moving, renaming, replacing files, or clearing browser data can affect access to saved sessions. Export a workspace backup before moving or updating the application. If sessions are absent afterward, import that backup.

When storage is blocked, the application displays **Memory only** and remains usable. Export a backup before closing. When background workers are blocked or fail to start, processing falls back to the foreground with a visible reduced-performance message. Large foreground operations can temporarily slow the interface.

Use one editing window for each browser workspace. Supported browser locks enforce this; if locking is unavailable, the application displays that limitation.

## Compatibility and updates

**Browser compatibility** shows the application/version and labeled, colored chips for autosave and background processing. Background processing is unverified until a worker starts or falls back. Dependency notices remain embedded in the HTML without a license section in the dialog. Clipboard denial for text copying opens selected text for Ctrl+C.

**Debug** opens a built-in catalog grouped into SQL Formatter, Output Analyzer, and Markdown Editor. It includes the three SQL examples, nine analyzer examples, and focused regression cases. Markdown has six embedded examples covering the full showcase, typography/blocks, code languages, visual tables, offline links/images, and navigation/search. Their source files are in [examples/markdown-editor](examples/markdown-editor/). Choosing a case creates a fresh, saved session with predefined names, source, options, and synthetic screenshots where relevant; analyzer cases open with prepared results. All fixtures are embedded in the HTML. Existing sessions are not replaced, and custom template management is not included.

Updates are manual: export a workspace backup, obtain the new HTML, replace the local application file, and reopen it. Retain the same location where possible. There are no service workers, background update requests, or automatic reloads.

For the corporate-laptop acceptance test, use both managed Chrome and Edge without DevTools:

1. Open the local HTML with the network disconnected.
2. Type and paste SQL/output and check responsiveness.
3. Import SQL/TXT and export SQL/Excel; reopen the downloaded files.
4. Close/reopen a tool, reload the HTML, and restore a workspace backup.
5. Exercise native HTML Save Page As and reopen that copy.
6. Select File, create a workspace JSON, change each tool and a screenshot, wait for the 10-second save, then verify Ctrl+S.
7. Restart the managed browser, reconnect if prompted, and repeat after browser-data clearing using Open existing workspace file. Confirm the JSON restores the full workspace.
8. Test denied/moved-file access, Save As recovery, an external file modification, and switching back to Browser. Verify that enterprise policy permits the native pickers and writing to the selected folder.

Corporate browser/endpoint filtering can still affect a local page. The application does not alter browser security settings. The completed file is supplied for this final environment-specific test after development verification.

## Develop and build

Development requires **Node 24**, npm, and Chrome/Edge. These tools are needed only on the development computer.

```sh
npm ci
npm start
```

The development preview rebuilds both self-contained HTML copies when source changes. For a release:

```sh
npm run check
npm run preview
```

Open [127.0.0.1:4273](http://127.0.0.1:4273), or open `dist/work-utilities.html` or `index.html` directly. `npm run build` generates both files with identical contents. The root `index.html` is tracked for GitHub access; `dist/` remains ignored. Always rebuild after application changes and commit the regenerated `index.html` with the source changes before pushing to GitHub. Do not edit the generated HTML directly. Packages are locked through npm and embedded during the build; end users do not download dependencies separately. Current output is approximately 5 MB before HTTP compression.

The source uses JavaScript modules for maintainability. esbuild emits classic inline JavaScript with code splitting disabled. Worker bundles are embedded as data and instantiated through Blob URLs. CSS, SVG icons, and license notices are embedded too. The artifact's content security policy disallows application network connections. No runtime dependency on the Angular repository exists.

### Architecture

`src/app` is organized by feature: `workspace`, `sessions`, `sql-formatter`, `output-analyzer`, `markdown-editor`, `sql-language`, `file-transfer`, `appearance`, and `portable-app`. Each feature introduces the components, state, functions, adapters, and workers it needs. `shared` contains small DOM/dialog/icon/background-task primitives.

Cross-feature imports use `public-api.js`; the boundary check enforces dependency direction. Stores publish explicit change events. Components retain their editor/grid state while detached for inactive tabs and dispose on closure. Worker jobs are revision-guarded and cancelled when superseded. Keep functions and files focused, with descriptive names; about 250 lines per source file is a review guideline.

The vanilla database is `work-utilities-vanilla`. IndexedDB version 3 preserves the version-2 binary `sessionImages` store and adds `storageConnections` for mode/file-handle metadata, upgrading earlier versions in place. Connection metadata is not cleared by workspace replacement and is never exported. Document schema version remains 1 with optional filename/image metadata. In Browser mode, screenshot bytes are loaded on demand and are not rewritten during ordinary text autosaves. File mode stores complete workspace snapshots including all retained image payloads. Document/image persistence and permanent deletion are transactional. Workspace backups use `format: "work-utilities-workspace"` with version 3 for folder organization and version 2 for flat libraries. Imports accept versions 1 through 3. Restoration validates references and image metadata before replacing the workspace transactionally. Future schema changes must include deliberate compatibility handling.

### Verification

```sh
npm test
npm run lint
npm run check:boundaries
npm run format:check
npm run build
npm run test:e2e
```

The browser suite runs Chrome and Edge in direct-file and hosted modes. Set `PLAYWRIGHT_CHANNEL=chrome` or `msedge`, and optionally `TEST_MODE=file` or `hosted`, to select a subset. `TEST_BASE_URL` can target an already running local container. The preview server starts automatically when hosted tests need it.

File-persistence automation substitutes the OS picker: hosted tests use native cloneable file handles, while direct-file tests use a handle-contract fixture backed by an external test file because OPFS is unavailable for `file://`. The managed-browser checklist above verifies the native picker, corporate permissions, and actual restart/data-clearing behavior.

Coverage includes exact SQL/JSON/Excel data, all protocol fixtures, session races and lifecycle failures, backup replacement, unavailable storage/workers/clipboard, downloaded-file offline use, short-screen scrolling, themes, and a 50,000-row representative 20 MB file. Generated reports, screenshots, fixtures, and metrics go into ignored `artifacts/` and `test-results/`; they can be removed after review.

Verified for the Markdown and file-persistence update on **11 November 2026**: `npm run check` passed lint, **101 feature-boundary checks**, formatting, **129 unit tests across 26 files**, and the self-contained production build. All **75 browser workflows** were verified in Chrome and Edge, hosted and direct-file (**300 scenarios**). The full two-worker run passed 298 scenarios; two legacy DOM assertions were updated for the additional storage notice/compatibility row, and both passed the focused `--last-failed` run. Coverage includes native hosted handles, external-file direct-file fixtures, reconnect after clearing workspace storage, exact screenshot bytes, save/conflict recovery, mode switching, atomic HTML rendering/deletion, selected-cell Tab navigation, automatic table sizing, caret-based formatting, view preferences, code highlighting, and narrow dark layouts. The production dependency audit reports zero known vulnerabilities. Both generated HTML copies have identical SHA-256 hashes. Native picker permissions and restart behavior on the managed corporate laptop remain the manual checklist above.

Verified for the indentation and table-editing update on **9 November 2026**: `npm run check` passed lint, **95 feature-boundary checks**, formatting, **107 unit tests across 23 files**, and the offline production build. Browser-specific `npm run test:e2e` runs passed all **65 browser workflows in Chrome and Edge in both direct-file and hosted modes (260 checks)**. Coverage includes four-space indentation across all three tools, guarded list nesting and atomic selections, table caret entry and boundary navigation, multiline paste and inline-code splitting, source mappings through search/images/undo, exact source and LF/CRLF preservation, and the updated offline Debug examples. Existing saving, motion, image/import/export, storage recovery, and workspace backup regressions also passed. The regenerated root `index.html` is byte-identical to `dist/work-utilities.html`.

Earlier baseline verification on **27 October 2026**: lint, 70 feature-boundary checks, formatting, **80 unit tests across 17 files**, and the production build passed. All **36 browser workflows passed in Chrome and Edge in both direct-file and hosted modes (144 checks)**, without retries or skipped cases. Focused checks also cover retaining search text when switching sheets before the debounce expires. Coverage includes native Ctrl+V screenshots, upload/drop/reordering, original image bytes and dimensions in Excel, real Excel Tables, generic SELECT fallback, renamed sheets, independent filenames, v1/v2 backups, invalid-image protection, failed-deletion recovery, memory-only/foreground operation, both themes, short-screen scrolling, and offline workspace transfer. The Docker build ran the same quality and unit checks on Linux. Chrome and Edge exercised SQL, unit-test, and result exports against the local container; health, UID 101, HTML checksum equivalence, cache headers, and missing-file responses were checked. The dependency audit reported zero known vulnerabilities. Managed-browser/native Save As checks remain the manual acceptance checklist above. Generated verification artifacts are removed from the delivered repository; the commands above regenerate them.

## Container

```sh
docker build -t work-utilities-vanilla:local .
docker run --rm -p 8080:8080 work-utilities-vanilla:local
```

The multi-stage Dockerfile installs locked dependencies, runs the quality/unit/build checks, and serves the resulting HTML through unprivileged Nginx on port 8080. It includes a health check, revalidates the HTML, and returns 404 for unknown paths. No application volumes or server-side session storage are required. Deployment, domain, HTTPS, and reverse-proxy configuration are managed separately.

## Existing limits

Arbitrary unescaped pipes in ordinary text and NULL values omitted by CONCAT_WS cannot always be reconstructed. The supported projection shape and existing SQL/Excel limitations remain as documented above. Very large inputs remain subject to browser memory. Automatic request/domain SQL filenames, CONCAT generation, range copying, and grid editing remain deferred.
