/* anuncios.test.js — o leitor de tela anuncia só a contagem, e não os cards inteiros (career#47). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { textoContador, ROTULOS_SECOES } from "../js/utils.js";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
/* Sem os comentários: um trecho comentado não conta, nem para passar nem para falhar. */
const html = ler("index.html").replace(/<!--[\s\S]*?-->/g, "");

/* As tags de abertura e de fechamento, com os atributos. O HTML aceita aspas duplas, simples ou nenhuma, e nomes em
   maiúsculas; o format:check não passa pelo HTML (R19 do Esp QA do #52, item 1). */
const VAZIOS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function elementos(pagina) {
  const lista = [];
  const abertos = [];
  for (const [, fecha, nome, a] of pagina.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    const tag = nome.toLowerCase();
    if (fecha) {
      const i = abertos.findLastIndex((e) => e.tag === tag);
      if (i >= 0) abertos.length = i;
      continue;
    }
    const atributos = new Map();
    for (const [, n, v1, v2, v3] of a.matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      atributos.set(n.toLowerCase(), v1 ?? v2 ?? v3 ?? "");
    }
    const elemento = { tag, atributos, pais: [...abertos] };
    lista.push(elemento);
    if (!VAZIOS.has(tag) && !a.trim().endsWith("/")) abertos.push(elemento);
  }
  return lista;
}

/** Região viva: aria-live diferente de off, ou um papel que já é vivo. */
const PAPEIS_VIVOS = /^(status|alert|log|marquee|timer)$/i;
const ehViva = ({ atributos }) => {
  const live = atributos.get("aria-live");
  return (live !== undefined && live.toLowerCase() !== "off") || PAPEIS_VIVOS.test(atributos.get("role") ?? "");
};
const todos = elementos(html);
const contador = todos.find((e) => e.atributos.get("id") === "items-counter");

/* Uma região viva em volta da grade, ou dentro do modelo do card, faz o leitor ler os cards de novo (#47). */
test("a única região viva da home é o contador, e ele só tem texto", () => {
  assert.ok(todos.length >= 50, `só ${todos.length} elementos lidos`);
  const vivas = todos.filter(ehViva);
  assert.deepEqual(
    vivas.map((e) => e.atributos.get("id")),
    ["items-counter"],
    `regiões vivas: ${vivas.map((e) => e.tag + (e.atributos.get("id") ? "#" + e.atributos.get("id") : "")).join(" ")}`,
  );
  /* Nenhum elemento dentro do contador: a grade não pode estar dentro dele. */
  assert.ok(!todos.some((e) => e.pais.includes(contador)), "elemento dentro do contador");
});

/* Os arquivos de script da página: a pasta js/ e o main.js da raiz (item 5). */
const scripts = [
  ...readdirSync(new URL("../js/", import.meta.url))
    .filter((a) => a.endsWith(".js"))
    .map((a) => `js/${a}`),
  "main.js",
];

test("o JavaScript não cria região viva (a grade é preenchida a cada filtro)", () => {
  assert.ok(scripts.length >= 11, `só ${scripts.length} arquivos de script`);
  for (const arquivo of scripts) {
    const codigo = ler(arquivo);
    assert.doesNotMatch(codigo, /aria-live|ariaLive/i, `${arquivo}: aria-live`);
    assert.doesNotMatch(codigo, /["']role["']\s*,\s*["'](status|alert|log|marquee|timer)["']/i, `${arquivo}: role vivo`);
    /* .role = "status" e o role="status" dentro de um texto de innerHTML. */
    assert.doesNotMatch(codigo, /role\s*=\s*\\?["']?(status|alert|log|marquee|timer)/i, `${arquivo}: role vivo`);
  }
});

/* O último seletor composto de cada seletor da lista, sem os pseudo-elementos: ".stats-bar .icone" é do ícone, e
   "span#items-counter" é do contador (item 3). */
const alvoDoContador = (seletor) =>
  seletor.split(",").some((s) => {
    const ultimo =
      s
        .trim()
        .split(/[\s>+~]+/)
        .pop() ?? "";
    return !ultimo.includes("::") && /(#items-counter|\.items-counter-text|\.stats-bar)(?![\w-])/.test(ultimo);
  });

test("o contador não está escondido do leitor de tela", () => {
  assert.ok(contador, "falta o contador");
  /* O contador e os pais dele (item 4). Um pai escondido pelo CSS fica para o e2e com o leitor de tela. */
  for (const e of [contador, ...contador.pais]) {
    assert.ok(!e.atributos.has("hidden"), `${e.tag}: hidden`);
    assert.notEqual(e.atributos.get("aria-hidden"), "true", `${e.tag}: aria-hidden`);
  }
  const css = readdirSync(new URL("../css/", import.meta.url))
    .filter((a) => a.endsWith(".css"))
    .map((a) => ler(`css/${a}`).replace(/\/\*[\s\S]*?\*\//g, ""))
    .join("\n");
  /* O [^{}] acha sempre a regra mais interna, que não tem chaves, em qualquer nível de @media ou @supports
     (R19 do #52, item 2). */
  const regrasDoContador = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, seletor]) => alvoDoContador(seletor));
  assert.ok(regrasDoContador.length >= 1, "a regra .items-counter-text existe");
  for (const [, seletor, corpo] of regrasDoContador) {
    assert.doesNotMatch(corpo, /display\s*:\s*none|visibility\s*:\s*hidden|content-visibility\s*:\s*hidden/, seletor.trim());
  }
});

test("a grade de cards não é uma região viva (o leitor leria todos os cards a cada filtro)", () => {
  const grade = todos.find((e) => e.atributos.get("id") === "box-projects");
  assert.ok(grade, "a grade #box-projects existe");
  /* Nenhum aria-live, nem off: a grade não é lugar de região viva. */
  assert.ok(!grade.atributos.has("aria-live"), "aria-live na grade");
});

test("o contador é a região viva: role status, polite e atômico", () => {
  assert.equal(contador?.tag, "span");
  assert.equal(contador.atributos.get("role"), "status");
  assert.equal(contador.atributos.get("aria-live"), "polite");
  assert.equal(contador.atributos.get("aria-atomic"), "true");
});

test("o contador diz a contagem e, com 0, a saída (R19 do Esp UX/UI do career#48)", () => {
  const empresas = ROTULOS_SECOES.companies;
  assert.equal(textoContador(8, 43, empresas), "Mostrando 8 de 43 empresas");
  assert.equal(textoContador(1, 1, empresas), "Mostrando 1 de 1 empresa");
  assert.equal(textoContador(0, 0, empresas), "Nenhuma empresa com estes filtros. Use Limpar filtros");
});

test("o estado vazio tem gênero e número certos em cada seção", () => {
  const esperado = {
    companies: "Nenhuma empresa com estes filtros. Use Limpar filtros",
    jobs: "Nenhuma plataforma com estes filtros. Use Limpar filtros",
    profiles: "Nenhum dev com estes filtros. Use Limpar filtros",
    curriculos: "Nenhum currículo com estes filtros. Use Limpar filtros",
  };
  for (const [secao, texto] of Object.entries(esperado)) {
    assert.equal(textoContador(0, 0, ROTULOS_SECOES[secao]), texto, secao);
  }
  assert.equal(textoContador(3, 3, ROTULOS_SECOES.profiles), "Mostrando 3 de 3 devs");
  assert.equal(textoContador(1, 1, ROTULOS_SECOES.curriculos), "Mostrando 1 de 1 currículo");
});
