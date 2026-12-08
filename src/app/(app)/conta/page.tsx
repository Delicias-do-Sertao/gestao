import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { Cabecalho } from "@/components/ui";
import { TrocarSenha } from "./form";

export const metadata: Metadata = { title: "Minha conta" };

export default async function ContaPage() {
  const s = await exigirSessao();
  return (
    <>
      <Cabecalho titulo="Minha conta" descricao={`${s.nome} · ${s.email}`} />
      <div className="max-w-md px-5 py-8 lg:px-10">
        <TrocarSenha />
      </div>
    </>
  );
}
