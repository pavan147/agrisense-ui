import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { api, saveSession } from "./api/client";
import App from "./App";

const profile = {
  firstName: "Test",
  lastName: "Farmer",
  email: "farm@example.org",
  mobileNumber: "9999999999",
  roles: ["FARMER"],
  status: "ACTIVE",
};
const password = "sample123";
const token = {
  accessToken: "test." + btoa("{}") + ".fixture",
  expiresIn: 900,
};
const adapter = vi.fn();
api.defaults.adapter = adapter;
const success = (data) => ({ data, status: 200 });
const failure =
  (status, data = {}) =>
  (config) =>
    Promise.reject(
      new AxiosError(
        "failed",
        null,
        config,
        null,
        status ? { status, data } : undefined,
      ),
    );
function start(path = "/login", mobile = false) {
  window.matchMedia = () => ({
    matches: mobile,
    addEventListener() {},
    removeEventListener() {},
  });
  history.replaceState(null, "", path);
  render(<App />);
  return screen.findByRole("heading");
}
function fill(values) {
  for (const [id, value] of Object.entries(values))
    fireEvent.change(document.getElementById(id), { target: { value } });
}
const credentials = { email: profile.email, password };
const registration = {
  firstName: profile.firstName,
  lastName: profile.lastName,
  mobileNumber: profile.mobileNumber,
  ...credentials,
};
function submit() {
  fireEvent.click(
    screen.getByRole("button", { name: /^(Log in|Create account)$/ }),
  );
}
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  adapter.mockReset();
});

it("renders and validates registration", async () => {
  await start("/register");
  expect(screen.getByLabelText("Mobile number")).toBeTruthy();
  submit();
  await screen.findByText("First name is required");
  fill({
    mobileNumber: "111",
    password: "😀".repeat(19),
    confirmPassword: "wrong",
  });
  submit();
  await screen.findByText("Enter 10 to 15 digits");
  screen.getByText("Passwords do not match");
  screen.getByText(/72 UTF/);
  expect(adapter).not.toHaveBeenCalled();
});
it("maps duplicate email and backend field errors", async () => {
  await start("/register");
  adapter
    .mockImplementationOnce(failure(409))
    .mockImplementationOnce(
      failure(400, { fieldErrors: { lastName: "Check surname" } }),
    );
  fill({ ...registration, confirmPassword: password });
  submit();
  await screen.findByText(/already registered/);
  submit();
  await screen.findByText("Check surname");
});
it("registers only allowed fields then shows login", async () => {
  await start("/register");
  adapter.mockResolvedValueOnce({ status: 201, data: { userId: 1 } });
  fill({ ...registration, confirmPassword: password });
  submit();
  await screen.findByText("Welcome back");
  expect(JSON.parse(adapter.mock.calls[0][0].data)).toEqual(registration);
  expect(location.pathname).toBe("/login");
});
it("validates login", async () => {
  await start();
  fill({ email: "x" });
  submit();
  await screen.findByText("Enter a valid email");
  screen.getByText("Password is required");
});
it.each([
  [401, /Invalid email or password/],
  [0, /Cannot reach/],
  [500, /Something went wrong/],
])("handles login failure %i", async (status, message) => {
  await start();
  adapter.mockImplementationOnce(failure(status));
  fill(credentials);
  submit();
  await screen.findByText(message);
  expect(location.pathname).toBe("/login");
});
it("logs in with Enter, attaches bearer token and logs out", async () => {
  await start();
  adapter
    .mockResolvedValueOnce(success(token))
    .mockResolvedValueOnce(success(profile));
  fill(credentials);
  const keyboard = userEvent.setup();
  await keyboard.tab();
  expect(document.activeElement.id).toBe("email");
  await keyboard.tab();
  await keyboard.keyboard("{Enter}");
  await screen.findByText("Welcome, Test!");
  const [login, me] = adapter.mock.calls;
  expect(login[0].headers.Authorization).toBeUndefined();
  expect(me[0].url).toBe("/users/me");
  expect(me[0].headers.Authorization).toBe("Bearer " + token.accessToken);
  fireEvent.click(screen.getByLabelText("Log out"));
  await screen.findByText("Welcome back");
  expect(sessionStorage.length).toBe(0);
});
it("returns to requested profile after login", async () => {
  await start("/profile");
  expect(location.pathname).toBe("/login");
  adapter
    .mockResolvedValueOnce(success(token))
    .mockResolvedValueOnce(success(profile));
  fill(credentials);
  submit();
  await screen.findByText(profile.email);
  screen.getByText("ACTIVE");
  screen.getByText("FARMER");
});
it("restores session on public page and opens mobile drawer", async () => {
  saveSession(token);
  adapter.mockResolvedValueOnce(success(profile));
  await start("/register", true);
  expect(location.pathname).toBe("/dashboard");
  expect(screen.queryByRole("navigation")).toBeNull();
  fireEvent.click(screen.getByLabelText("Toggle navigation"));
  await screen.findByRole("navigation");
});
it.each([true, false])(
  "expires session locally or on protected 401 (%s)",
  async (local) => {
    saveSession({ ...token, expiresIn: local ? -1 : 900 });
    adapter.mockImplementationOnce(failure(401));
    await start("/dashboard");
    await waitFor(() => expect(location.pathname).toBe("/login"));
    await screen.findByText(/Your session has expired/);
    expect(adapter).toHaveBeenCalledTimes(local ? 0 : 1);
  },
);
