import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom exposes HTMLDialogElement on `window` but not as a global in the test
// environment. The demo-login modal renders a <dialog> and its test asserts
// against HTMLDialogElement.prototype, so provide the global here.
if (typeof globalThis.HTMLDialogElement === "undefined" && typeof window !== "undefined" && window.HTMLDialogElement) {
  (globalThis as Record<string, unknown>).HTMLDialogElement = window.HTMLDialogElement;
}

// jsdom does not implement <dialog>.showModal/close. Stub them to toggle the
// `open` property so testing-library's role="dialog" query can find the element
// and the component can call the methods without throwing.
if (typeof globalThis.HTMLDialogElement !== "undefined") {
  const proto = globalThis.HTMLDialogElement.prototype as {
    showModal?: () => void;
    close?: () => void;
  };
  if (typeof proto.showModal !== "function") {
    proto.showModal = function showModal(this: { open: boolean }) {
      this.open = true;
    };
  }
  if (typeof proto.close !== "function") {
    proto.close = function close(this: { open: boolean }) {
      this.open = false;
    };
  }
}

afterEach(cleanup);
