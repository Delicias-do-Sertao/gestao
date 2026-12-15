"use client";

import { useActionState, useState } from "react";
import { adicionarCusto, type EstadoCusto } from "./actions";
import { MESES_CURTOS, NATUREZAS, ORDEM_NATUREZAS, dividir, lerCentavos, rotuloMesCurto, type Categoria } from "@/lib/custos";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const chave = (ano: number, i: number) => `${ano}-${String(i + 1).padStart(2, "0")}`;

export function NovoCusto({ categorias, anos, anoInicial }: { categorias: Categoria[]; anos: number[]; anoInicial: number }) {
  const [ano, setAno] = useState(anoInicial);
  const [meses, setMeses] = useState<Set<string>>(new Set());
  const [valor, setValor] = useState("");
  const [modo, setModo] = useState<"mes" | "total">("mes");

  const [estado, acao, pendente] = useActionState(async (prev: EstadoCusto, fd: FormData) => {
    const r = await adicionarCusto(prev, fd);
    if (r?.ok) {
      setMeses(new Set());
      setValor("");
    }
    return r;
  }, undefined);

  const alternar = (k: string) =>
    setMeses((atual) => {
      const novo = new Set(atual);
      if (novo.has(k)) novo.delete(k);
      else novo.add(k);
      return novo;
    });
  const doAno = Array.from({ length: 12 }, (_, i) => chave(ano, i));
  const todosDoAno = doAno.every((k) => meses.has(k));
  const marcarAno = () =>
    setMeses((atual) => {
      const novo = new Set(atual);
      for (const k of doAno) {
        if (todosDoAno) novo.delete(k);
        else novo.add(k);
      }
      return novo;
    });

  const ordenados = [...meses].sort();
  const centavos = lerCentavos(valor);
  const valores = centavos && ordenados.length ? dividir(centavos, ordenados.length, modo) : [];
  const total = valores.reduce((s, v) => s + v, 0);
  const lancaveis = categorias.filter((c) => !c.automatica && c.ativa);

  return (
    <form action={acao} className="flex flex-col gap-5 border-[3px] border-[#2A1601] bg-[#FFF7EC] p-5 sm:p-6">
      <h2 className="font-letreiro text-[32px] uppercase leading-none sm:text-[36px]">Adicionar custo</h2>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Categoria
          <select name="categoria" required defaultValue="" className="campo">
            <option value="" disabled>
              Escolha…
            </option>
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
          <input name="descricao" maxLength={200} placeholder="Ex.: aluguel da loja, conta de luz" className="campo" />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Valor (R$)
          <input
            name="valor"
            inputMode="decimal"
            required
            placeholder="0,00"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className="campo num"
          />
        </label>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">O valor é</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="modo" value="mes" checked={modo === "mes"} onChange={() => setModo("mes")} className="size-4" />
              Por mês (repete em cada mês)
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="modo" value="total" checked={modo === "total"} onChange={() => setModo("total")} className="size-4" />
              Total (divide entre os meses)
            </label>
          </div>
        </fieldset>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Meses</legend>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex border-[3px] border-forte" role="group" aria-label="Ano dos meses">
            {anos.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAno(a)}
                aria-pressed={a === ano}
                className={`num min-h-11 min-w-[72px] px-3 font-bold ${a === ano ? "bg-forte text-[#FFEED9]" : "bg-[#FFEED9] hover:bg-placa-2"}`}
              >
                {a}
              </button>
            ))}
          </div>
          <button type="button" onClick={marcarAno} className="botao-pequeno">
            {todosDoAno ? `Desmarcar ${ano}` : `Marcar ${ano} inteiro`}
          </button>
          {meses.size > 0 && (
            <button type="button" onClick={() => setMeses(new Set())} className="botao-pequeno">
              Limpar seleção
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {doAno.map((k, i) => {
            const marcado = meses.has(k);
            return (
              <label
                key={k}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border-2 text-sm font-semibold has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-forte has-[:focus-visible]:outline-solid ${marcado ? "border-forte bg-[#B8400A] text-[#FFEED9]" : "border-forte bg-[#FFEED9] hover:bg-placa-2"}`}
              >
                <input type="checkbox" checked={marcado} onChange={() => alternar(k)} className="sr-only" />
                {MESES_CURTOS[i]}
              </label>
            );
          })}
        </div>
        {ordenados.map((k) => (
          <input key={k} type="hidden" name="meses" value={k} />
        ))}
      </fieldset>

      <div className="flex flex-col gap-1 border-t border-linha pt-4 text-sm" aria-live="polite">
        {ordenados.length === 0 ? (
          <p className="text-apagado">Nenhum mês marcado. Dá para marcar meses de anos diferentes: troque o ano e continue marcando.</p>
        ) : (
          <>
            <p>
              <strong>{ordenados.length === 1 ? "1 mês" : `${ordenados.length} meses`}:</strong> {ordenados.map(rotuloMesCurto).join(", ")}
            </p>
            {valores.length > 0 && (
              <p className="num text-apagado">
                {modo === "mes" || new Set(valores).size === 1
                  ? `${BRL.format(valores[0] / 100)} em cada mês`
                  : `${BRL.format(valores[0] / 100)} a ${BRL.format(valores.at(-1)! / 100)} por mês`}
                {ordenados.length > 1 && ` · total ${BRL.format(total / 100)}`}
              </p>
            )}
          </>
        )}
        <p className="text-apagado">O custo entra no dia 1 de cada mês marcado.</p>
      </div>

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
        {pendente ? "Salvando…" : "Lançar custo"}
      </button>
    </form>
  );
}
