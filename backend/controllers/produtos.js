// Regras e SQL do recurso principal: produtos recomendados.
// Todas as consultas usam marcadores "?" (consultas parametrizadas): nada de concatenar texto do usuário no SQL.
import db from '../db/mysql.js';
import {
  ehInteiroPositivo, texto, inteiroEntre, urlOuCaminho, urlHttp, listaDeTextos, limparLista, gerarSlug, lerJSON,
} from '../utils/validacao.js';

// ORDER BY não aceita "?". Por isso a coluna e a direção vêm de uma LISTA FECHADA de valores.
const COLUNAS_ORDEM = {
  titulo: 'p.titulo',
  nota: 'media_nota',
  avaliacoes: 'total_avaliacoes',
  recentes: 'p.criado_em',
  preco: 'p.faixa_preco',
  etapa: 'p.etapa',
};

const SELECT_LISTA = `
  SELECT p.id, p.slug, p.titulo, p.resumo, p.etapa, p.faixa_preco, p.imagem_url, p.imagem_alt,
         p.imagem_credito_autor, p.imagem_credito_url, p.tipo_analise, p.criado_em, p.atualizado_em,
         s.id AS segmento_id, s.slug AS segmento_slug, s.nome AS segmento_nome, s.icone AS segmento_icone,
         ROUND(AVG(a.nota), 1) AS media_nota, COUNT(a.id) AS total_avaliacoes
    FROM produtos p
    JOIN segmentos s ON s.id = p.segmento_id
    LEFT JOIN avaliacoes a ON a.produto_id = p.id`;

// Converte uma linha do banco (snake_case) no formato JSON da API (camelCase).
const paraResumo = (linha) => ({
  id: linha.id,
  slug: linha.slug,
  titulo: linha.titulo,
  resumo: linha.resumo,
  etapa: linha.etapa,
  faixaPreco: linha.faixa_preco,
  imagem: {
    url: linha.imagem_url,
    alt: linha.imagem_alt,
    credito: linha.imagem_credito_autor ? { autor: linha.imagem_credito_autor, url: linha.imagem_credito_url } : null,
  },
  tipoAnalise: linha.tipo_analise,
  segmento: { id: linha.segmento_id, slug: linha.segmento_slug, nome: linha.segmento_nome, icone: linha.segmento_icone },
  mediaNota: linha.media_nota === null ? null : Number(linha.media_nota),
  totalAvaliacoes: Number(linha.total_avaliacoes),
  criadoEm: linha.criado_em,
  atualizadoEm: linha.atualizado_em,
});

const paraDetalhe = (linha) => ({
  ...paraResumo(linha),
  veredito: linha.veredito,
  beneficio: linha.beneficio,
  paraQuem: lerJSON(linha.para_quem),
  naoParaQuem: lerJSON(linha.nao_para_quem),
  pros: lerJSON(linha.pros),
  contras: lerJSON(linha.contras),
  comoEscolher: lerJSON(linha.como_escolher),
  exemplos: lerJSON(linha.exemplos),
  evidencias: lerJSON(linha.evidencias),
  lojas: lerJSON(linha.lojas),
  avisoSaude: linha.aviso_saude,
  criadoPor: { id: linha.usuario_id, nome: linha.criado_por_nome },
});

const buscarDetalhe = async (id) => {
  const [linhas] = await db.query(
    `SELECT p.*, s.slug AS segmento_slug, s.nome AS segmento_nome, s.icone AS segmento_icone,
            u.nome AS criado_por_nome,
            (SELECT ROUND(AVG(nota), 1) FROM avaliacoes WHERE produto_id = p.id) AS media_nota,
            (SELECT COUNT(*) FROM avaliacoes WHERE produto_id = p.id) AS total_avaliacoes
       FROM produtos p
       JOIN segmentos s ON s.id = p.segmento_id
       JOIN usuarios u ON u.id = p.usuario_id
      WHERE p.id = ?`,
    [id],
  );
  return linhas[0] ? paraDetalhe(linhas[0]) : null;
};

// Valida o corpo da requisição de criação/atualização. Devolve { dados, erros }.
const validarProduto = async (corpo = {}) => {
  const erros = {};
  const verificar = (campo, mensagem) => { if (mensagem) erros[campo] = `${campo} ${mensagem}`; };

  verificar('titulo', texto(corpo.titulo, { min: 3, max: 120 }));
  verificar('resumo', texto(corpo.resumo, { min: 10, max: 300 }));
  verificar('veredito', texto(corpo.veredito, { min: 10, max: 2000 }));
  verificar('beneficio', texto(corpo.beneficio, { max: 1000, obrigatorio: false }));
  verificar('avisoSaude', texto(corpo.avisoSaude, { max: 1000, obrigatorio: false }));
  verificar('segmentoId', inteiroEntre(corpo.segmentoId, 1, 1_000_000));
  verificar('etapa', inteiroEntre(corpo.etapa, 1, 3));
  verificar('faixaPreco', inteiroEntre(corpo.faixaPreco, 1, 3));
  verificar('imagemUrl', urlOuCaminho(corpo.imagemUrl));
  verificar('imagemAlt', texto(corpo.imagemAlt, { min: 3, max: 300, obrigatorio: Boolean(corpo.imagemUrl) }));
  if (corpo.tipoAnalise !== undefined && !['pesquisa', 'testado'].includes(corpo.tipoAnalise)) {
    erros.tipoAnalise = 'tipoAnalise deve ser "pesquisa" ou "testado"';
  }
  for (const campo of ['paraQuem', 'naoParaQuem', 'pros', 'contras', 'comoEscolher', 'exemplos']) {
    verificar(campo, listaDeTextos(corpo[campo]));
  }

  const evidencias = corpo.evidencias ?? [];
  if (!Array.isArray(evidencias) || evidencias.length > 10
      || evidencias.some((e) => texto(e?.texto, { max: 500 }) || texto(e?.fonte, { max: 120 }) || urlHttp(e?.url))) {
    erros.evidencias = 'evidencias deve ser uma lista (até 10) de { texto, fonte, url } com url http(s)';
  }
  const lojas = corpo.lojas ?? [];
  if (!Array.isArray(lojas) || lojas.length > 10
      || lojas.some((l) => texto(l?.nome, { max: 60 }) || urlHttp(l?.url))) {
    erros.lojas = 'lojas deve ser uma lista (até 10) de { nome, url } com url http(s)';
  }

  if (!erros.segmentoId) {
    const [segmento] = await db.query('SELECT id FROM segmentos WHERE id = ?', [corpo.segmentoId]);
    if (!segmento.length) erros.segmentoId = 'segmentoId não corresponde a um segmento existente';
  }

  const opcional = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim() : null);
  const dados = {
    titulo: corpo.titulo?.trim?.(),
    segmento_id: Number(corpo.segmentoId),
    etapa: Number(corpo.etapa),
    resumo: corpo.resumo?.trim?.(),
    faixa_preco: Number(corpo.faixaPreco),
    imagem_url: opcional(corpo.imagemUrl),
    imagem_alt: opcional(corpo.imagemAlt),
    imagem_credito_autor: opcional(corpo.imagemCredito?.autor),
    imagem_credito_url: corpo.imagemCredito?.url && !urlHttp(corpo.imagemCredito.url) ? corpo.imagemCredito.url : null,
    tipo_analise: corpo.tipoAnalise ?? 'pesquisa',
    veredito: corpo.veredito?.trim?.(),
    beneficio: opcional(corpo.beneficio),
    para_quem: JSON.stringify(limparLista(corpo.paraQuem)),
    nao_para_quem: JSON.stringify(limparLista(corpo.naoParaQuem)),
    pros: JSON.stringify(limparLista(corpo.pros)),
    contras: JSON.stringify(limparLista(corpo.contras)),
    como_escolher: JSON.stringify(limparLista(corpo.comoEscolher)),
    exemplos: JSON.stringify(limparLista(corpo.exemplos)),
    evidencias: JSON.stringify(Array.isArray(evidencias) ? evidencias.map(({ texto: t, fonte, url }) => ({ texto: t.trim(), fonte: fonte.trim(), url })) : []),
    lojas: JSON.stringify(Array.isArray(lojas) ? lojas.map(({ nome, url, afiliado }) => ({ nome: nome.trim(), url, afiliado: afiliado === true })) : []),
    aviso_saude: opcional(corpo.avisoSaude),
  };
  return { dados, erros };
};

const responderInvalido = (res, erros) => res.status(400).json({
  erro: 'Dados inválidos. Corrija os campos indicados.',
  campos: erros,
});

// GET /produtos?busca=&segmento=&ordenarPor=titulo|nota|avaliacoes|recentes|preco|etapa&ordem=asc|desc
export const listar = async (req, res) => {
  try {
    const busca = `%${String(req.query.busca ?? '').trim()}%`;
    const coluna = COLUNAS_ORDEM[req.query.ordenarPor] ?? COLUNAS_ORDEM.titulo; // lista fechada
    const ordem = req.query.ordem === 'desc' ? 'DESC' : 'ASC'; // lista fechada

    const filtros = ['(p.titulo LIKE ? OR p.resumo LIKE ? OR s.nome LIKE ?)'];
    const valores = [busca, busca, busca];
    if (req.query.segmento) {
      filtros.push('(s.slug = ? OR s.id = ?)');
      valores.push(String(req.query.segmento), ehInteiroPositivo(req.query.segmento) ? Number(req.query.segmento) : 0);
    }

    const [linhas] = await db.query(
      `${SELECT_LISTA}
        WHERE ${filtros.join(' AND ')}
        GROUP BY p.id, s.id
        ORDER BY ${coluna} ${ordem}, p.titulo ASC`,
      valores,
    );
    return res.status(200).json(linhas.map(paraResumo));
  } catch (erro) {
    console.error('Erro ao listar produtos:', erro);
    return res.status(500).json({ erro: 'Erro interno ao listar os produtos.' });
  }
};

// GET /produtos/:id
export const buscarPorId = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const produto = await buscarDetalhe(Number(req.params.id));
    if (!produto) return res.status(404).json({ erro: 'Produto não encontrado.' });
    return res.status(200).json(produto);
  } catch (erro) {
    console.error('Erro ao buscar produto:', erro);
    return res.status(500).json({ erro: 'Erro interno ao buscar o produto.' });
  }
};

// POST /produtos (admin). O dono (usuario_id) vem do TOKEN, nunca do req.body.
export const criar = async (req, res) => {
  try {
    const { dados, erros } = await validarProduto(req.body);
    if (Object.keys(erros).length) return responderInvalido(res, erros);

    // Slug único para a URL compartilhável (#produto-{slug}).
    const base = gerarSlug(dados.titulo);
    const [existentes] = await db.query('SELECT slug FROM produtos WHERE slug = ? OR slug LIKE ?', [base, `${base}-%`]);
    const usados = new Set(existentes.map((linha) => linha.slug));
    let slug = base;
    for (let n = 2; usados.has(slug); n += 1) slug = `${base}-${n}`;

    const [resultado] = await db.query('INSERT INTO produtos SET ?', [{ ...dados, slug, usuario_id: req.usuario.id }]);
    return res.status(201).json(await buscarDetalhe(resultado.insertId));
  } catch (erro) {
    console.error('Erro ao criar produto:', erro);
    return res.status(500).json({ erro: 'Erro interno ao criar o produto.' });
  }
};

// PUT /produtos/:id (admin). Substitui todos os campos editáveis; o slug é mantido para não quebrar links.
export const atualizar = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const id = Number(req.params.id);
    const [existe] = await db.query('SELECT id FROM produtos WHERE id = ?', [id]);
    if (!existe.length) return res.status(404).json({ erro: 'Produto não encontrado.' });

    const { dados, erros } = await validarProduto(req.body);
    if (Object.keys(erros).length) return responderInvalido(res, erros);

    await db.query('UPDATE produtos SET ? WHERE id = ?', [dados, id]);
    return res.status(200).json(await buscarDetalhe(id));
  } catch (erro) {
    console.error('Erro ao atualizar produto:', erro);
    return res.status(500).json({ erro: 'Erro interno ao atualizar o produto.' });
  }
};

// DELETE /produtos/:id (admin). As avaliações do produto são removidas junto (ON DELETE CASCADE).
export const remover = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const [resultado] = await db.query('DELETE FROM produtos WHERE id = ?', [Number(req.params.id)]);
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Produto não encontrado.' });
    return res.status(204).end();
  } catch (erro) {
    console.error('Erro ao remover produto:', erro);
    return res.status(500).json({ erro: 'Erro interno ao remover o produto.' });
  }
};
