/* curriculos-sob-demanda.js — os modelos de currículo saem da carga inicial da home (career#57).
   A home abre em "Empresas", e os currículos só aparecem quando a seção é aberta. Antes, o app.js importava de forma
   estática a cópia gerada (js/curriculos.js, 16,6 kB gzip) e o render (js/curriculos-render.js, 3,2 kB): quase
   20 kB, mais da metade do JS da home, iam a toda visita. Agora cada um vem por import() na 1ª vez que a seção pede.
   - O render vem sempre que a seção abre.
   - A cópia local só vem se a API não trouxe os currículos: ela é a reserva (usarCatalogo, em app.js).
   - Cada carga fica guardada; se falhar (rede), a próxima chamada tenta de novo.
   O app pré-carrega ao passar o mouse, tocar ou focar o botão "Currículos", para o clique não esperar a rede. */

const guardadas = new Map();
const falhas = new Map();

/** import() guardado por chave: a 2ª chamada usa a mesma promessa, e uma falha libera nova tentativa.
    importar(n) recebe quantas falhas já houve: a especificação guarda no mapa de módulos a falha de um endereço, e o
    Firefox e o Safari podem repetir o erro até recarregar; por isso a nova tentativa usa outro endereço (R19 da UX/UI do #58). */
export function carregarUmaVez(chave, importar) {
  if (!guardadas.has(chave)) {
    const promessa = importar(falhas.get(chave) || 0).catch((erro) => {
      guardadas.delete(chave);
      falhas.set(chave, (falhas.get(chave) || 0) + 1);
      throw erro;
    });
    guardadas.set(chave, promessa);
  }
  return guardadas.get(chave);
}

/* Na 1ª carga, o endereço puro (o da pré-carga e o do cache); depois de n falhas, ?tentativa=n. */
export const endereco = (arquivo, n) => (n ? `${arquivo}?tentativa=${n}` : arquivo);

export const carregarRenderCurriculos = () => carregarUmaVez("render", (n) => import(endereco("./curriculos-render.js", n)));

export const carregarCopiaCurriculos = () => carregarUmaVez("copia", (n) => import(endereco("./curriculos.js", n)));

/* Fim de curriculos-sob-demanda.js */
