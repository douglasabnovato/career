/* curriculos-dom.test.js — o comportamento dos currículos sob demanda no App, com um DOM falso (career#57, itens 51 e 53).
   O app.js lê o DOM ao ser importado; aqui um `document` mínimo, só com o que estes caminhos usam, roda os métodos de
   verdade, sem dependência nova. Cobre o que as guardas de código não cobriam (R19 da QA do #58):
   - a corrida: a cópia local que chega depois não apaga os currículos da API (M1);
   - a falha do módulo não aparece fora da seção de currículos (M3);
   - o foco do "Tentar de novo": o título, e numa nova falha o botão novo, nunca o BODY;
   - o endereço novo a cada tentativa (?tentativa=n). */
import { test, before } from "node:test";
import assert from "node:assert/strict";

/* Um elemento falso: guarda filhos, atributos, ouvintes e o foco. */
function elemento(tag = "div") {
  const ouvintes = {};
  const atributos = {};
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    textContent: "",
    innerHTML: "",
    className: "",
    hidden: false,
    dataset: {},
    style: {},
    trocas: 0,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute: (n, v) => (atributos[n] = String(v)),
    getAttribute: (n) => atributos[n] ?? null,
    removeAttribute: (n) => delete atributos[n],
    addEventListener: (tipo, fazer) => (ouvintes[tipo] ??= []).push(fazer),
    disparar: (tipo) => (ouvintes[tipo] ?? []).forEach((fazer) => fazer({ target: el })),
    append: (...filhos) => el.children.push(...filhos),
    replaceChildren: (...filhos) => {
      el.children = filhos;
      el.trocas++;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    focus: () => (globalThis.document.activeElement = el),
  };
  return el;
}

const porSeletor = new Map();
const corpo = elemento("body");
globalThis.document = {
  body: corpo,
  activeElement: corpo,
  querySelector: (seletor) => {
    if (!porSeletor.has(seletor)) porSeletor.set(seletor, elemento(seletor === "#section-title" ? "h1" : "div"));
    return porSeletor.get(seletor);
  },
  querySelectorAll: () => [],
  createElement: (tag) => elemento(tag),
};

let App, CURRICULOS_PENDENTES, endereco;
before(async () => {
  ({ App, CURRICULOS_PENDENTES } = await import("../js/app.js"));
  ({ endereco } = await import("../js/curriculos-sob-demanda.js"));
});

const DA_API = Object.freeze([{ slug: "a" }, { slug: "b" }, { slug: "c" }]);

test("corrida: a API chega enquanto a cópia local carrega, e a cópia não apaga a API (M1)", async () => {
  App.state.dados.curriculos = CURRICULOS_PENDENTES;
  const carga = App.garantirCurriculos();
  App.state.dados.curriculos = DA_API; // o catálogo remoto chegou (usarCatalogo) antes da cópia
  await carga;
  assert.equal(App.state.dados.curriculos, DA_API);
});

test("sem a API, a cópia local entra no lugar da espera", async () => {
  App.state.dados.curriculos = CURRICULOS_PENDENTES;
  await App.garantirCurriculos();
  assert.ok(App.state.dados.curriculos.length > 3, "os modelos da cópia local");
  assert.ok(App.curriculosProntos());
});

test("a falha do módulo não aparece fora da seção de currículos (M3)", () => {
  App.state.secaoAtual = "companies";
  App.el.contador.textContent = "Mostrando 8 de 43 empresas";
  const trocasAntes = App.el.container.trocas;
  App.renderFalhaCurriculos();
  assert.equal(App.el.container.trocas, trocasAntes, "a grade de Empresas fica intacta");
  assert.equal(App.el.contador.textContent, "Mostrando 8 de 43 empresas");
});

test('"Tentar de novo" leva o foco ao título, e uma nova falha o leva ao botão novo, nunca ao BODY', () => {
  const renderDeVerdade = App.render;
  App.render = () => {}; // só o foco importa aqui: o redesenho tem os próprios testes
  try {
    App.state.secaoAtual = "curriculos";
    App.renderFalhaCurriculos();
    assert.equal(App.el.contador.textContent, "Currículos indisponíveis");
    const botao = App.el.container.children[0].children[1];
    assert.equal(botao.textContent, "Tentar de novo");
    botao.focus();

    botao.disparar("click");
    assert.equal(document.activeElement, App.el.titulo, "o foco vai ao título antes do redesenho");
    assert.equal(App.el.titulo.getAttribute("tabindex"), "-1", "o título recebe foco por código");

    App.renderFalhaCurriculos(); // a nova tentativa também falhou
    const botaoNovo = App.el.container.children[0].children[1];
    assert.notEqual(botaoNovo, botao);
    assert.equal(document.activeElement, botaoNovo, "na nova falha, o foco vai ao botão novo");
    assert.notEqual(document.activeElement, document.body);
  } finally {
    App.render = renderDeVerdade;
  }
});

test("a 1ª falha não rouba o foco de quem está em outro lugar (F3, R19 da QA do #59)", () => {
  App.state.secaoAtual = "curriculos";
  const outro = document.createElement("input"); // ex.: a busca ou o botão do menu
  outro.focus();
  App.renderFalhaCurriculos();
  assert.equal(document.activeElement, outro, 'o foco só vai ao botão novo quando vinha do "Tentar de novo"');
});

test("cada nova tentativa pede outro endereço, para o Firefox e o Safari não repetirem a falha guardada", () => {
  assert.equal(endereco("./curriculos-render.js", 0), "./curriculos-render.js", "a 1ª carga usa o endereço puro (o da pré-carga)");
  assert.equal(endereco("./curriculos-render.js", 1), "./curriculos-render.js?tentativa=1");
  assert.equal(endereco("./curriculos.js", 3), "./curriculos.js?tentativa=3");
});

/* Fim de curriculos-dom.test.js */
