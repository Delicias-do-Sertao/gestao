import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessao } from "@/lib/auth";
import { AREAS } from "@/lib/areas";
import { conversar } from "@/lib/ai/agent";

export const maxDuration = 120;

const Corpo = z.object({
  area: z.enum(AREAS),
  conversationId: z.string().uuid().nullable().optional(),
  mensagem: z.string().trim().min(1).max(8000),
});

export async function POST(req: Request) {
  const sessao = await getSessao();
  if (!sessao || !sessao.ativo) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const parsed = Corpo.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  const { area, mensagem } = parsed.data;
  if (sessao.acesso[area] === "nenhum") return NextResponse.json({ erro: "Sem acesso a esta área." }, { status: 403 });

  const supabase = await createClient();
  let conversationId = parsed.data.conversationId ?? null;

  if (conversationId) {
    const { data: conv } = await supabase.from("conversations").select("id, user_id, area").eq("id", conversationId).maybeSingle();
    if (!conv || conv.area !== area) return NextResponse.json({ erro: "Conversa não encontrada." }, { status: 404 });
    if (conv.user_id !== sessao.userId) {
      return NextResponse.json({ erro: "Esta conversa é de outra pessoa. Abra uma nova para continuar." }, { status: 403 });
    }
  } else {
    const titulo = mensagem.replace(/\s+/g, " ").slice(0, 70);
    const { data: nova, error } = await supabase
      .from("conversations")
      .insert({ area, user_id: sessao.userId, title: titulo })
      .select("id")
      .single();
    if (error || !nova) return NextResponse.json({ erro: "Não foi possível abrir a conversa." }, { status: 500 });
    conversationId = nova.id as string;
  }

  await supabase.from("messages").insert({ conversation_id: conversationId, role: "user", content: mensagem });

  try {
    const resposta = await conversar({ supabase, area, userId: sessao.userId, conversationId: conversationId! });
    await supabase.from("messages").insert({
      conversation_id: conversationId,
      role: "assistant",
      content: resposta.texto,
      eventos: resposta.eventos,
    });
    await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return NextResponse.json({ conversationId, mensagem: { role: "assistant", content: resposta.texto, eventos: resposta.eventos } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro desconhecido";
    let erro = `O especialista não respondeu: ${msg}`;
    if (/429|rate limit/i.test(msg)) erro = "Muitas perguntas em pouco tempo no plano gratuito da IA. Espere um minuto e tente de novo.";
    else if (/free tier|insufficient|credits?/i.test(msg))
      erro = "O crédito gratuito da IA deste mês acabou ou o modelo não está na faixa gratuita. Veja o README (seção IA).";
    return NextResponse.json({ conversationId, erro }, { status: 502 });
  }
}
