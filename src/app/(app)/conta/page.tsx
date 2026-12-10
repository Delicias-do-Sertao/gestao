import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { TrocarSenha } from "./form";

export const metadata: Metadata = { title: "Nova senha" };

// Fora do menu: só é aberta pelo link de "Esqueci minha senha".
export default async function ContaPage() {
  await exigirSessao();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-5 py-10">
      <h1 className="text-2xl font-extrabold">Nova senha</h1>
      <TrocarSenha obrigatoria />
    </div>
  );
}
