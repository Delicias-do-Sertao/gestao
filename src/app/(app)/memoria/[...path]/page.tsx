import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { exigirEmpresa } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isArea } from "@/lib/areas";
import { dataCurta } from "@/components/ui";
import { EditorNota } from "./editor";

/** Converte [[caminho]] e [[caminho|rótulo]] do Obsidian em links internos. */
function wikilinks(md: string): string {
  return md.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (_m, alvo: string, rotulo?: string) => {
    const caminho = alvo.trim().replace(/\.md$/, "") + ".md";
    return `[${(rotulo ?? alvo).trim()}](/memoria/${caminho})`;
  });
}

export default async function NotaPage({ params, searchParams }: PageProps<"/memoria/[...path]">) {
  const sessao = await exigirEmpresa();
  const { path: partes } = await params;
  const { editar } = await searchParams;
  const path = partes.map(decodeURIComponent).join("/");
  const supabase = await createClient();

  const { data: nota } = await supabase
    .from("notes")
    .select("id, path, area, title, content, tags, fixada, origem, updated_at, profiles!notes_updated_by_fkey(nome)")
    .eq("path", path)
    .maybeSingle();
  if (!nota) notFound();

  const { count: versoes } = await supabase.from("note_versions").select("id", { count: "exact", head: true }).eq("note_id", nota.id);
  const area = nota.area;
  const podeEditar = area && isArea(area) ? sessao.acesso[area] === "edicao" : sessao.papel !== "colaborador";
  const autor = (nota.profiles as unknown as { nome: string } | null)?.nome;
  const pasta = path.split("/")[0];

  return (
    <article className="px-5 py-8 lg:px-10">
      <nav aria-label="Caminho" className="text-sm text-apagado">
        <Link href="/memoria" className="hover:text-texto">
          Memória
        </Link>
        {" / "}
        <Link href={`/memoria?pasta=${pasta}`} className="hover:text-texto">
          {pasta}
        </Link>
      </nav>

      {editar && podeEditar ? (
        <EditorNota nota={{ path: nota.path, title: nota.title, content: nota.content, tags: nota.tags, fixada: nota.fixada }} />
      ) : (
        <>
          <header className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-linha pb-5">
            <div>
              <h1 className="font-titulo text-3xl leading-tight">{nota.title}</h1>
              <p className="mt-2 text-sm text-apagado">
                {nota.path} · atualizada {dataCurta(nota.updated_at)}
                {autor ? ` por ${autor}` : ""}
                {nota.origem === "ia" ? " (pela IA)" : ""}
                {versoes ? ` · ${versoes} versão(ões) anterior(es) guardada(s)` : ""}
              </p>
              {nota.tags?.length > 0 && <p className="mt-2 text-sm text-laranja">{nota.tags.map((t: string) => `#${t}`).join("  ")}</p>}
            </div>
            {podeEditar && (
              <Link href={`/memoria/${nota.path}?editar=1`} className="botao">
                Editar
              </Link>
            )}
          </header>
          <div className="prosa mt-6 max-w-3xl">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{wikilinks(nota.content)}</ReactMarkdown>
          </div>
        </>
      )}
    </article>
  );
}
