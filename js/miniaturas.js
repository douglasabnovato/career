/* miniaturas.js — troca a foto grande de assets/thumb_* pela miniatura WebP gerada (assets/miniaturas/).
   As fotos têm 1.650 px e cerca de 200 KB; o card as mostra com 235 px. Outros endereços (API, ícone do Google) passam
   como estão. Para gerar as de uma foto nova: node scripts/miniaturas-career.mjs, no learntech-content. */

const FOTO = /^\.\/assets\/(thumb_[\w-]+)\/([\w-]+)\.jpg$/;

/* largura: 640 (cards, detalhe e banner no celular) ou 1200 (banner no desktop). */
export function miniatura(url, largura = 640) {
  const m = FOTO.exec(url ?? "");
  return m ? `./assets/miniaturas/${largura}/${m[1]}/${m[2]}.webp` : url;
}

/* Fim de miniaturas.js */
