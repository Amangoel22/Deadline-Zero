import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  getRoutine,
  saveRoutine as saveRoutineApi,
} from "../lib/routine.service";

export interface Commitment {
  title: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
}

export interface Routine {
  wakeTime: string;
  sleepTime: string;
  preferredWorkStart?: string;
  preferredWorkEnd?: string;
  timezone: string;
  commitments: Commitment[];
}

interface RoutineContextType {
  loading: boolean;
  error: boolean;
  routine: Routine | null;
  saveRoutine: (routine: Routine) => Promise<void>;
  fetchRoutine: () => Promise<void>;
}

export const RoutineContext = createContext<RoutineContextType | undefined>(
  undefined,
);

export function RoutineProvider({ children }: { children: ReactNode }) {
  const [routine, setRoutine] = useState<Routine | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const fetchRoutine = async () => {
    setError(false);
    setLoading(true);
    try {
      const data = await getRoutine();
      setRoutine(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const saveRoutine = async (routineData: Routine) => {
    const savedRoutine = await saveRoutineApi(routineData);
    setRoutine(savedRoutine);
  };

  useEffect(() => {
    fetchRoutine();
  }, []);

  return (
    <RoutineContext.Provider
      value={{ loading, error, routine, saveRoutine, fetchRoutine }}
    >
      {children}
    </RoutineContext.Provider>
  );
}

export function useRoutine() {
  const context = useContext(RoutineContext);

  if (!context) {
    throw new Error("useRoutine must be used within RoutineProvider");
  }

  return context;
}
