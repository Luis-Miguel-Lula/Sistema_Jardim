const $ = (id) => document.getElementById(id);

const formPlanta = $('formPlanta');
const formMov = $('formMovimentacao');
const mensagemPlanta = $('mensagemPlanta');
const mensagemMov = $('mensagemMov');
let plantasCache = [];

function mostrarMensagem(elemento, texto, erro = false) {
  elemento.textContent = texto;
  elemento.classList.toggle('erro', erro);
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.erro || `Erro HTTP ${response.status}`);
  return data;
}

$('foto').addEventListener('change', () => {
  const file = $('foto').files[0];
  const preview = $('previewFoto');
  if (!file) {
    preview.hidden = true;
    preview.removeAttribute('src');
    return;
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type) || file.size > 5 * 1024 * 1024) {
    mostrarMensagem(mensagemPlanta, 'Escolha JPG, PNG ou WEBP de até 5 MB.', true);
    $('foto').value = '';
    preview.hidden = true;
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

formPlanta.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('salvarPlanta');
  button.disabled = true;
  button.textContent = 'Salvando...';
  mostrarMensagem(mensagemPlanta, '');

  try {
    const result = await api('/api/plantas', {
      method: 'POST',
      body: new FormData(formPlanta)
    });
    mostrarMensagem(mensagemPlanta, result.mensagem);
    formPlanta.reset();
    $('previewFoto').hidden = true;
    $('previewFoto').removeAttribute('src');
    await atualizarTudo();
  } catch (error) {
    mostrarMensagem(mensagemPlanta, error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = 'Cadastrar planta';
  }
});

formMov.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = $('salvarMov');
  button.disabled = true;
  button.textContent = 'Registrando...';
  mostrarMensagem(mensagemMov, '');

  try {
    const body = Object.fromEntries(new FormData(formMov).entries());
    const result = await api('/api/movimentacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    mostrarMensagem(mensagemMov, result.mensagem);
    formMov.reset();
    await atualizarTudo();
  } catch (error) {
    mostrarMensagem(mensagemMov, error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = 'Registrar movimentação';
  }
});

async function carregarDashboard() {
  const data = await api('/api/dashboard');
  $('totalEntradas').textContent = data.entradas;
  $('totalSaidas').textContent = data.saidas;
  $('estoqueAtual').textContent = data.estoque;
  $('totalPlantas').textContent = data.totalPlantas;

  const total = data.entradas + data.saidas;
  const entradaPct = total ? (data.entradas / total) * 100 : 0;
  const saidaPct = total ? (data.saidas / total) * 100 : 0;
  $('barraEntradas').style.width = `${entradaPct}%`;
  $('barraSaidas').style.width = `${saidaPct}%`;
  $('resumoMovimentos').textContent = `${data.entradas} entradas / ${data.saidas} saídas`;
}

async function carregarPlantas() {
  const busca = $('buscaPlantas').value.trim();
  const plantas = await api(`/api/plantas?busca=${encodeURIComponent(busca)}`);
  plantasCache = plantas;

  const container = $('listaPlantas');
  container.replaceChildren();

  if (!plantas.length) {
    const p = document.createElement('p');
    p.className = 'vazio';
    p.textContent = 'Nenhuma planta encontrada.';
    container.appendChild(p);
  }

  plantas.forEach((planta) => {
    const card = document.createElement('article');
    card.className = 'planta-card';

    if (planta.foto_url) {
      const img = document.createElement('img');
      img.src = planta.foto_url;
      img.alt = `Foto de ${planta.especie}`;
      card.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'planta-info';

    const title = document.createElement('h3');
    title.textContent = planta.especie;

    const local = document.createElement('p');
    local.textContent = `Localização: ${planta.localizacao}`;

    const saldo = document.createElement('span');
    saldo.className = 'saldo';
    saldo.textContent = `Estoque: ${planta.estoque}`;

    const actions = document.createElement('div');
    actions.className = 'card-acoes';

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'botao-secundario';
    edit.textContent = 'Editar';
    edit.addEventListener('click', () => abrirEdicao(planta));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'botao-secundario';
    remove.textContent = 'Excluir';
    remove.addEventListener('click', async () => {
      const confirmado = confirm(`Deseja excluir o cadastro de ${planta.especie}? Cadastros com movimentações não podem ser excluídos.`);
      if (!confirmado) return;
      try {
        const result = await api(`/api/plantas/${planta.id_planta}`, { method: 'DELETE' });
        alert(result.mensagem);
        await atualizarTudo();
      } catch (error) {
        alert(error.message);
      }
    });

    actions.append(edit, remove);
    info.append(title, local, saldo, actions);
    card.appendChild(info);
    container.appendChild(card);
  });

  const select = $('plantaMov');
  const selected = select.value;
  select.replaceChildren(new Option('Selecione uma planta', ''));
  plantasCache.forEach((p) => {
    const option = new Option(`${p.especie} — ${p.localizacao} (estoque: ${p.estoque})`, p.id_planta);
    select.add(option);
  });
  if (selected && [...select.options].some(o => o.value === selected)) select.value = selected;
}

async function carregarHistorico() {
  const rows = await api('/api/movimentacoes');
  const tbody = $('historico');
  tbody.replaceChildren();

  if (!rows.length) {
    const tr = tbody.insertRow();
    const td = tr.insertCell();
    td.colSpan = 6;
    td.textContent = 'Nenhuma movimentação registrada.';
    return;
  }

  rows.forEach((row) => {
    const tr = tbody.insertRow();
    const date = new Date(row.data_movimentacao);
    const values = [
      Number.isNaN(date.getTime()) ? row.data_movimentacao : date.toLocaleString('pt-BR'),
      row.especie,
      row.tipo,
      row.quantidade,
      row.funcionario,
      row.motivo || '—'
    ];
    values.forEach((value, index) => {
      const td = tr.insertCell();
      if (index === 2) {
        const tag = document.createElement('span');
        tag.className = `tag ${row.tipo === 'Entrada' ? 'entrada' : 'saida'}`;
        tag.textContent = row.tipo;
        td.appendChild(tag);
      } else {
        td.textContent = value;
      }
    });
  });
}

async function atualizarTudo() {
  await Promise.all([carregarDashboard(), carregarPlantas(), carregarHistorico()]);
}

function abrirEdicao(planta) {
  $('editarId').value = planta.id_planta;
  $('editarEspecie').value = planta.especie;
  $('editarLocalizacao').value = planta.localizacao;
  $('editarObservacoes').value = planta.observacoes || '';
  $('mensagemEditar').textContent = '';
  $('editarDialog').showModal();
}

$('formEditar').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    const id = $('editarId').value;
    const result = await api(`/api/plantas/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        especie: $('editarEspecie').value,
        localizacao: $('editarLocalizacao').value,
        observacoes: $('editarObservacoes').value
      })
    });
    $('mensagemEditar').textContent = result.mensagem;
    await atualizarTudo();
    $('editarDialog').close();
  } catch (error) {
    $('mensagemEditar').textContent = error.message;
  }
});

$('fecharEditar').addEventListener('click', () => $('editarDialog').close());
$('atualizarBtn').addEventListener('click', () => atualizarTudo().catch(err => console.error(err)));
$('buscaPlantas').addEventListener('input', () => {
  clearTimeout(window.__buscaTimer);
  window.__buscaTimer = setTimeout(() => carregarPlantas().catch(console.error), 250);
});
$('limparBusca').addEventListener('click', () => {
  $('buscaPlantas').value = '';
  carregarPlantas().catch(console.error);
});

async function iniciar() {
  try {
    await api('/api/health');
    await atualizarTudo();
  } catch (error) {
    mostrarMensagem(mensagemPlanta, `Não foi possível carregar os dados: ${error.message}`, true);
  }
}

iniciar();
