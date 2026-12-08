import Link from "next/link";
import { exigirArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AREA_INFO } from "@/lib/areas";
import { dataCurta } from "@/components/ui";
import { Chat, type Mensagem } from "./chat";

export default async function EspecialistaPage({ params, searchParams }: PageProps<"/area/[area]">) {
  const { area: areaParam } = await params;
  const { c } = await searchParams;
  const { area, sessao } = await exigirArea(areaParam);
  const supabase = await createClient();

  const { data: conversas } = await supabase
    .from("conversations")
    .select("id, title, updated_at, user_id, profiles(nome)")
    .eq("area", area)
    .order("updated_at", { ascending: false })
    .limit(30);

  const selecionada = typeof c === "string" ? (conversas ?? []).find((x) => x.id === c) : undefined;
  let mensagens: Mensagem[] = [];
  if (selecionada) {
    const { data } = await supabase
      .from("messages")
      .select("role, content, eventos")
      .eq("conversation_id", selecionada.id)
      .order("id");
    mensagens = (data ?? []) as Mensagem[];
  }
  const somenteLeitura = Boolean(selecionada && selecionada.user_id !== sessao.userId);

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside aria-label="Conversas" className="border-b border-linha px-5 py-5 lg:border-b-0 lg:border-r lg:px-4">
        <Link href={`/area/${area}`} className="botao-primario w-full">
          Nova conversa
        </Link>
        <h2 className="rotulo mt-6 px-1">Histórico da área</h2>
        <ul className="mt-2 flex max-h-64 flex-col gap-0.5 overflow-y-auto lg:max-h-none">
          {(conversas ?? []).map((cv) => {
            const ativo = cv.id === selecionada?.id;
            const autor = (cv.profiles as unknown as { nome: string } | null)?.nome?.split(" ")[0];
            return (
              <li key={cv.id}>
                <Link
                  href={`/area/${area}?c=${cv.id}`}
                  aria-current={ativo ? "page" : undefined}
                  className={`block rounded-md px-2.5 py-2 ${ativo ? "bg-placa-2" : "hover:bg-placa"}`}
                >
                  <span className="line-clamp-2 text-[15px] leading-snug">{cv.title}</span>
                  <span className="mt-0.5 block text-xs text-apagado">
                    {autor} · {dataCurta(cv.updated_at)}
                  </span>
                </Link>
              </li>
            );
          })}
          {!conversas?.length && <li className="px-1 text-sm text-apagado">Nenhuma conversa ainda.</li>}
        </ul>
      </aside>

      <Chat
        key={selecionada?.id ?? "nova"}
        area={area}
        nomeEspecialista={AREA_INFO[area].especialista}
        sugestoes={AREA_INFO[area].sugestoes}
        conversationId={selecionada?.id ?? null}
        inicial={mensagens}
        somenteLeitura={somenteLeitura}
      />
    </div>
  );
}
