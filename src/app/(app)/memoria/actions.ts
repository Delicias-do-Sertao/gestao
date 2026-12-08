"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isArea } from "@/lib/areas";

const PASTAS = ["empresa", "decisoes", "comercial", "operacional", "financeiro", "estrategico"] as const;

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export async function criarNota(_prev: { erro?: string } | undefined, fd: FormData): Promise<{ erro?: string }> {
  const sessao = await getSessao();
  if (!sessao?.ativo) return { erro: "Sessão expirada." };
  const p = z.object({ pasta: z.enum(PASTAS), titulo: z.string().trim().min(2).max(200) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Escolha a pasta e dê um título (2+ letras)." };

  const path = `${p.data.pasta}/${slug(p.data.titulo)}.md`;
  const supabase = await createClient();
  const { error } = await supabase.from("notes").insert({
    path,
    area: isArea(p.data.pasta) ? p.data.pasta : null,
    title: p.data.titulo,
    content: `# ${p.data.titulo}\n\n`,
    created_by: sessao.userId,
    updated_by: sessao.userId,
  });
  if (error) return { erro: error.code === "23505" ? "Já existe uma nota com esse nome nessa pasta." : "Sem permissão para criar nessa pasta." };
  redirect(`/memoria/${path}?editar=1`);
}

const Salvar = z.object({
  path: z.string().min(4),
  title: z.string().trim().min(1).max(200),
  content: z.string().max(200_000),
  tags: z.string().default(""),
  fixada: z.string().optional(),
});

export async function salvarNota(_prev: { erro?: string; ok?: boolean } | undefined, fd: FormData) {
  const sessao = await getSessao();
  if (!sessao?.ativo) return { erro: "Sessão expirada." };
  const p = Salvar.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Dados inválidos." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .update({
      title: p.data.title,
      content: p.data.content,
      tags: p.data.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20),
      fixada: p.data.fixada === "on",
      origem: "humano",
      updated_by: sessao.userId,
    })
    .eq("path", p.data.path)
    .select("path");
  if (error || !data?.length) return { erro: "Sem permissão para editar esta nota." };
  revalidatePath("/memoria", "layout");
  return { ok: true };
}

export async function excluirNota(fd: FormData) {
  const sessao = await getSessao();
  if (!sessao?.ativo) return;
  const path = String(fd.get("path") ?? "");
  const supabase = await createClient();
  await supabase.from("notes").delete().eq("path", path);
  revalidatePath("/memoria", "layout");
  redirect("/memoria");
}
