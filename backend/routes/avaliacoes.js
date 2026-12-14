// Rotas de /avaliacoes: editar e excluir uma avaliação já existente (🔒).
import { Router } from 'express';
import * as avaliacoes from '../controllers/avaliacoes.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();

router.put('/:id', exigirLogin, avaliacoes.atualizar);
router.delete('/:id', exigirLogin, avaliacoes.remover);

export default router;
