// Middlewares de autenticação (opção A: JWT).
// Atenção ao "return" antes de cada res.status(...): sem ele o código seguiria até o next()
// e o Express tentaria responder duas vezes ("Cannot set headers after they are sent").
import jwt from 'jsonwebtoken';

// Exige um token válido no cabeçalho "Authorization: Bearer <token>".
export const exigirLogin = (req, res, next) => {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Token não informado. Faça login para continuar.' });
  }
  try {
    // jwt.verify não devolve false: ele LANÇA exceção se o token for inválido ou estiver expirado.
    req.usuario = jwt.verify(token, process.env.JWT_SECRET); // { id, nome, email, papel }
    return next();
  } catch {
    return res.status(401).json({ erro: 'Token inválido ou expirado. Faça login novamente.' });
  }
};

// Usar SEMPRE depois de exigirLogin: só administradores passam.
// 401 = não sei quem você é; 403 = sei quem você é, mas você não tem permissão.
export const exigirAdmin = (req, res, next) => {
  if (req.usuario?.papel !== 'admin') {
    return res.status(403).json({ erro: 'Apenas administradores podem fazer esta operação.' });
  }
  return next();
};
