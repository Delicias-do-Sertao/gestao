import { createClient } from "@/lib/supabase/server";
import { lerTudo } from "@/lib/paginar";
import type { Natureza } from "@/lib/custos";

/** Um mês: receita (faturamento do Gdoor) e saídas separadas pela natureza da categoria. */
export type MesResumo = { fat: number; merc: number; fixo: number; variavel: number; retirada: number };

export const mesVazio = (): MesResumo => ({ fat: 0, merc: 0, fixo: 0, variavel: 0, retirada: 0 });

/** Custo que entra no lucro: mercadorias + despesas fixas e variáveis (retirada do dono fica de fora). */
export const custoDoMes = (m: MesResumo) => m.merc + m.fixo + m.variavel;

const CAMPO: Record<Natureza, keyof MesResumo> = { mercadoria: "merc", fixo: "fixo", variavel: "variavel", retirada: "retirada" };

export type Resumo = {
  porAno: Map<number, MesResumo[]>;
  /** Último dia com faturamento (AAAA-MM-DD) e o primeiro. */
  ultimo: string | null;
  primeiro: string | null;
};

/** Lê a view mensal e devolve, por ano, os 12 meses com receita e custos. */
export async function lerResumo(): Promise<Resumo> {
  const supabase = await createClient();
  const [linhas, { data: cats }, { data: ult }, { data: pri }] = await Promise.all([
    lerTudo<{ mes: string; tipo: "entrada" | "saida"; categoria: string; total: number }>((de, ate) =>
      supabase.from("lancamentos_mensal").select("mes, tipo, categoria, total").order("mes").order("tipo").order("categoria").range(de, ate),
    ),
    // Sem a migration 0006 a tabela não existe: toda saída conta como variável.
    supabase.from("categorias_custo").select("nome, natureza"),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("lancamentos").select("data").eq("tipo", "entrada").order("data", { ascending: true }).limit(1).maybeSingle(),
  ]);
  const natureza = new Map((cats ?? []).map((c) => [c.nome as string, c.natureza as Natureza]));

  const porAno = new Map<number, MesResumo[]>();
  for (const l of linhas) {
    const a = Number(l.mes.slice(0, 4));
    const m = Number(l.mes.slice(5, 7)) - 1;
    if (!porAno.has(a)) porAno.set(a, Array.from({ length: 12 }, mesVazio));
    const mes = porAno.get(a)![m];
    if (l.tipo === "entrada") mes.fat += Number(l.total);
    else mes[CAMPO[natureza.get(l.categoria) ?? "variavel"]] += Number(l.total);
  }
  return { porAno, ultimo: ult?.data ? String(ult.data) : null, primeiro: pri?.data ? String(pri.data) : null };
}

/**
 * Meses incompletos de um ano (índices 0–11): o do primeiro dia com dado, se não começou
 * no dia 1, e o do último, se não chegou ao fim do mês. Ficam fora das comparações.
 */
export function incompletos(ano: number, primeiro: string | null, ultimo: string | null): Set<number> {
  const out = new Set<number>();
  if (primeiro && Number(primeiro.slice(0, 4)) === ano && Number(primeiro.slice(8, 10)) > 1) out.add(Number(primeiro.slice(5, 7)) - 1);
  if (ultimo && Number(ultimo.slice(0, 4)) === ano) {
    const m = Number(ultimo.slice(5, 7)) - 1;
    const fim = new Date(Date.UTC(ano, m + 1, 0)).getUTCDate();
    if (Number(ultimo.slice(8, 10)) < fim) out.add(m);
  }
  return out;
}
