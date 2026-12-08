"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { criarNota } from "./actions";

export function NovaNota({ pastas, padrao }: { pastas: { id: string; nome: string }[]; padrao?: string }) {
  const [estado, acao, pendente] = useActionState(criarNota, undefined);
  return (
    <details className="rounded-md border border-linha bg-placa">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-laranja">+ Nova nota</summary>
      <form action={acao} className="flex flex-wrap items-end gap-3 border-t border-linha p-4">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Pasta
          <select name="pasta" defaultValue={padrao && pastas.some((p) => p.id === padrao) ? padrao : pastas[0]?.id} className="campo w-auto">
            {pastas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-sm font-semibold">
          Título
          <input name="titulo" required minLength={2} className="campo" />
        </label>
        <button type="submit" disabled={pendente} className="botao-primario">
          Criar
        </button>
        {estado?.erro && (
          <p role="alert" className="w-full text-sm text-alerta">
            {estado.erro}
          </p>
        )}
      </form>
    </details>
  );
}

export function ImportarVault() {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    setMsg(null);
    try {
      const r = await fetch("/api/vault", { method: "POST", body: new FormData(e.currentTarget) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      setMsg(
        `${d.gravadas.length} nota(s) gravada(s).` +
          (d.recusadas.length ? ` ${d.recusadas.length} recusada(s) por falta de permissão: ${d.recusadas.join(", ")}.` : "") +
          (d.ignoradas.length ? ` ${d.ignoradas.length} ignorada(s) por estarem fora das pastas conhecidas.` : ""),
      );
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao importar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <details className="rounded-md border border-linha">
      <summary className="cursor-pointer list-none px-4 py-3 font-semibold text-apagado hover:text-texto">Enviar notas editadas no Obsidian</summary>
      <form onSubmit={enviar} className="flex flex-wrap items-end gap-3 border-t border-linha p-4">
        <p className="w-full text-sm text-apagado">
          Compacte a pasta do cofre em .zip e envie. Cada arquivo .md dentro de empresa/, decisoes/ ou das pastas das áreas cria ou substitui a nota com o mesmo caminho. A versão anterior fica guardada.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Arquivo .zip
          <input type="file" name="arquivo" accept=".zip" required className="text-sm" />
        </label>
        <button type="submit" disabled={enviando} className="botao-pequeno">
          {enviando ? "Enviando…" : "Enviar"}
        </button>
        {msg && (
          <p role="status" className="w-full text-sm">
            {msg}
          </p>
        )}
      </form>
    </details>
  );
}
