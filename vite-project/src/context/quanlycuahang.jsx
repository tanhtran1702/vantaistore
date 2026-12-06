import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { initialShoes } from "../data/shoes";

const StoreContext = createContext();
const API_URL = "http://localhost:5000/api";
const LOCAL_SHOES_KEY = "shoe_products";
const LOCAL_ORDERS_KEY = "shoe_orders";

// Quy định luồng chuyển trạng thái hợp lệ cho Admin
const VALID_TRANSITIONS = {
  "Chờ xác nhận": ["Đang giao", "Đã hủy"],
  "Đang giao": ["Đã giao", "Đã hủy"],
  "Đã giao": [],
  "Đã hủy": [],
};

// Chuẩn hóa dữ liệu đơn hàng từ SQL Server về đúng định dạng Frontend đang dùng
const normalizeOrder = (o) => ({
  dbId: o.id,
  id: o.order_code || String(o.id),
  userId: o.user_id ?? null,
  userEmail: o.user_email ?? "",
  customer: {
    fullName: o.customer_name || "",
    phone: o.customer_phone || "",
    address: o.customer_address || "",
  },
  customerName: o.customer_name || "",
  customerPhone: o.customer_phone || "",
  customerAddress: o.customer_address || "",
  items: (o.items || []).map((item) => ({
    id: item.product_id ?? item.id,
    product_id: item.product_id ?? item.id,
    name: item.product_name ?? item.name,
    product_name: item.product_name ?? item.name,
    image: item.product_image ?? item.image,
    product_image: item.product_image ?? item.image,
    size: item.size,
    quantity: item.quantity,
    price: item.price,
  })),
  totalPrice: o.total_price ?? 0,
  paymentMethod: o.payment_method || "COD",
  paymentStatus: o.payment_status || "Thanh toán khi nhận hàng",
  transferContent: o.transfer_content || "",
  paidAt: o.paid_at ? new Date(o.paid_at).toLocaleString("vi-VN") : null,
  status: o.status || "Chờ xác nhận",
  createdAt: o.created_at
    ? new Date(o.created_at).toLocaleString("vi-VN")
    : new Date().toLocaleString("vi-VN"),
  updatedAt: o.updated_at
    ? new Date(o.updated_at).toLocaleString("vi-VN")
    : null,
});

const loadLocalShoes = () => {
  try {
    const saved = localStorage.getItem(LOCAL_SHOES_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : initialShoes;
  } catch {
    return initialShoes;
  }
};

const loadLocalOrders = () => {
  try {
    const saved = localStorage.getItem(LOCAL_ORDERS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export function StoreProvider({ children }) {
  const [shoes, setShoes] = useState(loadLocalShoes);
  const [orders, setOrders] = useState(loadLocalOrders);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SHOES_KEY, JSON.stringify(shoes));
    } catch {
      // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
  }, [shoes]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
  }, [orders]);

  const fetchShoes = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/shoes`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setShoes(data);
      }
    } catch {
      // Không có Backend (Vercel) -> giữ nguyên dữ liệu localStorage
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/orders`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        setOrders(data.map(normalizeOrder));
      }
    } catch {
      // Không có Backend (Vercel) -> giữ nguyên dữ liệu localStorage
    }
  }, []);

  useEffect(() => {
    fetchShoes();
    fetchOrders();
  }, [fetchShoes, fetchOrders]);

  const addShoe = async (newShoe) => {
    try {
      const res = await fetch(`${API_URL}/shoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newShoe),
      });
      if (!res.ok) throw new Error("API_ERROR");
      await fetchShoes();
    } catch (err) {
      if (err.message === "API_ERROR") {
        alert("Lỗi khi thêm sản phẩm vào SQL Server!");
        return;
      }
      // Dự phòng localStorage khi chạy trên Vercel
      const defaultVariants =
        Array.isArray(newShoe.variants) && newShoe.variants.length > 0
          ? newShoe.variants
          : [38, 39, 40, 41, 42].map((size) => ({ size, stock: 10 }));

      const localShoe = {
        ...newShoe,
        id: Date.now(),
        price: Number(newShoe.price) || 0,
        variants: defaultVariants,
      };
      setShoes((prev) => [localShoe, ...prev]);
    }
  };

  const updateShoe = async (id, updatedData) => {
    try {
      const res = await fetch(`${API_URL}/shoes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      if (!res.ok) throw new Error("API_ERROR");
      await fetchShoes();
    } catch {
      // Dự phòng localStorage khi chạy trên Vercel
      setShoes((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...updatedData } : item,
        ),
      );
    }
  };

  const deleteShoe = async (id) => {
    try {
      const res = await fetch(`${API_URL}/shoes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("API_ERROR");
      setShoes((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Dự phòng localStorage khi chạy trên Vercel
      setShoes((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const updateStock = async (shoeId, size, delta) => {
    const targetShoe = shoes.find((s) => s.id === shoeId);
    const currentVariant = targetShoe?.variants?.find((v) => v.size === size);
    const currentStock = currentVariant ? currentVariant.stock : 0;
    const nextStock = Math.max(0, currentStock + delta);

    setShoes((prev) =>
      prev.map((shoe) => {
        if (shoe.id !== shoeId) return shoe;
        return {
          ...shoe,
          variants: shoe.variants.map((v) =>
            v.size === size ? { ...v, stock: nextStock } : v,
          ),
        };
      }),
    );

    try {
      await fetch(`${API_URL}/shoes/${shoeId}/stock`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ size, stock: nextStock }),
      });
    } catch {
      // Không có Backend (Vercel) -> giữ nguyên state & localStorage đã cập nhật
    }
  };

  const createOrder = async (
    customer,
    cartItems,
    totalPrice,
    currentUser = null,
    paymentInfo = null,
  ) => {
    const fullName = customer?.fullName?.trim() || "";
    const phone = customer?.phone?.trim() || "";
    const address = customer?.address?.trim() || "";

    const paymentMethod = paymentInfo?.method || "COD";
    const paymentStatus =
      paymentInfo?.status ||
      (paymentMethod === "QR"
        ? "Chờ xác nhận chuyển khoản"
        : "Thanh toán khi nhận hàng");
    const transferContent = paymentInfo?.transferContent || "";
    const orderCode = "DH" + Date.now().toString().slice(-5);

    const payload = {
      order_code: orderCode,
      user_id: typeof currentUser?.id === "number" ? currentUser.id : null,
      user_email: currentUser?.email ?? "",
      customer_name: fullName,
      customer_phone: phone,
      customer_address: address,
      total_price: totalPrice,
      payment_method: paymentMethod,
      payment_status: paymentStatus,
      transfer_content: transferContent,
      items: cartItems.map((item) => ({
        product_id: item.id,
        product_name: item.name,
        product_image: item.image,
        size: item.size,
        quantity: item.quantity,
        price: item.price,
      })),
    };

    try {
      const res = await fetch(`${API_URL}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const apiError = new Error(data.message || "Đặt hàng thất bại");
        apiError.isApiError = true;
        throw apiError;
      }

      await Promise.all([fetchShoes(), fetchOrders()]);

      return {
        ...normalizeOrder({ ...data.order, items: payload.items }),
        id: orderCode,
      };
    } catch (err) {
      if (err.isApiError) throw err;

      // Dự phòng localStorage khi chạy trên Vercel
      setShoes((prev) =>
        prev.map((shoe) => {
          const orderedForShoe = cartItems.filter((i) => i.id === shoe.id);
          if (orderedForShoe.length === 0) return shoe;
          return {
            ...shoe,
            variants: shoe.variants.map((v) => {
              const matched = orderedForShoe.find(
                (i) => Number(i.size) === Number(v.size),
              );
              return matched
                ? { ...v, stock: Math.max(0, v.stock - matched.quantity) }
                : v;
            }),
          };
        }),
      );

      const localOrder = normalizeOrder({
        ...payload,
        id: Date.now(),
        status: "Chờ xác nhận",
        created_at: new Date().toISOString(),
      });

      setOrders((prev) => [localOrder, ...prev]);
      return localOrder;
    }
  };

  const confirmOrderPayment = async (orderId) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return false;
    if (targetOrder.status === "Đã hủy") return false;
    if (targetOrder.paymentStatus === "Đã thanh toán") return false;

    try {
      const targetParam = targetOrder.dbId || orderId;
      const res = await fetch(`${API_URL}/orders/${targetParam}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_status: "Đã thanh toán" }),
      });
      if (!res.ok) return false;
      await fetchOrders();
      return true;
    } catch {
      // Dự phòng localStorage khi chạy trên Vercel
      const nowStr = new Date().toLocaleString("vi-VN");
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                paymentStatus: "Đã thanh toán",
                paidAt: nowStr,
                updatedAt: nowStr,
              }
            : o,
        ),
      );
      return true;
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return false;

    const allowedNext = VALID_TRANSITIONS[targetOrder.status] || [];
    if (!allowedNext.includes(newStatus)) {
      return false;
    }

    try {
      const targetParam = targetOrder.dbId || orderId;
      const res = await fetch(`${API_URL}/orders/${targetParam}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) return false;

      await Promise.all([fetchOrders(), fetchShoes()]);
      return true;
    } catch {
      // Dự phòng localStorage khi chạy trên Vercel
      const nowStr = new Date().toLocaleString("vi-VN");

      if (newStatus === "Đã hủy") {
        setShoes((prev) =>
          prev.map((shoe) => {
            const canceledItems = targetOrder.items.filter(
              (i) => i.id === shoe.id,
            );
            if (canceledItems.length === 0) return shoe;
            return {
              ...shoe,
              variants: shoe.variants.map((v) => {
                const matched = canceledItems.find(
                  (i) => Number(i.size) === Number(v.size),
                );
                return matched
                  ? { ...v, stock: v.stock + matched.quantity }
                  : v;
              }),
            };
          }),
        );
      }

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const isCodDelivered =
            newStatus === "Đã giao" && o.paymentMethod === "COD";
          return {
            ...o,
            status: newStatus,
            paymentStatus: isCodDelivered ? "Đã thanh toán" : o.paymentStatus,
            paidAt: isCodDelivered ? nowStr : o.paidAt,
            updatedAt: nowStr,
          };
        }),
      );
      return true;
    }
  };

  const resetDemoData = async () => {
    await Promise.all([fetchShoes(), fetchOrders()]);
  };

  return (
    <StoreContext.Provider
      value={{
        shoes,
        orders,
        addShoe,
        updateShoe,
        deleteShoe,
        updateStock,
        createOrder,
        confirmOrderPayment,
        updateOrderStatus,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);
