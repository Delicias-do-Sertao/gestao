import { generateText, isStepCount, tool, type ModelMessage } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AREAS, PRIORIDADES, type Area } from "@/lib/areas";
import { systemPrompt } from "./prompts";
import { executarFerramenta, type Evento } from "./tools";

const MAX_PASSOS = 8;
const HISTORICO = 20;

/**
 * Modelo usado pelos especialistas, via Vercel AI Gateway.
 * Na Vercel a autenticação é automática (token OIDC do projeto): não há chave para guardar.
 * Troque pela variável AI_MODEL, por exemplo "anthropic/claude-sonnet-5.5" quando houver créditos pagos.
 */
export const MODELO_PADRAO = "google/gemini-3.1-flash-lite";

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
  const { supabase, area } = params;
  const eventos: Evento[] = [];

  const [contexto, { data: historico }] = await Promise.all([
    montarContexto(supabase, area),
    supabase.from("messages").select("role, content").eq("conversation_id", params.conversationId).order("id", { ascending: false }).limit(HISTORICO),
  ]);

  // Junta mensagens seguidas do mesmo papel (acontece se uma resposta anterior falhou) e começa pelo usuário.
  const mensagens: ModelMessage[] = [];
  for (const m of (historico ?? []).reverse()) {
    const ultima = mensagens[mensagens.length - 1];
    if (ultima && ultima.role === m.role && typeof ultima.content === "string") ultima.content = `${ultima.content}\n\n${m.content}`;
    else mensagens.push({ role: m.role as "user" | "assistant", content: m.content });
  }
  while (mensagens.length && mensagens[0].role !== "user") mensagens.shift();

  const rodar = async (nome: string, input: Record<string, unknown>) => {
    const { resultado, evento } = await executarFerramenta(nome, input, params);
    eventos.push(evento);
    return resultado;
  };

  const tools = {
    buscar_notas: tool({
      description: "Busca na memória da empresa (notas em Markdown) por palavras. Use antes de responder sobre qualquer fato da loja.",
      inputSchema: z.object({ termo: z.string().describe("Palavras a procurar, ex.: 'instagram', 'fornecedor queijo'.") }),
      execute: (i) => rodar("buscar_notas", i),
    }),
    ler_nota: tool({
      description: "Lê o conteúdo completo de uma nota pelo caminho, ex.: 'comercial/_contexto.md'.",
      inputSchema: z.object({ caminho: z.string() }),
      execute: (i) => rodar("ler_nota", i),
    }),
    salvar_nota: tool({
      description:
        "Cria ou substitui uma nota. Caminho em minúsculas, sem espaços, terminando em .md, dentro da pasta da sua área ou em decisoes/. Para atualizar, leia antes e envie o conteúdo completo preservando o que existia.",
      inputSchema: z.object({
        caminho: z.string().describe("Ex.: 'comercial/clientes-fieis.md' ou 'decisoes/2026-12-08.md'."),
        titulo: z.string(),
        conteudo: z.string().describe("Markdown completo. Use [[caminho/sem-extensao]] para ligar notas."),
        tags: z.array(z.string()).optional(),
      }),
      execute: (i) => rodar("salvar_nota", i),
    }),
    listar_acoes: tool({
      description: "Lista as ações do plano de ação de uma área (ou de todas), com status e prioridade.",
      inputSchema: z.object({
        area: z.enum([...AREAS, "todas"]),
        apenas_abertas: z.boolean().optional().describe("Se verdadeiro, omite concluídas e descartadas."),
      }),
      execute: (i) => rodar("listar_acoes", i),
    }),
    registrar_acao: tool({
      description: "Registra uma ação no plano de ação da sua área como 'proposta', para ser aprovada pela gestão. Use quando o usuário pedir ou concordar.",
      inputSchema: z.object({
        titulo: z.string(),
        recomendacao: z.string(),
        prioridade: z.enum(PRIORIDADES),
        diagnostico: z.string().optional(),
        impacto: z.string().optional(),
        justificativa: z.string().optional(),
        implementacao: z.string().optional(),
        indicador: z.string().optional(),
      }),
      execute: (i) => rodar("registrar_acao", i),
    }),
    ver_indicadores: tool({
      description: "Mostra os KPIs de uma área (ou de todas) com meta e os últimos valores registrados.",
      inputSchema: z.object({ area: z.enum([...AREAS, "todas"]) }),
      execute: (i) => rodar("ver_indicadores", i),
    }),
  };

  const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full" });
  const resultado = await generateText({
    model: process.env.AI_MODEL || MODELO_PADRAO,
    instructions: systemPrompt(area, contexto, hoje),
    messages: mensagens,
    tools,
    stopWhen: isStepCount(MAX_PASSOS),
    maxOutputTokens: 4096,
  });

  const texto = resultado.text.trim() || [...resultado.steps].reverse().find((s) => s.text.trim())?.text.trim() || "";
  return { texto: texto || "Não consegui concluir a resposta. Tente reformular a pergunta.", eventos };
}
