import type { Metadata } from "next";
import { Cabecalho, Conteudo } from "@/components/site/Cabecalho";
import { ListaOfertas } from "@/components/ListaOfertas";
import { metaSocial, seoDaLista } from "@/lib/seo";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const seo = seoDaLista("/promocoes", await searchParams);
  const titulo = `Promoções: produtos que baixaram de preço${seo.pagina > 1 ? ` (página ${seo.pagina})` : ""}`;
  const descricao = "Produtos cujo preço caiu desde o último registro feito pelo site.";
  return { title: titulo, description: descricao, alternates: { canonical: seo.canonical }, robots: seo.robots, ...metaSocial({ titulo, descricao, caminho: seo.canonical }) };
}

export default async function PaginaPromocoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parametros = await searchParams;
  return (
    <>
      <Cabecalho
        titulo="Radar de ofertas"
        subtitulo="Só entram aqui produtos em que o site registrou uma queda de preço. O valor riscado é o último preço anotado antes da queda."
      />
      <Conteudo>
      <ListaOfertas
        caminho="/promocoes"
        parametros={{ ordenar: "maior-desconto", ...parametros }}
        fixos={{ soPromocoes: true }}
        vazio="Nenhuma queda de preço registrada no momento."
      />
      </Conteudo>
    </>
  );
}
