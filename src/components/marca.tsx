export function Cacto({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 76" className={className} aria-hidden="true">
      <g stroke="#5fa36d" strokeLinecap="round" fill="none">
        <path d="M32 70V12" strokeWidth="14" />
        <path d="M25 42H17a5 5 0 0 1-5-5V24" strokeWidth="9" />
        <path d="M39 34h8a5 5 0 0 0 5-5V16" strokeWidth="9" />
      </g>
      <g stroke="#8fc79a" strokeWidth="1.6" strokeLinecap="round" opacity="0.6">
        <path d="M29 16v50M35 16v50" />
      </g>
      <path d="M14 72h36" stroke="#c2562a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Cacto className="h-9 w-8 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="font-titulo text-[17px] tracking-wide text-texto">Delícias do Sertão</span>
        {!compacta && <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-apagado">Gestão</span>}
      </span>
    </span>
  );
}
