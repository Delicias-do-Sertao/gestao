"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Area } from "@/lib/areas";

export function Abas({ area }: { area: Area }) {
  const path = usePathname();
  const abas = [
    { href: `/area/${area}`, rotulo: "Especialista" },
    { href: `/area/${area}/acoes`, rotulo: "Plano de ação" },
    { href: `/area/${area}/indicadores`, rotulo: "Indicadores" },
    { href: `/memoria?pasta=${area}`, rotulo: "Notas" },
  ];
  return (
    <nav aria-label="Seções da área" className="-mb-px mt-6 flex gap-1 overflow-x-auto">
      {abas.map((a) => {
        const ativo = path === a.href;
        return (
          <Link
            key={a.href}
            href={a.href}
            aria-current={ativo ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 pb-3 pt-1 font-semibold transition-colors ${
              ativo ? "border-laranja text-texto" : "border-transparent text-apagado hover:text-texto"
            }`}
          >
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
