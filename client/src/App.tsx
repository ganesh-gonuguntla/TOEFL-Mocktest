import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./store";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import AttemptPage from "./pages/AttemptPage";
import ResultsPage from "./pages/ResultsPage";
import HistoryPage from "./pages/HistoryPage";
import BankPage from "./pages/BankPage";

export default function App() {
  const load = useAuth((s) => s.load);
  const loaded = useAuth((s) => s.loaded);

  useEffect(() => {
    void load();
  }, [load]);

  if (!loaded) {
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        Loading MockBand…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/attempt/:id" element={<AttemptPage />} />
      <Route path="/results/:id" element={<ResultsPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/bank" element={<BankPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
