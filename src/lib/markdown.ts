/**
 * Minimal markdown subset for client-side rendering: the /admin draft preview,
 * the runtime blog index, and the 404 shim for database-only post pages.
 *
 * Escape first, then transform: every raw character is neutralised before the
 * small set of inline/block rules adds tags, so the output can never carry
 * user-authored markup. The build-time pipeline (remark via Astro) renders the
 * full language; this is a preview-fidelity subset on purpose.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function inlineMarkdown(value: string): string {
  return value
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" rel="noopener noreferrer">$1</a>'
    );
}

export function renderMarkdown(source: string): string {
  return escapeHtml(source)
    .split(/\n{2,}/)
    .map((block) => {
      if (block.startsWith('```')) {
        const code = block.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '');
        return `<pre><code>${code}</code></pre>`;
      }
      const heading = /^(#{1,4}) (.*)$/.exec(block);
      if (heading) {
        const level = heading[1]?.length ?? 1;
        return `<h${level}>${inlineMarkdown(heading[2] ?? '')}</h${level}>`;
      }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(block)) {
        return '<hr>';
      }
      // escapeHtml runs first, so a quoted line starts with &gt;.
      const quoteLines = block.split('\n');
      if (quoteLines.every((line) => /^&gt;\s?/.test(line))) {
        const inner = quoteLines.map((line) => line.replace(/^&gt;\s?/, '')).join('<br>');
        return `<blockquote><p>${inlineMarkdown(inner)}</p></blockquote>`;
      }
      if (/^\d+\. /m.test(block)) {
        const items = block
          .split('\n')
          .filter((line) => /^\d+\. /.test(line))
          .map((line) => `<li>${inlineMarkdown(line.replace(/^\d+\. /, ''))}</li>`)
          .join('');
        return `<ol>${items}</ol>`;
      }
      if (/^[-*] /m.test(block)) {
        const items = block
          .split('\n')
          .filter((line) => /^[-*] /.test(line))
          .map((line) => `<li>${inlineMarkdown(line.replace(/^[-*] /, ''))}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      return `<p>${inlineMarkdown(block.replace(/\n/g, '<br>'))}</p>`;
    })
    .join('');
}