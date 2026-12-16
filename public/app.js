const API = "/api";

// ELEMENTOS PRINCIPAIS
const pageTitle = document.getElementById("page-title");
const messageArea = document.getElementById("message-area");

let plantasCache = [];
let funcionariosCache = [];
let especiesCache = [];

// FUNÇÕES AUXILIARES

async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);

  const contentType = response.headers.get("content-type") || "";
  let data;

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorMessage =
      typeof data === "object" && data !== null
        ? data.erro || data.error || data.message
        : data;

    throw new Error(errorMessage || "Ocorreu um erro na solicitação.");
  }

  return data;
}

function mostrarMensagem(mensagem, tipo = "success") {
  messageArea.innerHTML = "";

  const alerta = document.createElement("div");
  alerta.className = `alert-message ${tipo}`;
  alerta.textContent = mensagem;

  messageArea.appendChild(alerta);

  window.scrollTo({ top: 0, behavior: "smooth" });

  setTimeout(() => {
    alerta.remove();
  }, 5000);
}

function formatarData(data) {
  if (!data) return "-";

  const texto = String(data).substring(0, 10);
  const partes = texto.split("-");

  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  return texto;
}

function valorNumero(valor) {
  return Number(valor || 0).toLocaleString("pt-BR");
}

function escaparHTML(valor) {
  return String(valor || "").replace(/[&<>"']/g, (caractere) => {
    const entidades = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };

    return entidades[caractere];
  });
}

function obterNomePlanta(planta) {
  return (
    planta.especie ||
    planta.nome_especie ||
    planta.nome ||
    planta.nome_planta ||
    "Planta sem nome"
  );
}

function obterEstoque(planta) {
  return Number(
    planta.estoque || planta.quantidade_estoque || planta.quantidade || 0,
  );
}

function obterFoto(planta) {
  return planta.foto_url || planta.foto || "";
}

function obterIdPlanta(planta) {
  return planta.id_planta || planta.id;
}

function obterIdFuncionario(funcionario) {
  return funcionario.id_funcionario || funcionario.id;
}

function obterIdEspecie(especie) {
  return especie.id_especie || especie.id;
}

// NAVEGAÇÃO ENTRE AS TELAS

const nomesTelas = {
  dashboard: "Visão geral",
  plantas: "Plantas",
  "cadastro-planta": "Cadastrar planta",
  estoque: "Controle de estoque",
  historico: "Histórico e relatórios",
  funcionarios: "Funcionários",
  especies: "Espécies",
};

function abrirTela(nomeTela) {
  document.querySelectorAll(".view").forEach((tela) => {
    tela.classList.remove("active");
  });

  const telaSelecionada = document.getElementById(`view-${nomeTela}`);

  if (!telaSelecionada) return;

  telaSelecionada.classList.add("active");

  document.querySelectorAll(".nav-item").forEach((botao) => {
    botao.classList.toggle("active", botao.dataset.view === nomeTela);
  });

  pageTitle.textContent = nomesTelas[nomeTela] || "Jardim Verde";

  messageArea.innerHTML = "";

  if (nomeTela === "dashboard") carregarDashboard();
  if (nomeTela === "plantas") carregarPlantas();
  if (nomeTela === "estoque") carregarEstoque();
  if (nomeTela === "historico") carregarHistorico();
  if (nomeTela === "funcionarios") carregarFuncionarios();
  if (nomeTela === "especies") carregarEspecies();

  if (nomeTela === "cadastro-planta") {
    document.getElementById("formPlanta").reset();
    document.getElementById("preview-foto").innerHTML = "";
  }
}

document.querySelectorAll("[data-view]").forEach((botao) => {
  botao.addEventListener("click", () => {
    abrirTela(botao.dataset.view);
  });
});

// CARREGAR PLANTAS

async function buscarPlantas(busca = "") {
  const url = `${API}/plantas?busca=${encodeURIComponent(busca)}`;
  const resultado = await apiRequest(url);

  plantasCache = Array.isArray(resultado) ? resultado : resultado.plantas || [];

  return plantasCache;
}

async function carregarPlantas() {
  const container = document.getElementById("lista-plantas");

  container.innerHTML = `<p class="empty-state">Carregando plantas...</p>`;

  try {
    const plantas = await buscarPlantas(
      document.getElementById("busca-plantas").value,
    );

    renderizarPlantas(plantas);
  } catch (erro) {
    container.innerHTML = `<p class="empty-state">Não foi possível carregar as plantas.</p>`;
    mostrarMensagem(erro.message, "error");
  }
}

function renderizarPlantas(plantas) {
  const container = document.getElementById("lista-plantas");

  if (!plantas.length) {
    container.innerHTML = `
            <p class="empty-state">
                Nenhuma planta encontrada.
            </p>
        `;
    return;
  }

  container.innerHTML = plantas
    .map((planta) => {
      const id = obterIdPlanta(planta);
      const nome = escaparHTML(obterNomePlanta(planta));
      const localizacao = escaparHTML(planta.localizacao || "Não informada");
      const estoque = valorNumero(obterEstoque(planta));
      const foto = obterFoto(planta);

      const imagem = foto
        ? `<img class="plant-card-image" src="${escaparHTML(foto)}" alt="${nome}">`
        : `<div class="plant-card-image plant-image-placeholder">🌿</div>`;

      return `
            <article class="plant-card">
                ${imagem}

                <div class="plant-card-content">
                    <h3>${nome}</h3>
                    <p>📍 ${localizacao}</p>
                    <p>📝 ${escaparHTML(planta.observacoes || "Sem observações")}</p>

                    <span class="plant-stock">
                        ${estoque} unidade(s) em estoque
                    </span>

                    <div class="plant-card-actions">
                        <button
                            class="secondary-button"
                            type="button"
                            data-editar-planta="${escaparHTML(id)}">
                            Editar
                        </button>

                        <button
                            class="secondary-button"
                            type="button"
                            data-excluir-planta="${escaparHTML(id)}">
                            Excluir
                        </button>
                    </div>
                </div>
            </article>
        `;
    })
    .join("");
}

document
  .getElementById("busca-plantas")
  .addEventListener("input", async (evento) => {
    try {
      const plantas = await buscarPlantas(evento.target.value);
      renderizarPlantas(plantas);
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    }
  });

document
  .getElementById("btn-atualizar-plantas")
  .addEventListener("click", carregarPlantas);

// CADASTRAR PLANTA

document
  .getElementById("formPlanta")
  .addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const botao = formulario.querySelector('button[type="submit"]');

    botao.disabled = true;
    botao.textContent = "Salvando...";

    try {
      const dados = new FormData(formulario);

      await apiRequest(`${API}/plantas`, {
        method: "POST",
        body: dados,
      });

      formulario.reset();
      document.getElementById("preview-foto").innerHTML = "";

      mostrarMensagem("Planta cadastrada com sucesso!");

      await carregarPlantas();
      await carregarDashboard();
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    } finally {
      botao.disabled = false;
      botao.textContent = "Salvar planta";
    }
  });

// PRÉ-VISUALIZAÇÃO DA FOTO

document.getElementById("foto-planta").addEventListener("change", (evento) => {
  const arquivo = evento.target.files[0];
  const preview = document.getElementById("preview-foto");

  preview.innerHTML = "";

  if (!arquivo) return;

  if (!arquivo.type.startsWith("image/")) {
    mostrarMensagem("Selecione um arquivo de imagem válido.", "error");
    evento.target.value = "";
    return;
  }

  const imagem = document.createElement("img");
  imagem.alt = "Pré-visualização da planta";
  imagem.src = URL.createObjectURL(arquivo);

  preview.appendChild(imagem);
});

// EDITAR PLANTA

const modalEditar = document.getElementById("modal-editar-planta");

document.getElementById("lista-plantas").addEventListener("click", (evento) => {
  const botaoEditar = evento.target.closest("[data-editar-planta]");
  const botaoExcluir = evento.target.closest("[data-excluir-planta]");

  if (botaoEditar) {
    const id = botaoEditar.dataset.editarPlanta;
    const planta = plantasCache.find(
      (item) => String(obterIdPlanta(item)) === String(id),
    );

    if (!planta) return;

    document.getElementById("editar-id-planta").value = id;
    document.getElementById("editar-especie").value = obterNomePlanta(planta);
    document.getElementById("editar-localizacao").value =
      planta.localizacao || "";
    document.getElementById("editar-observacoes").value =
      planta.observacoes || "";

    modalEditar.showModal();
  }

  if (botaoExcluir) {
    excluirPlanta(botaoExcluir.dataset.excluirPlanta);
  }
});

async function excluirPlanta(id) {
  const confirmar = confirm(
    "Tem certeza de que deseja excluir esta planta? Essa ação não poderá ser desfeita.",
  );

  if (!confirmar) return;

  try {
    await apiRequest(`${API}/plantas/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    mostrarMensagem("Planta excluída com sucesso!");

    await carregarPlantas();
    await carregarDashboard();
  } catch (erro) {
    mostrarMensagem(erro.message, "error");
  }
}

document
  .getElementById("formEditarPlanta")
  .addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const id = document.getElementById("editar-id-planta").value;

    const dados = {
      especie: document.getElementById("editar-especie").value.trim(),
      localizacao: document.getElementById("editar-localizacao").value.trim(),
      observacoes: document.getElementById("editar-observacoes").value.trim(),
    };

    try {
      await apiRequest(`${API}/plantas/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dados),
      });

      modalEditar.close();

      mostrarMensagem("Planta atualizada com sucesso!");

      await carregarPlantas();
      await carregarDashboard();
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    }
  });

function fecharModal() {
  modalEditar.close();
}

document.getElementById("fechar-modal").addEventListener("click", fecharModal);
document
  .getElementById("cancelar-edicao")
  .addEventListener("click", fecharModal);

// CARREGAR FUNCIONÁRIOS

async function carregarFuncionarios() {
  const tabela = document.getElementById("tabela-funcionarios");

  tabela.innerHTML = `
        <tr><td colspan="3" class="empty-state">Carregando...</td></tr>
    `;

  try {
    const resultado = await apiRequest(`${API}/funcionarios`);

    funcionariosCache = Array.isArray(resultado)
      ? resultado
      : resultado.funcionarios || [];

    if (!funcionariosCache.length) {
      tabela.innerHTML = `
                <tr><td colspan="3" class="empty-state">Nenhum funcionário cadastrado.</td></tr>
            `;
    } else {
      tabela.innerHTML = funcionariosCache
        .map(
          (funcionario) => `
                <tr>
                    <td>${escaparHTML(funcionario.nome)}</td>
                    <td>${escaparHTML(funcionario.cargo || "-")}</td>
                    <td>${escaparHTML(funcionario.telefone || "-")}</td>
                </tr>
            `,
        )
        .join("");
    }

    preencherFuncionarios();
  } catch (erro) {
    tabela.innerHTML = `
            <tr><td colspan="3" class="empty-state">Erro ao carregar funcionários.</td></tr>
        `;
    mostrarMensagem(erro.message, "error");
  }
}

document
  .getElementById("formFuncionario")
  .addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const dados = Object.fromEntries(new FormData(formulario).entries());

    try {
      await apiRequest(`${API}/funcionarios`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dados),
      });

      formulario.reset();

      mostrarMensagem("Funcionário cadastrado com sucesso!");

      await carregarFuncionarios();
      await carregarDashboard();
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    }
  });

function preencherFuncionarios() {
  const select = document.getElementById("funcionario-movimentacao");

  select.innerHTML = `<option value="">Selecione um funcionário</option>`;

  funcionariosCache.forEach((funcionario) => {
    const option = document.createElement("option");
    option.value = obterIdFuncionario(funcionario);
    option.textContent = funcionario.nome;
    select.appendChild(option);
  });
}

// CARREGAR ESPÉCIES

async function carregarEspecies() {
  const tabela = document.getElementById("tabela-especies");

  tabela.innerHTML = `
        <tr><td colspan="3" class="empty-state">Carregando...</td></tr>
    `;

  try {
    const resultado = await apiRequest(`${API}/especies`);

    especiesCache = Array.isArray(resultado)
      ? resultado
      : resultado.especies || [];

    if (!especiesCache.length) {
      tabela.innerHTML = `
                <tr><td colspan="3" class="empty-state">Nenhuma espécie cadastrada.</td></tr>
            `;
    } else {
      tabela.innerHTML = especiesCache
        .map(
          (especie) => `
                <tr>
                    <td>${escaparHTML(especie.nome)}</td>
                    <td>${escaparHTML(especie.origem || "-")}</td>
                    <td>${escaparHTML(especie.descricao || "-")}</td>
                </tr>
            `,
        )
        .join("");
    }
  } catch (erro) {
    tabela.innerHTML = `
            <tr><td colspan="3" class="empty-state">Erro ao carregar espécies.</td></tr>
        `;
    mostrarMensagem(erro.message, "error");
  }
}

document
  .getElementById("formEspecie")
  .addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const dados = Object.fromEntries(new FormData(formulario).entries());

    try {
      await apiRequest(`${API}/especies`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dados),
      });

      formulario.reset();

      mostrarMensagem("Espécie cadastrada com sucesso!");

      await carregarEspecies();
      await carregarDashboard();
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    }
  });

// CARREGAR ESTOQUE

async function carregarEstoque() {
  const tabela = document.getElementById("tabela-estoque");

  tabela.innerHTML = `
        <tr><td colspan="4" class="empty-state">Carregando estoque...</td></tr>
    `;

  try {
    const plantas = await buscarPlantas();

    preencherPlantasMovimentacao(plantas);

    if (!plantas.length) {
      tabela.innerHTML = `
                <tr><td colspan="4" class="empty-state">Nenhuma planta cadastrada.</td></tr>
            `;
      return;
    }

    tabela.innerHTML = plantas
      .map(
        (planta) => `
            <tr>
                <td>${escaparHTML(obterNomePlanta(planta))}</td>
                <td>${escaparHTML(planta.especie || planta.nome_especie || "-")}</td>
                <td>${escaparHTML(planta.localizacao || "-")}</td>
                <td><strong>${valorNumero(obterEstoque(planta))}</strong></td>
            </tr>
        `,
      )
      .join("");
  } catch (erro) {
    tabela.innerHTML = `
            <tr><td colspan="4" class="empty-state">Erro ao carregar estoque.</td></tr>
        `;
    mostrarMensagem(erro.message, "error");
  }

  if (!funcionariosCache.length) {
    await carregarFuncionarios();
  }
}

function preencherPlantasMovimentacao(plantas) {
  const select = document.getElementById("planta-movimentacao");

  select.innerHTML = `<option value="">Selecione uma planta</option>`;

  plantas.forEach((planta) => {
    const option = document.createElement("option");
    option.value = obterIdPlanta(planta);
    option.textContent = obterNomePlanta(planta);
    select.appendChild(option);
  });
}

document
  .getElementById("btn-atualizar-estoque")
  .addEventListener("click", carregarEstoque);

// REGISTRAR MOVIMENTAÇÃO

document
  .getElementById("formMovimentacao")
  .addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const formulario = evento.currentTarget;
    const dados = Object.fromEntries(new FormData(formulario).entries());

    dados.quantidade = Number(dados.quantidade);

    try {
      await apiRequest(`${API}/movimentacoes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(dados),
      });

      formulario.reset();

      document.getElementById("data-movimentacao").value = new Date()
        .toISOString()
        .slice(0, 10);

      mostrarMensagem("Movimentação registrada com sucesso!");

      await carregarEstoque();
      await carregarDashboard();
    } catch (erro) {
      mostrarMensagem(erro.message, "error");
    }
  });

// HISTÓRICO

function obterFiltrosHistorico() {
  const parametros = new URLSearchParams();

  const inicio = document.getElementById("filtro-inicio").value;
  const fim = document.getElementById("filtro-fim").value;
  const tipo = document.getElementById("filtro-tipo").value;
  const busca = document.getElementById("filtro-busca").value.trim();

  if (inicio) parametros.set("inicio", inicio);
  if (fim) parametros.set("fim", fim);
  if (tipo) parametros.set("tipo", tipo);
  if (busca) parametros.set("busca", busca);

  return parametros;
}

async function carregarHistorico() {
  const tabela = document.getElementById("tabela-historico");

  tabela.innerHTML = `
        <tr><td colspan="6" class="empty-state">Carregando histórico...</td></tr>
    `;

  try {
    const parametros = obterFiltrosHistorico();

    const resultado = await apiRequest(
      `${API}/movimentacoes?${parametros.toString()}`,
    );

    const movimentacoes = Array.isArray(resultado)
      ? resultado
      : resultado.movimentacoes || [];

    document.getElementById("total-registros").textContent =
      `${movimentacoes.length} registro(s)`;

    if (!movimentacoes.length) {
      tabela.innerHTML = `
                <tr><td colspan="6" class="empty-state">Nenhuma movimentação encontrada.</td></tr>
            `;
      return;
    }

    tabela.innerHTML = movimentacoes
      .map((item) => {
        const tipo = String(item.tipo || "").toLowerCase();
        const classe = tipo === "entrada" ? "entrada" : "saida";
        const nomeTipo = tipo === "entrada" ? "Entrada" : "Saída";

        return `
                <tr>
                    <td>${formatarData(item.data_movimentacao)}</td>
                    <td>${escaparHTML(item.especie || item.nome_planta || item.planta || "-")}</td>
                    <td>
                        <span class="type-badge ${classe}">
                            ${nomeTipo}
                        </span>
                    </td>
                    <td>${valorNumero(item.quantidade)}</td>
                    <td>${escaparHTML(item.funcionario || item.nome_funcionario || "-")}</td>
                    <td>${escaparHTML(item.motivo || "-")}</td>
                </tr>
            `;
      })
      .join("");
  } catch (erro) {
    tabela.innerHTML = `
            <tr><td colspan="6" class="empty-state">Erro ao carregar histórico.</td></tr>
        `;
    mostrarMensagem(erro.message, "error");
  }
}

document
  .getElementById("btn-filtrar-historico")
  .addEventListener("click", carregarHistorico);

document.getElementById("btn-limpar-filtros").addEventListener("click", () => {
  document.getElementById("filtro-inicio").value = "";
  document.getElementById("filtro-fim").value = "";
  document.getElementById("filtro-tipo").value = "";
  document.getElementById("filtro-busca").value = "";

  carregarHistorico();
});

// EXPORTAR EXCEL

document.getElementById("btn-exportar-excel").addEventListener("click", () => {
  const parametros = obterFiltrosHistorico();
  const url = `${API}/relatorio.xlsx?${parametros.toString()}`;

  window.location.href = url;
});

// VISÃO GERAL

async function carregarDashboard() {
  try {
    const resultado = await apiRequest(`${API}/dashboard`);

    document.getElementById("total-plantas").textContent = valorNumero(
      resultado.total_plantas || resultado.totalPlantas,
    );

    document.getElementById("total-estoque").textContent = valorNumero(
      resultado.total_estoque || resultado.totalEstoque,
    );

    document.getElementById("total-especies").textContent = valorNumero(
      resultado.total_especies || resultado.totalEspecies,
    );

    document.getElementById("total-funcionarios").textContent = valorNumero(
      resultado.total_funcionarios || resultado.totalFuncionarios,
    );

    const recentes =
      resultado.movimentacoes_recentes || resultado.movimentacoes || [];

    const tabela = document.getElementById("dashboard-movimentacoes");

    if (!recentes.length) {
      tabela.innerHTML = `
                <tr><td colspan="4" class="empty-state">Nenhuma movimentação registrada.</td></tr>
            `;
    } else {
      tabela.innerHTML = recentes
        .slice(0, 5)
        .map((item) => {
          const tipo = String(item.tipo || "").toLowerCase();
          const classe = tipo === "entrada" ? "entrada" : "saida";
          const nomeTipo = tipo === "entrada" ? "Entrada" : "Saída";

          return `
                    <tr>
                        <td>${escaparHTML(item.especie || item.nome_planta || item.planta || "-")}</td>
                        <td>
                            <span class="type-badge ${classe}">
                                ${nomeTipo}
                            </span>
                        </td>
                        <td>${valorNumero(item.quantidade)}</td>
                        <td>${formatarData(item.data_movimentacao)}</td>
                    </tr>
                `;
        })
        .join("");
    }
  } catch (erro) {
    mostrarMensagem(
      "Não foi possível carregar os indicadores. Verifique a conexão com o servidor.",
      "error",
    );
  }
}

// INICIALIZAÇÃO

async function iniciarSistema() {
  document.getElementById("data-movimentacao").value = new Date()
    .toISOString()
    .slice(0, 10);

  try {
    await apiRequest(`${API}/health`);

    await Promise.all([
      carregarDashboard(),
      carregarFuncionarios(),
      carregarEspecies(),
    ]);
  } catch (erro) {
    mostrarMensagem(
      "Não foi possível conectar ao servidor. Verifique se o Node.js está em execução.",
      "error",
    );
  }
}

iniciarSistema();
