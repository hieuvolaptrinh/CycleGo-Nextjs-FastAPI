import { Fragment, type ReactNode } from "react";

// Render common answer formatting as React text, without interpreting HTML.
function inlineText(text: string): ReactNode {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={index} className="rounded-sm bg-navy-50 px-1 py-0.5 font-mono text-caption text-navy-700">{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function AdminAnswer({ text }: { text: string }) {
  return (
    <div className="min-w-0 space-y-3 text-body-sm leading-relaxed text-fg [overflow-wrap:anywhere]">
      {text.split(/(```[^\n]*\n[\s\S]*?```)/g).map((section, index) => {
        if (!section.trim()) return null;
        if (section.startsWith("```")) {
          const code = section.slice(section.indexOf("\n") + 1, -3).trimEnd();
          return <pre key={index} className="max-w-full overflow-x-auto rounded-md border border-border bg-bg p-3 text-caption"><code>{code}</code></pre>;
        }
        return (
          <Fragment key={index}>
            {section.trim().split(/\n\s*\n/).map((paragraph, p) => {
              const lines = paragraph.split("\n");
              if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
                return <ul key={p} className="list-disc space-y-1 pl-5">{lines.map((line, i) => <li key={i}>{inlineText(line.replace(/^\s*[-*]\s+/, ""))}</li>)}</ul>;
              }
              if (lines.every((line) => /^\s*\d+[.)]\s+/.test(line))) {
                return <ol key={p} start={Number.parseInt(lines[0], 10)} className="list-decimal space-y-1 pl-5">{lines.map((line, i) => <li key={i}>{inlineText(line.replace(/^\s*\d+[.)]\s+/, ""))}</li>)}</ol>;
              }
              return <div key={p} className="space-y-1">{lines.map((line, i) => /^#{1,6}\s+/.test(line)
                ? <p key={i} className="font-semibold">{inlineText(line.replace(/^#{1,6}\s+/, ""))}</p>
                : <p key={i}>{inlineText(line)}</p>)}</div>;
            })}
          </Fragment>
        );
      })}
    </div>
  );
}
