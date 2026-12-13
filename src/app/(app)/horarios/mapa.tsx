"use client";

import { useState } from "react";
import { reaisCentavos } from "@/lib/financas";
import { DIAS_CURTOS, DIAS_SEMANA } from "@/lib/formato";

export type Celula = { dia: number; hora: number; media: number; vendas: number };

// Escala sequencial de um tom só (cinza claro → preto), no estilo preto e branco do painel.
const TONS = ["#f2f2f2", "#d9d9d9", "#b3b3b3", "#808080", "#4d4d4d", "#111111"];
const ORDEM = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo

/** "R$ 1,2 mil" ou "R$ 850": cabe na célula. */
function curto(n: number): string {
  if (n < 0.5) return "—";
  if (n >= 1000) return (n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil";
  return Math.round(n).toLocaleString("pt-BR");
}

export function MapaCalor({ celulas, horas }: { celulas: Celula[]; horas: number[] }) {
  const max = Math.max(...celulas.map((c) => c.media), 1);
  const tom = (v: number) => (v <= 0 ? 0 : Math.min(TONS.length - 1, Math.ceil((v / max) * (TONS.length - 1))));
  const pico = celulas.reduce((a, b) => (b.media > a.media ? b : a));
  const [sel, setSel] = useState<Celula>(pico);

  return (
    <div className="flex flex-col gap-3">
      <p className="num min-h-12 border-l-4 border-forte pl-3 text-base" aria-live="polite">
        <strong>
          {DIAS_SEMANA[sel.dia]}, {sel.hora}h às {sel.hora + 1}h:
        </strong>{" "}
        {sel.media > 0 ? `${reaisCentavos(sel.media)} em média, cerca de ${sel.vendas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} vendas` : "sem vendas"}
        {sel === pico ? <span className="text-apagado"> (a melhor hora da semana)</span> : null}
      </p>
      <div className="overflow-x-auto">
        <table className="num w-full min-w-[720px] table-fixed border-separate border-spacing-0.5 text-[13px]">
          <caption className="sr-only">Faturamento médio por dia da semana e hora, em reais</caption>
          <thead>
            <tr>
              <th scope="col" className="w-12 text-left font-semibold text-apagado">
                <span className="sr-only">Dia</span>
              </th>
              {horas.map((h) => (
                <th key={h} scope="col" className="pb-1 text-center font-semibold text-apagado">
                  {h}h
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ORDEM.map((d) => (
              <tr key={d}>
                <th scope="row" className="pr-2 text-left font-semibold">
                  {DIAS_CURTOS[d]}
                </th>
                {horas.map((h) => {
                  const c = celulas.find((x) => x.dia === d && x.hora === h)!;
                  const t = tom(c.media);
                  const ativo = sel.dia === d && sel.hora === h;
                  return (
                    <td key={h} className="p-0">
                      <button
                        type="button"
                        onMouseEnter={() => setSel(c)}
                        onFocus={() => setSel(c)}
                        onClick={() => setSel(c)}
                        aria-label={`${DIAS_SEMANA[d]}, ${h}h: ${c.media > 0 ? reaisCentavos(c.media) + " em média" : "sem vendas"}`}
                        className={`flex h-10 w-full cursor-default items-center justify-center rounded-[4px] ${ativo ? "outline outline-2 outline-offset-1 outline-alerta" : ""}`}
                        style={{ background: TONS[t], color: t >= 3 ? "#ffffff" : "#111111" }}
                      >
                        {curto(c.media)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2 text-sm text-apagado" aria-hidden>
        <span>Menos</span>
        {TONS.map((c) => (
          <span key={c} className="h-3 w-6 rounded-[2px] border border-linha" style={{ background: c }} />
        ))}
        <span>Mais</span>
        <span className="ml-3">Valores em reais por dia (média)</span>
      </div>
    </div>
  );
}
