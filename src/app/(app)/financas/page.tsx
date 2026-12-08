import type { Metadata } from "next";
import Link from "next/link";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dataCurta } from "@/components/ui";
import { GraficoMensal, GraficoResultado, BarrasCategoria, COR_ENTRADA, COR_SAIDA } from "@/components/graficos";
import {
  PERIODOS,
  hojeNatal,
  intervalo,
  lerPeriodo,
  porCategoria,
  reais,
  reaisCentavos,
  rotuloMes,
  serieMensal,
  variacao,
  type LinhaMensal,
  type Periodo,
} from "@/lib/financas";
import { NovoLancamento } from "./novo";
import { excluirLancamento } from "./actions";

export const metadata: Metadata = { title: "Finanças" };

const COMPARACAO: Record<Periodo, string | null> = {
  "12m": "vs. 12 meses anteriores",
  "2026": "vs. mesmo período de 2025",
  "2025": "vs. 2024",
  tudo: null,
};

const pct = (v: number) => `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export default async function FinancasPage({ searchParams }: PageProps<"/financas">) {
  const { podeEditar } = await exigirFinancas();
  const periodo = lerPeriodo((await searchParams).periodo);
  const supabase = await createClient();

  const [{ data: brutas }, { data: recentes }] = await Promise.all([
    supabase.from("lancamentos_mensal").select("mes, tipo, categoria, total, simulado").order("mes").range(0, 4999),
    supabase.from("lancamentos").select("id, tipo, data, valor, categoria, descricao, origem").order("data", { ascending: false }).order("created_at", { ascending: false }).limit(10),
  ]);

  const linhas: LinhaMensal[] = (brutas ?? []).map((l) => ({ ...l, total: Number(l.total) })) as LinhaMensal[];
  const hoje = hojeNatal();
  const { inicio, fim, anterior } = intervalo(periodo, hoje.mes, linhas[0]?.mes ?? null);
  const meses = serieMensal(linhas, inicio, fim, hoje.mes);
  const mesesAnt = serieMensal(linhas, anterior.inicio, anterior.fim, hoje.mes);

  const soma = (xs: typeof meses, k: "entrada" | "saida") => xs.reduce((s, x) => s + x[k], 0);
  const faturamento = soma(meses, "entrada");
  const despesas = soma(meses, "saida");
  const lucro = faturamento - despesas;
  const margem = faturamento ? lucro / faturamento : 0;
  const fatAnt = soma(mesesAnt, "entrada");
  const despAnt = soma(mesesAnt, "saida");
  const lucroAnt = fatAnt - despAnt;
  const comparar = COMPARACAO[periodo] && (fatAnt > 0 || despAnt > 0) ? COMPARACAO[periodo] : null;

  const simulado = linhas.some((l) => l.simulado && l.mes >= inicio && l.mes <= fim);
  const vazio = faturamento === 0 && despesas === 0;
  const hojeIso = `${hoje.mes.slice(0, 8)}${String(hoje.dia).padStart(2, "0")}`;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 lg:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-titulo text-3xl">Finanças</h1>
        <nav aria-label="Período" className="flex flex-wrap gap-1 rounded-md border border-linha bg-placa p-1">
          {(Object.keys(PERIODOS) as Periodo[]).map((p) => (
            <Link
              key={p}
              href={p === "12m" ? "/financas" : `/financas?periodo=${p}`}
              aria-current={p === periodo ? "page" : undefined}
              className={`rounded px-3.5 py-2 text-[15px] font-semibold ${p === periodo ? "bg-laranja text-[#1a120b]" : "text-apagado hover:text-texto"}`}
            >
              {PERIODOS[p]}
            </Link>
          ))}
        </nav>
      </header>

      {simulado && (
        <p role="note" className="rounded-md border border-ambar/40 bg-ambar/10 px-4 py-2.5 text-[15px] text-ambar">
          Dados de exemplo — ainda não são os números reais da loja.
        </p>
      )}

      {vazio ? (
        <p className="rounded-md border border-linha bg-placa px-5 py-12 text-center text-lg text-apagado">Nenhum lançamento neste período.</p>
      ) : (
        <>
          <section aria-label="Resumo" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Numero rotulo="Faturamento" valor={reais(faturamento)} cor={COR_ENTRADA} delta={comparar ? variacao(faturamento, fatAnt) : null} comparar={comparar} />
            <Numero rotulo="Despesas" valor={reais(despesas)} cor={COR_SAIDA} delta={comparar ? variacao(despesas, despAnt) : null} comparar={comparar} menorMelhor />
            <Numero
              rotulo={lucro >= 0 ? "Lucro" : "Prejuízo"}
              valor={reais(Math.abs(lucro))}
              destaque={lucro >= 0 ? "text-cacto" : "text-alerta"}
              delta={comparar && lucroAnt > 0 ? variacao(lucro, lucroAnt) : null}
              comparar={comparar}
            />
            <Numero rotulo="Margem de lucro" valor={pct(margem)} nota="do faturamento virou lucro" />
          </section>

          <Cartao titulo="Faturamento e despesas por mês">
            <GraficoMensal meses={meses} />
          </Cartao>

          <div className="grid gap-6 lg:grid-cols-2">
            <Cartao titulo="Lucro por mês">
              <GraficoResultado meses={meses} />
            </Cartao>
            <Cartao titulo="Despesas por categoria">
              <BarrasCategoria itens={porCategoria(linhas, "saida", inicio, fim)} cor={COR_SAIDA} />
            </Cartao>
          </div>

          <details className="group rounded-md border border-linha bg-placa">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-lg font-bold">
              Mais detalhes
              <span aria-hidden="true" className="text-apagado transition-transform group-open:rotate-180">▾</span>
            </summary>
            <div className="flex flex-col gap-8 border-t border-linha p-5">
              <div>
                <h3 className="mb-4 font-bold">Faturamento por forma de pagamento</h3>
                <BarrasCategoria itens={porCategoria(linhas, "entrada", inicio, fim)} cor={COR_ENTRADA} />
              </div>
              <div className="overflow-x-auto">
                <h3 className="mb-3 font-bold">Mês a mês</h3>
                <table className="w-full text-[15px] tabular-nums">
                  <thead className="text-left text-apagado">
                    <tr>
                      <th className="py-2 pr-4 font-semibold">Mês</th>
                      <th className="py-2 pr-4 text-right font-semibold">Faturamento</th>
                      <th className="py-2 pr-4 text-right font-semibold">Despesas</th>
                      <th className="py-2 pr-4 text-right font-semibold">Lucro</th>
                      <th className="py-2 text-right font-semibold">Margem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...meses].reverse().map((m) => (
                      <tr key={m.mes} className="border-t border-linha">
                        <td className="py-2 pr-4">
                          {rotuloMes(m.mes, true)}
                          {m.parcial && <span className="text-apagado"> (em andamento)</span>}
                        </td>
                        <td className="py-2 pr-4 text-right">{reais(m.entrada)}</td>
                        <td className="py-2 pr-4 text-right">{reais(m.saida)}</td>
                        <td className={`py-2 pr-4 text-right font-semibold ${m.entrada - m.saida < 0 ? "text-alerta" : ""}`}>{reais(m.entrada - m.saida)}</td>
                        <td className="py-2 text-right">{m.entrada ? pct((m.entrada - m.saida) / m.entrada) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        </>
      )}

      {podeEditar && (
        <section className="flex flex-col gap-3">
          <NovoLancamento hoje={hojeIso} />
          <details className="group rounded-md border border-linha bg-placa">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-lg font-bold">
              Últimos lançamentos
              <span aria-hidden="true" className="text-apagado transition-transform group-open:rotate-180">▾</span>
            </summary>
            <ul className="border-t border-linha">
              {(recentes ?? []).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-linha px-5 py-3 text-[15px] first:border-t-0">
                  <span className="w-20 whitespace-nowrap text-apagado">{dataCurta(l.data)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {l.categoria}
                    {l.descricao && <span className="text-apagado"> · {l.descricao}</span>}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {l.tipo === "entrada" ? "+" : "−"} {reaisCentavos(Number(l.valor))}
                  </span>
                  {l.origem === "manual" && (
                    <form action={excluirLancamento}>
                      <input type="hidden" name="id" value={l.id} />
                      <button type="submit" className="text-sm font-semibold text-apagado hover:text-alerta">
                        Excluir
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </div>
  );
}

function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-linha bg-placa p-5 lg:p-6">
      <h2 className="mb-5 text-lg font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

function Numero({
  rotulo,
  valor,
  cor,
  destaque,
  delta,
  comparar,
  menorMelhor,
  nota,
}: {
  rotulo: string;
  valor: string;
  cor?: string;
  destaque?: string;
  delta?: number | null;
  comparar?: string | null;
  menorMelhor?: boolean;
  nota?: string;
}) {
  const temDelta = delta != null && Number.isFinite(delta);
  const bom = temDelta && (menorMelhor ? delta! <= 0 : delta! >= 0);
  return (
    <div className="rounded-md border border-linha bg-placa p-4 sm:p-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-apagado">
        {cor && <span aria-hidden="true" className="h-3 w-3 rounded-[3px]" style={{ background: cor }} />}
        {rotulo}
      </p>
      <p className={`mt-2 text-[22px] font-bold sm:text-[32px] leading-tight tabular-nums tracking-tight ${destaque ?? ""}`}>{valor}</p>
      {temDelta && (
        <p className="mt-1.5 text-[13px] text-apagado sm:text-sm">
          <span className={`font-semibold ${bom ? "text-cacto" : "text-alerta"}`}>
            {delta! >= 0 ? "▲" : "▼"} {pct(Math.abs(delta!))}
          </span>{" "}
          {comparar}
        </p>
      )}
      {nota && <p className="mt-1.5 text-[13px] text-apagado sm:text-sm">{nota}</p>}
    </div>
  );
}
