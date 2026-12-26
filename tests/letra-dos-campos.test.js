/* letra-dos-campos.test.js — a busca e o seletor têm letra de 16 px até 768 px. Com menos, o Safari do iPhone aproxima
   a página ao tocar no campo. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) =>
  readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

for (const [arquivo, seletor] of [
  ["css/header.css", "#search-input"],
  ["css/layout.css", ".category-filter select"],
]) {
  test(`${seletor}: 16 px no celular, e a regra do celular vem depois da geral`, () => {
    const css = ler(arquivo);
    const geral = css.search(new RegExp(`^${escapar(seletor)} \\{[^}]*font-size: 0\\.875rem;`, "m"));
    const celular = css.search(new RegExp(`^  ${escapar(seletor)} \\{[^}]*font-size: 1rem;`, "m"));
    assert.ok(geral >= 0, "falta a letra da regra geral");
    assert.ok(celular > geral, "falta a letra de 16 px no celular, depois da regra geral");
    assert.equal(
      css
        .slice(0, celular)
        .match(/@media[^{]*/g)
        .at(-1)
        .trim(),
      "@media (max-width: 768px)",
    );
  });
}

/* Fim de letra-dos-campos.test.js */
