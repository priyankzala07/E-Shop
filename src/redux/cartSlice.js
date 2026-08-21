import { createSlice } from '@reduxjs/toolkit';

const getCurrentUserId = () => {
  try {
    const userInfo = JSON.parse(localStorage.getItem('userInfo') || 'null');
    return userInfo?._id || null;
  } catch {
    return null;
  }
};

const getStorageKey = (userId) => `cartItems_${userId || 'guest'}`;

const loadCart = (userId) => {
  try {
    const stored = localStorage.getItem(getStorageKey(userId));
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

const initialUserId = getCurrentUserId();

const initialState = {
  userId: initialUserId,
  cartItems: loadCart(initialUserId)
};

const persistCart = (userId, cartItems) => {
  localStorage.setItem(getStorageKey(userId), JSON.stringify(cartItems));
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    setUserCart: (state, action) => {
      state.userId = action.payload || null;
      state.cartItems = loadCart(state.userId);
    },

    addToCart: (state, action) => {
      const item = action.payload;

      if (!item.productId || !Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) {
        return;
      }

      const normalizedItem = {
        ...item,
        qty: Number(item.qty)
      };

      const existItem = state.cartItems.find(
        (x) => x.productId === normalizedItem.productId
      );

      if (existItem) {
        state.cartItems = state.cartItems.map((x) =>
          x.productId === normalizedItem.productId ? normalizedItem : x
        );
      } else {
        state.cartItems.push(normalizedItem);
      }

      persistCart(state.userId, state.cartItems);
    },

    removeFromCart: (state, action) => {
      state.cartItems = state.cartItems.filter(
        (x) => x.productId !== action.payload
      );

      persistCart(state.userId, state.cartItems);
    },

    clearCart: (state) => {
      state.cartItems = [];
      localStorage.removeItem(getStorageKey(state.userId));
    }
  }
});

export const {
  setUserCart,
  addToCart,
  removeFromCart,
  clearCart
} = cartSlice.actions;

export default cartSlice.reducer;
