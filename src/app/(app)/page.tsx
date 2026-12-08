import Link from "next/link";
import { exigirEmpresa } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AREAS, AREA_INFO, type Area } from "@/lib/areas";
import { Cabecalho, SeloPrioridade, SeloStatus, Vazio, dataCurta } from "@/components/ui";

type AcaoResumo = { id: string; area: Area; titulo: string; prioridade: "urgente" | "alta" | "media" | "baixa"; status: "proposta" | "aprovada" | "em_andamento" | "concluida" | "descartada"; prazo: string | null };

export default async function Painel() {
  const sessao = await exigirEmpresa();
  const supabase = await createClient();
  const areas = AREAS.filter((a) => sessao.acesso[a] !== "nenhum");

  const [{ data: acoes }, { data: conversas }, { data: notas }] = await Promise.all([
    supabase.from("actions").select("id, area, titulo, prioridade, status, prazo").not("status", "in", "(concluida,descartada)"),
    supabase.from("conversations").select("id, area, title, updated_at").order("updated_at", { ascending: false }).limit(6),
    supabase.from("notes").select("path, title, updated_at, origem").order("updated_at", { ascending: false }).limit(6),
  ]);

  const abertas = (acoes ?? []) as AcaoResumo[];
  const ordemP = { urgente: 0, alta: 1, media: 2, baixa: 3 };
  const prioritarias = [...abertas].sort((a, b) => ordemP[a.prioridade] - ordemP[b.prioridade]).slice(0, 8);
  const porArea = (a: Area) => abertas.filter((x) => x.area === a);
  const primeiroNome = sessao.nome.split(" ")[0];

  return (
    <>
      <Cabecalho titulo={`Olá, ${primeiroNome}`} descricao="O que está em aberto na loja e com quem conversar sobre cada assunto." />

      <div className="grid gap-10 px-5 py-8 lg:px-10 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="t-areas">
          <h2 id="t-areas" className="rotulo">Especialistas</h2>
          <ul className="mt-3 divide-y divide-linha border-y border-linha">
            {areas.map((a) => {
              const lista = porArea(a);
              const urgentes = lista.filter((x) => x.prioridade === "urgente" || x.prioridade === "alta").length;
              return (
                <li key={a}>
                  <Link href={`/area/${a}`} className="group grid gap-x-6 gap-y-1 py-5 sm:grid-cols-[1fr_auto]">
                    <span>
                      <span className="block text-lg font-bold group-hover:text-laranja">{AREA_INFO[a].nome}</span>
                      <span className="block text-apagado">{AREA_INFO[a].resumo}</span>
                    </span>
                    <span className="flex items-baseline gap-4 text-sm sm:justify-end sm:self-center">
                      <span>
                        <b className="text-base tabular-nums">{lista.length}</b> <span className="text-apagado">em aberto</span>
                      </span>
                      {urgentes > 0 && (
                        <span className="text-laranja">
                          <b className="tabular-nums">{urgentes}</b> alta/urgente
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="t-prior">
          <div className="flex items-baseline justify-between">
            <h2 id="t-prior" className="rotulo">Prioridades em aberto</h2>
            <Link href="/acoes" className="text-sm font-semibold text-laranja hover:underline">
              Ver plano completo
            </Link>
          </div>
          {prioritarias.length ? (
            <ul className="mt-3 flex flex-col gap-2">
              {prioritarias.map((x) => (
                <li key={x.id}>
                  <Link href={`/area/${x.area}/acoes#${x.id}`} className="block rounded-md border border-linha bg-placa px-4 py-3 hover:border-laranja/50">
                    <span className="flex flex-wrap items-center gap-2 text-xs">
                      <SeloPrioridade p={x.prioridade} />
                      <span className="text-apagado">{AREA_INFO[x.area].nome}</span>
                      <span className="ml-auto">
                        <SeloStatus s={x.status} />
                      </span>
                    </span>
                    <span className="mt-1.5 block font-semibold">{x.titulo}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <Vazio>Nenhuma ação em aberto.</Vazio>
            </div>
          )}
        </section>

        <section aria-labelledby="t-conv">
          <h2 id="t-conv" className="rotulo">Conversas recentes</h2>
          {conversas?.length ? (
            <ul className="mt-3 divide-y divide-linha border-y border-linha">
              {conversas.map((c) => (
                <li key={c.id}>
                  <Link href={`/area/${c.area}?c=${c.id}`} className="flex items-baseline gap-3 py-3 hover:text-laranja">
                    <span className="w-24 shrink-0 text-sm text-apagado">{AREA_INFO[c.area as Area].nome}</span>
                    <span className="min-w-0 flex-1 truncate">{c.title}</span>
                    <span className="shrink-0 text-sm text-apagado">{dataCurta(c.updated_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <Vazio>Nenhuma conversa ainda. Escolha um especialista e faça a primeira pergunta.</Vazio>
            </div>
          )}
        </section>

        <section aria-labelledby="t-mem">
          <div className="flex items-baseline justify-between">
            <h2 id="t-mem" className="rotulo">Memória atualizada</h2>
            <Link href="/memoria" className="text-sm font-semibold text-laranja hover:underline">
              Abrir memória
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-linha border-y border-linha">
            {(notas ?? []).map((n) => (
              <li key={n.path}>
                <Link href={`/memoria/${n.path}`} className="flex items-baseline gap-3 py-3 hover:text-laranja">
                  <span className="min-w-0 flex-1 truncate">{n.title}</span>
                  {n.origem === "ia" && <span className="shrink-0 text-xs font-semibold text-cacto">pela IA</span>}
                  <span className="shrink-0 text-sm text-apagado">{dataCurta(n.updated_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
