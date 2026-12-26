import { create } from "zustand";
import { api, type UserDto } from "./api";

interface AuthState {
  user: UserDto | null;
  loaded: boolean;
  load: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loaded: false,
  load: async () => {
    try {
      const { user } = await api.me();
      set({ user, loaded: true });
    } catch {
      set({ user: null, loaded: true });
    }
  },
  login: async (email, password) => {
    const { user } = await api.login(email, password);
    set({ user });
  },
  register: async (email, password, name) => {
    const { user } = await api.register(email, password, name);
    set({ user });
  },
  logout: async () => {
    await api.logout();
    set({ user: null });
  },
}));
