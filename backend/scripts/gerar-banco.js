// Gera o arquivo banco.sql (CREATE TABLE + INSERTs) a partir do catálogo original em JSON.
// Uso: npm run banco:gerar
//
// Por que um gerador? O catálogo da 1ª versão (24 produtos com análises completas) estava em JSON.
// Em vez de reescrever tudo à mão em SQL, este script converte os dados uma única vez.
// O professor NÃO precisa rodar este script: o banco.sql gerado já está versionado.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import bcrypt from 'bcryptjs';
import { escape } from 'mysql2';

const pasta = dirname(fileURLToPath(import.meta.url));
const dados = join(pasta, '..', 'db', 'dados');
const catalogo = JSON.parse(readFileSync(join(dados, 'itens.json'), 'utf8'));
const lerDetalhe = (slug) => JSON.parse(readFileSync(join(dados, 'detalhes', `${slug}.json`), 'utf8'));

// ---------- Segmentos: cada um funciona como um funil (problema → benefícios → kit em etapas) ----------
const SEGMENTOS = [
  {
    slug: 'casa-inteligente', nome: 'Casa inteligente', icone: 'house-gear',
    chamada: 'Sua casa obedece à sua voz e trabalha enquanto você está fora.',
    descricao: 'Luzes, tomadas e aparelhos que você controla pelo celular ou por voz, rotinas que ligam o ar-condicionado antes de você chegar e um robô que cuida do chão. Comece com um interruptor e evolua no seu ritmo.',
    beneficios: ['Controle por voz e pelo celular, de qualquer lugar', 'Rotinas automáticas: acordar, sair, chegar e dormir', 'Menos tarefas domésticas repetitivas'],
  },
  {
    slug: 'saude-inteligente', nome: 'Saúde inteligente', icone: 'heart-pulse',
    chamada: 'Dados do seu corpo e do seu sono, sem complicação.',
    descricao: 'Aparelhos que medem pressão, atividade, ritmo cardíaco e sono, e luzes que respeitam o relógio biológico. Eles não substituem o médico: geram um histórico que deixa a consulta muito melhor.',
    beneficios: ['Histórico confiável para levar à consulta', 'Sono mais regular com luz no tom certo', 'Lembretes de movimento ao longo do dia'],
  },
  {
    slug: 'seguranca-inteligente', nome: 'Segurança inteligente', icone: 'shield-lock',
    chamada: 'Proteja a casa e as suas contas com o celular na mão.',
    descricao: 'Câmeras que avisam quando há uma pessoa, sensores de porta, fechadura sem chave e as duas ferramentas que mais protegem a vida digital: gerenciador de senhas e chave de segurança.',
    beneficios: ['Alertas no celular só quando importa', 'Entrada sem chave e com registro de acessos', 'Contas protegidas contra vazamento de senhas'],
  },
  {
    slug: 'cozinha-inteligente', nome: 'Cozinha inteligente', icone: 'cup-hot',
    chamada: 'Comida de verdade em casa, com menos tempo no fogão.',
    descricao: 'Eletrodomésticos que fazem o trabalho pesado sozinhos: programe, saia e volte com a refeição pronta. Menos óleo, menos louça e menos delivery.',
    beneficios: ['Refeições prontas sem vigiar o fogão', 'Menos gasto com delivery', 'Água filtrada sem comprar galão'],
  },
  {
    slug: 'sustentabilidade-inteligente', nome: 'Sustentabilidade inteligente', icone: 'lightning-charge',
    chamada: 'Gaste menos energia sem abrir mão do conforto.',
    descricao: 'Medir é o primeiro passo para economizar: tomadas que mostram o consumo de cada aparelho, ar-condicionado inverter e energia de reserva para quando a rede falhar.',
    beneficios: ['Descubra quais aparelhos pesam na conta', 'Conforto térmico com menos consumo', 'Energia de reserva para quedas de luz'],
  },
  {
    slug: 'trabalho-inteligente', nome: 'Trabalho inteligente', icone: 'laptop',
    chamada: 'Mais foco e menos dor no fim do expediente.',
    descricao: 'Ergonomia e conexão para quem trabalha ou estuda em casa: monitor na altura certa, silêncio quando precisa concentrar, Wi-Fi que chega em todos os cômodos e a opção de trabalhar em pé.',
    beneficios: ['Postura melhor e menos dor nas costas e no pescoço', 'Concentração com cancelamento de ruído', 'Videochamadas sem travar em qualquer cômodo'],
  },
];

// Produto → [segmento, etapa do funil]. Etapa 1 = Comece aqui, 2 = Evolua, 3 = Avançado.
const FUNIL = {
  'interruptor-inteligente': ['casa-inteligente', 1],
  'controle-ir-universal': ['casa-inteligente', 1],
  'assistente-voz': ['casa-inteligente', 2],
  'robo-aspirador-lidar': ['casa-inteligente', 3],
  'monitor-pressao-braco': ['saude-inteligente', 1],
  'lampadas-circadianas': ['saude-inteligente', 1],
  'pulseira-fitness': ['saude-inteligente', 2],
  'anel-inteligente': ['saude-inteligente', 3],
  'smartwatch-ecg': ['saude-inteligente', 3],
  'camera-wifi-ia': ['seguranca-inteligente', 1],
  'gerenciador-senhas': ['seguranca-inteligente', 1],
  'sensores-porta-janela': ['seguranca-inteligente', 2],
  'chave-seguranca-fido2': ['seguranca-inteligente', 2],
  'fechadura-digital': ['seguranca-inteligente', 3],
  airfryer: ['cozinha-inteligente', 1],
  'purificador-agua': ['cozinha-inteligente', 2],
  multicooker: ['cozinha-inteligente', 2],
  'tomada-inteligente': ['sustentabilidade-inteligente', 1],
  'ar-condicionado-inverter': ['sustentabilidade-inteligente', 3],
  'estacao-energia': ['sustentabilidade-inteligente', 3],
  'suporte-monitor': ['trabalho-inteligente', 1],
  'roteador-mesh': ['trabalho-inteligente', 2],
  'fone-cancelamento-ruido': ['trabalho-inteligente', 2],
  'mesa-regulavel': ['trabalho-inteligente', 3],
};

// ---------- Usuários de demonstração (ACAD-22: senhas públicas só para a correção) ----------
const USUARIOS = [
  { nome: 'Matheus Pinheiro de Camargo Silva', email: 'matheus.pinheiro@unemat.br', senha: 'Evoluto@2026', papel: 'admin' },
  { nome: 'Ivan Luiz Pedroso Pires', email: 'ivanpires@unemat.br', senha: 'Professor@2026', papel: 'admin' },
  { nome: 'Cliente Demonstração', email: 'cliente@evoluto.dev', senha: 'Cliente@2026', papel: 'cliente' },
  { nome: 'Outro Cliente Demonstração', email: 'cliente2@evoluto.dev', senha: 'Cliente@2026', papel: 'cliente' },
];

// ACAD-23: avaliações de exemplo, feitas pelos usuários de demonstração (não são opiniões reais).
const AVALIACOES = [
  ['interruptor-inteligente', 3, 5, '[Exemplo] Instalação simples e a rotina de apagar tudo ao sair funcionou de primeira.'],
  ['interruptor-inteligente', 4, 4, '[Exemplo] Bom custo-benefício. Precisa de fio neutro na caixa, confira antes.'],
  ['assistente-voz', 3, 4, '[Exemplo] Ótimo para centralizar a casa. Às vezes entende o comando errado.'],
  ['airfryer', 4, 5, '[Exemplo] Uso quase todo dia. Fácil de limpar.'],
  ['monitor-pressao-braco', 3, 5, '[Exemplo] O histórico ajudou na conversa com o médico.'],
  ['suporte-monitor', 4, 4, '[Exemplo] Melhorou a postura, mas a mesa precisa ser firme.'],
  ['camera-wifi-ia', 4, 3, '[Exemplo] Boa imagem, mas o app pede assinatura para guardar vídeos.'],
];

// ---------- Esquema ----------
const ESQUEMA = `-- =====================================================================
-- Evoluto: banco de dados da Avaliação Final (Desenvolvimento Web, UNEMAT)
-- Arquivo GERADO por backend/scripts/gerar-banco.js (npm run banco:gerar).
-- Compatível com MySQL 8+ e MariaDB 10.6+.
--
-- Como usar:  mysql -u root -p < banco.sql
-- ATENÇÃO: apaga e recria o banco "evoluto" do zero.
-- =====================================================================

SET NAMES utf8mb4;

DROP DATABASE IF EXISTS evoluto;
CREATE DATABASE evoluto CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE evoluto;

-- Usuários do site. papel: admin (gerencia o catálogo) ou cliente (navega e avalia).
-- A senha é guardada com hash bcrypt (nunca em texto puro).
CREATE TABLE usuarios (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  email       VARCHAR(160) NOT NULL UNIQUE,
  senha_hash  CHAR(60)     NOT NULL,
  papel       ENUM('admin', 'cliente') NOT NULL DEFAULT 'cliente',
  criado_em   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Segmentos do catálogo. Cada um é apresentado como um funil: chamada, descrição, benefícios e o kit.
CREATE TABLE segmentos (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(60)  NOT NULL UNIQUE,
  nome        VARCHAR(60)  NOT NULL,
  icone       VARCHAR(40)  NOT NULL,
  chamada     VARCHAR(200) NOT NULL,
  descricao   TEXT         NOT NULL,
  beneficios  TEXT         NOT NULL COMMENT 'lista em JSON',
  ordem       TINYINT UNSIGNED NOT NULL DEFAULT 0
);

-- Recurso principal: produtos recomendados.
-- usuario_id = administrador que cadastrou o produto (vem do token, nunca do corpo da requisição).
CREATE TABLE produtos (
  id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug                  VARCHAR(80)  NOT NULL UNIQUE,
  titulo                VARCHAR(120) NOT NULL,
  segmento_id           INT UNSIGNED NOT NULL,
  etapa                 TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1 = Comece aqui, 2 = Evolua, 3 = Avançado',
  resumo                VARCHAR(300) NOT NULL,
  faixa_preco           TINYINT UNSIGNED NOT NULL COMMENT '1 = até R$ 300, 2 = R$ 300 a 1.500, 3 = acima de R$ 1.500',
  imagem_url            VARCHAR(500) NULL,
  imagem_alt            VARCHAR(300) NULL,
  imagem_credito_autor  VARCHAR(120) NULL,
  imagem_credito_url    VARCHAR(500) NULL,
  tipo_analise          ENUM('pesquisa', 'testado') NOT NULL DEFAULT 'pesquisa',
  veredito              TEXT NOT NULL,
  beneficio             TEXT NULL,
  para_quem             TEXT NULL COMMENT 'lista em JSON',
  nao_para_quem         TEXT NULL COMMENT 'lista em JSON',
  pros                  TEXT NULL COMMENT 'lista em JSON',
  contras               TEXT NULL COMMENT 'lista em JSON',
  como_escolher         TEXT NULL COMMENT 'lista em JSON',
  exemplos              TEXT NULL COMMENT 'lista em JSON',
  evidencias            TEXT NULL COMMENT 'lista em JSON de {texto, fonte, url}',
  lojas                 TEXT NULL COMMENT 'lista em JSON de {nome, url, afiliado}',
  aviso_saude           TEXT NULL,
  usuario_id            INT UNSIGNED NOT NULL,
  criado_em             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_produtos_segmento FOREIGN KEY (segmento_id) REFERENCES segmentos (id),
  CONSTRAINT fk_produtos_usuario  FOREIGN KEY (usuario_id)  REFERENCES usuarios (id),
  CONSTRAINT ck_produtos_etapa    CHECK (etapa BETWEEN 1 AND 3),
  CONSTRAINT ck_produtos_faixa    CHECK (faixa_preco BETWEEN 1 AND 3),
  INDEX idx_produtos_titulo (titulo)
);

-- Avaliações (nota + testemunho) dos clientes. Uma por usuário por produto.
CREATE TABLE avaliacoes (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  produto_id     INT UNSIGNED NOT NULL,
  usuario_id     INT UNSIGNED NOT NULL,
  nota           TINYINT UNSIGNED NOT NULL,
  comentario     VARCHAR(1000) NOT NULL,
  criado_em      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_avaliacoes_produto FOREIGN KEY (produto_id) REFERENCES produtos (id) ON DELETE CASCADE,
  CONSTRAINT fk_avaliacoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT uq_avaliacao_por_usuario UNIQUE (produto_id, usuario_id),
  CONSTRAINT ck_avaliacoes_nota CHECK (nota BETWEEN 1 AND 5)
);
`;

// ---------- Dados ----------
const json = (valor) => escape(JSON.stringify(valor ?? []));
const linhas = [];

linhas.push('-- Usuários (senhas de demonstração no README; hash bcrypt com custo 10)');
USUARIOS.forEach((u, i) => {
  const hash = bcrypt.hashSync(u.senha, 10);
  linhas.push(`INSERT INTO usuarios (id, nome, email, senha_hash, papel) VALUES (${i + 1}, ${escape(u.nome)}, ${escape(u.email)}, ${escape(hash)}, ${escape(u.papel)});`);
});

linhas.push('', '-- Segmentos');
const idSegmento = {};
SEGMENTOS.forEach((s, i) => {
  idSegmento[s.slug] = i + 1;
  linhas.push(`INSERT INTO segmentos (id, slug, nome, icone, chamada, descricao, beneficios, ordem) VALUES (${i + 1}, ${escape(s.slug)}, ${escape(s.nome)}, ${escape(s.icone)}, ${escape(s.chamada)}, ${escape(s.descricao)}, ${json(s.beneficios)}, ${i + 1});`);
});

linhas.push('', '-- Produtos (cadastrados pelo admin de id 1)');
const idProduto = {};
catalogo.itens.forEach((item, i) => {
  const funil = FUNIL[item.id];
  if (!funil) throw new Error(`Produto sem segmento no FUNIL: ${item.id}`);
  const d = lerDetalhe(item.id);
  idProduto[item.id] = i + 1;
  // A imagem passa a ser servida pelo frontend: caminho relativo à pasta frontend/.
  const valores = [
    i + 1, escape(item.id), escape(item.titulo), idSegmento[funil[0]], funil[1], escape(item.resumo), item.faixaPreco,
    escape(item.imagem.src), escape(item.imagem.alt),
    escape(item.imagem.credito?.autor ?? null), escape(item.imagem.credito?.url ?? null),
    escape(d.tipoAnalise), escape(d.veredito), escape(d.beneficio ?? null),
    json(d.paraQuem), json(d.naoParaQuem), json(d.pros), json(d.contras), json(d.comoEscolher), json(d.exemplos),
    json(d.evidencias), json(d.lojas), escape(d.avisoSaude ?? null), 1,
  ];
  linhas.push(`INSERT INTO produtos (id, slug, titulo, segmento_id, etapa, resumo, faixa_preco, imagem_url, imagem_alt, imagem_credito_autor, imagem_credito_url, tipo_analise, veredito, beneficio, para_quem, nao_para_quem, pros, contras, como_escolher, exemplos, evidencias, lojas, aviso_saude, usuario_id) VALUES (${valores.join(', ')});`);
});

linhas.push('', '-- Avaliações de exemplo (usuários de demonstração)');
AVALIACOES.forEach(([slug, usuario, nota, comentario]) => {
  linhas.push(`INSERT INTO avaliacoes (produto_id, usuario_id, nota, comentario) VALUES (${idProduto[slug]}, ${usuario}, ${nota}, ${escape(comentario)});`);
});

const saida = join(pasta, '..', 'banco.sql');
writeFileSync(saida, `${ESQUEMA}\n${linhas.join('\n')}\n`, 'utf8');
console.log(`banco.sql gerado: ${USUARIOS.length} usuários, ${SEGMENTOS.length} segmentos, ${catalogo.itens.length} produtos, ${AVALIACOES.length} avaliações.`);
