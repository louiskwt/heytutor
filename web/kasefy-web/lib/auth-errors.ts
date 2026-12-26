import { ERROR_CODES } from "./texts";

export function authErrorMessage(message: string | undefined) {
  const text = (message ?? "").toLowerCase();
  if (text.includes("invalid login") || text.includes("invalid credentials")) {
    return ERROR_CODES.invalid_credentials;
  }
  if (text.includes("email not confirmed")) {
    return ERROR_CODES.email_not_confirmed;
  }
  if (text.includes("banned") || text.includes("suspended")) {
    return ERROR_CODES.account_suspended;
  }
  return message || "登入失敗，請稍後再試。";
}
