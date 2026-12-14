/** Tipos e regras dos custos, usados pela página, pelo formulário e pelas ações. */

export type Natureza = "mercadoria" | "fixo" | "variavel" | "retirada";

export type Categoria = { nome: string; natureza: Natureza; ordem: number; automatica: boolean; ativa: boolean };

export const NATUREZAS: Record<Natureza, { rotulo: string; explica: string }> = {
  mercadoria: { rotulo: "Mercadorias", explica: "Custo do que foi vendido e perdas de produto" },
  fixo: { rotulo: "Custo fixo", explica: "Paga todo mês, vendendo ou não" },
  variavel: { rotulo: "Custo variável", explica: "Sobe e desce com as vendas" },
  retirada: { rotulo: "Retirada do dono", explica: "Fica fora do resultado da loja" },
};

export const ORDEM_NATUREZAS: Natureza[] = ["mercadoria", "fixo", "variavel", "retirada"];

/** Categoria que só a carga do Gdoor preenche. */
export const CATEGORIA_CMV = "Custo das mercadorias (Gdoor)";

export const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "2026-03" → "mar/26" */
export function rotuloMesCurto(chave: string): string {
  const [a, m] = chave.split("-");
  return `${MESES_CURTOS[Number(m) - 1]}/${a.slice(2)}`;
}

/** Converte "1.234,56", "1234,56" ou "1234.56" em centavos. Devolve null se não for número. */
export function lerCentavos(texto: string): number | null {
  let s = texto.replace(/[R$\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/**
 * Valor de cada mês, em centavos. "por mês": todos iguais. "total": divide e
 * põe os centavos que sobram nos primeiros meses, para a soma bater.
 */
export function dividir(centavos: number, meses: number, modo: "mes" | "total"): number[] {
  if (modo === "mes") return Array(meses).fill(centavos);
  const base = Math.floor(centavos / meses);
  const resto = centavos - base * meses;
  return Array.from({ length: meses }, (_, i) => base + (i < resto ? 1 : 0));
}
