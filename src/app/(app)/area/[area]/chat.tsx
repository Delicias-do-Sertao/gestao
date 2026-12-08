"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Area } from "@/lib/areas";
import type { Evento } from "@/lib/ai/tools";

export interface Mensagem {
  role: "user" | "assistant";
  content: string;
  eventos?: Evento[];
}

export function Chat(props: {
  area: Area;
  nomeEspecialista: string;
  sugestoes: string[];
  conversationId: string | null;
  inicial: Mensagem[];
  somenteLeitura: boolean;
}) {
  const router = useRouter();
  const [mensagens, setMensagens] = useState<Mensagem[]>(props.inicial);
  const [conversationId, setConversationId] = useState(props.conversationId);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [mensagens.length, enviando]);

  async function enviar(conteudo: string) {
    const msg = conteudo.trim();
    if (!msg || enviando) return;
    setErro(null);
    setEnviando(true);
    setMensagens((m) => [...m, { role: "user", content: msg }]);
    setTexto("");
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ area: props.area, conversationId, mensagem: msg }),
      });
      const dados = await r.json();
      if (dados.conversationId && dados.conversationId !== conversationId) {
        setConversationId(dados.conversationId);
        window.history.replaceState(null, "", `/area/${props.area}?c=${dados.conversationId}`);
      }
      if (!r.ok) throw new Error(dados.erro ?? "Falha ao falar com o especialista.");
      setMensagens((m) => [...m, dados.mensagem]);
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao falar com o especialista.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-label={`Conversa com o ${props.nomeEspecialista}`} className="flex min-h-[70vh] min-w-0 flex-col">
      <div className="flex-1 overflow-y-auto px-5 py-6 lg:px-10">
        {mensagens.length === 0 ? (
          <div className="mx-auto max-w-2xl pt-6">
            <h2 className="text-xl font-bold">{props.nomeEspecialista}</h2>
            <p className="mt-2 text-apagado">
              Ele lê a memória da empresa antes de responder, separa fato de hipótese e pode salvar notas e propor ações no plano.
            </p>
            {!props.somenteLeitura && (
              <ul className="mt-6 flex flex-col gap-2">
                {props.sugestoes.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => enviar(s)} className="w-full rounded-md border border-linha bg-placa px-4 py-3 text-left hover:border-laranja/60">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <ol className="mx-auto flex max-w-3xl flex-col gap-6">
            {mensagens.map((m, i) => (
              <li key={i} className={m.role === "user" ? "self-end max-w-[85%]" : ""}>
                {m.role === "user" ? (
                  <div className="whitespace-pre-wrap rounded-lg bg-placa-2 px-4 py-3">{m.content}</div>
                ) : (
                  <div>
                    <p className="rotulo mb-2">{props.nomeEspecialista}</p>
                    {!!m.eventos?.length && (
                      <ul className="mb-3 flex flex-wrap gap-1.5" aria-label="O que o especialista fez">
                        {m.eventos.map((ev, j) => (
                          <li
                            key={j}
                            className={`rounded border px-2 py-0.5 text-xs ${
                              ev.tipo === "erro"
                                ? "border-alerta/40 text-alerta"
                                : ev.tipo === "salvou_nota" || ev.tipo === "registrou_acao"
                                  ? "border-cacto/40 text-cacto"
                                  : "border-linha text-apagado"
                            }`}
                          >
                            {ev.rotulo}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="prosa">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </li>
            ))}
            {enviando && (
              <li aria-live="polite" className="text-apagado">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-laranja" />
                  Lendo a memória e pensando…
                </span>
              </li>
            )}
          </ol>
        )}
        <div ref={fim} />
      </div>

      <div className="border-t border-linha bg-chao px-5 py-4 lg:px-10">
        {erro && (
          <p role="alert" className="mx-auto mb-3 max-w-3xl text-sm text-alerta">
            {erro}
          </p>
        )}
        {props.somenteLeitura ? (
          <p className="mx-auto max-w-3xl text-sm text-apagado">Esta conversa é de outra pessoa da equipe. Abra uma nova conversa para perguntar.</p>
        ) : (
          <form
            className="mx-auto flex max-w-3xl items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              enviar(texto);
            }}
          >
            <label htmlFor="pergunta" className="sr-only">
              Sua pergunta
            </label>
            <textarea
              id="pergunta"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar(texto);
                }
              }}
              rows={2}
              placeholder="Pergunte, conte uma novidade ou peça uma análise…"
              className="campo min-h-14 resize-y"
            />
            <button type="submit" disabled={enviando || !texto.trim()} className="botao-primario min-h-14">
              Enviar
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
