"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AREAS, PRIORIDADES, STATUS_ACAO } from "@/lib/areas";

const texto = z.string().trim().max(4000).default("");

const NovaAcao = z.object({
  area: z.enum(AREAS),
  titulo: z.string().trim().min(3).max(200),
  diagnostico: texto,
  impacto: texto,
  recomendacao: texto,
  justificativa: texto,
  implementacao: texto,
  indicador: texto,
  prioridade: z.enum(PRIORIDADES),
  prazo: z.string().optional().transform((v) => (v ? v : null)),
});

export async function criarAcao(_prev: { erro?: string; ok?: boolean } | undefined, fd: FormData) {
  const sessao = await getSessao();
  if (!sessao?.ativo) return { erro: "Sessão expirada." };
  const p = NovaAcao.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Preencha ao menos título (3+ letras), área e prioridade." };
  if (sessao.acesso[p.data.area] !== "edicao") return { erro: "Você não tem permissão de edição nesta área." };

  const supabase = await createClient();
  const { error } = await supabase.from("actions").insert({ ...p.data, status: "aprovada", origem: "humano", created_by: sessao.userId });
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const Atualizar = z.object({
  id: z.string().uuid(),
  status: z.enum(STATUS_ACAO),
  prioridade: z.enum(PRIORIDADES),
  prazo: z.string().optional().transform((v) => (v ? v : null)),
  responsavel: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
});

export async function atualizarAcao(fd: FormData) {
  const sessao = await getSessao();
  if (!sessao?.ativo) return;
  const p = Atualizar.safeParse(Object.fromEntries(fd));
  if (!p.success) return;
  const supabase = await createClient();
  // RLS bloqueia se o usuário não puder editar a área da ação.
  const { id, ...campos } = p.data;
  await supabase.from("actions").update(campos).eq("id", id);
  revalidatePath("/", "layout");
}
