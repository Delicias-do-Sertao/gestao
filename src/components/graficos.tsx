"use client";

import { useEffect, useRef, useState } from "react";
import { reais, reaisCurto, rotuloMes, type Mes } from "@/lib/financas";

// Cores validadas para o fundo escuro (#17130f): separação para daltonismo ΔE 22, contraste ≥ 3:1.
export const COR_ENTRADA = "#e07b24";
export const COR_SAIDA = "#5b9ae6";
const COR_LUCRO = "#5fa36d";
const COR_PREJUIZO = "#e8685a";
const COR_GRADE = "#2e2620";
const COR_EIXO = "#b9ab9c";

function useLargura<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, largura] as const;
}

/** Escala "bonita" para o eixo: 0 até um teto redondo, com 4 divisões. */
function escala(max: number, min = 0) {
  const span = Math.max(max - min, 1);
  const bruto = span / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? bruto;
  const lo = Math.floor(min / passo) * passo;
  const hi = Math.ceil(max / passo) * passo;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + passo / 2; v += passo) ticks.push(v);
  return { lo, hi, ticks };
}

function Dica({ x, largura, children }: { x: number; largura: number; children: React.ReactNode }) {
  const esquerda = x > largura / 2;
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-md border border-linha bg-chao/95 px-3 py-2 text-sm shadow-lg"
      style={esquerda ? { right: largura - x + 12 } : { left: x + 12 }}
    >
      {children}
    </div>
  );
}

function Legenda({ itens }: { itens: { cor: string; rotulo: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-apagado">
      {itens.map((i) => (
        <li key={i.rotulo} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.cor }} />
          {i.rotulo}
        </li>
      ))}
    </ul>
  );
}

/** Barras agrupadas por mês: faturamento × despesas, com dica ao passar o mouse. */
export function GraficoMensal({ meses }: { meses: Mes[] }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const altura = 280;
  const m = { t: 12, r: 8, b: 28, l: 64 };
  const w = Math.max(largura - m.l - m.r, 10);
  const h = altura - m.t - m.b;
  const { hi, ticks } = escala(Math.max(...meses.map((x) => Math.max(x.entrada, x.saida)), 1));
  const y = (v: number) => m.t + h - (v / hi) * h;
  const coluna = w / Math.max(meses.length, 1);
  const barra = Math.max(Math.min((coluna - 10) / 2 - 1, 22), 3);
  const pularRotulo = coluna < 48 ? Math.ceil(48 / coluna) : 1;
  const atual = foco !== null ? meses[foco] : null;

  return (
    <div>
      <Legenda
        itens={[
          { cor: COR_ENTRADA, rotulo: "Faturamento" },
          { cor: COR_SAIDA, rotulo: "Despesas" },
        ]}
      />
      <div ref={ref} className="relative mt-4" onMouseLeave={() => setFoco(null)}>
        {largura > 0 && (
          <svg width={largura} height={altura} role="img" aria-label="Faturamento e despesas por mês">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} stroke={COR_GRADE} strokeWidth={t === 0 ? 1.5 : 1} />
                <text x={m.l - 10} y={y(t)} dy="0.32em" textAnchor="end" fontSize="13" fill={COR_EIXO}>
                  {reaisCurto(t)}
                </text>
              </g>
            ))}
            {meses.map((mes, i) => {
              const cx = m.l + coluna * i + coluna / 2;
              return (
                <g key={mes.mes} opacity={foco === null || foco === i ? 1 : 0.45}>
                  {foco === i && <rect x={cx - coluna / 2} y={m.t} width={coluna} height={h} fill="#ffffff" opacity={0.035} />}
                  <BarraVertical x={cx - barra - 1} topo={y(mes.entrada)} base={y(0)} largura={barra} cor={COR_ENTRADA} tracejada={mes.parcial} />
                  <BarraVertical x={cx + 1} topo={y(mes.saida)} base={y(0)} largura={barra} cor={COR_SAIDA} tracejada={mes.parcial} />
                  {i % pularRotulo === 0 && (
                    <text x={cx} y={altura - 8} textAnchor="middle" fontSize="13" fill={COR_EIXO}>
                      {rotuloMes(mes.mes)}
                      {mes.parcial ? "*" : ""}
                    </text>
                  )}
                  <rect
                    x={cx - coluna / 2}
                    y={m.t}
                    width={coluna}
                    height={h + m.b}
                    fill="transparent"
                    onMouseEnter={() => setFoco(i)}
                    onTouchStart={() => setFoco(i)}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {atual && foco !== null && (
          <Dica x={m.l + coluna * foco + coluna / 2} largura={largura}>
            <p className="font-bold">
              {rotuloMes(atual.mes, true)}
              {atual.parcial && <span className="font-normal text-apagado"> (parcial)</span>}
            </p>
            <LinhaDica cor={COR_ENTRADA} rotulo="Faturamento" valor={reais(atual.entrada)} />
            <LinhaDica cor={COR_SAIDA} rotulo="Despesas" valor={reais(atual.saida)} />
            <div className="mt-1.5 flex justify-between gap-4 border-t border-linha pt-1.5">
              <span className="text-apagado">{atual.entrada - atual.saida >= 0 ? "Lucro" : "Prejuízo"}</span>
              <span className="font-semibold tabular-nums">{reais(atual.entrada - atual.saida)}</span>
            </div>
          </Dica>
        )}
      </div>
      {meses.some((x) => x.parcial) && <p className="mt-2 text-xs text-apagado">* Mês ainda em andamento.</p>}
    </div>
  );
}

function LinhaDica({ cor, rotulo, valor }: { cor: string; rotulo: string; valor: string }) {
  return (
    <div className="mt-1 flex items-center justify-between gap-4">
      <span className="flex items-center gap-2 text-apagado">
        <span aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ background: cor }} />
        {rotulo}
      </span>
      <span className="font-semibold tabular-nums">{valor}</span>
    </div>
  );
}

/** Barra com a ponta de dados arredondada (4px) e a base reta no eixo. */
function BarraVertical({ x, topo, base, largura, cor, tracejada }: { x: number; topo: number; base: number; largura: number; cor: string; tracejada?: boolean }) {
  const alt = Math.max(base - topo, 0);
  if (alt <= 0) return null;
  const r = Math.min(4, largura / 2, alt);
  const d = `M${x},${base} V${topo + r} Q${x},${topo} ${x + r},${topo} H${x + largura - r} Q${x + largura},${topo} ${x + largura},${topo + r} V${base} Z`;
  return tracejada ? (
    <path d={d} fill={cor} fillOpacity={0.35} stroke={cor} strokeWidth={1.5} strokeDasharray="3 2" />
  ) : (
    <path d={d} fill={cor} />
  );
}

/** Resultado do mês (faturamento − despesas): barras para cima e para baixo a partir do zero. */
export function GraficoResultado({ meses }: { meses: Mes[] }) {
  const [ref, largura] = useLargura<HTMLDivElement>();
  const [foco, setFoco] = useState<number | null>(null);
  const altura = 200;
  const m = { t: 10, r: 8, b: 28, l: 64 };
  const w = Math.max(largura - m.l - m.r, 10);
  const h = altura - m.t - m.b;
  const vals = meses.map((x) => x.entrada - x.saida);
  const { lo, hi, ticks } = escala(Math.max(...vals, 0), Math.min(...vals, 0));
  const y = (v: number) => m.t + ((hi - v) / (hi - lo || 1)) * h;
  const coluna = w / Math.max(meses.length, 1);
  const barra = Math.max(Math.min(coluna - 8, 28), 3);
  const pularRotulo = coluna < 48 ? Math.ceil(48 / coluna) : 1;

  return (
    <div>
      <Legenda
        itens={[
          { cor: COR_LUCRO, rotulo: "Lucro" },
          { cor: COR_PREJUIZO, rotulo: "Prejuízo" },
        ]}
      />
      <div ref={ref} className="relative mt-4" onMouseLeave={() => setFoco(null)}>
        {largura > 0 && (
          <svg width={largura} height={altura} role="img" aria-label="Resultado de cada mês">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={m.l} x2={m.l + w} y1={y(t)} y2={y(t)} stroke={COR_GRADE} strokeWidth={t === 0 ? 1.5 : 1} />
                <text x={m.l - 10} y={y(t)} dy="0.32em" textAnchor="end" fontSize="13" fill={COR_EIXO}>
                  {reaisCurto(t)}
                </text>
              </g>
            ))}
            {meses.map((mes, i) => {
              const v = vals[i];
              const cx = m.l + coluna * i + coluna / 2;
              const topo = Math.min(y(v), y(0));
              const alt = Math.abs(y(v) - y(0));
              const r = Math.min(4, barra / 2, alt);
              const cor = v >= 0 ? COR_LUCRO : COR_PREJUIZO;
              const x0 = cx - barra / 2;
              const d =
                v >= 0
                  ? `M${x0},${y(0)} V${topo + r} Q${x0},${topo} ${x0 + r},${topo} H${x0 + barra - r} Q${x0 + barra},${topo} ${x0 + barra},${topo + r} V${y(0)} Z`
                  : `M${x0},${y(0)} V${topo + alt - r} Q${x0},${topo + alt} ${x0 + r},${topo + alt} H${x0 + barra - r} Q${x0 + barra},${topo + alt} ${x0 + barra},${topo + alt - r} V${y(0)} Z`;
              return (
                <g key={mes.mes} opacity={foco === null || foco === i ? 1 : 0.45}>
                  {alt > 0 &&
                    (mes.parcial ? (
                      <path d={d} fill={cor} fillOpacity={0.35} stroke={cor} strokeWidth={1.5} strokeDasharray="3 2" />
                    ) : (
                      <path d={d} fill={cor} />
                    ))}
                  {i % pularRotulo === 0 && (
                    <text x={cx} y={altura - 8} textAnchor="middle" fontSize="13" fill={COR_EIXO}>
                      {rotuloMes(mes.mes)}
                      {mes.parcial ? "*" : ""}
                    </text>
                  )}
                  <rect x={cx - coluna / 2} y={m.t} width={coluna} height={h + m.b} fill="transparent" onMouseEnter={() => setFoco(i)} onTouchStart={() => setFoco(i)} />
                </g>
              );
            })}
          </svg>
        )}
        {foco !== null && (
          <Dica x={m.l + coluna * foco + coluna / 2} largura={largura}>
            <p className="font-bold">{rotuloMes(meses[foco].mes, true)}</p>
            <p className="mt-1 flex justify-between gap-4">
              <span className="text-apagado">{vals[foco] >= 0 ? "Lucro" : "Prejuízo"}</span>
              <span className="font-semibold tabular-nums">{reais(Math.abs(vals[foco]))}</span>
            </p>
            <p className="mt-0.5 flex justify-between gap-4">
              <span className="text-apagado">Margem de lucro</span>
              <span className="font-semibold tabular-nums">
                {meses[foco].entrada ? `${((vals[foco] / meses[foco].entrada) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—"}
              </span>
            </p>
          </Dica>
        )}
      </div>
    </div>
  );
}

/** Barras horizontais de uma só cor, com o valor e a fatia ao lado. */
export function BarrasCategoria({ itens: todos, cor, limite = 6 }: { itens: { categoria: string; total: number }[]; cor: string; limite?: number }) {
  const itens =
    todos.length > limite
      ? [...todos.slice(0, limite - 1), { categoria: "Outras", total: todos.slice(limite - 1).reduce((s, i) => s + i.total, 0) }]
      : todos;
  const max = Math.max(...itens.map((i) => i.total), 1);
  const soma = itens.reduce((s, i) => s + i.total, 0) || 1;
  return (
    <ul className="flex flex-col gap-4">
      {itens.map((i) => (
        <li key={i.categoria}>
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="truncate">{i.categoria}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums">
              {reais(i.total)} <span className="font-normal text-apagado">· {Math.round((i.total / soma) * 100)}%</span>
            </span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-placa-2">
            <div className="h-full rounded-full" style={{ width: `${(i.total / max) * 100}%`, minWidth: 4, background: cor }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
