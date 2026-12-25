/* ancora.test.js — quem chega por âncora ou por ?modelo= não encontra o título atrás do cabeçalho fixo.
   A altura foi medida no navegador: 69 px com 1 linha e 148 px com a busca na 2ª linha. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (nome) => readFileSync(new URL(`../css/${nome}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const css = ler("header.css");
const rem = (padrao) => Number(css.match(padrao)?.[1] ?? 0) * 16;

test("a rolagem para abaixo do cabeçalho de 1 linha", () => {
  assert.ok(rem(/^html \{\s*scroll-padding-top: ([\d.]+)rem;/m) > 69);
});

test("até 768 px, com a busca na 2ª linha, a rolagem para abaixo das duas", () => {
  assert.ok(rem(/@media \(max-width: 768px\) \{\s*html:has\(\.header-actions\) \{\s*scroll-padding-top: ([\d.]+)rem;/) > 148);
});

test("o modelo de currículo não soma uma 2ª margem à do cabeçalho", () => {
  assert.doesNotMatch(ler("curriculos.css"), /scroll-margin/);
});

/* Fim de ancora.test.js */
