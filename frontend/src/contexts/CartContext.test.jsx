import { act, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartProvider, useCart } from "./CartContext.jsx";

vi.mock("../services/storefrontService.js", () => ({
  storefrontService: {
    config: vi.fn(() => Promise.resolve({ order_max_items: 3 })),
  },
}));

const businessA = {
  id: 1,
  slug: "tienda-a",
  name: "Tienda A",
  reputation_exempt: false,
};
const businessB = {
  id: 2,
  slug: "tienda-b",
  name: "Tienda B",
  reputation_exempt: false,
};
const productA = { id: 10, name: "Manzana", price: 5, unit_key: "kg" };
const productB = { id: 20, name: "Pera", price: 7, unit_key: "kg" };

const renderCart = async () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  let cart;
  const Probe = () => {
    cart = useCart();
    return null;
  };
  render(
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <Probe />
      </CartProvider>
    </QueryClientProvider>
  );
  await waitFor(() => expect(cart.maxItems).toBe(3));
  return { getCart: () => cart };
};

const readStoredCart = () => JSON.parse(localStorage.getItem("ecd_cart"));

describe("CartContext", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("agrega productos y acumula la misma línea", async () => {
    const { getCart } = await renderCart();

    await act(async () => {
      expect(getCart().addItem(businessA, productA, 1)).toEqual({ ok: true });
    });
    await waitFor(() => expect(readStoredCart().items).toHaveLength(1));

    await act(async () => {
      expect(getCart().addItem(businessA, productA, 1)).toEqual({ ok: true });
    });
    await waitFor(() => expect(readStoredCart().items[0].quantity).toBe(2));
  });

  it("rechaza mezclar negocios y respeta el máximo de artículos", async () => {
    const { getCart } = await renderCart();

    await act(async () => {
      expect(getCart().addItem(businessA, productA, 2)).toEqual({ ok: true });
    });
    await waitFor(() => expect(readStoredCart().items[0].quantity).toBe(2));

    await act(async () => {
      expect(getCart().addItem(businessB, productB, 1)).toEqual({
        ok: false,
        reason: "other_business",
        business: expect.objectContaining({ id: 1 }),
      });
    });

    await act(async () => {
      expect(getCart().addItem(businessA, productA, 2)).toEqual({
        ok: false,
        reason: "max_items",
        maxItems: 3,
      });
    });
  });

  it("replaceCart reemplaza el carrito completo", async () => {
    const { getCart } = await renderCart();

    await act(async () => {
      getCart().addItem(businessA, productA, 2);
    });
    await waitFor(() => expect(readStoredCart().items[0].name).toBe("Manzana"));

    await act(async () => {
      expect(getCart().replaceCart(businessB, productB, 1)).toEqual({ ok: true });
    });
    await waitFor(() => {
      const stored = readStoredCart();
      expect(stored.business.id).toBe(2);
      expect(stored.items).toHaveLength(1);
      expect(stored.items[0].name).toBe("Pera");
    });
  });
});
