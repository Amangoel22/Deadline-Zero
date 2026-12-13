import api from "./api";
export const getMissionHistory = async () =>
  (await api.get("/missions/history")).data.data;
