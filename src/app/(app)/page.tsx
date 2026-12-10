import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/auth";

// Por enquanto o sistema é só o dashboard de faturamento.
export default async function Inicio() {
  const sessao = await exigirSessao();
  redirect(sessao.financas !== "nenhum" ? "/financas" : "/conta");
}
