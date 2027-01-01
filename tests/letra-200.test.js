/* letra-200.test.js: com a letra do navegador aumentada, nada sai da tela no celular nem no tablet. As medidas no navegador
   estão no PR; aqui ficam os limites em em, que acompanham a letra, e as faixas que não existem com a letra normal. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../css/${caminho}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
/* O corpo de todos os @media com esta condição, e se ela vale numa tela de `px` com a letra de `letra` px. */
const faixa = (css, midia) =>
  css
    .split(/\n(?= ?@media )/)
    .filter((b) => b.trimStart().startsWith(`@media ${midia}`))
    .join("\n");
const vale = (midia, px, letra) =>
  midia.split(", ").some((c) =>
    [...c.matchAll(/\((min|max)-width: ([\d.]+)(px|em)\)/g)].every(([, lado, n, u]) => {
      const limite = Number(n) * (u === "em" ? letra : 1);
      return lado === "min" ? px >= limite : px <= limite;
    }),
  );
const CELULAR = "(max-width: 15em)";
const LARGA = "(max-width: 15em), (min-width: 480px) and (max-width: 29.9em)";
const COMPUTADOR = "(min-width: 769px) and (max-width: 45em)";

test("com a letra normal, nenhuma das faixas existe; a 200%, elas cobrem do celular ao computador", () => {
  for (let px = 280; px <= 2000; px++)
    for (const m of [CELULAR, LARGA, COMPUTADOR]) assert.equal(vale(m, px, 16), false, `${m} a ${px} px`);
  for (const px of [320, 360, 375]) assert.ok(vale(CELULAR, px, 32), String(px));
  for (const px of [768, 900]) assert.ok(vale(LARGA, px, 32), String(px));
  for (const px of [900, 1280, 1440]) assert.ok(vale(COMPUTADOR, px, 32), String(px));
});

test("o botão do menu e o menu ficam na tela", () => {
  assert.match(faixa(ler("header.css"), CELULAR), /\.logo \{[^}]*flex-shrink: 1;[^}]*min-width: 0;/);
  assert.match(faixa(ler("header.css"), CELULAR), /\.brand-text \{[^}]*font-size: min\(1\.3rem, [\d.]+vw\);/);
  assert.match(faixa(ler("header.css"), COMPUTADOR), /\.header-menu \{[^}]*flex-wrap: wrap;/);
  assert.match(faixa(ler("header.css"), COMPUTADOR), /\.site-header:not\(:has\(\.header-actions\)\) \{[^}]*position: relative;/);
});

test("o filtro, a etiqueta dos cards e o rodapé cabem na tela", () => {
  assert.match(faixa(ler("layout.css"), CELULAR), /\.category-filter select \{[^}]*max-width: 100%;/);
  assert.match(faixa(ler("cards.css"), LARGA), /\.badge \{[^}]*max-width: 100%;[^}]*white-space: normal;/);
  assert.match(faixa(ler("footer.css"), CELULAR), /\.footer-bottom,[^{]*\{[^}]*flex-wrap: wrap;/);
});

test("o destaque tem 420 px com a letra normal e cresce com ela, para o botão não ser cortado", () => {
  const [, minimo, rem, px] = ler("banner.css").match(/\.banner-track \{[^}]*min-height: max\((\d+)px, (\d+)rem \+ (\d+)px\);/);
  const altura = (letra) => Math.max(Number(minimo), rem * letra + Number(px));
  assert.equal(altura(16), 420);
  assert.ok(altura(32) >= 724, String(altura(32)));
});

test("a largura mínima do card acompanha a letra e, com a letra normal, é a mesma de antes", () => {
  const css = ler("cards.css") + ler("guias.css");
  const colunas = [...css.matchAll(/auto-fi(?:ll|t), minmax\((.*), 1fr\)\)/g)].map((m) => m[1]);
  assert.ok(colunas.length >= 2, String(colunas.length));
  for (const c of colunas) {
    const [, px, rem] = c.match(/^min\(100%, max\((\d+)px, ([\d.]+)rem\)\)$/);
    assert.equal(rem * 16, Number(px));
  }
});

test("nas guias, toda palavra longa pode quebrar: a lista de seletores está inteira", () => {
  const regra = faixa(ler("guias.css"), LARGA).match(/\{\s*([^{}]+)\{[^}]*overflow-wrap: anywhere;/)[1];
  const seletores = regra.split(",").map((s) => s.trim());
  assert.deepEqual(seletores, [".guia-resumo", ".guia-marcar", ".guia-card__resumo", ".guia-sumario a", "main code", ".title"]);
});

test("o botão do destaque tem folga dos dois lados no celular", () => {
  assert.match(faixa(ler("banner.css"), CELULAR), /\.banner-slide-btn \{[^}]*gap: 0\.25rem;[^}]*padding-inline: 0\.5rem;/);
});

test("no celular com a letra a 200%, todo texto da página pode quebrar a palavra longa, e não só os títulos", () => {
  assert.match(faixa(ler("layout.css"), CELULAR), /\n  main \{\s*overflow-wrap: anywhere;\s*hyphens: auto;\s*hyphenate-limit-chars: 8;/);
});

test("no computador com a letra a 200%, o índice das guias quebra a palavra longa", () => {
  const INDICE = "(min-width: 900px) and (max-width: 56em), (min-width: 1600px) and (max-width: 99em)";
  for (let px = 280; px <= 2560; px++) assert.equal(vale(INDICE, px, 16), false, String(px));
  for (let px = 900; px <= 2560; px++) assert.ok(vale(INDICE, px, 32), String(px));
  assert.match(faixa(ler("guias.css"), INDICE), /\.guia-sumario a \{\s*overflow-wrap: anywhere;/);
});

test("no celular com a letra a 200%, o nome curto cabe inteiro no cartão e no detalhe", () => {
  assert.match(faixa(ler("cards.css"), `${CELULAR} {`), /\.card-content \{\s*padding-inline: 0\.5rem;/);
  assert.match(faixa(ler("cards.css"), `${CELULAR} {`), /\.visit-btn \{\s*flex-wrap: wrap;/);
  assert.match(
    faixa(ler("cards.css"), `${CELULAR} {`),
    /\.card \.visit-btn,\s*\.detalhe-acoes \.visit-btn \{\s*justify-content: flex-start;/,
  );
  const [, rem, vw] = faixa(ler("detalhe.css"), CELULAR).match(/\.detalhe-titulo \{\s*font-size: min\(([\d.]+)rem, ([\d.]+)vw\);/);
  assert.match(faixa(ler("detalhe.css"), CELULAR), /\.detalhe-acoes \.visit-btn \{\s*padding-inline: 0\.5rem;/);
  const letra = (px) => Math.min(rem * 32, (vw * px) / 100);
  assert.equal(letra(320), 48);
  assert.ok(letra(280) > 32, "o título nunca fica menor que o texto");
});

/* Fim de letra-200.test.js */
