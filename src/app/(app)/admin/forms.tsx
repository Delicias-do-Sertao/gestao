"use client";

import { useActionState } from "react";
import { AREAS, AREA_INFO } from "@/lib/areas";
import { atualizarUsuario, convidarUsuario } from "./actions";

type Usuario = { id: string; nome: string; email: string; papel: string; ativo: boolean; financas: string };

export function LinhaUsuario({ usuario, acessos, eu }: { usuario: Usuario; acessos: Record<string, string>; eu: boolean }) {
  const [estado, acao, pendente] = useActionState(atualizarUsuario, undefined);
  const admin = usuario.papel === "admin";
  return (
    <li className="rounded-md border border-linha bg-placa">
      <form action={acao} className="grid gap-4 p-4 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] lg:items-end">
        <input type="hidden" name="id" value={usuario.id} />
        <div className="min-w-0">
          <p className="truncate font-bold">
            {usuario.nome} {eu && <span className="text-sm font-normal text-apagado">(você)</span>}
          </p>
          <p className="truncate text-sm text-apagado">{usuario.email}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-apagado">
              Papel
              <select name="papel" defaultValue={usuario.papel} className="campo min-h-10 w-auto">
                <option value="admin">Administrador</option>
                <option value="gestor">Gestor</option>
                <option value="colaborador">Colaborador</option>
              </select>
            </label>
            <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="ativo" defaultChecked={usuario.ativo} className="h-5 w-5" />
              Ativo
            </label>
          </div>
        </div>
        <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <legend className="sr-only">Acesso por área</legend>
          {AREAS.map((a) => (
            <label key={a} className="flex flex-col gap-1 text-xs font-semibold text-apagado">
              {AREA_INFO[a].nome}
              <select name={`acesso_${a}`} defaultValue={admin ? "edicao" : (acessos[a] ?? "nenhum")} className="campo min-h-10" disabled={admin}>
                <option value="nenhum">Sem acesso</option>
                <option value="leitura">Leitura</option>
                <option value="edicao">Edição</option>
              </select>
              {admin && <input type="hidden" name={`acesso_${a}`} value="edicao" />}
            </label>
          ))}
          <label className="flex flex-col gap-1 text-xs font-semibold text-apagado">
            Finanças
            <select name="financas" defaultValue={admin ? "edicao" : usuario.financas} className="campo min-h-10" disabled={admin}>
              <option value="nenhum">Sem acesso</option>
              <option value="leitura">Ver dashboard</option>
              <option value="edicao">Lançar e editar</option>
            </select>
            {admin && <input type="hidden" name="financas" value="edicao" />}
          </label>
        </fieldset>
        <div className="flex flex-col items-start gap-2">
          <button type="submit" disabled={pendente} className="botao-pequeno min-h-10">
            {pendente ? "Salvando…" : "Salvar"}
          </button>
          {estado?.ok && <span className="text-xs text-cacto">Salvo</span>}
          {estado?.erro && (
            <span role="alert" className="max-w-48 text-xs text-alerta">
              {estado.erro}
            </span>
          )}
        </div>
      </form>
    </li>
  );
}

export function Convidar() {
  const [estado, acao, pendente] = useActionState(convidarUsuario, undefined);
  return (
    <details className="rounded-md border border-linha bg-placa">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-laranja">+ Adicionar pessoa</summary>
      <form action={acao} className="grid gap-4 border-t border-linha p-4 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Nome
          <input name="nome" required className="campo" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          E-mail
          <input name="email" type="email" required className="campo" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Senha temporária (10+ caracteres)
          <input name="senha" type="text" minLength={10} required autoComplete="off" className="campo" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Papel
          <select name="papel" defaultValue="colaborador" className="campo">
            <option value="colaborador">Colaborador</option>
            <option value="gestor">Gestor</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button type="submit" disabled={pendente} className="botao-primario">
            {pendente ? "Criando…" : "Criar acesso"}
          </button>
          {estado?.ok && (
            <span role="status" className="text-sm text-cacto">
              {estado.ok}
            </span>
          )}
          {estado?.erro && (
            <span role="alert" className="text-sm text-alerta">
              {estado.erro}
            </span>
          )}
        </div>
      </form>
    </details>
  );
}
