// Enfeites do tema Black Friday. Só desenho: nenhum preço, desconto ou prazo muda por causa do tema.

const PECAS = 18;

/** Faixa neon no topo do site. Decorativa. */
export function BfFaixa() {
  return (
    <div aria-hidden="true" className="vm-bf-faixa">
      <b>BLACK FRIDAY</b>
      <span>desconto só quando o preço caiu de verdade</span>
    </div>
  );
}

/** Chuva leve de "%" para o fundo da apresentação (pai com position: relative). Valores fixos: a página renderiza igual no servidor e no navegador. */
export function BfChuva() {
  let n = 11;
  const sorteio = (min: number, max: number) => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return min + (n % (max - min + 1));
  };
  const tamanhos = [14, 18, 22, 28];
  return (
    <div aria-hidden="true" className="vm-bf-chuva">
      {Array.from({ length: PECAS }, (_, k) => {
        const claro = sorteio(0, 2) < 2;
        return (
          <i
            key={k}
            style={{
              left: `${sorteio(1, 98)}%`,
              fontSize: tamanhos[sorteio(0, 3)],
              color: claro ? "#fff" : "#1c0152",
              opacity: claro ? [0.28, 0.4, 0.5][sorteio(0, 2)] : [0.14, 0.2][sorteio(0, 1)],
              animationDuration: `${sorteio(13, 22)}s`,
              animationDelay: `-${sorteio(0, 22)}s`,
              ["--dx" as string]: `${sorteio(-40, 40)}px`,
              ["--r0" as string]: `${sorteio(-25, 25)}deg`,
              ["--r1" as string]: `${sorteio(-60, 60)}deg`,
            }}
          >
            %
          </i>
        );
      })}
    </div>
  );
}

export function IconeBf({ tamanho = 20 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M3 12.5V4h8.5L21 13.5 13.5 21z" />
      <circle cx="7.5" cy="8.5" r="1.4" fill="currentColor" />
    </svg>
  );
}
