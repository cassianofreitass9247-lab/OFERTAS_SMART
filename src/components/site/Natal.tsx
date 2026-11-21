// Enfeites do Modo Natal. Só desenho: nenhum preço, desconto ou prazo muda por causa do tema.

const LUZES = 64;
const FLOCOS = 26;

/** Fio de luzes no topo do site, nas cores da marca. Decorativo. */
export function NatalLuzes() {
  return (
    <div aria-hidden="true" className="vm-luzes">
      {Array.from({ length: LUZES }, (_, k) => (
        <span key={k} className="vm-luz">
          <i style={{ ["--d" as string]: `${((k * 0.43) % 3.2).toFixed(2)}s` }} />
        </span>
      ))}
    </div>
  );
}

/** Neve leve para o fundo da apresentação (pai com position: relative). Valores fixos: a página renderiza igual no servidor e no navegador. */
export function NatalNeve() {
  let n = 7;
  const sorteio = (min: number, max: number) => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return min + (n % (max - min + 1));
  };
  const tamanhos = [4, 5, 6, 7, 9];
  const opacidades = [0.6, 0.75, 0.9];
  return (
    <div aria-hidden="true" className="vm-neve">
      {Array.from({ length: FLOCOS }, (_, k) => {
        const t = tamanhos[sorteio(0, 4)];
        return (
          <b
            key={k}
            style={{
              left: `${sorteio(1, 99)}%`,
              width: t,
              height: t,
              opacity: opacidades[sorteio(0, 2)],
              animationDuration: `${sorteio(11, 19)}s`,
              animationDelay: `-${sorteio(0, 19)}s`,
              ["--dx" as string]: `${sorteio(-60, 60)}px`,
            }}
          />
        );
      })}
    </div>
  );
}

export function IconeArvore({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1.5l5 7h-2.8l4.3 6h-4.6l4.1 5.5H6l4.1-5.5H5.5l4.3-6H7z" />
      <rect x="10.5" y="20" width="3" height="3" rx=".6" />
    </svg>
  );
}
