// Criação dos elementos da interface. Todo texto entra por textContent (nunca innerHTML),
// o que impede que dados vindos da API sejam interpretados como HTML (proteção contra XSS).
import { formatarFaixaPreco, formatarData, formatarNota, nomeEtapa } from './estado.js';

const PREPOSICAO_LOJA = { Amazon: 'na', Shopee: 'na', 'Mercado Livre': 'no', Magalu: 'no', Bitwarden: 'no' };

export const el = (tag, { classe, texto, atributos } = {}, filhos = []) => {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto !== undefined && texto !== null) no.textContent = texto;
  for (const [nome, valor] of Object.entries(atributos ?? {})) no.setAttribute(nome, valor);
  no.append(...filhos);
  return no;
};

const oculto = (texto) => el('span', { classe: 'visually-hidden', texto });
const icone = (nome) => el('i', { classe: `bi bi-${nome}`, atributos: { 'aria-hidden': 'true' } });

const seloSegmento = (segmento) => el('span', { classe: 'badge badge-eixo' }, [icone(segmento?.icone ?? 'grid'), ` ${segmento?.nome ?? ''}`]);

// Estrelas de 0 a 5 (meia estrela quando a média tem fração ≥ 0,5). O texto para leitores de tela vem junto.
export const criarEstrelas = (media, total) => {
  const caixa = el('p', { classe: 'estrelas mb-2' });
  if (!total) {
    caixa.append(el('span', { classe: 'text-body-secondary small', texto: 'Ainda sem avaliações' }));
    return caixa;
  }
  const visuais = el('span', { atributos: { 'aria-hidden': 'true' } }, Array.from({ length: 5 }, (_, i) => {
    const preenchida = media >= i + 1 ? 'star-fill' : media >= i + 0.5 ? 'star-half' : 'star';
    return icone(preenchida);
  }));
  const rotulo = total === 1 ? '1 avaliação' : `${total} avaliações`;
  caixa.append(visuais, ' ', el('span', { classe: 'small', texto: `${formatarNota(media)} (${rotulo})` }), oculto(`: nota média ${formatarNota(media)} de 5`));
  return caixa;
};

// ---------- Segmentos (funil) ----------
export const criarCardSegmento = (segmento, ativo) => el('div', { classe: 'col' }, [
  el('button', {
    classe: `card-segmento w-100 h-100 text-start${ativo ? ' ativo' : ''}`,
    atributos: { type: 'button', 'data-segmento': segmento.slug, 'aria-pressed': String(ativo) },
  }, [
    el('span', { classe: 'segmento-icone' }, [icone(segmento.icone)]),
    el('span', { classe: 'segmento-nome', texto: segmento.nome }),
    el('span', { classe: 'segmento-chamada', texto: segmento.chamada }),
    el('span', { classe: 'segmento-total', texto: `${segmento.totalProdutos} produtos` }),
  ]),
]);

export const criarBannerSegmento = (segmento) => el('div', { classe: 'banner-segmento' }, [
  el('div', { classe: 'row g-4 align-items-center' }, [
    el('div', { classe: 'col-lg-7' }, [
      el('p', { classe: 'tagline mb-1' }, [icone(segmento.icone), ` ${segmento.nome}`]),
      el('h3', { classe: 'fs-2', texto: segmento.chamada }),
      el('p', { classe: 'texto mb-0', texto: segmento.descricao }),
    ]),
    el('div', { classe: 'col-lg-5' }, [
      el('ul', { classe: 'lista-beneficios mb-0' }, segmento.beneficios.map((b) => el('li', {}, [icone('check-circle-fill'), ` ${b}`]))),
    ]),
  ]),
]);

// Uma etapa do funil: título + grade de cards.
export const criarSecaoEtapa = (grupo, cards) => el('section', { classe: 'etapa mb-4', atributos: { 'aria-labelledby': `etapa-${grupo.numero}` } }, [
  el('div', { classe: 'd-flex align-items-baseline gap-2 flex-wrap mb-2' }, [
    el('span', { classe: 'etapa-numero', texto: String(grupo.numero), atributos: { 'aria-hidden': 'true' } }),
    el('h3', { classe: 'mb-0', texto: grupo.nome, atributos: { id: `etapa-${grupo.numero}` } }),
    el('p', { classe: 'mb-0 text-body-secondary', texto: grupo.descricao }),
  ]),
  el('div', { classe: 'row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4' }, cards),
]);

// ---------- Cards de produto ----------
// nivelTitulo: h3 na grade normal; h4 dentro de uma etapa do funil (que já tem um h3).
export const criarCard = (produto, { admin = false, nivelTitulo = 'h3' } = {}) => {
  const faixa = formatarFaixaPreco(produto.faixaPreco);
  const midia = el('div', { classe: 'card-midia' });
  if (produto.imagem?.url) {
    midia.append(
      el('img', {
        classe: 'card-img-top',
        atributos: { src: produto.imagem.url, alt: produto.imagem.alt ?? '', width: '640', height: '360', loading: 'lazy', decoding: 'async' },
      }),
      el('span', { classe: 'legenda-ilustrativa', texto: 'Imagem ilustrativa' }), // ACAD-10
    );
  } else {
    midia.append(el('div', { classe: 'card-sem-imagem', atributos: { 'aria-hidden': 'true' } }, [icone(produto.segmento?.icone ?? 'image')]));
  }

  const selos = el('p', { classe: 'card-selos mb-2' }, [seloSegmento(produto.segmento)]);
  if (produto.etapa === 1) selos.append(' ', el('span', { classe: 'badge badge-primeiro', texto: 'Comece aqui' }));
  else selos.append(' ', el('span', { classe: 'badge badge-etapa', texto: nomeEtapa(produto.etapa) }));

  const rodape = el('div', { classe: 'mt-auto' });
  if (faixa) rodape.append(el('p', { classe: 'faixa mb-2' }, [el('span', { texto: faixa.simbolo, atributos: { 'aria-hidden': 'true' } }), oculto(faixa.texto)]));
  rodape.append(el('button', {
    classe: 'btn btn-azul w-100',
    atributos: { type: 'button', 'data-acao': 'ver', 'data-id': produto.id },
  }, ['Ver análise', oculto(`: ${produto.titulo}`)]));

  if (admin) {
    rodape.append(el('div', { classe: 'd-flex gap-2 mt-2' }, [
      el('button', { classe: 'btn btn-sm btn-outline-secondary flex-fill', atributos: { type: 'button', 'data-acao': 'editar', 'data-id': produto.id } },
        [icone('pencil'), ' Editar', oculto(` ${produto.titulo}`)]),
      el('button', { classe: 'btn btn-sm btn-outline-danger flex-fill', atributos: { type: 'button', 'data-acao': 'excluir', 'data-id': produto.id } },
        [icone('trash'), ' Excluir', oculto(` ${produto.titulo}`)]),
    ]));
  }

  return el('div', { classe: 'col' }, [
    el('article', { classe: `card h-100${produto.etapa === 1 ? ' primeiro' : ''}` }, [
      midia,
      el('div', { classe: 'card-body d-flex flex-column' }, [
        selos,
        el(nivelTitulo, { classe: 'card-title h5', texto: produto.titulo }),
        criarEstrelas(produto.mediaNota, produto.totalAvaliacoes),
        el('p', { classe: 'card-text', texto: produto.resumo }),
        rodape,
      ]),
    ]),
  ]);
};

export const criarEsqueletos = (quantidade) => Array.from({ length: quantidade }, () => el('div', { classe: 'col' }, [
  el('div', { classe: 'card h-100 esqueleto', atributos: { 'aria-hidden': 'true' } }, [
    el('div', { classe: 'placeholder-glow' }, [el('span', { classe: 'placeholder w-100 esqueleto-midia' })]),
    el('div', { classe: 'card-body placeholder-glow' }, [
      el('span', { classe: 'placeholder col-4 mb-3 d-block' }),
      el('span', { classe: 'placeholder col-9 mb-2 d-block placeholder-lg' }),
      el('span', { classe: 'placeholder col-12 d-block' }),
      el('span', { classe: 'placeholder col-10 mb-3 d-block' }),
      el('span', { classe: 'placeholder col-12 btn disabled' }),
    ]),
  ]),
]));

export const criarAviso = ({ tipo, titulo, mensagem, acao }) => {
  const ehErro = tipo === 'erro';
  const caixa = el('div', {
    classe: ehErro ? 'alert alert-danger' : 'alert alert-light border',
    atributos: ehErro ? { role: 'alert' } : {},
  }, [el('strong', { texto: titulo }), mensagem ? ` ${mensagem}` : '']);
  if (acao) {
    const botao = el('button', { classe: `btn btn-sm mt-2 ${ehErro ? 'btn-danger' : 'btn-azul'}`, texto: acao.texto, atributos: { type: 'button' } });
    botao.addEventListener('click', acao.aoClicar);
    caixa.append(el('div', {}, [botao]));
  }
  return caixa;
};

export const criarOpcoes = (itens, { vazio } = {}) => [
  ...(vazio ? [el('option', { texto: vazio, atributos: { value: '' } })] : []),
  ...itens.map(({ valor, texto }) => el('option', { texto, atributos: { value: valor } })),
];

export const criarCarregando = (texto) => el('div', { classe: 'd-flex align-items-center gap-3 py-4' }, [
  el('div', { classe: 'spinner-border text-primary', atributos: { 'aria-hidden': 'true' } }),
  el('p', { classe: 'mb-0', texto, atributos: { role: 'status' } }),
]);

// ---------- Detalhe do produto ----------
export const criarMetaDetalhe = (produto) => {
  const fragmento = document.createDocumentFragment();
  const selo = produto.tipoAnalise === 'testado' ? 'Testado pelo Evoluto' : 'Análise baseada em pesquisa e evidências'; // ACAD-09
  fragmento.append(
    seloSegmento(produto.segmento), ' ',
    el('span', { classe: 'badge badge-etapa', texto: nomeEtapa(produto.etapa) }), ' ',
    el('span', { classe: 'badge selo-pesquisa', texto: selo }), ' ',
    el('span', {}, ['Atualizado em ', el('time', { texto: formatarData(produto.atualizadoEm), atributos: { datetime: String(produto.atualizadoEm).slice(0, 10) } })]),
  );
  return fragmento;
};

const criarLinkLoja = (loja) => {
  const rel = loja.afiliado ? 'sponsored noopener noreferrer' : 'noopener noreferrer'; // ACAD-20
  const preposicao = PREPOSICAO_LOJA[loja.nome] ?? 'em';
  return el('p', { classe: 'd-flex flex-wrap align-items-center gap-2' }, [
    el('a', { classe: 'btn btn-ambar', atributos: { href: loja.url, target: '_blank', rel } },
      [`Ver ${preposicao} ${loja.nome}`, oculto(' (abre em nova aba)')]),
    el('span', { classe: 'badge selo-link', texto: loja.afiliado ? 'Link de afiliado' : 'Link externo' }),
  ]);
};

const secao = (titulo, ...conteudo) => el('section', { classe: 'mb-4' }, [el('h3', { texto: titulo }), ...conteudo]);
const lista = (textos, classe = '') => el('ul', { classe }, textos.map((texto) => el('li', { texto })));
const colunas = (...blocos) => el('div', { classe: 'row g-3' }, blocos.map((bloco) => el('div', { classe: 'col-md-6' }, [bloco])));

export const criarConteudoDetalhe = (produto) => {
  const fragmento = document.createDocumentFragment();
  const evidencias = produto.evidencias.length
    ? produto.evidencias.map((ev) => el('p', {}, [`${ev.texto} `, el('cite', {}, [
      el('a', { texto: ev.fonte, atributos: { href: ev.url, target: '_blank', rel: 'noopener noreferrer' } }),
      oculto(' (abre em nova aba)'),
    ])]))
    : [el('p', { texto: 'Ainda não citamos um estudo específico para este produto. A análise se baseia em especificações e na experiência relatada por usuários.' })];

  if (produto.imagem?.url) {
    fragmento.append(el('img', { classe: 'img-fluid rounded mb-3 detalhe-imagem', atributos: { src: produto.imagem.url, alt: produto.imagem.alt ?? '', width: '640', height: '360' } }));
  }
  fragmento.append(el('p', { classe: 'veredito' }, [el('strong', { texto: 'Veredito: ' }), produto.veredito]));
  if (produto.beneficio) fragmento.append(secao('Benefício evoluto', el('p', { texto: produto.beneficio })));
  if (produto.paraQuem.length || produto.naoParaQuem.length) {
    fragmento.append(colunas(secao('Para quem é', lista(produto.paraQuem)), secao('Para quem não é', lista(produto.naoParaQuem))));
  }
  if (produto.pros.length || produto.contras.length) {
    fragmento.append(colunas(secao('Prós', lista(produto.pros, 'lista-pros')), secao('Contras', lista(produto.contras, 'lista-contras'))));
  }
  if (produto.comoEscolher.length) fragmento.append(secao('Como escolher', lista(produto.comoEscolher)));
  if (produto.exemplos.length) fragmento.append(secao('Exemplos no mercado', el('p', { texto: `${produto.exemplos.join(', ')}. Confira o modelo e a ficha técnica na loja.` })));
  fragmento.append(secao('O que diz a evidência', ...evidencias));
  if (produto.avisoSaude) {
    fragmento.append(el('div', { classe: 'alert alert-warning' }, [el('strong', { texto: 'Aviso de saúde: ' }), produto.avisoSaude]));
  }
  if (produto.lojas.length) fragmento.append(secao('Onde encontrar', ...produto.lojas.map(criarLinkLoja)));

  const credito = produto.imagem?.credito;
  if (credito) {
    fragmento.append(el('p', { classe: 'small text-body-secondary' }, [
      'Imagem ilustrativa: foto de ',
      el('a', { texto: credito.autor, atributos: { href: credito.url, target: '_blank', rel: 'noopener noreferrer' } }),
      ' no Unsplash.',
    ]));
  }
  return fragmento;
};

// ---------- Avaliações ----------
export const criarItemAvaliacao = (avaliacao, { podeExcluir = false } = {}) => {
  const item = el('li', { classe: 'avaliacao' }, [
    el('div', { classe: 'd-flex justify-content-between flex-wrap gap-2' }, [
      el('strong', { texto: avaliacao.usuario.nome }),
      el('span', { classe: 'small text-body-secondary' }, [el('time', { texto: formatarData(avaliacao.criadoEm), atributos: { datetime: String(avaliacao.criadoEm).slice(0, 10) } })]),
    ]),
    el('p', { classe: 'estrelas mb-1' }, [
      el('span', { atributos: { 'aria-hidden': 'true' } }, Array.from({ length: 5 }, (_, i) => icone(i < avaliacao.nota ? 'star-fill' : 'star'))),
      oculto(`Nota ${avaliacao.nota} de 5`),
    ]),
    el('p', { classe: 'mb-0', texto: avaliacao.comentario }),
  ]);
  if (podeExcluir) {
    item.append(el('button', {
      classe: 'btn btn-sm btn-link text-danger px-0',
      atributos: { type: 'button', 'data-acao': 'moderar', 'data-id': avaliacao.id },
    }, [icone('trash'), ' Remover avaliação', oculto(` de ${avaliacao.usuario.nome}`)]));
  }
  return item;
};

export const criarToast = ({ tipo = 'erro', titulo, mensagem }) => {
  const cores = { erro: 'text-bg-danger', sucesso: 'text-bg-success', aviso: 'text-bg-warning', info: 'text-bg-primary' };
  const icones = { erro: 'exclamation-octagon', sucesso: 'check-circle', aviso: 'exclamation-triangle', info: 'info-circle' };
  return el('div', {
    classe: `toast align-items-center border-0 ${cores[tipo] ?? cores.info}`,
    atributos: { role: tipo === 'erro' ? 'alert' : 'status', 'aria-live': tipo === 'erro' ? 'assertive' : 'polite', 'aria-atomic': 'true' },
  }, [
    el('div', { classe: 'd-flex' }, [
      el('div', { classe: 'toast-body' }, [icone(icones[tipo] ?? icones.info), ' ', el('strong', { texto: titulo }), mensagem ? ` ${mensagem}` : '']),
      el('button', { classe: `btn-close ${tipo === 'aviso' ? '' : 'btn-close-white'} me-2 m-auto`, atributos: { type: 'button', 'data-bs-dismiss': 'toast', 'aria-label': 'Fechar aviso' } }),
    ]),
  ]);
};
