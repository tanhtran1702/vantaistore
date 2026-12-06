import { createContext, useContext, useState, useEffect } from "react";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem("shoe_cart");
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem("shoe_cart", JSON.stringify(cart));
  }, [cart]);

  const addToCart = (shoe, size, quantity = 1) => {
    setCart((prev) => {
      const variant = shoe.variants?.find((v) => v.size === size);
      const maxStock = variant ? variant.stock : 99;
      const existing = prev.find(
        (item) => item.id === shoe.id && item.size === size,
      );

      if (existing) {
        return prev.map((item) =>
          item.id === shoe.id && item.size === size
            ? {
                ...item,
                quantity: Math.min(item.quantity + quantity, maxStock),
                maxStock,
              }
            : item,
        );
      }

      return [
        ...prev,
        {
          id: shoe.id,
          name: shoe.name,
          brand: shoe.brand,
          price: shoe.price,
          image: shoe.image,
          size,
          quantity: Math.min(quantity, maxStock),
          maxStock,
        },
      ];
    });
  };

  const updateQuantity = (id, size, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id === id && item.size === size) {
            const nextQty = item.quantity + delta;
            const cappedQty = item.maxStock
              ? Math.min(nextQty, item.maxStock)
              : nextQty;
            return { ...item, quantity: cappedQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0),
    );
  };

  const removeFromCart = (id, size) => {
    setCart((prev) =>
      prev.filter((item) => !(item.id === id && item.size === size)),
    );
  };

  const clearCart = () => setCart([]);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        totalItems,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
