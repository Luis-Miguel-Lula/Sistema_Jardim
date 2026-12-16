const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const ExcelJS = require("exceljs");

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
    const extensions = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };

    cb(null, `${crypto.randomUUID()}${extensions[file.mimetype] || ""}`);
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
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function removeUploadedFile(file) {
  if (!file || path) return;

  try {
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
  } catch (error) {
    console.error("Erro ao remover foto:", error.message);
  }
}

async function findOrCreateSpecies(conn, name) {
  const [rows] = await conn.query(
    "SELECT id_especie FROM especies WHERE nome = ?",
    [name],
  );

  if (rows.length) return rows[0].id_especie;

  const [result] = await conn.query(
    `INSERT INTO especies (nome, descricao, origem)
     VALUES (?, ?, ?)`,
    [name, "Cadastrada pelo sistema", "Cadastro"],
  );

  return result.insertId;
}

async function findOrCreateEmployee(conn, name) {
  const [rows] = await conn.query(
    "SELECT id_funcionario FROM funcionarios WHERE nome = ?",
    [name],
  );

  if (rows.length) return rows[0].id_funcionario;

  const [result] = await conn.query(
    `INSERT INTO funcionarios (nome, cargo)
     VALUES (?, ?)`,
    [name, "Não informado"],
  );

  return result.insertId;
}

// ==================================================
// CONEXÃO
// ==================================================

app.get(
  "/api/health",
  asyncRoute(async (_req, res) => {
    await pool.query("SELECT 1");

    res.json({
      ok: true,
      mensagem: "Servidor conectado ao MySQL.",
    });
  }),
);

// ==================================================
// DASHBOARD
// ==================================================

app.get(
  "/api/dashboard",
  asyncRoute(async (_req, res) => {
    const [[totals]] = await pool.query(`
    SELECT
      COALESCE(SUM(
        CASE WHEN tipo = 'Entrada'
        THEN quantidade ELSE 0 END
      ), 0) AS entradas,

      COALESCE(SUM(
        CASE WHEN tipo = 'Saida'
        THEN quantidade ELSE 0 END
      ), 0) AS saidas

    FROM movimentacoes
  `);

    const [[plantCount]] = await pool.query(
      "SELECT COUNT(*) AS total FROM plantas",
    );

    const [[speciesCount]] = await pool.query(
      "SELECT COUNT(*) AS total FROM especies",
    );

    const [[employeeCount]] = await pool.query(
      "SELECT COUNT(*) AS total FROM funcionarios",
    );

    const entradas = Number(totals.entradas);
    const saidas = Number(totals.saidas);

    res.json({
      entradas,
      saidas,
      estoque: entradas - saidas,
      totalPlantas: Number(plantCount.total),
      totalEspecies: Number(speciesCount.total),
      totalFuncionarios: Number(employeeCount.total),
    });
  }),
);

// ==================================================
// PLANTAS
// ==================================================

app.get(
  "/api/plantas",
  asyncRoute(async (req, res) => {
    const busca = String(req.query.busca || "").trim();

    const params = [];
    let where = "";

    if (busca) {
      where = "WHERE e.nome LIKE ? OR p.localizacao LIKE ?";
      params.push(`%${busca}%`, `%${busca}%`);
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

      COALESCE(SUM(
        CASE WHEN m.tipo = 'Entrada'
        THEN m.quantidade ELSE 0 END
      ), 0)
      -
      COALESCE(SUM(
        CASE WHEN m.tipo = 'Saida'
        THEN m.quantidade ELSE 0 END
      ), 0) AS estoque

    FROM plantas p

    INNER JOIN especies e
      ON e.id_especie = p.id_especie

    LEFT JOIN movimentacoes m
      ON m.id_planta = p.id_planta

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

// CADASTRAR PLANTA

app.post(
  "/api/plantas",

  (req, res, next) => {
    upload.single("foto")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          erro: err.message,
        });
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
        erro: "Preencha espécie, funcionário, localização e quantidade válida.",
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
    } catch (error) {
      await conn.rollback();
      removeUploadedFile(req.file);
      throw error;
    } finally {
      conn.release();
    }
  }),
);

// EDITAR PLANTA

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
      SET id_especie = ?,
          localizacao = ?,
          observacoes = ?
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
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }),
);

// EXCLUIR PLANTA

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
          erro: "Esta planta possui movimentações. Não pode ser excluída para preservar o histórico.",
        });
      }

      await conn.query("DELETE FROM plantas WHERE id_planta = ?", [id]);

      if (plant.foto_url) {
        const filePath = path.join(uploadsDir, path.basename(plant.foto_url));

        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      res.json({
        mensagem: "Planta excluída com sucesso.",
      });
    } finally {
      conn.release();
    }
  }),
);

// ==================================================
// MOVIMENTAÇÕES E ESTOQUE
// ==================================================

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
        COALESCE(SUM(
          CASE WHEN tipo = 'Entrada'
          THEN quantidade ELSE 0 END
        ), 0)
        -
        COALESCE(SUM(
          CASE WHEN tipo = 'Saida'
          THEN quantidade ELSE 0 END
        ), 0) AS saldo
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
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }),
);

// HISTÓRICO COM FILTROS

app.get(
  "/api/movimentacoes",
  asyncRoute(async (req, res) => {
    const inicio = String(req.query.inicio || "").trim();
    const fim = String(req.query.fim || "").trim();
    const tipo = String(req.query.tipo || "").trim();
    const busca = String(req.query.busca || "").trim();

    const conditions = [];
    const params = [];

    if (inicio && /^\d{4}-\d{2}-\d{2}$/.test(inicio)) {
      conditions.push("DATE(m.data_movimentacao) >= ?");
      params.push(inicio);
    }

    if (fim && /^\d{4}-\d{2}-\d{2}$/.test(fim)) {
      conditions.push("DATE(m.data_movimentacao) <= ?");
      params.push(fim);
    }

    if (["Entrada", "Saida"].includes(tipo)) {
      conditions.push("m.tipo = ?");
      params.push(tipo);
    }

    if (busca) {
      conditions.push(
        "(e.nome LIKE ? OR f.nome LIKE ? OR p.localizacao LIKE ?)",
      );

      params.push(`%${busca}%`, `%${busca}%`, `%${busca}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [rows] = await pool.query(
      `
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

    INNER JOIN plantas p
      ON p.id_planta = m.id_planta

    INNER JOIN especies e
      ON e.id_especie = p.id_especie

    INNER JOIN funcionarios f
      ON f.id_funcionario = m.id_funcionario

    ${where}

    ORDER BY
      m.data_movimentacao DESC,
      m.id_movimentacao DESC
  `,
      params,
    );

    res.json(rows);
  }),
);

// ==================================================
// FUNCIONÁRIOS
// ==================================================

app.get(
  "/api/funcionarios",
  asyncRoute(async (_req, res) => {
    const [rows] = await pool.query(`
    SELECT
      f.id_funcionario,
      f.nome,
      f.cargo,
      f.telefone,
      COUNT(m.id_movimentacao) AS total_movimentacoes

    FROM funcionarios f

    LEFT JOIN movimentacoes m
      ON m.id_funcionario = f.id_funcionario

    GROUP BY
      f.id_funcionario,
      f.nome,
      f.cargo,
      f.telefone

    ORDER BY f.nome
  `);

    res.json(rows);
  }),
);

app.post(
  "/api/funcionarios",
  asyncRoute(async (req, res) => {
    const nome = String(req.body.nome || "").trim();
    const cargo = String(req.body.cargo || "").trim();
    const telefone = String(req.body.telefone || "").trim();

    if (!nome) {
      return res.status(400).json({
        erro: "Informe o nome do funcionário.",
      });
    }

    const [existing] = await pool.query(
      "SELECT id_funcionario FROM funcionarios WHERE nome = ?",
      [nome],
    );

    if (existing.length) {
      return res.status(409).json({
        erro: "Já existe um funcionário com esse nome.",
      });
    }

    const [result] = await pool.query(
      `
    INSERT INTO funcionarios (nome, cargo, telefone)
    VALUES (?, ?, ?)
  `,
      [nome, cargo || "Não informado", telefone || null],
    );

    res.status(201).json({
      mensagem: "Funcionário cadastrado com sucesso!",
      id_funcionario: result.insertId,
    });
  }),
);

// ==================================================
// ESPÉCIES
// ==================================================

app.get(
  "/api/especies",
  asyncRoute(async (_req, res) => {
    const [rows] = await pool.query(`
    SELECT
      e.id_especie,
      e.nome,
      e.descricao,
      e.origem,
      COUNT(DISTINCT p.id_planta) AS total_cadastros

    FROM especies e

    LEFT JOIN plantas p
      ON p.id_especie = e.id_especie

    GROUP BY
      e.id_especie,
      e.nome,
      e.descricao,
      e.origem

    ORDER BY e.nome
  `);

    res.json(rows);
  }),
);

app.post(
  "/api/especies",
  asyncRoute(async (req, res) => {
    const nome = String(req.body.nome || "").trim();
    const descricao = String(req.body.descricao || "").trim();

    if (!nome) {
      return res.status(400).json({
        erro: "Informe o nome da espécie.",
      });
    }

    const [existing] = await pool.query(
      "SELECT id_especie FROM especies WHERE nome = ?",
      [nome],
    );

    if (existing.length) {
      return res.status(409).json({
        erro: "Essa espécie já está cadastrada.",
      });
    }

    const [result] = await pool.query(
      `
    INSERT INTO especies (nome, descricao, origem)
    VALUES (?, ?, ?)
  `,
      [nome, descricao || "Cadastrada pelo sistema", "Cadastro"],
    );

    res.status(201).json({
      mensagem: "Espécie cadastrada com sucesso!",
      id_especie: result.insertId,
    });
  }),
);

// ==================================================
// RELATÓRIO EXCEL
// ==================================================

app.get(
  "/api/relatorio.xlsx",
  asyncRoute(async (req, res) => {
    const inicio = String(req.query.inicio || "").trim();
    const fim = String(req.query.fim || "").trim();
    const tipo = String(req.query.tipo || "").trim();

    const conditions = [];
    const params = [];

    if (inicio && /^\d{4}-\d{2}-\d{2}$/.test(inicio)) {
      conditions.push("DATE(m.data_movimentacao) >= ?");
      params.push(inicio);
    }

    if (fim && /^\d{4}-\d{2}-\d{2}$/.test(fim)) {
      conditions.push("DATE(m.data_movimentacao) <= ?");
      params.push(fim);
    }

    if (["Entrada", "Saida"].includes(tipo)) {
      conditions.push("m.tipo = ?");
      params.push(tipo);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [movimentacoes] = await pool.query(
      `
    SELECT
      m.id_movimentacao,
      m.data_movimentacao,
      e.nome AS especie,
      p.localizacao,
      m.tipo,
      m.quantidade,
      f.nome AS funcionario,
      m.motivo

    FROM movimentacoes m

    INNER JOIN plantas p
      ON p.id_planta = m.id_planta

    INNER JOIN especies e
      ON e.id_especie = p.id_especie

    INNER JOIN funcionarios f
      ON f.id_funcionario = m.id_funcionario

    ${where}

    ORDER BY m.data_movimentacao DESC
  `,
      params,
    );

    const [plantas] = await pool.query(`
    SELECT
      e.nome AS especie,
      p.localizacao,

      COALESCE(SUM(
        CASE WHEN m.tipo = 'Entrada'
        THEN m.quantidade ELSE 0 END
      ), 0)
      -
      COALESCE(SUM(
        CASE WHEN m.tipo = 'Saida'
        THEN m.quantidade ELSE 0 END
      ), 0) AS estoque

    FROM plantas p

    INNER JOIN especies e
      ON e.id_especie = p.id_especie

    LEFT JOIN movimentacoes m
      ON m.id_planta = p.id_planta

    GROUP BY p.id_planta, e.nome, p.localizacao

    ORDER BY e.nome
  `);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Jardim Verde";
    workbook.created = new Date();

    // ABA 1: MOVIMENTAÇÕES
    const sheet = workbook.addWorksheet("Movimentações");

    sheet.columns = [
      { header: "Código", key: "id", width: 12 },
      { header: "Data", key: "data", width: 22 },
      { header: "Espécie", key: "especie", width: 25 },
      { header: "Localização", key: "localizacao", width: 25 },
      { header: "Tipo", key: "tipo", width: 16 },
      { header: "Quantidade", key: "quantidade", width: 15 },
      { header: "Funcionário", key: "funcionario", width: 25 },
      { header: "Motivo", key: "motivo", width: 30 },
    ];

    movimentacoes.forEach((item) => {
      sheet.addRow({
        id: item.id_movimentacao,
        data: item.data_movimentacao,
        especie: item.especie,
        localizacao: item.localizacao,
        tipo: item.tipo,
        quantidade: Number(item.quantidade),
        funcionario: item.funcionario,
        motivo: item.motivo || "-",
      });
    });

    // ABA 2: ESTOQUE
    const stockSheet = workbook.addWorksheet("Estoque");

    stockSheet.columns = [
      { header: "Espécie", key: "especie", width: 28 },
      { header: "Localização", key: "localizacao", width: 30 },
      { header: "Estoque atual", key: "estoque", width: 18 },
    ];

    plantas.forEach((item) => {
      stockSheet.addRow({
        especie: item.especie,
        localizacao: item.localizacao,
        estoque: Number(item.estoque),
      });
    });

    // FORMATAÇÃO DOS CABEÇALHOS
    [sheet, stockSheet].forEach((worksheet) => {
      worksheet.getRow(1).font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
      };

      worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF246B3E" },
      };

      worksheet.getRow(1).alignment = {
        vertical: "middle",
        horizontal: "center",
      };

      worksheet.views = [{ state: "frozen", ySplit: 1 }];

      worksheet.autoFilter = {
        from: "A1",
        to: `${String.fromCharCode(64 + worksheet.columnCount)}1`,
      };
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="relatorio-jardim.xlsx"',
    );

    await workbook.xlsx.write(res);
    res.end();
  }),
);

// ==================================================
// ERROS
// ==================================================

app.use((err, _req, res, _next) => {
  console.error("ERRO NO SERVIDOR:", err);

  if (res.headersSent) return;

  res.status(500).json({
    erro: err.sqlMessage || err.message || "Erro interno.",
  });
});

// ==================================================
// ESTRUTURA DO BANCO
// ==================================================

async function ensureDatabaseStructure() {
  const [columns] = await pool.query(`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'plantas'
      AND COLUMN_NAME = 'observacoes'
  `);

  if (!columns.length) {
    await pool.query("ALTER TABLE plantas ADD COLUMN observacoes TEXT NULL");

    console.log("Coluna observacoes adicionada.");
  }
}

// ==================================================
// INICIAR SERVIDOR
// ==================================================

async function start() {
  try {
    await pool.query("SELECT 1");

    console.log("MySQL conectado com sucesso.");

    await ensureDatabaseStructure();

    const server = app.listen(PORT, () => {
      console.log(`Sistema Jardim: http://localhost:${PORT}`);
    });

    server.on("error", (error) => {
      console.error("Erro ao iniciar servidor:", error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error(
      "Não foi possível iniciar:",
      error.sqlMessage || error.message,
    );

    process.exit(1);
  }
}

start();
