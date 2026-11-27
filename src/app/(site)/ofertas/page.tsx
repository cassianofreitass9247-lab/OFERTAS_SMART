import type { Metadata } from "next";
import { ListaOfertas } from "@/components/ListaOfertas";
import { Cabecalho, Conteudo } from "@/components/site/Cabecalho";
import { F } from "@/lib/marca";
import { metaSocial, seoDaLista } from "@/lib/seo";

type Busca = Record<string, string | string[] | undefined>;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Busca> }): Promise<Metadata> {
  const seo = seoDaLista("/ofertas", await searchParams, [50]);
  const base = seo.ate > 0 ? `Achadinhos até R$ ${seo.ate}` : "Todas as ofertas";
  const titulo = seo.pagina > 1 ? `${base} (página ${seo.pagina})` : base;
  const descricao = `Todos os achadinhos da Shopee publicados ${F.noSite}, com busca e ordenação por preço ou desconto.`;
  return { title: titulo, description: descricao, alternates: { canonical: seo.canonical }, robots: seo.robots, ...metaSocial({ titulo, descricao, caminho: seo.canonical }) };
}

export default async function PaginaOfertas({ searchParams }: { searchParams: Promise<Busca> }) {
  const parametros = await searchParams;
  const ate = Number(Array.isArray(parametros.ate) ? parametros.ate[0] : parametros.ate) || 0;
  return (
    <>
      <Cabecalho
        titulo={ate > 0 ? `Achadinhos até R$ ${ate}` : "Todas as ofertas"}
        subtitulo="Busque pelo nome ou ordene por preço e por desconto."
      />
      <Conteudo>
        <ListaOfertas caminho="/ofertas" parametros={parametros} vazio="Ainda não há ofertas publicadas." />
      </Conteudo>
    </>
  );
}
