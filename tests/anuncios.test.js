/* anuncios.test.js — o leitor de tela anuncia só a contagem, e não os cards inteiros (career#47). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { textoContador, ROTULOS_SECOES } from "../js/utils.js";

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8");
/* Sem os comentários: um trecho comentado não conta, nem para passar nem para falhar. */
const html = ler("index.html").replace(/<!--[\s\S]*?-->/g, "");

/** Os elementos da página que são regiões vivas: aria-live diferente de off, ou um papel que já é vivo. */
const PAPEIS_VIVOS = /^(status|alert|log|marquee|timer)$/;
function regioesVivas(pagina) {
  return [...pagina.matchAll(/<([a-z][\w-]*)\b([^>]*)>/g)]
    .map(([tag, nome, a]) => {
      const atributos = new Map();
      for (const [, n, v] of a.matchAll(/([\w-]+)(?:\s*=\s*"([^"]*)")?/g)) atributos.set(n, v ?? "");
      return { tag, nome, atributos };
    })
    .filter(({ atributos }) => {
      const live = atributos.get("aria-live");
      return (live !== undefined && live !== "off") || PAPEIS_VIVOS.test(atributos.get("role") ?? "");
    });
}

/* Uma região viva em volta da grade, ou dentro do modelo do card, faz o leitor ler os cards de novo (#47). */
test("a única região viva da home é o contador, e ele só tem texto", () => {
  const vivas = regioesVivas(html);
  assert.deepEqual(
    vivas.map((r) => r.atributos.get("id")),
    ["items-counter"],
    `regiões vivas: ${vivas.map((r) => r.tag).join(" ")}`,
  );
  /* Só texto até o </span>: a grade não pode estar dentro do contador. */
  assert.match(html, /<span[^>]*id="items-counter"[^>]*>[^<]*<\/span>/);
});

test("o JavaScript não cria região viva (a grade é preenchida a cada filtro)", () => {
  const arquivos = readdirSync(new URL("../js/", import.meta.url)).filter((a) => a.endsWith(".js"));
  assert.ok(arquivos.length >= 10, `só ${arquivos.length} arquivos em js/`);
  for (const arquivo of arquivos) {
    const codigo = ler(`js/${arquivo}`);
    assert.doesNotMatch(codigo, /aria-live|ariaLive/, `${arquivo}: aria-live`);
    assert.doesNotMatch(codigo, /["']role["']\s*,\s*["'](status|alert|log|marquee|timer)["']/, `${arquivo}: role vivo`);
    assert.doesNotMatch(codigo, /\.role\s*=\s*["'](status|alert|log|marquee|timer)["']/, `${arquivo}: role vivo`);
  }
});

test("o contador não está escondido do leitor de tela", () => {
  const contador = regioesVivas(html).find((r) => r.atributos.get("id") === "items-counter");
  assert.ok(contador, "falta o contador");
  assert.ok(!contador.atributos.has("hidden"), "hidden");
  assert.notEqual(contador.atributos.get("aria-hidden"), "true", "aria-hidden");
  const css = readdirSync(new URL("../css/", import.meta.url))
    .filter((a) => a.endsWith(".css"))
    .map((a) => ler(`css/${a}`).replace(/\/\*[\s\S]*?\*\//g, ""))
    .join("\n");
  const regrasDoContador = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, seletor]) =>
    /(^|[\s,>+~])(#items-counter|\.items-counter-text|\.stats-bar)(?![\w-])/.test(seletor.trim()),
  );
  assert.ok(regrasDoContador.length >= 1, "a regra .items-counter-text existe");
  for (const [, seletor, corpo] of regrasDoContador) {
    assert.doesNotMatch(corpo, /display\s*:\s*none|visibility\s*:\s*hidden|content-visibility\s*:\s*hidden/, seletor.trim());
  }
});

test("a grade de cards não é uma região viva (o leitor leria todos os cards a cada filtro)", () => {
  const grade = html.match(/<div[^>]*id="box-projects"[^>]*>/)?.[0] ?? "";
  assert.ok(grade, "a grade #box-projects existe");
  assert.doesNotMatch(grade, /aria-live/);
});

test("o contador é a região viva: role status, polite e atômico", () => {
  const contador = html.match(/<span[^>]*id="items-counter"[^>]*>/)?.[0] ?? "";
  assert.match(contador, /role="status"/);
  assert.match(contador, /aria-live="polite"/);
  assert.match(contador, /aria-atomic="true"/);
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
