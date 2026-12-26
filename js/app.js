/* app.js — estado, renderização, busca, paginação e navegação entre seções do Career. */

import { companies } from "./good-companies.js";
import { jobs } from "./jobs.js";
import { profiles } from "./perfis-dev.js";
import { launchBanner, montarDestaques } from "./banner-data.js";
import { normalizar, urlSegura, textoContador, ROTULOS_SECOES } from "./utils.js";
import { iniciarBanner } from "./banner.js";

import { miniatura } from "./miniaturas.js";
import { inicializarTema } from "./theme.js";
import { carregarRenderCurriculos, carregarCopiaCurriculos } from "./curriculos-sob-demanda.js";
import {
  lerFiltroDaUrl,
  lerModeloDaUrl,
  escreverFiltroNaUrl,
  categoriaDe,
  categoriasDe,
  casarCategoria,
  SECOES_COM_CATEGORIA,
} from "./filtro-url.js";

const CHAVE_SECAO = "career:secao";

/* Tipo usado na URL da página de detalhe para cada seção de cards. */
const TIPO_DETALHE = { companies: "empresas", jobs: "vagas", profiles: "perfis" };

/* Os currículos chegam sob demanda (career#57): até lá, a seção existe com esta lista vazia (e não some do menu). */
export const CURRICULOS_PENDENTES = Object.freeze([]);

export const App = {
  state: {
    secaoAtual: "companies",

    dados: {
      companies,
      jobs,
      profiles,
      curriculos: CURRICULOS_PENDENTES,
    },

    filtrados: [],

    /* Categoria escolhida no filtro da seção atual ("" = todas). */
    categoria: "",

    visiveis: 8,
    lote: 6,
  },

  el: {
    container: document.querySelector("#box-projects"),
    template: document.querySelector("#card-template"),
    busca: document.querySelector("#search-input"),
    filtroCategoria: document.querySelector("#category-filter"),
    caixaFiltro: document.querySelector("#category-filter-box"),
    navLinks: document.querySelectorAll("button.nav-link") /* "Guias" é um link para outra página, e não uma seção */,
    titulo: document.querySelector("#section-title"),
    subtitulo: document.querySelector("#section-subtitle"),
    contador: document.querySelector("#items-counter"),
    ano: document.querySelector("#year"),
    iconeTema: document.querySelector("#theme-icon"),
    botaoTema: document.querySelector("#theme-toggle"),
    menuToggle: document.querySelector("#menu-toggle"),
    menu: document.querySelector("#header-menu"),
    verMais: document.querySelector("#load-more"),
    fim: document.querySelector("#end-message"),
    bannerTrack: document.querySelector("#banner-track"),
    bannerDots: document.querySelector("#banner-dots"),
    curriculoTemplate: document.querySelector("#curriculo-template"),
  },

  secoes: {
    companies: {
      titulo: 'Empresas <span class="highlight">Legais</span>',
      subtitulo: "Me contaram que essas empresas eram legais para trabalhar, tinham cultura sólida e oportunidades desafiadoras",
      ...ROTULOS_SECOES.companies,
      acao: "Ver Empresa",
    },

    jobs: {
      titulo: 'Plataformas de <span class="highlight">vagas</span>',
      subtitulo: "Os melhores lugares para buscar sua próxima vaga tech.",
      ...ROTULOS_SECOES.jobs,
      acao: "Ver Oportunidade",
    },

    profiles: {
      titulo: 'Perfis de <span class="highlight">devs</span>',
      subtitulo: "Referências e mentores que inspiram a comunidade.",
      ...ROTULOS_SECOES.profiles,
      acao: "Ver Perfil",
    },

    curriculos: {
      titulo: 'Modelos de <span class="highlight">Currículos</span>',
      subtitulo: "Explore diferentes modelos de currículos e referências para apresentar sua experiência profissional.",
      ...ROTULOS_SECOES.curriculos,
      acao: "Ver Currículo",
    },
  },

  init() {
    /* Um link com ?secao=&categoria= tem prioridade sobre a seção salva no navegador. */
    const daUrl = lerFiltroDaUrl(globalThis.location?.search);

    /* ?modelo=<slug> abre um modelo de currículo direto (career#29); sem seção na URL, ele leva aos currículos. */
    this.state.modeloPedido = lerModeloDaUrl(globalThis.location?.search);

    this.state.secaoAtual = daUrl.secao || (this.state.modeloPedido ? "curriculos" : this.lerSecaoSalva());

    this.definirAno();

    inicializarTema({
      iconeTema: this.el.iconeTema,
      botaoTema: this.el.botaoTema,
    });

    this.ligarEventos();

    this.trocarSecao(this.state.secaoAtual, true, daUrl.categoria);

    /* Com a página ociosa, só o render dos currículos (3,2 kB): os dados vêm da API, e abrir a seção fica sem ida à rede
       no 3G (career#57). A cópia local (16,6 kB) fica para quando a API não trouxer os currículos. */
    const quandoOcioso = globalThis.requestIdleCallback ?? ((fazer) => setTimeout(fazer, 1500));

    quandoOcioso(() => carregarRenderCurriculos().catch(() => {}), { timeout: 4000 });

    iniciarBanner({
      bannerTrack: this.el.bannerTrack,
      bannerDots: this.el.bannerDots,
      destaques: (this.destaques || launchBanner).filter((item) => item && item.title),
    });
  },

  lerSecaoSalva() {
    try {
      const salva = localStorage.getItem(CHAVE_SECAO);

      return this.state.dados[salva] ? salva : "companies";
    } catch (e) {
      void e;
      return "companies";
    }
  },

  definirAno() {
    if (this.el.ano) {
      this.el.ano.textContent = new Date().getFullYear();
    }
  },

  detalheDe(item) {
    return item.location || item.duration || "—";
  },

  render() {
    const dados = this.state.filtrados;
    const secao = this.secoes[this.state.secaoAtual];

    /* Modelo de currículo aberto antes de redesenhar (o catálogo da API pode chegar depois): continua aberto. */
    const abertoAntes = this.el.container.querySelector(".resume-item.is-open")?.dataset.slug;

    this.el.container.innerHTML = "";

    /* Currículos ainda não carregados (career#57): um aviso curto, e o render de novo quando chegarem. */
    if (this.state.secaoAtual === "curriculos" && !this.curriculosProntos()) {
      this.renderCarregandoCurriculos();

      return;
    }

    if (!dados || dados.length === 0) {
      this.renderVazio(secao);

      this.atualizarContador(0, 0);

      this.el.verMais.hidden = true;
      this.el.fim.hidden = true;

      return;
    }

    /*
     * Currículos possuem uma estrutura
     * diferente dos cards tradicionais.
     */
    if (this.state.secaoAtual === "curriculos") {
      /* O modelo do link direto entra na parte visível da lista, mesmo que esteja depois do primeiro lote. */
      const pedido = this.state.modeloPedido ? dados.findIndex((c) => c.slug === this.state.modeloPedido) : -1;

      if (pedido >= this.state.visiveis) this.state.visiveis = pedido + 1;

      const { renderCurriculos, abrirModelo } = this.moduloCurriculos;

      renderCurriculos({
        container: this.el.container,
        template: this.el.curriculoTemplate,
        dados,
        visiveis: this.state.visiveis,
      });

      /* Abre uma vez só; se o modelo ainda não chegou (só na API), tenta de novo quando o catálogo remoto carregar. */
      if (pedido >= 0 && abrirModelo(this.el.container, this.state.modeloPedido)) this.state.modeloPedido = "";
      else if (abertoAntes) abrirModelo(this.el.container, abertoAntes, { rolar: false });

      const exibidos = Math.min(this.state.visiveis, dados.length);

      this.atualizarContador(exibidos, dados.length);

      const acabou = exibidos >= dados.length;

      this.el.verMais.hidden = acabou;
      this.el.fim.hidden = !acabou;

      return;
    }

    /*
     * Empresas, vagas e perfis continuam
     * utilizando o card original.
     */
    const fragmento = document.createDocumentFragment();

    dados.slice(0, this.state.visiveis).forEach((item) => {
      const clone = this.el.template.content.cloneNode(true);

      const link = clone.querySelector(".card");

      const img = clone.querySelector("img");

      if (item.slug && item.detalhe && TIPO_DETALHE[this.state.secaoAtual]) {
        /* Item com página de detalhe: abre detalhe.html na mesma aba. */
        link.href = `detalhe.html?tipo=${TIPO_DETALHE[this.state.secaoAtual]}&id=${encodeURIComponent(item.slug)}`; /* "?" é o formato do sitemap.xml e é rastreável; o serve.json evita que o "npx serve" descarte a query. */

        link.removeAttribute("target");

        link.removeAttribute("rel");
      } else {
        link.href = urlSegura(item.site_url) || "#"; /* só https:, http:, mailto: ou caminho relativo */

        /* O nome acessível é o próprio texto do card; o aviso de nova aba vai num texto só para leitor de tela. */
        const aviso = document.createElement("span");

        aviso.className = "sr-only";

        aviso.textContent = " (abre em nova aba)";

        link.appendChild(aviso);
      }

      img.src = miniatura(item.thumb) || "./assets/logo/logo-career-320.webp";

      img.alt = ""; /* decorativa: o título do card já diz o nome */

      img.addEventListener(
        "error",
        () => {
          img.src = "./assets/logo/logo-career-320.webp";
        },
        { once: true },
      );

      clone.querySelector(".title").textContent = item.title || "Sem título";

      clone.querySelector(".text--medium").textContent = this.detalheDe(item);

      clone.querySelector(".badge").textContent = item.category || "Geral";

      clone.querySelector(".visit-label").textContent = secao.acao;

      fragmento.appendChild(clone);
    });

    this.el.container.appendChild(fragmento);

    const exibidos = Math.min(this.state.visiveis, dados.length);

    this.atualizarContador(exibidos, dados.length);

    const acabou = exibidos >= dados.length;

    this.el.verMais.hidden = acabou;
    this.el.fim.hidden = !acabou;
  },

  atualizarContador(exibidos, total) {
    this.el.contador.textContent = textoContador(exibidos, total, this.secoes[this.state.secaoAtual]);
  },

  trocarSecao(nome, inicial = false, categoria = "") {
    /*
     * Impede navegação para uma seção
     * que não existe nos dados.
     */
    if (!this.state.dados[nome]) {
      console.warn(`Seção não encontrada: ${nome}`);
      return;
    }

    if (!inicial && this.state.secaoAtual === nome) {
      return;
    }

    this.state.secaoAtual = nome;
    this.state.visiveis = 8;

    try {
      localStorage.setItem(CHAVE_SECAO, nome);
    } catch (e) {
      void e;
    }

    /*
     * Atualiza estado visual dos botões.
     */
    this.el.navLinks.forEach((link) => {
      const ativo = link.id === `nav-${nome}`;

      link.classList.toggle("active", ativo);

      if (link.hasAttribute("aria-pressed")) {
        link.setAttribute("aria-pressed", String(ativo));
      }
    });

    const secao = this.secoes[nome];

    this.el.titulo.innerHTML = secao.titulo;

    this.el.subtitulo.textContent = secao.subtitulo;

    document.title = "Career | learnTECH";

    this.el.busca.value = "";

    /* Troca de seção zera a categoria; na abertura da página, ela pode vir do link. */
    this.state.categoria = categoria;

    this.listaDoFiltro = null;

    this.aplicarFiltros("");

    this.atualizarUrl();
  },

  /*
   * Monta as opções do filtro de categoria da seção atual.
   * Só refaz quando a lista de dados muda (troca de seção ou catálogo da API).
   */
  montarFiltro() {
    const origem = this.state.dados[this.state.secaoAtual];

    const temCategoria = SECOES_COM_CATEGORIA.includes(this.state.secaoAtual);

    if (this.el.caixaFiltro) this.el.caixaFiltro.hidden = !temCategoria;

    if (!temCategoria) {
      this.state.categoria = "";

      return;
    }

    const categorias = categoriasDe(origem);

    /* Categoria do link que não existe na seção é ignorada. */
    this.state.categoria = casarCategoria(categorias, this.state.categoria);

    if (!this.el.filtroCategoria || this.listaDoFiltro === origem) {
      if (this.el.filtroCategoria) this.el.filtroCategoria.value = this.state.categoria;

      return;
    }

    this.listaDoFiltro = origem;

    const opcoes = [new Option("Todas", "")];

    categorias.forEach((c) => opcoes.push(new Option(c, c)));

    this.el.filtroCategoria.replaceChildren(...opcoes);

    this.el.filtroCategoria.value = this.state.categoria;
  },

  /* Aplica busca e categoria juntas sobre os dados da seção atual. */
  aplicarFiltros(termo) {
    this.montarFiltro();

    const alvo = normalizar(termo).trim();

    const origem = this.state.dados[this.state.secaoAtual];

    const categoria = normalizar(this.state.categoria);

    this.state.filtrados = origem.filter((item) => {
      if (categoria && normalizar(categoriaDe(item)) !== categoria) return false;

      if (!alvo) return true;

      /* Busca específica para currículos. */
      if (this.state.secaoAtual === "curriculos") {
        const texto = [item.nome, item.titulo, item.localizacao, item.objetivo, item.resumo].filter(Boolean).join(" ");

        return normalizar(texto).includes(alvo);
      }

      /* Busca tradicional para empresas, vagas e perfis. */
      return normalizar(`${item.title || ""} ${item.category || ""} ${item.location || ""} ${item.duration || ""}`).includes(alvo);
    });

    this.render();
  },

  buscar(termo) {
    this.state.visiveis = 8;

    this.aplicarFiltros(termo);
  },

  definirCategoria(categoria) {
    this.state.categoria = categoria;

    this.state.visiveis = 8;

    this.aplicarFiltros(this.el.busca.value);

    this.atualizarUrl();
  },

  limparFiltros() {
    this.el.busca.value = "";

    this.definirCategoria("");

    this.el.busca.focus();
  },

  /* Grava seção e categoria na URL sem criar entrada no histórico, para o link poder ser compartilhado. */
  atualizarUrl() {
    try {
      const query = escreverFiltroNaUrl(location.search, { secao: this.state.secaoAtual, categoria: this.state.categoria });

      history.replaceState(history.state, "", `${location.pathname}${query}${location.hash}`);
    } catch (e) {
      void e;
    }
  },

  /* Estado vazio: mensagem e botão "Limpar filtros". */
  renderVazio(secao) {
    const caixa = document.createElement("div");

    caixa.className = "end-message empty-state";

    const texto = document.createElement("p");

    texto.textContent = `${secao.nenhum} ${secao.encontrado} com estes filtros.`;

    const botao = document.createElement("button");

    botao.type = "button";

    botao.className = "visit-btn clear-filters-btn";

    botao.textContent = "Limpar filtros";

    botao.addEventListener("click", () => this.limparFiltros());

    caixa.append(texto, botao);

    this.el.container.replaceChildren(caixa);
  },

  /* Os currículos estão prontos quando o render chegou e há dados (da API ou da cópia local) (career#57). */
  curriculosProntos() {
    return Boolean(this.moduloCurriculos) && this.state.dados.curriculos !== CURRICULOS_PENDENTES;
  },

  /* Traz o render e, se a API não trouxe os currículos, a cópia local. As cargas ficam guardadas (curriculos-sob-demanda.js). */
  async garantirCurriculos() {
    const precisaCopia = this.state.dados.curriculos === CURRICULOS_PENDENTES;

    const [modulo, copia] = await Promise.all([carregarRenderCurriculos(), precisaCopia ? carregarCopiaCurriculos() : null]);

    if (!this.moduloCurriculos) {
      this.moduloCurriculos = modulo;

      /* Accordion dos currículos: liga uma vez, quando o render chega. */
      modulo.iniciarAccordionCurriculos(this.el.container);
    }

    if (copia && this.state.dados.curriculos === CURRICULOS_PENDENTES) this.state.dados.curriculos = copia.curriculos;
  },

  /* Ao passar o mouse, tocar ou focar "Currículos": o render começa antes do clique. Só o render (3,2 kB): a cópia local
     (16,6 kB) só vem quando a seção abre sem a API, e não num hover (R19 da QA do #58, sev 1). Uma falha aqui fica para o clique. */
  preCarregarCurriculos() {
    carregarRenderCurriculos().catch(() => {});
  },

  renderCarregandoCurriculos() {
    const texto = document.createElement("p");

    texto.className = "end-message";

    texto.textContent = "Carregando os modelos de currículo…";

    this.el.container.replaceChildren(texto);

    /* O anúncio vai pelo contador, a região viva da página (career#47): a grade não vira região viva. */
    this.el.contador.textContent = "Carregando os modelos de currículo…";

    this.el.verMais.hidden = true;
    this.el.fim.hidden = true;

    if (this.esperandoCurriculos) return;

    this.esperandoCurriculos = true;

    this.garantirCurriculos()
      .then(() => {
        this.esperandoCurriculos = false;

        if (this.state.secaoAtual === "curriculos") this.aplicarFiltros(this.el.busca.value);
      })
      .catch(() => {
        this.esperandoCurriculos = false;

        this.renderFalhaCurriculos();
      });
  },

  /* Sem rede para o módulo: a mensagem e um botão para tentar de novo (a carga guardada foi liberada). */
  renderFalhaCurriculos() {
    if (this.state.secaoAtual !== "curriculos") return;

    const caixa = document.createElement("div");

    caixa.className = "end-message empty-state";

    const texto = document.createElement("p");

    texto.textContent = "Não foi possível carregar os modelos de currículo. Confira a sua conexão e tente de novo.";

    /* No contador, uma frase curta: a pílula não quebra a 360 px (R19 da UX/UI do #58). */
    this.el.contador.textContent = "Currículos indisponíveis";

    const botao = document.createElement("button");

    botao.type = "button";

    botao.className = "visit-btn clear-filters-btn";

    botao.textContent = "Tentar de novo";

    /* O botão some com o redesenho: o foco vai antes para o título da seção, e não cai no BODY (R19 da UX/UI do #58). */
    botao.addEventListener("click", () => {
      this.focarTitulo();

      this.render();
    });

    caixa.append(texto, botao);

    /* Se o foco estava no título (veio de "Tentar de novo"), a nova falha o leva ao botão novo. */
    const vinhaDaTentativa = document.activeElement === this.el.titulo;

    this.el.container.replaceChildren(caixa);

    if (vinhaDaTentativa) botao.focus();
  },

  focarTitulo() {
    this.el.titulo.setAttribute("tabindex", "-1");

    this.el.titulo.focus();
  },

  ligarEventos() {
    let atraso;

    /*
     * Campo de busca.
     */
    this.el.busca.addEventListener("input", (evento) => {
      clearTimeout(atraso);

      const valor = evento.target.value;

      atraso = setTimeout(() => this.buscar(valor), 300);
    });

    /*
     * Filtro por categoria.
     */
    this.el.filtroCategoria?.addEventListener("change", (evento) => this.definirCategoria(evento.target.value));

    /*
     * Botão "Ver mais".
     */
    this.el.verMais?.addEventListener("click", () => {
      this.state.visiveis += this.state.lote;

      this.render();
    });

    /*
     * Menu principal.
     */
    this.el.navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        const nome = link.id.replace("nav-", "");

        this.trocarSecao(nome);

        /* O menu fecha e o botão escolhido some: o foco volta ao botão do menu, e não cai no BODY (item 52, R19 da UX/UI do #58). */
        if (window.innerWidth <= 768) this.fecharMenu();
      });
    });

    /*
     * Menu mobile.
     */
    this.el.menuToggle?.addEventListener("click", () => {
      const aberto = this.el.menu.classList.toggle("open");

      this.el.menuToggle.setAttribute("aria-expanded", String(aberto));
    });

    /* Escape fecha o menu aberto e devolve o foco ao botão do menu, se ele estava num item do menu (item 55, R19 da UX/UI do #60).
       A ordem do Tab não muda: a busca fica entre o botão e o menu, na tela e no código (a ordem visual). */
    document.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape" || !this.el.menu?.classList.contains("open")) return;

      /* Na busca com texto, o Escape só limpa e o menu fica aberto: uma coisa por tecla (R19 da UX/UI do #61).
         A limpeza é feita aqui, e não deixada ao nativo do type=search, que o WebKit não tem (R19 da QA do #63):
         sem ela, lá o Escape não faria nada. O evento input refaz a busca, como a limpeza nativa. */
      if (evento.target === this.el.busca && this.el.busca.value) {
        evento.preventDefault();
        this.el.busca.value = "";
        this.el.busca.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }

      this.fecharMenu();
    });

    /*
     * Currículos sob demanda (career#57): o accordion liga quando o render chega (garantirCurriculos), e a carga
     * começa ao passar o mouse, tocar ou focar o botão, antes do clique.
     */
    const botaoCurriculos = document.querySelector("#nav-curriculos");

    ["pointerenter", "touchstart", "focus"].forEach((evento) =>
      botaoCurriculos?.addEventListener(evento, () => this.preCarregarCurriculos(), { once: true, passive: true }),
    );
  },

  /* Fecha o menu mobile; se o foco estava num item dele (que vai sumir), o foco vai ao botão do menu (não cai no BODY). */
  fecharMenu() {
    const focoNoMenu = Boolean(this.el.menu?.contains(document.activeElement));

    this.el.menu?.classList.remove("open");

    this.el.menuToggle?.setAttribute("aria-expanded", "false");

    if (focoNoMenu) this.el.menuToggle?.focus();
  },

  /*
   * Recebe o catálogo remoto sem apagar
   * os currículos locais.
   */
  usarCatalogo(cat) {
    this.state.dados = {
      companies: cat.companies,
      jobs: cat.jobs,
      profiles: cat.profiles,
      /* Modelos de currículo da API; se essa lista falhar, mantém o que havia: a cópia local, se já veio, ou a espera
         (career#57: a cópia local só é pedida quando a seção abre sem os currículos da API). */
      curriculos: cat.curriculos || this.state.dados.curriculos,
    };

    /* Sem seleção de destaques válida na API, mantém o banner local (launchBanner). */
    this.destaques = cat.destaques && typeof cat.destaques === "object" ? montarDestaques(this.state.dados, cat.destaques) : null;
  },
};

/* Fim de app.js */
