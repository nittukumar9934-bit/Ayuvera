import { Bold, Eye, Heading, Italic, List, Type } from 'lucide-react';
import { type ReactNode, useMemo, useRef, useState } from 'react';

type FontKey = 'sans' | 'serif' | 'mono';

const FONT_CLASS_MAP: Record<FontKey, string> = {
  sans: 'font-sans',
  serif: 'font-display text-[1.18em] leading-[1.35]',
  mono: 'font-mono text-[0.9em]',
};

const FONT_OPTIONS: { id: FontKey; label: string }[] = [
  { id: 'sans', label: 'Classic Sans' },
  { id: 'serif', label: 'Editorial Serif' },
  { id: 'mono', label: 'Monospace' },
];

const ALLOWED_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 'h3', 'p', 'ul', 'ol', 'li', 'br', 'span', 'div']);

function parseSafeFont(val: string | null): FontKey | null {
  if (val === 'serif' || val === 'sans' || val === 'mono') return val;
  return null;
}

function renderDomNode(node: ChildNode, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  const children: ReactNode[] = [];
  el.childNodes.forEach((child, idx) => {
    children.push(renderDomNode(child, `${key}-${idx}`));
  });

  if (!ALLOWED_TAGS.has(tag)) {
    return <span key={key}>{children}</span>;
  }

  const fontKey = parseSafeFont(el.getAttribute('data-font'));
  const fontClass = fontKey ? FONT_CLASS_MAP[fontKey] : '';

  switch (tag) {
    case 'br':
      return <br key={key} />;
    case 'b':
    case 'strong':
      return (
        <strong key={key} className={`font-semibold text-[#1A211D] ${fontClass}`}>
          {children}
        </strong>
      );
    case 'i':
    case 'em':
      return (
        <em key={key} className={`italic ${fontClass}`}>
          {children}
        </em>
      );
    case 'u':
      return (
        <span key={key} className={`underline underline-offset-4 ${fontClass}`}>
          {children}
        </span>
      );
    case 'h3':
      return (
        <h3
          key={key}
          className={`${fontKey ? FONT_CLASS_MAP[fontKey] : 'font-display text-2xl sm:text-3xl'} font-medium text-[#1A211D] mt-5 mb-2 first:mt-0`}
        >
          {children}
        </h3>
      );
    case 'ul':
      return (
        <ul key={key} className={`list-disc pl-5 space-y-1.5 my-3 ${fontClass}`}>
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol key={key} className={`list-decimal pl-5 space-y-1.5 my-3 ${fontClass}`}>
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} className={`leading-relaxed ${fontClass}`}>
          {children}
        </li>
      );
    case 'p':
    case 'div':
      return (
        <p key={key} className={`leading-relaxed my-2.5 first:mt-0 last:mb-0 ${fontClass}`}>
          {children}
        </p>
      );
    case 'span':
      return (
        <span key={key} className={fontClass}>
          {children}
        </span>
      );
    default:
      return <span key={key}>{children}</span>;
  }
}

/**
 * Safely renders rich formatted product descriptions (bold, italic, headings,
 * bullet lists, and font styles) into pure React elements — zero dangerouslySetInnerHTML.
 * Also understands plain text line breaks and "- " bullet lines automatically.
 */
export function RichDescription({
  content,
  className = 'text-sm sm:text-base text-[#56605A] leading-relaxed',
}: {
  content: string;
  className?: string;
}) {
  const rendered = useMemo(() => {
    const raw = (content || '').trim();
    if (!raw) return null;

    // Normalize simple markdown-style bullets (- item) and line breaks when text has no HTML block tags
    const hasHtml = /<\/?(b|strong|i|em|u|h3|p|ul|ol|li|br|span|div)[\s>]/i.test(raw);
    let normalizedHtml = raw;

    if (!hasHtml) {
      const lines = raw.split(/\r?\n/);
      const blocks: string[] = [];
      let bulletBuffer: string[] = [];

      const flushBullets = () => {
        if (bulletBuffer.length > 0) {
          blocks.push(`<ul>${bulletBuffer.map((item) => `<li>${item}</li>`).join('')}</ul>`);
          bulletBuffer = [];
        }
      };

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          flushBullets();
          continue;
        }
        const escaped = trimmed
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const withInline = escaped
          .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
          .replace(/\*(.+?)\*/g, '<i>$1</i>');

        if (/^[-•]\s+/.test(trimmed)) {
          bulletBuffer.push(withInline.replace(/^[-•]\s+/, ''));
        } else {
          flushBullets();
          blocks.push(`<p>${withInline}</p>`);
        }
      }
      flushBullets();
      normalizedHtml = blocks.join('');
    } else {
      // Preserve single newlines cleanly outside lists
      normalizedHtml = normalizedHtml.replace(/\r?\n(?![^<]*<\/?(li|ul|ol))/g, '<br />');
    }

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(`<div>${normalizedHtml}</div>`, 'text/html');
      const root = doc.body.firstElementChild;
      if (!root) return <p>{raw}</p>;
      const nodes: ReactNode[] = [];
      root.childNodes.forEach((child, idx) => {
        nodes.push(renderDomNode(child, `rt-${idx}`));
      });
      return nodes;
    } catch {
      return <p>{raw}</p>;
    }
  }, [content]);

  return <div className={className}>{rendered}</div>;
}

interface RichTextEditorProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  maxLength?: number;
  placeholder?: string;
}

export function RichTextEditor({
  label,
  value,
  onChange,
  maxLength = 8000,
  placeholder = 'Write your product story or ad description. Select text and click Bold, Bullet List, Heading, or Font.',
}: RichTextEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [selectedFont, setSelectedFont] = useState<FontKey>('sans');

  const wrapSelection = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`.slice(0, maxLength));
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`.slice(
      0,
      maxLength
    );
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const applyBulletList = () => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}\n<ul>\n<li>First benefit</li>\n<li>Second benefit</li>\n</ul>`.slice(0, maxLength));
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end).trim();
    const lines = selected
      ? selected.split(/\r?\n/).map((l) => l.replace(/^[-•]\s+/, '').trim()).filter(Boolean)
      : ['Benefit one', 'Benefit two'];
    const html = `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>`;
    const next = `${value.slice(0, start)}${html}${value.slice(end)}`.slice(0, maxLength);
    onChange(next);
    window.requestAnimationFrame(() => el.focus());
  };

  const applyFont = (font: FontKey) => {
    setSelectedFont(font);
    wrapSelection(`<span data-font="${font}">`, '</span>', 'Styled text');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs text-[#56605A]">{label}</label>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-[11px] text-[#56605A] tabular-nums">
            {value.length}/{maxLength}
          </span>
          <button
            type="button"
            onClick={() => setMode(mode === 'write' ? 'preview' : 'write')}
            className="inline-flex items-center gap-1 font-medium text-[#1B3B2F] hover:underline cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{mode === 'write' ? 'Preview' : 'Edit'}</span>
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="border border-[#E2DFD6] bg-white">
        <div className="flex flex-wrap items-center gap-1 p-1.5 border-b border-[#E2DFD6] bg-[#FAF9F6]">
          <button
            type="button"
            title="Bold selected text"
            onClick={() => wrapSelection('<b>', '</b>', 'bold text')}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#1A211D] hover:bg-white border border-transparent hover:border-[#E2DFD6] cursor-pointer"
          >
            <Bold className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bold</span>
          </button>
          <button
            type="button"
            title="Italic selected text"
            onClick={() => wrapSelection('<i>', '</i>', 'italic text')}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#1A211D] hover:bg-white border border-transparent hover:border-[#E2DFD6] cursor-pointer"
          >
            <Italic className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Italic</span>
          </button>
          <button
            type="button"
            title="Add heading"
            onClick={() => wrapSelection('<h3>', '</h3>', 'Section Headline')}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#1A211D] hover:bg-white border border-transparent hover:border-[#E2DFD6] cursor-pointer"
          >
            <Heading className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Heading</span>
          </button>
          <button
            type="button"
            title="Create bullet list from selected lines"
            onClick={applyBulletList}
            className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-[#1A211D] hover:bg-white border border-transparent hover:border-[#E2DFD6] cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bullets</span>
          </button>

          <span className="w-px h-5 bg-[#E2DFD6] mx-1" aria-hidden="true" />

          <div className="inline-flex items-center gap-1.5 px-1.5">
            <Type className="w-3.5 h-3.5 text-[#56605A]" />
            <select
              value={selectedFont}
              onChange={(e) => applyFont(e.target.value as FontKey)}
              aria-label="Apply font style to selected text"
              className="h-8 px-2 text-xs bg-white border border-[#E2DFD6] text-[#1A211D] cursor-pointer"
            >
              {FONT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Font: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {mode === 'write' ? (
          <textarea
            ref={textareaRef}
            rows={7}
            maxLength={maxLength}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full p-3.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-[#1B3B2F] resize-y"
          />
        ) : (
          <div className="p-4 min-h-[168px] bg-white">
            {value.trim() ? (
              <RichDescription content={value} />
            ) : (
              <p className="text-xs text-[#56605A]">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#56605A]">
        Highlight any words and click <b>Bold</b>, <i>Italic</i>, <b>Heading</b>, <b>Bullets</b>, or pick a <b>Font</b>—your formatting renders cleanly on the individual product advertisement page.
      </p>
    </div>
  );
}
