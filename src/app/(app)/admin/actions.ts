"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessao } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { AREAS } from "@/lib/areas";

const PAPEIS = ["admin", "gestor", "colaborador"] as const;
const NIVEIS = ["nenhum", "leitura", "edicao"] as const;

async function admin() {
  const s = await getSessao();
  return s?.ativo && s.papel === "admin" ? s : null;
}

const Atualizar = z.object({
  id: z.string().uuid(),
  papel: z.enum(PAPEIS),
  ativo: z.string().optional(),
  financas: z.enum(NIVEIS),
  ...Object.fromEntries(AREAS.map((a) => [`acesso_${a}`, z.enum(NIVEIS)])),
});

export async function atualizarUsuario(_prev: { erro?: string; ok?: boolean } | undefined, fd: FormData) {
  const s = await admin();
  if (!s) return { erro: "Apenas administradores." };
  const p = Atualizar.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Dados inválidos." };
  const d = p.data as z.infer<typeof Atualizar> & Record<string, string>;
  const ativo = d.ativo === "on";
  if (d.id === s.userId && (d.papel !== "admin" || !ativo)) {
    return { erro: "Você não pode tirar seu próprio acesso de administrador." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ papel: d.papel, ativo, financas: d.financas }).eq("id", d.id);
  if (error) return { erro: "Não foi possível salvar o perfil." };
  const linhas = AREAS.map((a) => ({ user_id: d.id, area: a, nivel: d[`acesso_${a}`] }));
  const { error: e2 } = await supabase.from("area_access").upsert(linhas, { onConflict: "user_id,area" });
  if (e2) return { erro: "Perfil salvo, mas os acessos por área falharam." };
  revalidatePath("/admin");
  return { ok: true };
}

const Convite = z.object({
  nome: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  senha: z.string().min(10, "A senha temporária precisa de pelo menos 10 caracteres."),
  papel: z.enum(PAPEIS),
});

export async function convidarUsuario(_prev: { erro?: string; ok?: string } | undefined, fd: FormData) {
  const s = await admin();
  if (!s) return { erro: "Apenas administradores." };
  const p = Convite.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: p.error.issues[0]?.message ?? "Dados inválidos." };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      erro: "Para criar acessos por aqui, configure SUPABASE_SERVICE_ROLE_KEY na Vercel. Sem ela: crie a pessoa no painel do Supabase (Authentication → Users → Add user) e depois ajuste papel e áreas nesta tela.",
    };
  }
  const adminClient = createAdminClient();
  const { data, error } = await adminClient.auth.admin.createUser({
    email: p.data.email,
    password: p.data.senha,
    email_confirm: true,
    user_metadata: { nome: p.data.nome },
  });
  if (error || !data.user) return { erro: error?.message.includes("already") ? "Já existe um usuário com esse e-mail." : "Não foi possível criar o usuário." };

  const supabase = await createClient();
  await supabase.from("profiles").update({ papel: p.data.papel, nome: p.data.nome }).eq("id", data.user.id);
  revalidatePath("/admin");
  return { ok: `${p.data.nome} criado. Defina os acessos por área abaixo e passe a senha temporária pessoalmente.` };
}
