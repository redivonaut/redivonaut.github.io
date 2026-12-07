/**
 * Fixture runner for the design-token contrast rules.
 * Run: node --experimental-strip-types scripts/verify-contrast.ts
 *
 * Parses the token blocks out of src/styles/global.css so the CSS stays the one
 * home for the values, then checks WCAG contrast per theme.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast, parseColor } from '../src/lib/contrast.ts';

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');

function block(selector: string): string {
  const match = css.match(new RegExp(`${selector.replace('.', '\\.')}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Could not find ${selector} block in global.css`);
  return match[1];
}

function token(source: string, name: string): string {
  const match = source.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing token --${name}`);
  return match[1].trim();
}

const checks: Array<{ name: string; run: () => void }> = [];
const check = (name: string, run: () => void) => void checks.push({ name, run });

for (const theme of [
  { name: 'light', block: block(':root') },
  { name: 'dark', block: block('.dark') },
]) {
  const surface = parseColor(token(theme.block, 'surface'));

  // Text does not sit on --surface alone: cards use --surface-raised and inputs
  // use --surface-sunken. Check each text token against all three so a change
  // that darkens only a raised layer cannot slip through.
  for (const [name, layer] of [
    ['surface', surface],
    ['surface-raised', parseColor(token(theme.block, 'surface-raised'))],
    ['surface-sunken', parseColor(token(theme.block, 'surface-sunken'))],
  ] as const) {
    for (const tokenName of ['ink', 'ink-soft', 'ink-muted', 'danger', 'success']) {
      check(`${theme.name}: --${tokenName} on ${name} >= 4.5:1`, () => {
        const ratio = contrast(parseColor(token(theme.block, tokenName)), layer);
        assert.ok(ratio >= 4.5, `--${tokenName} is ${ratio.toFixed(2)}:1 on ${name}`);
      });
    }

    check(`${theme.name}: --accent on ${name} >= 4.5:1`, () => {
      const ratio = contrast(parseColor(token(theme.block, 'accent')), layer);
      assert.ok(ratio >= 4.5, `--accent is ${ratio.toFixed(2)}:1 on ${name}`);
    });
  }

  check(`${theme.name}: --focus-ring on surface >= 3:1`, () => {
    const ratio = contrast(parseColor(token(theme.block, 'focus-ring')), surface);
    assert.ok(ratio >= 3, `--focus-ring is ${ratio.toFixed(2)}:1`);
  });

  // Hover states are interactive accents, not body text: 3:1 is the bar.
  check(`${theme.name}: --accent-hover on surface >= 3:1`, () => {
    const ratio = contrast(parseColor(token(theme.block, 'accent-hover')), surface);
    assert.ok(ratio >= 3, `--accent-hover is ${ratio.toFixed(2)}:1`);
  });
}

let failed = 0;
for (const { name, run } of checks) {
  try {
    run();
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(error instanceof Error ? error.message : error);
  }
}

console.log(`\n${checks.length - failed}/${checks.length} fixtures passed`);
process.exit(failed === 0 ? 0 : 1);
