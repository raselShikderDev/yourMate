import { configureStore } from "@reduxjs/toolkit";
import adminOrders from "../features/admin/slice";
import adminCatalog from "../features/adminCatalog/slice";
import adminTickets from "../features/adminTickets/slice";
import auth from "../features/auth/slice";
import cart from "../features/cart/slice";
import catalog from "../features/catalog/slice";
import checkout from "../features/checkout/slice";
import coupons from "../features/coupons/slice";
import liveEvents from "../features/live-events/slice";
import orders from "../features/orders/slice";

export function makeStore() {
  return configureStore({
    reducer: {
      auth, catalog, cart, checkout, orders,
      adminOrders, adminTickets, adminCatalog, coupons, liveEvents,
    },
    devTools: false,
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];