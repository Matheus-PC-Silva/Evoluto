// Rotas de /auth: cadastro, login e "quem sou eu".
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/auth.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();

// Segurança extra: no máximo 20 tentativas de login/cadastro a cada 15 minutos por IP (dificulta força bruta).
const limiteTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { erro: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' },
});

router.post('/registro', limiteTentativas, auth.registrar);
router.post('/login', limiteTentativas, auth.login);
router.get('/eu', exigirLogin, auth.eu);

export default router;
