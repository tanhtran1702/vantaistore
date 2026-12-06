import { useState } from "react";
import { useStore } from "../context/quanlycuahang";
import ProductCard from "../components/thesanpham";

export default function Home() {
  const { shoes } = useStore();
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("ALL");
  const [selectedSize, setSelectedSize] = useState("ALL");

  const brands = ["ALL", "Nike", "Adidas", "Converse", "Vans"];
  const sizes = ["ALL", 37, 38, 39, 40, 41, 42];

  // Lọc giày theo tên, hãng và size còn hàng
  const filteredShoes = shoes.filter((shoe) => {
    const matchName = shoe.name.toLowerCase().includes(search.toLowerCase());
    const matchBrand = selectedBrand === "ALL" || shoe.brand === selectedBrand;
    const matchSize =
      selectedSize === "ALL" ||
      shoe.variants.some((v) => v.size === Number(selectedSize) && v.stock > 0);

    return matchName && matchBrand && matchSize;
  });

  return (
    <div>
      <h1 style={{ marginBottom: "16px" }}>Danh sách Giày Dép</h1>

      {/* Thanh tìm kiếm & Bộ lọc */}
      <div style={styles.filterBar}>
        <input
          type="text"
          placeholder="Tìm tên giày..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={styles.input}
        />

        <select
          value={selectedBrand}
          onChange={(e) => setSelectedBrand(e.target.value)}
          style={styles.select}
        >
          {brands.map((b) => (
            <option key={b} value={b}>
              {b === "ALL" ? "Tất cả hãng" : b}
            </option>
          ))}
        </select>

        <select
          value={selectedSize}
          onChange={(e) => setSelectedSize(e.target.value)}
          style={styles.select}
        >
          {sizes.map((s) => (
            <option key={s} value={s}>
              {s === "ALL" ? "Tất cả size" : `Size ${s}`}
            </option>
          ))}
        </select>
      </div>

      {/* Lưới hiển thị giày */}
      {filteredShoes.length === 0 ? (
        <p>Không tìm thấy đôi giày nào phù hợp.</p>
      ) : (
        <div style={styles.grid}>
          {filteredShoes.map((shoe) => (
            <ProductCard key={shoe.id} shoe={shoe} />
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  filterBar: {
    display: "flex",
    gap: "12px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },
  input: {
    padding: "10px 14px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    flex: "1",
    minWidth: "200px",
  },
  select: {
    padding: "10px 14px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
    gap: "20px",
  },
};
