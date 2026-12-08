"use server";

import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function trocarSenha(_prev: { erro?: string; ok?: boolean } | undefined, fd: FormData) {
  const s = await getSessao();
  if (!s) return { erro: "Sessão expirada." };
  const senha = String(fd.get("senha") ?? "");
  if (senha.length < 10) return { erro: "Use pelo menos 10 caracteres." };
  if (senha !== String(fd.get("confirmacao") ?? "")) return { erro: "As senhas não conferem." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    return { erro: error.message.toLowerCase().includes("different") ? "A nova senha precisa ser diferente da provisória." : "Não foi possível alterar a senha." };
  }
  if (s.trocarSenha) {
    await supabase.rpc("marcar_senha_trocada");
    redirect(s.financas !== "nenhum" ? "/financas" : "/");
  }
  return { ok: true };
}
