import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hojeNatal } from "@/lib/financas";
import { escolherAno, porcento, reais } from "@/lib/formato";
import { lerTudo } from "@/lib/paginar";
import { CATEGORIA_CMV, NATUREZAS, ORDEM_NATUREZAS, rotuloMesCurto, type Categoria, type Natureza } from "@/lib/custos";
import { Cabecalho, Numero, Quadros, SeletorAno } from "@/components/quadro";
import { NovoCusto } from "./form";
import { excluirCusto } from "./actions";

export const metadata: Metadata = { title: "Custos" };

const NOMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

type LinhaMensal = { mes: string; tipo: "entrada" | "saida"; categoria: string; total: number };
type Manual = { id: string; data: string; valor: number; categoria: string; descricao: string; grupo: string | null };
type Mes = { fat: number; merc: number; fixo: number; variavel: number; retirada: number };

const vazio = (): Mes => ({ fat: 0, merc: 0, fixo: 0, variavel: 0, retirada: 0 });
const CAMPO: Record<Natureza, keyof Mes> = { mercadoria: "merc", fixo: "fixo", variavel: "variavel", retirada: "retirada" };

export default async function CustosPage({ searchParams }: PageProps<"/custos">) {
  const { podeEditar } = await exigirFinancas();
  const supabase = await createClient();
  const sp = await searchParams;
  const hoje = hojeNatal();
  const anoAtual = Number(hoje.mes.slice(0, 4));

  const [linhas, { data: cats, error: erroCats }, manuais, { data: ultimo }] = await Promise.all([
    lerTudo<LinhaMensal>((de, ate) =>
      supabase.from("lancamentos_mensal").select("mes, tipo, categoria, total").order("mes").order("tipo").order("categoria").range(de, ate),
    ),
    supabase.from("categorias_custo").select("nome, natureza, ordem, automatica, ativa").order("ordem"),
    lerTudo<Manual>((de, ate) =>
      supabase.from("lancamentos").select("id, data, valor, categoria, descricao, grupo").eq("tipo", "saida").eq("origem", "manual").order("data").order("id").range(de, ate),
    ),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: false }).limit(1).maybeSingle(),
  ]);

  if (erroCats) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-5 pb-16 pt-8">
        <Cabecalho sobre="Quanto a loja gasta" titulo="Custos" />
        <p className="border border-forte p-5">
          As categorias de custo ainda não existem no banco. Rode a migration <code>supabase/migrations/0006_custos.sql</code> no SQL Editor do Supabase.
        </p>
      </div>
    );
  }

  const categorias = (cats ?? []) as Categoria[];
  const natureza = new Map(categorias.map((c) => [c.nome, c.natureza]));

  // Soma por ano e mês, separando a saída pela natureza da categoria.
  const porAno = new Map<number, Mes[]>();
  const porCategoria = new Map<number, Map<string, number[]>>();
  for (const l of linhas) {
    const a = Number(l.mes.slice(0, 4));
    const m = Number(l.mes.slice(5, 7)) - 1;
    if (!porAno.has(a)) porAno.set(a, Array.from({ length: 12 }, vazio));
    const mes = porAno.get(a)![m];
    const total = Number(l.total);
    if (l.tipo === "entrada") {
      mes.fat += total;
      continue;
    }
    mes[CAMPO[natureza.get(l.categoria) ?? "variavel"]] += total;
    if (!porCategoria.has(a)) porCategoria.set(a, new Map());
    const cat = porCategoria.get(a)!;
    if (!cat.has(l.categoria)) cat.set(l.categoria, Array(12).fill(0));
    cat.get(l.categoria)![m] += total;
  }
  const anos = [...new Set([...porAno.keys(), anoAtual])].sort((a, b) => a - b);
  const ano = escolherAno(anos, sp.ano ?? String(anoAtual));
  const meses = porAno.get(ano) ?? Array.from({ length: 12 }, vazio);

  // Último dia com faturamento: o mês dele fica incompleto se não chegou ao fim.
  const limite = ultimo?.data ? String(ultimo.data) : null;
  const anoLimite = limite ? Number(limite.slice(0, 4)) : -1;
  const mesLimite = limite ? Number(limite.slice(5, 7)) - 1 : -1;
  const incompleto =
    limite && ano === anoLimite && Number(limite.slice(8, 10)) < new Date(Date.UTC(anoLimite, mesLimite + 1, 0)).getUTCDate() ? mesLimite : -1;

  // Os quadros só olham meses com faturamento (custo lançado para o futuro não entra).
  const comFat = meses.map((m, i) => ({ m, i })).filter((o) => o.m.fat > 0);
  const soma = (k: keyof Mes) => comFat.reduce((s, o) => s + o.m[k], 0);
  const fat = soma("fat");
  const merc = soma("merc");
  const despesas = soma("fixo") + soma("variavel");
  const resultado = fat - merc - despesas;
  const semDespesa = comFat.filter((o) => o.m.fixo + o.m.variavel === 0).length;
  const semMercadoria = comFat.filter((o) => o.m.merc === 0).length;
  const periodo = comFat.length ? `${NOMES[comFat[0].i].slice(0, 3)} a ${NOMES[comFat.at(-1)!.i].slice(0, 3).toLowerCase()} de ${ano}` : `${ano}`;

  // Categorias do ano, na ordem das naturezas.
  const catsAno = [...(porCategoria.get(ano) ?? new Map<string, number[]>()).entries()]
    .map(([nome, v]) => ({ nome, natureza: natureza.get(nome) ?? ("variavel" as Natureza), total: v.reduce((s, x) => s + x, 0), meses: v.filter((x) => x > 0).length }))
    .filter((c) => c.total > 0)
    .sort((a, b) => ORDEM_NATUREZAS.indexOf(a.natureza) - ORDEM_NATUREZAS.indexOf(b.natureza) || b.total - a.total);
  const fatAno = meses.reduce((s, m) => s + m.fat, 0);

  // Lançamentos manuais agrupados (um custo em vários meses vira uma linha). Mostra os que tocam o ano.
  const grupos = new Map<string, Manual[]>();
  for (const l of manuais) {
    const k = l.grupo ?? l.id;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(l);
  }
  const lancados = [...grupos.values()]
    .filter((g) => g.some((l) => l.data.startsWith(`${ano}-`)))
    .sort((a, b) => b[0].data.localeCompare(a[0].data) || a[0].categoria.localeCompare(b[0].categoria));

  const anosForm = [anoAtual - 1, anoAtual, anoAtual + 1];

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
      <Cabecalho sobre="Quanto a loja gasta" titulo="Custos">
        <SeletorAno anos={anos} ano={ano} base="/custos" />
      </Cabecalho>
      <p className="-mt-4 max-w-[80ch] text-sm text-apagado">
        O custo das mercadorias vem do Gdoor: o custo cadastrado de cada item vendido × a quantidade. É uma estimativa (vale o custo que estava no
        cadastro). As outras despesas, como aluguel e salários, são lançadas aqui.
      </p>

      <Quadros rotulo="Resumo do ano">
        <Numero rotulo="Faturamento" valor={reais(fat)} nota={comFat.length ? periodo : "Sem faturamento no ano"} />
        <Numero
          rotulo="Mercadorias"
          valor={reais(merc)}
          nota={semMercadoria === comFat.length ? "Ainda não carregado do Gdoor" : `${porcento(merc, fat)} do faturamento`}
        />
        <Numero
          rotulo="Despesas"
          valor={reais(despesas)}
          nota={despesas === 0 ? "Nenhuma lançada ainda" : `${porcento(despesas, fat)} do faturamento`}
        />
        <Numero
          rotulo="Resultado"
          valor={reais(resultado)}
          nota={semDespesa > 0 ? `Faltam despesas em ${semDespesa} ${semDespesa === 1 ? "mês" : "meses"}` : "Antes da retirada do dono"}
          cor={resultado < 0 ? "text-alerta" : ""}
        />
      </Quadros>

      <section aria-label="Mês a mês" className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Mês a mês</h2>
        <p className="text-sm text-apagado">
          Resultado = faturamento − mercadorias − despesas. A retirada do dono aparece à parte. Mês sem despesa lançada mostra só a margem das mercadorias.
        </p>
        <div className="overflow-x-auto border-t border-forte">
          <table className="num w-full min-w-[860px] border-collapse text-base">
            <thead>
              <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                <th scope="col" className="border-b border-forte py-3 pr-3 font-semibold">Mês</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Faturamento</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Mercadorias</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Margem</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Despesas</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Resultado</th>
                <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">Retirada</th>
              </tr>
            </thead>
            <tbody>
              {meses.map((m, i) => {
                const desp = m.fixo + m.variavel;
                const temFat = m.fat > 0;
                const res = m.fat - m.merc - desp;
                const nada = !temFat && desp === 0 && m.merc === 0 && m.retirada === 0;
                return (
                  <tr key={i} className={nada ? "text-apagado" : ""}>
                    <th scope="row" className="border-b border-linha py-2.5 pr-3 text-left font-semibold">
                      {NOMES[i]}
                      {i === incompleto && <span className="font-normal text-apagado"> (incompleto)</span>}
                    </th>
                    <td className="border-b border-linha p-2.5 text-right">{temFat ? reais(m.fat) : "—"}</td>
                    <td className="border-b border-linha p-2.5 text-right">{m.merc ? reais(m.merc) : "—"}</td>
                    <td className="border-b border-linha p-2.5 text-right">{temFat && m.merc ? porcento(m.fat - m.merc, m.fat) : "—"}</td>
                    <td className={`border-b border-linha p-2.5 text-right ${desp ? "" : "text-apagado"}`}>
                      {desp ? reais(desp) : temFat ? "não lançadas" : "—"}
                    </td>
                    <td className={`border-b border-linha p-2.5 text-right font-bold ${temFat && res < 0 ? "text-alerta" : ""}`}>
                      {temFat ? reais(res) : "—"}
                    </td>
                    <td className="border-b border-linha py-2.5 pl-3 text-right">{m.retirada ? reais(m.retirada) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Por categoria" className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Por categoria em {ano}</h2>
        {catsAno.length === 0 ? (
          <p className="text-apagado">Nenhum custo em {ano}.</p>
        ) : (
          <div className="overflow-x-auto border-t border-forte">
            <table className="num w-full min-w-[640px] border-collapse text-base">
              <thead>
                <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                  <th scope="col" className="border-b border-forte py-3 pr-3 font-semibold">Categoria</th>
                  <th scope="col" className="border-b border-forte p-3 font-semibold">Tipo</th>
                  <th scope="col" className="border-b border-forte p-3 text-right font-semibold">No ano</th>
                  <th scope="col" className="border-b border-forte p-3 text-right font-semibold">% do faturamento</th>
                  <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">Meses</th>
                </tr>
              </thead>
              <tbody>
                {catsAno.map((c) => (
                  <tr key={c.nome}>
                    <th scope="row" className="border-b border-linha py-2.5 pr-3 text-left font-semibold">
                      {c.nome}
                    </th>
                    <td className="border-b border-linha p-2.5 text-apagado">{NATUREZAS[c.natureza].rotulo}</td>
                    <td className="border-b border-linha p-2.5 text-right font-bold">{reais(c.total)}</td>
                    <td className="border-b border-linha p-2.5 text-right">{c.natureza === "retirada" ? "—" : porcento(c.total, fatAno)}</td>
                    <td className="border-b border-linha py-2.5 pl-3 text-right">{c.meses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {podeEditar && <NovoCusto categorias={categorias} anos={anosForm} anoInicial={anoAtual} />}

      <section aria-label="Custos lançados" className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold">Custos lançados à mão em {ano}</h2>
        {lancados.length === 0 ? (
          <p className="text-apagado">
            Nenhum ainda. {podeEditar ? "Use o formulário acima." : "Quem tem acesso de edição a Finanças pode lançar."} O custo das mercadorias
            ({CATEGORIA_CMV}) entra pela carga do Gdoor.
          </p>
        ) : (
          <ul className="border-t border-forte">
            {lancados.map((g) => {
              const primeiro = g[0];
              const total = g.reduce((s, l) => s + Number(l.valor), 0);
              const iguais = new Set(g.map((l) => Number(l.valor))).size === 1;
              return (
                <li key={primeiro.grupo ?? primeiro.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-linha py-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="font-semibold">
                      {primeiro.categoria}
                      {primeiro.descricao && <span className="font-normal text-apagado"> · {primeiro.descricao}</span>}
                    </p>
                    <p className="num text-sm text-apagado">
                      {g.map((l) => rotuloMesCurto(l.data.slice(0, 7))).join(", ")}
                      {" · "}
                      {iguais ? `${BRL.format(Number(primeiro.valor))} por mês` : "valor dividido"}
                      {g.length > 1 && ` · total ${BRL.format(total)}`}
                    </p>
                  </div>
                  {podeEditar && (
                    <details className="text-sm">
                      <summary className="botao-pequeno cursor-pointer list-none">Excluir</summary>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {g.length > 1 ? (
                          <form action={excluirCusto}>
                            <input type="hidden" name="grupo" value={primeiro.grupo ?? ""} />
                            <button className="botao-pequeno text-alerta">Excluir os {g.length} meses</button>
                          </form>
                        ) : (
                          <form action={excluirCusto}>
                            <input type="hidden" name="id" value={primeiro.id} />
                            <button className="botao-pequeno text-alerta">Confirmar exclusão</button>
                          </form>
                        )}
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
