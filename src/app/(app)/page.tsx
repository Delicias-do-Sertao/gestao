import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { hojeNatal } from "@/lib/financas";
import { escolherAno } from "@/lib/formato";
import { custoDoMes, incompletos, lerResumo, mesVazio } from "@/lib/resumo";
import { GraficoReceitaCusto, type PontoMes } from "./grafico-receita-custo";
import { Controles } from "./controles";

export const metadata: Metadata = { title: "Receita x Custo" };

const NOMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const reais = (n: number) => (n < 0 ? "−R$ " : "R$ ") + Math.abs(Math.round(n)).toLocaleString("pt-BR");
const pct1 = (n: number) => (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
function variacao(a: number, b: number): number | null {
  return b ? (a - b) / Math.abs(b) : null;
}
const sinal = (n: number, txt: string) => (n > 0 ? "+" : n < 0 ? "−" : "") + txt;

const VERDE = "text-[#08703F]";
const VERMELHO = "text-[#C62828]";

function Cartao({ rotulo, valor, children }: { rotulo: string; valor: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-[3px] border-[#2A1601] bg-[#FFF7EC] px-[22px] py-5">
      <p className="larga text-[13px] font-extrabold tracking-[0.12em] text-[#6B4A2E]">{rotulo}</p>
      <p className="num truncate text-[32px] font-extrabold leading-tight" title={valor}>
        {valor}
      </p>
      <p className="text-base text-[#6B4A2E]">{children}</p>
    </div>
  );
}

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const sessao = await exigirSessao();
  if (sessao.financas === "nenhum") redirect("/conta");

  const sp = await searchParams;
  const { porAno, primeiro, ultimo } = await lerResumo();
  const anoAtual = Number(hojeNatal().mes.slice(0, 4));
  const anos = [...porAno.keys()].filter((a) => porAno.get(a)!.some((m) => m.fat > 0)).sort((a, b) => a - b);
  if (!anos.length) anos.push(anoAtual);
  const ano = escolherAno(anos, sp.ano);
  const ant = ano - 1;

  const cur = porAno.get(ano) ?? Array.from({ length: 12 }, mesVazio);
  const old = porAno.get(ant) ?? null;
  const inc = incompletos(ano, primeiro, ultimo);
  const incAnt = incompletos(ant, primeiro, ultimo);

  // Mês "com dados" = tem faturamento. Custo zero vira "sem dado" (carga ainda não feita).
  const receita = (i: number) => (cur[i].fat > 0 ? cur[i].fat : null);
  const custo = (i: number) => (cur[i].fat > 0 && custoDoMes(cur[i]) > 0 ? custoDoMes(cur[i]) : null);
  const receitaAnt = (i: number) => (old && old[i].fat > 0 ? old[i].fat : null);
  const custoAnt = (i: number) => (old && old[i].fat > 0 && custoDoMes(old[i]) > 0 ? custoDoMes(old[i]) : null);

  const comDados = CURTOS.map((_, i) => i).filter((i) => receita(i) !== null);
  const totReceita = comDados.reduce((s, i) => s + receita(i)!, 0);
  const totCusto = comDados.reduce((s, i) => s + (custo(i) ?? 0), 0);
  const totLucro = totReceita - totCusto;
  const temCusto = totCusto > 0;
  const semDespesa = comDados.filter((i) => cur[i].fixo + cur[i].variavel === 0).length;

  // Comparação com o ano anterior: só meses completos com dados nos dois anos.
  const comparaveis = comDados.filter((i) => receitaAnt(i) !== null && !inc.has(i) && !incAnt.has(i));
  const comCustoNosDois = comparaveis.filter((i) => custo(i) !== null && custoAnt(i) !== null);
  const soma = (f: (i: number) => number | null, idx: number[]) => idx.reduce((s, i) => s + (f(i) ?? 0), 0);
  const vReceita = variacao(soma(receita, comparaveis), soma(receitaAnt, comparaveis));
  const rC = soma(receita, comCustoNosDois);
  const cC = soma(custo, comCustoNosDois);
  const rA = soma(receitaAnt, comCustoNosDois);
  const cA = soma(custoAnt, comCustoNosDois);
  const vCusto = comCustoNosDois.length ? variacao(cC, cA) : null;
  const vLucro = comCustoNosDois.length ? variacao(rC - cC, rA - cA) : null;
  const dMargem = comCustoNosDois.length && rC && rA ? (rC - cC) / rC - (rA - cA) / rA : null;
  const quais = (idx: number[]) =>
    idx.length === 12 ? `vs ${ant}` : idx.length ? `vs ${CURTOS[idx[0]].toLowerCase()}–${CURTOS[idx.at(-1)!].toLowerCase()} de ${ant}` : "";

  const pontos: PontoMes[] = CURTOS.map((c, i) => ({
    nome: NOMES[i],
    curto: c,
    receita: receita(i),
    custo: custo(i),
    merc: receita(i) === null ? null : cur[i].merc,
    despesas: receita(i) === null ? null : cur[i].fixo + cur[i].variavel,
    receitaAnt: receitaAnt(i),
    custoAnt: custoAnt(i),
    incompleto: inc.has(i),
  }));
  const inicial = comDados.length ? (comDados.filter((i) => !inc.has(i)).at(-1) ?? comDados.at(-1)!) : 0;

  const csv: (string | number | null)[][] = [
    ["Mês", "Receita", "Custo", "Lucro", "Margem (%)", `Receita ${ant}`, `Var. vs ${ant} (%)`],
    ...CURTOS.map((_, i) => {
      const r = receita(i);
      const c = custo(i);
      const ra = receitaAnt(i);
      const v = r !== null && ra !== null && comparaveis.includes(i) ? variacao(r, ra) : null;
      return [
        `${NOMES[i]}/${ano}${inc.has(i) ? " (incompleto)" : ""}`,
        r,
        c,
        r !== null && c !== null ? r - c : null,
        r !== null && c !== null ? ((r - c) / r) * 100 : null,
        ra,
        v === null ? null : v * 100,
      ];
    }),
  ];

  const th = "border-b-0 bg-[#FFB31E] p-3.5 text-right larga text-[13px] font-extrabold tracking-[0.1em]";
  const td = "border-b border-[#EBC58F] px-3.5 py-3 text-right";
  const tf = "bg-[#2A1601] p-3.5 text-right font-extrabold text-[#FFEED9]";

  return (
    <div className="flex-1 bg-[#FFEED9] text-[#2A1601]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="larga mb-3 text-[13px] font-medium tracking-[0.28em] text-[#6B4A2E]">Financeiro · Jan a Dez {ano}</p>
            <h1 className="font-letreiro text-[44px] uppercase leading-[0.95] sm:text-[64px]">
              <span className="inline-block bg-[#FFB31E] px-4 py-1.5">Receita x</span>
              <br />
              <span className="inline-block bg-[#B8400A] px-4 py-1.5 text-[#FFEED9]">Custo {ano}</span>
            </h1>
          </div>
          <Controles anos={anos} ano={ano} linhas={csv} />
        </div>

        <section aria-label="Resumo do ano" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Cartao rotulo="Receita no ano" valor={reais(totReceita)}>
            {vReceita === null ? (
              `Sem ${ant} para comparar`
            ) : (
              <>
                <b className={vReceita >= 0 ? VERDE : VERMELHO}>{sinal(vReceita, pct1(Math.abs(vReceita)))}</b> {quais(comparaveis)}
              </>
            )}
          </Cartao>
          <Cartao rotulo="Custo no ano" valor={temCusto ? reais(totCusto) : "—"}>
            {!temCusto ? (
              "Custo ainda não carregado"
            ) : vCusto === null ? (
              `Sem ${ant} para comparar`
            ) : (
              <>
                <b className={vCusto <= 0 ? VERDE : VERMELHO}>{sinal(vCusto, pct1(Math.abs(vCusto)))}</b> {quais(comCustoNosDois)}
              </>
            )}
          </Cartao>
          <Cartao rotulo="Lucro no ano" valor={temCusto ? reais(totLucro) : "—"}>
            {!temCusto ? (
              "Depende do custo"
            ) : vLucro === null ? (
              `Sem ${ant} para comparar`
            ) : (
              <>
                <b className={vLucro >= 0 ? VERDE : VERMELHO}>{sinal(vLucro, pct1(Math.abs(vLucro)))}</b> {quais(comCustoNosDois)}
              </>
            )}
          </Cartao>
          <Cartao rotulo="Margem de lucro" valor={temCusto && totReceita ? pct1(totLucro / totReceita) : "—"}>
            {!temCusto ? (
              "Depende do custo"
            ) : dMargem === null ? (
              `Sem ${ant} para comparar`
            ) : (
              <>
                <b className={dMargem >= 0 ? VERDE : VERMELHO}>
                  {sinal(dMargem, (Math.abs(dMargem) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " p.p.")}
                </b>{" "}
                {quais(comCustoNosDois)}
              </>
            )}
          </Cartao>
        </section>

        {temCusto && semDespesa > 0 && (
          <p className="-mt-3 border-l-[6px] border-[#FFB31E] bg-[#FFF7EC] px-4 py-3 text-base">
            {semDespesa === comDados.length ? "Nenhuma despesa lançada" : `Faltam despesas em ${semDespesa} de ${comDados.length} meses`}: por enquanto o custo
            é só o das mercadorias e o lucro sai maior que o real.{" "}
            {sessao.financas === "edicao" && (
              <Link href="/custos" className="font-extrabold underline underline-offset-4">
                Lançar despesas
              </Link>
            )}
          </p>
        )}

        <GraficoReceitaCusto meses={pontos} ano={ano} inicial={inicial} />

        <section aria-label="Mês a mês" className="flex flex-col gap-4">
          <h2 className="font-letreiro text-[36px] uppercase leading-none">Mês a mês</h2>
          <div className="overflow-x-auto border-[3px] border-[#2A1601] bg-[#FFF7EC]">
            <table className="num w-full min-w-[820px] border-separate border-spacing-0 text-[17px]">
              <thead>
                <tr>
                  <th scope="col" className={`${th} w-[10%] text-left`}>Mês</th>
                  <th scope="col" className={`${th} w-[16%]`}>Receita</th>
                  <th scope="col" className={`${th} w-[16%]`}>Custo</th>
                  <th scope="col" className={`${th} w-[16%]`}>Lucro</th>
                  <th scope="col" className={`${th} w-[12%]`}>Margem</th>
                  <th scope="col" className={`${th} w-[16%]`}>Receita {ant}</th>
                  <th scope="col" className={`${th} w-[14%]`}>Var. vs {ant}</th>
                </tr>
              </thead>
              <tbody>
                {CURTOS.map((c, i) => {
                  const r = receita(i);
                  const cu = custo(i);
                  const ra = receitaAnt(i);
                  const l = r !== null && cu !== null ? r - cu : null;
                  const v = r !== null && ra !== null && comparaveis.includes(i) ? variacao(r, ra) : null;
                  const ultima = i === 11;
                  const b = ultima ? "border-b-0" : "";
                  return (
                    <tr key={c} className={r === null ? "text-[#7A5A3A]" : ""}>
                      <th scope="row" className={`${td} ${b} text-left font-extrabold`}>
                        {c}
                        {inc.has(i) && <span className="font-normal text-[#6B4A2E]"> (incompleto)</span>}
                      </th>
                      <td className={`${td} ${b}`}>{r === null ? "—" : reais(r)}</td>
                      <td className={`${td} ${b}`}>{cu === null ? "—" : reais(cu)}</td>
                      <td className={`${td} ${b} font-extrabold ${l === null ? "" : l < 0 ? VERMELHO : VERDE}`}>{l === null ? "—" : reais(l)}</td>
                      <td className={`${td} ${b}`}>{l === null || !r ? "—" : pct1(l / r)}</td>
                      <td className={`${td} ${b} text-[#6B4A2E]`}>{ra === null ? "—" : reais(ra)}</td>
                      <td className={`${td} ${b} font-extrabold ${v === null ? "" : v < 0 ? VERMELHO : VERDE}`}>
                        {v === null ? "—" : sinal(v, pct1(Math.abs(v)))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className={`${tf} larga text-left tracking-[0.08em] text-[#FFB31E]`}>Total</th>
                  <td className={tf}>{reais(totReceita)}</td>
                  <td className={tf}>{temCusto ? reais(totCusto) : "—"}</td>
                  <td className={tf}>{temCusto ? reais(totLucro) : "—"}</td>
                  <td className={tf}>{temCusto && totReceita ? pct1(totLucro / totReceita) : "—"}</td>
                  <td className={tf}>{old ? reais(soma(receitaAnt, comDados)) : "—"}</td>
                  <td className={tf}>{vReceita === null ? "—" : sinal(vReceita, pct1(Math.abs(vReceita)))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-[15px] text-[#7A5A3A]">
            Lucro = Receita − Custo. Margem = Lucro ÷ Receita. Receita = faturamento bruto do Gdoor. Custo = mercadorias vendidas (custo cadastrado no
            Gdoor) + despesas lançadas em Custos; a retirada do dono fica de fora. A variação compara só meses completos nos dois anos
            {vReceita !== null && comparaveis.length < comDados.length ? "; o total compara os mesmos meses" : ""}.
          </p>
        </section>
      </div>
    </div>
  );
}
