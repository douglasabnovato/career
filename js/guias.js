/* guias.js — área de guias (busca) e página de um guia (sumário, respostas, copiar e marcar). O texto já vem pronto no
   HTML, gerado por learntech-content: sem JavaScript, só faltam a busca, os botões e a memória das marcas. */

import { carregarIdentificacao } from "./api.js";
import { buscarNosGuias, textoDoEstado } from "./busca-guias.js";
import { inicializarTema } from "./theme.js";

const $ = (id) => document.getElementById(id);

function criar(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto) el.textContent = texto;
  return el;
}

function ligarCabecalho() {
  inicializarTema({ iconeTema: $("theme-icon"), botaoTema: $("theme-toggle") });
  $("year").textContent = new Date().getFullYear();
  /* O início reabre na seção escolhida (mesma chave de app.js). */
  document.querySelectorAll(".nav-link[data-secao]").forEach((link) => {
    link.addEventListener("click", () => {
      try {
        localStorage.setItem("career:secao", link.dataset.secao);
      } catch (e) {
        void e;
      }
    });
  });
  const botao = $("menu-toggle");
  const menu = $("header-menu");
  const abrir = (aberto) => {
    menu.classList.toggle("open", aberto);
    botao.setAttribute("aria-expanded", String(aberto));
  };
  botao.addEventListener("click", () => abrir(!menu.classList.contains("open")));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !menu.classList.contains("open")) return;
    abrir(false);
    botao.focus();
  });
}

function ligarBusca(area) {
  const form = area.querySelector(".guia-busca");
  const campo = $("busca-guias");
  const estado = $("busca-estado");
  const resultados = $("busca-resultados");
  const lista = $("lista-guias");
  let indice = null;

  /* O índice só é baixado quando a pessoa vai buscar. Se falhar, a próxima letra tenta de novo. */
  const carregar = () => {
    indice ??= fetch("./busca.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} em busca.json`))))
      .catch((e) => {
        indice = null;
        throw e;
      });
    return indice;
  };

  const mostrar = async () => {
    const termo = campo.value.trim();
    const url = new URL(location.href);
    if (termo) url.searchParams.set("q", termo);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    if (!termo) {
      estado.textContent = "";
      resultados.hidden = true;
      lista.hidden = false;
      return;
    }
    let guias;
    try {
      guias = await carregar();
    } catch (e) {
      void e;
      estado.textContent = "A busca não carregou. Confira a conexão e tente de novo.";
      resultados.hidden = true;
      lista.hidden = false;
      return;
    }
    if (campo.value.trim() !== termo) return; /* a pessoa já digitou outra coisa */
    const achados = buscarNosGuias(guias, termo);
    resultados.replaceChildren(
      ...achados.map((a) => {
        const li = document.createElement("li");
        const link = criar("a", "guia-resultado", "");
        link.href = `./${encodeURIComponent(a.slug)}.html#${encodeURIComponent(a.id)}`;
        link.append(
          criar("strong", "", a.titulo),
          criar("span", "guia-resultado__guia", a.guia),
          criar("span", "guia-resultado__trecho", a.trecho),
        );
        li.append(link);
        return li;
      }),
    );
    estado.textContent = textoDoEstado(achados.length);
    resultados.hidden = achados.length === 0;
    lista.hidden = achados.length > 0;
  };

  let espera;
  campo.addEventListener("focus", () => carregar().catch(() => {}), { once: true });
  campo.addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(mostrar, 200);
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(espera);
    mostrar();
  });
  campo.value = new URLSearchParams(location.search).get("q") ?? "";
  if (campo.value) mostrar();
}

function ligarRespostas() {
  const respostas = [...document.querySelectorAll(".guia-resposta")];
  if (!respostas.length) return;
  const botao = criar("button", "guia-botao", "Abrir todas as respostas");
  botao.type = "button";
  const todasAbertas = () => respostas.every((r) => r.open);
  const rotular = () => (botao.textContent = todasAbertas() ? "Fechar todas as respostas" : "Abrir todas as respostas");
  botao.addEventListener("click", () => {
    const abrir = !todasAbertas();
    respostas.forEach((r) => (r.open = abrir));
    rotular();
  });
  respostas.forEach((r) => r.addEventListener("toggle", rotular));
  document.querySelector(".guia-acoes")?.append(botao);

  /* No papel, a resposta fechada sumiria. */
  let fechadas = [];
  addEventListener("beforeprint", () => {
    fechadas = respostas.filter((r) => !r.open);
    fechadas.forEach((r) => (r.open = true));
  });
  addEventListener("afterprint", () => fechadas.forEach((r) => (r.open = false)));
}

/* Texto de um modelo: o do bloco de código, ou as linhas da citação. */
function textoParaCopiar(caixa) {
  const pre = caixa.querySelector("pre");
  if (pre) return pre.textContent;
  return [...caixa.querySelectorAll("p")].map((p) => p.innerText).join("\n\n");
}

function ligarCopiar() {
  const aviso = $("guia-aviso"); /* região viva, já no HTML */
  if (!navigator.clipboard || !aviso) return;
  let titulo = "";
  let n = 0;
  document.querySelectorAll(".guia-corpo :is(h2, h3, h4, h5), .guia-copiavel").forEach((caixa) => {
    if (!caixa.matches(".guia-copiavel")) {
      titulo = caixa.textContent.trim();
      n = 0;
      return;
    }
    n++;
    const botao = criar("button", "guia-botao guia-copiar", "Copiar");
    botao.type = "button";
    /* O roteiro em inglês tem lang="en": o botão continua em português. */
    botao.lang = "pt-BR";
    /* Cada botão diz o que copia. O segundo sob o mesmo título leva o número. */
    botao.setAttribute("aria-label", `Copiar: ${titulo}${n > 1 ? ` (${n})` : ""}`);
    botao.addEventListener("click", async () => {
      let resultado = "Copiado";
      try {
        await navigator.clipboard.writeText(textoParaCopiar(caixa));
      } catch (e) {
        void e;
        resultado = "Não copiou";
      }
      botao.textContent = resultado;
      aviso.textContent = resultado;
      setTimeout(() => {
        botao.textContent = "Copiar";
        aviso.textContent = "";
      }, 2000);
    });
    caixa.append(botao);
  });
}

/* As marcas das listas e das tabelas ficam só neste navegador. */
function ligarMarcas(slug) {
  const caixas = [...document.querySelectorAll('.guia-corpo input[type="checkbox"]')];
  const chave = `career:guia:${slug}`;
  let marcadas = [];
  try {
    const salvo = JSON.parse(localStorage.getItem(chave) ?? "[]");
    if (Array.isArray(salvo)) marcadas = salvo;
  } catch (e) {
    void e;
  }
  /* A marca é guardada pelo texto do item, e não pela posição: se o guia mudar, ela não vai para o item errado. */
  const nome = (c) => c.getAttribute("aria-label") ?? c.closest("label").textContent.trim();
  caixas.forEach((c) => {
    c.checked = marcadas.includes(nome(c));
    c.addEventListener("change", () => {
      try {
        localStorage.setItem(chave, JSON.stringify(caixas.filter((x) => x.checked).map(nome)));
      } catch (e) {
        void e;
      }
    });
  });
}

function ligarSumario() {
  const sumario = document.querySelector(".guia-sumario details");
  if (!sumario) return;
  const larga = matchMedia("(min-width: 1025px)");
  sumario.open = larga.matches;
  larga.addEventListener("change", () => (sumario.open = larga.matches));
  sumario.addEventListener("click", (e) => {
    if (!larga.matches && e.target.closest("a")) sumario.open = false;
  });
}

carregarIdentificacao("career");
ligarCabecalho();
const area = document.querySelector("[data-guias]");
const guia = document.querySelector("[data-guia]");
if (area) ligarBusca(area);
if (guia) {
  ligarSumario();
  ligarRespostas();
  ligarCopiar();
  ligarMarcas(guia.dataset.guia);
}

/* Fim de guias.js */
