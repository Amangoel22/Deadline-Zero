import api from "./api";
export const getUserStats = async () =>
  (await api.get("/users/stats")).data.data;
