export const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");
export const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const dataBr = (iso: string) => String(iso).slice(0, 10).split("-").reverse().join("/");
/** Porcentagem com uma casa (ex.: 12,5%). */
export const porcento = (parte: number, todo: number, casas = 1) =>
  todo ? ((parte / todo) * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + "%" : "—";
export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Ano pedido na URL, se existir nos dados; senão o mais recente. */
export function escolherAno(anos: number[], pedido: string | string[] | undefined): number {
  const p = Number(Array.isArray(pedido) ? pedido[0] : pedido);
  return anos.includes(p) ? p : (anos.at(-1) ?? new Date().getFullYear());
}
