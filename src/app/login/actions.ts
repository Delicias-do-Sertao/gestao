"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function entrar(_prev: { erro?: string } | undefined, formData: FormData): Promise<{ erro?: string }> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: "E-mail ou senha incorretos." };
  // Abre na tela inicial (Receita x Custo); quem não tem acesso a Finanças vai para a conta.
  redirect("/");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function pedirNovaSenha(_prev: { erro?: string; ok?: boolean } | undefined, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) return { erro: "Informe um e-mail válido." };
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origem}/auth/confirm` });
  if (error?.status === 429) return { erro: "Muitos pedidos seguidos. Espere alguns minutos." };
  return { ok: true };
}
