"use client";

import { useRouter } from "next/navigation";

/** Escolha do ano (troca a URL) e exportação da tabela mês a mês em CSV (abre no Excel). */
export function Controles({ anos, ano, linhas }: { anos: number[]; ano: number; linhas: (string | number | null)[][] }) {
  const router = useRouter();

  function exportar() {
    const celula = (v: string | number | null) =>
      v === null ? "" : typeof v === "number" ? v.toFixed(2).replace(".", ",") : /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    const csv = "﻿" + linhas.map((l) => l.map(celula).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `receita-x-custo-${ano}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex gap-2">
      <label htmlFor="ano" className="sr-only">
        Ano
      </label>
      <select
        id="ano"
        value={ano}
        onChange={(e) => router.push(`/?ano=${e.target.value}`)}
        className="num min-h-11 rounded-[4px] border-[3px] border-[#2A1601] bg-[#FFF7EC] px-4 text-base font-extrabold text-[#2A1601]"
      >
        {[...anos].reverse().map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={exportar}
        className="larga min-h-11 cursor-pointer bg-[#B8400A] px-5 text-sm font-extrabold tracking-[0.1em] text-[#FFEED9] hover:bg-[#963307]"
      >
        Exportar
      </button>
    </div>
  );
}
