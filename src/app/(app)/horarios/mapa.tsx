"use client";

import { useState } from "react";

/** Uma célula: faturamento e vendas médios naquela hora, num dia com venda daquele dia da semana. */
export type Celula = { dia: number; hora: number; media: number; vendas: number };

// Rampa do design: do creme ao marrom. Zero fica na cor do fundo.
const RAMPA = ["#FFF7EC", "#F7DDBE", "#EBC58F", "#FFB31E", "#B8400A", "#2A1601"];
const LIMITES = [0.16, 0.32, 0.565, 0.77];
function cor(v: number, max: number) {
  if (v <= 0 || max <= 0) return { fundo: RAMPA[0], texto: "#2A1601" };
  const t = v / max;
  const i = 1 + LIMITES.filter((l) => t >= l).length;
  return { fundo: RAMPA[i], texto: i >= 4 ? "#FFEED9" : "#2A1601" };
}

const NOMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const vendas = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function MapaCalor({ celulas, horas }: { celulas: Celula[]; horas: number[] }) {
  const max = Math.max(0, ...celulas.map((c) => c.media));
  const melhor = celulas.reduce<Celula | null>((a, c) => (!a || c.media > a.media ? c : a), null);
  const [sel, setSel] = useState<Celula | null>(null);
  const mostra = sel ?? melhor;
  const achar = (d: number, h: number) => celulas.find((c) => c.dia === d && c.hora === h);

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 bg-[#2A1601] px-[18px] py-3.5 text-[#FFEED9]" aria-live="polite">
        <span className="larga text-[13px] font-extrabold tracking-[0.12em] text-[#FFB31E]">
          {sel ? "Hora escolhida" : "Melhor hora da semana"}
        </span>
        {mostra && (
          <span className="num">
            <b>
              {NOMES[mostra.dia]}, {mostra.hora}h às {mostra.hora + 1}h:
            </b>{" "}
            {mostra.media > 0 ? `${reais(mostra.media)} em média, cerca de ${vendas(mostra.vendas)} vendas` : "sem vendas"}
          </span>
        )}
      </div>

      <div className="overflow-x-auto" onMouseLeave={() => setSel(null)}>
        <table className="num w-full min-w-[820px] border-separate border-spacing-0 text-base">
          <thead>
            <tr>
              <th scope="col" className="w-[6%]">
                <span className="sr-only">Dia</span>
              </th>
              {horas.map((h) => (
                <th key={h} scope="col" className="larga pb-2 text-center text-[13px] font-extrabold tracking-[0.08em] text-[#6B4A2E]">
                  {h}h
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ORDEM.map((d) => (
              <tr key={d}>
                <th scope="row" className="py-[3px] pr-3 text-left text-base font-extrabold">
                  {CURTOS[d]}
                </th>
                {horas.map((h) => {
                  const c = achar(d, h) ?? { dia: d, hora: h, media: 0, vendas: 0 };
                  const { fundo, texto } = cor(c.media, max);
                  const ativo = sel?.dia === d && sel?.hora === h;
                  return (
                    <td key={h} className="p-[3px]">
                      <button
                        type="button"
                        onMouseEnter={() => setSel(c)}
                        onFocus={() => setSel(c)}
                        onBlur={() => setSel(null)}
                        aria-label={`${NOMES[d]}, ${h}h: ${c.media > 0 ? `${reais(c.media)} em média` : "sem vendas"}`}
                        className={`flex h-12 w-full cursor-default items-center justify-center font-medium ${ativo ? "outline-[3px] outline-offset-1 outline-[#2A1601] outline-solid" : ""}`}
                        style={{ background: fundo, color: texto }}
                      >
                        {c.media > 0 ? Math.round(c.media).toLocaleString("pt-BR") : ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-[#6B4A2E]">
        <div className="flex items-center gap-1">
          <span className="mr-1.5">Menos</span>
          {RAMPA.map((c) => (
            <span key={c} className="inline-block h-4 w-7 border border-[#EBC58F]" style={{ background: c }} />
          ))}
          <span className="ml-1.5">Mais</span>
        </div>
        <span>Valores em reais por dia (média). Passe o mouse numa hora para ver o detalhe.</span>
      </div>
    </>
  );
}
