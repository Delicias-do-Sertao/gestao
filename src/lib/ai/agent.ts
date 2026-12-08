import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Area } from "@/lib/areas";
import { systemPrompt } from "./prompts";
import { TOOLS, executarFerramenta, type Evento } from "./tools";

const MAX_PASSOS = 8;
const HISTORICO = 20;

async function montarContexto(supabase: SupabaseClient, area: Area): Promise<string> {
  // Notas fixadas: contexto da empresa + contexto da área (o estratégico recebe o de todas).
  let fixadas = supabase.from("notes").select("path, title, content").eq("fixada", true).order("path");
  if (area !== "estrategico") fixadas = fixadas.or(`area.is.null,area.eq.${area}`);
  const [{ data: notas }, { data: indice }] = await Promise.all([
    fixadas,
    supabase.from("notes").select("path, title, updated_at").order("path").limit(300),
  ]);

  const blocos = (notas ?? []).map((n) => `--- ${n.path} ---\n${n.content.trim()}`);
  const lista = (indice ?? []).map((n) => `- ${n.path} — ${n.title} (atualizada ${String(n.updated_at).slice(0, 10)})`);
  return `${blocos.join("\n\n")}\n\nÍndice de todas as notas que você pode ler (use ler_nota):\n${lista.join("\n")}`;
}

export interface RespostaAgente {
  texto: string;
  eventos: Evento[];
}

export async function conversar(params: {
  supabase: SupabaseClient;
  area: Area;
  userId: string;
  conversationId: string;
}): Promise<RespostaAgente> {
  const { supabase, area, userId, conversationId } = params;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY não configurada. Veja o README.");
  const client = new Anthropic({ apiKey });
  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

  const [contexto, { data: historico }] = await Promise.all([
    montarContexto(supabase, area),
    supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("id", { ascending: false })
      .limit(HISTORICO),
  ]);

  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full" });
  // Junta mensagens seguidas do mesmo papel (acontece se uma resposta anterior falhou).
  const mensagens: Anthropic.MessageParam[] = [];
  for (const m of (historico ?? []).reverse()) {
    const ultima = mensagens[mensagens.length - 1];
    if (ultima && ultima.role === m.role) ultima.content = `${ultima.content}\n\n${m.content}`;
    else mensagens.push({ role: m.role as "user" | "assistant", content: m.content });
  }
  // A API exige que a conversa comece pelo usuário.
  while (mensagens.length && mensagens[0].role !== "user") mensagens.shift();

  const eventos: Evento[] = [];
  const textos: string[] = [];

  for (let passo = 0; passo < MAX_PASSOS; passo++) {
    const resp = await client.messages.create({
      model,
      max_tokens: 4096,
      system: [{ type: "text", text: systemPrompt(area, contexto, hoje), cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages: mensagens,
    });

    const texto = resp.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (texto) textos.push(texto);

    if (resp.stop_reason !== "tool_use") break;

    const usos = resp.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    mensagens.push({ role: "assistant", content: resp.content });
    const resultados: Anthropic.ToolResultBlockParam[] = [];
    for (const uso of usos) {
      const { resultado, evento } = await executarFerramenta(uso.name, uso.input as Record<string, unknown>, {
        supabase,
        area,
        userId,
        conversationId,
      });
      eventos.push(evento);
      resultados.push({ type: "tool_result", tool_use_id: uso.id, content: resultado });
    }
    mensagens.push({ role: "user", content: resultados });
  }

  const final = textos.length ? textos[textos.length - 1] : "Não consegui concluir a resposta. Tente reformular a pergunta.";
  return { texto: final, eventos };
}
