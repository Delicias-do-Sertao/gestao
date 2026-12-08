import { exigirArea } from "@/lib/auth";
import { buscarAcoes, buscarEquipe, lerFiltro } from "@/lib/consultas";
import { ListaAcoes } from "@/components/acoes";
import { NovaAcao } from "@/components/nova-acao";
import { FiltroAcoesLinks } from "@/components/filtro-acoes";

export default async function AcoesAreaPage({ params, searchParams }: PageProps<"/area/[area]/acoes">) {
  const { area: areaParam } = await params;
  const { area, podeEditar } = await exigirArea(areaParam);
  const filtro = lerFiltro((await searchParams).status);
  const [acoes, equipe] = await Promise.all([buscarAcoes(filtro, area), buscarEquipe()]);

  return (
    <div className="flex flex-col gap-5 px-5 py-8 lg:px-10">
      {podeEditar && <NovaAcao areas={[area]} areaFixa={area} />}
      <FiltroAcoesLinks base={`/area/${area}/acoes`} atual={filtro} />
      <ListaAcoes acoes={acoes} equipe={equipe} mostrarArea={false} podeEditar={() => podeEditar} />
    </div>
  );
}
