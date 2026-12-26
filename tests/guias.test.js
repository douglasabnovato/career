/* guias.test.js — área de guias e páginas prontas (geradas por learntech-content): endereços, segurança e busca. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { buscarNosGuias, recortar, textoDoEstado } from "../js/busca-guias.js";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const paginas = readdirSync(new URL("../guias/", import.meta.url)).filter((n) => n.endsWith(".html"));
const guias = JSON.parse(ler("guias/busca.json"));
const csp = (html) => /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1];

test("há uma página para cada guia da busca, e a área aponta para todas", () => {
  assert.ok(guias.length > 0);
  assert.deepEqual(paginas.filter((p) => p !== "index.html").sort(), guias.map((g) => `${g.slug}.html`).sort());
  const area = ler("guias/index.html");
  for (const g of guias) assert.ok(area.includes(`href="./${g.slug}.html"`), g.slug);
});

test("todo arquivo local citado existe, e toda âncora tem destino", () => {
  for (const p of paginas) {
    const html = ler(`guias/${p}`);
    const locais = [...html.matchAll(/(?:href|src)="(\.[^"#?]*)/g)].map((m) => m[1]);
    assert.ok(locais.length > 10, p);
    for (const l of locais) assert.ok(existsSync(new URL(l, new URL("../guias/", import.meta.url))), `${p}: ${l}`);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, alvo] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(alvo), `${p}: #${alvo}`);
  }
});

test("os links entre guias e para os dados levam a arquivo e âncora que existem", () => {
  let n = 0;
  for (const p of paginas) {
    for (const [, arquivo, ancora] of ler(`guias/${p}`).matchAll(/href="([a-z0-9-]+\.(?:html|csv))(?:#([^"]+))?"/g)) {
      assert.ok(existsSync(new URL(`../guias/${arquivo}`, import.meta.url)), `${p}: ${arquivo}`);
      if (ancora) assert.ok(ler(`guias/${arquivo}`).includes(`id="${ancora}"`), `${p}: ${arquivo}#${ancora}`);
      n++;
    }
  }
  assert.ok(n >= 10);
});

test("cada trecho da busca leva a um título que existe na página", () => {
  for (const g of guias) {
    const html = ler(`guias/${g.slug}.html`);
    assert.ok(g.secoes.length > 5);
    for (const s of g.secoes) assert.ok(html.includes(`id="${s.id}"`), `${g.slug}#${s.id}`);
  }
});

test("a CSP é a mesma do detalhe, sem script inline nem on*", () => {
  const esperada = csp(ler("detalhe.html"));
  assert.ok(esperada);
  for (const p of paginas) {
    const html = ler(`guias/${p}`);
    assert.equal(csp(html), esperada, p);
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) assert.match(tag, /\ssrc="/, `${p}: ${tag}`);
    assert.doesNotMatch(html, /\son[a-z]+="/, p);
  }
});

test("toda variável usada em guias.css existe no site", () => {
  /* Variável que não existe derruba a regra inteira, sem aviso: a sombra da tabela sumiu assim. */
  const tudo = readdirSync(new URL("../css/", import.meta.url))
    .map((n) => ler(`css/${n}`))
    .join("\n");
  const usadas = new Set([...ler("css/guias.css").matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
  assert.ok(usadas.size > 5);
  for (const v of usadas) assert.match(tudo, new RegExp(`^\\s*${v}:`, "m"), v);
});

test("a home e o detalhe levam aos guias, e o app não trata o link como seção", () => {
  for (const p of ["index.html", "detalhe.html"]) assert.match(ler(p), /<a href="\.\/guias\/" class="nav-link">Guias<\/a>/, p);
  assert.match(ler("js/app.js"), /navLinks: document\.querySelectorAll\("button\.nav-link"\)/);
});

test("o sitemap tem a área e cada guia", () => {
  const mapa = ler("sitemap.xml");
  for (const fim of ["", ...guias.map((g) => `${g.slug}.html`)]) assert.ok(mapa.includes(`/career/guias/${fim}</loc>`), fim);
});

const EXEMPLO = [
  {
    slug: "a",
    titulo: "Marca pessoal",
    secoes: [
      { id: "um", titulo: "Privacidade", texto: "Cuidado com a foto do documento." },
      { id: "dois", titulo: "A foto", texto: "Luz de frente e fundo simples." },
      { id: "tres", titulo: "Canais", texto: "Comece com dois." },
    ],
  },
];

test("a busca ignora acento e caixa, pede todas as palavras e põe o título na frente", () => {
  assert.deepEqual(
    buscarNosGuias(EXEMPLO, "FÓTO").map((a) => a.id),
    ["dois", "um"],
  );
  assert.deepEqual(
    buscarNosGuias(EXEMPLO, "foto documento").map((a) => a.id),
    ["um"],
  );
  assert.deepEqual(buscarNosGuias(EXEMPLO, "marca"), [], "só o nome do guia não traz todas as seções");
  assert.deepEqual(buscarNosGuias(EXEMPLO, "  "), []);
  assert.deepEqual(buscarNosGuias(EXEMPLO, "xyz"), []);
});

test("o trecho mostra a palavra achada, e o estado concorda com o número", () => {
  const longo = `${"início ".repeat(40)}agulha ${"fim ".repeat(40)}`;
  const t = recortar(longo, ["agulha"]);
  assert.match(t, /^… .*agulha.* …$/);
  assert.ok(t.length < 160);
  assert.equal(textoDoEstado(1), "1 trecho encontrado.");
  assert.equal(textoDoEstado(3), "3 trechos encontrados.");
  assert.match(textoDoEstado(0), /Nada encontrado/);
});

/* Fim de guias.test.js */
