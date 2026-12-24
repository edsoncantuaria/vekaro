import { useEffect, useRef } from "react";

/** Pilha de camadas abertas: Esc fecha só a do topo. */
const stack: { close: () => void }[] = [];

function onKey(event: KeyboardEvent) {
  if (event.key !== "Escape" || stack.length === 0) return;
  event.preventDefault();
  stack[stack.length - 1].close();
}
document.addEventListener("keydown", onKey);

export function useEscapeLayer(active: boolean, onClose: () => void) {
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    if (!active) return;
    const layer = { close: () => latest.current() };
    stack.push(layer);
    return () => {
      stack.splice(stack.indexOf(layer), 1);
    };
  }, [active]);
}

/** Fecha um flutuante (menu, seletor) ao clicar fora ou apertar Esc. */
export function useDismiss<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
) {
  const ref = useRef<T>(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  useEscapeLayer(open, onClose);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node))
        latest.current();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  return ref;
}
