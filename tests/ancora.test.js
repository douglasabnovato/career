/* ancora.test.js — quem chega por âncora não encontra o título atrás do cabeçalho fixo.
   A altura do cabeçalho não está escrita aqui: quem mede, no navegador, é o ancora-acessibilidade.spec.mjs do e2e
   (learntech-content). Este teste guarda o que o CSS promete: a margem existe e muda na mesma largura do cabeçalho. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const css = ler("css/header.css");
const margem = (padrao) => Number(css.match(padrao)?.[1] ?? 0);
const UMA_LINHA = /^html \{\s*scroll-padding-top: ([\d.]+)rem;/m;
const DUAS_LINHAS = /@media \(max-width: 768px\) \{\s*html:has\(\.header-actions\) \{\s*scroll-padding-top: ([\d.]+)rem;/;

test("há margem de rolagem, e ela é maior na página com busca, quando a busca desce para a 2ª linha", () => {
  assert.ok(margem(UMA_LINHA) > 0);
  assert.ok(margem(DUAS_LINHAS) > margem(UMA_LINHA));
});

test("a margem maior começa na mesma largura em que o cabeçalho quebra em 2 linhas", () => {
  const quebra = css.match(/@media \(max-width: (\d+)px\) \{\s*\.header-(?:inner|container) \{\s*flex-wrap: wrap;/)?.[1];
  assert.equal(quebra, "768");
});

test("a página inicial tem a busca que o seletor da margem procura", () => {
  assert.match(readFileSync(new URL("../index.html", import.meta.url), "utf8"), /class="header-actions"/);
});

test("o modelo de currículo não soma uma 2ª margem à do cabeçalho", () => {
  assert.doesNotMatch(ler("css/curriculos.css"), /scroll-margin/);
});

/* Fim de ancora.test.js */
