// Testes automatizados da API (node:test + supertest), cobrindo o checklist da seção 8 da avaliação.
// Pré-requisitos: banco criado com banco.sql e .env preenchido. Rodar com: npm test
// Os testes criam os próprios registros (e-mails @teste.evoluto) e apagam tudo no final.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test'; // não sobe o servidor na porta e desliga o limite de tentativas
const { default: app } = await import('../server.js');
const { default: db } = await import('../db/mysql.js');

const ADMIN = { email: 'matheus.pinheiro@unemat.br', senha: 'Evoluto@2026' };
const sufixo = Date.now();
const CLIENTE_A = { nome: 'Cliente Teste A', email: `a-${sufixo}@teste.evoluto`, senha: 'senhaTeste1' };
const CLIENTE_B = { nome: 'Cliente Teste B', email: `b-${sufixo}@teste.evoluto`, senha: 'senhaTeste2' };

const produtoValido = (extra = {}) => ({
  titulo: `Produto de teste ${sufixo}`,
  segmentoId: 1,
  etapa: 2,
  resumo: 'Resumo do produto criado pelos testes automatizados.',
  faixaPreco: 2,
  veredito: 'Veredito do produto de teste automatizado.',
  pros: ['Prático', '  ', 'Barato'],
  contras: ['Nenhum'],
  lojas: [{ nome: 'Loja Teste', url: 'https://exemplo.com/produto' }],
  ...extra,
});

let tokenAdmin;
let tokenA;
let tokenB;
let produtoId;
let avaliacaoId;

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

before(async () => {
  const resposta = await request(app).post('/auth/login').send(ADMIN);
  assert.equal(resposta.status, 200, 'o admin do banco.sql precisa existir (rode o banco.sql antes dos testes)');
  tokenAdmin = resposta.body.token;
});

after(async () => {
  await db.query('DELETE FROM produtos WHERE titulo LIKE ?', [`%${sufixo}%`]);
  await db.query('DELETE FROM usuarios WHERE email LIKE ?', ['%@teste.evoluto']);
  await db.end();
});

describe('Servidor', () => {
  test('GET /status responde 200', async () => {
    const r = await request(app).get('/status');
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, true);
  });

  test('rota inexistente responde 404 em JSON', async () => {
    const r = await request(app).get('/nao-existe');
    assert.equal(r.status, 404);
    assert.ok(r.body.erro);
  });

  test('JSON malformado responde 400 com mensagem clara', async () => {
    const r = await request(app).post('/auth/login').set('Content-Type', 'application/json').send('{"email":');
    assert.equal(r.status, 400);
    assert.match(r.body.erro, /JSON/);
  });
});

describe('Autenticação (JWT)', () => {
  test('login sem dados → 400', async () => {
    const r = await request(app).post('/auth/login').send({});
    assert.equal(r.status, 400);
  });

  test('login com senha errada → 401', async () => {
    const r = await request(app).post('/auth/login').send({ email: ADMIN.email, senha: 'errada123' });
    assert.equal(r.status, 401);
  });

  test('cadastro de cliente → 201 com token e papel cliente', async () => {
    const r = await request(app).post('/auth/registro').send({ ...CLIENTE_A, papel: 'admin' });
    assert.equal(r.status, 201);
    assert.ok(r.body.token);
    assert.equal(r.body.usuario.papel, 'cliente', 'ninguém pode virar admin pelo cadastro');
    tokenA = r.body.token;
    const rb = await request(app).post('/auth/registro').send(CLIENTE_B);
    tokenB = rb.body.token;
  });

  test('cadastro com e-mail repetido → 409', async () => {
    const r = await request(app).post('/auth/registro').send(CLIENTE_A);
    assert.equal(r.status, 409);
  });

  test('cadastro com senha fraca e e-mail inválido → 400 com campos', async () => {
    const r = await request(app).post('/auth/registro').send({ nome: 'X', email: 'nao-e-email', senha: '123' });
    assert.equal(r.status, 400);
    assert.ok(r.body.campos.email);
    assert.ok(r.body.campos.senha);
  });

  test('senha guardada com hash bcrypt, nunca em texto puro', async () => {
    const [linhas] = await db.query('SELECT senha_hash FROM usuarios WHERE email = ?', [CLIENTE_A.email]);
    assert.match(linhas[0].senha_hash, /^\$2[aby]\$10\$/);
    assert.notEqual(linhas[0].senha_hash, CLIENTE_A.senha);
  });

  test('GET /auth/eu com token → 200; sem token → 401', async () => {
    const r = await request(app).get('/auth/eu').set(bearer(tokenA));
    assert.equal(r.status, 200);
    assert.equal(r.body.email, CLIENTE_A.email);
    assert.equal((await request(app).get('/auth/eu')).status, 401);
  });
});

describe('Produtos: leitura pública, busca e ordenação no SQL', () => {
  test('GET /produtos sem login → 200 com a lista', async () => {
    const r = await request(app).get('/produtos');
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 24);
  });

  test('busca ignora acentos e filtra no banco', async () => {
    const r = await request(app).get('/produtos?busca=pressao');
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 1);
    assert.ok(r.body.every((p) => /press/i.test(`${p.titulo} ${p.resumo} ${p.segmento.nome}`)));
  });

  test('ordem desc é o inverso de asc', async () => {
    const asc = (await request(app).get('/produtos?ordem=asc')).body.map((p) => p.titulo);
    const desc = (await request(app).get('/produtos?ordem=desc')).body.map((p) => p.titulo);
    assert.equal(asc[0], desc[desc.length - 1]);
    assert.equal(asc[asc.length - 1], desc[0]);
  });

  test('filtro por segmento', async () => {
    const r = await request(app).get('/produtos?segmento=casa-inteligente');
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 1);
    assert.ok(r.body.every((p) => p.segmento.slug === 'casa-inteligente'));
  });

  test('tentativa de SQL Injection na busca e na ordem não quebra nem vaza dados', async () => {
    const r = await request(app).get(`/produtos?busca=${encodeURIComponent("' OR 1=1 -- ")}&ordem=${encodeURIComponent('asc; DROP TABLE produtos')}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.length, 0);
    assert.equal((await request(app).get('/produtos')).status, 200, 'a tabela continua existindo');
  });

  test('GET /produtos/:id → 200; inexistente → 404; id inválido → 400', async () => {
    const r = await request(app).get('/produtos/1');
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.body.pros));
    assert.equal((await request(app).get('/produtos/999999')).status, 404);
    assert.equal((await request(app).get('/produtos/abc')).status, 400);
  });
});

describe('Produtos: escrita protegida (somente admin)', () => {
  test('POST sem token → 401', async () => {
    const r = await request(app).post('/produtos').send(produtoValido());
    assert.equal(r.status, 401);
  });

  test('POST com token inválido → 401', async () => {
    const r = await request(app).post('/produtos').set(bearer('token.falso.123')).send(produtoValido());
    assert.equal(r.status, 401);
  });

  test('POST como cliente → 403', async () => {
    const r = await request(app).post('/produtos').set(bearer(tokenA)).send(produtoValido());
    assert.equal(r.status, 403);
  });

  test('POST com formulário vazio → 400 com mensagem por campo', async () => {
    const r = await request(app).post('/produtos').set(bearer(tokenAdmin)).send({});
    assert.equal(r.status, 400);
    assert.ok(r.body.campos.titulo);
    assert.ok(r.body.campos.segmentoId);
  });

  test('POST como admin → 201; o dono vem do token, não do corpo', async () => {
    const r = await request(app).post('/produtos').set(bearer(tokenAdmin)).send(produtoValido({ usuarioId: 999, usuario_id: 999 }));
    assert.equal(r.status, 201);
    assert.equal(r.body.criadoPor.id, 1);
    assert.deepEqual(r.body.pros, ['Prático', 'Barato'], 'itens vazios da lista são descartados');
    assert.match(r.body.slug, /^produto-de-teste-/);
    produtoId = r.body.id;
  });

  test('PUT como admin → 200; inexistente → 404; inválido → 400', async () => {
    const r = await request(app).put(`/produtos/${produtoId}`).set(bearer(tokenAdmin)).send(produtoValido({ etapa: 3, titulo: `Produto editado ${sufixo}` }));
    assert.equal(r.status, 200);
    assert.equal(r.body.etapa, 3);
    assert.equal(r.body.titulo, `Produto editado ${sufixo}`);
    assert.equal((await request(app).put('/produtos/999999').set(bearer(tokenAdmin)).send(produtoValido())).status, 404);
    assert.equal((await request(app).put(`/produtos/${produtoId}`).set(bearer(tokenAdmin)).send({ titulo: '' })).status, 400);
  });

  test('PUT e DELETE sem token → 401', async () => {
    assert.equal((await request(app).put(`/produtos/${produtoId}`).send(produtoValido())).status, 401);
    assert.equal((await request(app).delete(`/produtos/${produtoId}`)).status, 401);
  });
});

describe('Avaliações', () => {
  test('POST sem token → 401', async () => {
    const r = await request(app).post(`/produtos/${produtoId}/avaliacoes`).send({ nota: 5, comentario: 'Ótimo' });
    assert.equal(r.status, 401);
  });

  test('POST com nota inválida → 400', async () => {
    const r = await request(app).post(`/produtos/${produtoId}/avaliacoes`).set(bearer(tokenA)).send({ nota: 6, comentario: '' });
    assert.equal(r.status, 400);
    assert.ok(r.body.campos.nota);
    assert.ok(r.body.campos.comentario);
  });

  test('cliente logado avalia → 201; segunda avaliação do mesmo produto → 409', async () => {
    const r = await request(app).post(`/produtos/${produtoId}/avaliacoes`).set(bearer(tokenA)).send({ nota: 4, comentario: 'Muito bom' });
    assert.equal(r.status, 201);
    assert.equal(r.body.usuario.nome, CLIENTE_A.nome);
    avaliacaoId = r.body.id;
    const repetida = await request(app).post(`/produtos/${produtoId}/avaliacoes`).set(bearer(tokenA)).send({ nota: 5, comentario: 'De novo' });
    assert.equal(repetida.status, 409);
  });

  test('lista pública mostra média e total', async () => {
    const r = await request(app).get(`/produtos/${produtoId}/avaliacoes`);
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 1);
    assert.equal(r.body.mediaNota, 4);
  });

  test('outro cliente não edita nem exclui → 403', async () => {
    assert.equal((await request(app).put(`/avaliacoes/${avaliacaoId}`).set(bearer(tokenB)).send({ nota: 1, comentario: 'Hack' })).status, 403);
    assert.equal((await request(app).delete(`/avaliacoes/${avaliacaoId}`).set(bearer(tokenB))).status, 403);
  });

  test('autor edita → 200', async () => {
    const r = await request(app).put(`/avaliacoes/${avaliacaoId}`).set(bearer(tokenA)).send({ nota: 5, comentario: 'Mudei de ideia' });
    assert.equal(r.status, 200);
    assert.equal(r.body.nota, 5);
  });

  test('admin exclui (moderação) → 204; de novo → 404', async () => {
    assert.equal((await request(app).delete(`/avaliacoes/${avaliacaoId}`).set(bearer(tokenAdmin))).status, 204);
    assert.equal((await request(app).delete(`/avaliacoes/${avaliacaoId}`).set(bearer(tokenAdmin))).status, 404);
  });
});

describe('Exclusão de produto', () => {
  test('DELETE como admin → 204; depois GET → 404 e DELETE → 404', async () => {
    assert.equal((await request(app).delete(`/produtos/${produtoId}`).set(bearer(tokenAdmin))).status, 204);
    assert.equal((await request(app).get(`/produtos/${produtoId}`)).status, 404);
    assert.equal((await request(app).delete(`/produtos/${produtoId}`).set(bearer(tokenAdmin))).status, 404);
  });
});
