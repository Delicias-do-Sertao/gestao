import { isArea, type Area } from "@/lib/areas";

export interface NotaVault {
  path: string;
  title: string;
  content: string;
  tags: string[];
  area: Area | null;
  updated_at?: string;
  origem?: string;
}

/** Converte uma nota para arquivo Markdown com frontmatter YAML, no formato que o Obsidian entende. */
export function paraMarkdown(n: NotaVault): string {
  const esc = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  const fm = [
    "---",
    `title: ${esc(n.title)}`,
    `area: ${n.area ?? "empresa"}`,
    `tags: [${n.tags.map(esc).join(", ")}]`,
    n.origem ? `origem: ${n.origem}` : null,
    n.updated_at ? `atualizado: ${n.updated_at}` : null,
    "---",
    "",
  ]
    .filter((l) => l !== null)
    .join("\n");
  return fm + n.content.replace(/^\s+/, "");
}

/** Lê um arquivo Markdown vindo do Obsidian. Frontmatter é opcional. */
export function deMarkdown(path: string, texto: string): NotaVault | null {
  const caminho = path
    .replace(/\\/g, "/")
    .replace(/^.*?(?=(empresa|decisoes|comercial|operacional|financeiro|estrategico)\/)/, "")
    .toLowerCase();
  if (!/^[a-z0-9][a-z0-9/_\-.]*\.md$/.test(caminho) || caminho.includes("..")) return null;

  let corpo = texto;
  let title = caminho.split("/").pop()!.replace(/\.md$/, "").replace(/[-_]/g, " ");
  let tags: string[] = [];
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(texto);
  if (fm) {
    corpo = texto.slice(fm[0].length);
    const t = /^title:\s*"?(.*?)"?\s*$/m.exec(fm[1]);
    if (t) title = t[1].replace(/\\"/g, '"');
    const tg = /^tags:\s*\[(.*)\]\s*$/m.exec(fm[1]);
    if (tg) tags = tg[1].split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
  }
  const pasta = caminho.split("/")[0];
  return { path: caminho, title: title.slice(0, 200), content: corpo, tags, area: isArea(pasta) ? pasta : null };
}
