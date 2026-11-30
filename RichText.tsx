import { useEffect, useRef } from "react";

interface RichTextProps {
  html: string;
  onChange: (html: string) => void;
  docId: string;
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * Uncontrolled contentEditable. The HTML is only written on mount (the parent
 * keys editors by document revision), so autosaving never moves the caret.
 */
export function RichText({
  html,
  onChange,
  docId,
  className,
  placeholder,
  autoFocus,
}: RichTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html || "";
    if (autoFocus) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    // Mount only — the key guarantees this editor belongs to one document/rev.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      className={`rich-text ${className ?? ""}`}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-doc-id={docId}
      data-placeholder={placeholder}
      onInput={(event) => onChangeRef.current(event.currentTarget.innerHTML)}
    />
  );
}
