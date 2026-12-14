"use client";

import { useState } from "react";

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

export function Selo({ classe }: { classe: Item["classe"] }) {
  const c = COR_CLASSE[classe];
  return (
    <span className="inline-block px-2.5 py-0.5 text-sm font-extrabold" style={{ background: c.bg, color: c.fg }}>
      {classe}
    </span>
  );
}

/* ---------- Gráfico de Pareto: uma barra por produto, do maior para o menor ---------- */

const X0 = 70;
const X1 = 940;
const Y0 = 336;
const Y1 = 24;

function escala(max: number) {
  const bruto = max / 4;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= bruto) ?? bruto;
  return { teto: passo * 4, passo };
}
const milhar = (n: number) => (n === 0 ? "0" : n >= 1000 ? `${(n / 1000).toLocaleString("pt-BR")} mil` : n.toLocaleString("pt-BR"));

export function GraficoABC({ itens, ano, temAnterior }: { itens: Item[]; ano: number; temAnterior: boolean }) {
  const [sel, setSel] = useState<Item | null>(null);
  const n = itens.length;
  const largura = (X1 - X0) / n;
  const { teto, passo } = escala(Math.max(...itens.map((p) => Math.max(p.valor, p.ant ?? 0))));
  const y = (v: number) => Y0 - ((Y0 - Y1) * Math.min(v, teto)) / teto;
  const yp = (f: number) => Y0 - (Y0 - Y1) * f;
  const x = (i: number) => X0 + i * largura;
  const gap = largura > 6 ? 2 : 0;
  const linha = itens.map((p, i) => `${i ? "L" : "M"}${(x(i) + largura / 2).toFixed(1)},${yp(p.acum).toFixed(1)}`).join(" ");
  const meio = (c: Item["classe"]) => {
    const l = itens.filter((p) => p.classe === c);
    return l.length ? (x(l[0].pos - 1) + x(l.at(-1)!.pos)) / 2 : null;
  };
  const poucos = n <= 60;

  return (
    <div className="flex flex-col gap-2">
      <svg viewBox="0 0 1000 384" className="block h-auto w-full" role="img" aria-label={`Curva ABC de ${ano}: faturamento de cada produto, do maior para o menor, com a linha do faturamento acumulado. A lista completa está abaixo.`} onMouseLeave={() => setSel(null)}>
        {Array.from({ length: 5 }, (_, i) => i * passo).map((m) => (
          <g key={m}>
            <line x1={X0} x2={X1} y1={y(m)} y2={y(m)} stroke="#2A1601" strokeOpacity={0.1} />
            <text x={60} y={y(m) + 5} textAnchor="end" fontSize={14} fill="#6B4A2E">
              {milhar(m)}
            </text>
          </g>
        ))}
        {[0, 0.5, 0.8, 0.95, 1].map((f) => (
          <text key={f} x={948} y={yp(f) + 5} fontSize={14} fill="#6B4A2E">
            {pct(f, 0)}
          </text>
        ))}
        {[0.8, 0.95].map((f) => (
          <line key={f} x1={X0} x2={X1} y1={yp(f)} y2={yp(f)} stroke="#2A1601" strokeWidth={1.5} strokeDasharray="6 5" />
        ))}
        {temAnterior &&
          itens.map((p, i) =>
            p.ant ? <rect key={`a${i}`} x={x(i) + gap / 2} y={y(p.ant)} width={Math.max(largura - gap, 0.6)} height={Y0 - y(p.ant)} fill="#2A1601" fillOpacity={0.13} /> : null,
          )}
        {itens.map((p, i) => (
          <rect
            key={i}
            x={x(i) + gap / 2 + (temAnterior && largura > 6 ? largura * 0.15 : 0)}
            y={y(p.valor)}
            width={Math.max(largura - gap - (temAnterior && largura > 6 ? largura * 0.3 : 0), 0.6)}
            height={Math.max(Y0 - y(p.valor), 0.5)}
            fill={COR_CLASSE[p.classe].bg}
            stroke={sel === p ? "#2A1601" : undefined}
            strokeWidth={sel === p ? 2 : undefined}
          />
        ))}
        <path d={linha} fill="none" stroke="#2A1601" strokeWidth={3} strokeLinejoin="round" />
        {poucos && itens.filter((p) => p.sair).map((p) => <circle key={`s${p.pos}`} cx={x(p.pos - 1) + largura / 2} cy={y(p.valor) - 12} r={6} fill="#C62828" />)}
        {sel && <circle cx={x(sel.pos - 1) + largura / 2} cy={yp(sel.acum)} r={5} fill="#2A1601" stroke="#FFF7EC" strokeWidth={2} />}
        {(["A", "B", "C"] as const).map((c) => {
          const m = meio(c);
          return m === null ? null : (
            <text key={c} x={m} y={378} textAnchor="middle" fontSize={13} fontWeight={800} fill={c === "A" ? "#B8400A" : "#2A1601"} letterSpacing={1.5}>
              CLASSE {c}
            </text>
          );
        })}
        {itens.map((p, i) => (
          <rect key={`h${i}`} x={x(i)} y={Y1} width={largura} height={Y0 - Y1} fill="transparent" onMouseEnter={() => setSel(p)} />
        ))}
      </svg>
      <p className="num min-h-6 text-base" aria-live="polite">
        {sel ? (
          <>
            <b>
              {sel.pos}º · {sel.nome}
            </b>{" "}
            · classe {sel.classe} · {reais(sel.valor)} ({pct(sel.share)} do total) · acumulado {pct(sel.acum)}
            {sel.ant ? ` · ${ano - 1}: ${reais(sel.ant)}` : ""}
          </>
        ) : (
          <span className="text-[#6B4A2E]">Passe o mouse no gráfico para ver cada produto.</span>
        )}
      </p>
    </div>
  );
}

/* ---------- Lista completa com filtro por classe ---------- */

const FILTROS = [
  { k: "T", rotulo: "Todos" },
  { k: "A", rotulo: "Classe A" },
  { k: "B", rotulo: "Classe B" },
  { k: "C", rotulo: "Classe C" },
  { k: "S", rotulo: "Podem sair" },
] as const;
const PAGINA = 50;

export function ListaProdutos({ itens, ano, temAnterior }: { itens: Item[]; ano: number; temAnterior: boolean }) {
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["k"]>("T");
  const [busca, setBusca] = useState("");
  const [todos, setTodos] = useState(false);
  const termo = busca.trim().toLocaleLowerCase("pt-BR");
  const lista = itens.filter(
    (p) => (filtro === "T" || (filtro === "S" ? p.sair : p.classe === filtro)) && (!termo || p.nome.toLocaleLowerCase("pt-BR").includes(termo)),
  );
  const mostrados = todos ? lista : lista.slice(0, PAGINA);
  const th = "larga bg-[#FFB31E] p-3.5 text-[13px] font-extrabold tracking-[0.1em]";
  const td = "border-b border-[#EBC58F] px-3.5 py-3";

  return (
    <section aria-labelledby="lista" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="lista" className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
          Lista completa
        </h2>
        <div role="group" aria-label="Filtrar por classe" className="flex flex-wrap gap-1.5">
          {FILTROS.map((f) => (
            <button
              key={f.k}
              type="button"
              aria-pressed={filtro === f.k}
              onClick={() => {
                setFiltro(f.k);
                setTodos(false);
              }}
              className={`larga min-h-11 border-[3px] border-[#2A1601] px-4 text-[13px] font-extrabold tracking-[0.1em] ${filtro === f.k ? "bg-[#2A1601] text-[#FFEED9]" : "text-[#2A1601] hover:bg-[#FFF7EC]"}`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="busca" className="sr-only">
          Buscar produto
        </label>
        <input
          id="busca"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar produto pelo nome"
          className="min-h-11 w-full max-w-md rounded-[4px] border-[3px] border-[#2A1601] bg-[#FFF7EC] px-4 text-base"
        />
      </div>
      <div className="overflow-x-auto border-[3px] border-[#2A1601] bg-[#FFF7EC]">
        <table className="num w-full min-w-[900px] border-separate border-spacing-0 text-[17px]">
          <thead>
            <tr>
              <th scope="col" className={`${th} w-[6%] text-left`}>#</th>
              <th scope="col" className={`${th} w-[34%] text-left`}>Produto</th>
              <th scope="col" className={`${th} w-[8%] text-left`}>Classe</th>
              <th scope="col" className={`${th} w-[13%] text-right`}>{ano}</th>
              <th scope="col" className={`${th} w-[13%] text-right`}>{ano - 1}</th>
              <th scope="col" className={`${th} w-[9%] text-right`}>Var.</th>
              <th scope="col" className={`${th} w-[9%] text-right`}>% do total</th>
              <th scope="col" className={`${th} w-[8%] text-right`}>Margem</th>
            </tr>
          </thead>
          <tbody>
            {mostrados.map((p, i) => {
              const v = varia(p.valor, p.ant);
              const b = i === mostrados.length - 1 ? "border-b-0" : "";
              return (
                <tr key={p.pos}>
                  <td className={`${td} ${b} font-extrabold text-[#B8400A]`}>{p.pos}</td>
                  <th scope="row" className={`${td} ${b} text-left font-extrabold`}>
                    {p.nome}
                    {p.sair && <span className="larga ml-2 whitespace-nowrap bg-[#C62828] px-2 py-px text-[13px] font-extrabold tracking-[0.06em] text-[#FFEED9]">Pode sair</span>}
                  </th>
                  <td className={`${td} ${b}`}>
                    <Selo classe={p.classe} />
                  </td>
                  <td className={`${td} ${b} text-right font-extrabold`}>{reais(p.valor)}</td>
                  <td className={`${td} ${b} text-right text-[#6B4A2E]`}>{p.ant ? reais(p.ant) : "—"}</td>
                  <td className={`${td} ${b} text-right font-extrabold ${v === null ? "" : v >= 0 ? "text-[#08703F]" : "text-[#C62828]"}`}>
                    {v === null ? (temAnterior ? "novo" : "—") : sinal(v)}
                  </td>
                  <td className={`${td} ${b} text-right`}>{pct(p.share)}</td>
                  <td className={`${td} ${b} text-right`}>{p.margem === null ? "—" : pct(p.margem, 0)}</td>
                </tr>
              );
            })}
            {!mostrados.length && (
              <tr>
                <td colSpan={8} className="px-3.5 py-8 text-center text-[#6B4A2E]">
                  Nenhum produto com esse filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {lista.length > PAGINA && (
        <button
          type="button"
          onClick={() => setTodos(!todos)}
          className="larga min-h-11 self-start bg-[#2A1601] px-4 text-[13px] font-extrabold tracking-[0.1em] text-[#FFEED9]"
        >
          {todos ? `Mostrar só os ${PAGINA} primeiros` : `Mostrar todos (${lista.length.toLocaleString("pt-BR")})`}
        </button>
      )}
    </section>
  );
}
