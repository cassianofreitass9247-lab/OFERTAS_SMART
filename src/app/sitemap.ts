import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { slugsParaSitemap } from "@/lib/dados";

// Dados ao vivo: a página é montada a cada acesso (não é gerada no build).
export const dynamic = "force-dynamic";

// Só listas com conteúdo próprio. Páginas privadas (/salvos, /pedido) e filtros (?q, ?ordenar) ficam de fora.
const FIXAS = ["/ofertas", "/promocoes", "/destaques", "/cupons", "/categorias", "/pedir", "/afiliados", "/privacidade", "/termos", "/contato"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { produtos, categorias } = await slugsParaSitemap();
  const maisRecente = produtos[0]?.atualizado_em; // vem do mais novo para o mais antigo
  const data = (iso?: string) => (iso ? new Date(iso) : undefined);
  return [
    { url: SITE_URL, lastModified: data(maisRecente) },
    ...FIXAS.map((p) => ({ url: SITE_URL + p, lastModified: ["/ofertas", "/promocoes", "/destaques", "/categorias"].includes(p) ? data(maisRecente) : undefined })),
    ...categorias.map((c) => ({ url: `${SITE_URL}/categorias/${c.slug}`, lastModified: data(c.atualizado_em) })),
    ...produtos.map((p) => ({ url: `${SITE_URL}/produto/${p.slug}`, lastModified: data(p.atualizado_em), ...(p.imagem_url ? { images: [p.imagem_url] } : {}) })),
  ];
}
