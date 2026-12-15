"use client";

import { useActionState, useState } from "react";
import { editarCusto } from "./actions";
import { NATUREZAS, ORDEM_NATUREZAS, rotuloMesCurto, type Categoria } from "@/lib/custos";

type Linha = { id: string; data: string; valor: number };
const real = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Edição de um lançamento manual (todos os meses do grupo juntos). */
export function EditarCusto({ linhas, categoria, descricao, categorias }: { linhas: Linha[]; categoria: string; descricao: string; categorias: Categoria[] }) {
  const [estado, acao, pendente] = useActionState(editarCusto, undefined);
  const [valores, setValores] = useState(() => Object.fromEntries(linhas.map((l) => [l.id, real(l.valor)])));
  const [todos, setTodos] = useState("");
  const lancaveis = categorias.filter((c) => (!c.automatica && c.ativa) || c.nome === categoria);
  const chave = linhas.map((l) => l.id).join();

  return (
    <form action={acao} className="mt-3 flex w-full flex-col gap-4 border-t-2 border-[#2A1601] pt-4" key={chave}>
      {linhas.map((l) => (
        <input key={l.id} type="hidden" name="ids" value={l.id} />
      ))}
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Categoria
          <select name="categoria" defaultValue={categoria} className="campo">
            {ORDEM_NATUREZAS.map((n) => {
              const doGrupo = lancaveis.filter((c) => c.natureza === n);
              if (!doGrupo.length) return null;
              return (
                <optgroup key={n} label={NATUREZAS[n].rotulo}>
                  {doGrupo.map((c) => (
                    <option key={c.nome} value={c.nome}>
                      {c.nome}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Descrição <span className="font-normal text-apagado">(opcional)</span>
          <input name="descricao" maxLength={200} defaultValue={descricao} className="campo" />
        </label>
      </div>

      {linhas.length > 1 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Mesmo valor em todos os meses (R$)
            <input value={todos} onChange={(e) => setTodos(e.target.value)} inputMode="decimal" placeholder="0,00" className="campo num w-44" />
          </label>
          <button
            type="button"
            className="botao-pequeno min-h-11"
            disabled={!todos.trim()}
            onClick={() => setValores(Object.fromEntries(linhas.map((l) => [l.id, todos.trim()])))}
          >
            Aplicar a todos
          </button>
        </div>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Valor de cada mês (R$)</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {linhas.map((l) => (
            <div key={l.id} className="flex items-center gap-2 border-2 border-[#EBC58F] bg-[#FFEED9] p-2">
              <label htmlFor={`v${l.id}`} className="num w-14 shrink-0 text-sm font-bold">
                {rotuloMesCurto(l.data.slice(0, 7))}
              </label>
              <input
                id={`v${l.id}`}
                name={`valor_${l.id}`}
                inputMode="decimal"
                value={valores[l.id]}
                onChange={(e) => setValores((v) => ({ ...v, [l.id]: e.target.value }))}
                className="campo num"
              />
              {linhas.length > 1 && (
                <label className="flex min-h-11 shrink-0 items-center gap-1.5 text-sm" title="Tirar este mês do lançamento">
                  <input type="checkbox" name="remover" value={l.id} className="size-4" />
                  tirar
                </label>
              )}
            </div>
          ))}
        </div>
      </fieldset>

      {estado?.erro && (
        <p role="alert" className="text-sm font-semibold text-alerta">
          {estado.erro}
        </p>
      )}
      {estado?.ok && (
        <p role="status" className="text-sm font-semibold">
          {estado.ok}
        </p>
      )}
      <button type="submit" disabled={pendente} className="botao-primario self-start">
        {pendente ? "Salvando…" : "Salvar alterações"}
      </button>
    </form>
  );
}
