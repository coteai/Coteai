/**
 * Busca todas as linhas de uma consulta Supabase paginando automaticamente
 * em lotes de até `pageSize` registros (contornando o limite padrão de 1.000
 * linhas do PostgREST/Supabase).
 *
 * IMPORTANTE: A query passada em `buildPageQuery` deve possuir `.order(...)`
 * determinístico (ex: `.order('created_at', { ascending: false }).order('id', { ascending: false })`)
 * para evitar registros duplicados ou pulados entre páginas.
 */
export async function fetchAllRows<T = any>(
  buildPageQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
  pageSize = 1000
): Promise<{ data: T[]; error: any }> {
  const allRows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await buildPageQuery(from, to);

    if (error) {
      return { data: allRows, error };
    }

    if (!data || data.length === 0) {
      break;
    }

    allRows.push(...data);

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return { data: allRows, error: null };
}
