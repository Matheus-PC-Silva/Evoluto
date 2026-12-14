// Sessão do usuário: guarda o token JWT e os dados do usuário logado no localStorage (ACAD-24).
// Avisa o resto do site quando a sessão muda (evento "evoluto:sessao").
const CHAVE = 'evoluto.sessao';

const ler = () => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) ?? null;
  } catch {
    return null; // localStorage bloqueado ou conteúdo corrompido: trata como deslogado
  }
};

const avisar = () => window.dispatchEvent(new CustomEvent('evoluto:sessao', { detail: usuarioAtual() }));

export const obterToken = () => ler()?.token ?? null;
export const usuarioAtual = () => ler()?.usuario ?? null;
export const estaLogado = () => Boolean(obterToken());
export const ehAdmin = () => usuarioAtual()?.papel === 'admin';

export const salvarSessao = ({ token, usuario }) => {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ token, usuario }));
  } catch {
    // Sem localStorage a sessão não sobrevive a um recarregamento, mas o login continua funcionando nesta aba.
  }
  avisar();
};

export const atualizarUsuario = (usuario) => {
  const atual = ler();
  if (atual) salvarSessao({ ...atual, usuario });
};

export const limparSessao = () => {
  try {
    localStorage.removeItem(CHAVE);
  } catch { /* nada a fazer */ }
  avisar();
};
