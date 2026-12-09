/* menu-foco.test.js — a 360 px, escolher uma seção no menu fecha o menu, e o foco volta ao botão do menu, não ao BODY
   (item 52 da fila, R19 da UX/UI do #58). O app.js lê o DOM ao ser importado: um `document` mínimo e falso, sem dependência nova. */
import { test, before } from "node:test";
import assert from "node:assert/strict";

function elemento() {
  const ouvintes = {};
  const atributos = {};
  const el = {
    children: [],
    textContent: "",
    dataset: {},
    classList: { add() {}, remove() {}, toggle: () => false, contains: () => false },
    setAttribute: (n, v) => (atributos[n] = String(v)),
    getAttribute: (n) => atributos[n] ?? null,
    addEventListener: (tipo, fazer) => (ouvintes[tipo] ??= []).push(fazer),
    disparar: (tipo) => (ouvintes[tipo] ?? []).forEach((fazer) => fazer({ target: el })),
    append: (...filhos) => el.children.push(...filhos),
    contains: (outro) => outro === el || el.children.includes(outro),
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: () => (globalThis.document.activeElement = el),
  };
  return el;
}

const porSeletor = new Map();
const corpo = elemento();
globalThis.document = {
  body: corpo,
  activeElement: corpo,
  querySelector: (seletor) => {
    if (!porSeletor.has(seletor)) porSeletor.set(seletor, elemento());
    return porSeletor.get(seletor);
  },
  querySelectorAll: () => [],
  createElement: () => elemento(),
};

let App;
before(async () => {
  ({ App } = await import("../js/app.js"));
});

/* Liga os eventos com 1 botão de seção dentro do menu, e a troca de seção sem redesenho (o foco é o que importa). */
function montar(largura) {
  globalThis.window = { innerWidth: largura };
  const botaoSecao = elemento();
  botaoSecao.id = "nav-curriculos";
  App.el.menu = elemento();
  App.el.menu.append(botaoSecao);
  App.el.menuToggle = elemento();
  App.el.navLinks = [botaoSecao];
  App.trocarSecao = () => {};
  App.ligarEventos();
  return botaoSecao;
}

test("a 360 px, escolher a seção pelo teclado fecha o menu e devolve o foco ao botão do menu", () => {
  const botaoSecao = montar(360);
  botaoSecao.focus();
  botaoSecao.disparar("click");
  assert.equal(App.el.menuToggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, App.el.menuToggle, "o foco não cai no BODY");
});

test("sem o foco no menu (ex.: o foco já estava em outro lugar), o clique não rouba o foco", () => {
  const botaoSecao = montar(360);
  const outro = elemento();
  outro.focus();
  botaoSecao.disparar("click");
  assert.equal(document.activeElement, outro);
});

test("a 1440 px, o menu não fecha e o foco fica no botão da seção", () => {
  const botaoSecao = montar(1440);
  botaoSecao.focus();
  botaoSecao.disparar("click");
  assert.equal(document.activeElement, botaoSecao);
});

/* Fim de menu-foco.test.js */
