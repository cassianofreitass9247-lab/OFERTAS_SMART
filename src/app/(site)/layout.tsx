import Link from "next/link";
import {
  IconeBusca,
  IconeCategoria,
  IconeCupom,
  IconeEscudo,
  IconeEtiqueta,
  IconeInstagram,
  IconeQueda,
  IconeRelogio,
  IconeSino,
  Marca,
  PorOfertaSmart,
} from "@/components/site/Icones";
import { BfFaixa, IconeBf } from "@/components/site/BlackFriday";
import { IconeArvore, NatalLuzes } from "@/components/site/Natal";
import { ContadorSalvos, SalvosProvider } from "@/components/site/Salvos";
import { bancoConfigurado, INSTAGRAM_URL, NOME_SITE, TELEGRAM_URL } from "@/lib/config";
import type { Categoria } from "@/lib/database.types";
import { listarCategorias, listarCupons, temaAtivo } from "@/lib/dados";
import { F, MARCA } from "@/lib/marca";

const MAX_CATEGORIAS_NO_MENU = 8;

const SLUG_NATAL = "natal-2026";

async function categoriasDoMenu(natal: boolean): Promise<{ lista: Categoria[]; temMais: boolean; natal: Categoria | null }> {
  try {
    const todas = await listarCategorias();
    // Com o Modo Natal ligado, "Natal 2026" ganha o chip próprio e sai da fila comum.
    const chipNatal = natal ? (todas.find((c) => c.slug === SLUG_NATAL) ?? null) : null;
    const comuns = chipNatal ? todas.filter((c) => c.id !== chipNatal.id) : todas;
    return { lista: comuns.slice(0, MAX_CATEGORIAS_NO_MENU), temMais: comuns.length > MAX_CATEGORIAS_NO_MENU, natal: chipNatal };
  } catch {
    return { lista: [], temMais: false, natal: null }; // o menu não derruba a página se o banco oscilar
  }
}

async function temCuponsVigentes(): Promise<boolean> {
  try {
    return (await listarCupons(1)).length > 0;
  } catch {
    return false; // o menu não derruba a página se o banco oscilar
  }
}

export default async function LayoutSite({ children }: { children: React.ReactNode }) {
  const tema = await temaAtivo();
  const natal = tema === "natal";
  const bf = tema === "black-friday";
  const [{ lista: categorias, temMais, natal: categoriaNatal }, comCupons] = await Promise.all([categoriasDoMenu(natal), temCuponsVigentes()]);
  const chamada = TELEGRAM_URL
    ? { href: TELEGRAM_URL, rotulo: "Receber ofertas", icone: <IconeSino /> }
    : { href: INSTAGRAM_URL, rotulo: "Seguir no Instagram", icone: <IconeInstagram tamanho={18} /> };

  return (
    <SalvosProvider>
      <div data-natal={natal ? "on" : undefined} data-bf={bf ? "on" : undefined} className="min-h-screen overflow-x-clip bg-white text-tinta">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-white focus:p-3">
          Pular para o conteúdo
        </a>

        <div className="bg-tinta text-white">
          <p className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 py-2.5 text-center text-sm font-semibold sm:px-8">
            <span className="inline-flex items-center gap-2">
              <IconeEscudo />
              Só links oficiais da Shopee
            </span>
            <span className="hidden items-center gap-2 md:inline-flex">
              <IconeQueda />
              Desconto só quando o preço cai de verdade
            </span>
            <span className="hidden items-center gap-2 md:inline-flex">
              <IconeRelogio />
              Ofertas novas todo dia
            </span>
          </p>
        </div>
        {natal && <NatalLuzes />}
        {bf && <BfFaixa />}

        <header className="sticky top-0 z-50 border-b-[3px] border-tinta bg-neon">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-7 gap-y-3 px-4 pt-3.5 sm:px-8">
            <Link href="/" className="vm-logo flex items-center gap-3 text-tinta no-underline" aria-label={`${NOME_SITE}, página inicial`}>
              <span className="vm-marca block flex-none origin-[50%_90%] drop-shadow-[3px_3px_0_#1c0152]">
                <Marca tamanho={52} />
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-titulo text-2xl font-black tracking-[-0.04em] sm:text-3xl">{NOME_SITE}</span>
                <span className="mt-2 flex items-center gap-2.5">
                  <PorOfertaSmart />
                  <span className="hidden text-[13px] font-bold lg:block">achadinhos da Shopee garimpados por mim</span>
                </span>
              </span>
            </Link>

            <form
              action="/ofertas"
              role="search"
              className="vm-busca order-3 flex min-h-[50px] w-full min-w-0 items-center gap-2.5 rounded-full border-[2.5px] border-tinta bg-white py-0 pr-1.5 pl-4 md:order-none md:w-auto md:flex-1"
            >
              <IconeBusca />
              <label htmlFor="busca" className="sr-only">
                Buscar achadinho
              </label>
              <input
                id="busca"
                name="q"
                type="search"
                maxLength={80}
                placeholder="Buscar achadinho: air fryer, fone, bolsa…"
                className="h-11 min-w-0 flex-1 border-0 bg-transparent text-base text-tinta placeholder:text-cinza"
              />
              <button type="submit" className="vm-btn min-h-10 flex-none cursor-pointer rounded-full bg-tinta px-4 text-[15px] font-bold text-white">
                Buscar
              </button>
            </form>

            <div className="ml-auto flex items-center gap-2.5">
              <Link
                href="/#moni"
                className="vm-navlink hidden xl:inline-flex min-h-11 flex-none items-center gap-2.5 rounded-full border-[2.5px] border-tinta bg-white py-0 pr-4 pl-1 text-[15px] font-bold text-tinta no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MARCA.foto} alt="" width={32} height={32} className="size-8 rounded-full border-2 border-tinta object-cover object-[center_15%]" />
                Quem é {F.a}
              </Link>
              <ContadorSalvos />
              <a
                href={chamada.href}
                target="_blank"
                rel="noopener"
                className="vm-btn hidden min-h-[50px] items-center gap-2 rounded-full bg-tinta px-5 font-bold text-white no-underline shadow-branco md:inline-flex"
              >
                {chamada.icone}
                {chamada.rotulo}
              </a>
            </div>

            <nav aria-label="Principal" className="vm-sem-barra vm-nav-fade -mx-1 flex basis-full gap-2 overflow-x-auto px-1 pt-1 pb-3.5 md:flex-wrap md:overflow-visible">
              <Link
                href="/promocoes"
                className="vm-btn inline-flex min-h-11 flex-none items-center gap-2.5 rounded-full border-[2.5px] border-tinta bg-tinta px-4 text-[15px] font-bold text-white no-underline"
              >
                <span className="vm-pulso size-2.5 rounded-full bg-sol" />
                Radar de ofertas
              </Link>
              {categoriaNatal && (
                <Link
                  href={`/categorias/${categoriaNatal.slug}`}
                  className="vm-btn inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-tinta bg-tinta px-4 text-[15px] font-extrabold text-sol no-underline"
                >
                  <IconeArvore />
                  {categoriaNatal.nome}
                </Link>
              )}
              {bf && (
                <Link
                  href="/promocoes"
                  className="vm-btn inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-bf bg-bf px-4 text-[15px] font-extrabold text-sol no-underline"
                >
                  <IconeBf />
                  Black Friday
                </Link>
              )}
              {comCupons && (
                <Link
                  href="/cupons"
                  className="vm-navlink inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-tinta bg-sol px-4 text-[15px] font-extrabold text-tinta no-underline"
                >
                  <IconeCupom />
                  Cupons
                </Link>
              )}
              {categorias.map((c) => (
                <Link
                  key={c.id}
                  href={`/categorias/${c.slug}`}
                  className="vm-navlink inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-tinta bg-white px-4 text-[15px] font-bold text-tinta no-underline"
                >
                  <IconeCategoria slug={c.slug} />
                  {c.nome}
                </Link>
              ))}
              {temMais && (
                <Link
                  href="/categorias"
                  className="vm-navlink inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-tinta bg-white px-4 text-[15px] font-bold text-tinta no-underline"
                >
                  Todas as categorias
                </Link>
              )}
              <Link
                href="/ofertas?ate=50"
                className="vm-navlink inline-flex min-h-11 flex-none items-center gap-2 rounded-full border-[2.5px] border-tinta bg-sol px-4 text-[15px] font-extrabold text-tinta no-underline"
              >
                <IconeEtiqueta />
                Até R$ 50
              </Link>
              <Link
                href="/#moni"
                className="vm-navlink inline-flex xl:hidden min-h-11 flex-none items-center gap-2.5 rounded-full border-[2.5px] border-tinta bg-white py-0 pr-4 pl-1 text-[15px] font-bold text-tinta no-underline"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={MARCA.foto} alt="" width={32} height={32} className="size-8 rounded-full border-2 border-tinta object-cover object-[center_15%]" />
                Quem é {F.a}
              </Link>
            </nav>
          </div>
        </header>

        {!bancoConfigurado() && (
          <p role="status" className="bg-sol px-4 py-3 text-center text-sm font-bold text-tinta">
            Configuração pendente: o banco de dados ainda não foi conectado, por isso nenhuma oferta aparece.
          </p>
        )}

        <main id="conteudo">{children}</main>

        <footer className="bg-tinta text-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-12 sm:px-8">
            <span className="flex items-center gap-3">
              <Marca tamanho={40} />
              <span className="font-titulo text-2xl font-black text-neon">{NOME_SITE}</span>
            </span>
            {natal && (
              <p className="inline-flex w-fit items-center gap-2 rounded-full bg-sol px-3.5 py-1 text-[15px] font-black text-tinta">
                <IconeArvore tamanho={18} />
                Boas festas {F.da} e da Vitrine!
              </p>
            )}
            {bf && (
              <p className="inline-flex w-fit items-center gap-2 rounded-full bg-sol px-3.5 py-1 text-[15px] font-black text-tinta">
                <IconeBf tamanho={18} />
                Black Friday sem pegadinha: só mostramos desconto quando o preço caiu no nosso histórico.
              </p>
            )}
            <p className="max-w-[70ch] text-[15px] leading-relaxed text-[#d7c8f5]">
              Este site usa links de afiliado: se você comprar por um link daqui, posso receber uma comissão da Shopee, sem custo extra para você. Preços,
              condições e estoque podem mudar a qualquer momento; vale sempre o que aparece na Shopee na hora da compra. {F.siteComArtigo} é independente e não
              pertence à Shopee.
            </p>
            <nav aria-label="Institucional" className="flex flex-wrap gap-x-6 gap-y-3 text-[15px]">
              <Link href="/pedir" className="text-white underline">Pede {F.pra}</Link>
              <Link href="/afiliados" className="text-white underline">Links de afiliado</Link>
              <Link href="/privacidade" className="text-white underline">Política de privacidade</Link>
              <Link href="/termos" className="text-white underline">Termos de uso</Link>
              <Link href="/contato" className="text-white underline">Contato</Link>
            </nav>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/15 pt-6 text-sm text-[#d7c8f5]">
              Site feito com a tecnologia
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ofertasmart/logo-negativa.png" alt="OfertaSmart" width={150} height={41} className="h-auto w-[150px]" />
              <span>por CF Solutions</span>
            </p>
          </div>
        </footer>
      </div>
    </SalvosProvider>
  );
}
