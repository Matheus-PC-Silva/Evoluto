// Funções pequenas de validação usadas pelos controladores.
// Cada validador devolve uma mensagem de erro (string) ou null quando o valor está correto.

export const ehInteiroPositivo = (valor) => /^\d+$/.test(String(valor)) && Number(valor) > 0;

export const texto = (valor, { min = 1, max = 255, obrigatorio = true } = {}) => {
  if (valor === undefined || valor === null || valor === '') return obrigatorio ? 'é obrigatório' : null;
  if (typeof valor !== 'string') return 'deve ser um texto';
  const tamanho = valor.trim().length;
  if (tamanho < min) return obrigatorio || tamanho > 0 ? `deve ter pelo menos ${min} caracteres` : null;
  if (tamanho > max) return `deve ter no máximo ${max} caracteres`;
  return null;
};

export const inteiroEntre = (valor, min, max) => {
  if (valor === undefined || valor === null || valor === '') return 'é obrigatório';
  if (!Number.isInteger(Number(valor)) || Number(valor) < min || Number(valor) > max) return `deve ser um número inteiro de ${min} a ${max}`;
  return null;
};

export const email = (valor) => {
  const erro = texto(valor, { min: 5, max: 160 });
  if (erro) return erro;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim()) ? null : 'não é um e-mail válido';
};

// Aceita endereço http(s) ou caminho relativo de imagem do próprio site (ex.: img/produtos/x.webp).
export const urlOuCaminho = (valor, { obrigatorio = false } = {}) => {
  if (valor === undefined || valor === null || valor === '') return obrigatorio ? 'é obrigatório' : null;
  if (typeof valor !== 'string' || valor.length > 500) return 'deve ser um endereço de até 500 caracteres';
  if (/^https?:\/\/\S+$/i.test(valor) || /^img\/[\w./-]+$/.test(valor)) return null;
  return 'deve começar com http:// ou https:// (ou ser um caminho img/...)';
};

export const urlHttp = (valor) => (typeof valor === 'string' && /^https?:\/\/\S+$/i.test(valor) && valor.length <= 500
  ? null : 'deve ser um endereço que começa com http:// ou https://');

// Lista de textos curtos (ex.: prós, contras). Itens vazios são descartados.
export const listaDeTextos = (valor, { maxItens = 20, maxTamanho = 300 } = {}) => {
  if (valor === undefined || valor === null) return null;
  if (!Array.isArray(valor)) return 'deve ser uma lista';
  if (valor.length > maxItens) return `deve ter no máximo ${maxItens} itens`;
  if (valor.some((item) => typeof item !== 'string' || item.length > maxTamanho)) return `cada item deve ser um texto de até ${maxTamanho} caracteres`;
  return null;
};

export const limparLista = (valor) => (Array.isArray(valor) ? valor.map((item) => item.trim()).filter(Boolean) : []);

// Transforma "Robô aspirador com LiDAR" em "robo-aspirador-com-lidar".
export const gerarSlug = (titulo) => titulo
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .slice(0, 70) || 'produto';

// Lê uma coluna que guarda uma lista em JSON. Se o conteúdo estiver corrompido, devolve lista vazia.
export const lerJSON = (valor) => {
  if (valor === null || valor === undefined) return [];
  if (typeof valor !== 'string') return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return [];
  }
};
