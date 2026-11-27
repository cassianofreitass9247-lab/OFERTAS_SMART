"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/admin";
import { dataValida } from "@/lib/natal";

const PAGINA = "/admin/automacao";
const MSG_MIGRACAO = "O Modo Natal precisa da migração 0016 no Supabase (supabase/migrations/0016_modo_natal.sql).";
const MSG_MIGRACAO_BF = "O tema Black Friday precisa da migração 0017 no Supabase (supabase/migrations/0017_tema_black_friday.sql).";
const semMigracao = (e: { code?: string; message: string }) => e.code === "42P01" || e.code === "42883" || e.code === "42703" || /tema_config|modo_natal|tema_ativo|bf_/.test(e.message);
const voltar = (tipo: "ok" | "erro", msg: string): never => redirect(`${PAGINA}?${tipo}=${encodeURIComponent(msg)}`);
const atualizarSite = () => {
  revalidatePath("/", "layout");
  revalidatePath(PAGINA);
};

/** Liga ou desliga o Modo Natal. Ligado, os enfeites só aparecem dentro do período escolhido. */
export async function alternarModoNatal(fd: FormData) {
  const sb = await exigirAdmin();
  const ligar = fd.get("ativo") === "true";
  const { error } = await sb.from("tema_config").update({ natal_ativo: ligar, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar("erro", semMigracao(error) ? MSG_MIGRACAO : `Não foi possível salvar: ${error.message}`);
  atualizarSite();
  return voltar("ok", ligar ? "Modo Natal ligado. Os enfeites aparecem dentro do período escolhido." : "Modo Natal desligado. O site voltou ao visual normal.");
}

/** Período do Modo Natal: começa no primeiro dia e sai sozinho no dia do fim (Brasília). */
export async function salvarPeriodoNatal(fd: FormData) {
  const sb = await exigirAdmin();
  const inicio = String(fd.get("inicio") ?? "");
  const fim = String(fd.get("fim") ?? "");
  if (!dataValida(inicio) || !dataValida(fim)) return voltar("erro", "Informe as duas datas.");
  if (fim <= inicio) return voltar("erro", "O dia em que os enfeites saem precisa ser depois do dia em que começam.");
  const { error } = await sb.from("tema_config").update({ natal_inicio: inicio, natal_fim: fim, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar("erro", semMigracao(error) ? MSG_MIGRACAO : `Não foi possível salvar: ${error.message}`);
  atualizarSite();
  return voltar("ok", "Período do Modo Natal salvo.");
}

/** Liga ou desliga o tema Black Friday. Ligado, só aparece dentro do período escolhido. */
export async function alternarBlackFriday(fd: FormData) {
  const sb = await exigirAdmin();
  const ligar = fd.get("ativo") === "true";
  const { error } = await sb.from("tema_config").update({ bf_ativo: ligar, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar("erro", semMigracao(error) ? MSG_MIGRACAO_BF : `Não foi possível salvar: ${error.message}`);
  atualizarSite();
  return voltar("ok", ligar ? "Tema Black Friday ligado. Aparece dentro do período escolhido." : "Tema Black Friday desligado. O site voltou ao visual normal.");
}

/** Período do tema Black Friday: começa no primeiro dia e sai sozinho no dia do fim (Brasília). */
export async function salvarPeriodoBlackFriday(fd: FormData) {
  const sb = await exigirAdmin();
  const inicio = String(fd.get("inicio") ?? "");
  const fim = String(fd.get("fim") ?? "");
  if (!dataValida(inicio) || !dataValida(fim)) return voltar("erro", "Informe as duas datas.");
  if (fim <= inicio) return voltar("erro", "O dia em que o tema sai precisa ser depois do dia em que começa.");
  const { error } = await sb.from("tema_config").update({ bf_inicio: inicio, bf_fim: fim, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar("erro", semMigracao(error) ? MSG_MIGRACAO_BF : `Não foi possível salvar: ${error.message}`);
  atualizarSite();
  return voltar("ok", "Período da Black Friday salvo.");
}
