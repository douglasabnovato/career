/* O preload do detalhe: pede só o JSON que a página vai usar, com o mesmo host, os mesmos tipos e o mesmo formato de id. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

import { API_URL } from "../js/config.js";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
const script = ler("js/preload-detalhe.js");
const detalhe = ler("js/detalhe.js");
const html = ler("detalhe.html");

/* Roda o script com um endereço falso e devolve os <link> que ele criou. */
function pedidos(search, hash = "") {
  const criados = [];
  const document = { createElement: () => ({}), head: { append: (link) => criados.push(link) } };
  vm.runInNewContext(script, { location: { search, hash }, document, URLSearchParams });
  return criados;
}

test("cada tipo aceito por detalhe.js pede o próprio JSON, no host de config.js", () => {
  const bloco = /const TIPOS = \{([\s\S]*?)\n\};/.exec(detalhe)[1];
  const tipos = [...bloco.matchAll(/^ {2}(\w+): \{/gm)].map((m) => m[1]);
  assert.equal(tipos.length, 3);
  for (const tipo of tipos) {
    const [link, ...resto] = pedidos(`?tipo=${tipo}&id=nubank`);
    assert.equal(resto.length, 0);
    assert.equal(link?.href, `${API_URL}/v1/career/${tipo}.json`);
    assert.deepEqual([link.rel, link.as, link.crossOrigin], ["preload", "fetch", "anonymous"]);
  }
});

test("o endereço antigo, com #, também pede o JSON", () => {
  assert.equal(pedidos("", "#tipo=vagas&id=gupy").length, 1);
});

test("sem tipo ou id válido, nada é pedido", () => {
  for (const busca of ["", "?tipo=empresas", "?id=nubank", "?tipo=toString&id=nubank", "?tipo=empresas&id=Nu%20Bank", "?tipo=../x&id=a"]) {
    assert.equal(pedidos(busca).length, 0, busca);
  }
});

test("o formato do id é o mesmo de detalhe.js", () => {
  const formato = /const SLUG_VALIDO = (\/.*\/);/.exec(detalhe)[1];
  assert.ok(script.includes(formato));
});

test("detalhe.html carrega o preload no <head>, sem defer, e antecipa os módulos que detalhe.js importa", () => {
  const head = html.slice(0, html.indexOf("</head>"));
  assert.ok(head.includes('<script src="./js/preload-detalhe.js"></script>'));
  const modulos = [...detalhe.matchAll(/from "\.\/(.+?)"/g)].map((m) => m[1]);
  assert.ok(modulos.length >= 4);
  for (const modulo of [...modulos, "config.js"]) assert.ok(head.includes(`<link rel="modulepreload" href="./js/${modulo}" />`), modulo);
});
