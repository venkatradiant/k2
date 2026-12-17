import { Fragment, type ReactNode } from 'react';

/**
 * Tiny, safe markdown renderer for assistant replies: paragraphs, **bold**,
 * `code`, bullet and numbered lists, and ---. Builds React nodes directly and
 * never injects HTML.
 */
function inline(text: string, keyPrefix: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .filter(Boolean)
    .map((part, i) => {
      const key = `${keyPrefix}-${i}`;
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
      return <Fragment key={key}>{part}</Fragment>;
    });
}

export function Markdown({ content }: { content: string }) {
  const blocks: ReactNode[] = [];
  // Cast so TypeScript doesn't narrow `list` to null for the closures below.
  let list = null as { ordered: boolean; items: string[] } | null;
  let para: string[] = [];

  const flushPara = () => {
    if (!para.length) return;
    const k = `p-${blocks.length}`;
    const lines = para;
    blocks.push(
      <p key={k}>
        {lines.map((l, i) => (
          <Fragment key={i}>
            {i > 0 && <br />}
            {inline(l, `${k}-${i}`)}
          </Fragment>
        ))}
      </p>,
    );
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const k = `l-${blocks.length}`;
    const items = list.items.map((it, i) => <li key={i}>{inline(it, `${k}-${i}`)}</li>);
    blocks.push(list.ordered ? <ol key={k}>{items}</ol> : <ul key={k}>{items}</ul>);
    list = null;
  };

  for (const raw of content.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (/^-{3,}$/.test(line.trim())) {
      flushPara();
      flushList();
      blocks.push(<hr key={`hr-${blocks.length}`} />);
    } else if (bullet ?? numbered) {
      flushPara();
      const ordered = Boolean(numbered);
      if (list?.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)?.[1] ?? '');
    } else if (line.trim() === '') {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();

  return <div className="prose-chat">{blocks}</div>;
}
