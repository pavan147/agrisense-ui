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

// FR-02. Mock the Axios adapter so the real interceptors and routes still run.
const admin = { ...profile, userId: 1, roles: ["ADMIN"] };
const target = {
  ...profile,
  userId: 2,
  firstName: "Alex",
  createdAt: "2026-01-01T00:00:00Z",
};
const page = { content: [target], totalElements: 42 };
const roleOptions = [
  { name: "ADMIN", description: "Administrator" },
  { name: "FARMER", description: "Farmer" },
];
function asAdmin(path = "/admin/users", account = admin) {
  saveSession(token);
  adapter.mockResolvedValueOnce(success(account));
  return start(path);
}
const click = async (text) => fireEvent.click(await screen.findByText(text));
const button = (name) => screen.getByRole("button", { name });

it("requires login for admin URLs", async () => {
  await start("/admin/users");
  expect(location.pathname).toBe("/login");
});
it("blocks farmer access before requesting admin data", async () => {
  await asAdmin("/admin/users", profile);
  await screen.findByText(/Access denied/);
  expect(adapter).toHaveBeenCalledTimes(1);
});
it("uses global totals and shows both dashboards for dual roles", async () => {
  adapter.mockResolvedValue(success(page));
  await asAdmin("/", { ...admin, roles: ["FARMER", "ADMIN"] });
  await waitFor(() => expect(screen.getAllByText("42")).toHaveLength(5));
  expect(location.pathname).toBe("/admin/dashboard");
  screen.getByText("Admin Dashboard");
  screen.getByText("Dashboard");
  expect(adapter.mock.calls.slice(1).map(([c]) => c.params.role)).toContain(
    "ADMIN",
  );
});
it("pages, filters, sorts and searches the server list", async () => {
  adapter.mockResolvedValue(success(page));
  await asAdmin();
  await screen.findByText("Alex Farmer");
  const last = () => adapter.mock.calls.at(-1)[0].params;
  fireEvent.click(button(/next page/i));
  await waitFor(() => expect(last().page).toBe(1));
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "ACTIVE" },
  });
  fireEvent.change(screen.getByLabelText("Role"), {
    target: { value: "FARMER" },
  });
  await click("Email Address");
  fireEvent.change(screen.getByPlaceholderText(/Search by name/), {
    target: { value: "Alex" },
  });
  await waitFor(() =>
    expect(last()).toMatchObject({
      page: 0,
      size: 20,
      status: "ACTIVE",
      role: "FARMER",
      sortBy: "email",
      search: "Alex",
    }),
  );
  await click("Clear Filters");
  await waitFor(() => expect(last().search).toBeUndefined());
});
it("opens details from the actions menu", async () => {
  const ready = asAdmin();
  adapter
    .mockResolvedValueOnce(success(page))
    .mockResolvedValueOnce(success(target));
  await ready;
  fireEvent.click(await screen.findByLabelText("Actions for Alex Farmer"));
  await click("View Details");
  await screen.findByText("Last updated");
  expect(location.pathname).toBe("/admin/users/2");
});
async function details(user = target) {
  const ready = asAdmin("/admin/users/" + user.userId);
  adapter.mockResolvedValueOnce(success(user));
  await ready;
  await screen.findByText("Last updated");
}
it.each(["ACTIVE", "INACTIVE"])(
  "changes %s status only after confirmation",
  async (status) => {
    await details({ ...target, status });
    const next = status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const action = status === "ACTIVE" ? "Deactivate User" : "Activate User";
    await click(action);
    expect(adapter).toHaveBeenCalledTimes(2);
    adapter
      .mockResolvedValueOnce(success({ status: next }))
      .mockResolvedValueOnce(success({ ...target, status: next }));
    fireEvent.click(button(action));
    await screen.findByText(next);
    const request = adapter.mock.calls[2][0];
    expect(request.method).toBe("patch");
    expect(JSON.parse(request.data)).toEqual({ status: next });
  },
);
it("cancels a deactivation", async () => {
  await details();
  await click("Deactivate User");
  await click("Cancel");
  expect(adapter).toHaveBeenCalledTimes(2);
});
it("validates roles and confirms granting administrator access", async () => {
  await details();
  adapter.mockResolvedValueOnce(success(roleOptions));
  await click("Manage Roles");
  const farmer = await screen.findByLabelText("FARMER");
  expect(button("Save Changes").disabled).toBe(true);
  fireEvent.click(farmer);
  screen.getByText("Select at least one role.");
  expect(button("Save Changes").disabled).toBe(true);
  fireEvent.click(farmer);
  fireEvent.click(screen.getByLabelText("ADMIN"));
  await click("Save Changes");
  expect(adapter).toHaveBeenCalledTimes(3);
  const roles = ["FARMER", "ADMIN"];
  adapter
    .mockResolvedValueOnce(success({ roles }))
    .mockResolvedValueOnce(success({ ...target, roles }));
  await click("Confirm");
  await screen.findByText("Roles updated.");
  const request = adapter.mock.calls[3][0];
  expect(request.method).toBe("put");
  expect(JSON.parse(request.data)).toEqual({ roles });
});
it("disables self-deactivation and removal of own ADMIN role", async () => {
  await details(admin);
  expect(button("Deactivate User").disabled).toBe(true);
  adapter.mockResolvedValueOnce(success(roleOptions));
  await click("Manage Roles");
  expect((await screen.findByLabelText("ADMIN")).disabled).toBe(true);
});
it("keeps account data after a last-admin conflict", async () => {
  await details({ ...target, roles: ["ADMIN"] });
  await click("Deactivate User");
  adapter.mockImplementationOnce(
    failure(409, { errorCode: "LAST_ACTIVE_ADMIN_REQUIRED" }),
  );
  fireEvent.click(button("Deactivate User"));
  await screen.findByText(/one active administrator/);
  screen.getByText("ACTIVE");
});
it("allows retry on access denied without logging out", async () => {
  const ready = asAdmin();
  adapter
    .mockImplementationOnce(failure(403))
    .mockResolvedValueOnce(success({ ...page, content: [], totalElements: 0 }));
  await ready;
  await screen.findByText("Access denied.");
  await click("Retry");
  await screen.findByText(/No matching users/);
});
it("handles a rejected admin session", async () => {
  const ready = asAdmin();
  adapter.mockImplementationOnce(failure(401));
  await ready;
  await screen.findByText("Welcome back");
  expect(sessionStorage.length).toBe(0);
});

it("shows a missing account with a link back", async () => {
  const ready = asAdmin("/admin/users/99");
  adapter.mockImplementationOnce(failure(404, { errorCode: "USER_NOT_FOUND" }));
  await ready;
  await screen.findByText("User not found.");
  expect(screen.getByText(/Back to Users/).getAttribute("href")).toBe(
    "/admin/users",
  );
});

it("ignores an older response after the filter changes", async () => {
  const pending = Promise.withResolvers();
  const ready = asAdmin();
  adapter
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(success(page));
  await ready;
  await waitFor(() => expect(adapter).toHaveBeenCalledTimes(2));
  fireEvent.change(screen.getByLabelText("Role"), {
    target: { value: "FARMER" },
  });
  await screen.findByText("Alex Farmer");
  pending.resolve(success({ content: [], totalElements: 0 }));
  await pending.promise;
  await waitFor(() => expect(screen.getByText("Alex Farmer")).toBeTruthy());
});

it("returns an administrator to a requested user after login", async () => {
  await start("/admin/users/2");
  adapter
    .mockResolvedValueOnce(success(token))
    .mockResolvedValueOnce(success(admin))
    .mockResolvedValueOnce(success(target));
  fill(credentials);
  submit();
  await screen.findByText("Last updated");
  expect(location.pathname).toBe("/admin/users/2");
});
