CREATE DATABASE IF NOT EXISTS jardim
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE jardim;

CREATE TABLE IF NOT EXISTS especies (
    id_especie INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL UNIQUE,
    descricao TEXT NULL,
    origem VARCHAR(80) NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS funcionarios (
    id_funcionario INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL UNIQUE,
    cargo VARCHAR(100) NOT NULL DEFAULT 'Não informado',
    telefone VARCHAR(30) NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS plantas (
    id_planta INT AUTO_INCREMENT PRIMARY KEY,
    id_especie INT NOT NULL,
    localizacao VARCHAR(180) NOT NULL,
    data_cadastro DATE NOT NULL,
    foto_url VARCHAR(255) NULL,
    observacoes TEXT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_plantas_especies
      FOREIGN KEY (id_especie) REFERENCES especies(id_especie)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_plantas_especie (id_especie),
    INDEX idx_plantas_localizacao (localizacao)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movimentacoes (
    id_movimentacao INT AUTO_INCREMENT PRIMARY KEY,
    id_planta INT NOT NULL,
    id_funcionario INT NOT NULL,
    tipo ENUM('Entrada', 'Saida') NOT NULL,
    quantidade INT NOT NULL,
    data_movimentacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    motivo VARCHAR(255) NULL,
    CONSTRAINT chk_movimentacao_quantidade CHECK (quantidade > 0),
    CONSTRAINT fk_mov_plantas
      FOREIGN KEY (id_planta) REFERENCES plantas(id_planta)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_funcionarios
      FOREIGN KEY (id_funcionario) REFERENCES funcionarios(id_funcionario)
      ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_mov_data (data_movimentacao),
    INDEX idx_mov_planta (id_planta),
    INDEX idx_mov_tipo (tipo)
) ENGINE=InnoDB;

-- Registros iniciais de exemplo (opcionais)
INSERT IGNORE INTO especies (nome, descricao, origem) VALUES
('Rosa', 'Planta ornamental', 'Cadastro'),
('Girassol', 'Planta ornamental', 'Cadastro'),
('Samambaia', 'Planta ornamental', 'Cadastro');

INSERT IGNORE INTO funcionarios (nome, cargo, telefone) VALUES
('João', 'Jardineiro', NULL),
('Maria', 'Supervisora', NULL);
