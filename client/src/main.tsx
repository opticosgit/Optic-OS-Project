// Polyfills must be imported first for Solana wallet adapters
import './polyfills';

import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Import wallet adapter styles at entry point to ensure they're bundled in production
import '@solana/wallet-adapter-react-ui/styles.css';

createRoot(document.getElementById("root")!).render(<App />);
