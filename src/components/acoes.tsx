import { AREA_INFO, PRIORIDADES, ROTULO_PRIORIDADE, ROTULO_STATUS, STATUS_ACAO, type Area } from "@/lib/areas";
import { atualizarAcao } from "@/app/(app)/acoes/actions";
import { SeloPrioridade, SeloStatus, Vazio, dataCurta } from "@/components/ui";

export interface Acao {
  id: string;
  area: Area;
  titulo: string;
  diagnostico: string;
  impacto: string;
  recomendacao: string;
  justificativa: string;
  implementacao: string;
  indicador: string;
  prioridade: (typeof PRIORIDADES)[number];
  status: (typeof STATUS_ACAO)[number];
  prazo: string | null;
  responsavel: string | null;
  origem: "humano" | "ia";
  created_at: string;
}

const CAMPOS: [keyof Acao, string][] = [
  ["diagnostico", "Diagnóstico"],
  ["impacto", "Impacto no negócio"],
  ["recomendacao", "Recomendação"],
  ["justificativa", "Justificativa"],
  ["implementacao", "Implementação"],
  ["indicador", "Indicador de sucesso"],
];

export function ListaAcoes({
  acoes,
  podeEditar,
  equipe,
  mostrarArea,
}: {
  acoes: Acao[];
  podeEditar: (a: Area) => boolean;
  equipe: { id: string; nome: string }[];
  mostrarArea: boolean;
}) {
  if (!acoes.length) return <Vazio>Nenhuma ação neste filtro.</Vazio>;
  const nomeDe = (id: string | null) => equipe.find((p) => p.id === id)?.nome;

  return (
    <ul className="flex flex-col gap-2">
      {acoes.map((a) => (
        <li key={a.id} id={a.id} className="scroll-mt-6 rounded-md border border-linha bg-placa">
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3.5">
              <SeloPrioridade p={a.prioridade} />
              <span className="min-w-0 flex-1 basis-60 font-semibold">{a.titulo}</span>
              <span className="flex items-center gap-3 text-sm text-apagado">
                {mostrarArea && <span>{AREA_INFO[a.area].nome}</span>}
                {a.origem === "ia" && <span className="text-cacto">sugerida pela IA</span>}
                {a.prazo && <span>até {dataCurta(a.prazo)}</span>}
                {nomeDe(a.responsavel) && <span>{nomeDe(a.responsavel)}</span>}
                <SeloStatus s={a.status} />
              </span>
            </summary>
            <div className="border-t border-linha px-4 pb-5 pt-4">
              <dl className="grid gap-x-8 gap-y-4 md:grid-cols-2">
                {CAMPOS.filter(([k]) => String(a[k] ?? "").trim()).map(([k, rotulo]) => (
                  <div key={k}>
                    <dt className="rotulo">{rotulo}</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{String(a[k])}</dd>
                  </div>
                ))}
              </dl>
              {podeEditar(a.area) && (
                <form action={atualizarAcao} className="mt-5 flex flex-wrap items-end gap-3 border-t border-linha pt-4">
                  <input type="hidden" name="id" value={a.id} />
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Status
                    <select name="status" defaultValue={a.status} className="campo min-h-10 w-auto">
                      {STATUS_ACAO.map((s) => (
                        <option key={s} value={s}>
                          {ROTULO_STATUS[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Prioridade
                    <select name="prioridade" defaultValue={a.prioridade} className="campo min-h-10 w-auto">
                      {PRIORIDADES.map((p) => (
                        <option key={p} value={p}>
                          {ROTULO_PRIORIDADE[p]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Responsável
                    <select name="responsavel" defaultValue={a.responsavel ?? ""} className="campo min-h-10 w-auto">
                      <option value="">Ninguém</option>
                      {equipe.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    Prazo
                    <input type="date" name="prazo" defaultValue={a.prazo ?? ""} className="campo min-h-10 w-auto" />
                  </label>
                  <button type="submit" className="botao-pequeno min-h-10">
                    Salvar
                  </button>
                </form>
              )}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
