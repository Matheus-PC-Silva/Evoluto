---
name: requisitos-avaliacao-final
description: Use when planning, building, testing, reviewing or delivering anything in the Evoluto full-stack project (UNEMAT Desenvolvimento Web, Avaliação Final - frontend + backend Node/Express/MySQL/JWT), or when a decision touches the API, the database, authentication, the frontend screens, the README, Git history or the SIGAA delivery.
---

# Requisitos da Avaliação Final — Aplicação Full-Stack Integrada

Fonte da verdade: `Avaliacao_Final_FullStack_Frontend_Backend.pdf` (UNEMAT, FACET-SNP-307, prof. Ivan Luiz Pedroso Pires).
O PDF **não** é versionado (material da disciplina). Esta skill é o resumo fiel dele.
**Precedência:** o PDF vence qualquer outra skill ou preferência de estilo.

- **Prazo:** 14/12/2026, 23h59, via SIGAA (o aluno envia o link do repositório).
- **Valor:** Frontend 10,0 + Backend 10,0. Trabalho **individual** (Matheus Pinheiro de Camargo Silva).
- **Autenticação escolhida:** Opção A, **JWT** (Aula 10). Não implementar Firebase.
- A versão anterior (site estático AJAX) está congelada na tag `entrega-avaliacao`.

## Situações que IMPEDEM a correção (nota zero)
1. Repositório inacessível (é público: ok) ou link ausente no SIGAA.
2. Projeto que não executa com `npm install` + `banco.sql` + `.env` a partir do `.env.example` + `npm run dev`, seguindo o README.
3. Nome do integrante ausente no README ou sem commits.
4. Entregue pronto sem histórico (um único commit com tudo). **Commits pequenos e frequentes, um por etapa.**

## Critérios — FRONTEND (10,0)
| # | Critério | Exigências verificáveis | Pts |
|---|---|---|---|
| F1 | Estrutura e layout | `header`, `nav`, `main`, `footer`; responsivo (celular e desktop); Bootstrap coerente; identidade visual | 1,5 |
| F2 | Login e sessão | formulário de login (JWT); mostra o usuário logado (nome/e-mail); botão sair; **o que exige login fica oculto para quem não está logado** | 1,5 |
| F3 | Listagem pela API | `fetch` + `async/await`; montagem no DOM (cards); estado "carregando"; mensagem de lista vazia | 2,0 |
| F4 | Cadastro, edição, exclusão | mesmo formulário (modal) para criar e editar; validação antes do envio; **confirmação antes de excluir**; lista atualiza **sem recarregar** | 2,0 |
| F5 | Busca e ordenação | campo de busca e controle de ordenação que usam a **query string da API** | 1,0 |
| F6 | Token e erros | `Authorization: Bearer <token>` nas rotas protegidas; 400/401/404/500 com mensagem amigável **na tela** (alerta/toast), não só no console; **401 leva de volta ao login** | 1,0 |
| F7 | Código e acessibilidade | funções (arrow functions), sem código morto ou repetido; `label` em cada campo; `alt`; contraste; foco visível | 1,0 |

Também contam: HTML semântico, Bootstrap, acessibilidade, `map`/`filter`/`sort` e eventos.

## Critérios — BACKEND (10,0) — já implementados e testados
| # | Critério | Onde está |
|---|---|---|
| B1 | server.js enxuto, `express.Router()`, `routes/ controllers/ db/ middlewares/`, ES Modules, `npm run dev` com nodemon | `backend/` |
| B2 | 2+ tabelas com FK para usuário, pool `mysql2/promise`, persistência, `banco.sql` versionado | `backend/banco.sql` (gerado por `scripts/gerar-banco.js`) |
| B3 | CRUD com verbos e status corretos (200, 201, 400, 404, 500), validação, try/catch nos controladores | `backend/controllers/` |
| B4 | Filtro e ordenação no SQL (`LIKE ?`, `ORDER BY` com lista fechada) | `controllers/produtos.js#listar` |
| B5 | `jwt.sign` com expiração; middleware nas rotas de escrita; 401 sem token/token inválido; registro vinculado ao usuário do token | `middlewares/auth.js`, `controllers/auth.js` |
| B6 | Consultas com `?`; segredos no `.env`; `.env.example` versionado; `.env` e `node_modules/` fora do Git; cors; senha com hash | `.gitignore`, `server.js` |

**Segredo no repositório zera o B6.** Nunca commitar `.env`. Antes de cada commit: `git status` e conferir.

## Regras técnicas
- Frontend: **HTML + CSS + JavaScript puro + Bootstrap 5** (sem React/Vue/Angular). ES modules. Renderização com `createElement`/`textContent` (nunca `innerHTML` com dados da API).
- Backend: Node + Express 5 + mysql2/promise + jsonwebtoken + bcryptjs + dotenv + cors (+ helmet, express-rate-limit).
- SQL sempre parametrizado com `?`. Ordenação só por lista fechada.
- O dono do registro vem de `req.usuario.id` (token), **nunca** do `req.body`.
- Middleware de auth: `return res.status(401)...` e `try/catch` em volta do `jwt.verify`.

## Checklist final (seção 8 do PDF)
- [ ] Clonar em pasta nova, seguir o README: banco criado, API no ar, frontend abrindo.
- [ ] Sem login: a lista aparece e um POST direto na API retorna 401.
- [ ] Logado (admin): criar, editar, buscar, ordenar e excluir um produto — tela atualiza sem recarregar.
- [ ] Ctrl+C no servidor, subir de novo: dados continuam lá.
- [ ] Formulário vazio: o frontend avisa e a API responde 400 com mensagem clara.
- [ ] Pesquisar no GitHub por `.env`, `key.json`, `node_modules`: nada no repositório.
- [ ] README com nome completo, tema, tecnologias, como criar o banco e executar, endpoints e autenticação (JWT).
- [ ] Link do repositório enviado no SIGAA até 14/12/2026, 23h59.

## Registro da Fase 2
Tudo o que existe só por exigência da avaliação ou simplificação de prazo entra em `docs/REGISTRO-FASE-2.md` (ID `ACAD-xx`) no mesmo commit, com comentário `ACAD-xx` no código.
