/** Um produto já classificado (a página calcula tudo no servidor). */
export type Item = {
  pos: number;
  nome: string;
  classe: "A" | "B" | "C";
  valor: number;
  ant: number | null;
  posAnt: number | null;
  share: number;
  acum: number;
  margem: number | null;
  sair: boolean;
  motivos: string[];
};

export const COR_CLASSE = { A: { bg: "#B8400A", fg: "#FFEED9" }, B: { bg: "#FFB31E", fg: "#2A1601" }, C: { bg: "#EBC58F", fg: "#2A1601" } };
export const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");
export const pct = (n: number, d = 1) => (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%";
export const varia = (a: number, b: number | null) => (b ? (a - b) / b : null);
export const sinal = (n: number, d = 1) => (n > 0 ? "+" : n < 0 ? "−" : "") + pct(Math.abs(n), d);
