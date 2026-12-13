/**
 * O Supabase devolve no máximo 1.000 linhas por consulta, mesmo com range maior.
 * Busca em páginas até acabar. A consulta precisa de ordem estável (order por chave).
 */
export async function lerTudo<T>(pagina: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const TAM = 1000;
  const tudo: T[] = [];
  for (let de = 0; ; de += TAM) {
    const { data, error } = await pagina(de, de + TAM - 1);
    if (error || !data) break;
    tudo.push(...data);
    if (data.length < TAM) break;
  }
  return tudo;
}
