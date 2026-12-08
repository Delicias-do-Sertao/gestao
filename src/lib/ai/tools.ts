import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AREAS, PRIORIDADES, type Area, isArea } from "@/lib/areas";

export interface Evento {
  tipo: "leu_nota" | "salvou_nota" | "buscou" | "registrou_acao" | "registrou_kpi" | "erro";
  rotulo: string;
  ref?: string;
}

export const TOOLS: Anthropic.Tool[] = [
  {
    name: "buscar_notas",
    description:
      "Busca na memória da empresa (notas em Markdown) por palavras. Devolve caminho, título e um trecho. Use antes de responder sobre qualquer fato da loja.",
    input_schema: {
      type: "object",
      properties: { termo: { type: "string", description: "Palavras a procurar, ex.: 'instagram', 'fornecedor queijo'." } },
      required: ["termo"],
    },
  },
  {
    name: "ler_nota",
    description: "Lê o conteúdo completo de uma nota pelo caminho, ex.: 'comercial/_contexto.md'.",
    input_schema: { type: "object", properties: { caminho: { type: "string" } }, required: ["caminho"] },
  },
  {
    name: "salvar_nota",
    description:
      "Cria ou substitui uma nota. Caminho em minúsculas, sem espaços, terminando em .md, dentro da pasta da sua área ou em decisoes/. Para atualizar, leia antes e envie o conteúdo completo preservando o que existia.",
    input_schema: {
      type: "object",
      properties: {
        caminho: { type: "string", description: "Ex.: 'comercial/clientes-fieis.md' ou 'decisoes/2026-12-08.md'." },
        titulo: { type: "string" },
        conteudo: { type: "string", description: "Markdown completo da nota. Use [[caminho/sem-extensao]] para ligar notas." },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["caminho", "titulo", "conteudo"],
    },
  },
  {
    name: "listar_acoes",
    description: "Lista as ações do plano de ação de uma área (ou de todas), com status e prioridade.",
    input_schema: {
      type: "object",
      properties: {
        area: { type: "string", enum: [...AREAS, "todas"] },
        apenas_abertas: { type: "boolean", description: "Se verdadeiro, omite concluídas e descartadas." },
      },
      required: ["area"],
    },
  },
  {
    name: "registrar_acao",
    description:
      "Registra uma ação no plano de ação da sua área com status 'proposta', para a família aprovar. Use quando o usuário pedir ou concordar.",
    input_schema: {
      type: "object",
      properties: {
        titulo: { type: "string" },
        diagnostico: { type: "string" },
        impacto: { type: "string" },
        recomendacao: { type: "string" },
        justificativa: { type: "string" },
        implementacao: { type: "string" },
        indicador: { type: "string" },
        prioridade: { type: "string", enum: [...PRIORIDADES] },
      },
      required: ["titulo", "recomendacao", "prioridade"],
    },
  },
  {
    name: "ver_indicadores",
    description: "Mostra os KPIs de uma área (ou de todas) com meta e os últimos valores registrados.",
    input_schema: { type: "object", properties: { area: { type: "string", enum: [...AREAS, "todas"] } }, required: ["area"] },
  },
];

function areaDoCaminho(caminho: string): Area | null {
  const pasta = caminho.split("/")[0];
  return isArea(pasta) ? pasta : null;
}

function limparTermo(t: string): string {
  return t.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);
}

function caminhoValido(c: string): boolean {
  return /^[a-z0-9][a-z0-9/_\-.]*\.md$/.test(c) && !c.includes("..");
}

export async function executarFerramenta(
  nome: string,
  input: Record<string, unknown>,
  ctx: { supabase: SupabaseClient; area: Area; userId: string; conversationId: string },
): Promise<{ resultado: string; evento: Evento }> {
  const { supabase, area } = ctx;
  try {
    switch (nome) {
      case "buscar_notas": {
        const termo = limparTermo(String(input.termo ?? ""));
        const palavras = termo.split(/\s+/).filter((p) => p.length > 2).slice(0, 4);
        let q = supabase.from("notes").select("path, title, content").limit(8);
        if (palavras.length) q = q.or(palavras.flatMap((p) => [`title.ilike.%${p}%`, `content.ilike.%${p}%`]).join(","));
        const { data, error } = await q;
        if (error) throw error;
        const linhas = (data ?? []).map((n) => {
          const idx = palavras.length ? n.content.toLowerCase().indexOf(palavras[0].toLowerCase()) : 0;
          const trecho = n.content.slice(Math.max(0, idx - 120), Math.max(0, idx - 120) + 300).replace(/\s+/g, " ");
          return `- ${n.path} — ${n.title}\n  …${trecho}…`;
        });
        return {
          resultado: linhas.length ? linhas.join("\n") : "Nenhuma nota encontrada.",
          evento: { tipo: "buscou", rotulo: `Buscou "${termo}" na memória` },
        };
      }
      case "ler_nota": {
        const caminho = String(input.caminho ?? "");
        const { data } = await supabase.from("notes").select("title, content, updated_at, origem").eq("path", caminho).maybeSingle();
        if (!data) return { resultado: `Nota ${caminho} não existe ou você não tem acesso.`, evento: { tipo: "erro", rotulo: `Nota não encontrada: ${caminho}` } };
        return {
          resultado: `# ${data.title}\n(atualizada em ${data.updated_at}, origem: ${data.origem})\n\n${data.content}`,
          evento: { tipo: "leu_nota", rotulo: `Leu ${caminho}`, ref: caminho },
        };
      }
      case "salvar_nota": {
        const caminho = String(input.caminho ?? "").toLowerCase();
        const pastaPermitida = caminho.startsWith(`${area}/`) || caminho.startsWith("decisoes/") || (area === "estrategico" && caminho.startsWith("empresa/"));
        if (!caminhoValido(caminho) || !pastaPermitida) {
          return {
            resultado: `Caminho inválido ou fora da sua pasta. Use ${area}/... ou decisoes/... (minúsculas, terminando em .md).`,
            evento: { tipo: "erro", rotulo: `Caminho recusado: ${caminho}` },
          };
        }
        const tags = Array.isArray(input.tags) ? (input.tags as unknown[]).map(String).slice(0, 10) : [];
        const { error } = await supabase.from("notes").upsert(
          {
            path: caminho,
            area: areaDoCaminho(caminho),
            title: String(input.titulo ?? caminho).slice(0, 200),
            content: String(input.conteudo ?? ""),
            tags,
            origem: "ia",
            updated_by: ctx.userId,
            created_by: ctx.userId,
          },
          { onConflict: "path" },
        );
        if (error) {
          return {
            resultado: `Não foi possível salvar (${error.message}). Provavelmente o usuário não tem permissão de edição nessa pasta. Avise o usuário.`,
            evento: { tipo: "erro", rotulo: `Sem permissão para salvar ${caminho}` },
          };
        }
        return { resultado: `Nota ${caminho} salva.`, evento: { tipo: "salvou_nota", rotulo: `Salvou ${caminho}`, ref: caminho } };
      }
      case "listar_acoes": {
        const alvo = String(input.area ?? area);
        let q = supabase.from("actions").select("area, titulo, prioridade, status, prazo, recomendacao").order("created_at", { ascending: false }).limit(40);
        if (alvo !== "todas" && isArea(alvo)) q = q.eq("area", alvo);
        if (input.apenas_abertas) q = q.not("status", "in", "(concluida,descartada)");
        const { data, error } = await q;
        if (error) throw error;
        const linhas = (data ?? []).map((a) => `- [${a.area}] ${a.titulo} · prioridade ${a.prioridade} · ${a.status}${a.prazo ? ` · prazo ${a.prazo}` : ""}`);
        return { resultado: linhas.join("\n") || "Nenhuma ação.", evento: { tipo: "buscou", rotulo: "Consultou o plano de ação" } };
      }
      case "registrar_acao": {
        const prioridade = PRIORIDADES.includes(input.prioridade as (typeof PRIORIDADES)[number]) ? input.prioridade : "media";
        const s = (k: string) => String(input[k] ?? "").slice(0, 4000);
        const { error } = await supabase.from("actions").insert({
          area,
          titulo: s("titulo").slice(0, 200),
          diagnostico: s("diagnostico"),
          impacto: s("impacto"),
          recomendacao: s("recomendacao"),
          justificativa: s("justificativa"),
          implementacao: s("implementacao"),
          indicador: s("indicador"),
          prioridade,
          status: "proposta",
          origem: "ia",
          conversation_id: ctx.conversationId,
          created_by: ctx.userId,
        });
        if (error) {
          return {
            resultado: `Não foi possível registrar (${error.message}). O usuário provavelmente só tem leitura nesta área.`,
            evento: { tipo: "erro", rotulo: "Sem permissão para registrar ação" },
          };
        }
        return { resultado: "Ação registrada como proposta.", evento: { tipo: "registrou_acao", rotulo: `Registrou a ação "${s("titulo")}"` } };
      }
      case "ver_indicadores": {
        const alvo = String(input.area ?? area);
        let q = supabase.from("kpis").select("area, nome, unidade, meta, direcao, kpi_values(periodo, valor)").order("nome");
        if (alvo !== "todas" && isArea(alvo)) q = q.eq("area", alvo);
        const { data, error } = await q;
        if (error) throw error;
        const linhas = (data ?? []).map((k) => {
          const vals = ((k.kpi_values ?? []) as { periodo: string; valor: number }[])
            .sort((a, b) => b.periodo.localeCompare(a.periodo))
            .slice(0, 6)
            .map((v) => `${v.periodo}: ${v.valor}`)
            .join("; ");
          return `- [${k.area}] ${k.nome} (${k.unidade}) · meta ${k.meta ?? "não definida"} · ${k.direcao} é melhor · valores: ${vals || "nenhum registrado"}`;
        });
        return { resultado: linhas.join("\n") || "Nenhum indicador.", evento: { tipo: "buscou", rotulo: "Consultou os indicadores" } };
      }
      default:
        return { resultado: `Ferramenta desconhecida: ${nome}`, evento: { tipo: "erro", rotulo: `Ferramenta desconhecida: ${nome}` } };
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { resultado: `Erro: ${msg}`, evento: { tipo: "erro", rotulo: `Erro em ${nome}` } };
  }
}
