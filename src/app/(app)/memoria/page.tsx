import type { Metadata } from "next";
import Link from "next/link";
import { exigirEmpresa } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AREA_INFO, isArea } from "@/lib/areas";
import { Cabecalho, Vazio, dataCurta } from "@/components/ui";
import { NovaNota, ImportarVault } from "./forms";

export const metadata: Metadata = { title: "Memória" };

const ROTULO_PASTA: Record<string, string> = {
  empresa: "Empresa",
  decisoes: "Decisões",
  comercial: "Comercial",
  operacional: "Operacional",
  financeiro: "Financeiro",
  estrategico: "Estratégico",
};

export default async function MemoriaPage({ searchParams }: PageProps<"/memoria">) {
  const sessao = await exigirEmpresa();
  const { pasta } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("notes").select("path, title, tags, fixada, origem, updated_at").order("path");
  const notas = data ?? [];

  const pastas = Object.keys(ROTULO_PASTA).filter((p) => !isArea(p) || sessao.acesso[p] !== "nenhum");
  const filtro = typeof pasta === "string" && pastas.includes(pasta) ? pasta : null;
  const visiveis = filtro ? notas.filter((n) => n.path.startsWith(filtro + "/")) : notas;
  const podeCriarEm = pastas.filter((p) => (isArea(p) ? sessao.acesso[p] === "edicao" : sessao.papel !== "colaborador"));

  return (
    <>
      <Cabecalho
        titulo="Memória"
        descricao="O que os especialistas sabem sobre a loja. São notas em Markdown, compatíveis com o Obsidian: baixe, edite lá e envie de volta."
        acoes={
          <a href="/api/vault" className="botao">
            Baixar para o Obsidian (.zip)
          </a>
        }
      />
      <div className="grid gap-8 px-5 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:px-10">
        <nav aria-label="Pastas" className="flex flex-wrap gap-1 lg:flex-col">
          <Link
            href="/memoria"
            aria-current={!filtro ? "page" : undefined}
            className={`rounded-md px-3 py-2 font-semibold ${!filtro ? "bg-placa-2" : "text-apagado hover:text-texto"}`}
          >
            Todas <span className="text-sm font-normal text-apagado">{notas.length}</span>
          </Link>
          {pastas.map((p) => (
            <Link
              key={p}
              href={`/memoria?pasta=${p}`}
              aria-current={filtro === p ? "page" : undefined}
              className={`rounded-md px-3 py-2 font-semibold ${filtro === p ? "bg-placa-2" : "text-apagado hover:text-texto"}`}
            >
              {ROTULO_PASTA[p]} <span className="text-sm font-normal text-apagado">{notas.filter((n) => n.path.startsWith(p + "/")).length}</span>
            </Link>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          {podeCriarEm.length > 0 && <NovaNota pastas={podeCriarEm.map((p) => ({ id: p, nome: ROTULO_PASTA[p] }))} padrao={filtro ?? undefined} />}
          {visiveis.length ? (
            <ul className="divide-y divide-linha border-y border-linha">
              {visiveis.map((n) => (
                <li key={n.path}>
                  <Link href={`/memoria/${n.path}`} className="grid gap-x-4 gap-y-0.5 py-3.5 hover:text-laranja sm:grid-cols-[minmax(0,1fr)_auto]">
                    <span className="min-w-0">
                      <span className="font-semibold">{n.title}</span>
                      {n.fixada && <span className="ml-2 text-xs font-semibold text-laranja">fixada</span>}
                      <span className="block truncate text-sm text-apagado">{n.path}</span>
                    </span>
                    <span className="flex items-center gap-3 text-sm text-apagado">
                      {n.origem === "ia" && <span className="text-cacto">pela IA</span>}
                      {dataCurta(n.updated_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio>Nenhuma nota {filtro ? `em ${ROTULO_PASTA[filtro]}` : "ainda"}.</Vazio>
          )}
          {sessao.papel !== "colaborador" && <ImportarVault />}
          <p className="text-sm text-apagado">
            Notas <b className="text-texto">fixadas</b> são lidas pelo especialista em toda conversa. As outras ele encontra quando precisa.
            {filtro && isArea(filtro) && ` A pasta ${AREA_INFO[filtro].nome} é a memória do ${AREA_INFO[filtro].especialista}.`}
          </p>
        </div>
      </div>
    </>
  );
}
