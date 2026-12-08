import type { Metadata } from "next";
import { Marca } from "@/components/marca";
import { FormLogin, EsqueciSenha } from "./form";
import { LinkDoEmail } from "./link-email";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { erro } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col">
      <div className="faixa" />
      <div className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-sm">
          <Marca />
          <h1 className="mt-10 text-2xl font-bold">Entrar</h1>
          <p className="mt-1 text-apagado">Acesso restrito a usuários autorizados.</p>
          {erro === "inativo" && (
            <p role="alert" className="mt-4 rounded-md border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm">
              Seu acesso está desativado. Fale com o administrador.
            </p>
          )}
          {erro === "link" && (
            <p role="alert" className="mt-4 rounded-md border border-alerta/40 bg-alerta/10 px-3 py-2 text-sm">
              Esse link expirou ou já foi usado. Peça outro abaixo.
            </p>
          )}
          <LinkDoEmail />
          <FormLogin />
          <EsqueciSenha />
        </div>
      </div>
    </main>
  );
}
