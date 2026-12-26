/* ambiente-local.test.js: em localhost, o SDK de identificação não mostra a janela nem envia nada; no site publicado, nada
   muda. O script roda num contexto simulado (sem jsdom). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");
const SCRIPT = ler("js/ambiente-local.js");

function rodar(hostname) {
  const postos = [];
  const window = {};
  const document = {
    createElement: (tag) => {
      const atributos = {};
      return { tag, style: {}, atributos, setAttribute: (nome, valor) => (atributos[nome] = valor) };
    },
    body: { append: (elemento) => postos.push(elemento) },
  };
  vm.runInNewContext(SCRIPT, { window, document, location: { hostname } });
  return { window, postos };
}

for (const hostname of ["localhost", "site.localhost", "127.0.0.1", "127.0.1.1", "[::1]", ""]) {
  test(`em "${hostname}", o SDK encontra window.LearnTECH e desiste, e o aviso aparece`, () => {
    const { window, postos } = rodar(hostname);
    assert.equal(window.LearnTECH?.ambienteLocal, true);
    assert.equal(window.LearnTECH.trocarIdentificacao(), undefined);
    assert.equal(window.LearnTECH.esquecer(), undefined);
    assert.equal(postos.length, 1);
    assert.match(postos[0].textContent, /^Ambiente local: seus dados não são enviados\.$/);
    assert.equal(postos[0].atributos["aria-label"], "Ambiente local");
  });
}

for (const hostname of ["douglasabnovato.github.io", "localhost.example.com", "meulocalhost", "127.0.0.1.example.com", "x127.0.0.1"]) {
  test(`em "${hostname}", nada acontece`, () => {
    const { window, postos } = rodar(hostname);
    assert.deepEqual(Object.keys(window), []);
    assert.equal(postos.length, 0);
  });
}

for (const pagina of ["index.html", "detalhe.html"]) {
  test(`${pagina}: o ambiente-local.js vem antes do SDK, os dois com defer e sem async`, () => {
    const tags = [
      ...ler(pagina)
        .replace(/<!--[\s\S]*?-->/g, "")
        .matchAll(/<script\b[^>]*>/g),
    ].map(([tag]) => tag);
    const onde = (trecho) => {
      const achados = tags.flatMap((tag, i) => (tag.includes(trecho) ? [i] : []));
      assert.equal(achados.length, 1, `${trecho} deve aparecer uma vez`);
      assert.match(tags[achados[0]], /\sdefer[\s>]/);
      assert.doesNotMatch(tags[achados[0]], /\sasync[\s>]/);
      return achados[0];
    };
    assert.ok(onde('src="./js/ambiente-local.js"') < onde("/sdk/identificacao.js"));
  });
}
