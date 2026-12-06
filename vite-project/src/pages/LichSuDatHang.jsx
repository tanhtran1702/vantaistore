import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/quanlycuahang";
import { useAuth } from "../context/quanlydangnhap";
import { formatVND } from "../utils/formatCurrency";

const BANK_INFO = {
  bankBin: "970422",
  bankName: "MB Bank (Ngân hàng Quân Đội)",
  accountNo: "0911126995",
  accountName: "TRAN TUAN ANH",
};

const STATUS_TABS = [
  "Tất cả",
  "Chờ xác nhận",
  "Đang giao",
  "Đã giao",
  "Đã hủy",
];

const STATUS_STYLES = {
  "Chờ xác nhận": { backgroundColor: "#fef3c7", color: "#b45309" },
  "Đang giao": { backgroundColor: "#dbeafe", color: "#1d4ed8" },
  "Đã giao": { backgroundColor: "#dcfce7", color: "#15803d" },
  "Đã hủy": { backgroundColor: "#fee2e2", color: "#b91c1c" },
};

const PAYMENT_STATUS_STYLES = {
  "Đã thanh toán": { backgroundColor: "#dcfce7", color: "#15803d" },
  "Chờ xác nhận chuyển khoản": { backgroundColor: "#ffedd5", color: "#c2410c" },
  "Thanh toán khi nhận hàng": { backgroundColor: "#f3f4f6", color: "#4b5563" },
};

export default function LichSuDatHang() {
  const { orders, updateOrderStatus, confirmOrderPayment } = useStore();
  const { currentUser } = useAuth();
  const [selectedTab, setSelectedTab] = useState("Tất cả");
  const [qrOrder, setQrOrder] = useState(null);
  const [qrExt, setQrExt] = useState("svg");
  const [copiedKey, setCopiedKey] = useState("");

  if (!currentUser) {
    return (
      <div style={styles.emptyBox}>
        <p style={{ marginBottom: "16px", color: "#374151" }}>
          Vui lòng đăng nhập để xem lịch sử đặt hàng.
        </p>
        <Link to="/login" style={styles.primaryBtn}>
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  const isAdmin =
    currentUser?.role === "admin" || currentUser?.isAdmin === true;

  // Admin xem toàn bộ đơn, khách chỉ xem đơn của chính mình
  const visibleOrders = isAdmin
    ? orders
    : orders.filter((order) => {
        if (currentUser.id && order.userId && order.userId === currentUser.id) {
          return true;
        }
        if (
          currentUser.email &&
          order.userEmail &&
          order.userEmail === currentUser.email
        ) {
          return true;
        }
        if (
          currentUser.username &&
          order.username &&
          order.username === currentUser.username
        ) {
          return true;
        }
        return false;
      });

  const filteredOrders =
    selectedTab === "Tất cả"
      ? visibleOrders
      : visibleOrders.filter((order) => order.status === selectedTab);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleAdminAction = (orderId, newStatus, actionLabel) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn ${actionLabel} cho đơn #${orderId}?`,
    );
    if (!confirmed) return;

    const ok = updateOrderStatus(orderId, newStatus);
    if (!ok) {
      alert("Không thể chuyển sang trạng thái này!");
    }
  };

  const handleConfirmPayment = (order) => {
    const confirmed = window.confirm(
      `Xác nhận đã nhận đủ ${formatVND(order.totalPrice)} chuyển khoản cho đơn #${order.id}?\nNội dung CK: ${order.transferContent || "Không có"}`,
    );
    if (!confirmed) return;

    const ok = confirmOrderPayment(order.id);
    if (!ok) {
      alert("Không thể xác nhận thanh toán cho đơn này!");
    }
  };

  const openQrModal = (order) => {
    setQrExt("svg");
    setQrOrder(order);
  };

  const getQrUrl = (order) => {
    const content = order.transferContent || `VANTAI ${order.id}`;
    return `https://img.vietqr.io/image/${BANK_INFO.bankBin}-${BANK_INFO.accountNo}-compact2.${qrExt}?amount=${order.totalPrice}&addInfo=${encodeURIComponent(
      content,
    )}&accountName=${encodeURIComponent(BANK_INFO.accountName)}`;
  };

  return (
    <div>
      <div style={styles.headerRow}>
        <h1 style={{ margin: 0 }}>
          {isAdmin ? "Quản lý toàn bộ đơn hàng" : "Lịch sử đặt hàng"}
        </h1>
        <Link to="/" style={styles.continueLink}>
          ← Tiếp tục mua sắm
        </Link>
      </div>

      {/* Bộ lọc trạng thái */}
      <div style={styles.tabRow}>
        {STATUS_TABS.map((tab) => {
          const isActive = selectedTab === tab;
          const count =
            tab === "Tất cả"
              ? visibleOrders.length
              : visibleOrders.filter((o) => o.status === tab).length;

          return (
            <button
              key={tab}
              type="button"
              onClick={() => setSelectedTab(tab)}
              style={{
                ...styles.tabBtn,
                backgroundColor: isActive ? "#111827" : "#fff",
                color: isActive ? "#fff" : "#374151",
                borderColor: isActive ? "#111827" : "#d1d5db",
              }}
            >
              {tab} ({count})
            </button>
          );
        })}
      </div>

      {/* Danh sách đơn hàng */}
      {filteredOrders.length === 0 ? (
        <div style={styles.emptyBox}>
          <p style={{ marginBottom: "18px", color: "#4b5563" }}>
            Chưa có đơn hàng nào trong mục này.
          </p>
          <Link to="/" style={styles.primaryBtn}>
            Xem mẫu giày ngay
          </Link>
        </div>
      ) : (
        <div style={styles.orderList}>
          {filteredOrders.map((order) => {
            const receiverName =
              order.customerName || order.customer?.fullName || "Chưa cập nhật";
            const receiverPhone =
              order.customerPhone || order.customer?.phone || "";
            const receiverAddress =
              order.customerAddress || order.customer?.address || "";

            const paymentMethod = order.paymentMethod || "COD";
            const paymentStatus =
              order.paymentStatus ||
              (order.status === "Đã giao"
                ? "Đã thanh toán"
                : "Thanh toán khi nhận hàng");

            const badgeStyle = STATUS_STYLES[order.status] || {
              backgroundColor: "#e5e7eb",
              color: "#374151",
            };
            const payBadgeStyle = PAYMENT_STATUS_STYLES[paymentStatus] || {
              backgroundColor: "#f3f4f6",
              color: "#4b5563",
            };

            const canShowQr =
              paymentMethod === "QR" &&
              paymentStatus !== "Đã thanh toán" &&
              order.status !== "Đã hủy";

            const canAdminConfirmPay =
              isAdmin &&
              paymentMethod === "QR" &&
              paymentStatus !== "Đã thanh toán" &&
              order.status !== "Đã hủy";

            return (
              <div key={order.id} style={styles.card}>
                {/* Header đơn hàng + Trạng thái + Nút duyệt cho Admin */}
                <div style={styles.cardHeader}>
                  <div>
                    <strong style={{ fontSize: "16px" }}>
                      Mã đơn: #{order.id}
                    </strong>
                    <span style={styles.dateText}> • {order.createdAt}</span>
                  </div>

                  <div style={styles.statusActions}>
                    <span style={{ ...styles.badge, ...badgeStyle }}>
                      {order.status}
                    </span>

                    {canAdminConfirmPay && (
                      <button
                        type="button"
                        onClick={() => handleConfirmPayment(order)}
                        style={styles.paidBtn}
                      >
                        Xác nhận đã nhận tiền
                      </button>
                    )}

                    {isAdmin && order.status === "Chờ xác nhận" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminAction(
                              order.id,
                              "Đang giao",
                              "xác nhận đơn và chuyển sang Đang giao",
                            )
                          }
                          style={styles.confirmBtn}
                        >
                          Xác nhận đơn
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminAction(order.id, "Đã hủy", "hủy đơn")
                          }
                          style={styles.cancelBtn}
                        >
                          Hủy đơn
                        </button>
                      </>
                    )}

                    {isAdmin && order.status === "Đang giao" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminAction(
                              order.id,
                              "Đã giao",
                              "xác nhận đã giao hàng thành công",
                            )
                          }
                          style={styles.deliveredBtn}
                        >
                          Đã giao hàng
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAdminAction(order.id, "Đã hủy", "hủy đơn")
                          }
                          style={styles.cancelBtn}
                        >
                          Hủy đơn
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Thông tin người nhận */}
                <div style={styles.customerRow}>
                  <strong>Người nhận:</strong> {receiverName}
                  {receiverPhone && ` • SĐT: ${receiverPhone}`}
                  {receiverAddress && ` • Địa chỉ: ${receiverAddress}`}
                </div>

                {/* Thông tin thanh toán */}
                <div style={styles.paymentRow}>
                  <div style={styles.paymentMeta}>
                    <span>
                      <strong>Thanh toán:</strong>{" "}
                      {paymentMethod === "QR"
                        ? "Chuyển khoản QR (MB Bank)"
                        : "Thanh toán khi nhận hàng (COD)"}
                    </span>

                    <span style={{ ...styles.payBadge, ...payBadgeStyle }}>
                      {paymentStatus}
                    </span>

                    {order.paidAt && (
                      <span style={{ fontSize: "12px", color: "#15803d" }}>
                        (Lúc {order.paidAt})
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
                            handleCopy(order.transferContent, `ck-${order.id}`)
                          }
                          style={styles.miniCopyBtn}
                        >
                          {copiedKey === `ck-${order.id}` ? "Đã chép" : "Chép"}
                        </button>
                      </span>
                    )}
                  </div>

                  {canShowQr && (
                    <button
                      type="button"
                      onClick={() => openQrModal(order)}
                      style={styles.viewQrBtn}
                    >
                      Xem lại mã QR
                    </button>
                  )}
                </div>

                {/* Danh sách sản phẩm trong đơn */}
                <div style={styles.itemsBox}>
                  {order.items?.map((item, idx) => (
                    <div
                      key={`${order.id}-${item.id}-${item.size}-${idx}`}
                      style={styles.itemRow}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        style={styles.itemImg}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: "600", color: "#111827" }}>
                          {item.name}
                        </div>
                        <div style={{ fontSize: "13px", color: "#6b7280" }}>
                          Size: {item.size} | Số lượng: {item.quantity}
                        </div>
                      </div>
                      <div style={{ fontWeight: "600", color: "#111827" }}>
                        {formatVND(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tổng tiền + thời gian cập nhật */}
                <div style={styles.cardFooter}>
                  <span style={{ fontSize: "13px", color: "#6b7280" }}>
                    {order.updatedAt
                      ? `Cập nhật trạng thái: ${order.updatedAt}`
                      : ""}
                  </span>
                  <div style={{ fontSize: "16px" }}>
                    Tổng thanh toán:{" "}
                    <strong style={{ color: "#dc2626", fontSize: "18px" }}>
                      {formatVND(order.totalPrice)}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal xem lại mã QR cho đơn chưa thanh toán */}
      {qrOrder && (
        <div style={styles.modalOverlay} onClick={() => setQrOrder(null)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h2 style={{ margin: 0, fontSize: "18px" }}>
                Mã QR thanh toán đơn #{qrOrder.id}
              </h2>
              <button
                type="button"
                onClick={() => setQrOrder(null)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <div style={styles.qrWrapper}>
              <img
                src={getQrUrl(qrOrder)}
                alt="Mã VietQR MB Bank"
                onError={() => {
                  if (qrExt === "svg") setQrExt("png");
                }}
                style={styles.qrImg}
              />
            </div>

            <div style={styles.bankDetailBox}>
              <div style={styles.bankRow}>
                <span style={{ color: "#6b7280" }}>Ngân hàng:</span>
                <strong>{BANK_INFO.bankName}</strong>
              </div>
              <div style={styles.bankRow}>
                <span style={{ color: "#6b7280" }}>Chủ tài khoản:</span>
                <strong>{BANK_INFO.accountName}</strong>
              </div>
              <div style={styles.bankRow}>
                <span style={{ color: "#6b7280" }}>Số tài khoản:</span>
                <div style={styles.copyGroup}>
                  <strong>{BANK_INFO.accountNo}</strong>
                  <button
                    type="button"
                    onClick={() => handleCopy(BANK_INFO.accountNo, "modal-stk")}
                    style={styles.miniCopyBtn}
                  >
                    {copiedKey === "modal-stk" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
              <div style={styles.bankRow}>
                <span style={{ color: "#6b7280" }}>Số tiền:</span>
                <div style={styles.copyGroup}>
                  <strong style={{ color: "#dc2626" }}>
                    {formatVND(qrOrder.totalPrice)}
                  </strong>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(qrOrder.totalPrice, "modal-amount")
                    }
                    style={styles.miniCopyBtn}
                  >
                    {copiedKey === "modal-amount" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
              <div style={styles.bankRow}>
                <span style={{ color: "#6b7280" }}>Nội dung CK:</span>
                <div style={styles.copyGroup}>
                  <strong style={{ color: "#1d4ed8" }}>
                    {qrOrder.transferContent || `VANTAI ${qrOrder.id}`}
                  </strong>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        qrOrder.transferContent || `VANTAI ${qrOrder.id}`,
                        "modal-content",
                      )
                    }
                    style={styles.miniCopyBtn}
                  >
                    {copiedKey === "modal-content" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQrOrder(null)}
              style={styles.closeModalFullBtn}
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
    flexWrap: "wrap",
    gap: "12px",
  },
  continueLink: {
    color: "#2563eb",
    textDecoration: "none",
    fontWeight: "500",
  },
  tabRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },
  tabBtn: {
    padding: "8px 18px",
    borderRadius: "999px",
    border: "1px solid #d1d5db",
    cursor: "pointer",
    fontWeight: "500",
    fontSize: "14px",
  },
  emptyBox: {
    backgroundColor: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "48px 20px",
    textAlign: "center",
  },
  primaryBtn: {
    display: "inline-block",
    padding: "10px 22px",
    backgroundColor: "#111827",
    color: "#fff",
    textDecoration: "none",
    borderRadius: "8px",
    fontWeight: "600",
  },
  orderList: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  card: {
    backgroundColor: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "20px",
    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    paddingBottom: "12px",
    borderBottom: "1px solid #f3f4f6",
  },
  dateText: {
    color: "#6b7280",
    fontSize: "13px",
  },
  statusActions: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  badge: {
    padding: "5px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "600",
  },
  paidBtn: {
    padding: "6px 14px",
    backgroundColor: "#059669",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
  },
  confirmBtn: {
    padding: "6px 14px",
    backgroundColor: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
  },
  deliveredBtn: {
    padding: "6px 14px",
    backgroundColor: "#16a34a",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
  },
  cancelBtn: {
    padding: "6px 14px",
    backgroundColor: "#dc2626",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
  },
  customerRow: {
    padding: "12px 0",
    borderBottom: "1px solid #f3f4f6",
    fontSize: "14px",
    color: "#374151",
  },
  paymentRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    padding: "10px 0",
    borderBottom: "1px solid #f3f4f6",
    fontSize: "14px",
    color: "#374151",
  },
  paymentMeta: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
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
    padding: "3px 8px",
    fontSize: "13px",
  },
  miniCopyBtn: {
    padding: "2px 8px",
    fontSize: "12px",
    borderRadius: "4px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    cursor: "pointer",
    fontWeight: "500",
  },
  viewQrBtn: {
    padding: "6px 12px",
    backgroundColor: "#eff6ff",
    color: "#1d4ed8",
    border: "1px solid #93c5fd",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "13px",
  },
  itemsBox: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "14px 0",
    borderBottom: "1px solid #f3f4f6",
  },
  itemRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  itemImg: {
    width: "60px",
    height: "60px",
    objectFit: "cover",
    borderRadius: "8px",
    border: "1px solid #e5e7eb",
  },
  cardFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "12px",
    flexWrap: "wrap",
    gap: "8px",
  },
  // Modal xem lại QR
  modalOverlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
    padding: "16px",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: "12px",
    width: "100%",
    maxWidth: "420px",
    maxHeight: "92vh",
    overflowY: "auto",
    padding: "20px",
    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "12px",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: "18px",
    cursor: "pointer",
    color: "#6b7280",
  },
  qrWrapper: {
    display: "flex",
    justifyContent: "center",
    marginBottom: "12px",
  },
  qrImg: {
    width: "240px",
    maxWidth: "100%",
    borderRadius: "8px",
    border: "1px solid #e5e7eb",
  },
  bankDetailBox: {
    backgroundColor: "#f9fafb",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    fontSize: "14px",
    marginBottom: "14px",
  },
  bankRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  copyGroup: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  closeModalFullBtn: {
    width: "100%",
    padding: "10px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#111827",
    color: "#fff",
    fontWeight: "600",
    cursor: "pointer",
  },
};
