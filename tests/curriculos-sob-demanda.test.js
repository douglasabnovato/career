/* curriculos-sob-demanda.test.js — os currículos saem da carga inicial da home e vêm só quando a seção pede (career#57). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarUmaVez, carregarRenderCurriculos, carregarCopiaCurriculos } from "../js/curriculos-sob-demanda.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (rel) => fs.readFileSync(path.join(RAIZ, rel), "utf8");

/* Sem os comentários: um import comentado não conta, nem para passar nem para falhar. */
const semComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/* Os imports estáticos de um arquivo: `import ... from "x"` e `import "x"` (sem o import() dinâmico). */
const importsEstaticos = (codigo) => [...semComentarios(codigo).matchAll(/^\s*import\s[^()]*?["']([^"']+)["']/gm)].map((m) => m[1]);

test("a carga inicial (main.js e os imports estáticos dele) não traz os currículos", () => {
  const vistos = new Set();
  const fila = ["main.js"];
  while (fila.length) {
    const rel = fila.shift();
    if (vistos.has(rel)) continue;
    vistos.add(rel);
    for (const alvo of importsEstaticos(ler(rel))) {
      if (alvo.startsWith(".")) fila.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), alvo)));
    }
  }
  assert.ok(vistos.has("js/app.js"), "a busca dos imports chegou ao app.js");
  assert.ok(vistos.has("js/curriculos-sob-demanda.js"), "o carregador sob demanda é estático (ele é pequeno)");
  for (const pesado of ["js/curriculos.js", "js/curriculos-render.js"]) {
    assert.ok(!vistos.has(pesado), `${pesado} voltou para a carga inicial da home`);
  }
});

test("o carregador traz os módulos certos, com o que o app usa", async () => {
  const render = await carregarRenderCurriculos();
  for (const nome of ["renderCurriculos", "iniciarAccordionCurriculos", "abrirModelo"]) assert.equal(typeof render[nome], "function", nome);
  const copia = await carregarCopiaCurriculos();
  assert.ok(Array.isArray(copia.curriculos) && copia.curriculos.length > 0, "a cópia local tem modelos");
  assert.equal(await carregarRenderCurriculos(), render, "a 2ª chamada usa a carga guardada");
});

test("carregarUmaVez: guarda a carga, e uma falha libera nova tentativa", async () => {
  let chamadas = 0;
  const falhaUmaVez = () => {
    chamadas++;
    return chamadas === 1 ? Promise.reject(new Error("sem rede")) : Promise.resolve({ ok: chamadas });
  };
  const chave = `teste-${Math.random()}`;
  await assert.rejects(carregarUmaVez(chave, falhaUmaVez), /sem rede/);
  const segunda = await carregarUmaVez(chave, falhaUmaVez);
  assert.deepEqual(segunda, { ok: 2 });
  assert.equal(await carregarUmaVez(chave, falhaUmaVez), segunda, "depois do sucesso, não importa de novo");
  assert.equal(chamadas, 2);
});

test("o app só troca a lista de espera pela cópia local quando a API não trouxe os currículos", () => {
  const app = semComentarios(ler("js/app.js"));
  assert.match(app, /curriculos:\s*CURRICULOS_PENDENTES/, "a seção começa com a lista de espera");
  assert.match(app, /curriculos:\s*cat\.curriculos\s*\|\|\s*this\.state\.dados\.curriculos/, "o catálogo da API não apaga o que já havia");
  assert.match(
    app,
    /precisaCopia\s*=\s*this\.state\.dados\.curriculos\s*===\s*CURRICULOS_PENDENTES/,
    "a cópia local só vem sem os currículos da API",
  );
});

/* Fim de curriculos-sob-demanda.test.js */
