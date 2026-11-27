import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { alternarBlackFriday, salvarPeriodoBlackFriday } from "@/app/admin/natal-acoes";

const br = (iso: string) => iso.split("-").reverse().join("/");

/** Bloco "Black Friday" da página Automação: liga/desliga e período do tema. */
export async function BlocoBlackFriday({ sb }: { sb: SupabaseClient<Database> }) {
  const { data: c, error } = await sb.from("tema_config").select("*").eq("id", 1).maybeSingle();
  if (error || !c || c.bf_ativo === undefined) {
    return (
      <p role="alert" className="mb-6 rounded-md border border-laranja bg-laranja-claro p-3 text-sm">
        O tema Black Friday precisa da migração <code>0017_tema_black_friday.sql</code> no Supabase (arquivo em <code>supabase/migrations</code>).
      </p>
    );
  }
  const { data: tema } = await sb.rpc("tema_ativo");
  const situacao = tema === "black-friday" ? "No ar agora" : c.bf_ativo ? (tema === "natal" ? "Ligado, mas o Natal está no ar" : "Ligado, fora do período") : "Desligado";

  return (
    <section aria-label="Tema Black Friday" className="mb-6 rounded-lg border border-linha bg-white p-4" data-testid="black-friday">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-[75ch]">
          <h2 className="font-titulo text-xl font-black">Black Friday</h2>
          <p className="mt-1 text-sm text-cinza">
            Faixa neon no topo, chuva leve de &ldquo;%&rdquo; na página inicial, chip &ldquo;Black Friday&rdquo; no menu, seta nos selos de desconto, etiqueta nos cartões e o Radar de
            ofertas em modo escuro. Nenhum preço ou desconto muda por causa do tema, e não há contagem regressiva. Se o período cruzar com o do Natal, vale o Natal.
          </p>
        </div>
        <form action={alternarBlackFriday} className="flex items-center gap-3">
          <span className="text-sm font-extrabold" data-testid="bf-situacao">{situacao}</span>
          <input type="hidden" name="ativo" value={String(!c.bf_ativo)} />
          <button type="submit" className={c.bf_ativo ? "botao-secundario" : "botao"}>{c.bf_ativo ? "Desligar" : "Ligar"}</button>
        </form>
      </div>

      <form action={salvarPeriodoBlackFriday} className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="bf-inicio" className="rotulo">Começa em</label>
          <input id="bf-inicio" name="inicio" type="date" required defaultValue={c.bf_inicio} className="campo" />
        </div>
        <div>
          <label htmlFor="bf-fim" className="rotulo">Sai sozinho em</label>
          <input id="bf-fim" name="fim" type="date" required defaultValue={c.bf_fim} className="campo" />
        </div>
        <button type="submit" className="botao-secundario">Salvar período</button>
      </form>
      <p className="mt-2 text-xs text-cinza">
        O tema fica de {br(c.bf_inicio)} até o dia anterior a {br(c.bf_fim)} (horário de Brasília). Fora desse período, ou desligado, o site fica com o visual normal.
      </p>
    </section>
  );
}
