/* curriculos-sob-demanda.js — os modelos de currículo saem da carga inicial da home (career#57).
   A home abre em "Empresas", e os currículos só aparecem quando a seção é aberta. Antes, o app.js importava de forma
   estática a cópia gerada (js/curriculos.js, 16,6 kB gzip) e o render (js/curriculos-render.js, 3,2 kB): quase
   20 kB, mais da metade do JS da home, iam a toda visita. Agora cada um vem por import() na 1ª vez que a seção pede.
   - O render vem sempre que a seção abre.
   - A cópia local só vem se a API não trouxe os currículos: ela é a reserva (usarCatalogo, em app.js).
   - Cada carga fica guardada; se falhar (rede), a próxima chamada tenta de novo.
   O app pré-carrega ao passar o mouse, tocar ou focar o botão "Currículos", para o clique não esperar a rede. */

const guardadas = new Map();

/** import() guardado por chave: a 2ª chamada usa a mesma promessa, e uma falha libera nova tentativa. */
export function carregarUmaVez(chave, importar) {
  if (!guardadas.has(chave)) {
    const promessa = importar().catch((erro) => {
      guardadas.delete(chave);
      throw erro;
    });
    guardadas.set(chave, promessa);
  }
  return guardadas.get(chave);
}

export const carregarRenderCurriculos = () => carregarUmaVez("render", () => import("./curriculos-render.js"));

export const carregarCopiaCurriculos = () => carregarUmaVez("copia", () => import("./curriculos.js"));

/* Fim de curriculos-sob-demanda.js */
