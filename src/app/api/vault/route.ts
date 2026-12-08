import JSZip from "jszip";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSessao } from "@/lib/auth";
import { deMarkdown, paraMarkdown, type NotaVault } from "@/lib/vault";

/** GET: baixa todas as notas que o usuário pode ler como um cofre (vault) do Obsidian em .zip. */
export async function GET() {
  const sessao = await getSessao();
  if (!sessao?.ativo) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const supabase = await createClient();
  const { data, error } = await supabase.from("notes").select("path, title, content, tags, area, updated_at, origem").order("path");
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  const zip = new JSZip();
  const raiz = zip.folder("delicias-do-sertao")!;
  for (const n of (data ?? []) as NotaVault[]) raiz.file(n.path, paraMarkdown(n));
  const buffer = await zip.generateAsync({ type: "arraybuffer" });

  const data_ = new Date().toISOString().slice(0, 10);
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="delicias-memoria-${data_}.zip"`,
    },
  });
}

/** POST: envia um .zip do Obsidian; cada .md vira nota (cria ou substitui pelo caminho). RLS decide o que cada um pode gravar. */
export async function POST(req: Request) {
  const sessao = await getSessao();
  if (!sessao?.ativo) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const form = await req.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File)) return NextResponse.json({ erro: "Envie um arquivo .zip." }, { status: 400 });
  if (arquivo.size > 10 * 1024 * 1024) return NextResponse.json({ erro: "Arquivo acima de 10 MB." }, { status: 400 });

  const zip = await JSZip.loadAsync(await arquivo.arrayBuffer());
  const supabase = await createClient();
  const resultado = { gravadas: [] as string[], recusadas: [] as string[], ignoradas: [] as string[] };

  const entradas = Object.values(zip.files).filter((f) => !f.dir && f.name.endsWith(".md") && !f.name.includes("/.obsidian/"));
  for (const f of entradas.slice(0, 500)) {
    const nota = deMarkdown(f.name, await f.async("string"));
    if (!nota) {
      resultado.ignoradas.push(f.name);
      continue;
    }
    const { error } = await supabase
      .from("notes")
      .upsert({ ...nota, origem: "humano", updated_by: sessao.userId, created_by: sessao.userId }, { onConflict: "path" });
    (error ? resultado.recusadas : resultado.gravadas).push(nota.path);
  }
  return NextResponse.json(resultado);
}
