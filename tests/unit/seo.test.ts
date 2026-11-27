import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/site/JsonLd";
import type { Produto } from "@/lib/database.types";
import { breadcrumbLd, cortar, descricaoProduto, metaSocial, organizacaoLd, produtoLd, seoDaLista, siteLd, tituloProduto, urlAbsoluta } from "@/lib/seo";

const base = {
  nome: "Fone Bluetooth Sem Fio com Cancelamento de Ruído e Estojo de Carregamento Original Premium",
  descricao: null,
  preco_atual: 49.9,
  preco_anterior: 79.9,
  desconto_percentual: 38,
};

describe("cortar", () => {
  it("não mexe em texto curto e normaliza espaços", () => {
    expect(cortar("  oi   mundo ", 20)).toBe("oi mundo");
  });
  it("corta sem partir palavra e respeita o limite", () => {
    const r = cortar("uma frase bem comprida para ser cortada no meio de alguma palavra", 30);
    expect(r.length).toBeLessThanOrEqual(30);
    expect(r.endsWith("…")).toBe(true);
    expect(r).not.toMatch(/\s…$/);
  });
});

describe("títulos e descrições de produto", () => {
  it("título do produto cabe em 55 caracteres", () => {
    expect(tituloProduto(base.nome).length).toBeLessThanOrEqual(55);
  });
  it("usa a descrição própria quando tem conteúdo suficiente", () => {
    const d = descricaoProduto({ ...base, descricao: "Fone com bateria de longa duração, ótimo para treinar e para o dia a dia." });
    expect(d).toContain("Fone com bateria");
    expect(d.length).toBeLessThanOrEqual(155);
  });
  it("gera uma descrição com preço e queda quando a própria é curta, sem inventar dados", () => {
    const d = descricaoProduto({ ...base, descricao: "curta" });
    expect(d.length).toBeLessThanOrEqual(155);
    expect(d).toMatch(/R\$\s?49,90/);
  });
  it("sem preço anterior não fala em queda", () => {
    const d = descricaoProduto({ ...base, preco_anterior: null, desconto_percentual: null });
    expect(d).not.toContain("abaixo do último preço");
  });
});

describe("seoDaLista", () => {
  it("lista limpa: canonical na própria lista, indexável", () => {
    const r = seoDaLista("/ofertas", {});
    expect(r).toMatchObject({ canonical: "/ofertas", pagina: 1, ate: 0 });
    expect(r.robots).toBeUndefined();
  });
  it("busca e ordenação viram noindex,follow com canonical na lista base", () => {
    for (const p of [{ q: "fone" }, { ordenar: "menor-preco" }, { q: "x", pagina: "3" }]) {
      const r = seoDaLista("/ofertas", p);
      expect(r.canonical).toBe("/ofertas");
      expect(r.robots).toEqual({ index: false, follow: true });
      expect(r.pagina).toBe(1);
    }
  });
  it("ordenar=recentes é o padrão e continua indexável", () => {
    expect(seoDaLista("/ofertas", { ordenar: "recentes" }).robots).toBeUndefined();
  });
  it("faixa liberada é indexável com canonical próprio; outra faixa não", () => {
    const ok = seoDaLista("/ofertas", { ate: "50" }, [50]);
    expect(ok.canonical).toBe("/ofertas?ate=50");
    expect(ok.robots).toBeUndefined();
    expect(ok.ate).toBe(50);
    const fora = seoDaLista("/ofertas", { ate: "37" }, [50]);
    expect(fora.canonical).toBe("/ofertas");
    expect(fora.robots).toEqual({ index: false, follow: true });
    expect(fora.ate).toBe(0);
  });
  it("páginas 2+ têm canonical próprio e valores absurdos são limitados", () => {
    expect(seoDaLista("/categorias/casa", { pagina: "2" }).canonical).toBe("/categorias/casa?pagina=2");
    expect(seoDaLista("/ofertas", { pagina: "-4" }).pagina).toBe(1);
    expect(seoDaLista("/ofertas", { pagina: "99999" }).pagina).toBe(500);
    expect(seoDaLista("/ofertas", { ate: "50", pagina: "2" }, [50]).canonical).toBe("/ofertas?ate=50&pagina=2");
  });
  it("aceita parâmetro repetido (array) sem quebrar", () => {
    expect(seoDaLista("/ofertas", { q: ["a", "b"] }).robots).toEqual({ index: false, follow: true });
  });
});

describe("metaSocial", () => {
  it("preenche Open Graph e Twitter completos", () => {
    const m = metaSocial({ titulo: "T", descricao: "D", caminho: "/x" });
    expect(m.openGraph).toMatchObject({ title: "T", description: "D", url: "/x", locale: "pt_BR" });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "T" });
  });
});

type Ld = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe("dados estruturados", () => {
  const produto = {
    ...base,
    id: "uuid-1",
    slug: "fone-bt",
    imagem_url: "https://img/a.jpg",
    imagens: ["https://img/a.jpg", "https://img/b.jpg"],
    id_externo: null,
    disponibilidade: "disponivel",
  } as unknown as Produto;

  it("produto: preço em BRL com 2 casas, disponibilidade, fotos sem repetição e sem nota inventada", () => {
    const ld = produtoLd(produto, { nome: "Eletrônicos" }) as Ld;
    expect(ld["@type"]).toBe("Product");
    expect(ld.offers.price).toBe("49.90");
    expect(ld.offers.priceCurrency).toBe("BRL");
    expect(ld.offers.availability).toContain("InStock");
    expect(ld.image).toEqual(["https://img/a.jpg", "https://img/b.jpg"]);
    expect(ld.sku).toBe("uuid-1");
    expect(ld.category).toBe("Eletrônicos");
    expect(ld).not.toHaveProperty("aggregateRating");
    expect(ld).not.toHaveProperty("review");
    expect(ld.offers.url).toBe(urlAbsoluta("/produto/fone-bt"));
  });
  it("produto indisponível sai como OutOfStock", () => {
    const ld = produtoLd({ ...produto, disponibilidade: "indisponivel" } as Produto) as Ld;
    expect(ld.offers.availability).toContain("OutOfStock");
  });
  it("breadcrumb numera as posições e usa URL absoluta", () => {
    const ld = breadcrumbLd([{ nome: "Início", caminho: "/" }, { nome: "Casa", caminho: "/categorias/casa" }]) as Ld;
    expect(ld.itemListElement.map((i: { position: number }) => i.position)).toEqual([1, 2]);
    expect(ld.itemListElement[1].item).toMatch(/^https?:\/\/.+\/categorias\/casa$/);
  });
  it("organização e site se ligam pelo @id e não declaram SearchAction", () => {
    const org = organizacaoLd() as Ld;
    const site = siteLd() as Ld;
    expect(site.publisher["@id"]).toBe(org["@id"]);
    expect(site).not.toHaveProperty("potentialAction");
  });
});

describe("JsonLd", () => {
  it("escapa < e separadores de linha unicode, e o JSON continua válido", () => {
    const sep = String.fromCharCode(0x2028);
    const html = renderToStaticMarkup(createElement(JsonLd, { dados: { nome: `</script><b>x${sep}y` } }));
    const corpo = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(corpo).not.toContain("<");
    expect(corpo).not.toContain(sep);
    expect(JSON.parse(corpo.replace(/&quot;/g, '"')).nome).toBe(`</script><b>x${sep}y`);
  });
});
