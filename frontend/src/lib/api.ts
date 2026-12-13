import axios from "axios";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  timeout: 15000,
  headers: { "X-Deadline-Zero": "1" },
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (
      e.response?.status === 401 &&
      e.config?.url !== "/auth/me" &&
      !["/", "/login", "/signup", "/reset"].includes(location.pathname)
    )
      location.replace("/login");
    return Promise.reject(e);
  },
);
export default api;
