/* menu-foco.test.js — a 360 px, escolher uma seção no menu fecha o menu, e o foco volta ao botão do menu, não ao BODY
   (item 52 da fila, R19 da UX/UI do #58). O app.js lê o DOM ao ser importado: um `document` mínimo e falso, sem dependência nova. */
import { test, before } from "node:test";
import assert from "node:assert/strict";

function elemento() {
  const ouvintes = {};
  const atributos = {};
  const classes = new Set();
  const el = {
    children: [],
    textContent: "",
    dataset: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c) => (classes.has(c) ? !classes.delete(c) : Boolean(classes.add(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute: (n, v) => (atributos[n] = String(v)),
    getAttribute: (n) => atributos[n] ?? null,
    addEventListener: (tipo, fazer) => (ouvintes[tipo] ??= []).push(fazer),
    disparar: (tipo) => (ouvintes[tipo] ?? []).forEach((fazer) => fazer({ target: el })),
    dispatchEvent: (evento) => (ouvintes[evento.type] ?? []).forEach((fazer) => fazer({ type: evento.type, target: el })),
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
const ouvintesDoDocumento = {};
globalThis.document = {
  body: corpo,
  activeElement: corpo,
  addEventListener: (tipo, fazer) => (ouvintesDoDocumento[tipo] ??= []).push(fazer),
  /* Só o último ouvinte: cada montar() liga os eventos de novo, num App com o menu novo. */
  tecla: (key) => {
    const evento = { key, target: globalThis.document.activeElement, defaultPrevented: false };
    evento.preventDefault = () => (evento.defaultPrevented = true);
    ouvintesDoDocumento.keydown?.at(-1)?.(evento);
    return evento;
  },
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
  App.el.busca = elemento();
  App.el.busca.value = "";
  App.el.navLinks = [botaoSecao];
  App.trocarSecao = () => {};
  App.buscar = () => {}; // o input da busca refaz a busca 300 ms depois; aqui só o evento importa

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

/* Abre o menu pelo botão, como a pessoa faz (item 55). */
function abrirMenu() {
  App.el.menuToggle.disparar("click");
  assert.ok(App.el.menu.classList.contains("open"));
  assert.equal(App.el.menuToggle.getAttribute("aria-expanded"), "true");
}

test("Escape com o foco num item do menu aberto fecha o menu e devolve o foco ao botão do menu (item 55)", () => {
  const botaoSecao = montar(360);
  abrirMenu();
  botaoSecao.focus();
  document.tecla("Escape");
  assert.ok(!App.el.menu.classList.contains("open"), "o menu fecha");
  assert.equal(App.el.menuToggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, App.el.menuToggle, "o foco não fica no item escondido");
});

test("Escape com o foco no botão do menu fecha o menu e mantém o foco no botão", () => {
  montar(360);
  abrirMenu();
  App.el.menuToggle.focus();
  document.tecla("Escape");
  assert.ok(!App.el.menu.classList.contains("open"));
  assert.equal(document.activeElement, App.el.menuToggle);
});

test("Escape na busca vazia fecha o menu sem roubar o foco", () => {
  montar(360);
  abrirMenu();
  App.el.busca.focus();
  document.tecla("Escape");
  assert.ok(!App.el.menu.classList.contains("open"));
  assert.equal(document.activeElement, App.el.busca);
});

test("Escape na busca com texto só limpa: o menu continua aberto (R19 da UX/UI do #61)", () => {
  montar(360);
  abrirMenu();
  App.el.busca.value = "dev";
  const entradas = [];
  App.el.busca.addEventListener("input", (evento) => entradas.push(evento.target.value));
  App.el.busca.focus();
  const evento = document.tecla("Escape");
  assert.ok(App.el.menu.classList.contains("open"), "uma coisa por tecla");
  assert.equal(document.activeElement, App.el.busca);
  // A limpeza é do app, e não do nativo do type=search, que o WebKit não tem (R19 da QA do #63).
  assert.equal(App.el.busca.value, "");
  assert.ok(evento.defaultPrevented, "o nativo não limpa de novo");
  assert.deepEqual(entradas, [""], "o input refaz a busca, como a limpeza nativa");
});

test("Escape num item do menu fecha o menu mesmo com texto na busca (R19 da QA do #63)", () => {
  const botaoSecao = montar(360);
  abrirMenu();
  App.el.busca.value = "dev";
  botaoSecao.focus();
  document.tecla("Escape");
  assert.ok(!App.el.menu.classList.contains("open"));
  assert.equal(document.activeElement, App.el.menuToggle);
  assert.equal(App.el.busca.value, "dev", "a busca só é limpa quando o Escape é nela");
});

test("Escape com o menu fechado, ou outra tecla com ele aberto, não mexe em nada", () => {
  const botaoSecao = montar(360);
  botaoSecao.focus();
  document.tecla("Escape");
  assert.equal(document.activeElement, botaoSecao, "menu fechado: o Escape é de outro (ex.: o campo de busca)");
  assert.equal(App.el.menuToggle.getAttribute("aria-expanded"), null);
  abrirMenu();
  document.tecla("Enter");
  assert.ok(App.el.menu.classList.contains("open"), "outra tecla não fecha");
});

/* Fim de menu-foco.test.js */
