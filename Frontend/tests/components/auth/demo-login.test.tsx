import { configureStore } from "@reduxjs/toolkit";
import { beforeEach } from "vitest";

beforeEach(() => {
  const dialogProto = HTMLDialogElement.prototype as any;
  if (!dialogProto.showModal) dialogProto.showModal = () => {};
  if (!dialogProto.close) dialogProto.close = () => {};
});
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/auth/auth-form";
import authReducer from "@/features/auth/slice";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => ({ get: () => null }),
}));

function testStore() {
  return configureStore({
    reducer: { auth: authReducer },
    devTools: false,
  });
}

describe("AuthForm demo login", () => {
  it("opens the demo login modal with Customer and Staff options", async () => {
    const user = userEvent.setup();
    const store = testStore();

    render(
      <Provider store={store}>
        <AuthForm mode="login" />
      </Provider>,
    );

    await user.click(screen.getByRole("button", { name: /try a demo account/i }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeVisible();
    expect(screen.getByText("Customer")).toBeVisible();
    expect(screen.getByText("Staff")).toBeVisible();
  });
});
