import React from 'react';

interface MarkdownRendererProps {
  markdown: string;
}

function renderInline(text: string): React.ReactNode[] {
  // Tokenize [label](url), `code`, **bold**, and bare URLs
  const tokens = text.split(/(\[[^\]]+\]\(https?:\/\/[^)]+\)|`[^`]+`|\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    const mdLink = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (mdLink) {
      return (
        <a
          key={i}
          href={mdLink[2]}
          target="_blank"
          rel="noreferrer"
          className="text-indigo-700 underline decoration-cyan-400/40 underline-offset-4 hover:text-indigo-800"
        >
          {mdLink[1]}
        </a>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[0.84em] text-indigo-800 border border-black/10"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-stone-950">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\//.test(tok)) {
      return (
        <a
          key={i}
          href={tok}
          target="_blank"
          rel="noreferrer"
          className="text-indigo-700 underline decoration-cyan-400/40 underline-offset-4 hover:text-indigo-800 break-all"
        >
          {tok}
        </a>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ markdown }) => {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      idx++;
      continue;
    }

    // Code block ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim() || 'code';
      const codeLines: string[] = [];
      idx++;
      while (idx < lines.length && !lines[idx].trim().startsWith('```')) {
        codeLines.push(lines[idx]);
        idx++;
      }
      idx++; // skip closing ```
      blocks.push(
        <div
          key={`code-${idx}`}
          className="my-4 overflow-hidden rounded-sm border border-black/12 bg-stone-100 shadow-inner"
        >
          <div className="flex items-center justify-between border-b border-black/8 bg-black/[0.04] px-4 py-1.5 text-[11px] font-mono uppercase tracking-wider text-stone-600">
            <span>{lang}</span>
            <span className="flex gap-1.5">
              <span className="h-2 w-2 rounded-full bg-black/15" />
              <span className="h-2 w-2 rounded-full bg-black/15" />
            </span>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-stone-900">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${idx}`} className="my-5 border-black/10" />);
      idx++;
      continue;
    }

    // Markdown Table
    if (trimmed.startsWith('|') && idx + 1 < lines.length && lines[idx + 1].trim().startsWith('|')) {
      const tableRows: string[][] = [];
      while (idx < lines.length && lines[idx].trim().startsWith('|')) {
        const rawRow = lines[idx].trim();
        const cells = rawRow
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
        // skip separator row |---|---|
        if (!cells.every((c) => /^[-:\s]*$/.test(c))) {
          tableRows.push(cells);
        }
        idx++;
      }
      if (tableRows.length > 0) {
        const [header, ...body] = tableRows;
        blocks.push(
          <div
            key={`tbl-${idx}`}
            className="my-4 overflow-x-auto rounded-sm border border-black/12 bg-black/[0.03]"
          >
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-black/10 bg-black/[0.05] text-stone-950">
                <tr>
                  {header.map((h, ci) => (
                    <th key={ci} className="px-3.5 py-2.5 font-medium">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-stone-950">
                {body.map((r, ri) => (
                  <tr key={ri} className="hover:bg-black/[0.03]">
                    {r.map((c, ci) => (
                      <td key={ci} className="px-3.5 py-2.5">
                        {renderInline(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'mt-6 mb-3 text-xl font-semibold tracking-tight text-stone-950'
          : level === 2
          ? 'mt-5 mb-2.5 text-lg font-semibold tracking-tight text-stone-950'
          : level === 3
          ? 'mt-4 mb-2 text-base font-medium text-indigo-900'
          : 'mt-3 mb-1.5 text-sm font-medium text-stone-950';
      blocks.push(
        <div key={`h-${idx}`} className={cls}>
          {renderInline(text)}
        </div>
      );
      idx++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (idx < lines.length && lines[idx].trim().startsWith('>')) {
        quoteLines.push(lines[idx].trim().replace(/^>\s?/, ''));
        idx++;
      }
      blocks.push(
        <blockquote
          key={`q-${idx}`}
          className="my-3.5 rounded-r-xl border-l-2 border-indigo-500 bg-cyan-400/[0.06] px-4 py-2.5 text-sm leading-relaxed text-indigo-800"
        >
          {quoteLines.map((ql, qi) => (
            <p key={qi}>{renderInline(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // List items (- or 1.)
    if (/^([-*+]|\d+\.)\s+/.test(trimmed)) {
      const items: string[] = [];
      while (idx < lines.length && /^([-*+]|\d+\.)\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^([-*+]|\d+\.)\s+/, ''));
        idx++;
      }
      blocks.push(
        <ul key={`ul-${idx}`} className="my-3 space-y-1.5 pl-4 text-sm leading-relaxed text-stone-950">
          {items.map((it, ii) => (
            <li key={ii} className="relative pl-3 before:absolute before:left-0 before:top-2 before:h-1.5 before:w-1.5 before:rounded-full before:bg-cyan-300/70">
              {renderInline(it)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${idx}`} className="my-2.5 text-sm leading-7 text-stone-950">
        {renderInline(trimmed)}
      </p>
    );
    idx++;
  }

  return <div className="space-y-1">{blocks}</div>;
};
