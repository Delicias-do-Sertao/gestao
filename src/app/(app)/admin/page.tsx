import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho } from "@/components/ui";
import { LinhaUsuario, Convidar } from "./forms";

export const metadata: Metadata = { title: "Usuários e acessos" };

export default async function AdminPage() {
  const sessao = await exigirAdmin();
  const supabase = await createClient();
  const [{ data: perfis }, { data: acessos }] = await Promise.all([
    supabase.from("profiles").select("id, nome, email, papel, ativo, financas").order("created_at"),
    supabase.from("area_access").select("user_id, area, nivel"),
  ]);

  return (
    <>
      <Cabecalho
        titulo="Usuários e acessos"
        descricao="Administrador vê e edita tudo. Gestor e colaborador veem só as áreas liberadas. Gestor também edita as notas da empresa e de decisões. Finanças é separado: dá acesso ao dashboard de entradas e saídas."
      />
      <div className="flex flex-col gap-6 px-5 py-8 lg:px-10">
        <Convidar />
        <ul className="flex flex-col gap-3">
          {(perfis ?? []).map((p) => (
            <LinhaUsuario
              key={p.id}
              usuario={p}
              eu={p.id === sessao.userId}
              acessos={Object.fromEntries((acessos ?? []).filter((a) => a.user_id === p.id).map((a) => [a.area, a.nivel]))}
            />
          ))}
        </ul>
      </div>
    </>
  );
}
