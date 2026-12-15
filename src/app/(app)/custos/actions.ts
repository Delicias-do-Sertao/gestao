"use server";

import { revalidatePath } from "next/cache";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dividir, lerCentavos } from "@/lib/custos";

export type EstadoCusto = { erro?: string; ok?: string } | undefined;

const MAX_MESES = 36;

/** Lança um custo em um ou mais meses (data = dia 1 de cada mês). */
export async function adicionarCusto(_prev: EstadoCusto, fd: FormData): Promise<EstadoCusto> {
  const s = await getSessao();
  if (!s) return { erro: "Sessão expirada. Entre de novo." };
  if (s.financas !== "edicao") return { erro: "Seu acesso a Finanças é só de leitura." };

  const categoria = String(fd.get("categoria") ?? "").trim();
  const descricao = String(fd.get("descricao") ?? "").trim().slice(0, 200);
  const modo = fd.get("modo") === "total" ? "total" : "mes";
  const centavos = lerCentavos(String(fd.get("valor") ?? ""));
  const meses = [...new Set(fd.getAll("meses").map(String))].filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)).sort();

  if (!categoria) return { erro: "Escolha a categoria." };
  if (centavos === null || centavos <= 0) return { erro: "Informe um valor maior que zero (ex.: 1.250,00)." };
  if (!meses.length) return { erro: "Marque pelo menos um mês." };
  if (meses.length > MAX_MESES) return { erro: `No máximo ${MAX_MESES} meses de uma vez.` };
  if (modo === "total" && centavos < meses.length) return { erro: "O total é pequeno demais para dividir entre tantos meses." };

  const supabase = await createClient();
  const { data: cat } = await supabase.from("categorias_custo").select("nome, automatica, ativa").eq("nome", categoria).maybeSingle();
  if (!cat || !cat.ativa) return { erro: "Categoria não cadastrada." };
  if (cat.automatica) return { erro: "Essa categoria vem do Gdoor e não pode ser lançada à mão." };

  const valores = dividir(centavos, meses.length, modo);
  const grupo = meses.length > 1 ? crypto.randomUUID() : null;
  const linhas = meses.map((m, i) => ({
    tipo: "saida" as const,
    data: `${m}-01`,
    valor: valores[i] / 100,
    categoria,
    descricao,
    origem: "manual",
    created_by: s.userId,
    grupo,
  }));

  const { error } = await supabase.from("lancamentos").insert(linhas);
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };

  revalidatePath("/custos");
  return { ok: meses.length === 1 ? "Custo lançado." : `Custo lançado em ${meses.length} meses.` };
}

/** Exclui um lançamento manual, ou todos os meses lançados junto com ele. */
export async function excluirCusto(fd: FormData): Promise<void> {
  const s = await getSessao();
  if (!s || s.financas !== "edicao") return;
  const id = String(fd.get("id") ?? "");
  const grupo = String(fd.get("grupo") ?? "");
  const supabase = await createClient();
  // Só lançamentos manuais de saída: a carga do Gdoor nunca é apagada por aqui.
  const base = supabase.from("lancamentos").delete().eq("tipo", "saida").eq("origem", "manual");
  if (grupo) await base.eq("grupo", grupo);
  else if (id) await base.eq("id", id);
  revalidatePath("/custos");
}

/**
 * Edita um lançamento manual (ou todos os meses do mesmo grupo): categoria, descrição,
 * valor de cada mês, e permite tirar meses. Só mexe em saídas manuais.
 */
export async function editarCusto(_prev: EstadoCusto, fd: FormData): Promise<EstadoCusto> {
  const s = await getSessao();
  if (!s) return { erro: "Sessão expirada. Entre de novo." };
  if (s.financas !== "edicao") return { erro: "Seu acesso a Finanças é só de leitura." };

  const ids = [...new Set(fd.getAll("ids").map(String))].filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const categoria = String(fd.get("categoria") ?? "").trim();
  const descricao = String(fd.get("descricao") ?? "").trim().slice(0, 200);
  const remover = new Set(fd.getAll("remover").map(String));
  if (!ids.length) return { erro: "Nada para editar." };
  if (!categoria) return { erro: "Escolha a categoria." };

  const ficam = ids.filter((id) => !remover.has(id));
  if (!ficam.length) return { erro: "Para tirar todos os meses, use Excluir." };
  const valores = new Map<string, number>();
  for (const id of ficam) {
    const c = lerCentavos(String(fd.get(`valor_${id}`) ?? ""));
    if (c === null || c <= 0) return { erro: "Todo mês precisa de um valor maior que zero (ex.: 1.250,00)." };
    valores.set(id, c);
  }

  const supabase = await createClient();
  const { data: cat } = await supabase.from("categorias_custo").select("nome, automatica, ativa").eq("nome", categoria).maybeSingle();
  if (!cat || !cat.ativa) return { erro: "Categoria não cadastrada." };
  if (cat.automatica) return { erro: "Essa categoria vem do Gdoor e não pode ser lançada à mão." };

  // Confere que todas as linhas são saídas manuais (a carga do Gdoor nunca é editada por aqui).
  const { data: atuais } = await supabase.from("lancamentos").select("id").in("id", ids).eq("tipo", "saida").eq("origem", "manual");
  if ((atuais ?? []).length !== ids.length) return { erro: "Esse lançamento mudou ou não pode ser editado. Recarregue a página." };

  for (const id of ficam) {
    const { error } = await supabase
      .from("lancamentos")
      .update({ categoria, descricao, valor: valores.get(id)! / 100 })
      .eq("id", id)
      .eq("tipo", "saida")
      .eq("origem", "manual");
    if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  }
  if (remover.size) {
    const tirar = ids.filter((id) => remover.has(id));
    const { error } = await supabase.from("lancamentos").delete().in("id", tirar).eq("tipo", "saida").eq("origem", "manual");
    if (error) return { erro: "Salvou os valores, mas não conseguiu tirar os meses marcados." };
  }

  revalidatePath("/custos");
  revalidatePath("/");
  return { ok: remover.size ? `Salvo. ${remover.size === 1 ? "1 mês tirado" : `${remover.size} meses tirados`}.` : "Salvo." };
}
