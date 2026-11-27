/** Dados estruturados (schema.org). O "<" é escapado para o texto nunca fechar o <script> antes da hora. */
const SEPARADORES = new RegExp("[" + String.fromCharCode(0x2028, 0x2029) + "]", "g");

export function JsonLd({ dados }: { dados: Record<string, unknown> | Record<string, unknown>[] }) {
  const json = JSON.stringify(dados)
    .replace(/</g, "\\u003c")
    .replace(SEPARADORES, (c) => "\\u" + c.charCodeAt(0).toString(16));
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
