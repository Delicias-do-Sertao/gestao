"use client";

import { useState } from "react";

export type PontoMes = {
  nome: string;
  curto: string;
  receita: number | null;
  custo: number | null;
  merc: number | null;
  despesas: number | null;
  receitaAnt: number | null;
  custoAnt: number | null;
  incompleto: boolean;
};

const COR = { receita: "#B8400A", merc: "#2A1601", despesas: "#A9805A", eixo: "#6B4A2E", verde: "#08703F", vermelho: "#C62828" };
const reais = (n: number) => (n < 0 ? "−R$ " : "R$ ") + Math.abs(Math.round(n)).toLocaleString("pt-BR");
const mil = (n: number) => (n < 0 ? "−" : "+") + (Math.abs(n) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
const rotuloEixo = (n: number) => (n === 0 ? "0" : `${(n / 1000).toLocaleString("pt-BR")} mil`);
const pct = (n: number) => (n * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";

// Área do desenho (viewBox 1000 × 420).
const X0 = 76;
const X1 = 992;
const Y0 = 356;
const Y1 = 36;
const GRUPO = (X1 - X0) / 12;
const BARRA = 27;
const VAO = 4;
const meio = (i: number) => X0 + GRUPO * (i + 0.5);

function escala(max: number) {
  const passo = [10000, 20000, 25000, 40000, 50000, 100000].find((p) => max / p <= 5) ?? 250000;
  const teto = Math.max(passo, Math.ceil(max / passo) * passo);
  return { teto, marcas: Array.from({ length: teto / passo + 1 }, (_, i) => i * passo) };
}

function Numero({ rotulo, valor, cor, nota, marca }: { rotulo: string; valor: string; cor?: string; nota?: string; marca?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 border-l-[3px] border-[#2A1601] pl-3">
      <p className="larga flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.1em] text-[#6B4A2E]">
        {marca && <span className="inline-block size-3 shrink-0" style={{ background: marca }} />}
        {rotulo}
      </p>
      <p className="num truncate text-[26px] font-extrabold leading-tight sm:text-[30px]" style={{ color: cor }}>
        {valor}
      </p>
      {nota && <p className="num text-sm text-[#6B4A2E]">{nota}</p>}
    </div>
  );
}

export function GraficoReceitaCusto({ meses, ano, inicial }: { meses: PontoMes[]; ano: number; inicial: number }) {
  const [anterior, setAnterior] = useState(true);
  const [sel, setSel] = useState(inicial);
  const temAnterior = meses.some((m) => m.receitaAnt !== null);
  const mostraAnt = anterior && temAnterior;

  const max = Math.max(1, ...meses.flatMap((m) => [m.receita ?? 0, m.custo ?? 0, mostraAnt ? (m.receitaAnt ?? 0) : 0]));
  const { teto, marcas } = escala(max);
  const y = (v: number) => Y0 - ((Y0 - Y1) * Math.max(0, v)) / teto;

  const atual = meses[sel];
  const lucro = atual.receita !== null && atual.custo !== null ? atual.receita - atual.custo : null;
  const varAnt = atual.receita !== null && atual.receitaAnt ? (atual.receita - atual.receitaAnt) / atual.receitaAnt : null;

  return (
    <section aria-labelledby="grafico-rc" className="flex flex-col gap-5 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="grafico-rc" className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">
          Receita x Custo no ano
        </h2>
        {temAnterior && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-base text-[#6B4A2E]">
            <input type="checkbox" checked={anterior} onChange={(e) => setAnterior(e.target.checked)} className="size-4 accent-[#2A1601]" />
            Mostrar {ano - 1} ao fundo
          </label>
        )}
      </div>

      {/* Detalhe do mês escolhido, grande e legível. */}
      <div className="flex flex-col gap-3 bg-[#FFEED9] p-4" aria-live="polite">
        <p className="font-letreiro text-2xl uppercase leading-none">
          {atual.nome} de {ano}
          {atual.incompleto && <span className="ml-2 align-middle font-sans text-sm font-bold normal-case text-[#6B4A2E]">mês incompleto</span>}
        </p>
        {atual.receita === null ? (
          <p className="text-[#6B4A2E]">Sem dados neste mês.</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-4">
            <Numero
              rotulo="Receita"
              valor={reais(atual.receita)}
              marca={COR.receita}
              nota={varAnt === null ? undefined : `${varAnt >= 0 ? "+" : "−"}${pct(Math.abs(varAnt))} vs ${ano - 1}`}
            />
            <Numero
              rotulo="Mercadorias"
              valor={atual.merc ? reais(atual.merc) : "—"}
              marca={COR.merc}
              nota={atual.merc ? `${pct(atual.merc / atual.receita)} da receita` : "Não carregado"}
            />
            <Numero
              rotulo="Despesas"
              valor={atual.despesas ? reais(atual.despesas) : "—"}
              marca={COR.despesas}
              nota={atual.despesas ? `${pct(atual.despesas / atual.receita)} da receita` : "Nenhuma lançada"}
            />
            <Numero
              rotulo="Lucro"
              valor={lucro === null ? "—" : reais(lucro)}
              cor={lucro === null ? undefined : lucro < 0 ? COR.vermelho : COR.verde}
              nota={lucro === null ? undefined : `margem de ${pct(lucro / atual.receita)}`}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-base">
        <span className="flex items-center gap-2">
          <span className="inline-block size-4" style={{ background: COR.receita }} />
          Receita
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block size-4" style={{ background: COR.merc }} />
          Mercadorias
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block size-4" style={{ background: COR.despesas }} />
          Despesas
        </span>
        <span className="flex items-center gap-2">
          <b className="text-[15px]" style={{ color: COR.verde }}>
            +12 mil
          </b>
          Lucro do mês
        </span>
        {mostraAnt && (
          <span className="flex items-center gap-2 text-[#6B4A2E]">
            <span className="inline-block size-4 border-2 border-dashed border-[#B8400A] bg-[#B8400A]/15" />
            Receita de {ano - 1}
          </span>
        )}
      </div>

      <svg viewBox="0 0 1000 420" className="block h-auto w-full" role="img" aria-label={`Receita e custo por mês em ${ano}, em barras. Os valores estão na tabela abaixo.`}>
        {/* Mês escolhido em destaque. */}
        <rect x={X0 + GRUPO * sel + 2} y={8} width={GRUPO - 4} height={Y0 + 50 - 8} fill="#F7DDBE" />

        {marcas.map((m) => (
          <g key={m}>
            <line x1={X0} x2={X1} y1={y(m)} y2={y(m)} stroke="#2A1601" strokeOpacity={m === 0 ? 0.6 : 0.1} strokeWidth={m === 0 ? 2 : 1} />
            <text x={X0 - 10} y={y(m) + 5} textAnchor="end" fontSize={15} fill={COR.eixo}>
              {rotuloEixo(m)}
            </text>
          </g>
        ))}

        {meses.map((m, i) => {
          const cx = meio(i);
          const xr = cx - BARRA - VAO / 2;
          const xc = cx + VAO / 2;
          const parcial = m.incompleto ? 0.55 : 1;
          const l = m.receita !== null && m.custo !== null ? m.receita - m.custo : null;
          const topo = Math.min(m.receita !== null ? y(m.receita) : Y0, m.custo !== null ? y(m.custo) : Y0, mostraAnt && m.receitaAnt ? y(m.receitaAnt) : Y0);
          return (
            <g key={m.curto}>
              {mostraAnt && m.receitaAnt !== null && (
                <rect
                  x={xr - 3}
                  y={y(m.receitaAnt)}
                  width={BARRA + 6}
                  height={Y0 - y(m.receitaAnt)}
                  fill="#B8400A"
                  fillOpacity={0.12}
                  stroke="#B8400A"
                  strokeOpacity={0.7}
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
              )}
              {m.receita !== null && <rect x={xr} y={y(m.receita)} width={BARRA} height={Y0 - y(m.receita)} fill={COR.receita} fillOpacity={parcial} />}
              {m.merc ? <rect x={xc} y={y(m.merc)} width={BARRA} height={Y0 - y(m.merc)} fill={COR.merc} fillOpacity={parcial} /> : null}
              {m.despesas && m.merc !== null ? (
                <rect
                  x={xc}
                  y={y(m.merc + m.despesas)}
                  width={BARRA}
                  height={y(m.merc) - y(m.merc + m.despesas) - 2}
                  fill={COR.despesas}
                  fillOpacity={parcial}
                />
              ) : null}
              {l !== null && (
                <text x={cx} y={topo - 9} textAnchor="middle" fontSize={15} fontWeight={800} fill={l < 0 ? COR.vermelho : COR.verde}>
                  {mil(l)}
                </text>
              )}
              <text x={cx} y={Y0 + 24} textAnchor="middle" fontSize={16} fontWeight={i === sel ? 800 : 500} fill={i === sel ? "#2A1601" : COR.eixo}>
                {m.curto}
              </text>
              {m.incompleto && (
                <text x={cx} y={Y0 + 42} textAnchor="middle" fontSize={12} fill={COR.eixo}>
                  parcial
                </text>
              )}
            </g>
          );
        })}

        {/* Faixas de toque por mês, do tamanho da coluna inteira. */}
        {meses.map((m, i) => (
          <rect
            key={`alvo${i}`}
            x={X0 + GRUPO * i}
            y={0}
            width={GRUPO}
            height={Y0 + 50}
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
        Em cada mês, a barra laranja é a receita e a barra ao lado é o custo (mercadorias embaixo, despesas em cima). O número em verde é o lucro do mês.
        Passe o mouse ou toque num mês para ver os valores. Barra mais clara: mês incompleto.
      </p>
    </section>
  );
}
