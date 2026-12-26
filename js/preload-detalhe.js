/* preload-detalhe.js — pede o JSON do item junto com o HTML, só quando o endereço traz tipo e id válidos.
   O resumo do item (o LCP do detalhe) espera esse JSON, e o fetch de api.js só sai depois de detalhe.js → api.js → config.js.
   Sem tipo ou id válido, a página não usa o JSON e nada é pedido. Mesma solução do tools#87.
   Script clássico no <head>, sem defer, em arquivo (a CSP não aceita script inline). Os tipos e o formato do id são os de detalhe.js;
   o host é o API_URL de config.js; o modo (CORS, sem credenciais) é o do fetch de api.js. tests/preload-detalhe.test.js guarda os três. */

(function () {
  try {
    const parametros = new URLSearchParams(location.search || location.hash.slice(1));
    const tipo = parametros.get("tipo") ?? "";
    if (!["empresas", "vagas", "perfis"].includes(tipo)) return;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(parametros.get("id") ?? "")) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "fetch";
    link.crossOrigin = "anonymous";
    link.href = `https://learntech-content.douglasabnovato.workers.dev/v1/career/${tipo}.json`;
    document.head.append(link);
  } catch {
    /* sem preload, a página segue igual: o fetch de api.js busca o JSON */
  }
})();

/* Fim de preload-detalhe.js */
