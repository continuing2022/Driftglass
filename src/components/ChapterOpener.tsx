import type { ReactNode } from 'react';

export type ChapterTone = 'blue' | 'periwinkle' | 'sand' | 'pink';

export interface ChapterStat {
  value: string | number;
  label: string;
}

interface ChapterOpenerProps {
  num: string;
  kicker: string;
  titleId: string;
  title: string;
  display: [string, string];
  lead: string;
  tone: ChapterTone;
  stats?: ChapterStat[];
  actions?: ReactNode;
}

/**
 * Compact Risograph zine masthead. Connects each section to Figure 1's
 * print-poster language (bold ink borders, offset shadows, spot-color grid,
 * geometric star & tilted index stamp) without overwhelming the content below.
 */
export function ChapterOpener({
  num,
  kicker,
  titleId,
  title,
  display,
  lead,
  tone,
  stats = [],
  actions,
}: ChapterOpenerProps) {
  return (
    <header className="chapter" data-tone={tone}>
      <div className="page-width chapter-inner">
        <div className="chapter-copy">
          <div className="chapter-eyebrow-row">
            <div className="chapter-tag">
              <b>{num}</b>
              <span>/ {kicker}</span>
            </div>
            <span className="chapter-en-stamp" aria-hidden="true">
              {display[0]} <em>{display[1]}</em>
            </span>
          </div>

          <div className="chapter-headline-group">
            <h2 id={titleId} className="chapter-title">
              {title}
              <span>.</span>
            </h2>
            <p className="chapter-lead">{lead}</p>
          </div>

          {actions && <div className="chapter-actions">{actions}</div>}
        </div>

        <div className="chapter-side">
          <div className="chapter-stamp-card">
            <span className="chapter-art-star" aria-hidden="true" />
            <div className="chapter-stamp-watermark" aria-hidden="true">
              <span>CHAPTER</span>
              <strong>{num}</strong>
            </div>
            {stats.length > 0 && (
              <dl className="chapter-stats">
                {stats.map((stat) => (
                  <div key={stat.label}>
                    <dt>{stat.label}</dt>
                    <dd>{stat.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export function Marquee({ items, tone = 'ink' }: { items: string[]; tone?: 'ink' | 'pink' }) {
  const row = [...items, ...items];
  return (
    <div className="marquee" data-tone={tone} aria-hidden="true">
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <span className="marquee-group" key={copy}>
            {row.map((item, index) => (
              <span key={`${copy}-${index}`}>
                {item}
                <i>✶</i>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
