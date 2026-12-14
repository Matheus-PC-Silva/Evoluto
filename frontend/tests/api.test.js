import { requisicao, ErroApi } from '../js/api.js';
import { salvarSessao, limparSessao } from '../js/sessao.js';

const { expect } = chai;

// Substitui o fetch por um falso durante cada teste, para não depender da API rodando.
const comFetchFalso = async (resposta, teste) => {
  const original = window.fetch;
  const chamadas = [];
  window.fetch = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    if (resposta instanceof Error) throw resposta;
    return new Response(resposta.corpo === undefined ? null : JSON.stringify(resposta.corpo), { status: resposta.status });
  };
  try {
    await teste(chamadas);
  } finally {
    window.fetch = original;
  }
};

describe('T-06 comunicação com a API', () => {
  afterEach(() => limparSessao());

  it('envia Authorization: Bearer <token> só nas rotas protegidas', async () => {
    salvarSessao({ token: 'abc', usuario: { id: 1, nome: 'A', email: 'a@a', papel: 'admin' } });
    await comFetchFalso({ status: 200, corpo: [] }, async (chamadas) => {
      await requisicao('/produtos');
      await requisicao('/produtos', { metodo: 'POST', corpo: {}, autenticado: true });
      expect(chamadas[0].opcoes.headers.Authorization).to.equal(undefined);
      expect(chamadas[1].opcoes.headers.Authorization).to.equal('Bearer abc');
    });
  });

  it('400 vira ErroApi com a mensagem e os campos da API', async () => {
    await comFetchFalso({ status: 400, corpo: { erro: 'Dados inválidos.', campos: { titulo: 'obrigatório' } } }, async () => {
      try {
        await requisicao('/produtos', { metodo: 'POST', corpo: {} });
        expect.fail('deveria lançar');
      } catch (erro) {
        expect(erro).to.be.instanceOf(ErroApi);
        expect(erro.status).to.equal(400);
        expect(erro.message).to.equal('Dados inválidos.');
        expect(erro.campos).to.deep.equal({ titulo: 'obrigatório' });
      }
    });
  });

  it('401 em rota protegida dispara o evento que leva ao login', async () => {
    let disparou = false;
    const ouvir = () => { disparou = true; };
    window.addEventListener('evoluto:nao-autorizado', ouvir);
    await comFetchFalso({ status: 401, corpo: { erro: 'Token inválido' } }, async () => {
      await requisicao('/auth/eu', { autenticado: true }).catch(() => {});
    });
    window.removeEventListener('evoluto:nao-autorizado', ouvir);
    expect(disparou).to.equal(true);
  });

  it('falha de rede vira mensagem amigável; 204 devolve null', async () => {
    await comFetchFalso(new TypeError('Failed to fetch'), async () => {
      const erro = await requisicao('/produtos').catch((e) => e);
      expect(erro.tipo).to.equal('rede');
      expect(erro.message).to.include('npm run dev');
    });
    await comFetchFalso({ status: 204 }, async () => {
      expect(await requisicao('/produtos/1', { metodo: 'DELETE' })).to.equal(null);
    });
  });
});
