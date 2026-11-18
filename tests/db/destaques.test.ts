import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { como, criarBanco, inserirProduto } from "./banco";

let db: PGlite;
const CHAVE = "chave-destaques-teste";
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

const NICHOS = ["beleza", "casa", "infantil", "moda", "pets", "tech", "esporte"];
const cat: Record<string, string> = {};

/** Cria um produto publicado e disponível com desconto real (preço cai de 100 para 100 - desconto). */
async function comDesconto(nicho: string, desconto: number, extra: Record<string, unknown> = {}) {
  const id = await inserirProduto(db, { categoria_id: cat[nicho], disponibilidade: "disponivel", ...extra });
  await como(db, "admin", "update public.produtos set preco_atual = $2 where id = $1", [id, 100 - desconto]);
  return id;
}
const emDestaque = async () =>
  (await como<{ id: string; destaque_auto: boolean }>(db, "admin", "select id, destaque_auto from public.produtos where destaque and status_publicacao = 'publicado' order by id")).map((r) => r);
const previa = () => como<{ r: { produto_id: string; desconto: number; fixo: boolean; categoria: string }[] }>(db, "admin", "select public.destaques_previa() as r").then((x) => x[0].r);

beforeAll(async () => {
  db = await criarBanco();
  await como(db, "admin", "select public.sincronizar_chave_automacao($1)", [sha(CHAVE)]);
  for (const n of NICHOS) {
    const r = await como<{ id: string }>(db, "admin", "insert into public.categorias (nome, slug) values ($1, $2) returning id", [n.toUpperCase(), n]);
    cat[n] = r[0].id;
  }
});

describe("destaques automáticos (migração 0015)", () => {
  it("segurança: só administradora vê prévia e roda; anônimo e comum são recusados; configuração é só do admin", async () => {
    await expect(como(db, "anon", "select public.destaques_previa()")).rejects.toThrow(/permission denied/);
    await expect(como(db, "comum", "select public.destaques_previa()")).rejects.toThrow(/Acesso negado/);
    await expect(como(db, "comum", "select public.destaques_rodar_admin()")).rejects.toThrow(/Acesso negado/);
    await expect(como(db, "anon", "select public.destaques_calcular()")).rejects.toThrow(/permission denied/);
    await expect(como(db, "anon", "select public.destaques_aplicar()")).rejects.toThrow(/permission denied/);
    await expect(como(db, "anon", "select public.destaques_rodar_agendado('errada')")).rejects.toThrow(/Acesso negado/);
    await expect(como(db, "anon", "select * from public.destaques_config")).rejects.toThrow(/permission denied/);
    expect(await como(db, "comum", "select * from public.destaques_config")).toHaveLength(0);
    await expect(como(db, "admin", "update public.destaques_config set hora_execucao = 30")).rejects.toThrow(/check/);
  });

  it("escolhe o maior desconto de cada nicho e só os 6 maiores nichos", async () => {
    const beleza = await comDesconto("beleza", 42);
    await comDesconto("beleza", 20); // menor do mesmo nicho: fica de fora
    const casa = await comDesconto("casa", 38);
    const tech = await comDesconto("tech", 35);
    await comDesconto("moda", 33);
    await comDesconto("pets", 31);
    await comDesconto("infantil", 30);
    await comDesconto("esporte", 10); // 7º nicho: fora dos 6

    const p = await previa();
    expect(p).toHaveLength(6);
    expect(p.map((x) => x.desconto)).toEqual([42, 38, 35, 33, 31, 30]);
    expect(new Set(p.map((x) => x.categoria)).size).toBe(6);
    expect(p.map((x) => x.produto_id)).toEqual(expect.arrayContaining([beleza, casa, tech]));
    expect(await emDestaque()).toHaveLength(0); // prévia não altera nada
  });

  it("não considera rascunho, indisponível, fictício, sem desconto nem sem categoria", async () => {
    await comDesconto("esporte", 90, { status_publicacao: "rascunho" });
    await comDesconto("esporte", 90, { disponibilidade: "indisponivel" });
    await inserirProduto(db, { categoria_id: cat.esporte, disponibilidade: "disponivel" }); // sem desconto
    await como(db, "admin", "update public.produtos set categoria_id = null where id = $1", [await comDesconto("esporte", 90)]);
    expect((await previa()).map((x) => x.desconto)).toEqual([42, 38, 35, 33, 31, 30]);
  });

  it("Rodar agora marca os 6 como automáticos; rodar de novo é estável", async () => {
    const r = await como<{ r: { entraram: number; sairam: number; destaques: number } }>(db, "admin", "select public.destaques_rodar_admin() as r");
    expect(r[0].r).toMatchObject({ destaques: 6, entraram: 6, sairam: 0 });
    const d = await emDestaque();
    expect(d).toHaveLength(6);
    expect(d.every((x) => x.destaque_auto)).toBe(true);
    const de = await como<{ destaque_em: string | null }>(db, "admin", "select destaque_em from public.produtos where destaque_auto");
    expect(de.every((x) => x.destaque_em !== null)).toBe(true);

    const r2 = await como<{ r: { entraram: number; sairam: number } }>(db, "admin", "select public.destaques_rodar_admin() as r");
    expect(r2[0].r).toMatchObject({ entraram: 0, sairam: 0 });
  });

  it("na rodada seguinte, quem perdeu o desconto sai e o próximo entra", async () => {
    const novo = await comDesconto("esporte", 50); // agora o maior desconto de todos
    const atuais = await como<{ id: string }>(db, "admin", "select id from public.produtos where destaque_auto order by desconto_percentual, id limit 1");
    const saiu = atuais[0].id; // o de menor desconto entre os 6 atuais
    const r = await como<{ r: { entraram: number; sairam: number } }>(db, "admin", "select public.destaques_rodar_admin() as r");
    expect(r[0].r).toMatchObject({ entraram: 1, sairam: 1 });
    const ids = (await emDestaque()).map((x) => x.id);
    expect(ids).toContain(novo);
    expect(ids).not.toContain(saiu);
    expect(ids).toHaveLength(6);
  });

  it("destaque manual fica fixo, ocupa uma vaga e o nicho dele não entra de novo", async () => {
    // Marca à mão (admin): vira fixo, mesmo sendo de um nicho que já tem destaque automático.
    const fixo = await comDesconto("moda", 5);
    await como(db, "admin", "update public.produtos set destaque = true where id = $1", [fixo]);
    const marcado = await como<{ destaque_auto: boolean }>(db, "admin", "select destaque_auto from public.produtos where id = $1", [fixo]);
    expect(marcado[0].destaque_auto).toBe(false);

    const p = await previa();
    expect(p).toHaveLength(6);
    expect(p.filter((x) => x.fixo)).toHaveLength(1);
    expect(p.filter((x) => x.categoria === "MODA")).toHaveLength(1); // só o fixo; o automático de MODA saiu

    await como(db, "admin", "select public.destaques_rodar_admin()");
    const d = await emDestaque();
    expect(d).toHaveLength(6);
    expect(d.find((x) => x.id === fixo)?.destaque_auto).toBe(false);
    expect(d.filter((x) => x.destaque_auto)).toHaveLength(5);
  });

  it("tirar o destaque à mão e marcar à mão viram fixo; remover limpa a data", async () => {
    const auto = (await emDestaque()).find((x) => x.destaque_auto)!.id;
    await como(db, "admin", "update public.produtos set destaque = false where id = $1", [auto]);
    const r = await como<{ destaque: boolean; destaque_auto: boolean; destaque_em: string | null }>(db, "admin", "select destaque, destaque_auto, destaque_em from public.produtos where id = $1", [auto]);
    expect(r[0]).toMatchObject({ destaque: false, destaque_auto: false, destaque_em: null });
  });

  it("completa com os próximos maiores descontos quando há menos nichos do que vagas", async () => {
    const outro = await criarBanco();
    const c1 = (await como<{ id: string }>(outro, "admin", "insert into public.categorias (nome, slug) values ('AA', 'aa'), ('BB', 'bb') returning id")).map((x) => x.id);
    const ids: string[] = [];
    for (const [i, d] of [50, 40, 30, 20, 10].entries()) {
      const id = await inserirProduto(outro, { categoria_id: c1[i % 2], disponibilidade: "disponivel" });
      await como(outro, "admin", "update public.produtos set preco_atual = $2 where id = $1", [id, 100 - d]);
      ids.push(id);
    }
    const p = (await como<{ r: { desconto: number }[] }>(outro, "admin", "select public.destaques_previa() as r"))[0].r;
    expect(p.map((x) => x.desconto)).toEqual([50, 40, 30, 20, 10]); // 2 nichos + 3 complementos, nunca inventa produto
  });

  describe("agendamento semanal", () => {
    const agendado = () => como<{ r: { status: string; destaques?: number } }>(db, "anon", "select public.destaques_rodar_agendado($1) as r", [CHAVE]).then((x) => x[0].r);
    const hoje = async () => (await como<{ dow: number; h: number }>(db, "admin", "select extract(dow from now() at time zone 'America/Sao_Paulo')::int as dow, extract(hour from now() at time zone 'America/Sao_Paulo')::int as h"))[0];

    it("desligado: não roda", async () => {
      expect((await agendado()).status).toBe("fora_do_horario");
    });

    it("ligado no dia e hora certos roda uma vez só no dia; em outro dia da semana, não roda", async () => {
      const { dow } = await hoje();
      await como(db, "admin", "update public.destaques_config set ativo = true, dia_semana = $1, hora_execucao = 0 where id = 1", [(dow + 1) % 7]);
      expect((await agendado()).status).toBe("fora_do_horario"); // não é o dia

      await como(db, "admin", "update public.destaques_config set dia_semana = $1 where id = 1", [dow]);
      const r = await agendado();
      expect(r.status).toBe("ok");
      expect(r.destaques).toBe(5); // 5 automáticos + 1 fixo (manual) = 6 vagas
      expect((await agendado()).status).toBe("fora_do_horario"); // já rodou hoje

      const c = await como<{ ultima_execucao: string | null; ultimo_resultado: string | null }>(db, "admin", "select ultima_execucao, ultimo_resultado from public.destaques_config");
      expect(c[0].ultima_execucao).not.toBeNull();
      expect(c[0].ultimo_resultado).toMatch(/em destaque/);
    });

    it("antes da hora marcada não roda", async () => {
      const { dow, h } = await hoje();
      if (h >= 23) return; // sem hora futura possível hoje
      await como(db, "admin", "update public.destaques_config set dia_semana = $1, hora_execucao = $2, ultima_rodada = null where id = 1", [dow, h + 1]);
      expect((await agendado()).status).toBe("fora_do_horario");
    });
  });
});
