/**
 * Fixture runner for the markdown editor toolbar helpers: selection wrapping
 * and line-prefix toggling must keep the text well-formed and leave the
 * selection somewhere sane. Run: node --experimental-strip-types scripts/verify-markdown-editor.ts
 */
import assert from 'node:assert/strict';
import { insertDivider, toggleLinePrefix, wrapSelection } from '../src/lib/markdown-editor.ts';

let passed = 0;
function check(name: string, run: () => void): void {
  run();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check('wrapSelection wraps the selected text and keeps it selected', () => {
  const out = wrapSelection('hello world', 6, 11, '**', '**');
  assert.equal(out.value, 'hello **world**');
  assert.equal(out.selStart, 8);
  assert.equal(out.selEnd, 13);
});

check('wrapSelection at an empty selection inserts an empty pair at the caret', () => {
  const out = wrapSelection('abc', 3, 3, '`', '`');
  assert.equal(out.value, 'abc``');
  assert.equal(out.selStart, 4);
  assert.equal(out.selEnd, 4);
});

check('toggleLinePrefix prefixes every touched line', () => {
  const out = toggleLinePrefix('one\ntwo\nthree', 0, 13, '- ');
  assert.equal(out.value, '- one\n- two\n- three');
});

check('toggleLinePrefix expands a mid-line selection to whole lines', () => {
  const out = toggleLinePrefix('alpha\nbeta', 3, 6, '> ');
  assert.equal(out.value, '> alpha\n> beta');
});

check('toggleLinePrefix removes the prefix when every line already has it', () => {
  const out = toggleLinePrefix('- one\n- two', 0, 9, '- ');
  assert.equal(out.value, 'one\ntwo');
});

check('toggleLinePrefix leaves blank lines untouched', () => {
  const out = toggleLinePrefix('one\n\ntwo', 0, 7, '* ');
  assert.equal(out.value, '* one\n\n* two');
});

check('toggleLinePrefix with strip replaces a heading level instead of stacking', () => {
  const out = toggleLinePrefix('## old', 0, 6, '### ', /^#{1,6} /);
  assert.equal(out.value, '### old');
});

check('toggleLinePrefix keeps the selection over the edited block', () => {
  const out = toggleLinePrefix('alpha\nbeta', 0, 10, '- ');
  assert.equal(out.selStart, 0);
  assert.equal(out.selEnd, out.value.length);
});

check('insertDivider pads with blank lines so the rule stands alone', () => {
  const atEnd = insertDivider('para', 4, 4);
  assert.equal(atEnd.value, 'para\n\n---');
  const between = insertDivider('para\n\ntail', 6, 6);
  assert.equal(between.value, 'para\n\n---\n\ntail');
  const singleBreak = insertDivider('para\ntail', 5, 5);
  assert.equal(singleBreak.value, 'para\n\n---\n\ntail');
});

console.log(`${passed}/${passed} fixtures passed`);