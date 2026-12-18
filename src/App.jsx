import { useEffect, useState } from "react";
import GamePage from "./pages/GamePage.jsx";
import HostPage from "./pages/HostPage.jsx";
import { parseRoute } from "./lib/route.js";

export default function App() {
  const [route, setRoute] = useState(parseRoute);

  useEffect(() => {
    const sync = () => setRoute(parseRoute());
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  if (route.page === "host") return <HostPage submissionId={route.id} />;
  return <GamePage />;
}
