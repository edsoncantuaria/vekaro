import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

const significant = (text: string) => text.replace(/[^A-Za-z0-9]/g, "").length;

function caretAfter(text: string, count: number): number {
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (seen === count) return i;
    if (/[A-Za-z0-9]/.test(text[i])) seen += 1;
  }
  return text.length;
}

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> & {
  value: string;
  mask: (raw: string) => string;
  onChange: (masked: string) => void;
};

/** Campo com máscara que mantém o cursor no lugar ao editar no meio. */
export function MaskedInput({ value, mask, onChange, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && caret.current !== null && document.activeElement === el) {
      el.setSelectionRange(caret.current, caret.current);
    }
    caret.current = null;
  });
  return (
    <input
      {...rest}
      ref={ref}
      value={value}
      onChange={(e) => {
        const raw = e.target.value;
        const at = e.target.selectionStart ?? raw.length;
        const next = mask(raw);
        caret.current =
          at >= raw.length
            ? next.length
            : caretAfter(next, significant(raw.slice(0, at)));
        onChange(next);
      }}
    />
  );
}
