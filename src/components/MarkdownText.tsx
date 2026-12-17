import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1C1917]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[#EDE8DF] px-1.5 py-0.5 font-mono text-xs text-[#1C1917]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-md border border-[#D4CCB8] bg-[#1C1917] text-[#FAF8F5]">
      <div className="flex items-center justify-between border-b border-[#34302C] px-3 py-1.5 text-[11px] text-[#D4CCB8]">
        <span className="font-mono uppercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-[#FAF8F5] hover:bg-[#2C2825]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownText({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let inCodeFence = false;
  let codeLang = '';
  let codeLines: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol
          key={`${keyPrefix}-ol`}
          className="my-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[#3F3A36]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`${keyPrefix}-ul`}
          className="my-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-[#3F3A36]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      flushList(`code-${index}`);
      if (!inCodeFence) {
        inCodeFence = true;
        codeLang = trimmed.slice(3).trim();
        codeLines = [];
      } else {
        blocks.push(
          <CodeBlock
            key={`cb-${index}`}
            language={codeLang}
            code={codeLines.join('\n')}
          />
        );
        inCodeFence = false;
        codeLang = '';
        codeLines = [];
      }
      return;
    }

    if (inCodeFence) {
      codeLines.push(rawLine);
      return;
    }

    const line = rawLine.trimEnd();
    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    const orderedMatch = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) flushList(`l-${index}`);
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(`l-${index}`);
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(`l-${index}`);

    if (!line.trim()) {
      blocks.push(<div key={`sp-${index}`} className="h-2" />);
      return;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h3-${index}`}
          className="mt-3 mb-1 font-sans text-sm font-semibold text-[#1C1917]"
        >
          {renderInline(line.slice(4))}
        </h4>
      );
      return;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3
          key={`h2-${index}`}
          className="mt-3 mb-1 font-display text-base font-semibold text-[#1C1917]"
        >
          {renderInline(line.slice(3))}
        </h3>
      );
      return;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={`h1-${index}`}
          className="mt-3 mb-1.5 font-display text-lg font-semibold text-[#1C1917]"
        >
          {renderInline(line.slice(2))}
        </h2>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="text-sm leading-relaxed text-[#3F3A36]">
        {renderInline(line)}
      </p>
    );
  });

  if (inCodeFence && codeLines.length > 0) {
    blocks.push(
      <CodeBlock key="cb-end" language={codeLang} code={codeLines.join('\n')} />
    );
  }
  flushList('end');

  return <div className="space-y-1">{blocks}</div>;
}
