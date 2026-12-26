/* rotulos.test.js — os rótulos fixos das páginas em português estão em português. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");

for (const pagina of ["index.html", "detalhe.html"]) {
  test(`${pagina}: o rótulo das redes no rodapé é "Contato"`, () => {
    const html = ler(pagina).replace(/<!--[\s\S]*?-->/g, "");
    const rotulos = [...html.matchAll(/class="social-label">([^<]*)</g)].map((m) => m[1].trim());
    assert.deepEqual(rotulos, ["Contato"]);
  });
}

test("os títulos das 4 seções do catálogo estão em português", () => {
  const titulos = [...ler("js/app.js").matchAll(/^\s*titulo: '([^']*)'/gm)].map((m) => m[1].replace(/<[^>]*>/g, ""));
  assert.deepEqual(titulos, ["Empresas Legais", "Plataformas de vagas", "Perfis de devs", "Modelos de Currículos"]);
});

/* Fim de rotulos.test.js */
