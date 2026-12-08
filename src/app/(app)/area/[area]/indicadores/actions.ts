"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessao } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AREAS } from "@/lib/areas";

const numero = z
  .string()
  .trim()
  // Aceita "1.250,50" (padrão brasileiro) e "1250.50".
  .transform((v) => (v === "" ? null : Number(v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v)))
  .refine((v) => v === null || Number.isFinite(v), "Número inválido");

const NovoKpi = z.object({
  area: z.enum(AREAS),
  nome: z.string().trim().min(2).max(120),
  unidade: z.string().trim().max(40).default(""),
  meta: numero,
  direcao: z.enum(["maior", "menor"]),
  descricao: z.string().trim().max(500).default(""),
});

export async function criarKpi(fd: FormData) {
  const sessao = await getSessao();
  const p = NovoKpi.safeParse(Object.fromEntries(fd));
  if (!sessao?.ativo || !p.success || sessao.acesso[p.data.area] !== "edicao") return;
  const supabase = await createClient();
  await supabase.from("kpis").insert(p.data);
  revalidatePath(`/area/${p.data.area}/indicadores`);
}

const NovoValor = z.object({
  kpi_id: z.string().uuid(),
  area: z.enum(AREAS),
  mes: z.string().regex(/^\d{4}-\d{2}$/),
  valor: numero.refine((v) => v !== null, "Informe o valor"),
  nota: z.string().trim().max(300).default(""),
});

export async function registrarValor(fd: FormData) {
  const sessao = await getSessao();
  const p = NovoValor.safeParse(Object.fromEntries(fd));
  if (!sessao?.ativo || !p.success || sessao.acesso[p.data.area] !== "edicao") return;
  const supabase = await createClient();
  await supabase
    .from("kpi_values")
    .upsert(
      { kpi_id: p.data.kpi_id, periodo: `${p.data.mes}-01`, valor: p.data.valor, nota: p.data.nota, created_by: sessao.userId },
      { onConflict: "kpi_id,periodo" },
    );
  revalidatePath(`/area/${p.data.area}/indicadores`);
}
