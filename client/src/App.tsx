import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WalletProvider } from "@/lib/wallet-context";
import { WindowProvider } from "@/lib/window-context";
import { ThemeProvider } from "@/lib/theme-context";
import { Desktop } from "@/components/desktop/Desktop";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <WalletProvider>
          <WindowProvider>
            <TooltipProvider>
              <Desktop />
              <Toaster />
            </TooltipProvider>
          </WindowProvider>
        </WalletProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
