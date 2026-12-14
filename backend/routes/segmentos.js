// Rotas de /segmentos (somente leitura, pública).
import { Router } from 'express';
import * as segmentos from '../controllers/segmentos.js';

const router = Router();

router.get('/', segmentos.listar);

export default router;
