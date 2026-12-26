/* miniaturas.test.js — os cards, o detalhe e o banner usam a miniatura WebP, e toda foto do catálogo tem a dela.
   Com as fotos grandes, o LCP da home no celular era de 5,5 s na produção (26/12/2026). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { miniatura } from "../js/miniaturas.js";
import { companies } from "../js/good-companies.js";
import { jobs } from "../js/jobs.js";
import { profiles } from "../js/perfis-dev.js";

const raiz = (caminho) => new URL(`../${caminho}`, import.meta.url);
const locais = [...companies, ...jobs, ...profiles].map((i) => i.thumb).filter((t) => t?.startsWith("./assets/thumb_"));

test("toda foto local do catálogo tem as 2 miniaturas, e a do card pesa até 60 KB", () => {
  assert.ok(locais.length >= 40, `só ${locais.length} fotos locais`);
  for (const foto of locais) {
    for (const largura of [640, 1200]) {
      const m = miniatura(foto, largura);
      assert.notEqual(m, foto, `${foto} não vira miniatura`);
      assert.ok(existsSync(raiz(m)), `falta ${m}: rode scripts/miniaturas-career.mjs no learntech-content`);
    }
    assert.ok(statSync(raiz(miniatura(foto))).size <= 60 * 1024, `${foto}: miniatura pesada`);
  }
});

test("outros endereços passam como estão", () => {
  for (const u of ["https://www.google.com/s2/favicons?domain=x.com", "./assets/logo/logo-career-320.webp", undefined, ""]) {
    assert.equal(miniatura(u), u);
  }
});

test("card, detalhe e banner pedem a miniatura; só o 1º slide do banner carrega com prioridade", () => {
  const ler = (f) => readFileSync(raiz(f), "utf8");
  assert.match(ler("js/app.js"), /img\.src = miniatura\(item\.thumb\)/);
  assert.match(ler("js/detalhe.js"), /thumb\.src = urlSegura\(miniatura\(item\.thumb\)\)/);
  assert.match(ler("js/banner.js"), /i === 0 \? 'fetchpriority="high"' : 'loading="lazy"'/);
});

/* Fim de miniaturas.test.js */
