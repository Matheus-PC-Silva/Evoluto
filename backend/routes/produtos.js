// Rotas de /produtos. Leitura pública; escrita só para administradores (🔒 token + papel admin).
import { Router } from 'express';
import * as produtos from '../controllers/produtos.js';
import * as avaliacoes from '../controllers/avaliacoes.js';
import { exigirLogin, exigirAdmin } from '../middlewares/auth.js';

const router = Router();

router.get('/', produtos.listar);
router.get('/:id', produtos.buscarPorId);
router.post('/', exigirLogin, exigirAdmin, produtos.criar);
router.put('/:id', exigirLogin, exigirAdmin, produtos.atualizar);
router.delete('/:id', exigirLogin, exigirAdmin, produtos.remover);

// Avaliações de um produto: leitura pública; para avaliar basta estar logado.
router.get('/:id/avaliacoes', avaliacoes.listarPorProduto);
router.post('/:id/avaliacoes', exigirLogin, avaliacoes.criar);

export default router;
