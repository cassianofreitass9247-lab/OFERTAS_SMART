import type { Metadata } from "next";
import { Cabecalho, Conteudo } from "@/components/site/Cabecalho";
import { IconeCategoria } from "@/components/site/Icones";
import { notFound } from "next/navigation";
import { ListaOfertas } from "@/components/ListaOfertas";
import { listarCategorias } from "@/lib/dados";
import { JsonLd } from "@/components/site/JsonLd";
import { breadcrumbLd, metaSocial, seoDaLista } from "@/lib/seo";
import { F } from "@/lib/marca";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function buscar(slug: string) {
  return (await listarCategorias()).find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const categoria = await buscar((await params).slug);
  if (!categoria) return { title: "Categoria não encontrada" };
  const seo = seoDaLista(`/categorias/${categoria.slug}`, await searchParams);
  const titulo = `Ofertas de ${categoria.nome}${seo.pagina > 1 ? ` (página ${seo.pagina})` : ""}`;
  const descricao =
    categoria.descricao ??
    `Achadinhos de ${categoria.nome} na Shopee separados ${F.pela}, com o preço registrado pelo site. O desconto só aparece quando o preço caiu de verdade.`;
  return { title: titulo, description: descricao, alternates: { canonical: seo.canonical }, robots: seo.robots, ...metaSocial({ titulo, descricao, caminho: seo.canonical }) };
}

export default async function PaginaCategoria({ params, searchParams }: Props) {
  const categoria = await buscar((await params).slug);
  if (!categoria) notFound();
  return (
    <>
      <JsonLd
        dados={breadcrumbLd([
          { nome: "Início", caminho: "/" },
          { nome: "Categorias", caminho: "/categorias" },
          { nome: categoria.nome, caminho: `/categorias/${categoria.slug}` },
        ])}
      />
      <Cabecalho titulo={categoria.nome} subtitulo={categoria.descricao ?? undefined}>
        <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl border-[2.5px] border-tinta bg-white shadow-duro-p">
          <IconeCategoria slug={categoria.slug} tamanho={28} />
        </span>
      </Cabecalho>
      <Conteudo>
        <ListaOfertas
          caminho={`/categorias/${categoria.slug}`}
          parametros={await searchParams}
          fixos={{ categoriaId: categoria.id }}
          vazio="Ainda não há ofertas publicadas nesta categoria."
        />
      </Conteudo>
    </>
  );
}
