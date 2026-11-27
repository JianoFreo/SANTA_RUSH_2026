import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import SantaRush from "./game/SantaRush";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SantaRush />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
