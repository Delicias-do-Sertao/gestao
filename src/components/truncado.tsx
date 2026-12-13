"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Texto numa linha só. Se não couber, corta com "…" e mostra o texto inteiro
 * num tooltip ao passar o mouse, focar com o teclado ou tocar (celular).
 */
export function Truncado({ texto, className = "", fora = "" }: { texto: string; className?: string; fora?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();
  const [cortado, setCortado] = useState(false);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setCortado(el.scrollWidth > el.clientWidth + 1);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [texto]);

  return (
    <span className={`relative block min-w-0 ${fora}`}>
      <span
        ref={ref}
        className={`block truncate ${cortado ? "cursor-help" : ""} ${className}`}
        tabIndex={cortado ? 0 : undefined}
        aria-describedby={cortado && aberto ? id : undefined}
        onMouseEnter={() => cortado && setAberto(true)}
        onMouseLeave={() => setAberto(false)}
        onFocus={() => cortado && setAberto(true)}
        onBlur={() => setAberto(false)}
        onClick={() => cortado && setAberto((a) => !a)}
      >
        {texto}
      </span>
      {cortado && aberto && (
        <span
          id={id}
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-1 w-max max-w-[280px] bg-forte px-2.5 py-1.5 text-sm font-semibold normal-case leading-snug tracking-normal text-white"
        >
          {texto}
        </span>
      )}
    </span>
  );
}
