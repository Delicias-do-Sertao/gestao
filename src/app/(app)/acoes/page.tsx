import type { Metadata } from "next";
import { exigirEmpresa } from "@/lib/auth";
import { AREAS } from "@/lib/areas";
import { buscarAcoes, buscarEquipe, lerFiltro } from "@/lib/consultas";
import { Cabecalho } from "@/components/ui";
import { ListaAcoes } from "@/components/acoes";
import { NovaAcao } from "@/components/nova-acao";
import { FiltroAcoesLinks } from "@/components/filtro-acoes";

export const metadata: Metadata = { title: "Plano de ação" };

export default async function PlanoPage({ searchParams }: PageProps<"/acoes">) {
  const sessao = await exigirEmpresa();
  const filtro = lerFiltro((await searchParams).status);
  const [acoes, equipe] = await Promise.all([buscarAcoes(filtro), buscarEquipe()]);
  const editaveis = AREAS.filter((a) => sessao.acesso[a] === "edicao");

  return (
    <>
      <Cabecalho
        titulo="Plano de ação"
        descricao="Tudo o que a família decidiu fazer ou que os especialistas propuseram, das quatro áreas, em ordem de prioridade."
      />
      <div className="flex flex-col gap-5 px-5 py-8 lg:px-10">
        <NovaAcao areas={editaveis} />
        <FiltroAcoesLinks base="/acoes" atual={filtro} />
        <ListaAcoes acoes={acoes} equipe={equipe} mostrarArea podeEditar={(a) => sessao.acesso[a] === "edicao"} />
      </div>
    </>
  );
}
