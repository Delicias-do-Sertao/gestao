"use client";

import { useActionState } from "react";
import { entrar } from "./actions";

export function FormLogin() {
  const [estado, acao, pendente] = useActionState(entrar, undefined);
  return (
    <form action={acao} className="mt-8 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        E-mail
        <input name="email" type="email" autoComplete="email" required className="campo" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Senha
        <input name="senha" type="password" autoComplete="current-password" required className="campo" />
      </label>
      {estado?.erro && (
        <p role="alert" className="text-sm text-alerta">
          {estado.erro}
        </p>
      )}
      <button type="submit" disabled={pendente} className="botao-primario mt-2">
        {pendente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
