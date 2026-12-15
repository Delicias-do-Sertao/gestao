import type { Metadata } from "next";
import Link from "next/link";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { escolherAno } from "@/lib/formato";
import { lerTudo } from "@/lib/paginar";
import { incompletos } from "@/lib/resumo";
import type { Natureza } from "@/lib/custos";
import { CaixaTabela, Cartao, Cartoes, Pagina, Painel, TD, TF, TH, Titulo, VERMELHO } from "@/components/design";
import { SeletorAnoSelect } from "@/components/seletor-ano";

export const metadata: Metadata = { title: "DRE" };

const CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
// No Simples Nacional o imposto incide sobre a venda: sai antes, como dedução da receita.
const IMPOSTOS = "Impostos";

const reais = (n: number) => (n < 0 ? "−R$ " : "R$ ") + Math.abs(Math.round(n)).toLocaleString("pt-BR");
const curto = (n: number) => (n === 0 ? "—" : (n < 0 ? "−" : "") + Math.abs(Math.round(n)).toLocaleString("pt-BR"));
const pct = (n: number, d = 1) => (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";

type Linha = { mes: string; tipo: "entrada" | "saida"; categoria: string; total: number };
type Grupo = "impostos" | "mercadoria" | "variavel" | "fixo" | "retirada";

export default async function DrePage({ searchParams }: PageProps<"/dre">) {
  await exigirFinancas();
  const supabase = await createClient();
  const [linhas, { data: cats }, dias, { data: ult }, { data: pri }] = await Promise.all([
    lerTudo<Linha>((de, ate) =>
      supabase.from("lancamentos_mensal").select("mes, tipo, categoria, total").order("mes").order("tipo").order("categoria").range(de, ate),
    ),
    supabase.from("categorias_custo").select("nome, natureza, ordem").order("ordem"),
    lerTudo<{ data: string }>((de, ate) => supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data").range(de, ate)),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: true }).limit(1).maybeSingle(),
  ]);

  const natureza = new Map((cats ?? []).map((c) => [c.nome as string, c.natureza as Natureza]));
  const ordem = new Map((cats ?? []).map((c) => [c.nome as string, c.ordem as number]));
  const grupoDe = (cat: string): Grupo => (cat === IMPOSTOS ? "impostos" : (natureza.get(cat) ?? "variavel"));

  const anos = [...new Set(linhas.map((l) => Number(l.mes.slice(0, 4))))].sort((a, b) => a - b);
  const ano = escolherAno(anos, (await searchParams).ano);
  const doAno = linhas.filter((l) => l.mes.startsWith(`${ano}-`));

  // Valores por mês: receita e cada categoria de saída.
  const receita = Array(12).fill(0) as number[];
  const porCat = new Map<string, number[]>();
  for (const l of doAno) {
    const m = Number(l.mes.slice(5, 7)) - 1;
    if (l.tipo === "entrada") receita[m] += Number(l.total);
    else {
      if (!porCat.has(l.categoria)) porCat.set(l.categoria, Array(12).fill(0));
      porCat.get(l.categoria)![m] += Number(l.total);
    }
  }
  const diasAbertos = Array(12).fill(0) as number[];
  for (const d of dias) if (String(d.data).startsWith(`${ano}-`)) diasAbertos[Number(String(d.data).slice(5, 7)) - 1]++;

  const meses = CURTOS.map((_, i) => i).filter((i) => receita[i] > 0);
  const inc = incompletos(ano, pri?.data ? String(pri.data) : null, ult?.data ? String(ult.data) : null);
  const soma = (g: Grupo) => (i: number) => [...porCat.entries()].filter(([c]) => grupoDe(c) === g).reduce((s, [, v]) => s + v[i], 0);
  const imp = soma("impostos");
  const cmv = soma("mercadoria");
  const varia = soma("variavel");
  const fixo = soma("fixo");
  const ret = soma("retirada");

  const calc = (i: number) => {
    const liquida = receita[i] - imp(i);
    const bruto = liquida - cmv(i);
    const mc = bruto - varia(i);
    const op = mc - fixo(i);
    return { receita: receita[i], imp: imp(i), liquida, cmv: cmv(i), bruto, varia: varia(i), mc, fixo: fixo(i), op, ret: ret(i), sobra: op - ret(i) };
  };
  type Calc = ReturnType<typeof calc>;
  const porMes = CURTOS.map((_, i) => calc(i));
  const total = meses.reduce<Calc>(
    (t, i) => Object.fromEntries(Object.keys(t).map((k) => [k, t[k as keyof Calc] + porMes[i][k as keyof Calc]])) as Calc,
    { receita: 0, imp: 0, liquida: 0, cmv: 0, bruto: 0, varia: 0, mc: 0, fixo: 0, op: 0, ret: 0, sobra: 0 },
  );

  // Ponto de equilíbrio: só meses completos com despesa fixa lançada.
  const base = meses.filter((i) => !inc.has(i) && porMes[i].fixo > 0);
  const recBase = base.reduce((s, i) => s + porMes[i].receita, 0);
  const mcBase = base.reduce((s, i) => s + porMes[i].mc, 0);
  const fixoMedio = base.length ? base.reduce((s, i) => s + porMes[i].fixo, 0) / base.length : 0;
  const mcPct = recBase ? mcBase / recBase : 0;
  const equilibrio = mcPct > 0 ? fixoMedio / mcPct : null;
  const diasMedios = base.length ? base.reduce((s, i) => s + diasAbertos[i], 0) / base.length : 0;
  const receitaMedia = base.length ? recBase / base.length : 0;
  const folga = equilibrio ? receitaMedia / equilibrio - 1 : null;

  if (!meses.length) {
    return (
      <Pagina>
        <Titulo sobre="Demonstração do resultado" linha1="DRE" linha2="da loja" />
        <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">Ainda não há faturamento em {ano}.</p>
      </Pagina>
    );
  }

  // Detalhe de cada grupo: categorias com valor no ano, na ordem do cadastro.
  const cats_ = (g: Grupo) =>
    [...porCat.entries()]
      .filter(([c, v]) => grupoDe(c) === g && meses.some((i) => v[i] !== 0))
      .sort(([a], [b]) => (ordem.get(a) ?? 99) - (ordem.get(b) ?? 99));

  const semFixo = meses.filter((i) => porMes[i].fixo === 0);

  // "De cada R$ 100 vendidos": para onde vai a receita do ano.
  const fatias = [
    { rotulo: "Impostos", v: total.imp, cor: "#6B4A2E", fg: "#FFEED9" },
    { rotulo: "Mercadorias", v: total.cmv, cor: "#2A1601", fg: "#FFEED9" },
    { rotulo: "Despesas variáveis", v: total.varia, cor: "#A9805A", fg: "#2A1601" },
    { rotulo: "Despesas fixas", v: total.fixo, cor: "#EBC58F", fg: "#2A1601" },
    { rotulo: total.op >= 0 ? "Resultado" : "Prejuízo", v: Math.max(total.op, 0), cor: "#FFB31E", fg: "#2A1601" },
  ].filter((f) => f.v > 0);

  const celulas = ({ valores, forte = false, sinal = false }: { valores: (c: Calc) => number; forte?: boolean; sinal?: boolean }) => (
    <>
      {CURTOS.map((_, i) => {
        const v = valores(porMes[i]);
        const tem = receita[i] > 0;
        return (
          <td key={i} className={`${TD} whitespace-nowrap text-right ${forte ? "font-extrabold" : ""} ${sinal && tem && v < 0 ? VERMELHO : ""} ${inc.has(i) ? "bg-[#FFEED9]" : ""}`}>
            {tem ? curto(v) : ""}
          </td>
        );
      })}
      <td className={`${TD} whitespace-nowrap border-l-[3px] border-l-[#2A1601] text-right font-extrabold ${sinal && valores(total) < 0 ? VERMELHO : ""}`}>
        {reais(valores(total))}
      </td>
      <td className={`${TD} text-right text-[#6B4A2E]`}>{total.receita ? pct(valores(total) / total.receita) : "—"}</td>
    </>
  );

  const conta = ({ rotulo, sinal, valores }: { rotulo: string; sinal: "−" | "+"; valores: (c: Calc) => number }) => (
    <tr>
      <th scope="row" className={`${TD} sticky left-0 bg-[#FFF7EC] text-left font-bold`}>
        <span className="mr-1.5 inline-block w-3 text-[#6B4A2E]">{sinal}</span>
        {rotulo}
      </th>
      {celulas({ valores: valores })}
    </tr>
  );
  const detalhe = ({ g }: { g: Grupo }) =>
    cats_(g).length < 2 ? null :
    cats_(g).map(([c, v]) => (
      <tr key={c} className="text-[15px] text-[#6B4A2E]">
        <th scope="row" className={`${TD} sticky left-0 bg-[#FFF7EC] py-2 pl-10 text-left font-normal`}>
          {c}
        </th>
        {CURTOS.map((_, i) => (
          <td key={i} className={`${TD} whitespace-nowrap py-2 text-right ${inc.has(i) ? "bg-[#FFEED9]" : ""}`}>
            {receita[i] > 0 ? curto(v[i]) : ""}
          </td>
        ))}
        <td className={`${TD} whitespace-nowrap border-l-[3px] border-l-[#2A1601] py-2 text-right`}>{reais(meses.reduce((s, i) => s + v[i], 0))}</td>
        <td className={`${TD} py-2 text-right`}>{total.receita ? pct(meses.reduce((s, i) => s + v[i], 0) / total.receita) : "—"}</td>
      </tr>
    ));
  const resultado = ({ rotulo, valores, destaque = false }: { rotulo: string; valores: (c: Calc) => number; destaque?: boolean }) => (
    <tr className={destaque ? "bg-[#FFB31E]" : "bg-[#F7DDBE]"}>
      <th scope="row" className={`${TD} sticky left-0 text-left font-extrabold uppercase tracking-[0.04em] ${destaque ? "bg-[#FFB31E]" : "bg-[#F7DDBE]"}`}>
        <span className="mr-1.5 inline-block w-3">=</span>
        {rotulo}
      </th>
      {celulas({ valores: valores, forte: true, sinal: true })}
    </tr>
  );

  return (
    <Pagina>
      <Titulo
        sobre={`Demonstração do resultado · ${ano}`}
        linha1="DRE"
        linha2="da loja"
        texto="Da venda ao que sobra: primeiro sai o imposto, depois a mercadoria, as despesas que acompanham a venda e por fim as fixas."
      >
        <SeletorAnoSelect anos={anos} ano={ano} base="/dre" />
      </Titulo>

      <Cartoes rotulo="Resumo da DRE">
        <Cartao rotulo="Receita líquida" valor={reais(total.liquida)} destaque>
          {reais(total.receita)} vendidos − {reais(total.imp)} de impostos
        </Cartao>
        <Cartao rotulo="Margem de contribuição" valor={pct(total.receita ? total.mc / total.receita : 0)}>
          De cada R$ 100 vendidos, sobram R$ {Math.round(total.receita ? (100 * total.mc) / total.receita : 0)} para pagar o fixo
        </Cartao>
        <Cartao rotulo="Resultado operacional" valor={reais(total.op)} cor={total.op < 0 ? VERMELHO : ""} alerta={total.op < 0}>
          Margem de {pct(total.receita ? total.op / total.receita : 0)} sobre a venda
        </Cartao>
        <Cartao rotulo="Ponto de equilíbrio" valor={equilibrio ? reais(equilibrio) : "—"} alerta={folga !== null && folga < 0.1}>
          {equilibrio
            ? `por mês, ou ${reais(equilibrio / (diasMedios || 1))} por dia aberto`
            : "Lance as despesas fixas em Custos para calcular"}
        </Cartao>
      </Cartoes>

      {semFixo.length > 0 && (
        <p className="border-[3px] border-[#C62828] bg-[#FFF7EC] p-4 text-[17px]">
          <b className="text-[#C62828]">Atenção:</b> {semFixo.length === 1 ? "o mês" : "os meses"} {semFixo.map((i) => CURTOS[i].toLowerCase()).join(", ")}{" "}
          {semFixo.length === 1 ? "está" : "estão"} sem despesa fixa lançada, então o resultado aparece maior do que é.{" "}
          <Link href="/custos" className="font-extrabold underline">
            Lançar em Custos
          </Link>
        </p>
      )}

      <Painel id="dre-tabela" titulo={`DRE de ${ano}, mês a mês`}>
        <p className="-mt-2 text-[#6B4A2E]">
          Valores em reais. As linhas amarelas são os resultados de cada etapa. A coluna % mostra quanto cada linha pesa sobre a receita do ano.
          {inc.size > 0 && " Mês com fundo mais claro está incompleto."}
        </p>
        <CaixaTabela>
          <table className="num w-full min-w-[1280px] border-separate border-spacing-0 text-base">
            <thead>
              <tr>
                <th scope="col" className={`${TH} sticky left-0 z-10 min-w-[250px] text-left`}>
                  Conta
                </th>
                {CURTOS.map((c, i) => (
                  <th key={c} scope="col" className={`${TH} text-right`}>
                    {c}
                    {inc.has(i) && <span className="block text-[10px] tracking-normal">parcial</span>}
                  </th>
                ))}
                <th scope="col" className={`${TH} border-l-[3px] border-l-[#2A1601] text-right`}>
                  Total
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className={`${TD} sticky left-0 bg-[#FFF7EC] text-left font-extrabold uppercase tracking-[0.04em]`}>
                  Receita bruta
                </th>
                {celulas({ valores: (c) => c.receita, forte: true })}
              </tr>
              {conta({ rotulo: "Impostos sobre a venda", sinal: "−", valores: (c) => c.imp })}
              {resultado({ rotulo: "Receita líquida", valores: (c) => c.liquida })}
              {conta({ rotulo: "Custo das mercadorias (CMV)", sinal: "−", valores: (c) => c.cmv })}
              {detalhe({ g: "mercadoria" })}
              {resultado({ rotulo: "Lucro bruto", valores: (c) => c.bruto })}
              {conta({ rotulo: "Despesas variáveis", sinal: "−", valores: (c) => c.varia })}
              {detalhe({ g: "variavel" })}
              {resultado({ rotulo: "Margem de contribuição", valores: (c) => c.mc })}
              {conta({ rotulo: "Despesas fixas", sinal: "−", valores: (c) => c.fixo })}
              {detalhe({ g: "fixo" })}
              {resultado({ rotulo: "Resultado operacional", valores: (c) => c.op, destaque: true })}
              {conta({ rotulo: "Retirada do dono", sinal: "−", valores: (c) => c.ret })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className={`${TF} sticky left-0 z-10 text-left uppercase tracking-[0.04em] text-[#FFB31E]`}>
                  = Fica na empresa
                </th>
                {CURTOS.map((_, i) => (
                  <td key={i} className={`${TF} whitespace-nowrap text-right ${receita[i] > 0 && porMes[i].sobra < 0 ? "text-[#FF8A80]" : ""}`}>
                    {receita[i] > 0 ? curto(porMes[i].sobra) : ""}
                  </td>
                ))}
                <td className={`${TF} whitespace-nowrap border-l-[3px] border-l-[#FFB31E] text-right ${total.sobra < 0 ? "text-[#FF8A80]" : ""}`}>{reais(total.sobra)}</td>
                <td className={`${TF} text-right`}>{total.receita ? pct(total.sobra / total.receita) : "—"}</td>
              </tr>
            </tfoot>
          </table>
        </CaixaTabela>
      </Painel>

      <Painel id="cem" titulo="De cada R$ 100 vendidos">
        <div className="flex h-16 w-full overflow-hidden border-[3px] border-[#2A1601]" role="img" aria-label="Divisão da receita do ano">
          {fatias.map((f) => (
            <div
              key={f.rotulo}
              className="num flex items-center justify-center overflow-hidden text-sm font-extrabold"
              style={{ width: `${(100 * f.v) / total.receita}%`, background: f.cor, color: f.fg }}
              title={`${f.rotulo}: R$ ${((100 * f.v) / total.receita).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}`}
            >
              {(100 * f.v) / total.receita >= 5 ? `R$ ${Math.round((100 * f.v) / total.receita)}` : ""}
            </div>
          ))}
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {fatias.map((f) => (
            <li key={f.rotulo} className="flex items-center gap-2">
              <span className="inline-block size-4 shrink-0 border border-[#2A1601]" style={{ background: f.cor }} />
              <span>
                {f.rotulo}: <b className="num">R$ {((100 * f.v) / total.receita).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</b>
              </span>
            </li>
          ))}
        </ul>
        {total.op < 0 && <p className={`font-extrabold ${VERMELHO}`}>No ano, as despesas passaram a receita em {reais(-total.op)}.</p>}
      </Painel>

      <Painel id="equilibrio" titulo="Ponto de equilíbrio" escuro>
        {equilibrio ? (
          <div className="flex flex-col gap-4 text-[17px] text-[#F2D3AE]">
            <p className="text-[#FFEED9]">
              Para pagar todas as despesas e empatar, a loja precisa vender{" "}
              <b className="num text-[#FFB31E]">{reais(equilibrio)} por mês</b>, cerca de{" "}
              <b className="num text-[#FFB31E]">{reais(equilibrio / (diasMedios || 1))} por dia aberto</b>.
            </p>
            <dl className="num grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <dt className="larga text-[12px] font-extrabold tracking-[0.12em] text-[#FFB31E]">Despesa fixa média</dt>
                <dd className="text-2xl font-extrabold text-[#FFEED9]">{reais(fixoMedio)} / mês</dd>
              </div>
              <div>
                <dt className="larga text-[12px] font-extrabold tracking-[0.12em] text-[#FFB31E]">Margem de contribuição</dt>
                <dd className="text-2xl font-extrabold text-[#FFEED9]">{pct(mcPct)}</dd>
              </div>
              <div>
                <dt className="larga text-[12px] font-extrabold tracking-[0.12em] text-[#FFB31E]">Venda média hoje</dt>
                <dd className="text-2xl font-extrabold text-[#FFEED9]">
                  {reais(receitaMedia)} / mês{" "}
                  {folga !== null && (
                    <span className={`text-base ${folga >= 0 ? "text-[#7FD9A8]" : "text-[#FF8A80]"}`}>
                      ({folga >= 0 ? "+" : "−"}
                      {pct(Math.abs(folga), 0)} {folga >= 0 ? "acima" : "abaixo"})
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <p className="text-[15px]">
              Conta: despesa fixa ÷ margem de contribuição. Usa os meses completos de {ano} que têm despesa fixa lançada ({base.length}{" "}
              {base.length === 1 ? "mês" : "meses"}). Cada R$ 1 vendido acima do ponto de equilíbrio deixa cerca de R$ {mcPct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} de lucro.
            </p>
          </div>
        ) : (
          <p className="text-[#F2D3AE]">Lance as despesas fixas em Custos para calcular quanto a loja precisa vender para empatar.</p>
        )}
      </Painel>

      <p className="text-[15px] text-[#7A5A3A]">
        Regime de competência: cada venda e cada custo contam no mês em que aconteceram, não no mês em que o dinheiro entrou ou saiu (isso fica na aba
        Pagamentos). O custo das mercadorias é o custo cadastrado no Gdoor × quantidade vendida. &quot;Impostos&quot; é a categoria lançada em Custos.
      </p>
    </Pagina>
  );
}
