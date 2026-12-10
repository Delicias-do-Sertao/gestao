import Link from "next/link";
import { exigirSessao } from "@/lib/auth";
import { Marca } from "@/components/marca";
import { sair } from "@/app/login/actions";
import { TrocarSenha } from "./conta/form";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const sessao = await exigirSessao();

  if (sessao.trocarSenha) {
    return (
      <main className="flex min-h-screen flex-col">
        <div className="faixa" />
        <div className="flex flex-1 items-center justify-center px-5 py-16">
          <div className="w-full max-w-sm">
            <Marca />
            <h1 className="mt-10 text-2xl font-bold">Crie sua senha</h1>
            <p className="mt-1 text-apagado">
              Olá, {sessao.nome.split(" ")[0]}. Antes de começar, troque a senha provisória por uma só sua.
            </p>
            <div className="mt-8">
              <TrocarSenha obrigatoria />
            </div>
            <form action={sair} className="mt-6">
              <button type="submit" className="text-sm font-semibold text-apagado underline-offset-4 hover:text-texto hover:underline">
                Sair
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  // Por enquanto o sistema é só o dashboard de faturamento (as outras telas seguem no código, fora do menu).
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-forte">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3.5">
          <Link href="/" aria-label="Início">
            <Marca compacta />
          </Link>
          <nav aria-label="Conta" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] font-semibold">
            {sessao.papel === "admin" && (
              <Link href="/admin" className="py-2 underline-offset-4 hover:underline">
                Usuários
              </Link>
            )}
            <Link href="/conta" className="py-2 underline-offset-4 hover:underline">
              Minha conta
            </Link>
            <form action={sair}>
              <button type="submit" className="cursor-pointer py-2 font-semibold underline-offset-4 hover:underline">
                Sair
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
