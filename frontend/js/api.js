// Comunicação com a API (fetch + async/await). Envia o token JWT nas rotas protegidas
// e transforma qualquer falha em um ErroApi com mensagem amigável para mostrar na tela.
import { API_URL, TEMPO_LIMITE } from './config.js';
import { obterToken } from './sessao.js';

export const MENSAGENS = {
  rede: 'Não foi possível conectar à API. Verifique se o servidor está rodando (npm run dev) e tente novamente.',
  tempo: 'A API demorou demais para responder. Tente novamente em instantes.',
  400: 'Alguns dados estão inválidos. Confira os campos.',
  401: 'Você precisa entrar na sua conta para continuar.',
  403: 'Você não tem permissão para fazer isso.',
  404: 'Não encontramos o que você procurou.',
  409: 'Este registro já existe.',
  429: 'Muitas tentativas. Aguarde alguns minutos.',
  500: 'O servidor teve um problema. Tente novamente em instantes.',
};

export class ErroApi extends Error {
  constructor({ status = 0, tipo = 'http', mensagem, campos = null }) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status; // 0 = sem resposta (rede/tempo)
    this.tipo = tipo;
    this.campos = campos; // erros por campo (400 de validação)
  }
}

// Requisição genérica. "autenticado" acrescenta o cabeçalho Authorization: Bearer <token>.
export const requisicao = async (caminho, { metodo = 'GET', corpo, autenticado = false, signal } = {}) => {
  const cabecalhos = { Accept: 'application/json' };
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
  if (autenticado) {
    const token = obterToken();
    if (token) cabecalhos.Authorization = `Bearer ${token}`;
  }

  const sinalTempo = AbortSignal.timeout(TEMPO_LIMITE);
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: signal ? AbortSignal.any([signal, sinalTempo]) : sinalTempo,
    });
  } catch (erro) {
    if (signal?.aborted) throw new ErroApi({ tipo: 'cancelado', mensagem: 'Requisição cancelada.' });
    if (sinalTempo.aborted) throw new ErroApi({ tipo: 'tempo', mensagem: MENSAGENS.tempo });
    throw new ErroApi({ tipo: 'rede', mensagem: MENSAGENS.rede });
  }

  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    const erro = new ErroApi({
      status: resposta.status,
      mensagem: dados?.erro ?? MENSAGENS[resposta.status] ?? MENSAGENS[500],
      campos: dados?.campos ?? null,
    });
    // 401 numa rota protegida = sessão inválida ou expirada. O app.js escuta e leva de volta ao login.
    if (resposta.status === 401 && autenticado) window.dispatchEvent(new CustomEvent('evoluto:nao-autorizado', { detail: erro }));
    throw erro;
  }
  return dados;
};

// ---------- Autenticação ----------
export const entrar = (email, senha) => requisicao('/auth/login', { metodo: 'POST', corpo: { email, senha } });
export const cadastrar = (nome, email, senha) => requisicao('/auth/registro', { metodo: 'POST', corpo: { nome, email, senha } });
export const consultarUsuario = () => requisicao('/auth/eu', { autenticado: true });

// ---------- Segmentos e produtos ----------
export const listarSegmentos = () => requisicao('/segmentos');

// A busca, o filtro por segmento e a ordenação vão na query string e são feitos no SQL da API.
export const listarProdutos = ({ busca = '', segmento = '', ordenarPor = 'titulo', ordem = 'asc' } = {}, signal) => {
  const parametros = new URLSearchParams({ busca, ordenarPor, ordem });
  if (segmento) parametros.set('segmento', segmento);
  return requisicao(`/produtos?${parametros}`, { signal });
};

export const buscarProduto = (id, signal) => requisicao(`/produtos/${encodeURIComponent(id)}`, { signal });
export const criarProduto = (produto) => requisicao('/produtos', { metodo: 'POST', corpo: produto, autenticado: true });
export const atualizarProduto = (id, produto) => requisicao(`/produtos/${encodeURIComponent(id)}`, { metodo: 'PUT', corpo: produto, autenticado: true });
export const excluirProduto = (id) => requisicao(`/produtos/${encodeURIComponent(id)}`, { metodo: 'DELETE', autenticado: true });

// ---------- Avaliações ----------
export const listarAvaliacoes = (produtoId, signal) => requisicao(`/produtos/${encodeURIComponent(produtoId)}/avaliacoes`, { signal });
export const criarAvaliacao = (produtoId, avaliacao) => requisicao(`/produtos/${encodeURIComponent(produtoId)}/avaliacoes`, { metodo: 'POST', corpo: avaliacao, autenticado: true });
export const atualizarAvaliacao = (id, avaliacao) => requisicao(`/avaliacoes/${encodeURIComponent(id)}`, { metodo: 'PUT', corpo: avaliacao, autenticado: true });
export const excluirAvaliacao = (id) => requisicao(`/avaliacoes/${encodeURIComponent(id)}`, { metodo: 'DELETE', autenticado: true });
