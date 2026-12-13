import type { Metadata } from "next";
import Link from "next/link";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hojeNatal, reaisCentavos } from "@/lib/financas";
import { GraficoFaturamento, type MesFat } from "./grafico";

export const metadata: Metadata = { title: "Faturamento mensal" };

const NOMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");
function pct(a: number, b: number): string {
  if (!b) return "—";
  const d = ((a - b) / b) * 100;
  return (d >= 0 ? "+" : "−") + Math.abs(d).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
}

export default async function FaturamentoPage({ searchParams }: PageProps<"/financas">) {
  await exigirFinancas();
  const supabase = await createClient();
  const hoje = hojeNatal();
  const anoAtual = Number(hoje.mes.slice(0, 4));

  const [{ data }, { data: ultimo }] = await Promise.all([
    supabase.from("lancamentos_mensal").select("mes, total, simulado, vendas").eq("tipo", "entrada").order("mes").range(0, 4999),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: false }).limit(1).maybeSingle(),
  ]);

  // Soma por ano e mês (a view separa por categoria).
  const porAno = new Map<number, number[]>();
  const vendasPorAno = new Map<number, number[]>();
  let simulado = false;
  for (const l of data ?? []) {
    const a = Number(String(l.mes).slice(0, 4));
    const m = Number(String(l.mes).slice(5, 7)) - 1;
    if (!porAno.has(a)) {
      porAno.set(a, Array(12).fill(0));
      vendasPorAno.set(a, Array(12).fill(0));
    }
    porAno.get(a)![m] += Number(l.total);
    vendasPorAno.get(a)![m] += Number(l.vendas ?? 0);
    if (l.simulado) simulado = true;
  }
  const anos = [...porAno.keys()].sort((a, b) => a - b);
  const pedido = Number((await searchParams).ano);
  const ano = anos.includes(pedido) ? pedido : anos.includes(anoAtual) ? anoAtual : (anos.at(-1) ?? anoAtual);

  // Os dados valem até o último dia lançado (ou até hoje, o que vier antes).
  // O mês desse dia fica "em andamento" se não chegou ao último dia do mês.
  const hojeIso = `${hoje.mes.slice(0, 8)}${String(hoje.dia).padStart(2, "0")}`;
  const limite = ultimo?.data && ultimo.data < hojeIso ? String(ultimo.data) : hojeIso;
  const anoLimite = Number(limite.slice(0, 4));
  const mesLimite = Number(limite.slice(5, 7)) - 1;
  const fimDoMes = new Date(Date.UTC(anoLimite, mesLimite + 1, 0)).getUTCDate();
  const limiteParcial = Number(limite.slice(8, 10)) < fimDoMes;
  const dataLimite = limite.split("-").reverse().join("/");

  const v = porAno.get(ano) ?? Array(12).fill(0);
  const qtd = vendasPorAno.get(ano) ?? Array(12).fill(0);
  const ant = porAno.get(ano - 1) ?? null;
  const ultimoComDado = ano < anoLimite ? 11 : ano === anoLimite ? mesLimite : -1;
  const parcial = ano === anoLimite && limiteParcial ? mesLimite : -1;

  const fechados = v.map((x, i) => ({ x, i })).filter((o) => o.i !== parcial && o.i <= ultimoComDado && o.x > 0);
  const total = v.reduce((s, x) => s + x, 0);
  const totalVendas = qtd.reduce((s, x) => s + x, 0);
  const media = fechados.length ? fechados.reduce((s, o) => s + o.x, 0) / fechados.length : 0;
  const melhor = fechados.length ? fechados.reduce((a, b) => (b.x > a.x ? b : a)) : null;
  // Compara só os meses fechados que têm faturamento nos dois anos.
  const n = parcial >= 0 ? parcial : ultimoComDado + 1;
  const comuns = ant ? Array.from({ length: n }, (_, i) => i).filter((i) => v[i] > 0 && ant[i] > 0) : [];
  const totN = comuns.reduce((s, i) => s + v[i], 0);
  const antN = comuns.reduce((s, i) => s + (ant ? ant[i] : 0), 0);
  const notaComparacao = !comuns.length
    ? `Sem dados de ${ano - 1}`
    : comuns.length === 12
      ? `${ano} vs. ${ano - 1}`
      : `${CURTOS[comuns[0]]} a ${CURTOS[comuns[comuns.length - 1]].toLowerCase()} de ${ano} vs. ${ano - 1}`;

  const meses: MesFat[] = v.map((x, i) => ({
    nome: NOMES[i],
    curto: CURTOS[i],
    valor: x,
    vendas: qtd[i],
    parcial: i === parcial,
    futuro: i > ultimoComDado,
  }));
  const selecionadoInicial = parcial > 0 ? parcial - 1 : Math.max(0, Math.min(11, ultimoComDado));
  const vazio = total === 0;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="larga text-xs font-semibold tracking-[0.2em] text-apagado">Janeiro a dezembro</p>
          <h1 className="text-[34px] font-extrabold leading-tight tracking-tight">Faturamento mensal</h1>
        </div>
        {anos.length > 0 && (
          <nav aria-label="Ano" className="flex border border-forte">
            {anos.map((a) => (
              <Link
                key={a}
                href={`/financas?ano=${a}`}
                aria-current={a === ano ? "page" : undefined}
                className={`num flex min-h-11 min-w-[76px] items-center justify-center px-4 font-bold ${a === ano ? "bg-forte text-white" : "bg-white text-forte hover:bg-placa-2"}`}
              >
                {a}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {simulado ? (
        <p className="-mt-4 text-sm text-apagado">Dados simulados para teste. Serão trocados pelos números reais do Gdoor.</p>
      ) : (
        ano === anoLimite && <p className="-mt-4 text-sm text-apagado">Faturamento bruto do Gdoor. Dados até {dataLimite}.</p>
      )}

      {vazio ? (
        <p className="border border-forte px-5 py-12 text-center text-lg">Nenhum faturamento lançado em {ano}.</p>
      ) : (
        <>
          <section aria-label="Resumo do ano" className="grid grid-cols-1 border-l border-t border-forte sm:grid-cols-2 lg:grid-cols-5">
            <Numero
              rotulo="Faturamento no ano"
              valor={reais(total)}
              nota={parcial >= 0 ? `Até ${NOMES[parcial].toLowerCase()} (mês em andamento)` : ultimoComDado < 11 ? `Até ${NOMES[ultimoComDado].toLowerCase()}` : "12 meses fechados"}
            />
            <Numero
              rotulo="Vendas no ano"
              valor={totalVendas ? totalVendas.toLocaleString("pt-BR") : "—"}
              nota={totalVendas ? `Ticket médio ${reaisCentavos(total / totalVendas)}` : "Sem contagem de vendas"}
            />
            <Numero rotulo="Média por mês" valor={reais(media)} nota="Só meses fechados" />
            <Numero rotulo="Melhor mês" valor={melhor ? reais(melhor.x) : "—"} nota={melhor ? `${NOMES[melhor.i]} de ${ano}` : "—"} />
            <Numero
              rotulo="Comparado ao ano anterior"
              valor={comuns.length ? pct(totN, antN) : "—"}
              nota={notaComparacao}
            />
          </section>

          <GraficoFaturamento meses={meses} ano={ano} inicial={selecionadoInicial} />

          <section aria-label="Tabela mês a mês" className="flex flex-col gap-3">
            <h2 className="text-xl font-extrabold">Mês a mês</h2>
            <div className="overflow-x-auto border-t border-forte">
              <table className="num w-full min-w-[760px] border-collapse text-base">
                <thead>
                  <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                    <th scope="col" className="border-b border-forte py-3 pr-3 font-semibold">Mês</th>
                    <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Faturamento</th>
                    <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Vendas</th>
                    <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Ticket médio</th>
                    <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Vs. mês anterior</th>
                    <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">Vs. ano anterior</th>
                  </tr>
                </thead>
                <tbody>
                  {meses.map((m, i) => {
                    const anterior = i === 0 ? (ant ? ant[11] : 0) : v[i - 1];
                    return (
                      <tr key={m.nome} className={m.futuro ? "text-apagado" : ""}>
                        <th scope="row" className="border-b border-linha py-2.5 pr-3 text-left font-semibold">
                          {m.nome}
                          {m.parcial && <span className="font-normal text-apagado"> (em andamento)</span>}
                        </th>
                        <td className="border-b border-linha p-2.5 text-right font-bold">{m.futuro ? "—" : reais(m.valor)}</td>
                        <td className="border-b border-linha p-2.5 text-right">{m.futuro || !m.vendas ? "—" : m.vendas.toLocaleString("pt-BR")}</td>
                        <td className="border-b border-linha p-2.5 text-right">{m.futuro || !m.vendas ? "—" : reaisCentavos(m.valor / m.vendas)}</td>
                        <td className="border-b border-linha p-2.5 text-right">{m.futuro || m.parcial ? "—" : pct(m.valor, anterior)}</td>
                        <td className="border-b border-linha py-2.5 pl-3 text-right">{m.futuro || m.parcial || !ant ? "—" : pct(m.valor, ant[i])}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-b border-r border-forte p-5">
      <span className="larga text-xs font-semibold tracking-[0.14em] text-apagado">{rotulo}</span>
      <span className="num text-[32px] font-extrabold leading-tight">{valor}</span>
      <span className="text-sm text-apagado">{nota}</span>
    </div>
  );
}
