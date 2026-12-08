import { createClient } from "@/lib/supabase/server";
import type { Area } from "@/lib/areas";
import type { Acao } from "@/components/acoes";

export type FiltroAcoes = "abertas" | "concluidas" | "todas";

export function lerFiltro(v: unknown): FiltroAcoes {
  return v === "concluidas" || v === "todas" ? v : "abertas";
}

export async function buscarAcoes(filtro: FiltroAcoes, area?: Area): Promise<Acao[]> {
  const supabase = await createClient();
  let q = supabase.from("actions").select("*").order("created_at", { ascending: false });
  if (area) q = q.eq("area", area);
  if (filtro === "abertas") q = q.not("status", "in", "(concluida,descartada)");
  if (filtro === "concluidas") q = q.in("status", ["concluida", "descartada"]);
  const { data } = await q;
  const ordem = { urgente: 0, alta: 1, media: 2, baixa: 3 };
  return ((data ?? []) as Acao[]).sort((a, b) => ordem[a.prioridade] - ordem[b.prioridade]);
}

export async function buscarEquipe(): Promise<{ id: string; nome: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, nome").eq("ativo", true).order("nome");
  return data ?? [];
}
