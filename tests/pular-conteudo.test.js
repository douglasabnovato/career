/* pular-conteudo.test.js — o link "pular para o conteúdo" sai inteiro da tela e volta com o foco do teclado. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("o link sobe pela própria altura, e não por um valor fixo que deixa uma faixa no topo", () => {
  const css = readFileSync(new URL("../css/layout.css", import.meta.url), "utf8");
  const regra = (seletor) => css.split(`${seletor} {`)[1].split("}")[0];
  assert.match(regra(".skip-link"), /top: 0;/);
  assert.match(regra(".skip-link"), /transform: translateY\(-10\d%\)/);
  assert.match(regra(".skip-link:focus"), /transform: none/);
});
