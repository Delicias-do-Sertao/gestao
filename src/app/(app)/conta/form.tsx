"use client";

import { useActionState } from "react";
import { trocarSenha } from "./actions";

export function TrocarSenha({ obrigatoria = false }: { obrigatoria?: boolean }) {
  const [estado, acao, pendente] = useActionState(trocarSenha, undefined);
  return (
    <form action={acao} className="flex flex-col gap-4">
      {!obrigatoria && <h2 className="text-lg font-bold">Trocar senha</h2>}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Nova senha (10+ caracteres)
        <input name="senha" type="password" minLength={10} required autoComplete="new-password" className="campo" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Repita a nova senha
        <input name="confirmacao" type="password" minLength={10} required autoComplete="new-password" className="campo" />
      </label>
      {estado?.erro && <p role="alert" className="text-sm text-alerta">{estado.erro}</p>}
      {estado?.ok && <p role="status" className="text-sm text-cacto">Senha alterada.</p>}
      <button type="submit" disabled={pendente} className="botao-primario self-start">
        {pendente ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
