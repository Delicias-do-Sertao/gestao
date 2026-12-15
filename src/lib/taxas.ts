/** Formas de pagamento (tabela gdoor_pagamentos_mes) e as taxas que o dono informou em 12/2026. */
export type Forma = "credito" | "debito" | "pix" | "dinheiro" | "fiado" | "outras";

export const FORMAS: { forma: Forma; rotulo: string; cor: string; taxa: number; prazo: string }[] = [
  { forma: "credito", rotulo: "Crédito", cor: "#B8400A", taxa: 0.0319, prazo: "cai na conta uns 30 dias depois" },
  { forma: "debito", rotulo: "Débito", cor: "#FFB31E", taxa: 0.01, prazo: "cai no dia seguinte" },
  { forma: "pix", rotulo: "Pix", cor: "#2A1601", taxa: 0.005, prazo: "na hora" },
  { forma: "dinheiro", rotulo: "Dinheiro", cor: "#A9805A", taxa: 0, prazo: "na hora" },
  { forma: "fiado", rotulo: "Fiado (a prazo)", cor: "#EBC58F", taxa: 0, prazo: "só quando o cliente paga" },
  { forma: "outras", rotulo: "Outras", cor: "#D9C4A8", taxa: 0, prazo: "—" },
];

export const ROTULO_FORMA = Object.fromEntries(FORMAS.map((f) => [f.forma, f.rotulo])) as Record<Forma, string>;
