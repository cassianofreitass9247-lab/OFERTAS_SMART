import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { NOMES_DIAS, proximaExecucao } from "@/lib/automacao";
import { formatarPreco } from "@/lib/texto";
import { alternarDestaquesAuto, rodarDestaquesAgora, salvarDestaquesAuto } from "@/app/admin/destaques-acoes";

type Escolhido = { produto_id: string; nome: string; categoria: string | null; preco_atual: number; desconto: number | null; fixo: boolean };
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Bloco "Destaques da semana" da página Automação: liga/desliga, agenda, prévia dos 6 e "aplicar agora". */
export async function BlocoDestaques({ sb }: { sb: SupabaseClient<Database> }) {
  const { data: c, error } = await sb.from("destaques_config").select("*").eq("id", 1).maybeSingle();
  if (error || !c) {
    return (
      <p role="alert" className="mb-6 rounded-md border border-laranja bg-laranja-claro p-3 text-sm">
        Os destaques automáticos precisam da migração <code>0015_destaques_automaticos.sql</code> no Supabase (arquivo em <code>supabase/migrations</code>).
      </p>
    );
  }
  const { data: previa } = await sb.rpc("destaques_previa");
  const lista = (Array.isArray(previa) ? previa : []) as unknown as Escolhido[];
  const proxima = c.ativo ? proximaDaSemana(c.dia_semana, c.hora_execucao, c.ultima_rodada) : null;

  return (
    <section aria-label="Destaques da semana" className="mb-6 rounded-lg border border-linha bg-white p-4" data-testid="destaques">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-[75ch]">
          <h2 className="font-titulo text-xl font-black">Destaques da semana</h2>
          <p className="mt-1 text-sm text-cinza">
            Uma vez por semana o site escolhe os <strong>6 produtos com maior desconto no momento</strong>, cada um de um nicho (categoria) diferente, e coloca em &ldquo;Em destaque&rdquo; na
            página inicial. Os produtos escolhidos aparecem com a estrela em <Link href="/admin/produtos?destaque=1" className="underline">Produtos</Link>.
          </p>
        </div>
        <form action={alternarDestaquesAuto} className="flex items-center gap-3">
          <span className="text-sm font-extrabold" data-testid="destaques-situacao">{c.ativo ? "Ligado" : "Desligado"}</span>
          <input type="hidden" name="ativo" value={String(!c.ativo)} />
          <button type="submit" className={c.ativo ? "botao-secundario" : "botao"}>{c.ativo ? "Desligar" : "Ligar"}</button>
        </form>
      </div>

      <form action={salvarDestaquesAuto} className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="dest-dia" className="rotulo">Dia da rodada</label>
          <select id="dest-dia" name="dia" defaultValue={String(c.dia_semana)} className="campo w-auto">
            {NOMES_DIAS.map((n, i) => <option key={n} value={i}>{n === "domingo" || n === "sábado" ? n[0].toUpperCase() + n.slice(1) : `${n[0].toUpperCase()}${n.slice(1)}-feira`}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="dest-hora" className="rotulo">Hora (Brasília)</label>
          <select id="dest-hora" name="hora" defaultValue={String(c.hora_execucao)} className="campo w-auto">
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>)}
          </select>
        </div>
        <button type="submit" className="botao">Salvar</button>
      </form>
      <p className="mt-3 text-sm" data-testid="destaques-proxima">
        Próxima rodada: <strong>{c.ativo ? proxima ?? "—" : "desligado"}</strong>
        <span className="text-cinza"> · Última: {c.ultima_execucao ? `${quando(c.ultima_execucao)}, ${c.ultimo_resultado ?? ""}` : "ainda não rodou"}</span>
      </p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-cinza">
        <li>Entram só produtos publicados, disponíveis, não fictícios e com desconto real registrado pelo Radar de ofertas.</li>
        <li>Um produto por nicho. Se houver menos nichos com desconto do que vagas, completa com os próximos maiores descontos.</li>
        <li>Produtos que você marcou à mão ficam como &ldquo;Fixo&rdquo;: a rodada não troca nem remove, mas eles ocupam vagas dos 6.</li>
        <li>Desligar não remove os destaques que já estão no ar.</li>
      </ul>

      <h3 className="mt-5 mb-2 font-titulo text-lg font-black">Prévia da próxima rodada (se rodasse agora)</h3>
      {lista.length === 0 ? (
        <p className="rounded-md border border-dashed border-linha p-4 text-sm text-cinza">
          Nenhum produto elegível agora: é preciso ter produtos publicados, disponíveis e com queda de preço registrada.
        </p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" data-testid="destaques-previa">
          {lista.map((e) => (
            <li key={e.produto_id} className={`flex flex-col gap-1 rounded-lg border p-3 ${e.fixo ? "border-tinta bg-[#fffbea]" : "border-linha bg-white"}`}>
              <span className="text-[11px] font-black tracking-wide text-cinza uppercase">{e.categoria ?? "Sem categoria"}{e.fixo ? " · Fixo" : ""}</span>
              <span className="text-sm leading-snug font-bold">{e.nome}</span>
              <span className="mt-auto flex items-center justify-between">
                <span className="preco font-extrabold">{formatarPreco(e.preco_atual)}</span>
                {e.desconto !== null && <span className="rounded-md border-[1.5px] border-tinta bg-neon px-1.5 text-xs font-black text-tinta italic">-{e.desconto}%</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <form action={rodarDestaquesAgora} className="mt-3">
        <button type="submit" className="botao" disabled={lista.length === 0}>Aplicar esta rodada agora</button>
        <span className="ml-3 text-xs text-cinza">Troca os destaques automáticos na hora. Não conta como a rodada da semana.</span>
      </form>
    </section>
  );
}

/** Próxima rodada semanal (Brasília), em texto. Hoje só vale se a hora ainda não passou ou se hoje ainda não rodou. */
function proximaDaSemana(dia: number, hora: number, ultimaRodada: string | null): string | null {
  const p = proximaExecucao([dia], hora, Date.now(), ultimaRodada);
  return p ? p.texto : null;
}
