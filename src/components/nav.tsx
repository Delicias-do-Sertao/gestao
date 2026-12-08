"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface ItemNav {
  href: string;
  rotulo: string;
  grupo?: string;
}

export function Nav({ itens }: { itens: ItemNav[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-0.5">
      {itens.map((item, i) => {
        const ativo = item.href === "/" ? path === "/" : path === item.href || path.startsWith(item.href + "/");
        const titulo = item.grupo && item.grupo !== itens[i - 1]?.grupo ? item.grupo : null;
        return (
          <div key={item.href}>
            {titulo && <p className="rotulo mb-1.5 mt-5 px-3">{titulo}</p>}
            <Link
              href={item.href}
              aria-current={ativo ? "page" : undefined}
              className={`flex min-h-10 items-center rounded-md px-3 text-[15px] font-semibold transition-colors ${
                ativo ? "bg-placa-2 text-texto shadow-[inset_0_0_0_1px_var(--color-linha)]" : "text-apagado hover:bg-placa hover:text-texto"
              }`}
            >
              {ativo && <span aria-hidden="true" className="mr-2.5 h-1.5 w-1.5 rounded-full bg-laranja" />}
              {item.rotulo}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
