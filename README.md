# 🌿 Jardim Verde — Sistema de Gerenciamento

Sistema web desenvolvido para facilitar o gerenciamento de jardins, permitindo organizar plantas, espécies, funcionários e movimentações de estoque em um único ambiente.

O projeto utiliza **Node.js, Express, MySQL, HTML, CSS e JavaScript**, com uma interface intuitiva e identidade visual baseada em tons de verde.

## 🎯 Objetivo do projeto

O Jardim Verde foi desenvolvido com o objetivo de oferecer uma solução para o controle e a organização de jardins, facilitando o acompanhamento das plantas cadastradas, o gerenciamento de estoque e o registro das atividades realizadas pelos funcionários.

## ✨ Funcionalidades

### 📊 Visão geral

- Painel com indicadores gerais do jardim.
- Total de plantas cadastradas.
- Quantidade de unidades disponíveis em estoque.
- Total de espécies cadastradas.
- Quantidade de funcionários.
- Visualização das movimentações recentes.
- Atalhos para as principais funcionalidades.

### 🌱 Gerenciamento de plantas

- Cadastro de plantas.
- Identificação por espécie.
- Registro de localização.
- Informações sobre origem e descrição.
- Campo para observações.
- Anexar fotografias das plantas.
- Consultar, pesquisar, editar e excluir registros.

### 📦 Controle de estoque

- Registro de entradas de plantas.
- Registro de saídas de plantas.
- Identificação do funcionário responsável.
- Registro de data e motivo da movimentação.
- Consulta da quantidade disponível por planta.

### 📋 Histórico e relatórios

- Histórico de entradas e saídas.
- Consulta das movimentações realizadas.
- Filtros por período.
- Filtro por tipo de movimentação.
- Pesquisa por planta ou funcionário.
- Exportação de relatórios para Excel.

### 👥 Gerenciamento de funcionários

- Cadastro de funcionários.
- Registro de nome, cargo e telefone.
- Consulta da equipe cadastrada.

### 🌳 Gerenciamento de espécies

- Cadastro de espécies.
- Registro da origem.
- Descrição das espécies.
- Consulta do catálogo cadastrado.

## 🛠️ Tecnologias utilizadas

**Frontend**

- HTML5
- CSS3
- JavaScript

**Backend**

- Node.js
- Express
- Multer
- ExcelJS

**Banco de dados**

- MySQL
- mysql2

**Ferramentas**

- Visual Studio Code
- Git e GitHub
- MySQL Workbench

## 📁 Estrutura do projeto

```text
Jardim-Verde/
│
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
│
├── uploads/
│   └── .gitkeep
│
├── database.sql
├── server.js
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── README.md
```

## ⚙️ Como executar o projeto

### 1. Pré-requisitos

Antes de iniciar, tenha instalado:

- Node.js
- MySQL Server
- Visual Studio Code

### 2. Clonar o repositório

```bash
git clone URL_DO_SEU_REPOSITORIO
```

Entre na pasta do projeto:

```bash
cd Jardim-Verde
```

### 3. Instalar as dependências

```bash
npm install
```

### 4. Configurar o banco de dados

Abra o MySQL Workbench e execute o conteúdo do arquivo:

```text
database.sql
```

Isso criará a estrutura inicial do banco de dados.

### 5. Configurar as variáveis de ambiente

Crie um arquivo chamado `.env` na raiz do projeto, utilizando o `.env.example` como referência.

Preencha as configurações de conexão com o MySQL de acordo com seu ambiente.

**Importante:** o arquivo `.env` contém configurações locais e não deve ser enviado ao GitHub.

### 6. Iniciar o sistema

No terminal, execute:

```bash
npm start
```

Depois, acesse no navegador:

```text
http://localhost:3000
```

## 🗄️ Banco de dados

O sistema utiliza o MySQL para armazenar e organizar as informações.

As principais tabelas são:

| Tabela          | Responsabilidade                       |
| --------------- | -------------------------------------- |
| `plantas`       | Armazena os registros das plantas.     |
| `especies`      | Armazena as espécies cadastradas.      |
| `funcionarios`  | Armazena os funcionários.              |
| `movimentacoes` | Registra entradas e saídas do estoque. |

O estoque disponível é calculado considerando as entradas e saídas registradas no sistema.

## 📊 Exportação de relatórios

O sistema permite exportar informações para uma planilha Excel, facilitando a consulta e o acompanhamento das movimentações e do estoque.

O relatório possui informações organizadas em abas para facilitar a análise dos dados.

## 🎨 Interface

A interface foi desenvolvida com foco em organização, facilidade de utilização e identificação visual.

Características:

- Identidade visual em tons de verde.
- Menu lateral para navegação.
- Telas separadas por funcionalidade.
- Cartões com indicadores.
- Formulários organizados.
- Tabelas para consulta de informações.
- Layout adaptável a diferentes tamanhos de tela.

## 🔒 Observações

- As informações são armazenadas no banco de dados MySQL.
- As fotografias das plantas são armazenadas na pasta `uploads`.
- O arquivo `.env` e a pasta `node_modules` não devem ser enviados ao repositório.
- O sistema precisa do servidor Node.js e do MySQL em funcionamento para operar corretamente.

## 👨‍💻 Desenvolvimento

Projeto desenvolvido com o objetivo de aplicar conhecimentos de desenvolvimento web, integração entre frontend e backend, modelagem de banco de dados e gerenciamento de informações.

---

**🌿 Jardim Verde — Organização, controle e cuidado com o jardim.**
