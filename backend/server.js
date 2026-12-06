require("dotenv").config();
const express = require("express");
const cors = require("cors");
const sql = require("mssql");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 5000;

const db = sql.connect({
  user: process.env.DB_USER || "sa",
  password: process.env.DB_PASSWORD || "123",
  server: process.env.DB_SERVER || "localhost",
  port: Number(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || "vantai_store",
  options: {
    encrypt: false,
    trustServerCertificate: true,
  },
});

db.then(() => console.log("✅ Đã kết nối SQL Server (vantai_store)")).catch(
  (err) => console.error("❌ Lỗi kết nối SQL:", err.message),
);

// 1. Lấy danh sách tài khoản
app.get("/api/users", async (req, res) => {
  try {
    const pool = await db;
    const rs = await pool
      .request()
      .query(
        "SELECT id, full_name, email, role, created_at FROM users ORDER BY id ASC",
      );
    res.json(rs.recordset);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2. Lấy danh sách giày dép kèm tồn kho theo size từ SQL Server
app.get("/api/shoes", async (req, res) => {
  try {
    const pool = await db;
    const productsRs = await pool
      .request()
      .query("SELECT * FROM products ORDER BY id ASC");
    const variantsRs = await pool
      .request()
      .query(
        "SELECT product_id, size, stock FROM product_variants ORDER BY size ASC",
      );

    const variantsByProduct = {};
    for (const v of variantsRs.recordset) {
      if (!variantsByProduct[v.product_id]) {
        variantsByProduct[v.product_id] = [];
      }
      variantsByProduct[v.product_id].push({ size: v.size, stock: v.stock });
    }

    const shoes = productsRs.recordset.map((p) => {
      const variants = variantsByProduct[p.id] || [];
      const sizes = {};
      for (const v of variants) {
        sizes[v.size] = v.stock;
      }
      return { ...p, sizes, variants };
    });

    res.json(shoes);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 3. Lấy danh sách đơn hàng kèm chi tiết sản phẩm
app.get("/api/orders", async (req, res) => {
  try {
    const pool = await db;
    const ordersRs = await pool
      .request()
      .query("SELECT * FROM orders ORDER BY created_at DESC");
    const itemsRs = await pool.request().query("SELECT * FROM order_items");

    const itemsByOrder = {};
    for (const item of itemsRs.recordset) {
      if (!itemsByOrder[item.order_id]) {
        itemsByOrder[item.order_id] = [];
      }
      itemsByOrder[item.order_id].push(item);
    }

    const orders = ordersRs.recordset.map((o) => ({
      ...o,
      items: itemsByOrder[o.id] || [],
    }));

    res.json(orders);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 4. Đăng ký -> tự động thêm vào bảng users trong SQL Server
app.post("/api/auth/register", async (req, res) => {
  try {
    const { full_name, email, password } = req.body;
    const cleanEmail = (email || "").trim().toLowerCase();
    const pool = await db;

    const check = await pool
      .request()
      .input("email", sql.NVarChar, cleanEmail)
      .query("SELECT id FROM users WHERE LOWER(email) = @email");

    if (check.recordset.length > 0) {
      return res.status(409).json({ message: "Email này đã được đăng ký!" });
    }

    const rs = await pool
      .request()
      .input("name", sql.NVarChar, full_name)
      .input("email", sql.NVarChar, cleanEmail)
      .input("pass", sql.NVarChar, password).query(`
        INSERT INTO users (full_name, email, password, role)
        OUTPUT INSERTED.id, INSERTED.full_name, INSERTED.email, INSERTED.role
        VALUES (@name, @email, @pass, 'user')
      `);

    console.log("➕ Đã lưu tài khoản mới vào SQL:", cleanEmail);
    res
      .status(201)
      .json({ message: "Đăng ký thành công!", user: rs.recordset[0] });
  } catch (e) {
    console.error("Lỗi đăng ký:", e.message);
    res.status(500).json({ message: "Lỗi máy chủ khi lưu vào SQL!" });
  }
});

// 5. Đăng nhập từ SQL Server
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const pool = await db;
    const rs = await pool
      .request()
      .input("email", sql.NVarChar, (email || "").trim().toLowerCase())
      .input("pass", sql.NVarChar, password)
      .query(
        "SELECT id, full_name, email, role FROM users WHERE LOWER(email)=@email AND password=@pass",
      );

    if (!rs.recordset.length) {
      return res
        .status(401)
        .json({ message: "Email hoặc mật khẩu không đúng!" });
    }
    res.json(rs.recordset[0]);
  } catch (e) {
    res.status(500).json({ message: "Lỗi đăng nhập!" });
  }
});

app.listen(PORT, () =>
  console.log(`🚀 Server chạy tại http://localhost:${PORT}`),
);
