import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChakraProvider } from "@chakra-ui/react";
import App from "./App";
import AppProvider from "./context/AppProvider";
import theme from "./theme";

// No server in tests: every GET returns an empty list
vi.mock("./lib/api", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  };
});

const renderAt = (path) =>
  render(
    <ChakraProvider theme={theme}>
      <MemoryRouter initialEntries={[path]}>
        <AppProvider>
          <App />
        </AppProvider>
      </MemoryRouter>
    </ChakraProvider>
  );

beforeEach(() => localStorage.clear());

test("home page shows the hero and calls to action", async () => {
  renderAt("/");
  expect(await screen.findByText(/designs ready/i)).toBeInTheDocument();
  // Hero and footer both link to the library
  const links = screen.getAllByRole("link", { name: /browse designs/i });
  expect(links.length).toBeGreaterThan(0);
  links.forEach((l) => expect(l).toHaveAttribute("href", "/designs"));
});

test("design library shows an empty state when nothing matches", async () => {
  renderAt("/designs");
  expect(await screen.findByText(/no designs match/i)).toBeInTheDocument();
});

test("signed-out visitors are sent to log in from protected pages", async () => {
  renderAt("/orders");
  expect(await screen.findByRole("heading", { name: /log in/i })).toBeInTheDocument();
});

test("architect dashboard is hidden from customers", async () => {
  localStorage.setItem("userInfo", JSON.stringify({ _id: "u1", name: "Sam", role: "customer", token: "t" }));
  renderAt("/dashboard");
  expect(await screen.findByText(/designs ready/i)).toBeInTheDocument();
});

test("after login the cart drops the user's own designs and ones they already own", async () => {
  const { api } = await import("./lib/api");
  api.get.mockImplementation((url) => Promise.resolve({ data: url === "/api/orders/owned" ? ["d2"] : [] }));
  localStorage.setItem("userInfo", JSON.stringify({ _id: "u1", name: "Maya", role: "architect", token: "t" }));
  const item = (id, title, architectId) => ({ _id: id, title, price: 100, architectId, architectName: "Studio", customization: "" });
  localStorage.setItem(
    "cart",
    JSON.stringify([item("d1", "My Kiosk", "u1"), item("d2", "Bought Shelter", "u2"), item("d3", "Garden Wall", "u2")])
  );

  renderAt("/cart");

  expect(await screen.findByText(/it's your own design/)).toBeInTheDocument();
  expect(await screen.findByText(/you already own it/)).toBeInTheDocument();
  expect(screen.getAllByText("Garden Wall").length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: "My Kiosk" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Bought Shelter" })).not.toBeInTheDocument();
  api.get.mockImplementation(() => Promise.resolve({ data: [] }));
});
