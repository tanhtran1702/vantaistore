const sql = require("mssql/msnodesqlv8");

const SERVER = "TANHTRAN\\SQLEXPRESS";
const DATABASE = "vantai_store";

const connectionStrings = [
  `Driver={ODBC Driver 17 for SQL Server};Server=${SERVER};Database=${DATABASE};Trusted_Connection=Yes;TrustServerCertificate=Yes;`,
  `Driver={ODBC Driver 18 for SQL Server};Server=${SERVER};Database=${DATABASE};Trusted_Connection=Yes;TrustServerCertificate=Yes;`,
  `Driver={SQL Server};Server=${SERVER};Database=${DATABASE};Trusted_Connection=Yes;`,
];

async function connectDB() {
  for (const connStr of connectionStrings) {
    try {
      const pool = await new sql.ConnectionPool({
        connectionString: connStr,
        driver: "msnodesqlv8",
      }).connect();
      console.log("✅ Đã kết nối SQL Server thành công!");
      return pool;
    } catch (err) {
      if (!err.message.includes("Data source name not found")) {
        console.error("❌ Lỗi kết nối SQL Server:", err.message);
        throw err;
      }
    }
  }
  throw new Error("Không tìm thấy ODBC Driver cho SQL Server trên máy.");
}

const poolPromise = connectDB().catch((err) => {
  console.error("❌ Kết nối thất bại:", err.message);
});

module.exports = { sql, poolPromise };
