/**
 * Pure text-manipulation helpers for the account dashboard's markdown editor
 * toolbar. Browser-agnostic — value + selection indices go in, new value +
 * selection indices come out — so scripts/verify-markdown-editor.ts can pin
 * them under plain Node. The page script only applies the result to the
 * <textarea>.
 */

export interface EditResult {
  value: string;
  selStart: number;
  selEnd: number;
}

/** Wrap the selection (or insert an empty pair at the caret), keeping the inner text selected. */
export function wrapSelection(
  value: string,
  selStart: number,
  selEnd: number,
  before: string,
  after: string
): EditResult {
  const selected = value.slice(selStart, selEnd);
  const next = value.slice(0, selStart) + before + selected + after + value.slice(selEnd);
  return {
    value: next,
    selStart: selStart + before.length,
    selEnd: selStart + before.length + selected.length,
  };
}

/**
 * Insert a horizontal rule at the caret, padding with blank lines as needed so
 * the block splitter sees a standalone `---` line (a rule glued to the
 * surrounding text would render as a paragraph instead).
 */
export function insertDivider(value: string, selStart: number, selEnd: number): EditResult {
  const before = value.slice(0, selStart);
  const after = value.slice(selEnd);
  const lead =
    before === '' ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  const trail =
    after === '' ? '' : after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n';
  const text = `${lead}---${trail}`;
  const next = before + text + after;
  const caret = selStart + text.length;
  return { value: next, selStart: caret, selEnd: caret };
}

/**
 * Prefix (or unprefix) every line touched by the selection. When every
 * non-blank line already starts with the prefix it is removed instead; blank
 * lines are never marked so paragraphs do not grow stray bullets. `strip`
 * optionally removes a competing prefix first (used for headings, so switching
 * between levels replaces instead of stacking).
 */
export function toggleLinePrefix(
  value: string,
  selStart: number,
  selEnd: number,
  prefix: string,
  strip?: RegExp
): EditResult {
  // Expand to whole lines: a mid-line selection still prefixes its line.
  const lineStart = value.slice(0, selStart).lastIndexOf('\n') + 1;
  const newline = value.indexOf('\n', selEnd);
  const lineEnd = newline === -1 ? value.length : newline;

  const lines = value.slice(lineStart, lineEnd).split('\n');
  const meaningful = lines.filter((line) => line.trim() !== '');
  const allPrefixed =
    meaningful.length > 0 && meaningful.every((line) => line.startsWith(prefix));

  const nextLines = lines.map((line) => {
    if (line.trim() === '') return line;
    if (allPrefixed) return line.slice(prefix.length);
    return prefix + (strip ? line.replace(strip, '') : line);
  });

  const nextBlock = nextLines.join('\n');
  const next = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);
  return {
    value: next,
    // Keep the whole touched block selected so repeated clicks stay predictable.
    selStart: lineStart,
    selEnd: lineStart + nextBlock.length,
  };
}