import api from "./api";
export const startMission = async (taskId: string) =>
  (await api.post("/missions/start", { taskId })).data.data;
export const getActiveMission = async () =>
  (await api.get("/missions/active")).data.data;
export const finishMission = async (
  id: string,
  action: "complete" | "interrupt",
  focusTime: number,
  focusIntegrity: number,
  appendNotes?: string,
) =>
  (
    await api.patch("/missions/" + id + "/" + action, {
      focusTime,
      focusIntegrity,
      appendNotes,
    })
  ).data.data;
