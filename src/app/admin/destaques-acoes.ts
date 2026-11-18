"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/admin";

const PAGINA = "/admin/automacao";
const EH_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MSG_MIGRACAO = "Os destaques automáticos precisam da migração 0015 no Supabase (supabase/migrations/0015_destaques_automaticos.sql).";
const semMigracao = (e: { code?: string; message: string }) => e.code === "42P01" || e.code === "42883" || e.code === "42703" || /destaques_/.test(e.message);
const atualizarSite = () => {
  revalidatePath("/", "layout");
};
const voltar = (caminho: string, tipo: "ok" | "erro", msg: string): never => {
  const sep = caminho.includes("?") ? "&" : "?";
  return redirect(`${caminho}${sep}${tipo}=${encodeURIComponent(msg)}`);
};

/** Liga ou desliga a rodada semanal. */
export async function alternarDestaquesAuto(fd: FormData) {
  const sb = await exigirAdmin();
  const ligar = fd.get("ativo") === "true";
  const { error } = await sb.from("destaques_config").update({ ativo: ligar, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar(PAGINA, "erro", semMigracao(error) ? MSG_MIGRACAO : `Não foi possível salvar: ${error.message}`);
  revalidatePath(PAGINA);
  return voltar(PAGINA, "ok", ligar ? "Destaques automáticos ligados." : "Destaques automáticos desligados. Os destaques atuais continuam como estão.");
}

/** Dia da semana e hora (Brasília) da rodada. */
export async function salvarDestaquesAuto(fd: FormData) {
  const sb = await exigirAdmin();
  const dia = Number(fd.get("dia"));
  const hora = Number(fd.get("hora"));
  if (!Number.isInteger(dia) || dia < 0 || dia > 6) return voltar(PAGINA, "erro", "Escolha um dia da semana.");
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) return voltar(PAGINA, "erro", "Escolha uma hora entre 0h e 23h.");
  const { error } = await sb.from("destaques_config").update({ dia_semana: dia, hora_execucao: hora, atualizado_em: new Date().toISOString() }).eq("id", 1);
  if (error) return voltar(PAGINA, "erro", semMigracao(error) ? MSG_MIGRACAO : `Não foi possível salvar: ${error.message}`);
  revalidatePath(PAGINA);
  return voltar(PAGINA, "ok", "Agenda dos destaques salva.");
}

/** "Aplicar esta rodada agora": troca os destaques automáticos na hora. Não conta como a rodada da semana. */
export async function rodarDestaquesAgora() {
  const sb = await exigirAdmin();
  const { data, error } = await sb.rpc("destaques_rodar_admin");
  if (error) return voltar(PAGINA, "erro", semMigracao(error) ? MSG_MIGRACAO : `Não foi possível aplicar: ${error.message}`);
  atualizarSite();
  const r = (data ?? {}) as { destaques?: number; entraram?: number; sairam?: number };
  return voltar(PAGINA, "ok", `Rodada aplicada: ${r.destaques ?? 0} automáticos em destaque, ${r.entraram ?? 0} novos, ${r.sairam ?? 0} saíram.`);
}

/** Botão da lista de produtos: pôr ou tirar um produto do destaque (vira destaque fixo, manual). */
export async function alternarDestaqueProduto(fd: FormData) {
  const sb = await exigirAdmin();
  const id = String(fd.get("id") ?? "");
  const poe = fd.get("destaque") === "true";
  const pedida = String(fd.get("voltar") ?? "");
  const volta = pedida.startsWith("/admin/produtos") && !pedida.startsWith("//") ? pedida : "/admin/produtos";
  if (!EH_UUID.test(id)) return voltar(volta, "erro", "Pedido inválido.");
  const { error } = await sb.from("produtos").update({ destaque: poe }).eq("id", id);
  if (error) return voltar(volta, "erro", `Não foi possível alterar: ${error.message}`);
  atualizarSite();
  return voltar(volta, "ok", poe ? "Produto em destaque (fixo: a rodada automática não troca)." : "Produto fora do destaque.");
}
