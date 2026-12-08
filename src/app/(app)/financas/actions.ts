"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const Novo = z.object({
  tipo: z.enum(["entrada", "saida"]),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valor: z.string().trim().min(1),
  categoria: z.string().trim().min(2).max(60),
  descricao: z.string().trim().max(200).optional().default(""),
});

/** Aceita "1.234,56", "1234,56" ou "1234.56". */
function lerValor(s: string): number {
  const limpo = s.replace(/[R$\s]/g, "");
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return Number(normal);
}

export async function novoLancamento(_prev: { erro?: string; ok?: boolean } | undefined, fd: FormData) {
  const s = await getSessao();
  if (!s || s.financas !== "edicao") return { erro: "Você não tem permissão para lançar." };
  const p = Novo.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Confira os campos." };
  const valor = lerValor(p.data.valor);
  if (!Number.isFinite(valor) || valor <= 0) return { erro: "Valor inválido." };

  const supabase = await createClient();
  const { error } = await supabase.from("lancamentos").insert({
    tipo: p.data.tipo,
    data: p.data.data,
    valor: Math.round(valor * 100) / 100,
    categoria: p.data.categoria,
    descricao: p.data.descricao,
    origem: "manual",
    created_by: s.userId,
  });
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/financas");
  return { ok: true };
}

export async function excluirLancamento(fd: FormData) {
  const s = await getSessao();
  if (!s || s.financas !== "edicao") return;
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("lancamentos").delete().eq("id", id.data);
  revalidatePath("/financas");
}
