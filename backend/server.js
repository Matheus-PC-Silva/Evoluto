// Servidor da API Evoluto: só configura os middlewares, conecta as rotas e sobe o servidor.
// As regras de negócio ficam em controllers/ e o SQL em controllers/ + db/.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/auth.js';
import segmentosRoutes from './routes/segmentos.js';
import produtosRoutes from './routes/produtos.js';
import avaliacoesRoutes from './routes/avaliacoes.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import db from './db/mysql.js';

if (!process.env.JWT_SECRET) {
  console.error('Defina JWT_SECRET no arquivo .env (veja o .env.example).');
  process.exit(1);
}

const app = express();
const origens = (process.env.CORS_ORIGIN ?? 'http://localhost:5500').split(',').map((o) => o.trim());

// Cabeçalhos de segurança (helmet). A CSP libera só as CDNs usadas pelo frontend.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'script-src': ["'self'", 'https://cdn.jsdelivr.net'],
      'img-src': ["'self'", 'data:', 'https:'],
      'connect-src': ["'self'", ...origens],
    },
  },
}));
app.use(cors({ origin: origens }));
app.use(express.json({ limit: '100kb' }));

// Frontend servido pelo próprio backend (opcional, ACAD-28): http://localhost:3000/
app.use(express.static(fileURLToPath(new URL('../frontend', import.meta.url))));

app.get('/status', (req, res) => res.status(200).json({ ok: true, servico: 'evoluto-api' }));
app.use('/auth', authRoutes);
app.use('/segmentos', segmentosRoutes);
app.use('/produtos', produtosRoutes);
app.use('/avaliacoes', avaliacoesRoutes);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

const PORTA = Number(process.env.PORT ?? 3000);
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORTA, async () => {
    console.log(`API Evoluto rodando em http://localhost:${PORTA}`);
    // Confere o banco logo ao subir, para o erro de configuração aparecer aqui e não só na 1ª requisição.
    try {
      await db.query('SELECT 1 FROM produtos LIMIT 1');
      console.log('Banco de dados conectado.');
    } catch (erro) {
      console.error(`ATENÇÃO: não foi possível usar o banco (${erro.code ?? erro.message}).`);
      console.error('Confira se o MySQL está rodando, se o banco.sql foi importado e os dados DB_* do .env.');
    }
  });
}

export default app;
