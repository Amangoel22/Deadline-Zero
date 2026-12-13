import api from "./api";
export const getAchievements = async () =>
  (await api.get("/achievements")).data.data;

export const unlockAchievement = async (id: string) =>
  (await api.post("/achievements/" + encodeURIComponent(id) + "/unlock", {}))
    .data.data as { created: boolean };
