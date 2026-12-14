// Avaliações (nota de 1 a 5 + testemunho) feitas pelos usuários logados.
// Regras: qualquer pessoa lê; para avaliar é preciso estar logado; uma avaliação por usuário por produto;
// cada um edita e exclui a própria avaliação; o admin pode excluir qualquer uma (moderação).
import db from '../db/mysql.js';
import { ehInteiroPositivo, inteiroEntre, texto } from '../utils/validacao.js';

const paraJSON = (linha) => ({
  id: linha.id,
  produtoId: linha.produto_id,
  nota: linha.nota,
  comentario: linha.comentario,
  usuario: { id: linha.usuario_id, nome: linha.usuario_nome },
  criadoEm: linha.criado_em,
  atualizadoEm: linha.atualizado_em,
});

const SELECT_AVALIACAO = `
  SELECT a.id, a.produto_id, a.usuario_id, a.nota, a.comentario, a.criado_em, a.atualizado_em, u.nome AS usuario_nome
    FROM avaliacoes a
    JOIN usuarios u ON u.id = a.usuario_id`;

const validar = (corpo = {}) => {
  const erros = {};
  const erroNota = inteiroEntre(corpo.nota, 1, 5);
  if (erroNota) erros.nota = `nota ${erroNota}`;
  const erroComentario = texto(corpo.comentario, { min: 3, max: 1000 });
  if (erroComentario) erros.comentario = `comentario ${erroComentario}`;
  return erros;
};

const buscarPorId = async (id) => {
  const [linhas] = await db.query(`${SELECT_AVALIACAO} WHERE a.id = ?`, [id]);
  return linhas[0] ? paraJSON(linhas[0]) : null;
};

// GET /produtos/:id/avaliacoes
export const listarPorProduto = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const produtoId = Number(req.params.id);
    const [produto] = await db.query('SELECT id FROM produtos WHERE id = ?', [produtoId]);
    if (!produto.length) return res.status(404).json({ erro: 'Produto não encontrado.' });

    const [linhas] = await db.query(`${SELECT_AVALIACAO} WHERE a.produto_id = ? ORDER BY a.criado_em DESC, a.id DESC`, [produtoId]);
    const avaliacoes = linhas.map(paraJSON);
    const soma = avaliacoes.reduce((total, a) => total + a.nota, 0);
    return res.status(200).json({
      mediaNota: avaliacoes.length ? Math.round((soma / avaliacoes.length) * 10) / 10 : null,
      total: avaliacoes.length,
      avaliacoes,
    });
  } catch (erro) {
    console.error('Erro ao listar avaliações:', erro);
    return res.status(500).json({ erro: 'Erro interno ao listar as avaliações.' });
  }
};

// POST /produtos/:id/avaliacoes (logado). O autor vem do TOKEN.
export const criar = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const produtoId = Number(req.params.id);
    const erros = validar(req.body);
    if (Object.keys(erros).length) return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', campos: erros });

    const [produto] = await db.query('SELECT id FROM produtos WHERE id = ?', [produtoId]);
    if (!produto.length) return res.status(404).json({ erro: 'Produto não encontrado.' });

    const [jaExiste] = await db.query('SELECT id FROM avaliacoes WHERE produto_id = ? AND usuario_id = ?', [produtoId, req.usuario.id]);
    if (jaExiste.length) {
      return res.status(409).json({ erro: 'Você já avaliou este produto. Edite a sua avaliação.', avaliacaoId: jaExiste[0].id });
    }

    const [resultado] = await db.query(
      'INSERT INTO avaliacoes (produto_id, usuario_id, nota, comentario) VALUES (?, ?, ?, ?)',
      [produtoId, req.usuario.id, Number(req.body.nota), req.body.comentario.trim()],
    );
    return res.status(201).json(await buscarPorId(resultado.insertId));
  } catch (erro) {
    console.error('Erro ao criar avaliação:', erro);
    return res.status(500).json({ erro: 'Erro interno ao salvar a avaliação.' });
  }
};

// PUT /avaliacoes/:id (somente o autor)
export const atualizar = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const avaliacao = await buscarPorId(Number(req.params.id));
    if (!avaliacao) return res.status(404).json({ erro: 'Avaliação não encontrada.' });
    if (avaliacao.usuario.id !== req.usuario.id) return res.status(403).json({ erro: 'Você só pode editar as suas próprias avaliações.' });

    const erros = validar(req.body);
    if (Object.keys(erros).length) return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', campos: erros });

    await db.query('UPDATE avaliacoes SET nota = ?, comentario = ? WHERE id = ?', [Number(req.body.nota), req.body.comentario.trim(), avaliacao.id]);
    return res.status(200).json(await buscarPorId(avaliacao.id));
  } catch (erro) {
    console.error('Erro ao atualizar avaliação:', erro);
    return res.status(500).json({ erro: 'Erro interno ao atualizar a avaliação.' });
  }
};

// DELETE /avaliacoes/:id (autor ou admin)
export const remover = async (req, res) => {
  try {
    if (!ehInteiroPositivo(req.params.id)) return res.status(400).json({ erro: 'O id deve ser um número inteiro positivo.' });
    const avaliacao = await buscarPorId(Number(req.params.id));
    if (!avaliacao) return res.status(404).json({ erro: 'Avaliação não encontrada.' });
    if (avaliacao.usuario.id !== req.usuario.id && req.usuario.papel !== 'admin') {
      return res.status(403).json({ erro: 'Você só pode excluir as suas próprias avaliações.' });
    }
    await db.query('DELETE FROM avaliacoes WHERE id = ?', [avaliacao.id]);
    return res.status(204).end();
  } catch (erro) {
    console.error('Erro ao remover avaliação:', erro);
    return res.status(500).json({ erro: 'Erro interno ao remover a avaliação.' });
  }
};
