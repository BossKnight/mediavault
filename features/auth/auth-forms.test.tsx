// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signIn, push } = vi.hoisted(() => ({ signIn: vi.fn(), push: vi.fn() }));
vi.mock("next-auth/react", () => ({ signIn }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { LoginForm } from "@/features/auth/login-form";
import { RegisterForm } from "@/features/auth/register-form";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { TOO_MANY_LOGIN_ATTEMPTS } from "@/lib/auth-errors";

const EMAIL = "reader@example.com";
const PASSWORD = "correct-horse";
const UNREACHABLE = "Couldn't reach the server. Check your connection and try again.";
const fetchMock = vi.fn<typeof fetch>();

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const sentBody = () => JSON.parse(String(fetchMock.mock.calls[0]![1]!.body));

function submit(button: string, fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) type(label, value);
  press(button);
}

/** The form says what went wrong and can be sent again. */
async function expectRetry(message: string, button: string) {
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByRole("button", { name: button })).toBeEnabled();
}

beforeEach(() => {
  signIn.mockReset().mockResolvedValue({ ok: true });
  push.mockReset();
  fetchMock.mockReset().mockImplementation(async () => Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("signing in", () => {
  const credentials = { Email: EMAIL, Password: PASSWORD };

  it("goes to the page that asked for it", async () => {
    render(<LoginForm redirectTo="/wishlist" />);
    submit("Sign in", credentials);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/wishlist"));
    expect(signIn).toHaveBeenCalledWith("credentials", { email: EMAIL, password: PASSWORD, redirect: false });
  });

  it.each([
    ["a wrong password", async () => ({ error: "CredentialsSignin" }), "Incorrect email or password."],
    ["too many attempts", async () => ({ error: TOO_MANY_LOGIN_ATTEMPTS }), "Too many sign-in attempts."],
    ["an unreachable server", async () => Promise.reject(new TypeError("Failed to fetch")), UNREACHABLE],
  ])("explains %s and lets the user try again", async (_name, answer, message) => {
    signIn.mockImplementation(answer);
    render(<LoginForm />);
    submit("Sign in", credentials);

    await expectRetry(message, "Sign in");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks for what's missing before sending anything", () => {
    render(<LoginForm />);
    submit("Sign in", { Email: "reader" });

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");
    expect(signIn).not.toHaveBeenCalled();
  });
});

describe("creating an account", () => {
  const account = { "Name (optional)": " ", Email: EMAIL, Password: PASSWORD };

  it("signs in and opens the vault", async () => {
    render(<RegisterForm />);
    submit("Create account", account);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/vault"));
    expect(sentBody()).toEqual({ email: EMAIL, password: PASSWORD });
  });

  it("links to sign-in when the account exists but signing in failed", async () => {
    signIn.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<RegisterForm />);
    submit("Create account", account);

    expect(await screen.findByRole("status")).toHaveTextContent("Your account is ready.");
    expect(screen.getByRole("link", { name: "Sign in to continue" })).toHaveAttribute("href", "/login");
    expect(push).not.toHaveBeenCalled();
  });

  it("shows why the server refused", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "Sign-up is closed." }, { status: 403 }));
    render(<RegisterForm />);
    submit("Create account", account);

    await expectRetry("Sign-up is closed.", "Create account");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("says when the server can't be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<RegisterForm />);
    submit("Create account", account);

    await expectRetry(UNREACHABLE, "Create account");
  });

  it("refuses a short password before sending anything", () => {
    render(<RegisterForm />);
    submit("Create account", { ...account, Password: "short" });

    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Password must be at least 8 characters.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("asking for a reset link", () => {
  it("doesn't reveal whether the account exists", async () => {
    render(<ForgotPasswordForm />);
    submit("Send reset link", { Email: EMAIL });

    expect(await screen.findByRole("status")).toHaveTextContent("If an account uses that email");
    expect(sentBody()).toEqual({ email: EMAIL });
  });

  it("explains a failure and lets the user try again", async () => {
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));
    render(<ForgotPasswordForm />);
    submit("Send reset link", { Email: EMAIL });

    await expectRetry("Couldn't send the link. Try again.", "Send reset link");
  });

  it("asks for an email before sending anything", () => {
    render(<ForgotPasswordForm />);
    press("Send reset link");

    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter your email.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("choosing a new password", () => {
  it("sends it with the link's token", async () => {
    render(<ResetPasswordForm token="link-token" />);
    submit("Save new password", { "New password": PASSWORD });

    expect(await screen.findByRole("status")).toHaveTextContent("Your password is changed");
    expect(sentBody()).toEqual({ token: "link-token", password: PASSWORD });
  });

  it("shows why an expired link was refused", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "This link has expired." }, { status: 400 }));
    render(<ResetPasswordForm token="link-token" />);
    submit("Save new password", { "New password": PASSWORD });

    await expectRetry("This link has expired.", "Save new password");
  });

  it("refuses a short password before sending anything", () => {
    render(<ResetPasswordForm token="link-token" />);
    submit("Save new password", { "New password": "short" });

    expect(screen.getByLabelText("New password")).toHaveAccessibleDescription("Password must be at least 8 characters.");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
