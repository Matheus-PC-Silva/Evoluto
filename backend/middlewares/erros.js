// Tratamento final de erros: rota inexistente (404) e falhas inesperadas (400/500), sempre em JSON.

export const rotaNaoEncontrada = (req, res) => {
  res.status(404).json({ erro: `Rota não encontrada: ${req.method} ${req.originalUrl}` });
};

// O Express reconhece um middleware de erro pelos 4 parâmetros (erro, req, res, next).
// eslint-disable-next-line no-unused-vars
export const tratarErros = (erro, req, res, next) => {
  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'O corpo da requisição não é um JSON válido.' });
  }
  if (erro.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'O corpo da requisição é grande demais.' });
  }
  console.error('Erro não tratado:', erro);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
};
