export type LinhaMensal = {
  mes: string; // AAAA-MM-01
  tipo: "entrada" | "saida";
  categoria: string;
  total: number;
  simulado: boolean;
};

export type Mes = { mes: string; entrada: number; saida: number; parcial: boolean };

export const PERIODOS = {
  "12m": "Últimos 12 meses",
  "2026": "2026",
  "2025": "2025",
  tudo: "Tudo",
} as const;
export type Periodo = keyof typeof PERIODOS;

export function lerPeriodo(v: string | string[] | undefined): Periodo {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s in PERIODOS ? (s as Periodo) : "12m";
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function rotuloMes(mes: string, longo = false): string {
  const [a, m] = mes.split("-").map(Number);
  return longo ? `${MESES_LONGOS[m - 1][0].toUpperCase()}${MESES_LONGOS[m - 1].slice(1)} de ${a}` : `${MESES_CURTOS[m - 1]}/${String(a).slice(2)}`;
}

/** Mês corrente no fuso de Natal (AAAA-MM-01) e o dia de hoje. */
export function hojeNatal(): { mes: string; dia: number } {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Fortaleza", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [a, m, d] = partes.split("-");
  return { mes: `${a}-${m}-01`, dia: Number(d) };
}

function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`;
}

/** Intervalo [inicio, fim] de meses do período e o intervalo anterior de mesmo tamanho. */
export function intervalo(periodo: Periodo, mesAtual: string, primeiroMes: string | null) {
  let inicio: string;
  let fim = mesAtual;
  if (periodo === "12m") inicio = somarMeses(mesAtual, -11);
  else if (periodo === "tudo") inicio = primeiroMes ?? mesAtual;
  else {
    inicio = `${periodo}-01-01`;
    fim = `${periodo}-12-01` < mesAtual ? `${periodo}-12-01` : mesAtual;
  }
  const n = mesesEntre(inicio, fim) + 1;
  return { inicio, fim, anterior: { inicio: somarMeses(inicio, -n), fim: somarMeses(inicio, -1) } };
}

function mesesEntre(a: string, b: string): number {
  const [ya, ma] = a.split("-").map(Number);
  const [yb, mb] = b.split("-").map(Number);
  return yb * 12 + mb - (ya * 12 + ma);
}

export function serieMensal(linhas: LinhaMensal[], inicio: string, fim: string, mesAtual: string): Mes[] {
  const out: Mes[] = [];
  for (let m = inicio; m <= fim; m = somarMeses(m, 1)) {
    const doMes = linhas.filter((l) => l.mes === m);
    out.push({
      mes: m,
      entrada: doMes.filter((l) => l.tipo === "entrada").reduce((s, l) => s + l.total, 0),
      saida: doMes.filter((l) => l.tipo === "saida").reduce((s, l) => s + l.total, 0),
      parcial: m === mesAtual,
    });
  }
  return out;
}

export function porCategoria(linhas: LinhaMensal[], tipo: "entrada" | "saida", inicio: string, fim: string) {
  const mapa = new Map<string, number>();
  for (const l of linhas) {
    if (l.tipo !== tipo || l.mes < inicio || l.mes > fim) continue;
    mapa.set(l.categoria, (mapa.get(l.categoria) ?? 0) + l.total);
  }
  return [...mapa.entries()].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total);
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const BRL_CENTAVOS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const reais = (v: number) => BRL.format(v);
export const reaisCentavos = (v: number) => BRL_CENTAVOS.format(v);

/** R$ 58 mil, R$ 1,2 mi — para eixos e rótulos curtos. */
export function reaisCurto(v: number): string {
  const a = Math.abs(v);
  const sinal = v < 0 ? "−" : "";
  if (a >= 1_000_000) return `${sinal}R$ ${(a / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (a >= 1000) return `${sinal}R$ ${(a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: a >= 10000 ? 0 : 1 })} mil`;
  return `${sinal}R$ ${Math.round(a)}`;
}

export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null;
  return (atual - anterior) / Math.abs(anterior);
}

export const CATEGORIAS_ENTRADA = ["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Outras entradas"];
export const CATEGORIAS_SAIDA = [
  "Fornecedores",
  "Salários e encargos",
  "Aluguel",
  "Energia",
  "Impostos",
  "Taxas da maquininha",
  "Sistema e internet",
  "Embalagens e outros",
  "Retirada do dono",
];
