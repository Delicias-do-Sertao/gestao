import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { escolherAno } from "@/lib/formato";
import { lerTudo } from "@/lib/paginar";
import { SeletorAnoSelect } from "@/components/seletor-ano";
import { MapaCalor, type Celula } from "./mapa";

export const metadata: Metadata = { title: "Quando a loja vende" };

type Linha = { ano: number; dia_semana: number; hora: number; dias: number; vendas: number; valor: number };

const NOMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo

const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");
const centavos = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
const varia = (a: number, b: number) => (b ? (a - b) / b : null);
const VERDE = "text-[#08703F]";
const VERMELHO = "text-[#C62828]";

/** Resumo de um ano: dias abertos e médias por dia da semana. */
function resumir(linhas: Linha[]) {
  const dias = Array(7).fill(0);
  const valorDia = Array(7).fill(0);
  let vendas = 0;
  for (const l of linhas) {
    dias[l.dia_semana] = l.dias;
    valorDia[l.dia_semana] += l.valor;
    vendas += l.vendas;
  }
  const totalDias = dias.reduce((s, x) => s + x, 0);
  const total = valorDia.reduce((s, x) => s + x, 0);
  const media = dias.map((d, i) => (d ? valorDia[i] / d : 0));
  return { dias, media, total, vendas, totalDias, porDia: totalDias ? total / totalDias : 0, vendasPorDia: totalDias ? vendas / totalDias : 0, ticket: vendas ? total / vendas : 0 };
}

function Cartao({ rotulo, valor, destaque = false, children }: { rotulo: string; valor: string; destaque?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 border-[3px] border-[#2A1601] px-[22px] py-5 ${destaque ? "bg-[#FFB31E]" : "bg-[#FFF7EC]"}`}>
      <p className="larga text-[13px] font-extrabold tracking-[0.12em]">{rotulo}</p>
      <p className="num truncate text-[34px] font-extrabold leading-tight" title={valor}>
        {valor}
      </p>
      <p className="text-base">{children}</p>
    </div>
  );
}

export default async function QuandoVende({ searchParams }: PageProps<"/horarios">) {
  await exigirFinancas();
  const supabase = await createClient();
  const data = await lerTudo((de, ate) =>
    supabase.from("gdoor_horario").select("ano, dia_semana, hora, dias, vendas, valor").order("ano").order("dia_semana").order("hora").range(de, ate),
  );
  const linhas = data.map((l) => ({ ...l, valor: Number(l.valor) })) as Linha[];
  const anos = [...new Set(linhas.map((l) => l.ano))].sort((a, b) => a - b);
  const ano = escolherAno(anos, (await searchParams).ano);
  const ant = ano - 1;
  const doAno = linhas.filter((l) => l.ano === ano);
  const doAnt = linhas.filter((l) => l.ano === ant);

  const titulo = (
    <h1 className="font-letreiro text-[44px] uppercase leading-[0.95] sm:text-[64px]">
      <span className="inline-block bg-[#FFB31E] px-4 py-1.5">Quando a</span>
      <br />
      <span className="inline-block bg-[#B8400A] px-4 py-1.5 text-[#FFEED9]">loja vende</span>
    </h1>
  );

  if (!doAno.length) {
    return (
      <div className="flex-1 bg-[#FFEED9] text-[#2A1601]">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">
          {titulo}
          <p className="border-[3px] border-[#2A1601] bg-[#FFF7EC] p-6 text-lg">Ainda não há dados de horário. Rode a carga do Gdoor.</p>
        </div>
      </div>
    );
  }

  const r = resumir(doAno);
  const a = doAnt.length ? resumir(doAnt) : null;
  const melhor = ORDEM.reduce((m, d) => (r.media[d] > r.media[m] ? d : m), ORDEM[0]);

  // Horas mostradas: as que somam pelo menos 0,5% do ano; o resto vai numa nota.
  const porHora = new Map<number, number>();
  for (const l of doAno) porHora.set(l.hora, (porHora.get(l.hora) ?? 0) + l.valor);
  const relevantes = [...porHora.entries()].filter(([, v]) => v / r.total >= 0.005).map(([h]) => h);
  const h0 = Math.min(...relevantes);
  const h1 = Math.max(...relevantes);
  const horas = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
  const fora = [...porHora.entries()].filter(([h]) => h < h0 || h > h1).reduce((s, [, v]) => s + v, 0) / r.total;

  const celulas: Celula[] = doAno
    .filter((l) => l.hora >= h0 && l.hora <= h1 && r.dias[l.dia_semana])
    .map((l) => ({ dia: l.dia_semana, hora: l.hora, media: l.valor / r.dias[l.dia_semana], vendas: l.vendas / r.dias[l.dia_semana] }));

  // Barras por dia da semana (viewBox 1000 × 340), ano anterior largo e claro atrás.
  const maxBarra = Math.max(...r.media, ...(a ? a.media : [0]));
  const passo = [500, 1000, 2000, 2500, 5000].find((p) => maxBarra / p <= 6) ?? 10000;
  const teto = Math.max(passo, Math.ceil(maxBarra / passo) * passo);
  const Y0 = 296;
  const Y1 = 30;
  const y = (v: number) => Y0 - ((Y0 - Y1) * v) / teto;
  const marcas = Array.from({ length: teto / passo + 1 }, (_, i) => i * passo);
  const cx = (i: number) => 135 + i * 130;
  const eixo = (n: number) => (n === 0 ? "0" : `${(n / 1000).toLocaleString("pt-BR")} mil`);

  const vMedia = a ? varia(r.porDia, a.porDia) : null;
  const vVendas = a ? varia(r.vendasPorDia, a.vendasPorDia) : null;
  const vTicket = a ? varia(r.ticket, a.ticket) : null;
  const th = "bg-[#FFB31E] p-3.5 text-right larga text-[13px] font-extrabold tracking-[0.1em]";
  const td = "border-b border-[#EBC58F] px-3.5 py-3 text-right";
  const tf = "bg-[#2A1601] p-3.5 text-right font-extrabold text-[#FFEED9]";

  return (
    <div className="flex-1 bg-[#FFEED9] text-[#2A1601]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-[72px] pt-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="larga mb-3 text-[13px] font-medium tracking-[0.28em] text-[#6B4A2E]">Vendas · Jan a Dez {ano}</p>
            {titulo}
          </div>
          <SeletorAnoSelect anos={anos} ano={ano} base="/horarios" />
        </div>

        <section aria-label="Resumo do ano" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Cartao rotulo="Faturamento médio por dia" valor={reais(r.porDia)} destaque>
            {vMedia === null ? (
              `${r.totalDias} dias com venda`
            ) : (
              <>
                <b>{pct(vMedia)}</b> vs {ant} ({reais(a!.porDia)})
              </>
            )}
          </Cartao>
          <Cartao rotulo="Vendas por dia" valor={r.vendasPorDia.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}>
            {vVendas === null ? (
              `${r.vendas.toLocaleString("pt-BR")} vendas no ano`
            ) : (
              <>
                <b className={vVendas >= 0 ? VERDE : VERMELHO}>{pct(vVendas)}</b> vs {ant}
              </>
            )}
          </Cartao>
          <Cartao rotulo="Ticket médio" valor={centavos(r.ticket)}>
            {vTicket === null ? (
              "Faturamento ÷ vendas"
            ) : (
              <>
                <b className={vTicket >= 0 ? VERDE : VERMELHO}>{pct(vTicket)}</b> vs {ant}
              </>
            )}
          </Cartao>
          <Cartao rotulo="Melhor dia" valor={NOMES[melhor]}>
            <b className={VERDE}>{reais(r.media[melhor])}</b> em média
          </Cartao>
        </section>

        <section aria-label="Dia da semana por hora" className="flex flex-col gap-4 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">Dia da semana × hora</h2>
            <p className="text-[#6B4A2E]">
              Faturamento médio em cada hora, num dia com venda. Quanto mais escuro, mais a loja vende.
              {fora > 0 &&
                ` Fora de ${h0}h–${h1 + 1}h entram só ${fora < 0.001 ? "menos de 0,1%" : (fora * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"} do ano.`}
            </p>
          </div>
          <MapaCalor celulas={celulas} horas={horas} />
        </section>

        <section aria-label="Média por dia da semana" className="flex flex-col gap-4 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">Média por dia da semana</h2>
            <div className="flex flex-wrap gap-x-[18px] gap-y-2 text-base">
              <span className="flex items-center gap-2">
                <span className="inline-block size-[18px] bg-[#B8400A]" />
                {ano}
              </span>
              <span className="flex items-center gap-2">
                <span className="inline-block size-[18px] bg-[#2A1601]" />
                Melhor dia
              </span>
              {a && (
                <span className="flex items-center gap-2 text-[#6B4A2E]">
                  <span className="inline-block size-[18px] bg-[#B8400A] opacity-25" />
                  {ant} ao fundo
                </span>
              )}
            </div>
          </div>
          <svg viewBox="0 0 1000 340" className="block h-auto w-full" role="img" aria-label={`Faturamento médio por dia da semana em ${ano}. Os valores estão na tabela abaixo.`}>
            {marcas.map((m) => (
              <g key={m}>
                <line x1={70} x2={980} y1={y(m)} y2={y(m)} stroke="#2A1601" strokeOpacity={0.12} />
                <text x={58} y={y(m) + 5} textAnchor="end" fontSize={15} fill="#6B4A2E">
                  {eixo(m)}
                </text>
              </g>
            ))}
            {ORDEM.map((d, i) => (
              <g key={d}>
                {a && a.media[d] > 0 && <rect x={cx(i) - 46.8} y={y(a.media[d])} width={93.6} height={Y0 - y(a.media[d])} fill="#B8400A" fillOpacity={0.18} />}
                {r.media[d] > 0 && (
                  <>
                    <rect x={cx(i) - 31.2} y={y(r.media[d])} width={62.4} height={Y0 - y(r.media[d])} fill={d === melhor ? "#2A1601" : "#B8400A"} />
                    <text x={cx(i)} y={y(r.media[d]) - 10} textAnchor="middle" fontSize={16} fontWeight={800} fill="#2A1601">
                      {Math.round(r.media[d]).toLocaleString("pt-BR")}
                    </text>
                  </>
                )}
                <text x={cx(i)} y={326} textAnchor="middle" fontSize={15} fill="#6B4A2E">
                  {CURTOS[d]}
                </text>
              </g>
            ))}
          </svg>

          <div className="overflow-x-auto border-[3px] border-[#2A1601]">
            <table className="num w-full min-w-[560px] border-separate border-spacing-0 text-[17px]">
              <thead>
                <tr>
                  <th scope="col" className={`${th} w-[34%] text-left`}>Dia</th>
                  <th scope="col" className={`${th} w-[22%]`}>Média {ano}</th>
                  <th scope="col" className={`${th} w-[22%]`}>Média {ant}</th>
                  <th scope="col" className={`${th} w-[22%]`}>Variação</th>
                </tr>
              </thead>
              <tbody>
                {ORDEM.map((d, i) => {
                  const v = a ? varia(r.media[d], a.media[d]) : null;
                  const b = i === 6 ? "border-b-0" : "";
                  return (
                    <tr key={d}>
                      <th scope="row" className={`${td} ${b} text-left font-extrabold`}>
                        {NOMES[d]}
                      </th>
                      <td className={`${td} ${b}`}>{r.media[d] ? reais(r.media[d]) : "—"}</td>
                      <td className={`${td} ${b} text-[#6B4A2E]`}>{a && a.media[d] ? reais(a.media[d]) : "—"}</td>
                      <td className={`${td} ${b} font-extrabold ${v === null ? "" : v >= 0 ? VERDE : VERMELHO}`}>{v === null ? "—" : pct(v)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" className={`${tf} larga text-left tracking-[0.08em] text-[#FFB31E]`}>
                    Média geral
                  </th>
                  <td className={tf}>{reais(r.porDia)}</td>
                  <td className={tf}>{a ? reais(a.porDia) : "—"}</td>
                  <td className={tf}>{vMedia === null ? "—" : pct(vMedia)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <p className="text-[15px] text-[#7A5A3A]">
          {r.vendas.toLocaleString("pt-BR")} vendas e {reais(r.total)} em {ano}, em {r.totalDias} dias com venda. Mesma regra do faturamento: NFC-e e
          pré-venda finalizadas, sem canceladas e sem contar duas vezes a pré-venda que virou nota. Média por dia = faturamento daquele dia da semana ÷
          quantos dias dele tiveram venda.
        </p>
      </div>
    </div>
  );
}
