import type { Metadata } from "next";
import { exigirFinancas } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { reaisCentavos } from "@/lib/financas";
import { DIAS_SEMANA, dataBr, escolherAno, inteiro, porcento, reais } from "@/lib/formato";
import { Cabecalho, Numero, Quadros, SeletorAno } from "@/components/quadro";
import { lerTudo } from "@/lib/paginar";
import { MapaCalor, type Celula } from "./mapa";

export const metadata: Metadata = { title: "Dias e horários" };

type Linha = { ano: number; dia_semana: number; hora: number; dias: number; vendas: number; valor: number };

export default async function HorariosPage({ searchParams }: PageProps<"/horarios">) {
  await exigirFinancas();
  const supabase = await createClient();
  const [data, { data: carga }] = await Promise.all([
    lerTudo((de, ate) => supabase.from("gdoor_horario").select("ano, dia_semana, hora, dias, vendas, valor").order("ano").order("dia_semana").order("hora").range(de, ate)),
    supabase.from("gdoor_cargas").select("backup_ate").order("backup_ate", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const linhas = data.map((l) => ({ ...l, valor: Number(l.valor) })) as Linha[];
  const anos = [...new Set(linhas.map((l) => l.ano))].sort((a, b) => a - b);
  const ano = escolherAno(anos, (await searchParams).ano);
  const doAno = linhas.filter((l) => l.ano === ano);

  if (!doAno.length) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
        <Cabecalho sobre="Quando a loja vende" titulo="Dias e horários" />
        <p className="border border-forte px-5 py-12 text-center text-lg">
          Ainda não há dados de horário. Rode a carga do Gdoor (veja o CLAUDE.md do projeto).
        </p>
      </div>
    );
  }

  // Dias abertos por dia da semana (vem repetido em cada hora; é o mesmo número).
  const diasAbertos = Array(7).fill(0);
  for (const l of doAno) diasAbertos[l.dia_semana] = l.dias;
  const totalDias = diasAbertos.reduce((s, x) => s + x, 0);

  const porDia = Array.from({ length: 7 }, () => ({ valor: 0, vendas: 0 }));
  const porHora = new Map<number, { valor: number; vendas: number }>();
  let total = 0;
  let totalVendas = 0;
  for (const l of doAno) {
    porDia[l.dia_semana].valor += l.valor;
    porDia[l.dia_semana].vendas += l.vendas;
    const h = porHora.get(l.hora) ?? { valor: 0, vendas: 0 };
    h.valor += l.valor;
    h.vendas += l.vendas;
    porHora.set(l.hora, h);
    total += l.valor;
    totalVendas += l.vendas;
  }

  // Mostra as horas que somam pelo menos 0,5% do faturamento (o resto é venda avulsa fora do expediente).
  const horasRelevantes = [...porHora.entries()].filter(([, h]) => h.valor / total >= 0.005).map(([h]) => h);
  const primeiraHora = Math.min(...horasRelevantes);
  const ultimaHora = Math.max(...horasRelevantes);
  const horas = Array.from({ length: ultimaHora - primeiraHora + 1 }, (_, i) => primeiraHora + i);
  const foraDoIntervalo = [...porHora.entries()].filter(([h]) => h < primeiraHora || h > ultimaHora).reduce((s, [, x]) => s + x.valor, 0);

  // Média por dia aberto: valor da célula ÷ quantos dias daquele dia da semana tiveram venda.
  const celulas: Celula[] = [];
  for (let d = 0; d < 7; d++) {
    for (const h of horas) {
      const l = doAno.find((x) => x.dia_semana === d && x.hora === h);
      celulas.push({ dia: d, hora: h, media: l && diasAbertos[d] ? l.valor / diasAbertos[d] : 0, vendas: l && diasAbertos[d] ? l.vendas / diasAbertos[d] : 0 });
    }
  }

  const mediaDia = porDia.map((x, d) => ({ d, media: diasAbertos[d] ? x.valor / diasAbertos[d] : 0, ...x }));
  const melhorDia = mediaDia.reduce((a, b) => (b.media > a.media ? b : a));
  const piorDia = mediaDia.filter((x) => diasAbertos[x.d] > 0).reduce((a, b) => (b.media < a.media ? b : a));
  const horaPico = [...porHora.entries()].reduce((a, b) => (b[1].valor > a[1].valor ? b : a));
  const fimDeSemana = porDia[5].valor + porDia[6].valor;
  const maxMedia = Math.max(...mediaDia.map((x) => x.media));

  const anoBackup = carga?.backup_ate ? Number(String(carga.backup_ate).slice(0, 4)) : null;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 pb-16 pt-8">
      <Cabecalho sobre="Quando a loja vende" titulo="Dias e horários">
        <SeletorAno anos={anos} ano={ano} base="/horarios" />
      </Cabecalho>
      <p className="-mt-4 text-sm text-apagado">
        Vendas do Gdoor pelo horário do cupom. Médias por dia com venda: {inteiro(totalDias)} dias em {ano}
        {anoBackup === ano && carga?.backup_ate ? `, até ${dataBr(String(carga.backup_ate))}` : ""}.
      </p>

      <Quadros rotulo="Resumo de dias e horários">
        <Numero rotulo="Melhor dia" valor={DIAS_SEMANA[melhorDia.d]} nota={`Média de ${reais(melhorDia.media)} por dia`} />
        <Numero rotulo="Dia mais fraco" valor={DIAS_SEMANA[piorDia.d]} nota={`Média de ${reais(piorDia.media)} por dia`} />
        <Numero rotulo="Hora de pico" valor={`${horaPico[0]}h às ${horaPico[0] + 1}h`} nota={`${porcento(horaPico[1].valor, total)} do faturamento do ano`} />
        <Numero rotulo="Sexta e sábado" valor={porcento(fimDeSemana, total)} nota="Do faturamento, em 2 dos 7 dias" />
      </Quadros>

      <section aria-labelledby="t-dias" className="flex flex-col gap-3">
        <h2 id="t-dias" className="text-xl font-extrabold">Por dia da semana</h2>
        <p className="-mt-1 text-sm text-apagado">Faturamento médio num dia com venda. A barra compara com o melhor dia.</p>
        <div className="overflow-x-auto border-t border-forte">
          <table className="num w-full min-w-[640px] border-collapse text-base">
            <thead>
              <tr className="larga text-left text-xs tracking-[0.14em] text-apagado">
                <th scope="col" className="border-b border-forte py-3 pr-3 font-semibold">Dia</th>
                <th scope="col" className="w-[40%] border-b border-forte p-3 font-semibold">Média por dia</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Vendas por dia</th>
                <th scope="col" className="border-b border-forte p-3 text-right font-semibold">Ticket médio</th>
                <th scope="col" className="border-b border-forte py-3 pl-3 text-right font-semibold">% do ano</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const x = mediaDia[d];
                return (
                  <tr key={d}>
                    <th scope="row" className="border-b border-linha py-2.5 pr-3 text-left font-semibold">{DIAS_SEMANA[d]}</th>
                    <td className="border-b border-linha p-2.5">
                      <div className="flex items-center gap-3">
                        <span className="w-24 shrink-0 text-right font-bold">{reais(x.media)}</span>
                        <span className="h-3 flex-1" aria-hidden>
                          <span className="block h-full rounded-r-[4px] bg-forte" style={{ width: `${maxMedia ? (x.media / maxMedia) * 100 : 0}%` }} />
                        </span>
                      </div>
                    </td>
                    <td className="border-b border-linha p-2.5 text-right">{diasAbertos[d] ? inteiro(x.vendas / diasAbertos[d]) : "—"}</td>
                    <td className="border-b border-linha p-2.5 text-right">{x.vendas ? reaisCentavos(x.valor / x.vendas) : "—"}</td>
                    <td className="border-b border-linha py-2.5 pl-3 text-right">{porcento(x.valor, total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="t-mapa" className="flex flex-col gap-3">
        <h2 id="t-mapa" className="text-xl font-extrabold">Dia da semana × hora</h2>
        <p className="-mt-1 text-sm text-apagado">
          Faturamento médio em cada hora, num dia com venda. Quanto mais escuro, mais a loja vende.
          {foraDoIntervalo > 0 ? ` Fora de ${primeiraHora}h–${ultimaHora + 1}h entram só ${foraDoIntervalo / total < 0.001 ? "menos de 0,1%" : porcento(foraDoIntervalo, total)} do ano.` : ""}
        </p>
        <MapaCalor celulas={celulas} horas={horas} />
      </section>

      <p className="text-sm text-apagado">
        {inteiro(totalVendas)} vendas e {reais(total)} em {ano}. Mesma regra do faturamento: NFC-e e pré-venda finalizadas, sem canceladas.
      </p>
    </div>
  );
}
