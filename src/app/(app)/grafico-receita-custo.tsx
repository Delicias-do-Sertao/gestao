"use client";

import { useState } from "react";

export type PontoMes = {
  nome: string;
  curto: string;
  receita: number | null;
  custo: number | null;
  receitaAnt: number | null;
  custoAnt: number | null;
  incompleto: boolean;
};

const COR = { receita: "#B8400A", custo: "#2A1601", lucro: "#FFB31E", eixo: "#6B4A2E" };
const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");
const rotuloEixo = (n: number) => (n === 0 ? "0" : `${(n / 1000).toLocaleString("pt-BR")} mil`);

// Área do desenho (viewBox 1000 × 380).
const X0 = 70;
const X1 = 900;
const Y0 = 340;
const Y1 = 20;
const x = (i: number) => X0 + ((X1 - X0) * i) / 11;

function escala(max: number) {
  const passo = [10000, 20000, 25000, 40000, 50000, 100000].find((p) => max / p <= 4) ?? 250000;
  const teto = Math.max(passo, Math.ceil(max / passo) * passo);
  return { teto, marcas: Array.from({ length: teto / passo + 1 }, (_, i) => i * passo) };
}

/** Pontos de uma série, só nos meses com valor. */
function linha(valores: (number | null)[], y: (v: number) => number) {
  return valores
    .map((v, i) => (v === null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
    .filter(Boolean)
    .map((p, i) => `${i ? "L" : "M"}${p}`)
    .join(" ");
}

export function GraficoReceitaCusto({ meses, ano, inicial }: { meses: PontoMes[]; ano: number; inicial: number }) {
  const [anterior, setAnterior] = useState(true);
  const [sel, setSel] = useState(inicial);
  const temAnterior = meses.some((m) => m.receitaAnt !== null);

  const max = Math.max(1, ...meses.flatMap((m) => [m.receita ?? 0, m.custo ?? 0, anterior ? (m.receitaAnt ?? 0) : 0, anterior ? (m.custoAnt ?? 0) : 0]));
  const { teto, marcas } = escala(max);
  const y = (v: number) => Y0 - ((Y0 - Y1) * v) / teto;

  // Área do lucro: receita indo, custo voltando, só nos meses que têm os dois.
  const ambos = meses.map((m, i) => ({ m, i })).filter((o) => o.m.receita !== null && o.m.custo !== null);
  const area = ambos.length
    ? "M" +
      ambos.map((o) => `${x(o.i).toFixed(1)},${y(o.m.receita!).toFixed(1)}`).join(" L") +
      " L" +
      [...ambos]
        .reverse()
        .map((o) => `${x(o.i).toFixed(1)},${y(o.m.custo!).toFixed(1)}`)
        .join(" L") +
      " Z"
    : "";
  const ultimoR = meses.map((m, i) => ({ m, i })).filter((o) => o.m.receita !== null).at(-1);
  const ultimoC = meses.map((m, i) => ({ m, i })).filter((o) => o.m.custo !== null).at(-1);
  // Rótulos no fim das linhas, afastados se ficarem perto demais.
  let yR = ultimoR ? y(ultimoR.m.receita!) : 0;
  let yC = ultimoC ? y(ultimoC.m.custo!) : 0;
  if (ultimoR && ultimoC && Math.abs(yR - yC) < 22) {
    const meio = (yR + yC) / 2;
    yR = meio - 11;
    yC = meio + 11;
  }

  const atual = meses[sel];
  const lucro = atual.receita !== null && atual.custo !== null ? atual.receita - atual.custo : null;

  return (
    <section
      aria-label="Receita e custo por mês"
      className="flex flex-col gap-4 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">Receita x Custo no ano</h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base">
          <span className="flex items-center gap-2">
            <span className="inline-block h-1 w-7" style={{ background: COR.receita }} />
            Receita {ano}
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-1 w-7" style={{ background: COR.custo }} />
            Custo {ano}
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-3 w-7" style={{ background: COR.lucro, opacity: 0.5 }} />
            Lucro (espaço entre as linhas)
          </span>
          {temAnterior && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[#6B4A2E]">
              <input type="checkbox" checked={anterior} onChange={(e) => setAnterior(e.target.checked)} className="size-4 accent-[#2A1601]" />
              {ano - 1} ao fundo
            </label>
          )}
        </div>
      </div>

      <p className="num min-h-7 text-base" aria-live="polite">
        <strong>
          {atual.nome} de {ano}
          {atual.incompleto ? " (incompleto)" : ""}:
        </strong>{" "}
        {atual.receita === null ? (
          <span className="text-[#6B4A2E]">sem dados</span>
        ) : (
          <>
            receita {reais(atual.receita)} · custo {atual.custo === null ? "—" : reais(atual.custo)}
            {lucro !== null && (
              <>
                {" "}
                · lucro <strong className={lucro < 0 ? "text-[#C62828]" : "text-[#08703F]"}>{reais(lucro)}</strong>
              </>
            )}
          </>
        )}
      </p>

      <svg viewBox="0 0 1000 380" className="block h-auto w-full" role="img" aria-label={`Receita e custo por mês em ${ano}. Os valores estão na tabela abaixo.`}>
        {marcas.map((m) => (
          <g key={m}>
            <line x1={X0} x2={X1} y1={y(m)} y2={y(m)} stroke="#2A1601" strokeOpacity={0.12} />
            <text x={X0 - 12} y={y(m) + 5} textAnchor="end" fontSize={15} fill={COR.eixo}>
              {rotuloEixo(m)}
            </text>
          </g>
        ))}
        {meses.map((m, i) => (
          <text key={m.curto} x={x(i)} y={368} textAnchor="middle" fontSize={15} fill={COR.eixo} fontWeight={i === sel ? 800 : 400}>
            {m.curto}
          </text>
        ))}

        {anterior && temAnterior && (
          <g>
            <path d={linha(meses.map((m) => m.receitaAnt), y)} fill="none" stroke={COR.receita} strokeOpacity={0.28} strokeWidth={3} />
            <path d={linha(meses.map((m) => m.custoAnt), y)} fill="none" stroke={COR.custo} strokeOpacity={0.22} strokeWidth={3} />
          </g>
        )}

        {area && <path d={area} fill={COR.lucro} fillOpacity={0.35} />}
        <line x1={x(sel)} x2={x(sel)} y1={Y1} y2={Y0} stroke="#2A1601" strokeOpacity={0.25} strokeDasharray="4 4" />
        <path d={linha(meses.map((m) => m.custo), y)} fill="none" stroke={COR.custo} strokeWidth={4} strokeLinejoin="round" />
        <path d={linha(meses.map((m) => m.receita), y)} fill="none" stroke={COR.receita} strokeWidth={4} strokeLinejoin="round" />

        {meses.map((m, i) =>
          (["custo", "receita"] as const).map((k) =>
            m[k] === null ? null : (
              <circle
                key={`${k}${i}`}
                cx={x(i)}
                cy={y(m[k]!)}
                r={i === sel ? 7 : 5}
                fill={m.incompleto ? "#FFF7EC" : COR[k]}
                stroke={COR[k]}
                strokeWidth={m.incompleto ? 3 : 0}
              />
            ),
          ),
        )}

        {ultimoR && (
          <text x={x(ultimoR.i) + 14} y={yR + 5} fontSize={16} fontWeight={800} fill={COR.receita}>
            Receita
          </text>
        )}
        {ultimoC && (
          <text x={x(ultimoC.i) + 14} y={yC + 5} fontSize={16} fontWeight={800} fill={COR.custo}>
            Custo
          </text>
        )}

        {/* Faixas de toque por mês, maiores que os pontos. */}
        {meses.map((m, i) => (
          <rect
            key={`alvo${i}`}
            x={x(i) - (X1 - X0) / 22}
            y={Y1}
            width={(X1 - X0) / 11}
            height={Y0 - Y1 + 30}
            fill="transparent"
            className="cursor-pointer outline-none"
            tabIndex={0}
            role="button"
            aria-label={`${m.nome}: ${m.receita === null ? "sem dados" : `receita ${reais(m.receita)}, custo ${m.custo === null ? "sem dado" : reais(m.custo)}`}`}
            onMouseEnter={() => setSel(i)}
            onFocus={() => setSel(i)}
            onClick={() => setSel(i)}
          />
        ))}
      </svg>
      <p className="text-sm text-[#6B4A2E]">
        Passe o mouse ou toque num mês para ver os valores. Ponto vazado: mês incompleto.
      </p>
    </section>
  );
}
