/* preload-home.test.js — a home pede junto com o HTML o que o 1º destaque espera: os módulos e os JSON da API.
   O destaque já vem escrito no HTML, para a foto não esperar o JavaScript. Se um deles mudar, o HTML fica velho: aqui ele é conferido. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { API_URL } from "../js/config.js";
import { launchBanner } from "../js/banner-data.js";
import { slide } from "../js/banner.js";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
const html = ler("index.html");
const head = html.slice(0, html.indexOf("</head>"));
const enderecos = (re) => [...head.matchAll(re)].map((m) => m[1]).sort();

/* Todos os módulos que main.js importa, direto ou por outro módulo (os import() sob demanda ficam de fora). */
function modulos(arquivo, vistos = new Set()) {
  const pasta = arquivo.includes("/") ? "js/" : "";
  for (const [, m] of ler(arquivo).matchAll(/^(?:import|\}) .*?from "\.\/(.+?)";$/gm)) {
    const caminho = pasta + m;
    if (!vistos.has(caminho)) modulos(caminho, vistos.add(caminho));
  }
  return vistos;
}

test("todo módulo da home é pedido no <head>, e nenhum a mais", () => {
  const usados = [...modulos("main.js")].sort();
  assert.ok(usados.length >= 14, `só ${usados.length} módulos`);
  assert.deepEqual(enderecos(/<link rel="modulepreload" href="\.\/(.+?)" \/>/g), usados);
});

test("os JSON pedidos são os do catálogo, no host de config.js e no modo do fetch", () => {
  const catalogo = ler("js/catalog.js");
  const opcionais = [...catalogo.matchAll(/opcional\("(.+?)"/g)].map((m) => m[1]);
  const listas = [...catalogo.matchAll(/\["empresas", "vagas", "perfis"\]/g)].length ? ["empresas", "vagas", "perfis"] : [];
  const esperados = [...opcionais, ...listas.map((n) => `career/${n}.json`)].map((c) => `${API_URL}/v1/${c}`).sort();
  assert.equal(esperados.length, 5);
  assert.deepEqual(enderecos(/<link rel="preload" as="fetch" href="(.+?)" crossorigin="anonymous" fetchpriority="low" \/>/g), esperados);
});

test("o 1º destaque está escrito no banner do index.html, igual ao que o banner.js desenha", () => {
  const pronto = /<div class="banner-track" id="banner-track">([\s\S]*?)<\/div>\s*<div class="banner-dots"/.exec(
    html.replace(/\r\n/g, "\n"),
  )?.[1];
  assert.equal(pronto, slide(launchBanner[0], 0), "o destaque mudou: copie o HTML esperado para dentro de #banner-track");
});

/* Fim de preload-home.test.js */
