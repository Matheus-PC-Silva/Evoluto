// Segmentos do catálogo (Casa inteligente, Saúde inteligente...). Somente leitura nesta versão.
import db from '../db/mysql.js';
import { lerJSON } from '../utils/validacao.js';

// GET /segmentos: lista os segmentos na ordem do site, com a quantidade de produtos de cada um.
export const listar = async (req, res) => {
  try {
    const [linhas] = await db.query(
      `SELECT s.id, s.slug, s.nome, s.icone, s.chamada, s.descricao, s.beneficios, s.ordem,
              COUNT(p.id) AS total_produtos
         FROM segmentos s
         LEFT JOIN produtos p ON p.segmento_id = s.id
        GROUP BY s.id
        ORDER BY s.ordem ASC, s.nome ASC`,
    );
    return res.status(200).json(linhas.map((s) => ({
      id: s.id,
      slug: s.slug,
      nome: s.nome,
      icone: s.icone,
      chamada: s.chamada,
      descricao: s.descricao,
      beneficios: lerJSON(s.beneficios),
      totalProdutos: Number(s.total_produtos),
    })));
  } catch (erro) {
    console.error('Erro ao listar segmentos:', erro);
    return res.status(500).json({ erro: 'Erro interno ao listar os segmentos.' });
  }
};
