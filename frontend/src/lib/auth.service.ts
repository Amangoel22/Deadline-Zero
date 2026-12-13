import { isAxiosError } from "axios";
import api from "./api";

export const signup = async (data: {
  name: string;
  email: string;
  password: string;
}) => {
  const response = await api.post("/auth/signup", data);
  return authenticatedAccount(response.data);
};

export const login = async (data: { email: string; password: string }) => {
  const response = await api.post("/auth/login", data);
  return authenticatedAccount(response.data);
};

function authenticatedAccount(body: { data?: { id: string } }) {
  if (!body?.data?.id) throw new Error("Invalid account response");
  return body.data;
}

export function authError(error: unknown) {
  if (!isAxiosError(error))
    return "The sign-in service returned an unexpected response. Check the site configuration.";
  if (!error.response)
    return "Couldn’t reach the sign-in service. Check your connection and try again.";
  if (error.response.status === 403)
    return "This site cannot connect to the sign-in service. Check the allowed site address.";
  if (error.response.status === 429)
    return "Too many attempts. Please wait before trying again.";
  if (error.response.status === 409)
    return "An account may already exist. Try signing in or resetting your password.";
  return (
    error.response.data?.message || "Unable to continue. Please try again."
  );
}
