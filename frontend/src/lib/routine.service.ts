import api from "./api";
import type { Routine } from "../context/RoutineContext";
export const getRoutine = async () => (await api.get("/routine")).data.data;
export const saveRoutine = async (data: Routine) =>
  (await api.post("/routine", data)).data.data;
