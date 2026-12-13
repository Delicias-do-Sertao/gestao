"use client";

import { useState } from "react";

export type MesFat = { nome: string; curto: string; valor: number; vendas: number; parcial: boolean; futuro: boolean };

const reais = (n: number) => "R$ " + Math.round(n).toLocaleString("pt-BR");

/** Escala redonda: teto múltiplo de 25 mil (ou de um passo menor para valores baixos). */
function escala(max: number) {
  const passos = [1000, 2500, 5000, 10000, 25000, 50000, 100000];
  const passo = passos.find((p) => max / p <= 5) ?? 250000;
  const teto = Math.max(passo, Math.ceil(max / passo) * passo);
  const marcas: number[] = [];
  for (let m = 0; m <= teto; m += passo) marcas.push(m);
  return { teto, marcas };
}

const rotuloEixo = (n: number) => (n === 0 ? "0" : n >= 1000 ? `${(n / 1000).toLocaleString("pt-BR")} mil` : String(n));

export function GraficoFaturamento({ meses, ano, inicial }: { meses: MesFat[]; ano: number; inicial: number }) {
  const [sel, setSel] = useState(inicial);
  const { teto, marcas } = escala(Math.max(...meses.map((m) => m.valor), 1));
  const atual = meses[sel];

  return (
    <section aria-label="Gráfico de faturamento por mês" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-extrabold">Faturamento por mês</h2>
        <p className="num" aria-live="polite">
          <span className="text-apagado">
            {atual.nome} de {ano}
            {atual.parcial ? " (em andamento)" : ""}:
          </span>{" "}
          <strong className="text-xl">{atual.futuro ? "—" : reais(atual.valor)}</strong>
          {!atual.futuro && atual.vendas > 0 && <span className="text-apagado"> · {atual.vendas.toLocaleString("pt-BR")} vendas</span>}
        </p>
      </div>

      <div className="relative h-[320px] pl-14">
        {marcas.map((m) => (
          <div key={m}>
            <div className="absolute left-14 right-0 border-t" style={{ bottom: `${(m / teto) * 100}%`, borderColor: m === 0 ? "#111111" : "#e5e5e5" }} />
            <span className="num absolute left-0 w-12 translate-y-1/2 text-right text-[13px] text-apagado" style={{ bottom: `${(m / teto) * 100}%` }}>
              {rotuloEixo(m)}
            </span>
          </div>
        ))}
        <div className="absolute inset-y-0 left-14 right-0 grid grid-cols-12 items-end gap-1.5">
          {meses.map((m, i) => {
            const ativo = i === sel;
            return (
              <button
                key={m.nome}
                type="button"
                onClick={() => setSel(i)}
                onMouseEnter={() => setSel(i)}
                onFocus={() => setSel(i)}
                aria-label={`${m.nome}: ${m.futuro ? "sem dados" : reais(m.valor)}${m.parcial ? ", mês em andamento" : ""}`}
                aria-pressed={ativo}
                className="flex h-full cursor-pointer items-end"
              >
                <span
                  className="block w-full transition-colors duration-100"
                  style={{
                    height: m.futuro ? 0 : `${(m.valor / teto) * 100}%`,
                    background: m.parcial ? "#ffffff" : ativo ? "#111111" : "#8c8c8c",
                    boxShadow: m.parcial ? `inset 0 0 0 2px ${ativo ? "#111111" : "#595959"}` : undefined,
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-12 gap-1.5 pl-14">
        {meses.map((m, i) => (
          <span key={m.nome} className={`text-center text-xs font-bold ${i === sel ? "text-forte" : "text-apagado"}`}>
            {m.curto}
          </span>
        ))}
      </div>
      <p className="text-sm text-apagado">Toque ou passe o mouse numa barra para ver o valor. Barra vazada: mês ainda em andamento.</p>
    </section>
  );
}
