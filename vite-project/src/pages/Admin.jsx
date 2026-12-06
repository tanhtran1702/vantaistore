import { useState } from "react";
import { useStore } from "../context/quanlycuahang";
import { useAuth } from "../context/quanlydangnhap";
import { formatVND } from "../utils/formatCurrency";

const DEFAULT_BRANDS = [
  "Nike",
  "Adidas",
  "Converse",
  "Vans",
  "Puma",
  "New Balance",
  "Biti's",
];

const ORDER_STATUSES = [
  "Tất cả",
  "Chờ duyệt tiền QR",
  "Chờ xác nhận",
  "Đang giao",
  "Đã giao",
  "Đã hủy",
];

const VALID_TRANSITIONS = {
  "Chờ xác nhận": ["Đang giao", "Đã hủy"],
  "Đang giao": ["Đã giao", "Đã hủy"],
  "Đã giao": [],
  "Đã hủy": [],
};

const PAYMENT_STATUS_STYLES = {
  "Đã thanh toán": { backgroundColor: "#dcfce7", color: "#15803d" },
  "Chờ xác nhận chuyển khoản": { backgroundColor: "#ffedd5", color: "#c2410c" },
  "Thanh toán khi nhận hàng": { backgroundColor: "#f3f4f6", color: "#4b5563" },
};

const EMPTY_FORM = {
  name: "",
  brand: "Nike",
  category: "Sneaker",
  price: "",
  image: "",
  description: "",
  s38: 5,
  s39: 5,
  s40: 5,
  s41: 5,
  s42: 5,
};

const normalizeStatus = (status) =>
  status === "Hoàn thành" ? "Đã giao" : status;

const getOrderPaymentInfo = (order) => {
  const currentStatus = normalizeStatus(order.status);
  const paymentMethod = order.paymentMethod || "COD";
  const paymentStatus =
    order.paymentStatus ||
    (currentStatus === "Đã giao"
      ? "Đã thanh toán"
      : "Thanh toán khi nhận hàng");
  return { currentStatus, paymentMethod, paymentStatus };
};

export default function Admin() {
  const {
    shoes,
    orders,
    addShoe,
    updateShoe,
    deleteShoe,
    updateStock,
    confirmOrderPayment,
    updateOrderStatus,
    resetDemoData,
  } = useStore();

  const { users } = useAuth();

  const [activeTab, setActiveTab] = useState("products");
  const [orderFilter, setOrderFilter] = useState("Tất cả");
  const [isCustomBrand, setIsCustomBrand] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [copiedId, setCopiedId] = useState("");

  const totalStock = shoes.reduce(
    (sum, s) => sum + s.variants.reduce((vSum, v) => vSum + v.stock, 0),
    0,
  );

  const totalRevenue = orders
    .filter((o) => normalizeStatus(o.status) !== "Đã hủy")
    .reduce((sum, o) => sum + o.totalPrice, 0);

  const paidRevenue = orders
    .filter((o) => {
      const { currentStatus, paymentStatus } = getOrderPaymentInfo(o);
      return currentStatus !== "Đã hủy" && paymentStatus === "Đã thanh toán";
    })
    .reduce((sum, o) => sum + o.totalPrice, 0);

  const pendingCount = orders.filter(
    (o) => normalizeStatus(o.status) === "Chờ xác nhận",
  ).length;

  const isPendingQRPayment = (order) => {
    const { currentStatus, paymentMethod, paymentStatus } =
      getOrderPaymentInfo(order);
    return (
      paymentMethod === "QR" &&
      paymentStatus !== "Đã thanh toán" &&
      currentStatus !== "Đã hủy"
    );
  };

  const pendingQRCount = orders.filter(isPendingQRPayment).length;

  const filteredOrders =
    orderFilter === "Tất cả"
      ? orders
      : orderFilter === "Chờ duyệt tiền QR"
        ? orders.filter(isPendingQRPayment)
        : orders.filter((o) => normalizeStatus(o.status) === orderFilter);

  const countByStatus = (status) => {
    if (status === "Tất cả") return orders.length;
    if (status === "Chờ duyệt tiền QR") return pendingQRCount;
    return orders.filter((o) => normalizeStatus(o.status) === status).length;
  };

  const getUserOrderStats = (user) => {
    const userEmail = String(user.email || "").toLowerCase();
    const userOrders = orders.filter(
      (o) =>
        (o.userEmail && String(o.userEmail).toLowerCase() === userEmail) ||
        (o.userId !== null && o.userId === user.id),
    );
    const totalSpent = userOrders
      .filter((o) => normalizeStatus(o.status) !== "Đã hủy")
      .reduce((sum, o) => sum + (o.totalPrice || 0), 0);

    return { count: userOrders.length, totalSpent };
  };

  const handleCopyTransferCode = (text, orderId) => {
    navigator.clipboard.writeText(String(text));
    setCopiedId(orderId);
    setTimeout(() => setCopiedId(""), 2000);
  };

  const handleConfirmQRPayment = async (order) => {
    const confirmed = window.confirm(
      `Xác nhận đã nhận đủ ${formatVND(order.totalPrice)} qua MB Bank cho đơn #${order.id}?\nNội dung CK: ${order.transferContent || "Không có"}`,
    );
    if (!confirmed) return;

    const ok = await confirmOrderPayment(order.id);
    if (!ok) {
      alert("Không thể xác nhận thanh toán cho đơn hàng này!");
    }
  };

  const handleChangeOrderStatus = async (orderId, nextStatus) => {
    const ok = await updateOrderStatus(orderId, nextStatus);
    if (!ok) {
      alert(
        "Không thể chuyển thẳng sang trạng thái này! (Hãy chuyển 'Chờ xác nhận' -> 'Đang giao' -> 'Đã giao')",
      );
    }
  };

  const handleCopyData = async () => {
    const code = `export const initialShoes = ${JSON.stringify(shoes, null, 2)};\n`;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const el = document.createElement("textarea");
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    alert(
      "Đã copy toàn bộ danh sách giày dép! Hãy mở file src/data/shoes.js, bấm Ctrl + A rồi Ctrl + V để dán đè.",
    );
  };

  const handleBrandSelect = (e) => {
    const val = e.target.value;
    if (val === "__OTHER__") {
      setIsCustomBrand(true);
      setForm({ ...form, brand: "" });
    } else {
      setIsCustomBrand(false);
      setForm({ ...form, brand: val });
    }
  };

  const handleStartEdit = (shoe) => {
    const isKnownBrand = DEFAULT_BRANDS.includes(shoe.brand);
    const getStock = (sz) =>
      shoe.variants.find((v) => v.size === sz)?.stock ?? 0;

    setEditingId(shoe.id);
    setIsCustomBrand(!isKnownBrand);
    setForm({
      name: shoe.name,
      brand: shoe.brand,
      category: shoe.category,
      price: Number(shoe.price).toLocaleString("vi-VN"),
      image: shoe.image,
      description: shoe.description || "",
      s38: getStock(38),
      s39: getStock(39),
      s40: getStock(40),
      s41: getStock(41),
      s42: getStock(42),
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setIsCustomBrand(false);
    setForm(EMPTY_FORM);
  };

  const handleSubmitShoe = (e) => {
    e.preventDefault();
    const cleanPrice = Number(String(form.price).replace(/\D/g, ""));
    if (!form.name.trim() || !form.brand.trim() || !cleanPrice) {
      alert("Vui lòng nhập đầy đủ tên sản phẩm, hãng và giá bán!");
      return;
    }

    const existingShoe = shoes.find((s) => s.id === editingId);
    const extraVariants = (existingShoe?.variants || []).filter(
      (v) => ![38, 39, 40, 41, 42].includes(v.size),
    );

    const shoePayload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      price: cleanPrice,
      image:
        form.image.trim() ||
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&q=80",
      description: form.description.trim() || "Mẫu giày dép mới nhập kho.",
      variants: [
        ...extraVariants,
        { size: 38, stock: Number(form.s38) || 0 },
        { size: 39, stock: Number(form.s39) || 0 },
        { size: 40, stock: Number(form.s40) || 0 },
        { size: 41, stock: Number(form.s41) || 0 },
        { size: 42, stock: Number(form.s42) || 0 },
      ],
    };

    if (editingId !== null) {
      updateShoe(editingId, shoePayload);
      alert("Đã cập nhật thông tin sản phẩm!");
    } else {
      addShoe(shoePayload);
      alert("Đã thêm mẫu mới vào kho!");
    }

    handleCancelEdit();
  };

  return (
    <div>
      <div style={styles.topHeader}>
        <h1 style={{ margin: 0 }}>Trang Quản Trị Cửa Hàng</h1>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button onClick={handleCopyData} style={styles.copyBtn}>
            Copy dữ liệu lưu vào code
          </button>
          <button onClick={resetDemoData} style={styles.resetBtn}>
            Khôi phục dữ liệu mẫu
          </button>
        </div>
      </div>

      {/* Thẻ thống kê tổng quan */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Tổng mẫu giày dép</span>
          <strong style={styles.statValue}>{shoes.length} mẫu</strong>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Tổng tồn kho</span>
          <strong style={styles.statValue}>{totalStock} đôi</strong>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Tổng đơn hàng</span>
          <strong style={styles.statValue}>{orders.length} đơn</strong>
          <div
            style={{
              fontSize: "13px",
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            {pendingCount > 0 && (
              <span style={{ color: "#d97706", fontWeight: "600" }}>
                {pendingCount} chờ xác nhận
              </span>
            )}
            {pendingQRCount > 0 && (
              <span style={{ color: "#c2410c", fontWeight: "600" }}>
                • {pendingQRCount} chờ duyệt QR
              </span>
            )}
          </div>
        </div>
        <div style={styles.statCard}>
          <span style={styles.statLabel}>Doanh thu dự kiến</span>
          <strong style={{ ...styles.statValue, color: "#16a34a" }}>
            {formatVND(totalRevenue)}
          </strong>
          <span
            style={{ fontSize: "13px", color: "#059669", fontWeight: "600" }}
          >
            Đã thu thực tế: {formatVND(paidRevenue)}
          </span>
        </div>
      </div>

      {/* Nút chuyển Tab */}
      <div style={styles.tabs}>
        <button
          onClick={() => setActiveTab("products")}
          style={{
            ...styles.tabBtn,
            backgroundColor: activeTab === "products" ? "#111827" : "#e5e7eb",
            color: activeTab === "products" ? "#fff" : "#111827",
          }}
        >
          Quản lý Giày Dép & Tồn kho ({shoes.length})
        </button>
        <button
          onClick={() => setActiveTab("orders")}
          style={{
            ...styles.tabBtn,
            backgroundColor: activeTab === "orders" ? "#111827" : "#e5e7eb",
            color: activeTab === "orders" ? "#fff" : "#111827",
          }}
        >
          Quản lý Đơn hàng ({orders.length})
          {pendingQRCount > 0 ? ` • ${pendingQRCount} QR mới` : ""}
        </button>
        <button
          onClick={() => setActiveTab("users")}
          style={{
            ...styles.tabBtn,
            backgroundColor: activeTab === "users" ? "#111827" : "#e5e7eb",
            color: activeTab === "users" ? "#fff" : "#111827",
          }}
        >
          Quản lý Khách hàng ({users.length})
        </button>
      </div>

      {/* TAB 1: QUẢN LÝ GIÀY DÉP & TỒN KHO */}
      {activeTab === "products" && (
        <div>
          <form
            onSubmit={handleSubmitShoe}
            style={{
              ...styles.addForm,
              borderColor: editingId !== null ? "#2563eb" : "#d1d5db",
              backgroundColor: editingId !== null ? "#eff6ff" : "#f9fafb",
            }}
          >
            <h3 style={{ marginTop: 0 }}>
              {editingId !== null
                ? `✏️ Đang sửa: ${form.name}`
                : "+ Thêm mẫu giày dép mới"}
            </h3>
            <div style={styles.formRow}>
              <input
                type="text"
                placeholder="Tên giày / dép (VD: MLB Chunky)"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                style={styles.input}
              />

              {isCustomBrand ? (
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Nhập tên hãng mới..."
                    value={form.brand}
                    onChange={(e) =>
                      setForm({ ...form, brand: e.target.value })
                    }
                    style={{
                      ...styles.input,
                      flex: 1,
                      minWidth: 0,
                      borderColor: "#2563eb",
                    }}
                  />
                  <button
                    type="button"
                    title="Quay lại danh sách hãng"
                    onClick={() => {
                      setIsCustomBrand(false);
                      setForm({ ...form, brand: "Nike" });
                    }}
                    style={styles.cancelBrandBtn}
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <select
                  value={form.brand}
                  onChange={handleBrandSelect}
                  style={styles.input}
                >
                  {DEFAULT_BRANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="__OTHER__">+ Nhập hãng khác...</option>
                </select>
              )}

              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                style={styles.input}
              >
                <option value="Sneaker">Sneaker</option>
                <option value="Chạy bộ">Chạy bộ</option>
                <option value="Dép">Dép</option>
                <option value="Sandal">Sandal</option>
              </select>

              <input
                type="text"
                placeholder="Giá bán (VD: 4.450.000)"
                value={form.price}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "");
                  const formatted = digits
                    ? Number(digits).toLocaleString("vi-VN")
                    : "";
                  setForm({ ...form, price: formatted });
                }}
                style={styles.input}
              />

              <input
                type="text"
                placeholder="Link ảnh (bỏ trống sẽ dùng ảnh mặc định)"
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                style={styles.input}
              />
            </div>

            <textarea
              rows={2}
              placeholder="Mô tả chi tiết sản phẩm (VD: Thiết kế cổ điển, da tổng hợp cao cấp, dễ phối đồ đi học và đi chơi.)"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              style={styles.textarea}
            />

            <div style={styles.sizeInputs}>
              <span>Số lượng theo Size:</span>
              {[38, 39, 40, 41, 42].map((sz) => (
                <label key={sz} style={{ fontSize: "14px" }}>
                  Size {sz}:{" "}
                  <input
                    type="number"
                    min="0"
                    value={form[`s${sz}`]}
                    onChange={(e) =>
                      setForm({ ...form, [`s${sz}`]: e.target.value })
                    }
                    style={{ width: "50px", padding: "4px" }}
                  />
                </label>
              ))}

              <div style={{ marginLeft: "auto", display: "flex", gap: "8px" }}>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    style={styles.cancelEditBtn}
                  >
                    Hủy sửa
                  </button>
                )}
                <button type="submit" style={styles.submitBtn}>
                  {editingId !== null ? "Lưu thay đổi" : "Lưu mẫu giày"}
                </button>
              </div>
            </div>
          </form>

          {/* Danh sách giày & chỉnh tồn kho từng size */}
          <div
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            {shoes.map((shoe) => (
              <div key={shoe.id} style={styles.productRow}>
                <img src={shoe.image} alt={shoe.name} style={styles.thumb} />
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: "0 0 4px 0" }}>
                    {shoe.name}{" "}
                    <span style={{ color: "#6b7280", fontWeight: "normal" }}>
                      ({shoe.brand} • {shoe.category})
                    </span>
                  </h4>
                  <p
                    style={{
                      margin: "0 0 6px 0",
                      color: "#dc2626",
                      fontWeight: "bold",
                    }}
                  >
                    {formatVND(shoe.price)}
                  </p>
                  <p
                    style={{
                      margin: "0 0 10px 0",
                      fontSize: "13px",
                      color: "#4b5563",
                    }}
                  >
                    {shoe.description}
                  </p>

                  <div
                    style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
                  >
                    {shoe.variants.map((v) => (
                      <div key={v.size} style={styles.variantBox}>
                        <span>Size {v.size}: </span>
                        <button
                          onClick={() => updateStock(shoe.id, v.size, -1)}
                          style={styles.miniBtn}
                        >
                          -
                        </button>
                        <strong style={{ margin: "0 6px" }}>{v.stock}</strong>
                        <button
                          onClick={() => updateStock(shoe.id, v.size, 1)}
                          style={styles.miniBtn}
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    onClick={() => handleStartEdit(shoe)}
                    style={styles.editBtn}
                  >
                    Sửa
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Xóa "${shoe.name}"?`)) {
                        if (editingId === shoe.id) handleCancelEdit();
                        deleteShoe(shoe.id);
                      }
                    }}
                    style={styles.deleteBtn}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ ĐƠN HÀNG */}
      {activeTab === "orders" && (
        <div>
          {/* Bộ lọc trạng thái đơn hàng */}
          <div style={styles.filterBar}>
            {ORDER_STATUSES.map((status) => {
              const isActive = orderFilter === status;
              const isQrTab = status === "Chờ duyệt tiền QR";
              return (
                <button
                  key={status}
                  onClick={() => setOrderFilter(status)}
                  style={{
                    ...styles.filterBtn,
                    backgroundColor: isActive
                      ? isQrTab
                        ? "#c2410c"
                        : "#111827"
                      : isQrTab && pendingQRCount > 0
                        ? "#fff7ed"
                        : "#fff",
                    color: isActive
                      ? "#fff"
                      : isQrTab && pendingQRCount > 0
                        ? "#c2410c"
                        : "#111827",
                    borderColor: isActive
                      ? isQrTab
                        ? "#c2410c"
                        : "#111827"
                      : isQrTab && pendingQRCount > 0
                        ? "#fdba74"
                        : "#d1d5db",
                  }}
                >
                  {status} ({countByStatus(status)})
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <p style={{ color: "#6b7280", padding: "16px 0" }}>
              Chưa có đơn hàng nào trong mục "{orderFilter}".
            </p>
          ) : (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              {filteredOrders.map((order) => {
                const { currentStatus, paymentMethod, paymentStatus } =
                  getOrderPaymentInfo(order);
                const allowedNext = VALID_TRANSITIONS[currentStatus] || [];
                const payBadgeStyle = PAYMENT_STATUS_STYLES[paymentStatus] || {
                  backgroundColor: "#f3f4f6",
                  color: "#4b5563",
                };
                const canConfirmPay =
                  paymentMethod === "QR" &&
                  paymentStatus !== "Đã thanh toán" &&
                  currentStatus !== "Đã hủy";

                return (
                  <div key={order.id} style={styles.orderCard}>
                    <div style={styles.orderHeader}>
                      <div>
                        <strong>Mã đơn: #{order.id}</strong> —{" "}
                        <span style={{ color: "#6b7280", fontSize: "14px" }}>
                          {order.createdAt}
                        </span>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        {canConfirmPay && (
                          <button
                            type="button"
                            onClick={() => handleConfirmQRPayment(order)}
                            style={styles.paidBtn}
                          >
                            Xác nhận đã nhận tiền
                          </button>
                        )}

                        {currentStatus === "Chờ xác nhận" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeOrderStatus(order.id, "Đang giao")
                            }
                            style={styles.confirmBtn}
                          >
                            Xác nhận & Giao hàng
                          </button>
                        )}

                        <select
                          value={currentStatus}
                          disabled={allowedNext.length === 0}
                          onChange={(e) =>
                            handleChangeOrderStatus(order.id, e.target.value)
                          }
                          style={styles.statusSelect}
                        >
                          {[
                            "Chờ xác nhận",
                            "Đang giao",
                            "Đã giao",
                            "Đã hủy",
                          ].map((st) => (
                            <option
                              key={st}
                              value={st}
                              disabled={
                                st !== currentStatus &&
                                !allowedNext.includes(st)
                              }
                            >
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Thông tin thanh toán (COD / QR) */}
                    <div style={styles.paymentInfoRow}>
                      <span>
                        <strong>Phương thức:</strong>{" "}
                        {paymentMethod === "QR"
                          ? "Chuyển khoản QR (MB Bank)"
                          : "Thanh toán khi nhận hàng (COD)"}
                      </span>

                      <span style={{ ...styles.payBadge, ...payBadgeStyle }}>
                        {paymentStatus}
                      </span>

                      {order.paidAt && (
                        <span style={{ fontSize: "12px", color: "#15803d" }}>
                          (Đã thu lúc {order.paidAt})
                        </span>
                      )}

                      {paymentMethod === "QR" && order.transferContent && (
                        <span style={styles.transferTag}>
                          Nội dung CK:{" "}
                          <strong style={{ color: "#1d4ed8" }}>
                            {order.transferContent}
                          </strong>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyTransferCode(
                                order.transferContent,
                                order.id,
                              )
                            }
                            style={styles.miniCopyBtn}
                          >
                            {copiedId === order.id ? "Đã chép" : "Chép"}
                          </button>
                        </span>
                      )}
                    </div>

                    <p style={{ margin: "8px 0", fontSize: "14px" }}>
                      <strong>Khách hàng:</strong>{" "}
                      {order.customer?.fullName ||
                        order.customerName ||
                        "Không rõ"}{" "}
                      | <strong>SĐT:</strong>{" "}
                      {order.customer?.phone ||
                        order.customerPhone ||
                        "Không rõ"}{" "}
                      | <strong>Đ/c:</strong>{" "}
                      {order.customer?.address ||
                        order.customerAddress ||
                        "Không rõ"}
                    </p>

                    <ul
                      style={{
                        margin: "8px 0",
                        paddingLeft: "20px",
                        fontSize: "14px",
                      }}
                    >
                      {(order.items || []).map((item, idx) => (
                        <li key={idx}>
                          {item.name} (Size {item.size}) x {item.quantity} —{" "}
                          {formatVND(item.price * item.quantity)}
                        </li>
                      ))}
                    </ul>

                    <div
                      style={{
                        textAlign: "right",
                        fontWeight: "bold",
                        color: "#dc2626",
                      }}
                    >
                      Tổng đơn: {formatVND(order.totalPrice)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QUẢN LÝ KHÁCH HÀNG */}
      {activeTab === "users" && (
        <div style={styles.tableWrapper}>
          {users.length === 0 ? (
            <p style={{ color: "#6b7280", padding: "16px 0" }}>
              Chưa có tài khoản nào được đăng ký.
            </p>
          ) : (
            <table style={styles.userTable}>
              <thead>
                <tr>
                  <th style={styles.th}>STT</th>
                  <th style={styles.th}>Họ và tên</th>
                  <th style={styles.th}>Email / Tài khoản</th>
                  <th style={styles.th}>Vai trò</th>
                  <th style={styles.th}>Số đơn đã đặt</th>
                  <th style={styles.th}>Tổng chi tiêu</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u, idx) => {
                  const isAdmin = u.role === "admin";
                  const { count, totalSpent } = getUserOrderStats(u);
                  return (
                    <tr key={u.id || u.email || idx}>
                      <td style={styles.td}>{idx + 1}</td>
                      <td style={{ ...styles.td, fontWeight: "600" }}>
                        {u.fullName || u.name || "Chưa cập nhật"}
                      </td>
                      <td style={styles.td}>{u.email}</td>
                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.roleBadge,
                            backgroundColor: isAdmin ? "#dbeafe" : "#f3f4f6",
                            color: isAdmin ? "#1d4ed8" : "#374151",
                          }}
                        >
                          {isAdmin ? "Quản trị viên" : "Khách hàng"}
                        </span>
                      </td>
                      <td style={styles.td}>{count} đơn</td>
                      <td
                        style={{
                          ...styles.td,
                          fontWeight: "600",
                          color: totalSpent > 0 ? "#16a34a" : "#6b7280",
                        }}
                      >
                        {formatVND(totalSpent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  topHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "20px",
  },
  copyBtn: {
    padding: "8px 14px",
    border: "none",
    borderRadius: "6px",
    backgroundColor: "#2563eb",
    color: "#fff",
    fontWeight: "bold",
    cursor: "pointer",
  },
  resetBtn: {
    padding: "8px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    background: "#fff",
    cursor: "pointer",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "16px",
    marginBottom: "24px",
  },
  statCard: {
    padding: "16px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#f9fafb",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  statLabel: { fontSize: "13px", color: "#6b7280" },
  statValue: { fontSize: "22px", color: "#111827" },
  tabs: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap",
  },
  tabBtn: {
    padding: "10px 18px",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  filterBar: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    marginBottom: "16px",
  },
  filterBtn: {
    padding: "7px 14px",
    borderRadius: "999px",
    border: "1px solid #d1d5db",
    fontWeight: "600",
    fontSize: "13px",
    cursor: "pointer",
  },
  addForm: {
    padding: "18px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    backgroundColor: "#f9fafb",
    marginBottom: "20px",
  },
  formRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: "10px",
    marginBottom: "10px",
  },
  input: {
    padding: "9px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "9px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    fontFamily: "inherit",
    fontSize: "14px",
    marginBottom: "12px",
    resize: "vertical",
  },
  cancelBrandBtn: {
    padding: "0 10px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    cursor: "pointer",
    fontWeight: "bold",
    color: "#6b7280",
  },
  sizeInputs: {
    display: "flex",
    gap: "14px",
    alignItems: "center",
    flexWrap: "wrap",
  },
  submitBtn: {
    padding: "9px 18px",
    backgroundColor: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  cancelEditBtn: {
    padding: "9px 14px",
    backgroundColor: "#e5e7eb",
    color: "#111827",
    border: "none",
    borderRadius: "6px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  productRow: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    padding: "14px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#fff",
  },
  thumb: {
    width: "80px",
    height: "80px",
    objectFit: "cover",
    borderRadius: "6px",
  },
  variantBox: {
    padding: "4px 10px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    fontSize: "13px",
    backgroundColor: "#f9fafb",
  },
  miniBtn: {
    width: "22px",
    height: "22px",
    cursor: "pointer",
    border: "1px solid #9ca3af",
    borderRadius: "4px",
    backgroundColor: "#fff",
  },
  editBtn: {
    padding: "8px 12px",
    backgroundColor: "#dbeafe",
    color: "#1d4ed8",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  deleteBtn: {
    padding: "8px 12px",
    backgroundColor: "#fee2e2",
    color: "#dc2626",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  orderCard: {
    padding: "16px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#fff",
  },
  orderHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    borderBottom: "1px solid #f3f4f6",
    paddingBottom: "8px",
  },
  paymentInfoRow: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
    padding: "8px 0",
    borderBottom: "1px solid #f3f4f6",
    fontSize: "13px",
    color: "#374151",
  },
  payBadge: {
    padding: "3px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "600",
  },
  transferTag: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    backgroundColor: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "6px",
    padding: "2px 8px",
    fontSize: "13px",
  },
  miniCopyBtn: {
    padding: "2px 7px",
    fontSize: "11px",
    borderRadius: "4px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    cursor: "pointer",
    fontWeight: "500",
  },
  paidBtn: {
    padding: "6px 12px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#059669",
    color: "#fff",
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: "13px",
  },
  confirmBtn: {
    padding: "6px 12px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#2563eb",
    color: "#fff",
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: "13px",
  },
  statusSelect: {
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    fontWeight: "bold",
  },
  tableWrapper: {
    overflowX: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#fff",
  },
  userTable: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "14px",
    textAlign: "left",
  },
  th: {
    padding: "12px 14px",
    backgroundColor: "#f9fafb",
    borderBottom: "1px solid #e5e7eb",
    color: "#374151",
    fontWeight: "600",
  },
  td: {
    padding: "12px 14px",
    borderBottom: "1px solid #f3f4f6",
    color: "#111827",
  },
  roleBadge: {
    padding: "3px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "600",
  },
};
