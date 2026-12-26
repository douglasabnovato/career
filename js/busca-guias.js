/* busca-guias.js — busca nos guias de carreira (guias/busca.json), em funções puras com teste. */

import { normalizar } from "./utils.js";

const RAIO = 70; /* letras de cada lado da palavra no trecho mostrado */

/* Procura todas as palavras do termo em cada seção. A seção que tem o termo no título vem antes.
   Devolve [{ slug, guia, id, titulo, trecho }]. */
export function buscarNosGuias(guias, termo) {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length) return [];
  const achados = [];
  for (const g of guias) {
    for (const s of g.secoes) {
      const titulo = normalizar(`${s.titulo} ${g.titulo}`);
      const tudo = `${titulo} ${normalizar(s.texto)}`;
      if (!palavras.every((p) => tudo.includes(p))) continue;
      /* Só o nome do guia não basta: senão, todas as seções dele apareceriam. */
      const naSecao = normalizar(`${s.titulo} ${s.texto}`);
      if (!palavras.some((p) => naSecao.includes(p))) continue;
      const peso = palavras.filter((p) => normalizar(s.titulo).includes(p)).length;
      achados.push({ slug: g.slug, guia: g.titulo, id: s.id, titulo: s.titulo, trecho: recortar(s.texto, palavras), peso });
    }
  }
  return achados.sort((a, b) => b.peso - a.peso).map(({ slug, guia, id, titulo, trecho }) => ({ slug, guia, id, titulo, trecho }));
}

/* Trecho do texto em volta da primeira palavra achada, sem cortar palavra no meio. */
export function recortar(texto, palavras) {
  const base = normalizar(texto);
  /* Se tirar os acentos mudou o tamanho, as posições não batem: mostra o começo. */
  const posicoes = base.length === texto.length ? palavras.map((p) => base.indexOf(p)).filter((i) => i >= 0) : [];
  const meio = posicoes.length ? Math.min(...posicoes) : 0;
  let inicio = Math.max(0, meio - RAIO);
  let fim = Math.min(texto.length, meio + RAIO);
  if (inicio > 0) inicio = texto.indexOf(" ", inicio) + 1 || inicio;
  if (inicio > meio) inicio = meio;
  if (fim < texto.length) fim = Math.max(texto.lastIndexOf(" ", fim), meio + 1);
  return `${inicio > 0 ? "… " : ""}${texto.slice(inicio, fim).trim()}${fim < texto.length ? " …" : ""}`;
}

export function textoDoEstado(total) {
  if (total === 0) return "Nada encontrado. Tente outra palavra.";
  return total === 1 ? "1 trecho encontrado." : `${total} trechos encontrados.`;
}

/* Fim de busca-guias.js */
