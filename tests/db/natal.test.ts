import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { como, criarBanco } from "./banco";

let db: PGlite;
const ativo = async () => (await como<{ r: boolean }>(db, "anon", "select public.modo_natal_ativo() as r"))[0].r;
const config = (ligado: boolean, inicioDias: number, fimDias: number) =>
  como(
    db,
    "admin",
    `update public.tema_config set natal_ativo = $1,
       natal_inicio = (now() at time zone 'America/Sao_Paulo')::date + $2::int,
       natal_fim = (now() at time zone 'America/Sao_Paulo')::date + $3::int`,
    [ligado, inicioDias, fimDias],
  );

beforeAll(async () => {
  db = await criarBanco();
});

describe("Modo Natal (migração 0016)", () => {
  it("nasce desligado e o visitante anônimo só consegue perguntar se está ativo", async () => {
    expect(await ativo()).toBe(false);
    await expect(como(db, "anon", "select * from public.tema_config")).rejects.toThrow(/permission denied/);
    await expect(como(db, "anon", "update public.tema_config set natal_ativo = true")).rejects.toThrow(/permission denied/);
    expect(await como(db, "comum", "select * from public.tema_config")).toHaveLength(0);
    await como(db, "comum", "update public.tema_config set natal_ativo = true");
    expect(await ativo()).toBe(false); // usuária comum não altera nada
  });

  it("só a administradora altera, e o período precisa ter fim depois do início", async () => {
    await como(db, "admin", "update public.tema_config set natal_ativo = true");
    await expect(como(db, "admin", "update public.tema_config set natal_fim = natal_inicio")).rejects.toThrow(/check/);
    await como(db, "admin", "update public.tema_config set natal_ativo = false");
  });

  it("liga só dentro do período: antes do início, no último dia e no dia do fim", async () => {
    await config(false, -1, 1);
    expect(await ativo()).toBe(false); // desligado, mesmo dentro do período
    await config(true, -1, 1);
    expect(await ativo()).toBe(true); // ligado e dentro do período
    await config(true, 0, 1);
    expect(await ativo()).toBe(true); // no primeiro dia já vale
    await config(true, 1, 3);
    expect(await ativo()).toBe(false); // ainda não começou
    await config(true, -3, 0);
    expect(await ativo()).toBe(false); // o dia do fim já sai do ar
    await config(true, -3, -1);
    expect(await ativo()).toBe(false); // já passou
  });
});
