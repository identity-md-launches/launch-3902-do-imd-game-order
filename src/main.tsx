import "@fontsource/caprasimo/latin-400.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-800.css";
import "./styles.css";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
