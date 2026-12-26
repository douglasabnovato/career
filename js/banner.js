/* banner.js — carrossel de destaques do topo: monta os slides, os dots e cuida da rotação automática. */

import { miniatura } from "./miniaturas.js";
import { escapar, urlSegura } from "./utils.js";

const LOGO = "./assets/logo/logo-career-320.webp";

/* O HTML de um slide. O do 1º destaque também está escrito no index.html (tests/preload-home.test.js confere). */
export const slide = (item, i) => `<article class="banner-slide ${i === 0 ? "active" : ""}" data-index="${i}">
      <div class="banner-slide-image">
        <picture>
          <source media="(max-width: 860px)" srcset="${escapar(miniatura(item.thumb) || LOGO)}" />
          <img src="${escapar(miniatura(item.thumb, 1200) || LOGO)}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />
        </picture>
      </div>
      <div class="banner-slide-content">
        <span class="banner-slide-badge">${escapar(item.badgeLabel)}</span>
        <h2 class="banner-slide-title">${escapar(item.title)}</h2>
        <p class="banner-slide-category">${escapar(item.category || "")}</p>
        <a class="visit-btn banner-slide-btn" href="${escapar(urlSegura(item.site_url) || "#")}"
           target="_blank" rel="noopener noreferrer"
           aria-label="Conferir ${escapar(item.title)} — abre em nova aba">
          <span>Conferir</span>
          <i class="bx bx-right-top-arrow-circle" aria-hidden="true"></i>
        </a>
      </div>
    </article>`;

/* Monta o carrossel a partir da lista de destaques e liga rotação, dots, pausa ao focar/passar o mouse. */
export function iniciarBanner({ bannerTrack, bannerDots, destaques }) {
  if (!bannerTrack || !destaques || destaques.length === 0) {
    document.querySelector("#launch-banner")?.setAttribute("hidden", "");
    return;
  }

  const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let atual = 0;
  let temporizador = null;

  /* O 1º slide já vem no index.html. Se é o mesmo destaque, ele fica, e só os outros entram. */
  const slidesHtml = destaques.map(slide);
  const pronto = document.createElement("template");
  pronto.innerHTML = slidesHtml[0];
  if (bannerTrack.firstElementChild?.isEqualNode(pronto.content.firstElementChild)) {
    bannerTrack.insertAdjacentHTML("beforeend", slidesHtml.slice(1).join(""));
  } else {
    bannerTrack.innerHTML = slidesHtml.join("");
  }

  bannerDots.innerHTML = destaques
    .map(
      (item, i) => `
    <button type="button" class="banner-dot ${i === 0 ? "active" : ""}" data-index="${i}"
      aria-label="Ir para o destaque ${i + 1}: ${escapar(item.title)}"></button>`,
    )
    .join("");

  const slides = bannerTrack.querySelectorAll(".banner-slide");
  const dots = bannerDots.querySelectorAll(".banner-dot");

  const irPara = (i) => {
    slides[atual]?.classList.remove("active");
    dots[atual]?.classList.remove("active");
    atual = i;
    slides[atual]?.classList.add("active");
    dots[atual]?.classList.add("active");
  };

  const parar = () => {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  };

  const rodar = () => {
    if (semMovimento || destaques.length < 2) return;
    parar();
    temporizador = setInterval(() => irPara((atual + 1) % destaques.length), 6000);
  };

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      irPara(Number(dot.dataset.index));
      rodar();
    });
  });

  bannerTrack.addEventListener("mouseenter", parar);
  bannerTrack.addEventListener("mouseleave", rodar);
  bannerTrack.addEventListener("focusin", parar);
  bannerTrack.addEventListener("focusout", rodar);
  document.addEventListener("visibilitychange", () => (document.hidden ? parar() : rodar()));

  rodar();
}

/* Fim de banner.js */
