import * as React from "react";

/** Tiny, safe Markdown subset for AI replies (headings, bullets, bold). Builds React nodes; never injects HTML. */
function inline(text: string, keyBase: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong> : <React.Fragment key={`${keyBase}-${i}`}>{part}</React.Fragment>,
  );
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];

  const flush = (key: number) => {
    if (!list.length) return;
    blocks.push(
      <ul key={`ul-${key}`} className="ms-5 list-disc space-y-1.5 marker:text-primary">
        {list.map((item, i) => (
          <li key={i}>{inline(item, `li-${key}-${i}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  lines.forEach((raw, i) => {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)/) ?? line.match(/^\d+[.)]\s+(.*)/);
    if (bullet) return void list.push(bullet[1]);
    flush(i);
    if (!line) return;
    const heading = line.match(/^#{1,4}\s+(.*)/);
    if (heading) blocks.push(<h3 key={i} className="pt-2 text-base font-semibold first:pt-0">{inline(heading[1], `h-${i}`)}</h3>);
    else blocks.push(<p key={i}>{inline(line, `p-${i}`)}</p>);
  });
  flush(lines.length);

  return <div className={className ?? "space-y-3 text-sm leading-relaxed"}>{blocks}</div>;
}
