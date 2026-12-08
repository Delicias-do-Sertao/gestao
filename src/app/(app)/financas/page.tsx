import type { Metadata } from "next";
import Link from "next/link";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho, dataCurta } from "@/components/ui";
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
} from "@/lib/financas";
import { NovoLancamento } from "./novo";
import { excluirLancamento } from "./actions";

export const metadata: Metadata = { title: "Finanças" };

export default async function FinancasPage({ searchParams }: PageProps<"/financas">) {
  const { podeEditar } = await exigirFinancas();
  const periodo = lerPeriodo((await searchParams).periodo);
  const supabase = await createClient();

  const [{ data: brutas }, { data: recentes }] = await Promise.all([
    supabase.from("lancamentos_mensal").select("mes, tipo, categoria, total, simulado").order("mes").range(0, 4999),
    supabase.from("lancamentos").select("id, tipo, data, valor, categoria, descricao, origem").order("data", { ascending: false }).order("created_at", { ascending: false }).limit(12),
  ]);

  const linhas: LinhaMensal[] = (brutas ?? []).map((l) => ({ ...l, total: Number(l.total) })) as LinhaMensal[];
  const hoje = hojeNatal();
  const { inicio, fim, anterior } = intervalo(periodo, hoje.mes, linhas[0]?.mes ?? null);
  const meses = serieMensal(linhas, inicio, fim, hoje.mes);
  const mesesAnt = serieMensal(linhas, anterior.inicio, anterior.fim, hoje.mes);

  const soma = (xs: typeof meses, k: "entrada" | "saida") => xs.reduce((s, x) => s + x[k], 0);
  const fat = soma(meses, "entrada");
  const desp = soma(meses, "saida");
  const res = fat - desp;
  const margem = fat ? res / fat : 0;
  const fatAnt = soma(mesesAnt, "entrada");
  const despAnt = soma(mesesAnt, "saida");
  const temAnterior = fatAnt > 0 || despAnt > 0;
  const fechados = meses.filter((m) => !m.parcial && m.entrada > 0);
  const media = fechados.length ? fechados.reduce((s, m) => s + m.entrada, 0) / fechados.length : 0;
  const melhor = [...fechados].sort((a, b) => b.entrada - a.entrada)[0];

  const simulado = linhas.some((l) => l.simulado && l.mes >= inicio && l.mes <= fim);
  const vazio = fat === 0 && desp === 0;
  const hojeIso = `${hoje.mes.slice(0, 8)}${String(hoje.dia).padStart(2, "0")}`;

  return (
    <>
      <Cabecalho
        titulo="Finanças"
        descricao="Quanto entrou, quanto saiu e quanto sobrou em cada mês."
        acoes={
          <nav aria-label="Período" className="flex flex-wrap gap-1 rounded-md border border-linha bg-placa p-1">
            {(Object.keys(PERIODOS) as (keyof typeof PERIODOS)[]).map((p) => (
              <Link
                key={p}
                href={p === "12m" ? "/financas" : `/financas?periodo=${p}`}
                aria-current={p === periodo ? "page" : undefined}
                className={`rounded px-3 py-1.5 text-sm font-semibold ${p === periodo ? "bg-placa-2 text-texto shadow-[inset_0_0_0_1px_var(--color-linha)]" : "text-apagado hover:text-texto"}`}
              >
                {PERIODOS[p]}
              </Link>
            ))}
          </nav>
        }
      />

      <div className="flex flex-col gap-6 px-5 py-8 lg:px-10">
        {simulado && (
          <p role="note" className="rounded-md border border-ambar/40 bg-ambar/10 px-4 py-3 text-sm text-ambar">
            <strong>Dados simulados.</strong> Os números abaixo são fictícios, gerados só para testar o painel. Serão trocados pelos dados reais do Gdoor e das contas da loja.
          </p>
        )}

        {podeEditar && <NovoLancamento hoje={hojeIso} />}

        {vazio ? (
          <p className="rounded-md border border-linha bg-placa px-5 py-10 text-center text-apagado">Nenhum lançamento neste período.</p>
        ) : (
          <>
            <section aria-label="Resumo do período" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Numero rotulo="Faturamento" valor={reais(fat)} cor={COR_ENTRADA} delta={temAnterior ? variacao(fat, fatAnt) : null} />
              <Numero rotulo="Despesas" valor={reais(desp)} cor={COR_SAIDA} delta={temAnterior ? variacao(desp, despAnt) : null} inverter />
              <Numero rotulo={res >= 0 ? "Sobrou" : "Faltou"} valor={reais(Math.abs(res))} delta={temAnterior ? variacao(res, fatAnt - despAnt) : null} />
              <Numero
                rotulo="Margem"
                valor={`${(margem * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                nota={media ? `Média de ${reais(media)}/mês faturados` : undefined}
              />
            </section>

            <section className="rounded-md border border-linha bg-placa p-5">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold">Faturamento e despesas por mês</h2>
                {melhor && <p className="text-sm text-apagado">Melhor mês: {rotuloMes(melhor.mes, true)} ({reais(melhor.entrada)})</p>}
              </div>
              <GraficoMensal meses={meses} />
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <section className="rounded-md border border-linha bg-placa p-5">
                <h2 className="mb-4 text-lg font-bold">Quanto sobrou em cada mês</h2>
                <GraficoResultado meses={meses} />
              </section>
              <section className="rounded-md border border-linha bg-placa p-5">
                <h2 className="mb-4 text-lg font-bold">Como os clientes pagaram</h2>
                <BarrasCategoria itens={porCategoria(linhas, "entrada", inicio, fim)} cor={COR_ENTRADA} />
              </section>
            </div>

            <section className="rounded-md border border-linha bg-placa p-5">
              <h2 className="mb-4 text-lg font-bold">Para onde foi o dinheiro</h2>
              <BarrasCategoria itens={porCategoria(linhas, "saida", inicio, fim)} cor={COR_SAIDA} />
            </section>

            <details className="rounded-md border border-linha bg-placa">
              <summary className="cursor-pointer list-none px-5 py-3 font-semibold text-apagado hover:text-texto">Ver os números em tabela</summary>
              <div className="overflow-x-auto border-t border-linha">
                <table className="w-full text-sm tabular-nums">
                  <thead className="text-left text-apagado">
                    <tr>
                      <th className="px-5 py-2 font-semibold">Mês</th>
                      <th className="px-5 py-2 text-right font-semibold">Faturamento</th>
                      <th className="px-5 py-2 text-right font-semibold">Despesas</th>
                      <th className="px-5 py-2 text-right font-semibold">Resultado</th>
                      <th className="px-5 py-2 text-right font-semibold">Margem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...meses].reverse().map((m) => (
                      <tr key={m.mes} className="border-t border-linha">
                        <td className="px-5 py-2">
                          {rotuloMes(m.mes, true)}
                          {m.parcial && <span className="text-apagado"> (parcial)</span>}
                        </td>
                        <td className="px-5 py-2 text-right">{reais(m.entrada)}</td>
                        <td className="px-5 py-2 text-right">{reais(m.saida)}</td>
                        <td className={`px-5 py-2 text-right font-semibold ${m.entrada - m.saida < 0 ? "text-alerta" : ""}`}>{reais(m.entrada - m.saida)}</td>
                        <td className="px-5 py-2 text-right">{m.entrada ? `${(((m.entrada - m.saida) / m.entrada) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}

        <section className="rounded-md border border-linha bg-placa">
          <h2 className="border-b border-linha px-5 py-3 text-lg font-bold">Últimos lançamentos</h2>
          <ul>
            {(recentes ?? []).map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-linha px-5 py-2.5 text-sm first:border-t-0">
                <span className="w-20 whitespace-nowrap text-apagado">{dataCurta(l.data)}</span>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: l.tipo === "entrada" ? COR_ENTRADA : COR_SAIDA }} />
                  <span className="truncate">
                    {l.categoria}
                    {l.descricao && <span className="text-apagado"> · {l.descricao}</span>}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {l.tipo === "entrada" ? "+" : "−"} {reaisCentavos(Number(l.valor))}
                </span>
                {podeEditar && l.origem === "manual" && (
                  <form action={excluirLancamento}>
                    <input type="hidden" name="id" value={l.id} />
                    <button type="submit" className="text-xs font-semibold text-apagado hover:text-alerta">
                      Excluir
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Numero({ rotulo, valor, cor, delta, inverter, nota }: { rotulo: string; valor: string; cor?: string; delta?: number | null; inverter?: boolean; nota?: string }) {
  const bom = delta == null ? null : inverter ? delta <= 0 : delta >= 0;
  return (
    <div className="rounded-md border border-linha bg-placa p-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-apagado">
        {cor && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: cor }} />}
        {rotulo}
      </p>
      <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">{valor}</p>
      {delta != null && Number.isFinite(delta) && (
        <p className={`mt-1 text-sm ${bom ? "text-cacto" : "text-alerta"}`}>
          {delta >= 0 ? "▲" : "▼"} {Math.abs(delta * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%{" "}
          <span className="text-apagado">vs. período anterior</span>
        </p>
      )}
      {nota && <p className="mt-1 text-sm text-apagado">{nota}</p>}
    </div>
  );
}
