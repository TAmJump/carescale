import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router";
import "./styles.css";
import Layout from "./components/Layout";
import Home from "./routes/Home";
import Search from "./routes/Search";
import Category from "./routes/Category";
import ToolPage from "./routes/ToolPage";
import Assess from "./routes/Assess";
import Compare from "./routes/Compare";
import Measure from "./routes/Measure";
import Assist from "./routes/Assist";
import Favorites from "./routes/Favorites";
import Settings from "./routes/Settings";
import About from "./routes/About";
import NotFound from "./routes/NotFound";
import Quick from "./routes/Quick";
import Cards, { CardSheets } from "./routes/Cards";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="search" element={<Search />} />
          <Route path="category/:id" element={<Category />} />
          <Route path="tool/:id" element={<ToolPage />} />
          <Route path="tool/:id/quick" element={<Quick />} />
          <Route path="tool/:id/assess" element={<Assess />} />
          <Route path="tool/:id/compare" element={<Compare />} />
          <Route path="tool/:id/measure" element={<Measure />} />
          <Route path="tool/:id/assist" element={<Assist />} />
          <Route path="cards" element={<Cards />} />
          <Route path="cards/preview" element={<CardSheets />} />
          <Route path="cards/print" element={<CardSheets auto />} />
          <Route path="favorites" element={<Favorites />} />
          <Route path="settings" element={<Settings />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
