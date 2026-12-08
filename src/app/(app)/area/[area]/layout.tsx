import { exigirArea } from "@/lib/auth";
import { AREA_INFO } from "@/lib/areas";
import { Abas } from "./abas";

export default async function AreaLayout({ children, params }: LayoutProps<"/area/[area]">) {
  const { area } = await params;
  const { area: a, podeEditar } = await exigirArea(area);
  const info = AREA_INFO[a];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-linha px-5 pt-8 lg:px-10">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="font-titulo text-3xl leading-tight">{info.nome}</h1>
          {!podeEditar && <span className="rounded border border-linha px-2 py-0.5 text-xs font-semibold text-apagado">Somente leitura</span>}
        </div>
        <p className="mt-2 max-w-2xl text-apagado">{info.resumo}</p>
        <Abas area={a} />
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
