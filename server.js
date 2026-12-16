const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const uploadsDir = path.join(__dirname, "uploads");

fs.mkdirSync(uploadsDir, { recursive: true });

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "jardim",
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const extByMime = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };

    cb(null, `${crypto.randomUUID()}${extByMime[file.mimetype] || ""}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];

    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("A foto deve estar em JPG, PNG ou WEBP."));
    }

    cb(null, true);
  },
});

function asyncRoute(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}

// Remove foto somente quando um arquivo realmente foi enviado.
function removeUploadedFile(file) {
  if (!file || !file.path) return;

  try {
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  } catch (err) {
    console.error("Erro ao remover foto temporária:", err.message);
  }
}

// Procura ou cadastra uma espécie.
async function findOrCreateSpecies(conn, name) {
  const [rows] = await conn.query(
    "SELECT id_especie FROM especies WHERE nome = ?",
    [name],
  );

  if (rows.length) return rows[0].id_especie;

  const [result] = await conn.query(
    "INSERT INTO especies (nome, descricao, origem) VALUES (?, ?, ?)",
    [name, "Cadastrada pelo sistema", "Cadastro"],
  );

  return result.insertId;
}

// Procura ou cadastra um funcionário.
async function findOrCreateEmployee(conn, name) {
  const [rows] = await conn.query(
    "SELECT id_funcionario FROM funcionarios WHERE nome = ?",
    [name],
  );

  if (rows.length) return rows[0].id_funcionario;

  const [result] = await conn.query(
    "INSERT INTO funcionarios (nome, cargo) VALUES (?, ?)",
    [name, "Não informado"],
  );

  return result.insertId;
}

// Verifica conexão com o banco.
app.get(
  "/api/health",
  asyncRoute(async (_req, res) => {
    await pool.query("SELECT 1");

    res.json({
      ok: true,
      message: "Servidor conectado ao MySQL.",
    });
  }),
);

// Dashboard.
app.get(
  "/api/dashboard",
  asyncRoute(async (_req, res) => {
    const [[totals]] = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN tipo = 'Entrada' THEN quantidade ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'Saida' THEN quantidade ELSE 0 END), 0) AS saidas
      FROM movimentacoes
    `);

    const [[plantCount]] = await pool.query(
      "SELECT COUNT(*) AS total_plantas FROM plantas",
    );

    const [[speciesCount]] = await pool.query(
      "SELECT COUNT(*) AS total_especies FROM especies",
    );

    res.json({
      entradas: Number(totals.entradas),
      saidas: Number(totals.saidas),
      estoque: Number(totals.entradas) - Number(totals.saidas),
      totalPlantas: Number(plantCount.total_plantas),
      totalEspecies: Number(speciesCount.total_especies),
    });
  }),
);

// Listagem e pesquisa de plantas.
app.get(
  "/api/plantas",
  asyncRoute(async (req, res) => {
    const search = String(req.query.busca || "").trim();
    const params = [];
    let where = "";

    if (search) {
      where = "WHERE e.nome LIKE ? OR p.localizacao LIKE ?";
      params.push(`%${search}%`, `%${search}%`);
    }

    const [rows] = await pool.query(
      `
      SELECT
        p.id_planta,
        p.id_especie,
        e.nome AS especie,
        p.localizacao,
        p.data_cadastro,
        p.foto_url,
        p.observacoes,
        COALESCE(SUM(CASE WHEN m.tipo = 'Entrada' THEN m.quantidade ELSE 0 END), 0)
        - COALESCE(SUM(CASE WHEN m.tipo = 'Saida' THEN m.quantidade ELSE 0 END), 0) AS estoque
      FROM plantas p
      INNER JOIN especies e ON e.id_especie = p.id_especie
      LEFT JOIN movimentacoes m ON m.id_planta = p.id_planta
      ${where}
      GROUP BY
        p.id_planta,
        p.id_especie,
        e.nome,
        p.localizacao,
        p.data_cadastro,
        p.foto_url,
        p.observacoes
      ORDER BY p.id_planta DESC
      `,
      params,
    );

    res.json(rows);
  }),
);

// Cadastro de plantas.
app.post(
  "/api/plantas",
  (req, res, next) => {
    upload.single("foto")(req, res, (err) => {
      if (err) {
        return res.status(400).json({ erro: err.message });
      }

      next();
    });
  },
  asyncRoute(async (req, res) => {
    const especie = String(req.body.especie || "").trim();
    const funcionario = String(req.body.funcionario || "").trim();
    const localizacao = String(req.body.localizacao || "").trim();
    const quantidade = Number(req.body.quantidade);
    const observacoes = String(req.body.observacoes || "").trim();

    if (
      !especie ||
      !funcionario ||
      !localizacao ||
      !Number.isSafeInteger(quantidade) ||
      quantidade <= 0
    ) {
      removeUploadedFile(req.file);

      return res.status(400).json({
        erro: "Informe espécie, quantidade inteira maior que zero, localização e funcionário.",
      });
    }

    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const idEspecie = await findOrCreateSpecies(conn, especie);
      const idFuncionario = await findOrCreateEmployee(conn, funcionario);

      const fotoUrl = req.file ? `/uploads/${req.file.filename}` : null;

      const [plant] = await conn.query(
        `
        INSERT INTO plantas
          (id_especie, localizacao, data_cadastro, foto_url, observacoes)
        VALUES (?, ?, CURDATE(), ?, ?)
        `,
        [idEspecie, localizacao, fotoUrl, observacoes || null],
      );

      // Registro inicial com data automática.
      await conn.query(
        `
        INSERT INTO movimentacoes
          (id_planta, id_funcionario, tipo, quantidade, motivo, data_movimentacao)
        VALUES (?, ?, 'Entrada', ?, 'Estoque inicial', NOW())
        `,
        [plant.insertId, idFuncionario, quantidade],
      );

      await conn.commit();

      res.status(201).json({
        mensagem: "Planta cadastrada com sucesso!",
        id_planta: plant.insertId,
      });
    } catch (err) {
      await conn.rollback();
      removeUploadedFile(req.file);
      throw err;
    } finally {
      conn.release();
    }
  }),
);

// Edição de plantas.
app.put(
  "/api/plantas/:id",
  asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const especie = String(req.body.especie || "").trim();
    const localizacao = String(req.body.localizacao || "").trim();
    const observacoes = String(req.body.observacoes || "").trim();

    if (!Number.isInteger(id) || id <= 0 || !especie || !localizacao) {
      return res.status(400).json({
        erro: "Informe espécie e localização válidas.",
      });
    }

    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const idEspecie = await findOrCreateSpecies(conn, especie);

      const [result] = await conn.query(
        `
        UPDATE plantas
        SET id_especie = ?, localizacao = ?, observacoes = ?
        WHERE id_planta = ?
        `,
        [idEspecie, localizacao, observacoes || null, id],
      );

      if (!result.affectedRows) {
        await conn.rollback();

        return res.status(404).json({
          erro: "Planta não encontrada.",
        });
      }

      await conn.commit();

      res.json({
        mensagem: "Cadastro atualizado com sucesso.",
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }),
);

// Exclusão de plantas.
app.delete(
  "/api/plantas/:id",
  asyncRoute(async (req, res) => {
    const id = Number(req.params.id);
    const conn = await pool.getConnection();

    try {
      const [[plant]] = await conn.query(
        "SELECT foto_url FROM plantas WHERE id_planta = ?",
        [id],
      );

      if (!plant) {
        return res.status(404).json({
          erro: "Planta não encontrada.",
        });
      }

      const [[movements]] = await conn.query(
        "SELECT COUNT(*) AS total FROM movimentacoes WHERE id_planta = ?",
        [id],
      );

      if (Number(movements.total) > 0) {
        return res.status(400).json({
          erro: "Este cadastro possui movimentações no histórico. Não pode ser excluído para preservar o controle do estoque.",
        });
      }

      await conn.query("DELETE FROM plantas WHERE id_planta = ?", [id]);

      if (plant.foto_url) {
        const fileName = path.basename(plant.foto_url);
        const filePath = path.join(uploadsDir, fileName);

        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      res.json({
        mensagem: "Cadastro excluído.",
      });
    } finally {
      conn.release();
    }
  }),
);

// Registro de entradas e saídas.
app.post(
  "/api/movimentacoes",
  asyncRoute(async (req, res) => {
    const idPlanta = Number(req.body.id_planta);
    const tipo = String(req.body.tipo || "");
    const quantidade = Number(req.body.quantidade);
    const funcionario = String(req.body.funcionario || "").trim();
    const motivo = String(req.body.motivo || "").trim();

    if (
      !Number.isInteger(idPlanta) ||
      idPlanta <= 0 ||
      !["Entrada", "Saida"].includes(tipo) ||
      !Number.isSafeInteger(quantidade) ||
      quantidade <= 0 ||
      !funcionario
    ) {
      return res.status(400).json({
        erro: "Confira planta, tipo, quantidade e funcionário.",
      });
    }

    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const [plants] = await conn.query(
        "SELECT id_planta FROM plantas WHERE id_planta = ? FOR UPDATE",
        [idPlanta],
      );

      if (!plants.length) {
        throw new Error("Planta não encontrada.");
      }

      const [[stock]] = await conn.query(
        `
        SELECT
          COALESCE(SUM(CASE WHEN tipo = 'Entrada' THEN quantidade ELSE 0 END), 0)
          - COALESCE(SUM(CASE WHEN tipo = 'Saida' THEN quantidade ELSE 0 END), 0) AS saldo
        FROM movimentacoes
        WHERE id_planta = ?
        `,
        [idPlanta],
      );

      if (tipo === "Saida" && quantidade > Number(stock.saldo)) {
        throw new Error(
          `Estoque insuficiente. Disponível: ${Number(stock.saldo)}.`,
        );
      }

      const idFuncionario = await findOrCreateEmployee(conn, funcionario);

      // Movimentação com data automática.
      await conn.query(
        `
        INSERT INTO movimentacoes
          (id_planta, id_funcionario, tipo, quantidade, motivo, data_movimentacao)
        VALUES (?, ?, ?, ?, ?, NOW())
        `,
        [idPlanta, idFuncionario, tipo, quantidade, motivo || null],
      );

      await conn.commit();

      res.status(201).json({
        mensagem: `${tipo} registrada com sucesso!`,
      });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }),
);

// Histórico de movimentações.
app.get(
  "/api/movimentacoes",
  asyncRoute(async (_req, res) => {
    const [rows] = await pool.query(`
      SELECT
        m.id_movimentacao,
        m.tipo,
        m.quantidade,
        m.data_movimentacao,
        m.motivo,
        e.nome AS especie,
        p.localizacao,
        f.nome AS funcionario
      FROM movimentacoes m
      INNER JOIN plantas p ON p.id_planta = m.id_planta
      INNER JOIN especies e ON e.id_especie = p.id_especie
      INNER JOIN funcionarios f ON f.id_funcionario = m.id_funcionario
      ORDER BY m.data_movimentacao DESC, m.id_movimentacao DESC
      LIMIT 200
    `);

    res.json(rows);
  }),
);

// Relatório CSV.
app.get(
  "/api/relatorio.csv",
  asyncRoute(async (_req, res) => {
    const [rows] = await pool.query(`
      SELECT
        e.nome AS especie,
        p.localizacao,
        COALESCE(SUM(CASE WHEN m.tipo = 'Entrada' THEN m.quantidade ELSE 0 END), 0)
        - COALESCE(SUM(CASE WHEN m.tipo = 'Saida' THEN m.quantidade ELSE 0 END), 0) AS estoque
      FROM plantas p
      INNER JOIN especies e ON e.id_especie = p.id_especie
      LEFT JOIN movimentacoes m ON m.id_planta = p.id_planta
      GROUP BY p.id_planta, e.nome, p.localizacao
      ORDER BY e.nome
    `);

    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = [
      ["Espécie", "Localização", "Estoque"],
      ...rows.map((row) => [row.especie, row.localizacao, row.estoque]),
    ]
      .map((line) => line.map(escapeCsv).join(";"))
      .join("\r\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="relatorio-jardim.csv"',
    );

    res.send("\uFEFF" + csv);
  }),
);

// Tratamento de erros.
app.use((err, _req, res, _next) => {
  console.error("ERRO NO SERVIDOR:", err);

  res.status(500).json({
    erro: err.sqlMessage || err.message || "Erro interno.",
  });
});

// Verifica e ajusta a estrutura do banco.
async function ensureDatabaseStructure() {
  const [columns] = await pool.query(
    `
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'plantas'
      AND COLUMN_NAME = 'observacoes'
    `,
  );

  if (columns.length === 0) {
    await pool.query("ALTER TABLE plantas ADD COLUMN observacoes TEXT NULL");

    console.log("Coluna observacoes adicionada à tabela plantas.");
  }
}

// Inicialização do servidor.
async function start() {
  try {
    await pool.query("SELECT 1");

    console.log("MySQL conectado com sucesso.");

    await ensureDatabaseStructure();

    const server = app.listen(PORT, () => {
      console.log(`Sistema Jardim: http://localhost:${PORT}`);
    });

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.error(
          `A porta ${PORT} já está em uso. Feche a outra execução do sistema.`,
        );
      } else {
        console.error("Erro ao iniciar o servidor:", err);
      }

      process.exit(1);
    });
  } catch (err) {
    console.error(
      "Não foi possível iniciar o sistema:",
      err.sqlMessage || err.message,
    );

    process.exit(1);
  }
}

start();
