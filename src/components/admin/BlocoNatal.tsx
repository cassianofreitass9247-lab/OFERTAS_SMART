import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { alternarModoNatal, salvarPeriodoNatal } from "@/app/admin/natal-acoes";

const br = (iso: string) => iso.split("-").reverse().join("/");

/** Bloco "Modo Natal" da página Automação: liga/desliga e período dos enfeites do site. */
export async function BlocoNatal({ sb }: { sb: SupabaseClient<Database> }) {
  const { data: c, error } = await sb.from("tema_config").select("*").eq("id", 1).maybeSingle();
  if (error || !c) {
    return (
      <p role="alert" className="mb-6 rounded-md border border-laranja bg-laranja-claro p-3 text-sm">
        O Modo Natal precisa da migração <code>0016_modo_natal.sql</code> no Supabase (arquivo em <code>supabase/migrations</code>).
      </p>
    );
  }
  const { data: noAr } = await sb.rpc("modo_natal_ativo");
  const situacao = noAr === true ? "No ar agora" : c.natal_ativo ? "Ligado, fora do período" : "Desligado";

  return (
    <section aria-label="Modo Natal" className="mb-6 rounded-lg border border-linha bg-white p-4" data-testid="natal">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-[75ch]">
          <h2 className="font-titulo text-xl font-black">Modo Natal</h2>
          <p className="mt-1 text-sm text-cinza">
            Luzes no topo do site, neve leve na página inicial, chip e seção &ldquo;Natal 2026&rdquo;, estrela nos selos de desconto e laço nos cartões. Nenhum preço, desconto ou
            prazo muda por causa do tema, e quem usa &ldquo;reduzir movimento&rdquo; no aparelho não vê neve nem brilho.
          </p>
        </div>
        <form action={alternarModoNatal} className="flex items-center gap-3">
          <span className="text-sm font-extrabold" data-testid="natal-situacao">{situacao}</span>
          <input type="hidden" name="ativo" value={String(!c.natal_ativo)} />
          <button type="submit" className={c.natal_ativo ? "botao-secundario" : "botao"}>{c.natal_ativo ? "Desligar" : "Ligar"}</button>
        </form>
      </div>

      <form action={salvarPeriodoNatal} className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="natal-inicio" className="rotulo">Começa em</label>
          <input id="natal-inicio" name="inicio" type="date" required defaultValue={c.natal_inicio} className="campo" />
        </div>
        <div>
          <label htmlFor="natal-fim" className="rotulo">Sai sozinho em</label>
          <input id="natal-fim" name="fim" type="date" required defaultValue={c.natal_fim} className="campo" />
        </div>
        <button type="submit" className="botao-secundario">Salvar período</button>
      </form>
      <p className="mt-2 text-xs text-cinza">
        Os enfeites ficam de {br(c.natal_inicio)} até o dia anterior a {br(c.natal_fim)} (horário de Brasília). Fora desse período, ou desligado, o site fica com o visual normal.
      </p>
    </section>
  );
}
