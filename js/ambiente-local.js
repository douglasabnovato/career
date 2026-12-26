/* ambiente-local.js — em localhost, o site não pede nem envia nome e e-mail: a API publicada aceita gravação vinda de lá,
   e um teste no computador entrava no banco de verdade. A leitura do conteúdo continua igual.
   Como funciona: o SDK de identificação desiste quando window.LearnTECH já existe, sem janela e sem POST. Por isso este
   arquivo vem antes dele no HTML, também com defer (scripts com defer rodam na ordem em que aparecem).
   No site publicado, nada acontece. Igual no career e no tools. */

(function () {
  /* "" é a página aberta direto do disco (file:). O navegador já entrega o endereço em minúsculas. */
  if (!/^$|^localhost$|\.localhost$|^127(\.\d+){3}$|^\[::1\]$/.test(location.hostname)) return;

  const nada = () => {};
  window.LearnTECH = { ambienteLocal: true, trocarIdentificacao: nada, esquecer: nada };

  const aviso = document.createElement("aside");
  aviso.id = "aviso-ambiente-local";
  aviso.setAttribute("aria-label", "Ambiente local");
  aviso.textContent = "Ambiente local: seus dados não são enviados.";
  /* Pelo CSSOM, para valer também com uma CSP sem 'unsafe-inline'. Sem clique, para não cobrir o que está embaixo. */
  aviso.style.cssText =
    "position:fixed;left:.5rem;bottom:.5rem;z-index:2147483645;max-width:calc(100vw - 1rem);box-sizing:border-box;padding:.375rem .75rem;border:1px solid #fff;border-radius:.5rem;background:#0f172a;color:#fff;font:600 .8125rem/1.4 system-ui,sans-serif;pointer-events:none";
  document.body.append(aviso);
})();

/* Fim de ambiente-local.js */
