"use client";

import { useActionState, useEffect, useRef } from "react";
import { criarAcao } from "@/app/(app)/acoes/actions";
import { AREA_INFO, PRIORIDADES, ROTULO_PRIORIDADE, type Area } from "@/lib/areas";

export function NovaAcao({ areas, areaFixa }: { areas: Area[]; areaFixa?: Area }) {
  const [estado, acao, pendente] = useActionState(criarAcao, undefined);
  const form = useRef<HTMLFormElement>(null);
  const caixa = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (estado?.ok) {
      form.current?.reset();
      if (caixa.current) caixa.current.open = false;
    }
  }, [estado]);

  if (!areas.length) return null;
  return (
    <details ref={caixa} className="rounded-md border border-linha bg-placa">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-laranja">+ Nova ação</summary>
      <form ref={form} action={acao} className="grid gap-4 border-t border-linha p-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold md:col-span-2">
          Título
          <input name="titulo" required minLength={3} maxLength={200} className="campo" />
        </label>
        {areaFixa ? (
          <input type="hidden" name="area" value={areaFixa} />
        ) : (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Área
            <select name="area" className="campo">
              {areas.map((a) => (
                <option key={a} value={a}>
                  {AREA_INFO[a].nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Prioridade
          <select name="prioridade" defaultValue="media" className="campo">
            {PRIORIDADES.map((p) => (
              <option key={p} value={p}>
                {ROTULO_PRIORIDADE[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Prazo
          <input type="date" name="prazo" className="campo" />
        </label>
        {[
          ["diagnostico", "Diagnóstico: o que está acontecendo?"],
          ["recomendacao", "Recomendação: o que fazer?"],
          ["implementacao", "Implementação: como colocar em prática?"],
          ["indicador", "Indicador: como saber se funcionou?"],
        ].map(([nome, rotulo]) => (
          <label key={nome} className="flex flex-col gap-1.5 text-sm font-semibold">
            {rotulo}
            <textarea name={nome} rows={3} className="campo" />
          </label>
        ))}
        {estado?.erro && (
          <p role="alert" className="text-sm text-alerta md:col-span-2">
            {estado.erro}
          </p>
        )}
        <div className="md:col-span-2">
          <button type="submit" disabled={pendente} className="botao-primario">
            {pendente ? "Salvando…" : "Salvar ação"}
          </button>
        </div>
      </form>
    </details>
  );
}
