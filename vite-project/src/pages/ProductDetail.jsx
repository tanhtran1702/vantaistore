import { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/quanlycuahang";
import { useCart } from "../context/quanlygiohang";
import { useAuth } from "../context/quanlydangnhap";
import { formatVND } from "../utils/formatCurrency";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { shoes } = useStore();
  const { addToCart } = useCart();
  const { currentUser } = useAuth();

  const [selectedSize, setSelectedSize] = useState(null);
  const [quantity, setQuantity] = useState(1);

  const shoe = shoes.find((item) => item.id === Number(id));

  if (!shoe) {
    return (
      <div>
        <h2>Không tìm thấy sản phẩm!</h2>
        <Link to="/">Quay lại trang chủ</Link>
      </div>
    );
  }

  const selectedVariant = shoe.variants.find((v) => v.size === selectedSize);
  const maxStock = selectedVariant ? selectedVariant.stock : 99;

  const handleQuantityChange = (e) => {
    const val = e.target.value;
    if (val === "") {
      setQuantity("");
      return;
    }
    const num = parseInt(val, 10);
    if (!isNaN(num)) {
      setQuantity(num);
    }
  };

  const handleQuantityBlur = () => {
    const num = Number(quantity);
    if (!num || num < 1) {
      setQuantity(1);
    } else if (selectedVariant && num > selectedVariant.stock) {
      setQuantity(selectedVariant.stock);
    }
  };

  // Kiểm tra chung cho cả "Thêm vào giỏ hàng" và "Mua ngay"
  const validateBeforeBuy = () => {
    if (!currentUser) {
      alert("Vui lòng đăng nhập hoặc đăng ký tài khoản để mua hàng!");
      navigate("/login");
      return null;
    }

    if (!selectedSize) {
      alert("Vui lòng chọn size giày trước khi tiếp tục!");
      return null;
    }

    const qty = Number(quantity);
    if (!qty || qty < 1) {
      alert("Số lượng phải lớn hơn hoặc bằng 1!");
      setQuantity(1);
      return null;
    }

    if (selectedVariant && qty > selectedVariant.stock) {
      alert(
        `Size ${selectedSize} chỉ còn ${selectedVariant.stock} đôi trong kho!`,
      );
      setQuantity(selectedVariant.stock);
      return null;
    }

    return qty;
  };

  const handleAddToCart = () => {
    const qty = validateBeforeBuy();
    if (!qty) return;

    addToCart(shoe, selectedSize, qty);
    alert(
      `Đã thêm ${qty} đôi ${shoe.name} (Size ${selectedSize}) vào giỏ hàng!`,
    );
  };

  const handleBuyNow = () => {
    const qty = validateBeforeBuy();
    if (!qty) return;

    addToCart(shoe, selectedSize, qty);
    navigate("/cart");
  };

  return (
    <div>
      <Link to="/" style={{ color: "#2563eb", textDecoration: "none" }}>
        ← Quay lại danh sách
      </Link>

      <div style={styles.container}>
        <img src={shoe.image} alt={shoe.name} style={styles.image} />

        <div style={styles.info}>
          <span style={styles.brand}>
            {shoe.brand} • {shoe.category}
          </span>
          <h1 style={{ margin: "8px 0" }}>{shoe.name}</h1>
          <p style={styles.price}>{formatVND(shoe.price)}</p>
          <p style={styles.desc}>{shoe.description}</p>

          {/* Chọn Size */}
          <div style={{ margin: "20px 0 16px" }}>
            <p style={{ fontWeight: "bold", marginBottom: "8px" }}>
              Chọn Size:
            </p>
            <div style={styles.sizeList}>
              {shoe.variants.map((v) => {
                const isOutOfStock = v.stock === 0;
                const isSelected = selectedSize === v.size;
                return (
                  <button
                    key={v.size}
                    disabled={isOutOfStock}
                    onClick={() => {
                      setSelectedSize(v.size);
                      if (Number(quantity) > v.stock) {
                        setQuantity(v.stock > 0 ? v.stock : 1);
                      }
                    }}
                    style={{
                      ...styles.sizeBtn,
                      backgroundColor: isSelected ? "#111827" : "#fff",
                      color: isSelected ? "#fff" : "#111827",
                      opacity: isOutOfStock ? 0.4 : 1,
                      cursor: isOutOfStock ? "not-allowed" : "pointer",
                      textDecoration: isOutOfStock ? "line-through" : "none",
                    }}
                  >
                    {v.size} ({v.stock})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nhập số lượng */}
          <div style={{ marginBottom: "20px" }}>
            <p style={{ fontWeight: "bold", marginBottom: "8px" }}>Số lượng:</p>
            <div style={styles.qtyRow}>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.max(1, (Number(q) || 1) - 1))
                }
                style={styles.qtyBtn}
              >
                -
              </button>

              <input
                type="number"
                min="1"
                max={maxStock}
                value={quantity}
                onChange={handleQuantityChange}
                onBlur={handleQuantityBlur}
                style={styles.qtyInput}
              />

              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => {
                    const next = (Number(q) || 1) + 1;
                    return selectedVariant ? Math.min(maxStock, next) : next;
                  })
                }
                style={styles.qtyBtn}
              >
                +
              </button>

              {selectedVariant && (
                <span style={{ fontSize: "13px", color: "#6b7280" }}>
                  (Còn {selectedVariant.stock} đôi có sẵn)
                </span>
              )}
            </div>
          </div>

          {/* Cụm nút hành động */}
          <div style={styles.actionRow}>
            <button onClick={handleAddToCart} style={styles.addBtn}>
              Thêm vào giỏ hàng
            </button>
            <button onClick={handleBuyNow} style={styles.buyNowBtn}>
              Mua ngay
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    gap: "32px",
    marginTop: "20px",
    flexWrap: "wrap",
  },
  image: {
    width: "400px",
    maxWidth: "100%",
    height: "360px",
    objectFit: "cover",
    borderRadius: "10px",
  },
  info: { flex: 1, minWidth: "280px" },
  brand: { color: "#6b7280", textTransform: "uppercase", fontSize: "13px" },
  price: { fontSize: "24px", fontWeight: "bold", color: "#dc2626" },
  desc: { color: "#374151", lineHeight: "1.6" },
  sizeList: { display: "flex", gap: "10px", flexWrap: "wrap" },
  sizeBtn: {
    padding: "10px 16px",
    border: "1px solid #111827",
    borderRadius: "6px",
    fontWeight: "bold",
  },
  qtyRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  qtyBtn: {
    width: "36px",
    height: "36px",
    padding: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    color: "#111827",
    borderRadius: "6px",
    fontSize: "18px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  qtyInput: {
    width: "64px",
    height: "36px",
    textAlign: "center",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "15px",
    fontWeight: "bold",
    backgroundColor: "#fff",
    color: "#111827",
  },
  actionRow: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
  },
  addBtn: {
    flex: 1,
    minWidth: "160px",
    padding: "14px",
    backgroundColor: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  buyNowBtn: {
    flex: 1,
    minWidth: "160px",
    padding: "14px",
    backgroundColor: "#dc2626",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
};
