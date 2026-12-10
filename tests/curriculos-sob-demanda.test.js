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

test("os 2 carregadores pedem pelo endereco(arquivo, n): a nova tentativa muda de endereço (T3 e T4, R19 da QA do #59)", () => {
  const codigo = semComentarios(ler("js/curriculos-sob-demanda.js")).replace(/\s+/g, "");
  for (const arquivo of ["./curriculos-render.js", "./curriculos.js"]) {
    assert.ok(codigo.includes(`(n)=>import(endereco("${arquivo}",n))`), `${arquivo} sem o endereço da tentativa`);
  }
});

test("carregarUmaVez: guarda a carga, e uma falha libera nova tentativa", async () => {
  let chamadas = 0;
  const tentativas = [];
  const falhaUmaVez = (n) => {
    chamadas++;
    tentativas.push(n);
    return chamadas === 1 ? Promise.reject(new Error("sem rede")) : Promise.resolve({ ok: chamadas });
  };
  const chave = `teste-${Math.random()}`;
  await assert.rejects(carregarUmaVez(chave, falhaUmaVez), /sem rede/);
  const segunda = await carregarUmaVez(chave, falhaUmaVez);
  assert.deepEqual(segunda, { ok: 2 });
  assert.equal(await carregarUmaVez(chave, falhaUmaVez), segunda, "depois do sucesso, não importa de novo");
  assert.equal(chamadas, 2);
  /* A nova tentativa sabe quantas falhas houve: o endereço muda (?tentativa=1), e o Firefox e o Safari não repetem o erro guardado. */
  assert.deepEqual(tentativas, [0, 1]);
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

/* R19 da QA do #58. O app.js lê o DOM ao carregar e não roda no node --test: estas guardas leem o código. Os testes
   de comportamento (com DOM) ficam para quando o repositório tiver um (sev 2, anotado na fila). */
/* O corpo de um método do App: da linha "  nome(" até o "  }," que o fecha (formato do Prettier). */
function metodo(app, nome) {
  const inicio = app.indexOf(`\n  ${nome}(`);
  if (inicio < 0) return "";
  return app.slice(inicio, app.indexOf("\n  },", inicio) + 5);
}

/* Sem espaços: a guarda não depende de quebra de linha nem de recuo. */
const junto = (codigo) => codigo.replace(/\s+/g, "");

test("a cópia local chegada depois não apaga os currículos da API (M1)", () => {
  const corpo = junto(metodo(semComentarios(ler("js/app.js")), "async garantirCurriculos"));
  assert.ok(corpo, "garantirCurriculos existe");
  assert.ok(
    corpo.includes(junto("if (copia && this.state.dados.curriculos === CURRICULOS_PENDENTES)")),
    "a cópia só entra no lugar da espera",
  );
});

test("a falha do módulo só aparece na seção de currículos (M3)", () => {
  const corpo = junto(metodo(semComentarios(ler("js/app.js")), "renderFalhaCurriculos"));
  assert.ok(
    corpo.startsWith(junto('renderFalhaCurriculos() { if (this.state.secaoAtual !== "curriculos") return;')),
    "a 1ª linha confere a seção",
  );
});

test("a pré-carga (hover, toque, foco e ociosa) traz só o render, nunca a cópia, e não deixa promessa sem catch", () => {
  const app = semComentarios(ler("js/app.js"));
  const corpo = junto(metodo(app, "preCarregarCurriculos"));
  assert.ok(corpo.includes("carregarRenderCurriculos().catch("), "hover, toque e foco: só o render, com catch");
  assert.ok(!/garantirCurriculos|carregarCopiaCurriculos/.test(corpo), "sem a cópia de 16,6 kB num hover (sev 1)");
  assert.ok(
    junto(app).includes(junto("quandoOcioso(() => carregarRenderCurriculos().catch(")),
    "a pré-carga ociosa: só o render, com catch",
  );
});

/* Fim de curriculos-sob-demanda.test.js */
