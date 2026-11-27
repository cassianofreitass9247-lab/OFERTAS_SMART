import type { Metadata } from "next";
import { Cabecalho, Conteudo } from "@/components/site/Cabecalho";
import { ListaOfertas } from "@/components/ListaOfertas";
import { F } from "@/lib/marca";
import { metaSocial, seoDaLista } from "@/lib/seo";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const seo = seoDaLista("/destaques", await searchParams);
  const titulo = `Em destaque${seo.pagina > 1 ? ` (página ${seo.pagina})` : ""}`;
  const descricao = `Os achadinhos que ${F.a} separou para você olhar primeiro.`;
  return { title: titulo, description: descricao, alternates: { canonical: seo.canonical }, robots: seo.robots, ...metaSocial({ titulo, descricao, caminho: seo.canonical }) };
}

export default async function PaginaDestaques({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parametros = await searchParams;
  return (
    <>
      <Cabecalho titulo="Em destaque" subtitulo={`Os achadinhos que ${F.a} separou para você olhar primeiro.`} />
      <Conteudo>
        <ListaOfertas caminho="/destaques" parametros={parametros} fixos={{ soDestaques: true }} vazio="Nenhum produto em destaque no momento." />
      </Conteudo>
    </>
  );
}
