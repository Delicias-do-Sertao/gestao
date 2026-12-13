import Link from "next/link";
import { Truncado } from "@/components/truncado";

/**
 * Quadro de resumo com posições fixas: título e valor no topo, descrição colada embaixo.
 * Cada linha tem altura própria e, se o texto não couber, corta com "…" e mostra tooltip.
 */
export function Numero({ rotulo, valor, nota, cor = "" }: { rotulo: string; valor: string; nota: string; cor?: string }) {
  return (
    <div className="flex min-h-[132px] min-w-0 flex-col border-b border-r border-forte p-5">
      <Truncado texto={rotulo} className="larga text-xs font-semibold leading-4 tracking-[0.14em] text-apagado" />
      <Truncado texto={valor} fora="mt-2" className={`num text-[28px] font-extrabold leading-9 ${cor}`} />
      <Truncado texto={nota} fora="mt-auto pt-3" className="text-sm leading-5 text-apagado" />
    </div>
  );
}

/** Linha de quadros (a borda de fora fica no contêiner). */
export function Quadros({ rotulo, colunas = 4, children }: { rotulo: string; colunas?: 3 | 4 | 5; children: React.ReactNode }) {
  const lg = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[colunas];
  return (
    <section aria-label={rotulo} className={`grid grid-cols-1 border-l border-t border-forte sm:grid-cols-2 ${lg}`}>
      {children}
    </section>
  );
}

/** Seletor de ano em botões (link com ?ano=). */
export function SeletorAno({ anos, ano, base, extra = "" }: { anos: number[]; ano: number; base: string; extra?: string }) {
  if (!anos.length) return null;
  return (
    <nav aria-label="Ano" className="flex border border-forte">
      {anos.map((a) => (
        <Link
          key={a}
          href={`${base}?ano=${a}${extra}`}
          aria-current={a === ano ? "page" : undefined}
          className={`num flex min-h-11 min-w-[76px] items-center justify-center px-4 font-bold ${a === ano ? "bg-forte text-white" : "bg-white text-forte hover:bg-placa-2"}`}
        >
          {a}
        </Link>
      ))}
    </nav>
  );
}

/** Título de página: sobretítulo em caixa alta, título grande e, à direita, controles. */
export function Cabecalho({ sobre, titulo, children }: { sobre: string; titulo: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="larga text-xs font-semibold tracking-[0.2em] text-apagado">{sobre}</p>
        <h1 className="text-[34px] font-extrabold leading-tight tracking-tight">{titulo}</h1>
      </div>
      {children}
    </div>
  );
}
