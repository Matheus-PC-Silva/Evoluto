# CLAUDE.md — Evoluto (Avaliação Final full-stack)

Projeto individual de **Matheus Pinheiro de Camargo Silva** para Desenvolvimento Web (UNEMAT).
**Prazo: 14/12/2026, 23h59 (SIGAA).** Requisitos completos: skill `requisitos-avaliacao-final` (`.claude/skills/`).
Leia a skill antes de qualquer decisão. O PDF vence qualquer preferência.

## O que é o Evoluto
Site de indicação e review de tecnologias que melhoram a qualidade de vida (casa inteligente, saúde, segurança,
cozinha, sustentabilidade, trabalho), base de um futuro site de afiliados. Cada **segmento funciona como um funil**:
chamada → descrição do problema/benefício → lista de benefícios → **kit em etapas** (1 Comece aqui, 2 Evolua, 3 Avançado).

Papéis:
- **admin** (Matheus e o professor): cria, edita e exclui produtos.
- **cliente** (cadastro aberto): navega e deixa avaliação (nota 1–5 + testemunho); edita/exclui a própria.
- **visitante**: só navega e lê.

## Estado atual (branch `fullstack`)
- ✅ Repositório reorganizado em `frontend/` + `backend/` (histórico preservado com `git mv`).
- ✅ Backend completo e testado: `cd backend && npm test` → 31 testes passando (precisa do banco carregado).
- ✅ Frontend completo (todos os itens da seção "Frontend" abaixo) e testado: 29 testes em `http://localhost:3000/tests/`
  e um roteiro E2E de 17 passos executado em Chrome headless (desktop 1280px e celular 375px), sem erros no console.
- ✅ README final e `docs/REGISTRO-FASE-2.md` (ACAD-22 a ACAD-28).
- 🔲 **Falta (no computador do Matheus):** rodar localmente no Windows seguindo o README, conferir o checklist da skill,
  revisar o visual, `git push` da branch, merge na `main`, push com tags e envio do link no SIGAA.

## Rodar localmente (Windows)
```powershell
# 1) Banco (escolha um)
#   a) MySQL instalado:   mysql -u root -p < backend\banco.sql
#   b) Docker:            cd backend; docker compose up -d   (senha root = DB_PASSWORD do .env ou "evoluto")
#   c) MySQL Workbench:   File > Run SQL Script > backend\banco.sql
# 2) Backend
cd backend
copy .env.example .env      # preencher DB_PASSWORD e JWT_SECRET
npm install
npm run dev                 # http://localhost:3000  (também serve o frontend em http://localhost:3000/)
npm test                    # 31 testes da API
```
Usuários de demonstração (senhas públicas de propósito, ACAD-22):
| E-mail | Senha | Papel |
|---|---|---|
| matheus.pinheiro@unemat.br | Evoluto@2026 | admin |
| ivanpires@unemat.br | Professor@2026 | admin |
| cliente@evoluto.dev | Cliente@2026 | cliente |
| cliente2@evoluto.dev | Cliente@2026 | cliente |

Recriar o banco: `npm run banco:gerar` (só se mudar `scripts/gerar-banco.js`) e importar o `banco.sql` de novo.

## Contrato da API (base `http://localhost:3000`)
Erros sempre em JSON: `{ "erro": "mensagem amigável", "campos": { "campo": "mensagem" } }` (`campos` só no 400 de validação).

| Método e rota | Auth | Corpo | Respostas |
|---|---|---|---|
| POST /auth/registro | — | `{nome, email, senha}` (senha 8+ com letra e número) | 201 `{token, usuario}`, 400, 409 |
| POST /auth/login | — | `{email, senha}` | 200 `{token, usuario}`, 400, 401 |
| GET /auth/eu | 🔒 | — | 200 `usuario`, 401 |
| GET /segmentos | — | — | 200 `[{id, slug, nome, icone, chamada, descricao, beneficios[], totalProdutos}]` |
| GET /produtos?busca=&segmento=&ordenarPor=&ordem= | — | — | 200 `[resumo]` |
| GET /produtos/:id | — | — | 200 `detalhe`, 400, 404 |
| POST /produtos | 🔒 admin | `produto` | 201 `detalhe`, 400, 401, 403 |
| PUT /produtos/:id | 🔒 admin | `produto` | 200 `detalhe`, 400, 401, 403, 404 |
| DELETE /produtos/:id | 🔒 admin | — | 204, 401, 403, 404 |
| GET /produtos/:id/avaliacoes | — | — | 200 `{mediaNota, total, avaliacoes[]}`, 404 |
| POST /produtos/:id/avaliacoes | 🔒 | `{nota, comentario}` | 201, 400, 401, 404, 409 |
| PUT /avaliacoes/:id | 🔒 autor | `{nota, comentario}` | 200, 400, 401, 403, 404 |
| DELETE /avaliacoes/:id | 🔒 autor ou admin | — | 204, 401, 403, 404 |
| GET /status | — | — | 200 `{ok: true}` |

- `usuario` = `{id, nome, email, papel: "admin"|"cliente"}`
- `ordenarPor` ∈ `titulo | nota | avaliacoes | recentes | preco | etapa` (padrão `titulo`); `ordem` ∈ `asc | desc`.
- `segmento` aceita slug (`casa-inteligente`) ou id.
- `resumo` = `{id, slug, titulo, resumo, etapa, faixaPreco, imagem:{url, alt, credito:{autor,url}|null}, tipoAnalise, segmento:{id, slug, nome, icone}, mediaNota|null, totalAvaliacoes, criadoEm, atualizadoEm}`
- `detalhe` = `resumo` + `{veredito, beneficio, paraQuem[], naoParaQuem[], pros[], contras[], comoEscolher[], exemplos[], evidencias[{texto,fonte,url}], lojas[{nome,url,afiliado}], avisoSaude, criadoPor:{id,nome}}`
- `produto` (corpo de POST/PUT, PUT substitui tudo): obrigatórios `titulo` (3–120), `segmentoId`, `etapa` (1–3), `resumo` (10–300), `faixaPreco` (1–3), `veredito` (10+). Opcionais: `imagemUrl` (http(s) ou `img/...`) + `imagemAlt` (obrigatório se houver imagem), `imagemCredito:{autor,url}`, `tipoAnalise` (`pesquisa|testado`), `beneficio`, `avisoSaude`, listas de textos `paraQuem naoParaQuem pros contras comoEscolher exemplos`, `evidencias[{texto,fonte,url}]`, `lojas[{nome,url,afiliado}]`.
- Imagens do seed são caminhos relativos ao frontend (`img/produtos/x.webp`).

## Frontend (vanilla JS + Bootstrap 5.3, ES modules)
Reaproveita a identidade visual da 1ª versão (cores, fontes Schibsted Grotesk + Literata, símbolo SVG, `ui.js` com `el()`).
Arquivos: `frontend/index.html`, `css/style.css`, `js/config.js` (URL da API), `js/api.js` (fetch + token + erros),
`js/sessao.js` (token no localStorage, usuário atual), `js/estado.js` (funções puras), `js/ui.js` (componentes), `js/app.js` (eventos).

Requisitos de tela (mapeados aos critérios):
1. **Navbar (F2):** botão "Entrar" (visitante) ou nome + e-mail + papel + "Sair" (logado). Botão "Novo produto" só para admin. Elementos com `[data-requer="login"]`/`[data-requer="admin"]` ficam ocultos (`hidden`) conforme a sessão.
2. **Modal de login/cadastro (F2):** abas Entrar/Criar conta, `label` em todos os campos, validação antes do envio, erro da API no próprio modal.
3. **Segmentos (funil):** cards dos 6 segmentos (ícone, nome, chamada, nº de produtos). Clicar seleciona o segmento: aparece um banner com chamada, descrição e benefícios, e o catálogo mostra o **kit em etapas** (Comece aqui → Evolua → Avançado). "Todos os segmentos" volta à grade normal.
4. **Catálogo (F3/F5):** `GET /produtos` com `busca`, `segmento`, `ordenarPor`, `ordem` na query string (debounce na busca). Esqueleto de carregamento, mensagem de vazio com "Limpar busca", erro com "Tentar novamente". Card: imagem, segmento, etapa, faixa de preço, estrelas + média + total, "Ver análise", e para admin "Editar" e "Excluir".
5. **Modal de detalhe:** `GET /produtos/:id` + `GET /produtos/:id/avaliacoes`. Mostra a análise completa e a seção **Avaliações**: média, lista e, se logado, formulário (nota em estrelas acessíveis com radio + comentário). Se já avaliou, o formulário vira edição + botão excluir. Visitante vê "Entre para avaliar".
6. **Modal de produto (F4, admin):** o MESMO formulário para criar e editar. Listas em `textarea` (um item por linha). Lojas: "Nome | URL" por linha. Evidências: "Texto | Fonte | URL" por linha. Validação no cliente (`required`, `minlength`, `was-validated`) antes do envio; erros por campo da API (`campos`) mostrados em `invalid-feedback`.
7. **Excluir (F4):** modal de confirmação ("Excluir X? Isso também apaga as avaliações.") antes do DELETE. Depois de criar/editar/excluir, recarregar a lista **sem recarregar a página** + toast de sucesso.
8. **Erros (F6):** toast do Bootstrap para 400/404/500/rede com a mensagem `erro` da API. **401** → limpa a sessão, toast "Sua sessão expirou" e abre o modal de login. 403 → toast "Apenas administradores...".
9. **Acessibilidade (F7):** foco visível, `aria-live` para status, `alt` nas imagens, contraste AA, navegação por teclado nos modais, `prefers-reduced-motion`.

## Convenções
- Commits pequenos, mensagem em pt-BR no formato Conventional Commits (`feat(frontend): ...`), autor `Matheus Pinheiro de Camargo Silva <matheus.pinheiro@unemat.br>`.
- Nunca commitar `.env`, `node_modules/`, o PDF da disciplina ou chaves.
- Código comentado em pt-BR, funções pequenas (arrow functions), sem código morto.
- Toda simplificação por prazo/exigência acadêmica → linha `ACAD-xx` em `docs/REGISTRO-FASE-2.md` no mesmo commit.

## Entrega (últimos passos)
1. README final (nome, tema, tecnologias, banco, execução, endpoints, autenticação JWT, usuários de teste, testes).
2. Conferir o checklist da skill, de preferência clonando o repositório numa pasta nova.
3. `git checkout main && git merge fullstack && git push origin main --tags`.
4. Enviar `https://github.com/Matheus-PC-Silva/Evoluto` no SIGAA antes das 23h59.
