"use client";

import { useActionState } from "react";
import { entrar, pedirNovaSenha } from "./actions";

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

export function EsqueciSenha() {
  const [estado, acao, pendente] = useActionState(pedirNovaSenha, undefined);
  return (
    <details className="mt-6 text-sm">
      <summary className="cursor-pointer font-semibold text-apagado hover:text-texto">Esqueci minha senha</summary>
      <form action={acao} className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 font-semibold">
          E-mail
          <input name="email" type="email" autoComplete="email" required className="campo" />
        </label>
        {estado?.ok && <p role="status" className="text-cacto">Se o e-mail estiver cadastrado, chega um link em alguns minutos.</p>}
        {estado?.erro && <p role="alert" className="text-alerta">{estado.erro}</p>}
        <button type="submit" disabled={pendente} className="botao-pequeno self-start">
          {pendente ? "Enviando…" : "Enviar link"}
        </button>
      </form>
    </details>
  );
}
