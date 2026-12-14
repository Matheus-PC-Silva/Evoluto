import { criarCard, criarEstrelas, criarAviso, criarConteudoDetalhe, criarItemAvaliacao } from '../js/ui.js';

const { expect } = chai;

const produto = {
  id: 7, slug: 'kit', titulo: 'Kit <b>lâmpadas</b>', resumo: 'Resumo.', etapa: 1, faixaPreco: 2,
  imagem: { url: 'img/produtos/lampadas-circadianas.webp', alt: 'Quarto com luz âmbar', credito: { autor: 'Ana', url: 'https://unsplash.com/photos/x' } },
  tipoAnalise: 'pesquisa', segmento: { id: 2, slug: 'saude-inteligente', nome: 'Saúde inteligente', icone: 'heart-pulse' },
  mediaNota: 4.5, totalAvaliacoes: 2, atualizadoEm: '2026-12-14T10:00:00.000Z',
  veredito: 'V', beneficio: 'B', paraQuem: ['a'], naoParaQuem: ['b'], pros: ['p'], contras: ['c'], comoEscolher: ['e'], exemplos: ['X'],
  evidencias: [], avisoSaude: null, lojas: [{ nome: 'Amazon', url: 'https://www.amazon.com.br/s?k=x', afiliado: false }],
};

describe('T-05 renderização', () => {
  it('card: article com h3, alt, etapa, estrelas e texto sem HTML (proteção XSS)', () => {
    const artigo = criarCard(produto).querySelector('article.card');
    expect(artigo.querySelector('h3').textContent).to.equal('Kit <b>lâmpadas</b>');
    expect(artigo.querySelector('h3 b')).to.equal(null);
    expect(artigo.querySelector('img').getAttribute('alt')).to.equal('Quarto com luz âmbar');
    expect(artigo.textContent).to.include('Comece aqui');
    expect(artigo.textContent).to.include('4,5 (2 avaliações)');
    expect(artigo.querySelector('[data-acao="ver"][data-id="7"]')).to.not.equal(null);
  });
  it('botões de editar e excluir só aparecem para admin', () => {
    expect(criarCard(produto).querySelector('[data-acao="editar"]')).to.equal(null);
    const admin = criarCard(produto, { admin: true });
    expect(admin.querySelector('[data-acao="editar"]')).to.not.equal(null);
    expect(admin.querySelector('[data-acao="excluir"]').textContent).to.include('Kit <b>lâmpadas</b>');
  });
  it('dentro do funil o título do card é h4', () => {
    expect(criarCard(produto, { nivelTitulo: 'h4' }).querySelector('h4')).to.not.equal(null);
  });
  it('estrelas sem avaliações mostram aviso', () => {
    expect(criarEstrelas(null, 0).textContent).to.equal('Ainda sem avaliações');
  });
  it('aviso de erro usa role="alert"; vazio não', () => {
    expect(criarAviso({ tipo: 'erro', titulo: 'x' }).getAttribute('role')).to.equal('alert');
    expect(criarAviso({ tipo: 'vazio', titulo: 'x' }).getAttribute('role')).to.equal(null);
  });
  it('detalhe: links externos com rel seguro', () => {
    const area = document.createElement('div');
    area.append(criarConteudoDetalhe(produto));
    const link = area.querySelector('a.btn');
    expect(link.getAttribute('rel')).to.equal('noopener noreferrer');
    expect(link.getAttribute('target')).to.equal('_blank');
  });
  it('avaliação: comentário entra como texto e moderação só quando permitido', () => {
    const a = { id: 1, nota: 3, comentario: '<img src=x onerror=alert(1)>', usuario: { id: 2, nome: 'Ana' }, criadoEm: '2026-12-14' };
    const item = criarItemAvaliacao(a);
    expect(item.querySelector('img')).to.equal(null);
    expect(item.textContent).to.include('Nota 3 de 5');
    expect(item.querySelector('[data-acao="moderar"]')).to.equal(null);
    expect(criarItemAvaliacao(a, { podeExcluir: true }).querySelector('[data-acao="moderar"]')).to.not.equal(null);
  });
});
