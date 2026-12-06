const ORDERS_KEY = "shoe_orders";

export function getOrders() {
  try {
    const saved = localStorage.getItem(ORDERS_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNewOrder({
  currentUser,
  customerName,
  customerPhone,
  customerAddress,
  items,
  totalPrice,
}) {
  const orders = getOrders();

  const normalizedItems = (items || []).map((item) => ({
    id: item.id,
    name: item.name || "Sản phẩm",
    image: item.image || "",
    size: item.size || "",
    price: Number(item.price) || 0,
    quantity: Number(item.quantity ?? item.qty ?? 1),
  }));

  const calculatedTotal =
    Number(totalPrice) ||
    normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const newOrder = {
    id: "DH" + Date.now().toString().slice(-6),
    userId: currentUser?.id || null,
    userEmail: currentUser?.email || "",
    customerName: customerName || currentUser?.fullName || "Khách lẻ",
    customerPhone: customerPhone || "",
    customerAddress: customerAddress || "",
    items: normalizedItems,
    totalPrice: calculatedTotal,
    status: "Chờ xác nhận",
    createdAt: new Date().toLocaleString("vi-VN"),
  };

  const updated = [newOrder, ...orders];
  localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
  return newOrder;
}

export function updateOrderStatus(orderId, newStatus) {
  const orders = getOrders();
  const updated = orders.map((order) =>
    order.id === orderId ? { ...order, status: newStatus } : order,
  );
  localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
  return updated;
}
