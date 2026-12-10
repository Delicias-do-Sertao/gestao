/* eslint-disable @next/next/no-img-element */
export function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <img src="/logo-mono.svg" alt="Delícias do Sertão" width={291} height={192} className={compacta ? "h-8 w-auto" : "h-10 w-auto"} />
      <span className="larga border-l border-forte pl-3 text-[11px] font-bold tracking-[0.2em]">Gestão</span>
    </span>
  );
}
