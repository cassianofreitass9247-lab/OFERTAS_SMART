import { describe, expect, it } from "vitest";
import { dataValida } from "@/lib/natal";

describe("dataValida (período do Modo Natal)", () => {
  it("aceita datas reais e recusa o resto", () => {
    expect(dataValida("2026-12-01")).toBe(true);
    expect(dataValida("2026-12-26")).toBe(true);
    expect(dataValida("2028-02-29")).toBe(true);
    expect(dataValida("2026-02-29")).toBe(false);
    expect(dataValida("2026-02-31")).toBe(false);
    expect(dataValida("2026-13-01")).toBe(false);
    expect(dataValida("26/12/2026")).toBe(false);
    expect(dataValida("")).toBe(false);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IconeArvore, NatalLuzes, NatalNeve } from "@/components/site/Natal";

describe("enfeites do Modo Natal", () => {
  it("luzes e neve são decorativas (escondidas de leitor de tela) e não carregam texto", () => {
    const luzes = renderToStaticMarkup(createElement(NatalLuzes));
    const neve = renderToStaticMarkup(createElement(NatalNeve));
    expect(luzes).toContain('aria-hidden="true"');
    expect((luzes.match(/class="vm-luz"/g) ?? []).length).toBe(64);
    expect(neve).toContain('aria-hidden="true"');
    expect((neve.match(/<b /g) ?? []).length).toBe(26);
    expect(luzes.replace(/<[^>]+>/g, "")).toBe("");
    expect(neve.replace(/<[^>]+>/g, "")).toBe("");
    expect(renderToStaticMarkup(createElement(IconeArvore))).toContain('aria-hidden="true"');
  });

  it("a neve é igual a cada renderização (sem diferença entre servidor e navegador)", () => {
    expect(renderToStaticMarkup(createElement(NatalNeve))).toBe(renderToStaticMarkup(createElement(NatalNeve)));
  });
});

import { BfChuva, BfFaixa, IconeBf } from "@/components/site/BlackFriday";

describe("enfeites do tema Black Friday", () => {
  it("faixa e chuva são decorativas, e a chuva é igual a cada renderização", () => {
    const faixa = renderToStaticMarkup(createElement(BfFaixa));
    const chuva = renderToStaticMarkup(createElement(BfChuva));
    expect(faixa).toContain('aria-hidden="true"');
    expect(chuva).toContain('aria-hidden="true"');
    expect((chuva.match(/<i /g) ?? []).length).toBe(18);
    expect(chuva).toBe(renderToStaticMarkup(createElement(BfChuva)));
    expect(renderToStaticMarkup(createElement(IconeBf))).toContain('aria-hidden="true"');
  });
});
