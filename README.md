# Evoluto: tecnologia a seu favor

Site de indicação e review de tecnologias que melhoram a qualidade de vida, o conforto e a eficiência no dia a dia: **casa, saúde, segurança, cozinha, sustentabilidade e trabalho inteligentes**. Cada segmento funciona como um **funil**: apresenta o problema, os benefícios e um **kit em etapas** (Comece aqui → Evolua → Avançado). Administradores mantêm o catálogo; clientes cadastrados deixam avaliações com nota e testemunho.

| | |
|---|---|
| **Integrante** | Matheus Pinheiro de Camargo Silva (trabalho individual) |
| **Disciplina** | Desenvolvimento Web (FACET-SNP-307), UNEMAT Campus Sinop, prof. Dr. Ivan Luiz Pedroso Pires |
| **Atividade** | Avaliação Final: aplicação full-stack integrada (frontend + backend) |
| **Autenticação escolhida** | **Opção A: JWT** (login com e-mail e senha no banco, senha com hash bcrypt) |
| **Versão anterior** | O site estático da avaliação prática (AJAX + JSON) está preservado na tag [`entrega-avaliacao`](../../tree/entrega-avaliacao) |

## Funcionalidades

**Visitante (sem login)**
- Navega pelos 6 segmentos. Ao escolher um, vê o banner do funil e os produtos agrupados por etapa.
- Lista de produtos com busca, filtro por segmento e 7 ordenações (nome, nota, nº de avaliações, preço, recentes). Tudo é feito **no SQL da API**, pela query string.
- Abre a análise completa de cada produto (veredito, para quem é e não é, prós e contras, evidências, lojas) e lê as avaliações.
- Estados de carregando (esqueleto), lista vazia (com "Limpar busca") e erro (com "Tentar novamente").

**Cliente (cadastro aberto)**
- Cria a conta e entra. A navbar mostra nome, e-mail e papel, e o botão Sair.
- Publica **uma avaliação por produto** (1 a 5 estrelas + testemunho), edita e exclui a própria avaliação.

**Administrador**
- Cadastra, edita e exclui produtos. O **mesmo formulário** (modal) serve para criar e editar, com validação antes do envio e **confirmação antes de excluir**.
- Modera avaliações (pode remover qualquer uma).
- A lista atualiza **sem recarregar a página**. Os erros 400/401/403/404/500 aparecem em avisos (toasts) na tela. Um **401 (sessão expirada) leva de volta ao login**.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | HTML5 semântico, CSS3, JavaScript (ES modules, `fetch` + `async/await`), Bootstrap 5.3 + Bootstrap Icons (CDN) |
| Backend | Node.js 22+, Express 5, mysql2/promise (pool), jsonwebtoken, bcryptjs, dotenv, cors, helmet, express-rate-limit |
| Banco | MySQL 8 (também testado em MariaDB 10.11) |
| Desenvolvimento | nodemon, node:test + supertest (API), Mocha + Chai no navegador (frontend), Docker Compose (opcional) |

## Como executar

**Pré-requisitos:** Node.js 22 ou mais recente (exigência do `helmet` 9; confira com `node --version`), MySQL 8 (ou Docker) e Git.

### 1. Clonar
```bash
git clone https://github.com/Matheus-PC-Silva/Evoluto.git
cd Evoluto
```

### 2. Criar o banco a partir do `banco.sql`
O arquivo [`backend/banco.sql`](backend/banco.sql) cria o banco `evoluto`, as 4 tabelas e os dados de exemplo. **Atenção:** se já existir um banco `evoluto`, ele é apagado e recriado.

Escolha **uma** das formas:

- **Terminal (MySQL instalado):**
  ```bash
  mysql -u root -p < backend/banco.sql
  ```
  No Windows (PowerShell), o `<` não funciona, e passar o arquivo pelo `Get-Content` estraga os acentos. Rode pelo `cmd`:
  ```powershell
  cmd /c "mysql -u root -p --default-character-set=utf8mb4 < backend\banco.sql"
  ```
  Ou entre no `mysql -u root -p` e rode `SOURCE C:/caminho/Evoluto/backend/banco.sql;`
- **MySQL Workbench:** *File › Open SQL Script…* › `backend/banco.sql` › executar (⚡).
- **Docker, com um container MySQL que você já tem:** troque `NOME` pelo nome do container (veja em `docker ps -a`; se estiver parado, `docker start NOME`) e `SENHA` pela senha do root:
  ```powershell
  docker cp backend\banco.sql NOME:/banco.sql
  docker exec -i NOME sh -c "mysql -uroot -pSENHA --default-character-set=utf8mb4 < /banco.sql"
  ```
- **Docker Compose (opcional):** dentro de `backend/`, rode `docker compose up -d`. Ele sobe um MySQL 8.4 já com o `banco.sql` carregado. A senha do root é o `DB_PASSWORD` do `.env` ou, se estiver vazio, `evoluto`.

### 3. Configurar o `.env`
```bash
cd backend
cp .env.example .env        # no Windows: copy .env.example .env
```
Preencha `DB_USER`, `DB_PASSWORD` e um `JWT_SECRET` longo e aleatório. Se a senha do banco tiver `#` ou espaços, coloque-a entre aspas (`DB_PASSWORD="minha#senha"`): sem aspas, o `#` vira comentário. Para gerar um:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 4. Instalar e rodar a API
```bash
npm install
npm run dev
```
A API sobe em **http://localhost:3000** (o `npm run dev` usa nodemon). O terminal mostra `Banco de dados conectado.` ou explica o que conferir. Para testar, abra http://localhost:3000/status.

### 5. Abrir o frontend
- **Mais simples:** abra **http://localhost:3000/**. O backend também serve a pasta `frontend/`.
- **Frontend separado:** abra `frontend/index.html` com o **Live Server** do VS Code (porta 5500) ou rode `python -m http.server 8000` dentro de `frontend/`. A API libera essas origens no `CORS_ORIGIN` do `.env`.

> Abrir o `index.html` direto pelo explorador de arquivos (`file://`) não funciona: o navegador bloqueia os ES modules e as chamadas à API.

### Usuários de demonstração
Criados pelo `banco.sql`. As senhas são públicas de propósito, só para a correção (ver `ACAD-22`).

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | ivanpires@unemat.br | `Professor@2026` |
| Administrador | matheus.pinheiro@unemat.br | `Evoluto@2026` |
| Cliente | cliente@evoluto.dev | `Cliente@2026` |
| Cliente | cliente2@evoluto.dev | `Cliente@2026` |

Também é possível criar uma conta de cliente pelo botão **Entrar › Criar conta**.

## Banco de dados

```
usuarios (id, nome, email UNIQUE, senha_hash, papel admin|cliente, criado_em)
   │ 1
   ├──────────────< produtos.usuario_id      (admin que cadastrou: vem do token)
   │                    │ 1
   └──< avaliacoes >────┘                   (avaliacoes.usuario_id, avaliacoes.produto_id; UNIQUE por usuário+produto)
segmentos (id, slug, nome, icone, chamada, descricao, beneficios, ordem) 1 ──< produtos.segmento_id
```
- Chaves estrangeiras: `produtos.usuario_id → usuarios.id`, `produtos.segmento_id → segmentos.id`, `avaliacoes.produto_id → produtos.id` (ON DELETE CASCADE) e `avaliacoes.usuario_id → usuarios.id`.
- O `banco.sql` é gerado por [`backend/scripts/gerar-banco.js`](backend/scripts/gerar-banco.js) (`npm run banco:gerar`), que migra os 24 produtos do catálogo JSON da 1ª versão. **Não é preciso rodar o gerador:** o `banco.sql` já está versionado.

## Endpoints da API

Base: `http://localhost:3000`. As respostas são JSON. Os erros vêm como `{ "erro": "mensagem" }`. Na validação (400), também vem `"campos": { "campo": "mensagem" }`.
🔒 = exige `Authorization: Bearer <token>`.

| Método e rota | Acesso | Função | Status |
|---|---|---|---|
| `POST /auth/registro` | público | Cria conta de **cliente** `{nome, email, senha}` e devolve `{token, usuario}` | 201, 400, 409 |
| `POST /auth/login` | público | Confere e-mail e senha (bcrypt) e devolve `{token, usuario}`. O token expira em 2 h | 200, 400, 401 |
| `GET /auth/eu` | 🔒 | Usuário do token (restaura a sessão) | 200, 401 |
| `GET /segmentos` | público | Segmentos com chamada, benefícios e nº de produtos | 200 |
| `GET /produtos?busca=&segmento=&ordenarPor=&ordem=asc\|desc` | público | Lista com busca (`LIKE ?`), filtro e ordenação no SQL. `ordenarPor`: `titulo`, `nota`, `avaliacoes`, `recentes`, `preco`, `etapa` | 200 |
| `GET /produtos/:id` | público | Análise completa, média e total de avaliações | 200, 400, 404 |
| `POST /produtos` | 🔒 admin | Cria. O dono vem do **token**, nunca do corpo | 201, 400, 401, 403 |
| `PUT /produtos/:id` | 🔒 admin | Atualiza | 200, 400, 401, 403, 404 |
| `DELETE /produtos/:id` | 🔒 admin | Remove (e as avaliações dele) | 204, 401, 403, 404 |
| `GET /produtos/:id/avaliacoes` | público | `{mediaNota, total, avaliacoes[]}` | 200, 400, 404 |
| `POST /produtos/:id/avaliacoes` | 🔒 | Avalia `{nota 1–5, comentario}`. Uma por usuário | 201, 400, 401, 404, 409 |
| `PUT /avaliacoes/:id` | 🔒 autor | Edita a própria avaliação | 200, 400, 401, 403, 404 |
| `DELETE /avaliacoes/:id` | 🔒 autor ou admin | Exclui (o admin modera) | 204, 401, 403, 404 |
| `GET /status` | público | Verificação rápida da API | 200 |

Exemplo de corpo para `POST /produtos`:
```json
{
  "titulo": "Sensor de vazamento Wi-Fi", "segmentoId": 1, "etapa": 2, "faixaPreco": 1,
  "resumo": "Avisa no celular quando detecta água no chão.", "veredito": "Barato e evita prejuízos grandes.",
  "pros": ["Barato", "Fácil de instalar"], "lojas": [{ "nome": "Amazon", "url": "https://www.amazon.com.br/s?k=sensor" }]
}
```

## Segurança
- **Consultas parametrizadas** com `?` em todo o SQL. A ordenação usa **lista fechada** de colunas (o `ORDER BY` não aceita `?`).
- **Senhas com hash bcrypt.** O cadastro sempre cria `cliente`: ninguém vira admin pela API.
- **Middleware `exigirLogin`** com `return` e `try/catch` no `jwt.verify` (401 sem token, com token inválido ou expirado). O **`exigirAdmin`** responde 403.
- **Segredos só no `.env`**, que está no `.gitignore` antes do 1º commit. O `.env.example` é versionado sem valores.
- **CORS** liberado só para as origens do `CORS_ORIGIN`. **helmet** com Content-Security-Policy. **Limite de tentativas** no login e no cadastro.
- O frontend monta tudo com `createElement`/`textContent`. Os dados da API nunca entram como HTML (proteção contra XSS).

## Testes

### API: 31 testes automatizados (node:test + supertest)
Com o banco criado e o `.env` preenchido, rode dentro de `backend/`:
```bash
npm test
```
Os testes cobrem o checklist da seção 8 da avaliação:
- 401 sem token e com token inválido; 403 para cliente; 400 com formulário vazio; 404 para inexistente;
- o dono vem do token; a senha é guardada com hash; ninguém vira admin pelo cadastro;
- busca sem acento, `asc`/`desc`, filtro por segmento e **tentativa de SQL Injection**;
- avaliação duplicada (409); edição e exclusão só pelo autor; moderação pelo admin;
- JSON malformado (400) e rota inexistente (404).

Os testes criam os próprios registros e os apagam no final.

### Frontend: 29 testes no navegador (Mocha + Chai)
Com a API rodando, abra **http://localhost:3000/tests/**. Verde = passou. Os testes verificam:
- funil e URL compartilhável;
- validação dos formulários;
- renderização segura (XSS) e botões de admin;
- envio do token Bearer, tratamento de 400/401, falha de rede e 204.

### Roteiro manual (checklist da avaliação)
| # | Teste | Resultado esperado |
|---|---|---|
| 1 | Abrir http://localhost:3000/ sem login | Segmentos e 24 produtos. Não há botões de editar, excluir nem "Novo produto" |
| 2 | Sem login, `curl -X POST http://localhost:3000/produtos -H "Content-Type: application/json" -d "{}"` | `401 {"erro":"Token não informado..."}` |
| 3 | Clicar em **Casa inteligente** | Banner do funil e produtos em "Comece aqui", "Evolua" e "Avançado" |
| 4 | Buscar `robo` e mudar a ordenação | A lista muda sem recarregar. A URL guarda `?q=robo&ordem=...` |
| 5 | Entrar como admin (`ivanpires@unemat.br`) | Nome e papel na navbar. Aparecem "Novo produto", "Editar" e "Excluir" |
| 6 | **Novo produto** › Salvar com tudo vazio | Os campos obrigatórios ficam em vermelho, com mensagem. Nada é enviado |
| 7 | Preencher e salvar; editar; excluir (confirmar) | Aviso de sucesso e lista atualizada **sem recarregar** |
| 8 | Parar a API (Ctrl+C), rodar `npm run dev` de novo e recarregar | O produto criado continua lá (MySQL) |
| 9 | Entrar como cliente, abrir uma análise e avaliar | A avaliação aparece na lista e a média do card muda |
| 10 | Com a API parada, clicar em "Tentar novamente" | Aviso de erro de conexão na tela |
| 11 | No DevTools, apagar o token do `localStorage` (`evoluto.sessao`) ou trocar por um inválido e tentar excluir | Aviso "Sua sessão expirou" e o modal de login abre |
| 12 | DevTools › modo celular (375 px) | 1 coluna, menu ☰ e sem rolagem horizontal |

## Estrutura de arquivos
```
README.md                     este arquivo
CLAUDE.md                     contexto do projeto para o assistente de código
.gitignore                    node_modules/, .env, chaves e o PDF da disciplina
frontend/
  index.html                  página única: apresentação, segmentos, catálogo, sobre e modais
  css/style.css               identidade visual (cores, tipografia, funil, estrelas)
  js/config.js                endereço da API
  js/api.js                   fetch + async/await, token Bearer e tratamento de erros
  js/sessao.js                token e usuário logado (localStorage)
  js/estado.js                funções puras: funil, URL, validação, formatação
  js/ui.js                    componentes (createElement/textContent)
  js/app.js                   eventos e orquestração das telas
  img/                        imagens dos produtos e da marca
  tests/                      testes no navegador (Mocha + Chai)
backend/
  package.json                "type": "module", scripts dev (nodemon), start, test e banco:gerar
  server.js                   enxuto: middlewares + app.use(rotas) + listen
  .env.example                nomes das variáveis, sem valores reais
  banco.sql                   CREATE TABLE + INSERTs (gerado por scripts/gerar-banco.js)
  docker-compose.yml          MySQL 8.4 opcional
  db/mysql.js                 pool de conexões
  db/dados/                   catálogo original em JSON (fonte do gerador)
  middlewares/auth.js         exigirLogin (JWT) e exigirAdmin
  middlewares/erros.js        404 e erros inesperados em JSON
  routes/                     auth, segmentos, produtos, avaliacoes
  controllers/                regras + SQL de cada recurso
  utils/validacao.js          validadores reaproveitados
  scripts/gerar-banco.js      gera o banco.sql
  tests/api.test.js           testes da API
docs/                         pesquisa, especificação e registro da Fase 2
```

## Fontes e recursos

**Conteúdo:** as análises foram escritas a partir da pesquisa em [`docs/pesquisa/`](docs/pesquisa/). As evidências têm link para a fonte original. Os links de loja apontam para a busca da loja e **não** têm ID de afiliado. As avaliações que vêm no `banco.sql` são **exemplos** de usuários de demonstração, marcados com "[Exemplo]" (`ACAD-23`).

**Bibliotecas:**
- Frontend: [Bootstrap 5.3.3](https://getbootstrap.com/) e [Bootstrap Icons 1.11.3](https://icons.getbootstrap.com/) via jsDelivr, com SRI.
- Testes: [Mocha](https://mochajs.org/) e [Chai](https://www.chaijs.com/).
- Backend: [Express](https://expressjs.com/), [mysql2](https://sidorares.github.io/node-mysql2/docs), [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken), [bcryptjs](https://github.com/dcodeIO/bcrypt.js), [helmet](https://helmetjs.github.io/), [express-rate-limit](https://express-rate-limit.mintlify.app/).
- Todas com licença MIT.

**Fontes tipográficas:** [Google Fonts](https://fonts.google.com/) (licença OFL): Schibsted Grotesk (títulos) e Literata (texto).

**Imagens:** fotos do [Unsplash](https://unsplash.com/), sob a [Licença Unsplash](https://unsplash.com/license), recortadas em 640×360 e convertidas para WebP. Elas aparecem como "Imagem ilustrativa": mostram o contexto de uso, não o produto exato.

| Produto | Foto |
|---|---|
| Monitor de pressão de braço validado | [Marcelo Leal](https://unsplash.com/photos/oe8lel1znuo) |
| Pulseira fitness de entrada | [FitNish Media](https://unsplash.com/photos/q8Emkm9ooig) |
| Smartwatch com ECG e alerta de ritmo | [Ivett M](https://unsplash.com/photos/ev8AhtPgamI) |
| Kit de lâmpadas circadianas | [Archee Lal](https://unsplash.com/photos/hkCXcR2mcds) |
| Controle infravermelho universal Wi-Fi | [Vladislav Nikonov](https://unsplash.com/photos/JBw9IlbHhVY) |
| Anel inteligente de sono | [Andrey Matveev](https://unsplash.com/photos/VUmPbOXmUoQ) |
| Interruptor inteligente Wi-Fi | [Jaye Haych](https://unsplash.com/photos/bPOEB3sy4As) |
| Assistente de voz com hub de casa | [Lazar Gugleta](https://unsplash.com/photos/Ub4CggGYf2o) |
| Robô aspirador com LiDAR e mop | [Onur Binay](https://unsplash.com/photos/uhJgh4FHi6I) |
| Câmera Wi-Fi com detecção de pessoas | [Scott Webb](https://unsplash.com/photos/yekGLpc3vro) |
| Kit de sensores de porta e janela | [Ashwini Chaudhary (Monty)](https://unsplash.com/photos/capxeZuSgz4) |
| Fechadura digital com biometria | [Katja Ano](https://unsplash.com/photos/vFfF9lt3yJ8) |
| Gerenciador de senhas | [FlyD](https://unsplash.com/photos/C5pXRFEjq3w) |
| Chave de segurança FIDO2 | [Sasun Bughdaryan](https://unsplash.com/photos/cX8kNl8X0Ys) |
| Roteador mesh Wi-Fi 6 | [Andres Urena](https://unsplash.com/photos/YoM7sOGo4sU) |
| Airfryer | [Richard Bell](https://unsplash.com/photos/01Cym9NFY0s) |
| Panela elétrica multicooker | [Abdallah Arafa](https://unsplash.com/photos/sat_YDATN_4) |
| Purificador de água classe A | [Fiona Murray-deGraaff](https://unsplash.com/photos/oS1RRGvQKHI) |
| Tomada inteligente com medição | [Mitchell Luo](https://unsplash.com/photos/xzSVKPPfIHo) |
| Ar-condicionado inverter | [Kevin Woblick](https://unsplash.com/photos/JkHSdaYRiUI) |
| Estação de energia portátil | [Jackery Power Station](https://unsplash.com/photos/OGKaLGt1VYY) |
| Suporte articulado de monitor | [Clark Gu](https://unsplash.com/photos/9rznoW59E-4) |
| Fone com cancelamento de ruído | [Creatopy](https://unsplash.com/photos/k2ze-Q4qazc) |
| Mesa com regulagem elétrica de altura | [Arthur Lambillotte](https://unsplash.com/photos/sopDgxKFMj0) |

## Próximos passos (Fase 2)
Tudo o que existe só por exigência da avaliação ou por simplificação de prazo está em [`docs/REGISTRO-FASE-2.md`](docs/REGISTRO-FASE-2.md), com a ação prevista para produção. Os trechos de código correspondentes têm o comentário `ACAD-xx`.
