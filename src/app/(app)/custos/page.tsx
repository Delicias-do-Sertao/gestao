import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hojeNatal } from "@/lib/financas";
import { escolherAno, porcento, reais } from "@/lib/formato";
import { lerTudo } from "@/lib/paginar";
import { CATEGORIA_CMV, NATUREZAS, ORDEM_NATUREZAS, rotuloMesCurto, type Categoria, type Natureza } from "@/lib/custos";
import { CaixaTabela, Cartao, Cartoes, Pagina, Painel, TD, TF, TH, Titulo, VERMELHO } from "@/components/design";
import { SeletorAnoSelect } from "@/components/seletor-ano";
import { NovoCusto } from "./form";
import { EditarCusto } from "./editar";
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
      <Pagina>
        <Titulo sobre="Quanto a loja gasta" linha1="Custos" linha2="da loja" />
        <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">
          As categorias de custo ainda não existem no banco. Rode a migration <code>supabase/migrations/0006_custos.sql</code> no SQL Editor do Supabase.
        </p>
      </Pagina>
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

  const totalAno = comFat.reduce((t, o) => ({ fat: t.fat + o.m.fat, merc: t.merc + o.m.merc, desp: t.desp + o.m.fixo + o.m.variavel, ret: t.ret + o.m.retirada }), { fat: 0, merc: 0, desp: 0, ret: 0 });

  return (
    <Pagina>
      <Titulo
        sobre={`Custos · ${periodo}`}
        linha1="Quanto a"
        linha2="loja gasta"
        texto="O custo das mercadorias vem do Gdoor: o custo cadastrado de cada item vendido × a quantidade. As outras despesas, como aluguel e salários, são lançadas aqui."
      >
        <SeletorAnoSelect anos={anos} ano={ano} base="/custos" />
      </Titulo>

      <Cartoes rotulo="Resumo do ano">
        <Cartao rotulo="Faturamento" valor={reais(fat)} destaque>
          {comFat.length ? periodo : "Sem faturamento no ano"}
        </Cartao>
        <Cartao rotulo="Mercadorias" valor={reais(merc)}>
          {semMercadoria === comFat.length ? "Ainda não carregado do Gdoor" : `${porcento(merc, fat)} do faturamento`}
        </Cartao>
        <Cartao rotulo="Despesas" valor={reais(despesas)} alerta={despesas === 0 && comFat.length > 0}>
          {despesas === 0 ? "Nenhuma lançada ainda" : `${porcento(despesas, fat)} do faturamento`}
        </Cartao>
        <Cartao rotulo="Resultado" valor={reais(resultado)} cor={resultado < 0 ? VERMELHO : ""}>
          {semDespesa > 0 ? `Faltam despesas em ${semDespesa} ${semDespesa === 1 ? "mês" : "meses"}` : "Antes da retirada do dono"}
        </Cartao>
      </Cartoes>

      <Painel id="mes-a-mes" titulo="Mês a mês">
        <p className="-mt-2 text-[#6B4A2E]">
          Resultado = faturamento − mercadorias − despesas. A retirada do dono aparece à parte. Mês sem despesa lançada mostra só a margem das mercadorias.
        </p>
        <CaixaTabela>
          <table className="num w-full min-w-[860px] border-separate border-spacing-0 text-[17px]">
            <thead>
              <tr>
                <th scope="col" className={`${TH} text-left`}>Mês</th>
                <th scope="col" className={`${TH} text-right`}>Faturamento</th>
                <th scope="col" className={`${TH} text-right`}>Mercadorias</th>
                <th scope="col" className={`${TH} text-right`}>Margem</th>
                <th scope="col" className={`${TH} text-right`}>Despesas</th>
                <th scope="col" className={`${TH} text-right`}>Resultado</th>
                <th scope="col" className={`${TH} text-right`}>Retirada</th>
              </tr>
            </thead>
            <tbody>
              {meses.map((m, i) => {
                const desp = m.fixo + m.variavel;
                const temFat = m.fat > 0;
                const res = m.fat - m.merc - desp;
                const nada = !temFat && desp === 0 && m.merc === 0 && m.retirada === 0;
                return (
                  <tr key={i} className={nada ? "text-[#7A5A3A]" : ""}>
                    <th scope="row" className={`${TD} text-left font-extrabold`}>
                      {NOMES[i]}
                      {i === incompleto && <span className="font-normal text-[#6B4A2E]"> (incompleto)</span>}
                    </th>
                    <td className={`${TD} text-right`}>{temFat ? reais(m.fat) : "—"}</td>
                    <td className={`${TD} text-right`}>{m.merc ? reais(m.merc) : "—"}</td>
                    <td className={`${TD} text-right`}>{temFat && m.merc ? porcento(m.fat - m.merc, m.fat) : "—"}</td>
                    <td className={`${TD} text-right ${desp ? "" : "text-[#7A5A3A]"}`}>{desp ? reais(desp) : temFat ? "não lançadas" : "—"}</td>
                    <td className={`${TD} text-right font-extrabold ${temFat && res < 0 ? VERMELHO : ""}`}>{temFat ? reais(res) : "—"}</td>
                    <td className={`${TD} text-right`}>{m.retirada ? reais(m.retirada) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
            {comFat.length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row" className={`${TF} larga text-left tracking-[0.08em] text-[#FFB31E]`}>Total</th>
                  <td className={`${TF} text-right`}>{reais(totalAno.fat)}</td>
                  <td className={`${TF} text-right`}>{reais(totalAno.merc)}</td>
                  <td className={`${TF} text-right`}>{totalAno.merc ? porcento(totalAno.fat - totalAno.merc, totalAno.fat) : "—"}</td>
                  <td className={`${TF} text-right`}>{totalAno.desp ? reais(totalAno.desp) : "—"}</td>
                  <td className={`${TF} text-right`}>{reais(totalAno.fat - totalAno.merc - totalAno.desp)}</td>
                  <td className={`${TF} text-right`}>{totalAno.ret ? reais(totalAno.ret) : "—"}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </CaixaTabela>
      </Painel>

      <Painel id="categorias" titulo={`Por categoria em ${ano}`}>
        {catsAno.length === 0 ? (
          <p className="text-[#6B4A2E]">Nenhum custo em {ano}.</p>
        ) : (
          <CaixaTabela>
            <table className="num w-full min-w-[640px] border-separate border-spacing-0 text-[17px]">
              <thead>
                <tr>
                  <th scope="col" className={`${TH} text-left`}>Categoria</th>
                  <th scope="col" className={`${TH} text-left`}>Tipo</th>
                  <th scope="col" className={`${TH} text-right`}>No ano</th>
                  <th scope="col" className={`${TH} text-right`}>% do faturamento</th>
                  <th scope="col" className={`${TH} text-right`}>Meses</th>
                </tr>
              </thead>
              <tbody>
                {catsAno.map((c, i) => {
                  const b = i === catsAno.length - 1 ? "border-b-0" : "";
                  return (
                    <tr key={c.nome}>
                      <th scope="row" className={`${TD} ${b} text-left font-extrabold`}>{c.nome}</th>
                      <td className={`${TD} ${b} text-[#6B4A2E]`}>{NATUREZAS[c.natureza].rotulo}</td>
                      <td className={`${TD} ${b} text-right font-extrabold`}>{reais(c.total)}</td>
                      <td className={`${TD} ${b} text-right`}>{c.natureza === "retirada" ? "—" : porcento(c.total, fatAno)}</td>
                      <td className={`${TD} ${b} text-right`}>{c.meses}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CaixaTabela>
        )}
      </Painel>

      {podeEditar && <NovoCusto categorias={categorias} anos={anosForm} anoInicial={anoAtual} />}

      <Painel id="lancados" titulo={`Lançados à mão em ${ano}`}>
        {lancados.length === 0 ? (
          <p className="text-[#6B4A2E]">
            Nenhum ainda. {podeEditar ? "Use o formulário acima." : "Quem tem acesso de edição a Finanças pode lançar."} O custo das mercadorias
            ({CATEGORIA_CMV}) entra pela carga do Gdoor.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {lancados.map((g) => {
              const primeiro = g[0];
              const total = g.reduce((s, l) => s + Number(l.valor), 0);
              const iguais = new Set(g.map((l) => Number(l.valor))).size === 1;
              return (
                <li key={primeiro.grupo ?? primeiro.id} className="flex flex-wrap items-start justify-between gap-3 border-2 border-[#2A1601] bg-[#FFEED9] px-4 py-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="font-extrabold">
                      {primeiro.categoria}
                      {primeiro.descricao && <span className="font-normal text-[#6B4A2E]"> · {primeiro.descricao}</span>}
                    </p>
                    <p className="num text-[15px] text-[#6B4A2E]">
                      {g.map((l) => rotuloMesCurto(l.data.slice(0, 7))).join(", ")}
                      {" · "}
                      {iguais ? `${BRL.format(Number(primeiro.valor))} por mês` : "valor dividido"}
                      {g.length > 1 && ` · total ${BRL.format(total)}`}
                    </p>
                  </div>
                  {podeEditar && (
                    <div className="flex flex-wrap items-start justify-end gap-2 has-[details.editar[open]]:basis-full">
                    <details className="editar group text-sm open:order-last open:basis-full">
                      <summary className="botao-pequeno cursor-pointer list-none">
                        <span className="group-open:hidden">Editar</span>
                        <span className="hidden group-open:inline">Fechar edição</span>
                      </summary>
                      <div>
                        <EditarCusto
                          linhas={g.map((l) => ({ id: l.id, data: l.data, valor: Number(l.valor) }))}
                          categoria={primeiro.categoria}
                          descricao={primeiro.descricao ?? ""}
                          categorias={categorias}
                        />
                      </div>
                    </details>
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
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Painel>
    </Pagina>
  );
}
