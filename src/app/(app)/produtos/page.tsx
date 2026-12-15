import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { escolherAno } from "@/lib/formato";
import { lerTudo } from "@/lib/paginar";
import { SeletorAnoSelect } from "@/components/seletor-ano";
import { GraficoABC, ListaProdutos, Selo } from "./abc";
import { COR_CLASSE, pct, reais, sinal, varia, type Item } from "./comum";

export const metadata: Metadata = { title: "Curva ABC dos produtos" };

type Linha = { ano: number; codigo: string; descricao: string; valor: number; custo: number };

// "Pode sair": classe C que caiu 15% ou mais contra o ano anterior, ou com margem abaixo de 20%.
const QUEDA = -0.15;
const MARGEM_BAIXA = 0.2;
const CARTOES = 6;
// Abaixo disso no ano o produto não aparece individualmente (gráfico, cartões e lista); entra só no total.
const MINIMO_ANO = 50;

/** Classifica um ano: ordena por faturamento, A até 80% acumulado, B até 95%, C o resto. */
function classificar(linhas: Linha[]) {
  const ord = linhas.filter((l) => l.valor > 0).sort((a, b) => b.valor - a.valor || a.codigo.localeCompare(b.codigo));
  const total = ord.reduce((s, l) => s + l.valor, 0);
  let soma = 0;
  return {
    total,
    itens: ord.map((l, i) => {
      const antes = soma / total;
      soma += l.valor;
      return { ...l, pos: i + 1, acum: soma / total, classe: (antes < 0.8 ? "A" : antes < 0.95 ? "B" : "C") as Item["classe"] };
    }),
  };
}

export default async function CurvaABC({ searchParams }: PageProps<"/produtos">) {
  await exigirFinancas();
  const supabase = await createClient();
  const [anosRaw, { data: carga }] = await Promise.all([
    lerTudo((de, ate) => supabase.from("gdoor_produtos_ano").select("ano").order("ano").range(de, ate)),
    supabase.from("gdoor_cargas").select("backup_ate").limit(1).maybeSingle(),
  ]);
  const anos = [...new Set(anosRaw.map((l) => l.ano as number))];
  const ano = escolherAno(anos, (await searchParams).ano);
  const ant = ano - 1;

  const data = await lerTudo((de, ate) =>
    supabase.from("gdoor_produtos_ano").select("ano, codigo, descricao, valor, custo").in("ano", [ano, ant]).order("ano").order("codigo").range(de, ate),
  );
  const linhas: Linha[] = data.map((l) => ({ ...l, valor: Number(l.valor), custo: Number(l.custo) }));

  const titulo = (
    <h1 className="font-letreiro text-[44px] uppercase leading-[0.95] sm:text-[64px]">
      <span className="inline-block bg-[#FFB31E] px-4 py-1.5">Curva ABC</span>
      <br />
      <span className="inline-block bg-[#B8400A] px-4 py-1.5 text-[#FFEED9]">dos produtos</span>
    </h1>
  );

  const atual = classificar(linhas.filter((l) => l.ano === ano));
  if (!atual.itens.length) {
    return (
      <div className="flex-1 bg-[#FFEED9] text-[#2A1601]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">
          {titulo}
          <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">Ainda não há dados de produtos. Rode a carga do Gdoor.</p>
        </div>
      </div>
    );
  }

  const anterior = new Map(classificar(linhas.filter((l) => l.ano === ant)).itens.map((l) => [l.codigo, l]));
  const temAnterior = anterior.size > 0;

  const todosItens: Item[] = atual.itens.map((l) => {
    const a = anterior.get(l.codigo);
    const margem = l.custo > 0 ? 1 - l.custo / l.valor : null;
    const v = varia(l.valor, a?.valor ?? null);
    const share = l.valor / atual.total;
    const motivos: string[] = [];
    if (l.classe === "C") {
      if (v !== null && v <= QUEDA) motivos.push(`Vendas caíram ${pct(-v, 0)} vs ${ant}`);
      if (margem !== null && margem < MARGEM_BAIXA) motivos.push(`Margem baixa: ${pct(margem, 0)}`);
    }
    return {
      pos: l.pos,
      nome: l.descricao,
      classe: l.classe,
      valor: l.valor,
      ant: a?.valor ?? null,
      posAnt: a?.pos ?? null,
      share,
      acum: l.acum,
      margem,
      sair: motivos.length > 0,
      motivos: motivos.length ? [`Só ${pct(share, share < 0.001 ? 2 : 1)} do faturamento`, ...motivos] : [],
    };
  });
  // A lista vem do maior para o menor, então os pequenos são o fim dela e a numeração continua seguida.
  const itens = todosItens.filter((p) => p.valor >= MINIMO_ANO);
  const pequenos = todosItens.length - itens.length;
  const valorPequenos = todosItens.slice(itens.length).reduce((s, p) => s + p.valor, 0);

  const classes = (["A", "B", "C"] as const).map((c) => {
    const l = itens.filter((p) => p.classe === c);
    return { c, n: l.length, share: l.reduce((s, p) => s + p.share, 0) };
  });
  const sair = itens.filter((p) => p.sair);
  const valorSair = sair.reduce((s, p) => s + p.valor, 0);
  // Cartões: primeiro os que têm os dois motivos, depois a maior queda.
  const cartoes = [...sair]
    .sort((a, b) => b.motivos.length - a.motivos.length || (varia(a.valor, a.ant) ?? 0) - (varia(b.valor, b.ant) ?? 0))
    .slice(0, CARTOES);
  const top = itens.slice(0, 10);
  const backup = carga?.backup_ate ? String(carga.backup_ate) : null;
  const parcial = backup && backup.startsWith(String(ano)) && !backup.endsWith("12-31");
  const dataBr = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
  const produtos = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "produto" : "produtos"}`;

  const th = "larga bg-[#FFB31E] p-3.5 text-[13px] font-extrabold tracking-[0.1em]";
  const td = "border-b border-[#EBC58F] px-3.5 py-3";

  return (
    <div className="flex-1 bg-[#FFEED9] text-[#2A1601]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="larga mb-3 text-[13px] font-medium tracking-[0.28em] text-[#6B4A2E]">
              Produtos · Jan a {parcial ? dataBr(backup!) : "Dez"} {ano}
              {temAnterior ? ` vs ${ant}` : ""}
            </p>
            {titulo}
            <p className="mt-4 max-w-[760px] text-xl">
              Classe A são os poucos produtos que fazem 80% do faturamento. B, os próximos 15%. C, o resto: muitos itens que vendem pouco.
            </p>
          </div>
          <SeletorAnoSelect anos={anos} ano={ano} base="/produtos" />
        </div>

        <section aria-label="Resumo das classes" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {classes.map(({ c, n, share }) => (
            <div key={c} className="flex min-w-0 flex-col gap-1 px-[22px] py-5" style={{ background: COR_CLASSE[c].bg, color: COR_CLASSE[c].fg }}>
              <p className="larga text-[13px] font-extrabold tracking-[0.12em]">Classe {c}</p>
              <p className="num font-letreiro text-5xl leading-none">{produtos(n)}</p>
              <p className="text-base">{pct(share, 0)} do faturamento</p>
            </div>
          ))}
          <div className="flex min-w-0 flex-col gap-1 border-[3px] border-[#C62828] bg-[#FFF7EC] px-[19px] py-[17px]">
            <p className="larga text-[13px] font-extrabold tracking-[0.12em] text-[#C62828]">Podem sair</p>
            <p className="num font-letreiro text-5xl leading-none">{produtos(sair.length)}</p>
            <p className="text-base">somam {reais(valorSair)} no ano</p>
          </div>
        </section>

        <section aria-labelledby="grafico" className="flex flex-col gap-4 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="grafico" className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
              Faturamento por produto
            </h2>
            <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-base">
              {(["A", "B", "C"] as const).map((c) => (
                <span key={c} className="flex items-center gap-2">
                  <span className="inline-block size-4" style={{ background: COR_CLASSE[c].bg }} />
                  {c}
                </span>
              ))}
              <span className="flex items-center gap-2">
                <span className="inline-block h-[3px] w-6 bg-[#2A1601]" />% acumulado
              </span>
              {temAnterior && (
                <span className="flex items-center gap-2 text-[#6B4A2E]">
                  <span className="inline-block size-4 bg-[#2A1601] opacity-15" />
                  {ant} ao fundo
                </span>
              )}
            </div>
          </div>
          <GraficoABC itens={itens} ano={ano} temAnterior={temAnterior} />
          <p className="text-[15px] text-[#7A5A3A]">
            Cada barra é um produto, do que mais fatura (1º) ao que menos fatura ({itens.length.toLocaleString("pt-BR")}º). A numeração é a mesma da lista
            completa abaixo. As linhas tracejadas marcam 80% e 95% do faturamento.
          </p>
        </section>

        <section aria-labelledby="top10" className="flex flex-col gap-4">
          <h2 id="top10" className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
            Os 10 que mais vendem
          </h2>
          <div className="overflow-x-auto border-[3px] border-[#2A1601] bg-[#FFF7EC]">
            <table className="num w-full min-w-[860px] border-separate border-spacing-0 text-[17px]">
              <thead>
                <tr>
                  <th scope="col" className={`${th} w-[6%] text-left`}>#</th>
                  <th scope="col" className={`${th} w-[34%] text-left`}>Produto</th>
                  <th scope="col" className={`${th} w-[10%] text-left`}>Classe</th>
                  <th scope="col" className={`${th} w-[15%] text-right`}>{ano}</th>
                  <th scope="col" className={`${th} w-[15%] text-right`}>{ant}</th>
                  <th scope="col" className={`${th} w-[10%] text-right`}>Variação</th>
                  <th scope="col" className={`${th} w-[10%] text-right`}>Posição</th>
                </tr>
              </thead>
              <tbody>
                {top.map((p, i) => {
                  const v = varia(p.valor, p.ant);
                  const b = i === top.length - 1 ? "border-b-0" : "";
                  const mudou = p.posAnt === null ? null : p.posAnt - p.pos;
                  return (
                    <tr key={p.pos}>
                      <td className={`${td} ${b} font-extrabold text-[#B8400A]`}>{p.pos}</td>
                      <th scope="row" className={`${td} ${b} text-left font-extrabold`}>
                        {p.nome}
                      </th>
                      <td className={`${td} ${b}`}>
                        <Selo classe={p.classe} />
                      </td>
                      <td className={`${td} ${b} text-right font-extrabold`}>{reais(p.valor)}</td>
                      <td className={`${td} ${b} text-right text-[#6B4A2E]`}>{p.ant ? reais(p.ant) : "—"}</td>
                      <td className={`${td} ${b} text-right font-extrabold ${v === null ? "" : v >= 0 ? "text-[#08703F]" : "text-[#C62828]"}`}>
                        {v === null ? "—" : sinal(v)}
                      </td>
                      <td className={`${td} ${b} whitespace-nowrap text-right`}>
                        {mudou === null ? (
                          <span className="text-[#7A5A3A]">{temAnterior ? "novo" : "—"}</span>
                        ) : (
                          <>
                            <span className={mudou > 0 ? "text-[#08703F]" : mudou < 0 ? "text-[#C62828]" : "text-[#7A5A3A]"} aria-hidden>
                              {mudou > 0 ? "▲" : mudou < 0 ? "▼" : "="}
                            </span>{" "}
                            <span className="text-[15px] text-[#7A5A3A]">era {p.posAnt}º</span>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {sair.length > 0 && (
          <section aria-labelledby="sair" className="flex flex-col gap-5 bg-[#2A1601] px-6 py-7 text-[#FFEED9]">
            <div className="flex flex-col gap-2">
              <p className="larga text-[13px] font-medium tracking-[0.28em] text-[#FFB31E]">Revisar a prateleira</p>
              <h2 id="sair" className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
                Produtos que podem sair
              </h2>
              <p className="max-w-[820px] text-[#F2D3AE]">
                Entram aqui os produtos da classe C que, além de vender pouco, caíram 15% ou mais em relação a {ant} ou têm margem abaixo de 20%. São{" "}
                {produtos(sair.length)}; abaixo, os {Math.min(CARTOES, sair.length)} mais urgentes, e todos no filtro &quot;Podem sair&quot; da lista. Antes de
                tirar, veja se algum puxa a venda de outro.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 text-[#2A1601] sm:grid-cols-2 lg:grid-cols-3">
              {cartoes.map((p) => {
                const v = varia(p.valor, p.ant);
                return (
                  <article key={p.pos} className="flex min-w-0 flex-col gap-3 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[19px] font-extrabold leading-tight">{p.nome}</h3>
                      <span className="num shrink-0 bg-[#EBC58F] px-2.5 py-0.5 text-sm font-extrabold">C · {p.pos}º</span>
                    </div>
                    <dl className="num flex flex-wrap gap-5">
                      <div>
                        <dt className="text-sm text-[#6B4A2E]">{ano}</dt>
                        <dd className="text-xl font-extrabold">{reais(p.valor)}</dd>
                      </div>
                      <div>
                        <dt className="text-sm text-[#6B4A2E]">{ant}</dt>
                        <dd className="text-xl text-[#6B4A2E]">{p.ant ? reais(p.ant) : "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-sm text-[#6B4A2E]">Variação</dt>
                        <dd className={`text-xl font-extrabold ${v === null ? "" : v >= 0 ? "text-[#08703F]" : "text-[#C62828]"}`}>{v === null ? "—" : sinal(v, 0)}</dd>
                      </div>
                    </dl>
                    <ul className="flex flex-wrap gap-1.5">
                      {p.motivos.map((m) => (
                        <li key={m} className="border-2 border-[#2A1601] bg-[#FFEED9] px-2.5 py-1 text-[15px]">
                          {m}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <ListaProdutos itens={itens} ano={ano} temAnterior={temAnterior} />

        <p className="text-[15px] text-[#7A5A3A]">
          {produtos(todosItens.length)} vendidos em {ano}, somando {reais(atual.total)}.{pequenos > 0 && ` Desses, ${produtos(pequenos)} venderam menos de ${reais(MINIMO_ANO)} no ano (${reais(valorPequenos)} somados): entram no total e nas porcentagens, mas não aparecem no gráfico nem na lista.`} Mesma regra do faturamento. Classe calculada pelo faturamento de {ano}.
          Margem = 1 − custo cadastrado no Gdoor ÷ venda; produto sem custo cadastrado fica sem margem. Produtos que venderam menos de R$ 50 no total e pararam há mais de 180 dias ficam fora (lista na Saúde dos dados).
          {parcial && ` ${ano} vai só até ${dataBr(backup!)}, então a variação contra ${ant} (ano inteiro) sai um pouco para baixo.`}
        </p>
      </div>
    </div>
  );
}
