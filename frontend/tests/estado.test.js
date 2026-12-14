import {
  agruparPorEtapa, nomeEtapa, formatarFaixaPreco, formatarData, formatarNota, lerEstadoDaUrl, montarBusca,
  descreverResultado, descreverVazio, periodoDoDia, linhasParaLista, listaParaLinhas, linhasParaLojas, lojasParaLinhas,
  linhasParaEvidencias, validarProduto, validarAvaliacao, validarCadastro, validarLogin, ORDENACOES,
} from '../js/estado.js';

const { expect } = chai;

describe('T-01 funil e formatação', () => {
  it('agrupa por etapa na ordem 1 → 2 → 3 e omite etapas vazias', () => {
    const grupos = agruparPorEtapa([{ id: 1, etapa: 3 }, { id: 2, etapa: 1 }, { id: 3, etapa: 1 }]);
    expect(grupos.map((g) => g.numero)).to.deep.equal([1, 3]);
    expect(grupos[0].produtos.map((p) => p.id)).to.deep.equal([2, 3]);
    expect(nomeEtapa(1)).to.equal('Comece aqui');
  });
  it('faixa de preço com texto para leitores de tela', () => {
    expect(formatarFaixaPreco(3).simbolo).to.equal('$$$');
    expect(formatarFaixaPreco(2).texto).to.include('média');
    expect(formatarFaixaPreco(7)).to.equal(null);
  });
  it('datas e notas no formato brasileiro', () => {
    expect(formatarData('2026-12-14T15:00:00.000Z')).to.equal('14/12/2026');
    expect(formatarNota(4.5)).to.equal('4,5');
    expect(formatarNota(null)).to.equal(null);
  });
  it('período do dia', () => {
    expect(periodoDoDia(6)).to.equal('manha');
    expect(periodoDoDia(23)).to.equal('noite');
  });
});

describe('T-02 URL compartilhável', () => {
  it('lê busca, segmento, ordenação e produto', () => {
    const e = lerEstadoDaUrl('?q=robo&segmento=casa-inteligente&ordem=nota-desc', '#produto-12');
    expect(e).to.deep.equal({ busca: 'robo', segmento: 'casa-inteligente', ordenacao: 'nota-desc', produtoId: 12 });
  });
  it('ignora ordenação desconhecida e hash malformado', () => {
    const e = lerEstadoDaUrl('?ordem=DROP', '#produto-abc');
    expect(e.ordenacao).to.equal('titulo-asc');
    expect(e.produtoId).to.equal(null);
  });
  it('monta a busca preservando outros parâmetros e sem valores padrão', () => {
    expect(montarBusca('?x=1', { busca: ' luz ', segmento: '', ordenacao: 'titulo-asc' })).to.equal('?x=1&q=luz');
    expect(montarBusca('', { busca: '', segmento: '', ordenacao: 'titulo-asc' })).to.equal('');
  });
  it('toda ordenação usa um campo aceito pela API', () => {
    const aceitos = ['titulo', 'nota', 'avaliacoes', 'recentes', 'preco', 'etapa'];
    Object.values(ORDENACOES).forEach((o) => {
      expect(aceitos).to.include(o.ordenarPor);
      expect(['asc', 'desc']).to.include(o.ordem);
    });
  });
  it('mensagens de resultado e de lista vazia', () => {
    expect(descreverResultado(1, { busca: 'luz', segmentoNome: 'Casa inteligente' })).to.equal('1 produto em Casa inteligente para “luz”');
    expect(descreverVazio({})).to.equal('Nenhum produto encontrado.');
  });
});

describe('T-03 formulário de produto', () => {
  it('textarea ↔ lista, descartando linhas vazias', () => {
    expect(linhasParaLista(' a \n\n b ')).to.deep.equal(['a', 'b']);
    expect(listaParaLinhas(['a', 'b'])).to.equal('a\nb');
  });
  it('lojas "Nome | URL" e evidências "Texto | Fonte | URL"', () => {
    const lojas = linhasParaLojas('Amazon | https://a.com\nML|https://m.com');
    expect(lojas).to.deep.equal([{ nome: 'Amazon', url: 'https://a.com' }, { nome: 'ML', url: 'https://m.com' }]);
    expect(lojasParaLinhas(lojas)).to.equal('Amazon | https://a.com\nML | https://m.com');
    expect(linhasParaEvidencias('T | F | https://f.org')).to.deep.equal([{ texto: 'T', fonte: 'F', url: 'https://f.org' }]);
  });
  const valido = {
    titulo: 'Produto', segmentoId: 1, etapa: 1, faixaPreco: 1, resumo: 'Um resumo válido.', veredito: 'Um veredito válido.',
    imagemUrl: '', imagemAlt: '', lojas: [], evidencias: [],
  };
  it('produto válido não tem erros', () => {
    expect(validarProduto(valido)).to.deep.equal({});
  });
  it('formulário vazio aponta todos os obrigatórios', () => {
    const erros = validarProduto({ ...valido, titulo: '', segmentoId: null, etapa: null, faixaPreco: null, resumo: '', veredito: '' });
    expect(Object.keys(erros)).to.have.members(['titulo', 'segmentoId', 'etapa', 'faixaPreco', 'resumo', 'veredito']);
  });
  it('imagem exige texto alternativo; loja exige URL http(s)', () => {
    const erros = validarProduto({ ...valido, imagemUrl: 'img/produtos/x.webp', lojas: [{ nome: 'X', url: 'javascript:alert(1)' }] });
    expect(erros).to.have.keys('imagemAlt', 'lojas');
  });
});

describe('T-04 login, cadastro e avaliação', () => {
  it('login exige e-mail e senha', () => {
    expect(validarLogin({ email: '', senha: '' })).to.have.keys('email', 'senha');
  });
  it('cadastro exige senha com letras e números', () => {
    expect(validarCadastro({ nome: 'Ana', email: 'ana@x.com', senha: 'abcdefgh' })).to.have.keys('senha');
    expect(validarCadastro({ nome: 'Ana', email: 'ana@x.com', senha: 'abcd1234' })).to.deep.equal({});
  });
  it('avaliação exige nota de 1 a 5 e comentário', () => {
    expect(validarAvaliacao({ nota: 0, comentario: '' })).to.have.keys('nota', 'comentario');
    expect(validarAvaliacao({ nota: 5, comentario: 'Ótimo' })).to.deep.equal({});
  });
});
