/* busca-tablet.test.js — de 769 a 1024 px, a busca não cabe na mesma linha do menu e encolhia até sobrar o ícone.
   O menu desce para a 2ª linha, e a margem das âncoras e o topo do banner acompanham, na mesma faixa. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) =>
  readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
/* O que vale na faixa: o corpo de todos os @media dela, até a chave que fecha o bloco. */
const naFaixa = (css) =>
  [...css.matchAll(/^ ?@media \(min-width: 769px\) and \(max-width: 64em\) \{\n([\s\S]*?)\n ?\}$/gm)].map((m) => m[1]).join("\n");
const header = ler("css/header.css");
const faixa = naFaixa(header);

test("na faixa, o cabeçalho com busca quebra em 2 linhas e o menu ocupa a 2ª inteira", () => {
  assert.match(faixa, /\.header-container:has\(\.header-actions\) \{[^}]*flex-wrap: wrap;/);
  assert.match(faixa, /\.header-actions \+ \.header-menu \{[^}]*flex-basis: 100%;/);
});

test("a busca vem antes do menu no HTML, e nenhum `order` na faixa troca a ordem do Tab", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.indexOf('id="search-input"') < html.indexOf('id="header-menu"'));
  assert.doesNotMatch(faixa, /\border:/);
});

test("a margem das âncoras e o topo do banner crescem com o cabeçalho", () => {
  const umaLinha = Number(header.match(/^html \{\s*scroll-padding-top: ([\d.]+)rem;/m)[1]);
  const duasLinhas = Number(faixa.match(/html:has\(\.header-actions\) \{\s*scroll-padding-top: ([\d.]+)rem;/)?.[1] ?? 0);
  assert.ok(duasLinhas > umaLinha);
  const banner = ler("css/banner.css");
  const geral = Number(banner.match(/^ ?\.launch-banner \{\s*padding-top: ([\d.]+)rem;/m)[1]);
  assert.ok(Number(naFaixa(banner).match(/padding-top: ([\d.]+)rem;/)?.[1] ?? 0) > geral);
});

test("a página de detalhe, que não tem busca, fica fora da regra", () => {
  assert.doesNotMatch(readFileSync(new URL("../detalhe.html", import.meta.url), "utf8"), /header-actions/);
  const seletores = [...faixa.matchAll(/^\s*([^{}\n]+) \{$/gm)].map((m) => m[1]);
  assert.ok(seletores.length >= 4);
  assert.deepEqual(
    seletores.filter((s) => !s.includes(".header-actions")),
    [],
  );
});

/* Fim de busca-tablet.test.js */
