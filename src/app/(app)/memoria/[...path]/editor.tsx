"use client";

import Link from "next/link";
import { useActionState } from "react";
import { excluirNota, salvarNota } from "../actions";

export function EditorNota({ nota }: { nota: { path: string; title: string; content: string; tags: string[]; fixada: boolean } }) {
  const [estado, acao, pendente] = useActionState(salvarNota, undefined);
  return (
    <div className="mt-3">
      <form action={acao} className="flex flex-col gap-4">
        <input type="hidden" name="path" value={nota.path} />
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Título
          <input name="title" defaultValue={nota.title} required className="campo text-xl font-bold" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Conteúdo (Markdown; use [[pasta/nota]] para ligar notas)
          <textarea name="content" defaultValue={nota.content} rows={24} className="campo font-mono text-[15px] leading-relaxed" />
        </label>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex min-w-64 flex-1 flex-col gap-1.5 text-sm font-semibold">
            Tags, separadas por vírgula
            <input name="tags" defaultValue={nota.tags.join(", ")} className="campo" />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="fixada" defaultChecked={nota.fixada} className="h-5 w-5" />
            Fixada (o especialista lê em toda conversa)
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pendente} className="botao-primario">
            {pendente ? "Salvando…" : "Salvar"}
          </button>
          <Link href={`/memoria/${nota.path}`} className="botao">
            Ver nota
          </Link>
          {estado?.ok && (
            <span role="status" className="text-sm text-cacto">
              Salvo. A versão anterior foi guardada.
            </span>
          )}
          {estado?.erro && (
            <span role="alert" className="text-sm text-alerta">
              {estado.erro}
            </span>
          )}
        </div>
      </form>
      <form action={excluirNota} className="mt-10 border-t border-linha pt-5">
        <input type="hidden" name="path" value={nota.path} />
        <button
          type="submit"
          className="text-sm font-semibold text-alerta underline-offset-4 hover:underline"
          onClick={(e) => {
            if (!window.confirm("Excluir esta nota? O histórico de versões também será apagado.")) e.preventDefault();
          }}
        >
          Excluir nota
        </button>
      </form>
    </div>
  );
}
