import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AREAS, type Area, type NivelAcesso, type Papel, isArea } from "@/lib/areas";

export interface Sessao {
  userId: string;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
  acesso: Record<Area, NivelAcesso>;
}

/** Carrega o usuário logado, o papel e o nível de acesso a cada área. Uma vez por requisição. */
export const getSessao = cache(async (): Promise<Sessao | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const [{ data: perfil }, { data: acessos }] = await Promise.all([
    supabase.from("profiles").select("nome, email, papel, ativo").eq("id", userId).single(),
    supabase.from("area_access").select("area, nivel").eq("user_id", userId),
  ]);
  if (!perfil) return null;

  const papel = perfil.papel as Papel;
  const acesso = Object.fromEntries(
    AREAS.map((a) => {
      if (!perfil.ativo) return [a, "nenhum"];
      if (papel === "admin") return [a, "edicao"];
      const linha = acessos?.find((x) => x.area === a);
      return [a, (linha?.nivel as NivelAcesso) ?? "nenhum"];
    }),
  ) as Record<Area, NivelAcesso>;

  return { userId, nome: perfil.nome, email: perfil.email, papel, ativo: perfil.ativo, acesso };
});

export async function exigirSessao(): Promise<Sessao> {
  const s = await getSessao();
  if (!s) redirect("/login");
  if (!s.ativo) redirect("/login?erro=inativo");
  return s;
}

export async function exigirAdmin(): Promise<Sessao> {
  const s = await exigirSessao();
  if (s.papel !== "admin") notFound();
  return s;
}

/** Garante leitura da área; devolve se o usuário também pode editar. */
export async function exigirArea(areaParam: string): Promise<{ sessao: Sessao; area: Area; podeEditar: boolean }> {
  if (!isArea(areaParam)) notFound();
  const sessao = await exigirSessao();
  const nivel = sessao.acesso[areaParam];
  if (nivel === "nenhum") notFound();
  return { sessao, area: areaParam, podeEditar: nivel === "edicao" };
}
