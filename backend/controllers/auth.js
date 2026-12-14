// Autenticação (opção A: JWT). Senhas guardadas com hash bcrypt, nunca em texto puro.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db/mysql.js';
import { email as validarEmail, texto } from '../utils/validacao.js';

const CUSTO_BCRYPT = 10;

const publico = (u) => ({ id: u.id, nome: u.nome, email: u.email, papel: u.papel });

// O token leva só o necessário para identificar o usuário. Nunca coloque a senha no token.
const gerarToken = (usuario) => jwt.sign(
  publico(usuario),
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '2h' },
);

// POST /auth/registro: cadastro aberto de CLIENTES. Ninguém vira admin pela API.
export const registrar = async (req, res) => {
  try {
    const { nome, email, senha } = req.body ?? {};
    const campos = {};
    const erroNome = texto(nome, { min: 2, max: 100 });
    if (erroNome) campos.nome = `nome ${erroNome}`;
    const erroEmail = validarEmail(email);
    if (erroEmail) campos.email = `email ${erroEmail}`;
    if (typeof senha !== 'string' || senha.length < 8 || senha.length > 72 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
      campos.senha = 'senha deve ter de 8 a 72 caracteres, com letras e números';
    }
    if (Object.keys(campos).length) return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', campos });

    const emailNormalizado = email.trim().toLowerCase();
    const [existe] = await db.query('SELECT id FROM usuarios WHERE email = ?', [emailNormalizado]);
    if (existe.length) return res.status(409).json({ erro: 'Este e-mail já está cadastrado. Faça login.' });

    const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);
    const [resultado] = await db.query(
      'INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)',
      [nome.trim(), emailNormalizado, senhaHash, 'cliente'],
    );
    const usuario = { id: resultado.insertId, nome: nome.trim(), email: emailNormalizado, papel: 'cliente' };
    return res.status(201).json({ token: gerarToken(usuario), usuario });
  } catch (erro) {
    console.error('Erro no cadastro:', erro);
    return res.status(500).json({ erro: 'Erro interno ao criar a conta.' });
  }
};

// POST /auth/login: confere e-mail e senha no banco e devolve { token, usuario }.
export const login = async (req, res) => {
  try {
    const { email, senha } = req.body ?? {};
    if (typeof email !== 'string' || !email.trim() || typeof senha !== 'string' || !senha) {
      return res.status(400).json({ erro: 'Informe e-mail e senha.' });
    }
    const [linhas] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email.trim().toLowerCase()]);
    const usuario = linhas[0];
    // Mesma mensagem para e-mail inexistente e senha errada: não revela quais e-mails estão cadastrados.
    if (!usuario || !(await bcrypt.compare(senha, usuario.senha_hash))) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }
    return res.status(200).json({ token: gerarToken(usuario), usuario: publico(usuario) });
  } catch (erro) {
    console.error('Erro no login:', erro);
    return res.status(500).json({ erro: 'Erro interno ao fazer login.' });
  }
};

// GET /auth/eu: devolve o usuário do token (o frontend usa para restaurar a sessão ao abrir o site).
export const eu = async (req, res) => {
  try {
    const [linhas] = await db.query('SELECT id, nome, email, papel FROM usuarios WHERE id = ?', [req.usuario.id]);
    if (!linhas.length) return res.status(401).json({ erro: 'Usuário do token não existe mais. Faça login novamente.' });
    return res.status(200).json(publico(linhas[0]));
  } catch (erro) {
    console.error('Erro ao consultar usuário:', erro);
    return res.status(500).json({ erro: 'Erro interno ao consultar o usuário.' });
  }
};
