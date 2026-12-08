"use client";

import { useActionState, useState } from "react";
import { CATEGORIAS_ENTRADA, CATEGORIAS_SAIDA } from "@/lib/financas";
import { novoLancamento } from "./actions";

export function NovoLancamento({ hoje }: { hoje: string }) {
  const [estado, acao, pendente] = useActionState(novoLancamento, undefined);
  const [tipo, setTipo] = useState<"entrada" | "saida">("saida");
  const categorias = tipo === "entrada" ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA;
  return (
    <details className="rounded-md border border-linha bg-placa">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-laranja">+ Novo lançamento</summary>
      <form action={acao} className="grid gap-4 border-t border-linha p-4 sm:grid-cols-2 lg:grid-cols-[auto_10rem_10rem_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <fieldset className="flex flex-col gap-1.5 text-sm font-semibold">
          <legend className="mb-1.5">Tipo</legend>
          <div className="flex gap-1 rounded-md border border-linha p-1">
            {(["entrada", "saida"] as const).map((t) => (
              <label key={t} className={`cursor-pointer rounded px-3 py-1.5 ${tipo === t ? "bg-placa-2 text-texto" : "text-apagado"}`}>
                <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="sr-only" />
                {t === "entrada" ? "Entrada" : "Saída"}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Data
          <input type="date" name="data" defaultValue={hoje} required className="campo" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Valor (R$)
          <input name="valor" inputMode="decimal" placeholder="1.250,00" required className="campo tabular-nums" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Categoria
          <input name="categoria" list={`cats-${tipo}`} required className="campo" key={tipo} />
          <datalist id={`cats-${tipo}`}>
            {categorias.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Descrição
          <input name="descricao" maxLength={200} className="campo" />
        </label>
        <div className="flex flex-col gap-1">
          <button type="submit" disabled={pendente} className="botao-primario">
            {pendente ? "Salvando…" : "Lançar"}
          </button>
        </div>
        {estado?.erro && <p role="alert" className="text-sm text-alerta sm:col-span-2 lg:col-span-6">{estado.erro}</p>}
        {estado?.ok && <p role="status" className="text-sm text-cacto sm:col-span-2 lg:col-span-6">Lançamento salvo.</p>}
      </form>
    </details>
  );
}
