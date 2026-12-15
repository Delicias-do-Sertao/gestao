"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", rotulo: "Receita x Custo" },
  { href: "/horarios", rotulo: "Quando a loja vende" },
  { href: "/produtos", rotulo: "Produtos" },
  { href: "/dre", rotulo: "DRE" },
  { href: "/pagamentos", rotulo: "Pagamentos" },
  { href: "/custos", rotulo: "Custos" },
  { href: "/saude", rotulo: "Saúde dos dados" },
];

export function Navegacao() {
  const atual = usePathname();
  return (
    <nav aria-label="Páginas" className="order-last -mx-5 w-[calc(100%+2.5rem)] overflow-x-auto px-5 md:order-none md:mx-0 md:w-auto md:px-0">
      <ul className="flex gap-1">
        {LINKS.map((l) => {
          const ativo = atual === l.href || (l.href !== "/" && atual.startsWith(l.href + "/"));
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap px-3 text-[15px] font-semibold ${ativo ? "bg-forte text-white" : "text-forte hover:bg-placa-2"}`}
              >
                {l.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
