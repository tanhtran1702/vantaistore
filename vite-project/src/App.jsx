import { HashRouter, Routes, Route, Link } from "react-router-dom";
import { StoreProvider } from "./context/quanlycuahang";
import { CartProvider } from "./context/quanlygiohang";
import { AuthProvider, useAuth } from "./context/quanlydangnhap";
import Header from "./components/thanhdautrang";
import Home from "./pages/Home";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/tranggiohang";
import Admin from "./pages/Admin";
import Login from "./pages/Login";
import Register from "./pages/Register";
import LichSuDatHang from "./pages/LichSuDatHang";

function AdminRoute() {
  const { currentUser } = useAuth();
  if (!currentUser || currentUser.role !== "admin") {
    return (
      <div style={{ textAlign: "center", padding: "40px 0" }}>
        <h2>Bạn không có quyền truy cập trang Quản trị!</h2>
        <p>Chỉ tài khoản Admin mới được phép vào khu vực này.</p>
        <Link to="/login" style={{ color: "#2563eb", fontWeight: "bold" }}>
          Đăng nhập tài khoản Admin
        </Link>
      </div>
    );
  }
  return <Admin />;
}

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <CartProvider>
          <HashRouter>
            <Header />
            <main
              style={{ maxWidth: "1200px", margin: "0 auto", padding: "24px" }}
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/product/:id" element={<ProductDetail />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/orders" element={<LichSuDatHang />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/admin" element={<AdminRoute />} />
              </Routes>
            </main>
          </HashRouter>
        </CartProvider>
      </StoreProvider>
    </AuthProvider>
  );
}
