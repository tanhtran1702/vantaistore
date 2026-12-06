import { Link } from "react-router-dom";
import { formatVND } from "../utils/formatCurrency";

export default function ProductCard({ shoe }) {
  const totalStock = shoe.variants.reduce((sum, v) => sum + v.stock, 0);

  return (
    <div style={styles.card}>
      <img src={shoe.image} alt={shoe.name} style={styles.image} />
      <div style={styles.body}>
        <span style={styles.brand}>
          {shoe.brand} • {shoe.category}
        </span>
        <h3 style={styles.title}>{shoe.name}</h3>
        <p style={styles.price}>{formatVND(shoe.price)}</p>
        <p style={styles.stock}>
          {totalStock > 0 ? `Còn ${totalStock} đôi` : "Hết hàng"}
        </p>
        <Link to={`/product/${shoe.id}`} style={styles.button}>
          Xem chi tiết & Chọn size
        </Link>
      </div>
    </div>
  );
}

const styles = {
  card: {
    border: "1px solid #e5e7eb",
    borderRadius: "10px",
    overflow: "hidden",
    backgroundColor: "#fff",
    display: "flex",
    flexDirection: "column",
  },
  image: {
    width: "100%",
    height: "200px",
    objectFit: "cover",
  },
  body: {
    padding: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    flex: 1,
  },
  brand: { fontSize: "12px", color: "#6b7280", textTransform: "uppercase" },
  title: { fontSize: "16px", margin: 0, color: "#111827" },
  price: { fontSize: "16px", fontWeight: "bold", color: "#dc2626", margin: 0 },
  stock: { fontSize: "13px", color: "#059669", margin: 0 },
  button: {
    marginTop: "auto",
    textAlign: "center",
    backgroundColor: "#111827",
    color: "#fff",
    padding: "10px",
    borderRadius: "6px",
    textDecoration: "none",
    fontSize: "14px",
  },
};
