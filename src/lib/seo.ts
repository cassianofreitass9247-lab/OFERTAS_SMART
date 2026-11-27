// SEO: textos curtos, canonical/indexação das listas, metadados sociais e dados estruturados (schema.org).
// Regra: só vai para os dados estruturados o que já está visível na página. Nada de nota, avaliação ou estoque inventados.

import type { Metadata } from "next";
import { INSTAGRAM_URL, NOME_SITE, SITE_URL } from "./config";
import type { Categoria, Produto } from "./database.types";
import { F, MARCA } from "./marca";
import { formatarPreco } from "./texto";

export const urlAbsoluta = (caminho: string) => (/^https?:\/\//.test(caminho) ? caminho : SITE_URL + caminho);

/** Corta no limite sem partir palavra, com reticências. */
export function cortar(texto: string, max: number): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  const espaco = corte.lastIndexOf(" ");
  return (espaco > max * 0.6 ? corte.slice(0, espaco) : corte).replace(/[\s,;:.\-–—(]+$/, "") + "…";
}

/** Nome do produto no <title>: os nomes da Shopee passam de 100 caracteres e o Google corta em ~60. O H1 da página continua com o nome inteiro. */
export const tituloProduto = (nome: string) => cortar(nome, 55);

export function descricaoProduto(p: Pick<Produto, "nome" | "descricao" | "preco_atual" | "preco_anterior" | "desconto_percentual">): string {
  const descricao = p.descricao?.replace(/\s+/g, " ").trim();
  if (descricao && descricao.length >= 40) return cortar(descricao, 155);
  const queda =
    p.preco_anterior !== null && p.desconto_percentual
      ? `, ${p.desconto_percentual}% abaixo do último preço registrado (${formatarPreco(p.preco_anterior)})`
      : "";
  return cortar(`${cortar(p.nome, 60)} por ${formatarPreco(p.preco_atual)} na Shopee${queda}. Achadinho garimpado ${F.pela}.`, 155);
}

/** Open Graph e Twitter com o básico sempre preenchido (o Next substitui o bloco inteiro, não mescla com o do layout raiz). */
export function metaSocial(o: { titulo: string; descricao: string; caminho: string; imagem?: string | null }): Pick<Metadata, "openGraph" | "twitter"> {
  const imagem = o.imagem ?? MARCA.foto;
  return {
    openGraph: { siteName: NOME_SITE, locale: "pt_BR", type: "website", title: o.titulo, description: o.descricao, url: o.caminho, images: [imagem] },
    twitter: { card: "summary_large_image", title: o.titulo, description: o.descricao, images: [imagem] },
  };
}

type Parametros = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Canonical e indexação de uma lista (ofertas, categoria, promoções, destaques).
 * - Busca (?q), ordenação (?ordenar) e preço máximo fora da lista de faixas liberadas: noindex + canonical na lista base (evita páginas quase iguais).
 * - Faixa liberada (ex.: ?ate=50): indexável, com canonical próprio.
 * - Páginas 2, 3…: indexáveis, cada uma com seu canonical (?pagina=N), para os produtos do fundo da lista serem descobertos.
 */
export function seoDaLista(caminho: string, parametros: Parametros, faixasIndexaveis: number[] = []) {
  const q = um(parametros.q).trim();
  const ordenar = um(parametros.ordenar).trim();
  const ate = Math.min(100000, Math.max(0, Number.parseInt(um(parametros.ate), 10) || 0));
  const pagina = Math.min(500, Math.max(1, Number.parseInt(um(parametros.pagina), 10) || 1));
  const faixaLiberada = ate > 0 && faixasIndexaveis.includes(ate);
  const variante = !!q || (!!ordenar && ordenar !== "recentes") || (ate > 0 && !faixaLiberada);
  const qs = new URLSearchParams();
  if (!variante) {
    if (faixaLiberada) qs.set("ate", String(ate));
    if (pagina > 1) qs.set("pagina", String(pagina));
  }
  const s = qs.toString();
  return {
    canonical: s ? `${caminho}?${s}` : caminho,
    robots: variante ? ({ index: false, follow: true } as const) : undefined,
    pagina: variante ? 1 : pagina,
    ate: faixaLiberada ? ate : 0,
  };
}

// ---- schema.org ----

type Ld = Record<string, unknown>;
const CTX = "https://schema.org";

export function organizacaoLd(): Ld {
  return {
    "@context": CTX,
    "@type": "Organization",
    "@id": `${SITE_URL}/#organizacao`,
    name: NOME_SITE,
    url: SITE_URL,
    logo: urlAbsoluta("/icon.png"),
    description: MARCA.descricaoSite,
    sameAs: [INSTAGRAM_URL],
    founder: { "@type": "Person", name: MARCA.nomePessoa, sameAs: [INSTAGRAM_URL] },
  };
}

export function siteLd(): Ld {
  return {
    "@context": CTX,
    "@type": "WebSite",
    "@id": `${SITE_URL}/#site`,
    url: SITE_URL,
    name: NOME_SITE,
    inLanguage: "pt-BR",
    publisher: { "@id": `${SITE_URL}/#organizacao` },
  };
}

export function breadcrumbLd(itens: { nome: string; caminho: string }[]): Ld {
  return {
    "@context": CTX,
    "@type": "BreadcrumbList",
    itemListElement: itens.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.nome, item: urlAbsoluta(it.caminho) })),
  };
}

/** Produto com uma oferta: o preço e a disponibilidade são os mesmos que a página mostra. O link da oferta é a página do produto (o link de afiliado fica fora dos dados estruturados). */
export function produtoLd(p: Produto, categoria?: Pick<Categoria, "nome"> | null): Ld {
  const fotos = [...new Set([p.imagem_url, ...(p.imagens ?? [])].filter((u): u is string => !!u))].slice(0, 6);
  const url = urlAbsoluta(`/produto/${p.slug}`);
  return {
    "@context": CTX,
    "@type": "Product",
    name: p.nome,
    description: descricaoProduto(p),
    ...(fotos.length ? { image: fotos } : {}),
    sku: p.id_externo ?? p.id,
    url,
    ...(categoria ? { category: categoria.nome } : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BRL",
      price: p.preco_atual.toFixed(2),
      availability: p.disponibilidade === "indisponivel" ? `${CTX}/OutOfStock` : `${CTX}/InStock`,
    },
  };
}
