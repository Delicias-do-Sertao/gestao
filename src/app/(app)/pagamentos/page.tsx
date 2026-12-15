import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { escolherAno } from "@/lib/formato";
import { FORMAS, type Forma } from "@/lib/taxas";
import { CaixaTabela, Cartao, Cartoes, Pagina, Painel, TD, TF, TH, Titulo, VERDE, VERMELHO } from "@/components/design";
import { SeletorAnoSelect } from "@/components/seletor-ano";

export const metadata: Metadata = { title: "Formas de pagamento e caixa" };

const CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const reais = (n: number) => (n < 0 ? "−R$ " : "R$ ") + Math.abs(Math.round(n)).toLocaleString("pt-BR");
const pct = (n: number, d = 1) => (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";

type Linha = { ano: number; mes: number; forma: Forma; vendas: number; valor: number };
type Mes = Record<Forma, number>;
const vazio = (): Mes => ({ credito: 0, debito: 0, pix: 0, dinheiro: 0, fiado: 0, outras: 0 });
const somaMes = (m: Mes) => Object.values(m).reduce((s, v) => s + v, 0);
const TAXA = Object.fromEntries(FORMAS.map((f) => [f.forma, f.taxa])) as Record<Forma, number>;

export default async function PagamentosPage({ searchParams }: PageProps<"/pagamentos">) {
  await exigirFinancas();
  const supabase = await createClient();
  const [{ data }, { data: ult }] = await Promise.all([
    supabase.from("gdoor_pagamentos_mes").select("ano, mes, forma, vendas, valor").order("ano").order("mes"),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const linhas = (data ?? []).map((l) => ({ ...l, valor: Number(l.valor) })) as Linha[];
  const anos = [...new Set(linhas.map((l) => l.ano))].sort((a, b) => a - b);

  if (!anos.length) {
    return (
      <Pagina>
        <Titulo sobre="Formas de pagamento" linha1="Como o" linha2="cliente paga" />
        <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">Ainda não há formas de pagamento carregadas. Rode a carga do Gdoor.</p>
      </Pagina>
    );
  }

  const ano = escolherAno(anos, (await searchParams).ano);
  const porAno = new Map<number, Mes[]>();
  const vendas = new Map<number, Mes>();
  for (const l of linhas) {
    if (!porAno.has(l.ano)) porAno.set(l.ano, Array.from({ length: 12 }, vazio));
    porAno.get(l.ano)![l.mes - 1][l.forma] += l.valor;
    if (!vendas.has(l.ano)) vendas.set(l.ano, vazio());
    vendas.get(l.ano)![l.forma] += l.vendas;
  }
  const meses = porAno.get(ano)!;
  const anterior = porAno.get(ano - 1);
  const ativos = CURTOS.map((_, i) => i).filter((i) => somaMes(meses[i]) > 0);

  const totalForma = vazio();
  for (const i of ativos) for (const f of FORMAS) totalForma[f.forma] += meses[i][f.forma];
  const total = somaMes(totalForma);
  const taxas = FORMAS.reduce((s, f) => s + totalForma[f.forma] * f.taxa, 0);
  const cartao = totalForma.credito + totalForma.debito;
  const economia = (totalForma.credito / 2) * (TAXA.credito - TAXA.pix);
  const totalAnt = anterior ? somaMes(anterior.reduce((t, m) => (FORMAS.forEach((f) => (t[f.forma] += m[f.forma])), t), vazio())) : 0;
  const fiadoAnt = anterior ? anterior.reduce((s, m) => s + m.fiado, 0) : 0;

  // Regime de caixa (estimativa): o que vende no mês e quanto disso entra no mesmo mês.
  // Dinheiro, Pix e débito entram no mês (débito cai no dia seguinte); o crédito cai uns 30 dias
  // depois, então o que entra é o crédito do mês anterior; o fiado só entra quando o cliente paga.
  const credAnterior = (i: number) => (i > 0 ? meses[i - 1].credito : (anterior?.[11].credito ?? 0));
  const caixa = ativos.map((i) => {
    const m = meses[i];
    const entra = m.dinheiro + m.outras + m.pix * (1 - TAXA.pix) + m.debito * (1 - TAXA.debito) + credAnterior(i) * (1 - TAXA.credito);
    return { i, vendido: somaMes(m), entra, fiado: m.fiado, credito: m.credito };
  });
  const ultimoDia = ult?.data ? String(ult.data) : null;
  const mesParcial = ultimoDia && Number(ultimoDia.slice(0, 4)) === ano ? Number(ultimoDia.slice(5, 7)) - 1 : -1;

  // Gráfico: 100% empilhado por mês.
  const W = 1000, H = 380, X0 = 56, X1 = 990, Y0 = 330, Y1 = 20;
  const passo = (X1 - X0) / 12;
  const larg = passo * 0.62;
  const y = (p: number) => Y0 - p * (Y0 - Y1);

  return (
    <Pagina>
      <Titulo
        sobre={`Formas de pagamento e caixa · ${ano}`}
        linha1="Como o"
        linha2="cliente paga"
        texto="Quanto entra em cada forma de pagamento, quanto a maquininha leva e quando o dinheiro de fato chega na conta."
      >
        <SeletorAnoSelect anos={anos} ano={ano} base="/pagamentos" />
      </Titulo>

      <Cartoes rotulo="Resumo dos pagamentos">
        <Cartao rotulo="No cartão" valor={pct(total ? cartao / total : 0, 0)} destaque>
          {reais(cartao)} em crédito e débito
        </Cartao>
        <Cartao rotulo="Taxas da maquininha" valor={reais(taxas)}>
          {pct(total ? taxas / total : 0, 2)} de tudo que foi vendido (estimado)
        </Cartao>
        <Cartao rotulo="Vendido fiado" valor={reais(totalForma.fiado)} alerta>
          {pct(total ? totalForma.fiado / total : 0)} das vendas
          {totalAnt ? ` · era ${pct(fiadoAnt / totalAnt)} em ${ano - 1}` : ""}
        </Cartao>
        <Cartao rotulo="Pix" valor={pct(total ? totalForma.pix / total : 0, 0)}>
          {reais(totalForma.pix)}, a forma mais barata depois do dinheiro
        </Cartao>
      </Cartoes>

      <Painel id="grafico" titulo="Peso de cada forma, mês a mês">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]" aria-label="Legenda">
          {FORMAS.map((f) => (
            <li key={f.forma} className="flex items-center gap-2">
              <span className="inline-block size-4 border border-[#2A1601]" style={{ background: f.cor }} />
              {f.rotulo}
            </li>
          ))}
        </ul>
        <svg viewBox={`0 0 ${W} ${H}`} className="num w-full" role="img" aria-label="Participação de cada forma de pagamento por mês">
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <g key={p}>
              <line x1={X0} x2={X1} y1={y(p)} y2={y(p)} stroke="#EBC58F" strokeWidth={1} />
              <text x={X0 - 10} y={y(p) + 5} textAnchor="end" fontSize={15} fill="#6B4A2E">
                {p * 100}%
              </text>
            </g>
          ))}
          {CURTOS.map((c, i) => {
            const t = somaMes(meses[i]);
            const x = X0 + passo * i + (passo - larg) / 2;
            let acc = 0;
            return (
              <g key={c} opacity={i === mesParcial ? 0.6 : 1}>
                {t > 0 &&
                  FORMAS.map((f) => {
                    const p = Math.max(meses[i][f.forma], 0) / t;
                    const topo = y(acc + p);
                    const alt = y(acc) - topo;
                    acc += p;
                    if (alt <= 0) return null;
                    return (
                      <g key={f.forma}>
                        <rect x={x} y={topo} width={larg} height={Math.max(alt - 2, 0.5)} fill={f.cor}>
                          <title>{`${c}: ${f.rotulo} ${reais(meses[i][f.forma])} (${pct(p)})`}</title>
                        </rect>
                        {alt >= 22 && (
                          <text
                            x={x + larg / 2}
                            y={topo + alt / 2 + 5}
                            textAnchor="middle"
                            fontSize={14}
                            fontWeight={700}
                            fill={f.forma === "pix" || f.forma === "credito" ? "#FFEED9" : "#2A1601"}
                            pointerEvents="none"
                          >
                            {Math.round(p * 100)}%
                          </text>
                        )}
                      </g>
                    );
                  })}
                <text x={x + larg / 2} y={Y0 + 24} textAnchor="middle" fontSize={16} fill="#2A1601" fontWeight={600}>
                  {c}
                </text>
                {i === mesParcial && (
                  <text x={x + larg / 2} y={Y0 + 42} textAnchor="middle" fontSize={12} fill="#6B4A2E">
                    parcial
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <p className="text-[15px] text-[#7A5A3A]">Passe o mouse num pedaço da barra para ver o valor.</p>
      </Painel>

      <Painel id="formas" titulo={`Cada forma em ${ano}`}>
        <CaixaTabela>
          <table className="num w-full min-w-[900px] border-separate border-spacing-0 text-base">
            <thead>
              <tr>
                <th scope="col" className={`${TH} text-left`}>Forma</th>
                <th scope="col" className={`${TH} text-right`}>Vendido</th>
                <th scope="col" className={`${TH} text-right`}>% das vendas</th>
                {anterior && <th scope="col" className={`${TH} text-right`}>% em {ano - 1}</th>}
                <th scope="col" className={`${TH} text-right`}>Pagamentos</th>
                <th scope="col" className={`${TH} text-right`}>Taxa</th>
                <th scope="col" className={`${TH} text-right`}>Custo da taxa</th>
                <th scope="col" className={`${TH} text-left`}>Quando chega</th>
              </tr>
            </thead>
            <tbody>
              {FORMAS.map((f) => {
                const antF = anterior ? anterior.reduce((s, m) => s + m[f.forma], 0) : 0;
                return (
                  <tr key={f.forma}>
                    <th scope="row" className={`${TD} text-left font-bold`}>
                      <span className="mr-2 inline-block size-3.5 border border-[#2A1601] align-middle" style={{ background: f.cor }} />
                      {f.rotulo}
                    </th>
                    <td className={`${TD} whitespace-nowrap text-right font-bold`}>{reais(totalForma[f.forma])}</td>
                    <td className={`${TD} text-right`}>{pct(total ? totalForma[f.forma] / total : 0)}</td>
                    {anterior && <td className={`${TD} text-right text-[#6B4A2E]`}>{pct(totalAnt ? antF / totalAnt : 0)}</td>}
                    <td className={`${TD} text-right`}>{(vendas.get(ano)?.[f.forma] ?? 0).toLocaleString("pt-BR")}</td>
                    <td className={`${TD} text-right`}>{f.taxa ? pct(f.taxa, 2) : "—"}</td>
                    <td className={`${TD} text-right`}>{f.taxa ? reais(totalForma[f.forma] * f.taxa) : "—"}</td>
                    <td className={`${TD} font-sans text-[15px]`}>{f.prazo}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className={`${TF} text-left`}>Total</th>
                <td className={`${TF} whitespace-nowrap text-right`}>{reais(total)}</td>
                <td className={`${TF} text-right`}>100%</td>
                {anterior && <td className={TF} />}
                <td className={TF} />
                <td className={TF} />
                <td className={`${TF} text-right text-[#FFB31E]`}>{reais(taxas)}</td>
                <td className={TF} />
              </tr>
            </tfoot>
          </table>
        </CaixaTabela>
        <p className="text-[15px] text-[#7A5A3A]">
          &quot;Pagamentos&quot; conta cada venda uma vez por forma: uma venda paga metade no cartão e metade no Pix aparece nas duas. Dinheiro já vem sem o troco.
          Taxas: crédito {pct(TAXA.credito, 2)}, débito {pct(TAXA.debito, 2)} e Pix {pct(TAXA.pix, 2)}, as mesmas lançadas em Custos.
        </p>
      </Painel>

      <Painel id="simulacao" titulo="Quanto dá para economizar em taxa" escuro>
        <div className="flex flex-col gap-3 text-[17px] text-[#F2D3AE]">
          <p className="text-[#FFEED9]">
            Se metade do que foi vendido no crédito em {ano} tivesse sido pago no Pix, a loja teria pago{" "}
            <b className="num text-[#FFB31E]">{reais(economia)} a menos</b> de taxa.
          </p>
          <p>
            Cada R$ 100 no crédito custam R$ {(100 * TAXA.credito).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} e só chegam na conta uns 30 dias depois.
            No Pix custam R$ {(100 * TAXA.pix).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} e chegam na hora. Um desconto pequeno no Pix ou uma
            plaquinha no caixa costuma mudar o hábito de parte dos clientes.
          </p>
        </div>
      </Painel>

      <Painel id="caixa" titulo="Vendido x dinheiro que entra no mês">
        <p className="-mt-2 text-[#6B4A2E]">
          Estimativa do regime de caixa: dinheiro, Pix e débito entram no próprio mês; o crédito entra no mês seguinte, já sem a taxa; o fiado só entra
          quando o cliente paga, e o Gdoor não registra esse pagamento. Por isso a loja pode dar lucro e mesmo assim faltar dinheiro no caixa.
        </p>
        <CaixaTabela>
          <table className="num w-full min-w-[820px] border-separate border-spacing-0 text-base">
            <thead>
              <tr>
                <th scope="col" className={`${TH} text-left`}>Mês</th>
                <th scope="col" className={`${TH} text-right`}>Vendido</th>
                <th scope="col" className={`${TH} text-right`}>Entra no mês</th>
                <th scope="col" className={`${TH} text-right`}>Crédito para o mês seguinte</th>
                <th scope="col" className={`${TH} text-right`}>Fiado a receber</th>
                <th scope="col" className={`${TH} text-right`}>Entra ÷ vendido</th>
              </tr>
            </thead>
            <tbody>
              {caixa.map((c) => (
                <tr key={c.i}>
                  <th scope="row" className={`${TD} text-left font-bold`}>
                    {CURTOS[c.i]}
                    {c.i === mesParcial && <span className="ml-2 text-xs font-normal text-[#6B4A2E]">parcial</span>}
                  </th>
                  <td className={`${TD} text-right`}>{reais(c.vendido)}</td>
                  <td className={`${TD} text-right font-bold`}>{reais(c.entra)}</td>
                  <td className={`${TD} text-right text-[#6B4A2E]`}>{reais(c.credito)}</td>
                  <td className={`${TD} text-right text-[#6B4A2E]`}>{reais(c.fiado)}</td>
                  <td className={`${TD} text-right font-bold ${c.entra / c.vendido < 0.8 ? VERMELHO : VERDE}`}>{pct(c.entra / c.vendido, 0)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className={`${TF} text-left`}>Ano</th>
                <td className={`${TF} text-right`}>{reais(caixa.reduce((s, c) => s + c.vendido, 0))}</td>
                <td className={`${TF} text-right text-[#FFB31E]`}>{reais(caixa.reduce((s, c) => s + c.entra, 0))}</td>
                <td className={TF} />
                <td className={`${TF} text-right`}>{reais(totalForma.fiado)}</td>
                <td className={`${TF} text-right`}>{pct(caixa.reduce((s, c) => s + c.entra, 0) / (caixa.reduce((s, c) => s + c.vendido, 0) || 1), 0)}</td>
              </tr>
            </tfoot>
          </table>
        </CaixaTabela>
        <p className={`text-[15px] font-bold ${VERMELHO}`}>
          {reais(totalForma.fiado)} vendidos fiado em {ano} só viram dinheiro se o cliente pagar. Hoje o Gdoor não marca nenhum fiado como recebido.
        </p>
      </Painel>
    </Pagina>
  );
}
