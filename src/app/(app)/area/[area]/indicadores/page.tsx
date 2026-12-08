import { exigirArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Vazio } from "@/components/ui";
import { criarKpi, registrarValor } from "./actions";

type Valor = { periodo: string; valor: number; nota: string };
type Kpi = { id: string; nome: string; unidade: string; meta: number | null; direcao: "maior" | "menor"; descricao: string; kpi_values: Valor[] };

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const mesRotulo = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });

export default async function IndicadoresPage({ params }: PageProps<"/area/[area]/indicadores">) {
  const { area: areaParam } = await params;
  const { area, podeEditar } = await exigirArea(areaParam);
  const supabase = await createClient();
  const { data } = await supabase.from("kpis").select("id, nome, unidade, meta, direcao, descricao, kpi_values(periodo, valor, nota)").eq("area", area).order("nome");
  const kpis = (data ?? []) as Kpi[];
  const mesAtual = new Date().toISOString().slice(0, 7);

  return (
    <div className="flex flex-col gap-8 px-5 py-8 lg:px-10">
      {!kpis.length && <Vazio>Nenhum indicador definido nesta área.</Vazio>}

      <ul className="flex flex-col divide-y divide-linha border-y border-linha">
        {kpis.map((k) => {
          const vals = [...k.kpi_values].sort((a, b) => b.periodo.localeCompare(a.periodo));
          const ultimo = vals[0];
          const anterior = vals[1];
          const variacao = ultimo && anterior ? ultimo.valor - anterior.valor : null;
          const bom = variacao === null ? null : k.direcao === "maior" ? variacao >= 0 : variacao <= 0;
          const naMeta = ultimo && k.meta !== null ? (k.direcao === "maior" ? ultimo.valor >= k.meta : ultimo.valor <= k.meta) : null;
          return (
            <li key={k.id} className="grid gap-6 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div>
                <h2 className="text-lg font-bold">{k.nome}</h2>
                {k.descricao && <p className="mt-1 text-apagado">{k.descricao}</p>}
                <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
                  <span className="text-4xl font-bold tabular-nums">{ultimo ? fmt(ultimo.valor) : "—"}</span>
                  <span className="text-apagado">{k.unidade}</span>
                  {variacao !== null && (
                    <span className={`text-sm font-semibold ${bom ? "text-cacto" : "text-alerta"}`}>
                      {variacao >= 0 ? "+" : ""}
                      {fmt(variacao)} vs. mês anterior
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-apagado">
                  Meta: {k.meta !== null ? `${fmt(k.meta)} ${k.unidade}` : "não definida"}
                  {naMeta !== null && <span className={naMeta ? " text-cacto" : " text-ambar"}>{naMeta ? " · atingida" : " · ainda não"}</span>}
                  {" · "}
                  {k.direcao === "maior" ? "quanto maior, melhor" : "quanto menor, melhor"}
                </p>
              </div>
              <div className="flex flex-col gap-4">
                {vals.length > 0 ? (
                  <table className="w-full text-sm tabular-nums">
                    <thead>
                      <tr className="text-left text-apagado">
                        <th className="pb-2 font-semibold">Mês</th>
                        <th className="pb-2 text-right font-semibold">Valor</th>
                        <th className="pb-2 pl-4 font-semibold">Observação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vals.slice(0, 6).map((v) => (
                        <tr key={v.periodo} className="border-t border-linha">
                          <td className="py-2">{mesRotulo(v.periodo)}</td>
                          <td className="py-2 text-right font-semibold">{fmt(v.valor)}</td>
                          <td className="py-2 pl-4 text-apagado">{v.nota}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm text-apagado">Nenhum valor registrado ainda.</p>
                )}
                {podeEditar && (
                  <form action={registrarValor} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="kpi_id" value={k.id} />
                    <input type="hidden" name="area" value={area} />
                    <label className="flex flex-col gap-1 text-xs font-semibold text-apagado">
                      Mês
                      <input type="month" name="mes" defaultValue={mesAtual} required className="campo min-h-10 w-auto" />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-apagado">
                      Valor
                      <input name="valor" inputMode="decimal" required className="campo min-h-10 w-28" />
                    </label>
                    <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-semibold text-apagado">
                      Observação
                      <input name="nota" className="campo min-h-10" />
                    </label>
                    <button type="submit" className="botao-pequeno min-h-10">
                      Registrar
                    </button>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {podeEditar && (
        <details className="rounded-md border border-linha bg-placa">
          <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-laranja">+ Novo indicador</summary>
          <form action={criarKpi} className="grid gap-4 border-t border-linha p-4 md:grid-cols-2">
            <input type="hidden" name="area" value={area} />
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Nome
              <input name="nome" required className="campo" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Unidade
              <input name="unidade" placeholder="R$, %, pedidos/semana…" className="campo" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Meta (opcional)
              <input name="meta" inputMode="decimal" className="campo" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              O que é melhor?
              <select name="direcao" className="campo">
                <option value="maior">Quanto maior, melhor</option>
                <option value="menor">Quanto menor, melhor</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold md:col-span-2">
              Como medir
              <input name="descricao" className="campo" />
            </label>
            <div className="md:col-span-2">
              <button type="submit" className="botao-primario">
                Criar indicador
              </button>
            </div>
          </form>
        </details>
      )}
    </div>
  );
}
