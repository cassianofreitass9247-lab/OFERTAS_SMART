import type { Metadata } from "next";
import Link from "next/link";
import { Aviso } from "@/components/admin/Aviso";
import type { StatusPublicacao } from "@/lib/database.types";
import { clienteServidor } from "@/lib/supabase/servidor";
import { escaparBusca, formatarDataHora, formatarPreco } from "@/lib/texto";
import { alterarStatus } from "../../acoes";
import { alternarDestaqueProduto } from "../../destaques-acoes";

export const metadata: Metadata = { title: "Produtos" };

const POR_PAGINA = 50;
const ROTULO: Record<StatusPublicacao, string> = { rascunho: "Rascunho", publicado: "Publicado", despublicado: "Despublicado" };
type LinhaProduto = {
  id: string;
  nome: string;
  slug: string;
  preco_atual: number;
  desconto_percentual: number | null;
  status_publicacao: StatusPublicacao;
  ficticio: boolean;
  origem: string;
  atualizado_em: string;
  categoria_id: string | null;
  destaque: boolean;
  destaque_auto?: boolean;
  destaque_em?: string | null;
};
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PaginaProdutos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parametros = await searchParams;
  const busca = um(parametros.q).trim().slice(0, 80);
  const status = um(parametros.status);
  const pagina = Math.max(1, Number.parseInt(um(parametros.pagina), 10) || 1);

  const apenasDestaques = um(parametros.destaque) === "1";
  const categoria = /^[0-9a-f-]{36}$/i.test(um(parametros.categoria)) ? um(parametros.categoria) : "";

  const sb = await clienteServidor();
  // As colunas de destaque automático chegam com a migração 0015; sem ela, a lista continua funcionando.
  const consulta = (colunas: string) => {
    let q = sb.from("produtos").select(colunas, { count: "exact" }).order("atualizado_em", { ascending: false });
    if (busca) q = q.ilike("nome", `%${escaparBusca(busca)}%`);
    if (status in ROTULO) q = q.eq("status_publicacao", status as StatusPublicacao);
    if (apenasDestaques) q = q.eq("destaque", true);
    if (categoria) q = q.eq("categoria_id", categoria);
    return q.range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  };
  const BASE = "id, nome, slug, preco_atual, desconto_percentual, status_publicacao, ficticio, origem, atualizado_em, categoria_id, destaque";
  let resposta = await consulta(`${BASE}, destaque_auto, destaque_em`);
  if (resposta.error?.code === "42703") resposta = await consulta(BASE);
  const { error, count } = resposta;
  const data = resposta.data as unknown as LinhaProduto[] | null;

  const contar = (filtro?: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const q = base();
    return filtro ? filtro(q) : q;
  };
  function base() {
    return sb.from("produtos").select("id", { count: "exact", head: true });
  }
  const [{ count: nTodos }, { count: nDestaques }, { count: nPublicados }, { count: nRascunhos }, { data: categorias }] = await Promise.all([
    contar(),
    contar((q) => q.eq("destaque", true)),
    contar((q) => q.eq("status_publicacao", "publicado")),
    contar((q) => q.eq("status_publicacao", "rascunho")),
    sb.from("categorias").select("id, nome").order("nome"),
  ]);
  const nomeCategoria = new Map((categorias ?? []).map((c) => [c.id, c.nome]));
  const produtos = data ?? [];
  const paginas = Math.max(1, Math.ceil((count ?? 0) / POR_PAGINA));
  const linkPagina = (n: number) => {
    const qs = new URLSearchParams();
    if (busca) qs.set("q", busca);
    if (status) qs.set("status", status);
    if (apenasDestaques) qs.set("destaque", "1");
    if (categoria) qs.set("categoria", categoria);
    if (n > 1) qs.set("pagina", String(n));
    return `/admin/produtos?${qs}`;
  };
  const caminhoAtual = linkPagina(pagina);
  const chips: { rotulo: string; href: string; n: number | null; ativo: boolean }[] = [
    { rotulo: "Todos", href: "/admin/produtos", n: nTodos, ativo: !status && !apenasDestaques },
    { rotulo: "★ Em destaque", href: "/admin/produtos?destaque=1", n: nDestaques, ativo: apenasDestaques && !status },
    { rotulo: "Publicados", href: "/admin/produtos?status=publicado", n: nPublicados, ativo: status === "publicado" && !apenasDestaques },
    { rotulo: "Rascunhos", href: "/admin/produtos?status=rascunho", n: nRascunhos, ativo: status === "rascunho" && !apenasDestaques },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-titulo text-3xl font-black">Produtos</h1>
        <div className="flex gap-2">
          <Link href="/admin/importar" className="botao-secundario">Importar CSV</Link>
          <Link href="/admin/produtos/novo" className="botao">Cadastrar produto</Link>
        </div>
      </div>
      <Aviso parametros={parametros} />
      {error && error.code !== "PGRST103" && (
        <p role="alert" className="mb-4 rounded-md border border-laranja bg-laranja-claro p-3 text-sm">Não foi possível listar os produtos: {error.message}</p>
      )}

      <nav aria-label="Filtros rápidos" className="mb-3 flex flex-wrap gap-2">
        {chips.map((c) => (
          <Link
            key={c.rotulo}
            href={c.href}
            aria-current={c.ativo ? "page" : undefined}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-bold no-underline ${c.ativo ? "border-tinta bg-tinta text-white" : "border-linha bg-white text-tinta hover:border-cinza"}`}
          >
            {c.rotulo}
            {c.n !== null && <span className="opacity-75">{c.n}</span>}
          </Link>
        ))}
      </nav>

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="q" className="sr-only">Buscar por nome</label>
        <input id="q" name="q" type="search" defaultValue={busca} placeholder="Buscar por nome" className="campo max-w-xs py-2" />
        <label htmlFor="status" className="sr-only">Situação</label>
        <select id="status" name="status" defaultValue={status} className="campo w-auto py-2">
          <option value="">Todas as situações</option>
          {Object.entries(ROTULO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
        <label htmlFor="categoria" className="sr-only">Categoria</label>
        <select id="categoria" name="categoria" defaultValue={categoria} className="campo w-auto py-2">
          <option value="">Todas as categorias</option>
          {(categorias ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <label className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <input type="checkbox" name="destaque" value="1" defaultChecked={apenasDestaques} className="size-4" />
          Só destaques
        </label>
        <button type="submit" className="botao-secundario">Filtrar</button>
      </form>

      {produtos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-linha bg-white p-8 text-center">
          {busca || status || apenasDestaques || categoria ? "Nenhum produto com esse filtro." : "Nenhum produto cadastrado. Cadastre o primeiro ou importe um arquivo CSV."}
        </p>
      ) : (
        <ul className="divide-y divide-linha rounded-lg border border-linha bg-white">
          {produtos.map((p) => (
            <li
              key={p.id}
              className={`flex flex-wrap items-center gap-x-4 gap-y-2 p-3 ${p.destaque ? "bg-[#fffbea] shadow-[inset_4px_0_0_#fdb103]" : ""}`}
            >
              <div className="min-w-0 flex-1 basis-64">
                <Link href={`/admin/produtos/${p.id}`} className="font-semibold underline">{p.nome}</Link>
                {p.destaque && (
                  <>
                    {" "}
                    <span className="inline-flex items-center rounded-full border-[1.5px] border-tinta bg-sol px-2 text-xs font-black">★ Destaque</span>{" "}
                    {p.destaque_auto !== undefined && (
                      <span className={`inline-flex items-center rounded-full border-[1.5px] border-tinta px-2 text-xs font-black ${p.destaque_auto ? "bg-white" : "bg-tinta text-white"}`}>
                        {p.destaque_auto ? "Automático" : "Fixo (manual)"}
                      </span>
                    )}
                  </>
                )}
                <p className="text-sm text-cinza">
                  {ROTULO[p.status_publicacao]}
                  {p.categoria_id && nomeCategoria.get(p.categoria_id) ? <>, {nomeCategoria.get(p.categoria_id)}</> : null}, origem {p.origem}, alterado em {formatarDataHora(p.atualizado_em)}
                  {p.destaque && p.destaque_em && <>, em destaque desde {formatarDataHora(p.destaque_em)}</>}
                  {p.ficticio && <strong className="text-tinta"> (dado fictício)</strong>}
                </p>
              </div>
              <p className="preco font-bold">
                {formatarPreco(p.preco_atual)}
                {p.desconto_percentual !== null && <span className="ml-2 text-sm text-laranja-forte">-{p.desconto_percentual}%</span>}
              </p>
              <form action={alternarDestaqueProduto}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="destaque" value={p.destaque ? "false" : "true"} />
                <input type="hidden" name="voltar" value={caminhoAtual} />
                <button type="submit" className="botao-secundario w-40 py-1.5">{p.destaque ? "Tirar do destaque" : "☆ Pôr em destaque"}</button>
              </form>
              <form action={alterarStatus}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="status" value={p.status_publicacao === "publicado" ? "despublicado" : "publicado"} />
                <button type="submit" className="botao-secundario w-32 py-1.5">{p.status_publicacao === "publicado" ? "Despublicar" : "Publicar"}</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      {paginas > 1 && (
        <nav aria-label="Paginação" className="mt-4 flex items-center justify-between text-sm">
          {pagina > 1 ? <Link href={linkPagina(pagina - 1)} className="botao-secundario">Página anterior</Link> : <span />}
          <span className="text-cinza">Página {pagina} de {paginas}</span>
          {pagina < paginas ? <Link href={linkPagina(pagina + 1)} className="botao-secundario">Próxima página</Link> : <span />}
        </nav>
      )}
    </>
  );
}
