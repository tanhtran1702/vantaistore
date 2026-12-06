import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/quanlygiohang";
import { useStore } from "../context/quanlycuahang";
import { useAuth } from "../context/quanlydangnhap";
import { formatVND } from "../utils/formatCurrency";

// Thông tin tài khoản nhận tiền (MB Bank)
const BANK_INFO = {
  bankBin: "970422", // Mã BIN chuẩn NAPAS của MB Bank
  bankName: "MB Bank (Ngân hàng Quân Đội)",
  accountNo: "0911126995",
  accountName: "TRAN TUAN ANH",
};

const EMPTY_ADDRESS = {
  houseAlley: "", // Số nhà, tên ngõ/ngách (nếu có)
  street: "", // Tên đường hoặc thôn/xóm (bắt buộc)
  ward: "", // Phường/xã (bắt buộc)
  district: "", // Quận/huyện (bắt buộc)
  province: "", // Tỉnh/thành phố (bắt buộc)
};

const EMPTY_ERRORS = {
  fullName: "",
  phone: "",
  street: "",
  ward: "",
  district: "",
  province: "",
};

export default function Cart() {
  const { cart, updateQuantity, removeFromCart, clearCart, totalPrice } =
    useCart();
  const { createOrder } = useStore();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState({
    fullName: "",
    phone: "",
  });

  // 5 trường địa chỉ chi tiết
  const [addressDetail, setAddressDetail] = useState(EMPTY_ADDRESS);

  // Lưu lỗi từng ô nhập
  const [errors, setErrors] = useState(EMPTY_ERRORS);

  // Phương thức thanh toán: "COD" hoặc "QR"
  const [paymentMethod, setPaymentMethod] = useState("COD");

  // Trạng thái đang gửi đơn lên SQL Server
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State cho Modal thanh toán QR
  const [showQRModal, setShowQRModal] = useState(false);
  const [transferCode, setTransferCode] = useState("");
  const [timeLeft, setTimeLeft] = useState(900); // 15 phút (900 giây)
  const [copiedField, setCopiedField] = useState("");
  const [qrExt, setQrExt] = useState("svg");

  // Đếm ngược thời gian thanh toán khi mở Modal QR
  useEffect(() => {
    if (!showQRModal) return;
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [showQRModal, timeLeft]);

  const formatTime = (seconds) => {
    const m = String(Math.floor(seconds / 60)).padStart(2, "0");
    const s = String(seconds % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleCopy = (text, fieldName) => {
    navigator.clipboard.writeText(String(text));
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(""), 2000);
  };

  // Ghép 5 trường thành 1 chuỗi địa chỉ đầy đủ
  const buildFullAddress = (addr) => {
    return [
      addr.houseAlley,
      addr.street,
      addr.ward,
      addr.district,
      addr.province,
    ]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(", ");
  };

  const fullAddressPreview = buildFullAddress(addressDetail);

  // Tạo link ảnh VietQR động (tự điền số tiền + nội dung CK)
  const qrImageUrl = `https://img.vietqr.io/image/${BANK_INFO.bankBin}-${BANK_INFO.accountNo}-compact2.${qrExt}?amount=${totalPrice}&addInfo=${encodeURIComponent(
    transferCode,
  )}&accountName=${encodeURIComponent(BANK_INFO.accountName)}`;

  // Kiểm tra hợp lệ thông tin nhận hàng
  const validateCustomer = () => {
    const cleanFullName = customer.fullName.trim();
    const cleanPhone = customer.phone.trim();
    const cleanStreet = addressDetail.street.trim();
    const cleanWard = addressDetail.ward.trim();
    const cleanDistrict = addressDetail.district.trim();
    const cleanProvince = addressDetail.province.trim();

    const newErrors = { ...EMPTY_ERRORS };
    let isValid = true;
    const hasLetter = (text) => /[a-zA-ZÀ-ỹ]/.test(text);

    if (
      !cleanFullName ||
      cleanFullName.length < 2 ||
      !hasLetter(cleanFullName)
    ) {
      newErrors.fullName = "Vui lòng nhập họ và tên người nhận hợp lệ!";
      isValid = false;
    }

    // Bắt buộc bắt đầu từ 0 và đúng 10 chữ số
    if (!/^0\d{9}$/.test(cleanPhone)) {
      newErrors.phone =
        "Số điện thoại phải bắt đầu bằng số 0 và gồm đúng 10 chữ số (VD: 0912345678)!";
      isValid = false;
    }

    // Kiểm tra 4 thành phần địa chỉ bắt buộc (số nhà/ngõ ngách là tùy chọn nếu có)
    if (!cleanStreet || cleanStreet.length < 2 || !hasLetter(cleanStreet)) {
      newErrors.street = "Vui lòng nhập tên đường hoặc thôn/xóm!";
      isValid = false;
    }

    if (!cleanWard || cleanWard.length < 2 || !hasLetter(cleanWard)) {
      newErrors.ward = "Vui lòng nhập phường/xã!";
      isValid = false;
    }

    if (
      !cleanDistrict ||
      cleanDistrict.length < 2 ||
      !hasLetter(cleanDistrict)
    ) {
      newErrors.district = "Vui lòng nhập quận/huyện!";
      isValid = false;
    }

    if (
      !cleanProvince ||
      cleanProvince.length < 2 ||
      !hasLetter(cleanProvince)
    ) {
      newErrors.province = "Vui lòng nhập tỉnh/thành phố!";
      isValid = false;
    }

    setErrors(newErrors);

    if (!isValid) return null;

    return {
      fullName: cleanFullName,
      phone: cleanPhone,
      address: buildFullAddress(addressDetail),
    };
  };

  const resetForm = () => {
    setCustomer({ fullName: "", phone: "" });
    setAddressDetail(EMPTY_ADDRESS);
    setErrors(EMPTY_ERRORS);
  };

  // Bước 1: Kiểm tra form khi bấm nút Đặt hàng
  const handleCheckout = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!currentUser) {
      alert("Vui lòng đăng nhập để đặt hàng!");
      navigate("/login");
      return;
    }

    const cleanCustomer = validateCustomer();
    if (!cleanCustomer) return;

    // Nếu chọn COD -> gọi API tạo đơn vào SQL Server
    if (paymentMethod === "COD") {
      const paymentInfo = {
        method: "COD",
        status: "Thanh toán khi nhận hàng",
        transferContent: "",
      };

      setIsSubmitting(true);
      try {
        const newOrder = await createOrder(
          cleanCustomer,
          cart,
          totalPrice,
          currentUser,
          paymentInfo,
        );

        alert(
          `Đặt hàng thành công!\nMã đơn: #${newOrder.id}\nPhương thức: Thanh toán khi nhận hàng (COD)\nNgười nhận: ${cleanCustomer.fullName}\nSĐT: ${cleanCustomer.phone}\nĐịa chỉ: ${cleanCustomer.address}\nTổng tiền: ${formatVND(totalPrice)}`,
        );
        clearCart();
        resetForm();
        navigate("/orders");
      } catch (err) {
        alert(err.message || "Đặt hàng thất bại, vui lòng thử lại!");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Nếu chọn QR -> sinh mã nội dung chuyển khoản và mở Modal QR
    const randomCode = `VANTAI ${Date.now().toString().slice(-6)}`;
    setTransferCode(randomCode);
    setTimeLeft(900);
    setQrExt("svg");
    setShowQRModal(true);
  };

  // Bước 2 (Dành cho QR): Khách bấm "Tôi đã chuyển khoản"
  const handleConfirmQRPayment = async () => {
    if (isSubmitting) return;

    const cleanCustomer = validateCustomer();
    if (!cleanCustomer) {
      setShowQRModal(false);
      return;
    }

    const paymentInfo = {
      method: "QR",
      status: "Chờ xác nhận chuyển khoản",
      transferContent: transferCode,
    };

    setIsSubmitting(true);
    try {
      const newOrder = await createOrder(
        cleanCustomer,
        cart,
        totalPrice,
        currentUser,
        paymentInfo,
      );

      setShowQRModal(false);
      alert(
        `Đã ghi nhận đơn hàng chuyển khoản!\nMã đơn: #${newOrder.id}\nNội dung CK: ${transferCode}\nĐịa chỉ: ${cleanCustomer.address}\nTổng tiền: ${formatVND(totalPrice)}\n\nShop sẽ kiểm tra giao dịch và xác nhận đơn sớm nhất.`,
      );
      clearCart();
      resetForm();
      navigate("/orders");
    } catch (err) {
      alert(err.message || "Không thể tạo đơn chuyển khoản, vui lòng thử lại!");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddressChange = (field, value) => {
    setAddressDetail((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  if (cart.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "40px 0" }}>
        <h2>Giỏ hàng của bạn đang trống</h2>
        <div style={{ display: "flex", justifyContent: "center", gap: "12px" }}>
          <Link to="/" style={styles.backBtn}>
            Tiếp tục mua sắm
          </Link>
          <Link to="/orders" style={styles.historyBtn}>
            Xem lịch sử đặt hàng
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ marginBottom: "20px" }}>Giỏ hàng của bạn</h1>

      <div style={styles.layout}>
        <div style={styles.cartList}>
          {cart.map((item) => (
            <div key={`${item.id}-${item.size}`} style={styles.item}>
              <img src={item.image} alt={item.name} style={styles.img} />

              <div style={{ flex: 1 }}>
                <h3 style={{ margin: "0 0 4px 0" }}>{item.name}</h3>
                <p style={{ margin: 0, color: "#6b7280", fontSize: "14px" }}>
                  Size: <strong>{item.size}</strong>
                </p>
                <p
                  style={{
                    margin: "6px 0 0 0",
                    color: "#dc2626",
                    fontWeight: "bold",
                  }}
                >
                  {formatVND(item.price)}
                </p>
              </div>

              <div style={styles.qtyBox}>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, item.size, -1)}
                  style={styles.qtyBtn}
                >
                  -
                </button>
                <span style={{ minWidth: "24px", textAlign: "center" }}>
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, item.size, 1)}
                  style={styles.qtyBtn}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() => removeFromCart(item.id, item.size)}
                style={styles.removeBtn}
              >
                Xóa
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleCheckout} noValidate style={styles.checkoutBox}>
          <h2 style={{ marginTop: 0, marginBottom: "4px" }}>
            Thông tin đặt hàng
          </h2>

          {/* Họ và tên */}
          <div style={styles.fieldGroup}>
            <input
              type="text"
              placeholder="Họ và tên người nhận *"
              value={customer.fullName}
              onChange={(e) => {
                setCustomer({ ...customer, fullName: e.target.value });
                if (errors.fullName) setErrors({ ...errors, fullName: "" });
              }}
              style={{
                ...styles.input,
                borderColor: errors.fullName ? "#dc2626" : "#d1d5db",
              }}
            />
            {errors.fullName && (
              <span style={styles.errorText}>{errors.fullName}</span>
            )}
          </div>

          {/* Số điện thoại: chỉ cho gõ số, tối đa 10 số, bắt đầu bằng 0 */}
          <div style={styles.fieldGroup}>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="Số điện thoại * (bắt đầu từ 0, đủ 10 số)"
              value={customer.phone}
              onChange={(e) => {
                const onlyDigits = e.target.value
                  .replace(/\D/g, "")
                  .slice(0, 10);
                setCustomer({ ...customer, phone: onlyDigits });
                if (errors.phone) setErrors({ ...errors, phone: "" });
              }}
              style={{
                ...styles.input,
                borderColor: errors.phone ? "#dc2626" : "#d1d5db",
              }}
            />
            {errors.phone && (
              <span style={styles.errorText}>{errors.phone}</span>
            )}
          </div>

          {/* Nhóm Địa chỉ giao hàng chi tiết (5 phần) */}
          <div style={styles.addressGroup}>
            <p style={styles.sectionTitle}>Địa chỉ giao hàng chi tiết</p>
            <p style={styles.addressExample}>
              VD: Số 25, ngõ 120, đường Nguyễn Trãi, phường Thanh Xuân Trung,
              quận Thanh Xuân, Hà Nội
            </p>

            {/* 1. Số nhà, tên ngõ/ngách (nếu có) */}
            <div style={styles.fieldGroup}>
              <input
                type="text"
                placeholder="Số nhà, tên ngõ/ngách (nếu có) — VD: Số 25, ngõ 120"
                value={addressDetail.houseAlley}
                onChange={(e) =>
                  handleAddressChange("houseAlley", e.target.value)
                }
                style={styles.input}
              />
            </div>

            {/* 2. Tên đường hoặc thôn/xóm */}
            <div style={styles.fieldGroup}>
              <input
                type="text"
                placeholder="Tên đường hoặc thôn/xóm * — VD: Đường Nguyễn Trãi"
                value={addressDetail.street}
                onChange={(e) => handleAddressChange("street", e.target.value)}
                style={{
                  ...styles.input,
                  borderColor: errors.street ? "#dc2626" : "#d1d5db",
                }}
              />
              {errors.street && (
                <span style={styles.errorText}>{errors.street}</span>
              )}
            </div>

            {/* 3. Phường/xã */}
            <div style={styles.fieldGroup}>
              <input
                type="text"
                placeholder="Phường/xã * — VD: Phường Thanh Xuân Trung"
                value={addressDetail.ward}
                onChange={(e) => handleAddressChange("ward", e.target.value)}
                style={{
                  ...styles.input,
                  borderColor: errors.ward ? "#dc2626" : "#d1d5db",
                }}
              />
              {errors.ward && (
                <span style={styles.errorText}>{errors.ward}</span>
              )}
            </div>

            {/* 4. Quận/huyện */}
            <div style={styles.fieldGroup}>
              <input
                type="text"
                placeholder="Quận/huyện * — VD: Quận Thanh Xuân"
                value={addressDetail.district}
                onChange={(e) =>
                  handleAddressChange("district", e.target.value)
                }
                style={{
                  ...styles.input,
                  borderColor: errors.district ? "#dc2626" : "#d1d5db",
                }}
              />
              {errors.district && (
                <span style={styles.errorText}>{errors.district}</span>
              )}
            </div>

            {/* 5. Tỉnh/thành phố */}
            <div style={styles.fieldGroup}>
              <input
                type="text"
                placeholder="Tỉnh/thành phố * — VD: Hà Nội"
                value={addressDetail.province}
                onChange={(e) =>
                  handleAddressChange("province", e.target.value)
                }
                style={{
                  ...styles.input,
                  borderColor: errors.province ? "#dc2626" : "#d1d5db",
                }}
              />
              {errors.province && (
                <span style={styles.errorText}>{errors.province}</span>
              )}
            </div>

            {/* Xem trước địa chỉ ghép hoàn chỉnh */}
            {fullAddressPreview && (
              <div style={styles.addressPreview}>
                <strong>Địa chỉ giao hàng:</strong> {fullAddressPreview}
              </div>
            )}
          </div>

          {/* Chọn phương thức thanh toán */}
          <div style={styles.paymentSection}>
            <p style={styles.sectionTitle}>Phương thức thanh toán</p>

            <label
              style={{
                ...styles.paymentOption,
                ...(paymentMethod === "COD" ? styles.paymentOptionActive : {}),
              }}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={paymentMethod === "COD"}
                onChange={(e) => setPaymentMethod(e.target.value)}
              />
              <div>
                <div style={{ fontWeight: "600", fontSize: "14px" }}>
                  Thanh toán khi nhận hàng (COD)
                </div>
                <div style={{ fontSize: "12px", color: "#6b7280" }}>
                  Trả tiền mặt trực tiếp cho shipper
                </div>
              </div>
            </label>

            <label
              style={{
                ...styles.paymentOption,
                ...(paymentMethod === "QR" ? styles.paymentOptionActive : {}),
              }}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="QR"
                checked={paymentMethod === "QR"}
                onChange={(e) => setPaymentMethod(e.target.value)}
              />
              <div>
                <div style={{ fontWeight: "600", fontSize: "14px" }}>
                  Chuyển khoản QR Ngân hàng (VietQR)
                </div>
                <div style={{ fontSize: "12px", color: "#6b7280" }}>
                  Quét mã MB Bank, tự điền sẵn số tiền
                </div>
              </div>
            </label>
          </div>

          <div style={styles.totalRow}>
            <span>Tổng thanh toán:</span>
            <strong style={{ color: "#dc2626", fontSize: "20px" }}>
              {formatVND(totalPrice)}
            </strong>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              ...styles.orderBtn,
              backgroundColor: paymentMethod === "QR" ? "#2563eb" : "#16a34a",
              opacity: isSubmitting ? 0.7 : 1,
              cursor: isSubmitting ? "not-allowed" : "pointer",
            }}
          >
            {isSubmitting
              ? "Đang xử lý đơn hàng..."
              : paymentMethod === "QR"
                ? "Tiếp tục thanh toán QR"
                : "Xác nhận đặt hàng (COD)"}
          </button>
        </form>
      </div>

      {/* Modal quét mã QR */}
      {showQRModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2 style={{ margin: 0, fontSize: "18px" }}>
                Quét mã QR để thanh toán
              </h2>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowQRModal(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <div style={styles.timerBox}>
              {timeLeft > 0 ? (
                <>
                  Vui lòng hoàn tất thanh toán trong{" "}
                  <strong style={{ color: "#dc2626" }}>
                    {formatTime(timeLeft)}
                  </strong>
                </>
              ) : (
                <span style={{ color: "#dc2626", fontWeight: "600" }}>
                  Mã thanh toán đã hết hạn, vui lòng đóng và tạo lại.
                </span>
              )}
            </div>

            <div style={styles.qrWrapper}>
              <img
                src={qrImageUrl}
                alt="Mã VietQR MB Bank"
                onError={() => {
                  if (qrExt === "svg") setQrExt("png");
                }}
                style={styles.qrImg}
              />
            </div>

            <div style={styles.bankDetailBox}>
              <div style={styles.bankRow}>
                <span style={styles.bankLabel}>Ngân hàng:</span>
                <strong>{BANK_INFO.bankName}</strong>
              </div>
              <div style={styles.bankRow}>
                <span style={styles.bankLabel}>Chủ tài khoản:</span>
                <strong>{BANK_INFO.accountName}</strong>
              </div>
              <div style={styles.bankRow}>
                <span style={styles.bankLabel}>Số tài khoản:</span>
                <div style={styles.copyGroup}>
                  <strong>{BANK_INFO.accountNo}</strong>
                  <button
                    type="button"
                    onClick={() => handleCopy(BANK_INFO.accountNo, "stk")}
                    style={styles.copyBtn}
                  >
                    {copiedField === "stk" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
              <div style={styles.bankRow}>
                <span style={styles.bankLabel}>Số tiền:</span>
                <div style={styles.copyGroup}>
                  <strong style={{ color: "#dc2626" }}>
                    {formatVND(totalPrice)}
                  </strong>
                  <button
                    type="button"
                    onClick={() => handleCopy(totalPrice, "amount")}
                    style={styles.copyBtn}
                  >
                    {copiedField === "amount" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
              <div style={styles.bankRow}>
                <span style={styles.bankLabel}>Nội dung CK:</span>
                <div style={styles.copyGroup}>
                  <strong style={{ color: "#2563eb" }}>{transferCode}</strong>
                  <button
                    type="button"
                    onClick={() => handleCopy(transferCode, "content")}
                    style={styles.copyBtn}
                  >
                    {copiedField === "content" ? "Đã chép!" : "Sao chép"}
                  </button>
                </div>
              </div>
            </div>

            <p style={styles.qrNote}>
              Lưu ý: Giữ nguyên nội dung chuyển khoản để shop đối chiếu và xác
              nhận đơn hàng nhanh nhất.
            </p>

            <div style={styles.modalActions}>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowQRModal(false)}
                style={styles.cancelModalBtn}
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={timeLeft <= 0 || isSubmitting}
                onClick={handleConfirmQRPayment}
                style={{
                  ...styles.confirmModalBtn,
                  opacity: timeLeft <= 0 || isSubmitting ? 0.5 : 1,
                  cursor:
                    timeLeft <= 0 || isSubmitting ? "not-allowed" : "pointer",
                }}
              >
                {isSubmitting ? "Đang lưu đơn..." : "Tôi đã chuyển khoản"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  layout: {
    display: "flex",
    gap: "24px",
    flexWrap: "wrap",
    alignItems: "flex-start",
  },
  cartList: {
    flex: 2,
    minWidth: "300px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    padding: "14px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#fff",
  },
  img: {
    width: "80px",
    height: "80px",
    objectFit: "cover",
    borderRadius: "6px",
  },
  qtyBox: { display: "flex", alignItems: "center", gap: "8px" },
  qtyBtn: {
    width: "28px",
    height: "28px",
    border: "1px solid #d1d5db",
    backgroundColor: "#f9fafb",
    borderRadius: "4px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  removeBtn: {
    backgroundColor: "transparent",
    border: "none",
    color: "#dc2626",
    cursor: "pointer",
    fontWeight: "500",
  },
  checkoutBox: {
    flex: 1,
    minWidth: "300px",
    padding: "20px",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    backgroundColor: "#f9fafb",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  addressGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #e5e7eb",
    backgroundColor: "#fff",
  },
  sectionTitle: {
    margin: 0,
    fontWeight: "600",
    fontSize: "14px",
    color: "#374151",
  },
  addressExample: {
    margin: "0 0 4px 0",
    fontSize: "12px",
    color: "#6b7280",
    lineHeight: "1.4",
  },
  addressPreview: {
    marginTop: "4px",
    padding: "8px 10px",
    borderRadius: "6px",
    backgroundColor: "#f0fdf4",
    border: "1px solid #bbf7d0",
    fontSize: "12px",
    color: "#166534",
    lineHeight: "1.4",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    fontFamily: "inherit",
    fontSize: "14px",
    backgroundColor: "#fff",
  },
  errorText: {
    color: "#dc2626",
    fontSize: "12px",
    lineHeight: "1.4",
  },
  paymentSection: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "4px",
  },
  paymentOption: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 12px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    cursor: "pointer",
  },
  paymentOptionActive: {
    borderColor: "#2563eb",
    backgroundColor: "#eff6ff",
  },
  totalRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "10px",
    borderTop: "1px solid #e5e7eb",
  },
  orderBtn: {
    padding: "12px",
    backgroundColor: "#16a34a",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  backBtn: {
    display: "inline-block",
    marginTop: "12px",
    padding: "10px 20px",
    backgroundColor: "#111827",
    color: "#fff",
    borderRadius: "6px",
    textDecoration: "none",
  },
  historyBtn: {
    display: "inline-block",
    marginTop: "12px",
    padding: "10px 20px",
    backgroundColor: "#fff",
    color: "#111827",
    border: "1px solid #111827",
    borderRadius: "6px",
    textDecoration: "none",
    fontWeight: "600",
  },
  // Styles cho Modal QR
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
    maxWidth: "440px",
    maxHeight: "92vh",
    overflowY: "auto",
    padding: "20px",
    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px",
  },
  closeBtn: {
    background: "none",
    border: "none",
    fontSize: "18px",
    cursor: "pointer",
    color: "#6b7280",
  },
  timerBox: {
    textAlign: "center",
    fontSize: "14px",
    padding: "8px",
    backgroundColor: "#fef2f2",
    borderRadius: "6px",
    marginBottom: "12px",
  },
  qrWrapper: {
    display: "flex",
    justifyContent: "center",
    marginBottom: "12px",
  },
  qrImg: {
    width: "250px",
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
  },
  bankRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  bankLabel: {
    color: "#6b7280",
  },
  copyGroup: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  copyBtn: {
    padding: "3px 8px",
    fontSize: "12px",
    borderRadius: "4px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    cursor: "pointer",
    fontWeight: "500",
  },
  qrNote: {
    fontSize: "12px",
    color: "#6b7280",
    margin: "10px 0 16px 0",
    lineHeight: "1.4",
  },
  modalActions: {
    display: "flex",
    gap: "10px",
  },
  cancelModalBtn: {
    flex: 1,
    padding: "11px",
    borderRadius: "6px",
    border: "1px solid #d1d5db",
    backgroundColor: "#fff",
    fontWeight: "600",
    cursor: "pointer",
  },
  confirmModalBtn: {
    flex: 2,
    padding: "11px",
    borderRadius: "6px",
    border: "none",
    backgroundColor: "#16a34a",
    color: "#fff",
    fontWeight: "bold",
    fontSize: "15px",
  },
};
