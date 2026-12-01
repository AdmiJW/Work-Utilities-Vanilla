import { expect, test } from '@playwright/test';
import { moveWorkspaceToOfflineFile, openApp, startSession } from './helpers/application.js';

const positions = (pane) => pane.evaluate(({ scrollTop, scrollLeft }) => [scrollTop, scrollLeft]);
const expectPosition = (pane, position) => expect.poll(() => positions(pane)).toEqual(position);
const setPosition = (pane, [top, left]) =>
  pane.evaluate((node, { top, left }) => node.scrollTo(left, top), { top, left });
const editor = (page, label) => page.getByRole('textbox', { name: label, exact: true });
const scroller = (page, label) => editor(page, label).locator('..');

async function fillEditor(page, label, source) {
  await editor(page, label).evaluate((node, source) => {
    const view = node.cmTile.root.view;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } });
  }, source);
}

test('tool editors restore independent offsets after tab switches, close and workspace reload', async ({
  page,
}) => {
  await openApp(page);
  const longText = Array.from(
    { length: 120 },
    (_, index) => `Line ${index} ${'x'.repeat(230)}`,
  ).join('\n');
  const cases = [
    ['SQL Formatter', 'SQL Formatter 01', [['SQL editor', [370, 150]]]],
    ['Markdown Editor', 'Markdown Editor 01', [['Markdown editor', [630, 0]]]],
    ['JSON Formatter', 'JSON Formatter 01', [['JSON editor', [310, 200]]]],
    ['JSON Formatter', 'JSON Formatter 02', [['JSON editor', [840, 95]]]],
    [
      'Diff Checker',
      'Diff Checker 01',
      [
        ['Left text', [260, 70]],
        ['Right text', [410, 135]],
      ],
    ],
  ];
  const tabs = page.getByRole('tablist', { name: 'Tool sessions' });
  const tab = (name) => tabs.getByRole('tab', { name, exact: true });
  for (const [tool, , panes] of cases) {
    await startSession(page, tool);
    for (const [label] of panes)
      await fillEditor(
        page,
        label,
        label === 'Markdown editor' ? 'Short line\n'.repeat(120) : longText,
      );
    for (const [label, position] of panes) {
      const pane = scroller(page, label);
      await setPosition(pane, position);
      await expectPosition(pane, position);
    }
    await page.keyboard.press('ControlOrMeta+s');
    await expect(page.locator('.save-status')).toHaveText('All changes saved');
  }
  for (const [, name, panes] of cases) {
    await tab(name).click();
    for (const [label, position] of panes) await expectPosition(scroller(page, label), position);
  }

  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(page.locator('.diff-status')).toHaveText('Texts are identical.');
  await setPosition(scroller(page, 'Left text'), [790, 70]);
  await expectPosition(scroller(page, 'Right text'), [790, 135]);
  await tab('SQL Formatter 01').click();
  await tab('Diff Checker 01').click();
  await expectPosition(scroller(page, 'Left text'), [790, 70]);
  await expectPosition(scroller(page, 'Right text'), [790, 135]);
  await tab('Markdown Editor 01').click();
  await page.getByRole('button', { name: 'Close Markdown Editor 01', exact: true }).click();
  await page.getByRole('button', { name: 'Open session library', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Session library', exact: true });
  await library.getByRole('button', { name: 'Reopen Markdown Editor 01', exact: true }).click();
  await expectPosition(scroller(page, 'Markdown editor'), [630, 0]);
  await page.reload();
  await expectPosition(scroller(page, 'Markdown editor'), [630, 0]);
  await tab('Diff Checker 01').click();
  await expectPosition(scroller(page, 'Right text'), [790, 135]);
  await tab('JSON Formatter 02').click();
  await expectPosition(scroller(page, 'JSON editor'), [840, 95]);
  await tab('SQL Formatter 01').click();
  await expectPosition(scroller(page, 'SQL editor'), [370, 150]);
  await setPosition(scroller(page, 'SQL editor'), [520, 115]);
  await page.reload();
  await expectPosition(scroller(page, 'SQL editor'), [520, 115]);
});

test('wrapped Markdown keeps the same text and offset at the top after reopening', async ({
  page,
}) => {
  await openApp(page);
  await startSession(page, 'Markdown Editor');
  await fillEditor(
    page,
    'Markdown editor',
    Array.from({ length: 140 }, (_, index) =>
      index % 5 === 0
        ? `## Heading ${index}`
        : `Line ${index} ${'variable width '.repeat(index % 26)}`,
    ).join('\n\n'),
  );
  const pane = scroller(page, 'Markdown editor');
  const reference = () =>
    pane.evaluate(async (node) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const view = node.querySelector('.cm-content').cmTile.root.view;
      const line = view.lineBlockAtHeight(node.scrollTop - view.documentPadding.top);
      return [line.from, Math.round(node.scrollTop - line.top)];
    });
  await setPosition(pane, [5503, 0]);
  const offset = await reference();
  expect(offset[0]).toBeGreaterThan(0);
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page.locator('.save-status')).toHaveText('All changes saved');
  await page.reload();
  await expect.poll(reference).toEqual(offset);
});

test('Analyzer restores its source and each result sheet through switching and backup restore', async ({
  page,
}, info) => {
  await openApp(page);
  await startSession(page, 'DER/DPR Output Analyzer');
  const source = editor(page, 'Execution output');
  const viewport = page.locator('.grid-area .ag-grid-viewport');
  const columns = Array.from({ length: 9 }, (_, index) => `Value${index}`).join(',');
  const rows = Array.from({ length: 125 }, (_, index) =>
    Array.from({ length: 9 }, () => `${index} ${'value '.repeat(7)}`).join('|'),
  ).join('\n');
  await source.fill(
    `SQL Statement Run: --1SELECT ${columns} FROM dbo.First;\n${rows}\nSQL Statement Run: --1SELECT ${columns} FROM dbo.Second;\n${rows}`,
  );
  await page.getByRole('button', { name: 'Analyze output', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export Excel', exact: true })).toBeEnabled();
  const sourceToggle = page.getByRole('button', { name: 'Source output', exact: true });
  await sourceToggle.click();
  await expect(source).toBeVisible();
  await setPosition(source, [420, 145]);
  await expectPosition(source, [420, 145]);
  await sourceToggle.click();
  await sourceToggle.click();
  await expectPosition(source, [420, 145]);
  const sheets = page.getByRole('tablist', { name: 'Result sheets', exact: true });
  const first = sheets.getByRole('tab', { name: /^First/ });
  const second = sheets.getByRole('tab', { name: /^Second/ });
  await setPosition(viewport, [520, 210]);
  await expectPosition(viewport, [520, 210]);
  await second.click();
  await setPosition(viewport, [760, 305]);
  await expectPosition(viewport, [760, 305]);
  await first.click();
  await expectPosition(viewport, [520, 210]);
  await second.click();
  await expectPosition(viewport, [760, 305]);
  await startSession(page, 'SQL Formatter');
  await page.getByRole('tab', { name: 'Output Analyzer 01', exact: true }).click();
  await expectPosition(source, [420, 145]);
  await expectPosition(viewport, [760, 305]);
  await moveWorkspaceToOfflineFile(page, info);
  await expectPosition(source, [420, 145]);
  await expectPosition(viewport, [760, 305]);
  await first.click();
  await expectPosition(viewport, [520, 210]);
});
