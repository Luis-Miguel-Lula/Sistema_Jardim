# Sistema Jardim Verde

Sistema web de gerenciamento de plantas e estoque com Node.js, Express e MySQL.

## Funcionalidades
- Cadastro de plantas com espécie e funcionário digitados no formulário.
- Espécies e funcionários são criados automaticamente quando ainda não existem.
- Foto opcional por planta (JPG, PNG ou WEBP, até 5 MB).
- Quantidade inicial registrada automaticamente como entrada.
- Estoque calculado por entradas menos saídas.
- Registro de entradas e saídas com validação para impedir saída maior que o estoque.
- Histórico das últimas movimentações.
- Pesquisa por espécie e localização.
- Edição de espécie, localização e observações.
- Painel de resumo e exportação CSV.

## 1. Requisitos
- Node.js instalado.
- MySQL 8 ou compatível.
- VS Code (opcional, recomendado).

## 2. Criar o banco
1. Abra o MySQL Workbench.
2. Abra `database.sql`.
3. Execute o script inteiro (ícone de raio).
4. O banco `jardim` e as tabelas serão criados.

Atenção: este projeto foi preparado para um banco novo. Se você já tem um banco antigo chamado `jardim`, faça um backup antes. O script usa `CREATE TABLE IF NOT EXISTS` e não apaga suas tabelas antigas; se elas tiverem estrutura diferente, será preciso conferir antes de usar.

## 3. Configurar o projeto
1. Extraia o ZIP.
2. Abra a pasta `Sistema_Jardim_Reiniciado` no VS Code.
3. Copie `.env.example` e renomeie a cópia para `.env`.
4. Abra `.env` e informe a senha correta do MySQL em `DB_PASSWORD`.
5. No terminal do VS Code, confirme que está na pasta principal do projeto.

## 4. Instalar e iniciar
```bash
npm install
npm start
```

Abra no navegador: http://localhost:3000

## 5. Teste
Cadastre uma planta com espécie, quantidade, localização e funcionário. A foto é opcional.
Se o nome da espécie ou funcionário ainda não existir, o sistema cria o cadastro automaticamente.
A planta aparece no inventário e a quantidade entra no estoque.

## Pastas
- `public/`: HTML, CSS e JavaScript do navegador.
- `uploads/`: fotos enviadas pelo usuário.
- `database.sql`: estrutura do banco.
- `server.js`: API e conexão MySQL.
- `.env`: configurações locais, não compartilhe nem envie ao GitHub.

## Observações
- O estoque não é digitado manualmente: ele é calculado pelo histórico de movimentações.
- Cadastros com movimentações não são excluídos, para preservar o histórico.
- As fotos ficam no computador/servidor na pasta `uploads/`; faça backup dessa pasta junto com o banco.
