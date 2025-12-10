import { 
  MessageSquare, 
  Shield, 
  HardDrive, 
  KeyRound, 
  Calendar, 
  Bot,
  Sun,
  Moon,
  Search,
  Wifi,
  Volume2,
  Battery
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWindows } from '@/lib/window-context';
import { useTheme } from '@/lib/theme-context';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import logoPath from '@assets/Desain_tanpa_judul_(8)_1765011492194.png';

interface TaskbarProps {
  onOpenLauncher: () => void;
}

const APPS = [
  { id: 'chat', name: 'Chat', icon: MessageSquare, color: 'text-blue-400' },
  { id: 'vault', name: 'Vault', icon: Shield, color: 'text-green-400' },
  { id: 'drive', name: 'Drive', icon: HardDrive, color: 'text-orange-400' },
  { id: 'authenticator', name: 'Authenticator', icon: KeyRound, color: 'text-purple-400' },
  { id: 'calendar', name: 'Calendar', icon: Calendar, color: 'text-red-400' },
  { id: 'assistant', name: 'Assistant', icon: Bot, color: 'text-cyan-400' },
];

export function Taskbar({ onOpenLauncher }: TaskbarProps) {
  const { windows, openWindow, restoreWindow } = useWindows();
  const { theme, toggleTheme } = useTheme();

  const formatTime = () => {
    return new Date().toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const formatDate = () => {
    return new Date().toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const handleAppClick = (appId: string, appName: string) => {
    const existingWindow = windows.find(w => w.appId === appId);
    if (existingWindow?.isMinimized) {
      restoreWindow(existingWindow.id);
    } else {
      openWindow(appId, appName);
    }
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 h-16 z-[9999]">
      <div className="mx-4 mb-2 h-14 rounded-2xl bg-card/80 backdrop-blur-xl border border-border/50 flex items-center justify-between px-3 gap-2">
        {/* Left section - Launcher */}
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                size="icon" 
                variant="ghost"
                onClick={onOpenLauncher}
                className="relative"
                data-testid="button-app-launcher"
              >
                <img src={logoPath} alt="OpticOS" className="w-7 h-7" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p>App Launcher</p>
            </TooltipContent>
          </Tooltip>

          <div className="w-px h-8 bg-border/50 mx-1" />

          {/* App shortcuts */}
          <div className="flex items-center gap-1">
            {APPS.map((app) => {
              const isOpen = windows.some(w => w.appId === app.id);
              const isMinimized = windows.some(w => w.appId === app.id && w.isMinimized);
              const Icon = app.icon;
              
              return (
                <Tooltip key={app.id}>
                  <TooltipTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleAppClick(app.id, app.name)}
                      className={`relative ${isOpen && !isMinimized ? 'bg-accent' : ''}`}
                      data-testid={`button-app-${app.id}`}
                    >
                      <Icon className={`w-5 h-5 ${app.color}`} />
                      {isOpen && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>{app.name}</p>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>

        {/* Center section - Search */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button 
              variant="ghost" 
              className="gap-2 px-4"
              onClick={() => {
                const event = new KeyboardEvent('keydown', {
                  key: 'k',
                  metaKey: true,
                  bubbles: true
                });
                window.dispatchEvent(event);
              }}
              data-testid="button-search"
            >
              <Search className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Search</span>
              <kbd className="ml-2 text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                Ctrl+K
              </kbd>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p>Quick Search</p>
          </TooltipContent>
        </Tooltip>

        {/* Right section - System tray */}
        <div className="flex items-center gap-2">
          {/* System icons */}
          <div className="flex items-center gap-1 text-muted-foreground">
            <Wifi className="w-4 h-4" />
            <Volume2 className="w-4 h-4" />
            <Battery className="w-4 h-4" />
          </div>

          <div className="w-px h-8 bg-border/50 mx-1" />

          {/* Theme toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                size="icon" 
                variant="ghost"
                onClick={toggleTheme}
                data-testid="button-theme-toggle"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p>Toggle Theme</p>
            </TooltipContent>
          </Tooltip>

          {/* Wallet section - using official Solana wallet adapter button */}
          <WalletMultiButton 
            className="!bg-primary !text-primary-foreground !rounded-md !h-9 !text-sm !font-medium"
            data-testid="button-connect-wallet"
          />

          <div className="w-px h-8 bg-border/50 mx-1" />

          {/* Date/Time */}
          <div className="flex flex-col items-end text-sm">
            <span className="font-medium" data-testid="text-time">{formatTime()}</span>
            <span className="text-xs text-muted-foreground" data-testid="text-date">{formatDate()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
