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
