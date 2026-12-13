import type { Metadata } from "next";
import Link from "next/link";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dataBr, escolherAno, inteiro, porcento, reais } from "@/lib/formato";
import { Cabecalho, Numero, Quadros, SeletorAno } from "@/components/quadro";
import { lerTudo } from "@/lib/paginar";

export const metadata: Metadata = { title: "Produtos" };

type Produto = { codigo: string; descricao: string; grupo: string | null; und: string | null; qtd: number; valor: number; custo: number; vendas: number };
type ComClasse = Produto & { pos: number; acumulado: number; classe: "A" | "B" | "C" };

const SEM_GRUPO = "Sem grupo";
const LIMITE = 50;

/** Margem bruta estimada: só conta o que tem custo cadastrado (custo zero daria 100% falso). */
function margem(itens: Produto[]): { pct: number | null; cobertura: number } {
  const comCusto = itens.filter((p) => p.custo > 0);
  const valor = comCusto.reduce((s, p) => s + p.valor, 0);
  const custo = comCusto.reduce((s, p) => s + p.custo, 0);
  const total = itens.reduce((s, p) => s + p.valor, 0);
  return { pct: valor ? 1 - custo / valor : null, cobertura: total ? valor / total : 0 };
}
const fmtMargem = (m: number | null) => (m === null ? "—" : (m * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%");

export default async function ProdutosPage({ searchParams }: PageProps<"/produtos">) {
  await exigirFinancas();
  const supabase = await createClient();
  const sp = await searchParams;

  const [{ data: anosRaw }, { data: carga }] = await Promise.all([
    supabase.from("gdoor_produtos_ano").select("ano").order("ano", { ascending: false }).limit(1),
    supabase.from("gdoor_cargas").select("backup_ate").limit(1).maybeSingle(),
  ]);
  // Anos com dados: do primeiro ano do faturamento ao mais recente.
  const ultimoAno = anosRaw?.[0]?.ano as number | undefined;
  const { data: primeiro } = await supabase.from("gdoor_produtos_ano").select("ano").order("ano").limit(1);
  const anos = ultimoAno && primeiro?.[0] ? Array.from({ length: ultimoAno - primeiro[0].ano + 1 }, (_, i) => primeiro[0].ano + i) : [];
  const ano = escolherAno(anos, sp.ano);

  const data = await lerTudo((de, ate) =>
    supabase
      .from("gdoor_produtos_ano")
      .select("codigo, descricao, grupo, und, qtd, valor, custo, vendas")
      .eq("ano", ano)
      .order("valor", { ascending: false })
      .order("codigo")
      .range(de, ate),
  );
  const produtos: Produto[] = data.map((p) => ({ ...p, qtd: Number(p.qtd), valor: Number(p.valor), custo: Number(p.custo) }));

  if (!produtos.length) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
        <Cabecalho sobre="O que a loja vende" titulo="Produtos" />
        <p className="border border-forte px-5 py-12 text-center text-lg">
          Ainda não há dados de produtos. Rode a carga do Gdoor (veja o CLAUDE.md do projeto).
        </p>
      </div>
    );
  }

  // Curva ABC: A = produtos que somam os primeiros 80% do faturamento, B = até 95%, C = o resto.
  const total = produtos.reduce((s, p) => s + p.valor, 0);
  const somas = produtos.reduce<number[]>((l, p) => [...l, (l.at(-1) ?? 0) + p.valor], []);
  const abc: ComClasse[] = produtos.map((p, i) => {
    const antes = (somas[i] - p.valor) / total;
    return { ...p, pos: i + 1, acumulado: somas[i] / total, classe: antes < 0.8 ? "A" : antes < 0.95 ? "B" : "C" };
  });
  const classes = (["A", "B", "C"] as const).map((c) => {
    const itens = abc.filter((p) => p.classe === c);
    return { c, n: itens.length, valor: itens.reduce((s, p) => s + p.valor, 0) };
  });

  // Grupos
  const grupos = new Map<string, Produto[]>();
  for (const p of produtos) {
    const g = p.grupo ?? SEM_GRUPO;
    grupos.set(g, [...(grupos.get(g) ?? []), p]);
  }
  const listaGrupos = [...grupos.entries()]
    .map(([nome, itens]) => ({ nome, n: itens.length, valor: itens.reduce((s, p) => s + p.valor, 0), ...margem(itens) }))
    .sort((a, b) => b.valor - a.valor);
  const maxGrupo = listaGrupos[0]?.valor ?? 1;

  const geral = margem(produtos);
  const abaixoDoCusto = produtos.filter((p) => p.custo > p.valor && p.valor > 0);
  const perdaAbaixo = abaixoDoCusto.reduce((s, p) => s + (p.custo - p.valor), 0);

  // Filtros da lista de produtos
  const filtroGrupo = typeof sp.grupo === "string" && grupos.has(sp.grupo) ? sp.grupo : null;
  const filtroClasse = sp.classe === "A" || sp.classe === "B" || sp.classe === "C" ? sp.classe : null;
  const todos = sp.todos === "1";
  const filtrados = abc.filter((p) => (!filtroGrupo || (p.grupo ?? SEM_GRUPO) === filtroGrupo) && (!filtroClasse || p.classe === filtroClasse));
  const mostrados = todos ? filtrados : filtrados.slice(0, LIMITE);
  const link = (mud: Record<string, string | null>) => {
    const q = new URLSearchParams({ ano: String(ano) });
    const atual: Record<string, string | null> = { grupo: filtroGrupo, classe: filtroClasse, todos: todos ? "1" : null, ...mud };
    for (const [k, v] of Object.entries(atual)) if (v) q.set(k, v);
    return `/produtos?${q.toString()}#lista`;
  };
  const backupAte = carga?.backup_ate ? String(carga.backup_ate) : null;
  const anoParcial = backupAte && Number(backupAte.slice(0, 4)) === ano ? `até ${dataBr(backupAte)}` : null;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
      <Cabecalho sobre="O que a loja vende" titulo="Produtos">
        <SeletorAno anos={anos} ano={ano} base="/produtos" />
      </Cabecalho>
      <p className="-mt-4 text-sm text-apagado">
        Itens das vendas do Gdoor em {ano}
        {anoParcial ? ` (${anoParcial})` : ""}. A margem é uma <strong className="font-semibold text-texto">estimativa</strong>: usa o custo
        cadastrado no Gdoor na hora da venda, que pode estar desatualizado.
      </p>

      <Quadros rotulo="Resumo dos produtos">
        <Numero rotulo="Produtos vendidos" valor={inteiro(produtos.length)} nota={`${reais(total)} no ano`} />
        <Numero
          rotulo="Curva A"
          valor={`${classes[0].n} produtos`}
          nota={`Fazem ${porcento(classes[0].valor, total, 0)} do faturamento`}
        />
        <Numero rotulo="Margem estimada" valor={fmtMargem(geral.pct)} nota={`Custo cadastrado em ${porcento(geral.cobertura, 1, 0)} das vendas`} />
        <Numero
          rotulo="Abaixo do custo"
          valor={`${abaixoDoCusto.length} produtos`}
          nota={abaixoDoCusto.length ? `Venda ${reais(perdaAbaixo)} menor que o custo` : "Nenhum no ano"}
          cor={abaixoDoCusto.length ? "text-alerta" : ""}
        />
      </Quadros>

      <section aria-labelledby="t-grupos" className="flex flex-col gap-3">
        <h2 id="t-grupos" className="text-xl font-extrabold">Por grupo</h2>
        <p className="-mt-1 text-sm text-apagado">Grupo do cadastro do Gdoor. Clique num grupo para ver os produtos dele.</p>
        <div className="overflow-x-auto border-t border-forte">
          <table className="num w-full min-w-[720px] border-collapse text-base">
            <thead>
              <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                <th scope="col" className="border-b border-forte py-3 pr-3 font-semibold">Grupo</th>
                <th scope="col" className="w-[38%] border-b border-forte p-3 font-semibold">Faturamento</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">% do ano</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Produtos</th>
                <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">Margem est.</th>
              </tr>
            </thead>
            <tbody>
              {listaGrupos.map((g) => (
                <tr key={g.nome} className={filtroGrupo === g.nome ? "bg-placa-2" : ""}>
                  <th scope="row" className="border-b border-linha py-2.5 pr-3 text-left font-semibold">
                    <Link href={link({ grupo: g.nome, todos: null })} className="underline-offset-4 hover:underline">
                      {g.nome === SEM_GRUPO ? <span className="text-alerta">{g.nome}</span> : g.nome}
                    </Link>
                  </th>
                  <td className="border-b border-linha p-2.5">
                    <div className="flex items-center gap-3">
                      <span className="w-28 shrink-0 text-right font-bold">{reais(g.valor)}</span>
                      <span className="h-3 flex-1" aria-hidden>
                        <span className="block h-full rounded-r-[4px] bg-forte" style={{ width: `${(g.valor / maxGrupo) * 100}%` }} />
                      </span>
                    </div>
                  </td>
                  <td className="border-b border-linha p-2.5 text-right">{porcento(g.valor, total)}</td>
                  <td className="border-b border-linha p-2.5 text-right">{inteiro(g.n)}</td>
                  <td className="border-b border-linha py-2.5 pl-3 text-right" title={g.cobertura < 0.9 ? `Só ${porcento(g.cobertura, 1, 0)} das vendas do grupo têm custo` : undefined}>
                    {fmtMargem(g.pct)}
                    {g.cobertura < 0.9 && g.pct !== null ? <span className="text-apagado">*</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {listaGrupos.some((g) => g.cobertura < 0.9 && g.pct !== null) && (
          <p className="text-sm text-apagado">* Menos de 90% das vendas do grupo têm custo cadastrado: a margem é menos confiável.</p>
        )}
      </section>

      <section aria-labelledby="t-lista" id="lista" className="flex scroll-mt-4 flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="t-lista" className="text-xl font-extrabold">
            Produtos{filtroGrupo ? ` · ${filtroGrupo}` : ""}
            {filtroClasse ? ` · curva ${filtroClasse}` : ""}
          </h2>
          <nav aria-label="Curva ABC" className="flex border border-forte">
            {([null, "A", "B", "C"] as const).map((c) => (
              <Link
                key={c ?? "todas"}
                href={link({ classe: c, todos: null })}
                aria-current={filtroClasse === c ? "page" : undefined}
                className={`flex min-h-11 items-center px-4 font-bold ${filtroClasse === c ? "bg-forte text-white" : "bg-white hover:bg-placa-2"}`}
              >
                {c ? `Curva ${c}` : "Todas"}
              </Link>
            ))}
          </nav>
        </div>
        <p className="-mt-1 text-sm text-apagado">
          Curva A: {classes[0].n} produtos, {porcento(classes[0].valor, total, 0)} do faturamento. B: {classes[1].n}, {porcento(classes[1].valor, total, 0)}. C:{" "}
          {classes[2].n}, {porcento(classes[2].valor, total, 0)}. A curva A é o que não pode faltar na prateleira.
          {filtroGrupo ? (
            <>
              {" "}
              <Link href={link({ grupo: null, todos: null })} className="font-semibold text-texto underline underline-offset-4">
                Tirar o filtro de grupo
              </Link>
            </>
          ) : null}
        </p>
        <div className="overflow-x-auto border-t border-forte">
          <table className="num w-full min-w-[900px] border-collapse text-base">
            <thead>
              <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                <th scope="col" className="border-b border-forte py-3 pr-3 text-right font-semibold">#</th>
                <th scope="col" className="border-b border-forte p-3 font-semibold">Produto</th>
                <th scope="col" className="border-b border-forte p-3 font-semibold">Curva</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Faturamento</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Acumulado</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Quantidade</th>
                <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">Margem est.</th>
              </tr>
            </thead>
            <tbody>
              {mostrados.map((p) => {
                const m = p.custo > 0 ? 1 - p.custo / p.valor : null;
                return (
                  <tr key={p.codigo}>
                    <td className="border-b border-linha py-2.5 pr-3 text-right text-apagado">{p.pos}</td>
                    <th scope="row" className="max-w-[360px] border-b border-linha p-2.5 text-left font-semibold">
                      <span className="block">{p.descricao}</span>
                      <span className="block text-sm font-normal text-apagado">
                        {p.grupo ?? SEM_GRUPO} · cód. {p.codigo}
                      </span>
                    </th>
                    <td className="border-b border-linha p-2.5 font-bold">{p.classe}</td>
                    <td className="border-b border-linha p-2.5 text-right font-bold">{reais(p.valor)}</td>
                    <td className="border-b border-linha p-2.5 text-right text-apagado">{porcento(p.acumulado, 1)}</td>
                    <td className="border-b border-linha p-2.5 text-right">
                      {p.qtd.toLocaleString("pt-BR", { maximumFractionDigits: p.und === "KG" ? 1 : 0 })} {p.und?.toLowerCase() ?? ""}
                    </td>
                    <td className={`border-b border-linha py-2.5 pl-3 text-right font-semibold ${m !== null && m < 0 ? "text-alerta" : ""}`}>
                      {m === null ? <span className="font-normal text-apagado">sem custo</span> : (m < 0 ? "−" : "") + fmtMargem(Math.abs(m))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtrados.length > LIMITE && (
          <p className="text-sm">
            {todos ? `Mostrando todos os ${inteiro(filtrados.length)}.` : `Mostrando os ${LIMITE} primeiros de ${inteiro(filtrados.length)}.`}{" "}
            <Link href={link({ todos: todos ? null : "1" })} className="font-semibold underline underline-offset-4">
              {todos ? `Mostrar só os ${LIMITE} primeiros` : "Mostrar todos"}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}
