import Link from "next/link";
import type { FiltroAcoes } from "@/lib/consultas";

export function FiltroAcoesLinks({ base, atual }: { base: string; atual: FiltroAcoes }) {
  const opcoes: [FiltroAcoes, string][] = [
    ["abertas", "Em aberto"],
    ["concluidas", "Concluídas e descartadas"],
    ["todas", "Todas"],
  ];
  return (
    <nav aria-label="Filtrar ações" className="flex flex-wrap gap-1.5">
      {opcoes.map(([v, r]) => (
        <Link
          key={v}
          href={`${base}?status=${v}`}
          aria-current={v === atual ? "true" : undefined}
          className={`rounded-md px-3 py-1.5 text-sm font-semibold ${v === atual ? "bg-placa-2 text-texto" : "text-apagado hover:text-texto"}`}
        >
          {r}
        </Link>
      ))}
    </nav>
  );
}
