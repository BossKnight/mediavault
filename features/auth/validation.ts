export function emailError(email: string): string | undefined {
  if (!email.trim()) return "Enter your email.";
  if (!/\S+@\S+\.\S+/.test(email)) return "Enter a valid email address.";
}

export function newPasswordError(password: string): string | undefined {
  if (!password) return "Enter a password.";
  if (password.length < 8) return "Password must be at least 8 characters.";
}
