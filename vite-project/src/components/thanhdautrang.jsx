import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/quanlygiohang";
import { useAuth } from "../context/quanlydangnhap";

export default function Header() {
  const { totalItems } = useCart();
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header style={styles.header}>
      <Link to="/" style={styles.logo}>
        👟 VĂN TÀI STORE
      </Link>

      <nav style={styles.nav}>
        <Link to="/" style={styles.link}>
          Trang chủ
        </Link>
        <Link to="/cart" style={styles.link}>
          Giỏ hàng ({totalItems})
        </Link>
        <Link to="/orders" style={styles.link}>
          {currentUser?.role === "admin" ? "Quản lý đơn hàng" : "Lịch sử đơn"}
        </Link>

        {/* Chỉ hiện nút Quản lý nếu là Admin */}
        {currentUser?.role === "admin" && (
          <Link to="/admin" style={styles.adminBtn}>
            Quản lý (Admin)
          </Link>
        )}

        {currentUser ? (
          <div style={styles.userBox}>
            <span style={{ fontSize: "14px", color: "#93c5fd" }}>
              Chào, <strong>{currentUser.fullName}</strong>
            </span>
            <button onClick={handleLogout} style={styles.logoutBtn}>
              Đăng xuất
            </button>
          </div>
        ) : (
          <div style={styles.userBox}>
            <Link to="/login" style={styles.link}>
              Đăng nhập
            </Link>
            <Link to="/register" style={styles.registerBtn}>
              Đăng ký
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 32px",
    backgroundColor: "#111827",
    color: "#ffffff",
    flexWrap: "wrap",
    gap: "12px",
  },
  logo: {
    fontSize: "20px",
    fontWeight: "bold",
    color: "#ffffff",
    textDecoration: "none",
  },
  nav: { display: "flex", gap: "18px", alignItems: "center", flexWrap: "wrap" },
  link: { color: "#e5e7eb", textDecoration: "none", fontSize: "15px" },
  adminBtn: {
    backgroundColor: "#2563eb",
    color: "#ffffff",
    padding: "7px 12px",
    borderRadius: "6px",
    textDecoration: "none",
    fontSize: "14px",
    fontWeight: "500",
  },
  registerBtn: {
    backgroundColor: "#16a34a",
    color: "#ffffff",
    padding: "7px 12px",
    borderRadius: "6px",
    textDecoration: "none",
    fontSize: "14px",
    fontWeight: "500",
  },
  userBox: { display: "flex", gap: "12px", alignItems: "center" },
  logoutBtn: {
    backgroundColor: "#dc2626",
    color: "#fff",
    border: "none",
    padding: "6px 10px",
    borderRadius: "6px",
    cursor: "pointer",
    fontSize: "13px",
  },
};
