// Orquestra o site: sessão (login/logout), segmentos, catálogo (busca/ordenação pela API),
// detalhe com avaliações, CRUD de produtos para administradores e avisos de erro na tela.
import * as api from './api.js';
import {
  estaLogado, ehAdmin, usuarioAtual, salvarSessao, atualizarUsuario, limparSessao,
} from './sessao.js';
import {
  ORDENACOES, ORDENACAO_PADRAO, agruparPorEtapa, lerEstadoDaUrl, montarBusca, descreverResultado, descreverVazio,
  periodoDoDia, linhasParaLista, listaParaLinhas, linhasParaLojas, lojasParaLinhas,
  linhasParaEvidencias, evidenciasParaLinhas, validarProduto, validarAvaliacao, validarCadastro, validarLogin,
} from './estado.js';
import {
  el, criarCard, criarCardSegmento, criarBannerSegmento, criarSecaoEtapa, criarEsqueletos, criarAviso, criarOpcoes,
  criarCarregando, criarMetaDetalhe, criarConteudoDetalhe, criarEstrelas, criarItemAvaliacao, criarToast,
} from './ui.js';

const $ = (seletor) => document.querySelector(seletor);
const ESPERA_DIGITACAO = 300;

const estado = {
  segmentos: [],
  produtos: [],
  catalogoCarregado: false, // evita mostrar "vazio" antes da 1ª resposta da API
  busca: '',
  segmento: '',
  ordenacao: ORDENACAO_PADRAO,
  controleLista: null,
  controleDetalhe: null,
  produtoAberto: null, // produto exibido no modal de detalhe
  minhaAvaliacao: null,
  produtoEmEdicao: null, // null = criando
  depoisDoLogin: null, // ação pendente (ex.: reabrir o produto para avaliar)
};

// ---------- Elementos ----------
const campoBusca = $('#busca');
const campoSegmento = $('#filtro-segmento');
const campoOrdenacao = $('#ordenacao');
const grade = $('#grade');
const status = $('#status');
const avisoCatalogo = $('#aviso-catalogo');
const bannerSegmento = $('#banner-segmento');
const gradeSegmentos = $('#grade-segmentos');

const modais = {
  detalhe: bootstrap.Modal.getOrCreateInstance('#modal-detalhe'),
  login: bootstrap.Modal.getOrCreateInstance('#modal-login'),
  produto: bootstrap.Modal.getOrCreateInstance('#modal-produto'),
  confirmar: bootstrap.Modal.getOrCreateInstance('#modal-confirmar'),
};

// ---------- Avisos (toasts) e tratamento de erros ----------
const avisar = (opcoes) => {
  const toast = criarToast(opcoes);
  $('#toasts').append(toast);
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  bootstrap.Toast.getOrCreateInstance(toast, { delay: opcoes.tipo === 'erro' ? 8000 : 4000 }).show();
};

// Mostra na tela qualquer erro da API. O 401 de rota protegida é tratado pelo evento "evoluto:nao-autorizado".
const tratarErro = (erro, titulo = 'Algo deu errado.') => {
  if (erro?.tipo === 'cancelado') return;
  if (erro?.status === 401) return;
  console.error(erro);
  if (erro?.status === 403) {
    avisar({ tipo: 'aviso', titulo: 'Acesso negado.', mensagem: erro.message });
  } else {
    avisar({ tipo: 'erro', titulo, mensagem: erro?.message ?? 'Tente novamente.' });
  }
};

// Marca os campos inválidos de um formulário. "erros" = { nomeDoCampo: mensagem }.
const mostrarErrosCampos = (form, erros, prefixo = 'erro-') => {
  form.querySelectorAll('.is-invalid').forEach((campo) => campo.classList.remove('is-invalid'));
  form.querySelectorAll('.invalid-feedback').forEach((caixa) => { caixa.textContent = ''; });
  let primeiro = null;
  for (const [nome, mensagem] of Object.entries(erros)) {
    const campo = form.elements[nome];
    const caixa = form.querySelector(`#${prefixo}${nome}`);
    if (caixa) caixa.textContent = mensagem;
    const alvo = campo instanceof RadioNodeList ? campo[0] : campo;
    if (alvo) {
      if (!(campo instanceof RadioNodeList)) alvo.classList.add('is-invalid');
      primeiro ??= alvo;
    }
  }
  primeiro?.focus();
  return Object.keys(erros).length === 0;
};

// Erros por campo vindos da API: { titulo: "titulo deve ter..." } → mesma exibição da validação local.
const errosDaApi = (erro) => (erro?.status === 400 && erro.campos ? erro.campos : null);

// ---------- Sessão ----------
const atualizarInterfaceSessao = () => {
  const logado = estaLogado();
  const admin = ehAdmin();
  document.querySelectorAll('[data-requer]').forEach((elemento) => {
    const regra = elemento.dataset.requer;
    elemento.hidden = (regra === 'visitante' && logado) || (regra === 'login' && !logado) || (regra === 'admin' && !admin);
  });
  const usuario = usuarioAtual();
  if (usuario) {
    $('#usuario-nome').textContent = usuario.nome.split(' ')[0];
    $('#usuario-nome-completo').textContent = usuario.nome;
    $('#usuario-email').textContent = usuario.email;
    const papel = $('#usuario-papel');
    papel.textContent = usuario.papel === 'admin' ? 'Administrador' : 'Cliente';
    papel.className = `badge ${usuario.papel === 'admin' ? 'text-bg-warning' : 'text-bg-secondary'}`;
  }
};

const abrirLogin = (aba = 'entrar') => {
  $('#aviso-login').replaceChildren();
  bootstrap.Tab.getOrCreateInstance(aba === 'cadastrar' ? '#aba-cadastrar' : '#aba-entrar').show();
  if ($('#modal-detalhe').classList.contains('show')) {
    // Um modal por vez: fecha o detalhe e reabre depois do login.
    const id = estado.produtoAberto?.id;
    estado.depoisDoLogin = id ? () => abrirDetalhe(id) : null;
    $('#modal-detalhe').addEventListener('hidden.bs.modal', () => modais.login.show(), { once: true });
    modais.detalhe.hide();
  } else {
    modais.login.show();
  }
};

const concluirLogin = (resposta, mensagem) => {
  salvarSessao(resposta);
  modais.login.hide();
  avisar({ tipo: 'sucesso', titulo: mensagem, mensagem: resposta.usuario.papel === 'admin' ? 'Você está como administrador.' : '' });
  const pendente = estado.depoisDoLogin;
  estado.depoisDoLogin = null;
  if (pendente) $('#modal-login').addEventListener('hidden.bs.modal', pendente, { once: true });
};

$('#form-login').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const form = evento.currentTarget;
  const dados = { email: form.email.value.trim(), senha: form.senha.value };
  $('#aviso-login').replaceChildren();
  if (!mostrarErrosCampos(form, validarLogin(dados), 'erro-login-')) return;
  const botao = form.querySelector('[type="submit"]');
  botao.disabled = true;
  try {
    const resposta = await api.entrar(dados.email, dados.senha);
    form.reset();
    concluirLogin(resposta, `Olá, ${resposta.usuario.nome.split(' ')[0]}!`);
  } catch (erro) {
    $('#aviso-login').replaceChildren(criarAviso({ tipo: 'erro', titulo: 'Não foi possível entrar.', mensagem: erro.message }));
  } finally {
    botao.disabled = false;
  }
});

$('#form-cadastro').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const form = evento.currentTarget;
  const dados = { nome: form.nome.value.trim(), email: form.email.value.trim(), senha: form.senha.value };
  $('#aviso-login').replaceChildren();
  if (!mostrarErrosCampos(form, validarCadastro(dados), 'erro-cadastro-')) return;
  const botao = form.querySelector('[type="submit"]');
  botao.disabled = true;
  try {
    const resposta = await api.cadastrar(dados.nome, dados.email, dados.senha);
    form.reset();
    concluirLogin(resposta, `Conta criada. Bem-vindo, ${resposta.usuario.nome.split(' ')[0]}!`);
  } catch (erro) {
    const campos = errosDaApi(erro);
    if (campos) mostrarErrosCampos(form, campos, 'erro-cadastro-');
    $('#aviso-login').replaceChildren(criarAviso({ tipo: 'erro', titulo: 'Não foi possível criar a conta.', mensagem: erro.message }));
  } finally {
    botao.disabled = false;
  }
});

$('#botao-entrar').addEventListener('click', () => abrirLogin());
$('#botao-entrar-avaliar').addEventListener('click', () => abrirLogin());
$('#botao-sair').addEventListener('click', () => {
  limparSessao();
  avisar({ tipo: 'info', titulo: 'Você saiu da sua conta.' });
  $('#botao-entrar').focus();
});

// Qualquer 401 em rota protegida: sessão expirada ou token inválido → volta para o login.
window.addEventListener('evoluto:nao-autorizado', () => {
  limparSessao();
  avisar({ tipo: 'aviso', titulo: 'Sua sessão expirou.', mensagem: 'Entre novamente para continuar.' });
  modais.produto.hide();
  modais.confirmar.hide();
  abrirLogin();
});

// Quando a sessão muda: mostra/oculta o que exige login e redesenha o que depende do papel.
window.addEventListener('evoluto:sessao', () => {
  atualizarInterfaceSessao();
  if (estado.catalogoCarregado) renderizarCatalogo();
  if (estado.produtoAberto?.titulo && $('#modal-detalhe').classList.contains('show')) carregarAvaliacoes(estado.produtoAberto.id);
});

const restaurarSessao = async () => {
  atualizarInterfaceSessao();
  if (!estaLogado()) return;
  try {
    atualizarUsuario(await api.consultarUsuario()); // confere se o token ainda vale
  } catch (erro) {
    if (erro.status !== 401) console.warn('Não foi possível confirmar a sessão agora.', erro);
  }
};

// ---------- Confirmação antes de excluir ----------
const confirmar = ({ titulo = 'Confirmar exclusão', texto, botao = 'Excluir' }) => new Promise((resolver) => {
  $('#confirmar-titulo').textContent = titulo;
  $('#confirmar-texto').textContent = texto;
  const botaoConfirmar = $('#botao-confirmar');
  botaoConfirmar.textContent = botao;
  let confirmado = false;
  const aoConfirmar = () => { confirmado = true; modais.confirmar.hide(); };
  botaoConfirmar.addEventListener('click', aoConfirmar, { once: true });
  $('#modal-confirmar').addEventListener('hidden.bs.modal', () => {
    botaoConfirmar.removeEventListener('click', aoConfirmar);
    resolver(confirmado);
  }, { once: true });
  modais.confirmar.show();
});

// Confirmação dentro do próprio modal de detalhe (evita abrir um modal por cima de outro).
const confirmarNoLocal = (container, texto) => new Promise((resolver) => {
  const origem = document.activeElement; // o foco volta para quem pediu a confirmação
  const sim = el('button', { classe: 'btn btn-sm btn-danger', texto: 'Sim, excluir', atributos: { type: 'button' } });
  const nao = el('button', { classe: 'btn btn-sm btn-outline-secondary', texto: 'Cancelar', atributos: { type: 'button' } });
  const caixa = el('div', { classe: 'alert alert-warning mt-2', atributos: { role: 'alertdialog', 'aria-label': 'Confirmar exclusão' } }, [
    el('p', { classe: 'mb-2', texto }), el('div', { classe: 'd-flex gap-2' }, [sim, nao]),
  ]);
  const fechar = (resposta) => {
    caixa.remove();
    origem?.focus();
    resolver(resposta);
  };
  sim.addEventListener('click', () => fechar(true));
  nao.addEventListener('click', () => fechar(false));
  container.append(caixa);
  nao.focus();
});

// ---------- Segmentos ----------
const nomeDoSegmento = (slug) => estado.segmentos.find((s) => s.slug === slug)?.nome ?? '';

const renderizarSegmentos = () => {
  gradeSegmentos.replaceChildren(...estado.segmentos.map((s) => criarCardSegmento(s, s.slug === estado.segmento)));
  gradeSegmentos.setAttribute('aria-busy', 'false');
};

const carregarSegmentos = async () => {
  try {
    estado.segmentos = await api.listarSegmentos();
    $('#aviso-segmentos').replaceChildren();
    renderizarSegmentos();
    const opcoes = estado.segmentos.map((s) => ({ valor: s.slug, texto: s.nome }));
    campoSegmento.replaceChildren(...criarOpcoes(opcoes, { vazio: 'Todos os segmentos' }));
    campoSegmento.value = estado.segmento;
    $('#p-segmento').replaceChildren(...criarOpcoes(estado.segmentos.map((s) => ({ valor: s.id, texto: s.nome })), { vazio: 'Escolha…' }));
  } catch (erro) {
    gradeSegmentos.replaceChildren();
    $('#aviso-segmentos').replaceChildren(criarAviso({
      tipo: 'erro', titulo: 'Não foi possível carregar os segmentos.', mensagem: erro.message,
      acao: { texto: 'Tentar novamente', aoClicar: carregarSegmentos },
    }));
  }
};

gradeSegmentos.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-segmento]');
  if (!botao) return;
  const slug = botao.dataset.segmento === estado.segmento ? '' : botao.dataset.segmento; // clicar de novo desmarca
  campoSegmento.value = slug;
  aplicarFiltros();
  $('#catalogo').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

// ---------- Catálogo ----------
// Monta a tela com os produtos que vieram da API. Com um segmento escolhido, mostra o funil (kit em etapas).
function renderizarCatalogo() {
  const admin = ehAdmin();
  const filtro = { busca: estado.busca, segmentoNome: nomeDoSegmento(estado.segmento) };
  const segmento = estado.segmentos.find((s) => s.slug === estado.segmento);
  bannerSegmento.replaceChildren(...(segmento ? [criarBannerSegmento(segmento)] : []));

  if (estado.produtos.length === 0) {
    grade.replaceChildren();
    status.textContent = descreverVazio(filtro);
    avisoCatalogo.replaceChildren(criarAviso({
      tipo: 'vazio', titulo: descreverVazio(filtro), mensagem: 'Tente outro termo ou veja todos os segmentos.',
      acao: { texto: 'Limpar busca', aoClicar: limparFiltros },
    }));
    return;
  }

  avisoCatalogo.replaceChildren();
  status.textContent = descreverResultado(estado.produtos.length, filtro);
  if (segmento) {
    grade.replaceChildren(...agruparPorEtapa(estado.produtos).map((grupo) => criarSecaoEtapa(
      grupo, grupo.produtos.map((p) => criarCard(p, { admin, nivelTitulo: 'h4' })),
    )));
  } else {
    grade.replaceChildren(el('div', { classe: 'row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4' },
      estado.produtos.map((p) => criarCard(p, { admin }))));
  }
}

async function carregarProdutos() {
  estado.controleLista?.abort(); // cancela uma busca anterior que ainda não respondeu
  const controle = new AbortController();
  estado.controleLista = controle;

  grade.setAttribute('aria-busy', 'true');
  grade.replaceChildren(el('div', { classe: 'row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-4 g-4' }, criarEsqueletos(4)));
  avisoCatalogo.replaceChildren();
  status.textContent = 'Carregando produtos…';
  try {
    const { ordenarPor, ordem } = ORDENACOES[estado.ordenacao];
    estado.produtos = await api.listarProdutos({ busca: estado.busca, segmento: estado.segmento, ordenarPor, ordem }, controle.signal);
    estado.catalogoCarregado = true;
    renderizarCatalogo();
  } catch (erro) {
    if (erro.tipo === 'cancelado') return;
    grade.replaceChildren();
    status.textContent = '';
    avisoCatalogo.replaceChildren(criarAviso({
      tipo: 'erro', titulo: 'Não foi possível carregar o catálogo.', mensagem: erro.message,
      acao: { texto: 'Tentar novamente', aoClicar: carregarProdutos },
    }));
  } finally {
    if (estado.controleLista === controle) grade.setAttribute('aria-busy', 'false');
  }
}

// Lê os campos, guarda na URL (link compartilhável) e pede a lista filtrada à API.
function aplicarFiltros() {
  estado.busca = campoBusca.value.trim();
  estado.segmento = campoSegmento.value;
  estado.ordenacao = campoOrdenacao.value;
  history.replaceState(history.state, '', `${location.pathname}${montarBusca(location.search, estado)}${location.hash}`);
  renderizarSegmentos();
  carregarProdutos();
}

function limparFiltros() {
  campoBusca.value = '';
  campoSegmento.value = '';
  campoOrdenacao.value = ORDENACAO_PADRAO;
  aplicarFiltros();
  campoBusca.focus();
}

let temporizador;
campoBusca.addEventListener('input', () => {
  clearTimeout(temporizador);
  temporizador = setTimeout(aplicarFiltros, ESPERA_DIGITACAO);
});
campoSegmento.addEventListener('change', aplicarFiltros);
campoOrdenacao.addEventListener('change', aplicarFiltros);
$('#limpar').addEventListener('click', limparFiltros);
$('#form-busca').addEventListener('submit', (evento) => {
  evento.preventDefault(); // busca sem recarregar a página
  clearTimeout(temporizador);
  aplicarFiltros();
});

grade.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao]');
  if (!botao) return;
  const id = Number(botao.dataset.id);
  if (botao.dataset.acao === 'ver') abrirDetalhe(id);
  if (botao.dataset.acao === 'editar') abrirFormularioProduto(id);
  if (botao.dataset.acao === 'excluir') excluirProduto(id);
});

// ---------- Detalhe do produto ----------
async function abrirDetalhe(id) {
  estado.controleDetalhe?.abort();
  const controle = new AbortController();
  estado.controleDetalhe = controle;
  estado.produtoAberto = { id };
  history.replaceState(history.state, '', `${location.pathname}${location.search}#produto-${id}`);

  $('#detalhe-titulo').textContent = 'Carregando…';
  $('#detalhe-meta').replaceChildren();
  $('#detalhe-corpo').replaceChildren(criarCarregando('Carregando análise…'));
  $('#detalhe-avaliacoes').hidden = true;
  modais.detalhe.show();

  try {
    const produto = await api.buscarProduto(id, controle.signal);
    estado.produtoAberto = produto;
    $('#detalhe-titulo').textContent = produto.titulo;
    $('#detalhe-meta').replaceChildren(criarMetaDetalhe(produto));
    $('#detalhe-corpo').replaceChildren(criarConteudoDetalhe(produto));
    $('#detalhe-avaliacoes').hidden = false;
    carregarAvaliacoes(id);
  } catch (erro) {
    if (erro.tipo === 'cancelado') return;
    $('#detalhe-titulo').textContent = erro.status === 404 ? 'Produto não encontrado' : 'Erro ao carregar';
    $('#detalhe-corpo').replaceChildren(criarAviso({
      tipo: 'erro',
      titulo: erro.status === 404 ? 'Produto não encontrado.' : 'Não foi possível carregar a análise.',
      mensagem: erro.status === 404 ? 'O link pode estar errado ou o produto saiu do catálogo.' : erro.message,
      acao: erro.status === 404
        ? { texto: 'Voltar ao catálogo', aoClicar: () => modais.detalhe.hide() }
        : { texto: 'Tentar novamente', aoClicar: () => abrirDetalhe(id) },
    }));
  }
}

$('#modal-detalhe').addEventListener('hidden.bs.modal', () => {
  estado.controleDetalhe?.abort();
  if (location.hash.startsWith('#produto-')) history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  // Devolve o foco ao botão "Ver análise" do produto, se ele ainda estiver na tela.
  grade.querySelector(`[data-acao="ver"][data-id="${estado.produtoAberto?.id}"]`)?.focus();
});

// ---------- Avaliações ----------
const formAvaliacao = $('#form-avaliacao');

const preencherFormAvaliacao = (avaliacao) => {
  formAvaliacao.reset();
  mostrarErrosCampos(formAvaliacao, {});
  if (avaliacao) {
    formAvaliacao.querySelector(`#nota-${avaliacao.nota}`).checked = true;
    formAvaliacao.comentario.value = avaliacao.comentario;
  }
  $('#botao-salvar-avaliacao').textContent = avaliacao ? 'Atualizar minha avaliação' : 'Publicar avaliação';
  $('#botao-excluir-avaliacao').hidden = !avaliacao;
};

async function carregarAvaliacoes(produtoId) {
  const lista = $('#lista-avaliacoes');
  lista.replaceChildren(el('li', {}, [criarCarregando('Carregando avaliações…')]));
  try {
    const dados = await api.listarAvaliacoes(produtoId, estado.controleDetalhe?.signal);
    const usuario = usuarioAtual();
    estado.minhaAvaliacao = dados.avaliacoes.find((a) => a.usuario.id === usuario?.id) ?? null;

    $('#avaliacoes-resumo').replaceChildren(dados.total
      ? el('p', { classe: 'mb-3' }, [criarEstrelas(dados.mediaNota, dados.total)])
      : el('p', { classe: 'mb-3 text-body-secondary', texto: 'Ninguém avaliou este produto ainda. Seja o primeiro!' }));
    lista.replaceChildren(...dados.avaliacoes.map((a) => criarItemAvaliacao(a, {
      podeExcluir: ehAdmin() && a.usuario.id !== usuario?.id, // moderação pelo admin
    })));
    preencherFormAvaliacao(estado.minhaAvaliacao);
  } catch (erro) {
    if (erro.tipo === 'cancelado') return;
    lista.replaceChildren(el('li', {}, [criarAviso({
      tipo: 'erro', titulo: 'Não foi possível carregar as avaliações.', mensagem: erro.message,
      acao: { texto: 'Tentar novamente', aoClicar: () => carregarAvaliacoes(produtoId) },
    })]));
  }
}

// Depois de mudar uma avaliação, atualiza o modal e a média nos cards (sem recarregar a página).
const recarregarDepoisDeAvaliar = () => {
  carregarAvaliacoes(estado.produtoAberto.id);
  carregarProdutos();
};

formAvaliacao.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = {
    nota: Number(formAvaliacao.querySelector('[name="nota"]:checked')?.value ?? 0),
    comentario: formAvaliacao.comentario.value.trim(),
  };
  if (!mostrarErrosCampos(formAvaliacao, validarAvaliacao(dados))) return;
  const botao = $('#botao-salvar-avaliacao');
  botao.disabled = true;
  try {
    if (estado.minhaAvaliacao) {
      await api.atualizarAvaliacao(estado.minhaAvaliacao.id, dados);
      avisar({ tipo: 'sucesso', titulo: 'Avaliação atualizada.' });
    } else {
      await api.criarAvaliacao(estado.produtoAberto.id, dados);
      avisar({ tipo: 'sucesso', titulo: 'Obrigado pela sua avaliação!' });
    }
    recarregarDepoisDeAvaliar();
  } catch (erro) {
    const campos = errosDaApi(erro);
    if (campos) mostrarErrosCampos(formAvaliacao, campos);
    tratarErro(erro, 'Não foi possível salvar a avaliação.');
    if (erro.status === 409) carregarAvaliacoes(estado.produtoAberto.id);
  } finally {
    botao.disabled = false;
  }
});

$('#botao-excluir-avaliacao').addEventListener('click', async () => {
  if (!estado.minhaAvaliacao) return;
  if (!(await confirmarNoLocal(formAvaliacao, 'Excluir a sua avaliação deste produto?'))) return;
  try {
    await api.excluirAvaliacao(estado.minhaAvaliacao.id);
    avisar({ tipo: 'sucesso', titulo: 'Sua avaliação foi excluída.' });
    formAvaliacao.comentario.focus(); // o botão excluir some: o foco vai para o formulário
    recarregarDepoisDeAvaliar();
  } catch (erro) {
    tratarErro(erro, 'Não foi possível excluir a avaliação.');
  }
});

$('#lista-avaliacoes').addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-acao="moderar"]');
  if (!botao) return;
  if (!(await confirmarNoLocal(botao.closest('li'), 'Remover esta avaliação do site?'))) return;
  try {
    await api.excluirAvaliacao(Number(botao.dataset.id));
    avisar({ tipo: 'sucesso', titulo: 'Avaliação removida.' });
    $('#lista-avaliacoes').focus(); // o item removido some: o foco vai para a lista
    recarregarDepoisDeAvaliar();
  } catch (erro) {
    tratarErro(erro, 'Não foi possível remover a avaliação.');
  }
});

// ---------- Cadastro e edição de produtos (admin) ----------
const formProduto = $('#form-produto');

const preencherFormProduto = (produto) => {
  formProduto.reset();
  mostrarErrosCampos(formProduto, {});
  $('#aviso-produto').replaceChildren();
  if (!produto) return;
  const f = formProduto.elements;
  f.titulo.value = produto.titulo;
  f.segmentoId.value = produto.segmento.id;
  f.etapa.value = produto.etapa;
  f.faixaPreco.value = produto.faixaPreco;
  f.tipoAnalise.value = produto.tipoAnalise;
  f.resumo.value = produto.resumo;
  f.veredito.value = produto.veredito;
  f.imagemUrl.value = produto.imagem?.url ?? '';
  f.imagemAlt.value = produto.imagem?.alt ?? '';
  f.beneficio.value = produto.beneficio ?? '';
  ['paraQuem', 'naoParaQuem', 'pros', 'contras', 'comoEscolher', 'exemplos'].forEach((campo) => { f[campo].value = listaParaLinhas(produto[campo]); });
  f.lojas.value = lojasParaLinhas(produto.lojas);
  f.evidencias.value = evidenciasParaLinhas(produto.evidencias);
  f.avisoSaude.value = produto.avisoSaude ?? '';
};

// Lê o formulário e monta o objeto no formato que a API espera.
const lerFormProduto = () => {
  const f = formProduto.elements;
  const imagemUrl = f.imagemUrl.value.trim();
  const original = estado.produtoEmEdicao;
  return {
    titulo: f.titulo.value.trim(),
    segmentoId: Number(f.segmentoId.value) || null,
    etapa: Number(f.etapa.value) || null,
    faixaPreco: Number(f.faixaPreco.value) || null,
    tipoAnalise: f.tipoAnalise.value,
    resumo: f.resumo.value.trim(),
    veredito: f.veredito.value.trim(),
    imagemUrl,
    imagemAlt: f.imagemAlt.value.trim(),
    // Mantém o crédito da foto só se a imagem não mudou.
    imagemCredito: original?.imagem?.url === imagemUrl ? original.imagem.credito : null,
    beneficio: f.beneficio.value.trim(),
    paraQuem: linhasParaLista(f.paraQuem.value),
    naoParaQuem: linhasParaLista(f.naoParaQuem.value),
    pros: linhasParaLista(f.pros.value),
    contras: linhasParaLista(f.contras.value),
    comoEscolher: linhasParaLista(f.comoEscolher.value),
    exemplos: linhasParaLista(f.exemplos.value),
    lojas: linhasParaLojas(f.lojas.value),
    evidencias: linhasParaEvidencias(f.evidencias.value),
    avisoSaude: f.avisoSaude.value.trim(),
  };
};

async function abrirFormularioProduto(id = null) {
  estado.produtoEmEdicao = null;
  $('#produto-titulo').textContent = id ? 'Editar produto' : 'Novo produto';
  preencherFormProduto(null);
  if (id) {
    // A edição precisa da análise completa: busca o produto na API antes de preencher.
    try {
      estado.produtoEmEdicao = await api.buscarProduto(id);
      $('#produto-titulo').textContent = `Editar: ${estado.produtoEmEdicao.titulo}`;
      preencherFormProduto(estado.produtoEmEdicao);
    } catch (erro) {
      tratarErro(erro, 'Não foi possível abrir o produto para edição.');
      if (erro.status === 404) carregarProdutos();
      return;
    }
  }
  modais.produto.show();
}

$('#modal-produto').addEventListener('shown.bs.modal', () => formProduto.elements.titulo.focus());
$('#botao-novo-produto').addEventListener('click', () => abrirFormularioProduto());

formProduto.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const produto = lerFormProduto();
  $('#aviso-produto').replaceChildren();
  if (!mostrarErrosCampos(formProduto, validarProduto(produto))) {
    $('#aviso-produto').replaceChildren(criarAviso({ tipo: 'erro', titulo: 'Confira os campos destacados.' }));
    return;
  }
  const botao = $('#botao-salvar-produto');
  botao.disabled = true;
  try {
    const editando = estado.produtoEmEdicao;
    const salvo = editando ? await api.atualizarProduto(editando.id, produto) : await api.criarProduto(produto);
    modais.produto.hide();
    avisar({ tipo: 'sucesso', titulo: editando ? 'Produto atualizado.' : 'Produto cadastrado.', mensagem: salvo.titulo });
    carregarProdutos();
    carregarSegmentos(); // atualiza a contagem de produtos por segmento
  } catch (erro) {
    const campos = errosDaApi(erro);
    if (campos) mostrarErrosCampos(formProduto, campos);
    if (erro.status !== 401) {
      $('#aviso-produto').replaceChildren(criarAviso({ tipo: 'erro', titulo: 'Não foi possível salvar.', mensagem: erro.message }));
    }
    tratarErro(erro, 'Não foi possível salvar o produto.');
  } finally {
    botao.disabled = false;
  }
});

async function excluirProduto(id) {
  const produto = estado.produtos.find((p) => p.id === id);
  const confirmado = await confirmar({
    titulo: 'Excluir produto',
    texto: `Excluir “${produto?.titulo ?? 'este produto'}”? As avaliações dele também serão apagadas. Esta ação não pode ser desfeita.`,
  });
  if (!confirmado) return;
  try {
    await api.excluirProduto(id);
    avisar({ tipo: 'sucesso', titulo: 'Produto excluído.', mensagem: produto?.titulo ?? '' });
    carregarProdutos();
    carregarSegmentos();
    campoBusca.focus();
  } catch (erro) {
    tratarErro(erro, 'Não foi possível excluir o produto.');
    if (erro.status === 404) carregarProdutos();
  }
}

// ---------- Início ----------
const iniciar = async () => {
  $('.hero').dataset.periodo = periodoDoDia(new Date().getHours());
  campoOrdenacao.replaceChildren(...criarOpcoes(Object.entries(ORDENACOES).map(([valor, o]) => ({ valor, texto: o.rotulo }))));

  const daUrl = lerEstadoDaUrl(location.search, location.hash);
  estado.busca = daUrl.busca;
  estado.segmento = daUrl.segmento;
  estado.ordenacao = daUrl.ordenacao;
  campoBusca.value = estado.busca;
  campoOrdenacao.value = estado.ordenacao;

  await restaurarSessao();
  await carregarSegmentos();
  await carregarProdutos();
  if (daUrl.produtoId) abrirDetalhe(daUrl.produtoId);
};

// No celular, o menu fecha depois de escolher um link.
const menu = $('#menu');
menu.addEventListener('click', (evento) => {
  if (evento.target.closest('.nav-link') && menu.classList.contains('show')) bootstrap.Collapse.getOrCreateInstance(menu).hide();
});

iniciar();
