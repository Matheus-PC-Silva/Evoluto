// Funções puras do site: sem DOM e sem rede, por isso podem ser testadas isoladamente (tests/).

export const ETAPAS = [
  { numero: 1, nome: 'Comece aqui', descricao: 'O primeiro passo: barato, simples e com impacto imediato na rotina.' },
  { numero: 2, nome: 'Evolua', descricao: 'Para quem já deu o primeiro passo e quer mais conforto e automação.' },
  { numero: 3, nome: 'Avançado', descricao: 'O kit completo: investimentos maiores para quem quer o máximo.' },
];

export const nomeEtapa = (numero) => ETAPAS.find((etapa) => etapa.numero === numero)?.nome ?? '';

// Opções do seletor de ordenação → parâmetros da API (lista fechada, igual à do backend).
export const ORDENACOES = {
  'titulo-asc': { ordenarPor: 'titulo', ordem: 'asc', rotulo: 'Nome (A–Z)' },
  'titulo-desc': { ordenarPor: 'titulo', ordem: 'desc', rotulo: 'Nome (Z–A)' },
  'nota-desc': { ordenarPor: 'nota', ordem: 'desc', rotulo: 'Melhor avaliados' },
  'avaliacoes-desc': { ordenarPor: 'avaliacoes', ordem: 'desc', rotulo: 'Mais avaliados' },
  'preco-asc': { ordenarPor: 'preco', ordem: 'asc', rotulo: 'Menor faixa de preço' },
  'preco-desc': { ordenarPor: 'preco', ordem: 'desc', rotulo: 'Maior faixa de preço' },
  'recentes-desc': { ordenarPor: 'recentes', ordem: 'desc', rotulo: 'Mais recentes' },
};
export const ORDENACAO_PADRAO = 'titulo-asc';

const NOMES_FAIXA = { 1: 'baixa (até R$ 300)', 2: 'média (R$ 300 a R$ 1.500)', 3: 'alta (acima de R$ 1.500)' };

export const formatarFaixaPreco = (faixa) => {
  if (!Number.isInteger(faixa) || !NOMES_FAIXA[faixa]) return null;
  return { simbolo: '$'.repeat(faixa), texto: `Faixa de preço: ${NOMES_FAIXA[faixa]}` };
};

// Aceita "2026-10-04" ou um timestamp ISO completo vindo da API.
export const formatarData = (valor) => {
  const [ano, mes, dia] = String(valor).slice(0, 10).split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '';
};

export const formatarNota = (media) => (media === null || media === undefined ? null : media.toFixed(1).replace('.', ','));

// Agrupa os produtos de um segmento por etapa do funil, mantendo a ordem 1 → 2 → 3.
export const agruparPorEtapa = (produtos) => ETAPAS
  .map((etapa) => ({ ...etapa, produtos: produtos.filter((p) => p.etapa === etapa.numero) }))
  .filter((grupo) => grupo.produtos.length > 0);

// ---------- URL compartilhável: ?q=&segmento=&ordem= e #produto-{id} ----------
export const lerEstadoDaUrl = (search, hash) => {
  const parametros = new URLSearchParams(search);
  const ordenacao = parametros.get('ordem') ?? '';
  const encontrado = /^#produto-(\d+)$/.exec(hash ?? '');
  return {
    busca: parametros.get('q') ?? '',
    segmento: parametros.get('segmento') ?? '',
    ordenacao: ORDENACOES[ordenacao] ? ordenacao : ORDENACAO_PADRAO,
    produtoId: encontrado ? Number(encontrado[1]) : null,
  };
};

export const montarBusca = (search, { busca = '', segmento = '', ordenacao = ORDENACAO_PADRAO }) => {
  const parametros = new URLSearchParams(search);
  const definir = (nome, valor) => (valor ? parametros.set(nome, valor) : parametros.delete(nome));
  definir('q', busca.trim());
  definir('segmento', segmento);
  definir('ordem', ordenacao === ORDENACAO_PADRAO ? '' : ordenacao);
  const texto = parametros.toString();
  return texto ? `?${texto}` : '';
};

export const descreverResultado = (quantidade, { busca = '', segmentoNome = '' } = {}) => {
  const base = quantidade === 1 ? '1 produto' : `${quantidade} produtos`;
  const partes = [segmentoNome && `em ${segmentoNome}`, busca.trim() && `para “${busca.trim()}”`].filter(Boolean);
  return [base, ...partes].join(' ');
};

export const descreverVazio = ({ busca = '', segmentoNome = '' } = {}) => {
  const partes = [segmentoNome && `em ${segmentoNome}`, busca.trim() && `para “${busca.trim()}”`].filter(Boolean);
  return ['Nenhum produto encontrado', ...partes].join(' ') + '.';
};

export const periodoDoDia = (hora) => {
  if (hora >= 5 && hora < 9) return 'manha';
  if (hora >= 9 && hora < 17) return 'dia';
  if (hora >= 17 && hora < 19) return 'tarde';
  return 'noite';
};

// ---------- Conversões do formulário de produto (textarea ↔ listas) ----------
export const linhasParaLista = (texto) => String(texto ?? '').split('\n').map((linha) => linha.trim()).filter(Boolean);
export const listaParaLinhas = (lista) => (Array.isArray(lista) ? lista.join('\n') : '');

// "Nome | URL" por linha
export const linhasParaLojas = (texto) => linhasParaLista(texto).map((linha) => {
  const [nome = '', url = ''] = linha.split('|').map((parte) => parte.trim());
  return { nome, url };
});
export const lojasParaLinhas = (lojas) => (lojas ?? []).map((l) => `${l.nome} | ${l.url}`).join('\n');

// "Texto | Fonte | URL" por linha
export const linhasParaEvidencias = (texto) => linhasParaLista(texto).map((linha) => {
  const [textoEvidencia = '', fonte = '', url = ''] = linha.split('|').map((parte) => parte.trim());
  return { texto: textoEvidencia, fonte, url };
});
export const evidenciasParaLinhas = (evidencias) => (evidencias ?? []).map((e) => `${e.texto} | ${e.fonte} | ${e.url}`).join('\n');

// ---------- Validação no cliente (antes de enviar à API) ----------
const URL_HTTP = /^https?:\/\/\S+$/i;
const URL_OU_CAMINHO = /^(https?:\/\/\S+|img\/[\w./-]+)$/i;

// Recebe o objeto que vai para a API e devolve { campo: mensagem }. Vazio = tudo certo.
export const validarProduto = (p) => {
  const erros = {};
  const tamanho = (valor) => String(valor ?? '').trim().length;
  if (tamanho(p.titulo) < 3 || tamanho(p.titulo) > 120) erros.titulo = 'Informe um título de 3 a 120 caracteres.';
  if (!p.segmentoId) erros.segmentoId = 'Escolha um segmento.';
  if (![1, 2, 3].includes(p.etapa)) erros.etapa = 'Escolha a etapa do funil.';
  if (![1, 2, 3].includes(p.faixaPreco)) erros.faixaPreco = 'Escolha a faixa de preço.';
  if (tamanho(p.resumo) < 10 || tamanho(p.resumo) > 300) erros.resumo = 'O resumo deve ter de 10 a 300 caracteres.';
  if (tamanho(p.veredito) < 10) erros.veredito = 'O veredito deve ter pelo menos 10 caracteres.';
  if (p.imagemUrl && !URL_OU_CAMINHO.test(p.imagemUrl)) erros.imagemUrl = 'Use um endereço http(s):// ou um caminho img/...';
  if (p.imagemUrl && tamanho(p.imagemAlt) < 3) erros.imagemAlt = 'Descreva a imagem (texto alternativo).';
  if (p.lojas.some((l) => !l.nome || !URL_HTTP.test(l.url))) erros.lojas = 'Cada linha deve ser "Nome da loja | https://endereço".';
  if (p.evidencias.some((e) => !e.texto || !e.fonte || !URL_HTTP.test(e.url))) erros.evidencias = 'Cada linha deve ser "Texto | Fonte | https://endereço".';
  return erros;
};

export const validarAvaliacao = ({ nota, comentario }) => {
  const erros = {};
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) erros.nota = 'Escolha uma nota de 1 a 5 estrelas.';
  const tamanho = String(comentario ?? '').trim().length;
  if (tamanho < 3 || tamanho > 1000) erros.comentario = 'Escreva um comentário de 3 a 1000 caracteres.';
  return erros;
};

export const validarCadastro = ({ nome, email, senha }) => {
  const erros = {};
  if (String(nome ?? '').trim().length < 2) erros.nome = 'Informe seu nome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) erros.email = 'Informe um e-mail válido.';
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(senha ?? '')) erros.senha = 'A senha precisa de 8 caracteres ou mais, com letras e números.';
  return erros;
};

export const validarLogin = ({ email, senha }) => {
  const erros = {};
  if (!String(email ?? '').trim()) erros.email = 'Informe o e-mail.';
  if (!senha) erros.senha = 'Informe a senha.';
  return erros;
};
