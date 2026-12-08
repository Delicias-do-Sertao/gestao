import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { AREAS, AREA_INFO } from "@/lib/areas";
import { Marca } from "@/components/marca";
import { Nav, type ItemNav } from "@/components/nav";
import { sair } from "@/app/login/actions";

const ROTULO_PAPEL = { admin: "Administrador", gestor: "Gestor", colaborador: "Colaborador" } as const;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const sessao = await exigirSessao();

  const itens: ItemNav[] = [
    { href: "/", rotulo: "Painel" },
    ...AREAS.filter((a) => sessao.acesso[a] !== "nenhum").map((a) => ({ href: `/area/${a}`, rotulo: AREA_INFO[a].nome, grupo: "Áreas" })),
    { href: "/acoes", rotulo: "Plano de ação", grupo: "Empresa" },
    { href: "/memoria", rotulo: "Memória", grupo: "Empresa" },
    ...(sessao.papel === "admin" ? [{ href: "/admin", rotulo: "Usuários e acessos", grupo: "Empresa" }] : []),
  ];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="relative border-b border-linha bg-[#0b0908] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="faixa hidden lg:block" />
        <div className="flex items-center justify-between px-4 py-4 lg:px-5 lg:py-6">
          <Link href="/" aria-label="Painel">
            <Marca />
          </Link>
          <details className="lg:hidden">
            <summary className="botao-pequeno cursor-pointer list-none">Menu</summary>
            <div className="absolute inset-x-0 z-20 mt-3 border-y border-linha bg-[#0b0908] px-4 py-4">
              <Nav itens={itens} />
              <form action={sair} className="mt-4 border-t border-linha pt-4">
                <button type="submit" className="botao-pequeno">
                  Sair ({sessao.nome})
                </button>
              </form>
            </div>
          </details>
        </div>
        <div className="hidden flex-1 overflow-y-auto px-3 lg:block">
          <Nav itens={itens} />
        </div>
        <div className="hidden border-t border-linha px-5 py-4 lg:block">
          <p className="truncate text-sm font-semibold">{sessao.nome}</p>
          <p className="text-xs text-apagado">{ROTULO_PAPEL[sessao.papel]}</p>
          <div className="mt-3 flex gap-4">
            <Link href="/conta" className="text-sm font-semibold text-apagado underline-offset-4 hover:text-texto hover:underline">
              Minha conta
            </Link>
            <form action={sair}>
              <button type="submit" className="text-sm font-semibold text-apagado underline-offset-4 hover:text-texto hover:underline">
                Sair
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
