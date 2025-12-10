import { useState } from 'react';
import { 
  MessageSquare, 
  Shield, 
  HardDrive, 
  KeyRound, 
  Calendar, 
  Bot,
  Search,
  X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWindows } from '@/lib/window-context';
import type { AppDefinition } from '@/lib/types';

interface AppLauncherProps {
  onClose: () => void;
}

const APPS: AppDefinition[] = [
  { 
    id: 'chat', 
    name: 'OpticOS Chat', 
    icon: 'MessageSquare', 
    color: 'from-blue-500 to-blue-600',
    description: 'End-to-end encrypted messaging'
  },
  { 
    id: 'vault', 
    name: 'OpticOS Vault', 
    icon: 'Shield', 
    color: 'from-green-500 to-green-600',
    description: 'Secure password manager'
  },
  { 
    id: 'drive', 
    name: 'OpticOS Drive', 
    icon: 'HardDrive', 
    color: 'from-orange-500 to-orange-600',
    description: 'Encrypted file storage'
  },
  { 
    id: 'authenticator', 
    name: 'OpticOS Authenticator', 
    icon: 'KeyRound', 
    color: 'from-purple-500 to-purple-600',
    description: 'Web3-native 2FA codes'
  },
  { 
    id: 'calendar', 
    name: 'OpticOS Calendar', 
    icon: 'Calendar', 
    color: 'from-red-500 to-red-600',
    description: 'Encrypted event scheduling'
  },
  { 
    id: 'assistant', 
    name: 'OpticOS Assistant', 
    icon: 'Bot', 
    color: 'from-cyan-500 to-cyan-600',
    description: 'Private AI-powered assistant'
  },
];

const IconMap: Record<string, typeof MessageSquare> = {
  MessageSquare,
  Shield,
  HardDrive,
  KeyRound,
  Calendar,
  Bot,
};

export function AppLauncher({ onClose }: AppLauncherProps) {
  const [search, setSearch] = useState('');
  const { openWindow } = useWindows();

  const filteredApps = APPS.filter(app => 
    app.name.toLowerCase().includes(search.toLowerCase()) ||
    app.description.toLowerCase().includes(search.toLowerCase())
  );

  const handleAppClick = (app: AppDefinition) => {
    openWindow(app.id, app.name);
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[9998] flex items-center justify-center"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md animate-fade-in" />
      
      {/* Launcher content */}
      <div 
        className="relative z-10 w-full max-w-3xl mx-4 animate-scale-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Search bar */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search apps..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-14 pl-12 pr-12 text-lg bg-card/90 backdrop-blur-xl border-border/50 rounded-2xl"
            autoFocus
            data-testid="input-app-search"
          />
          <Button
            size="icon"
            variant="ghost"
            className="absolute right-2 top-1/2 -translate-y-1/2"
            onClick={onClose}
            data-testid="button-close-launcher"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Apps grid */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-6 px-4">
          {filteredApps.map((app, index) => {
            const Icon = IconMap[app.icon];
            return (
              <button
                key={app.id}
                onClick={() => handleAppClick(app)}
                className="flex flex-col items-center gap-3 p-4 rounded-2xl hover-elevate active-elevate-2 transition-all group"
                style={{ animationDelay: `${index * 50}ms` }}
                data-testid={`button-launcher-app-${app.id}`}
              >
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${app.color} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}>
                  <Icon className="w-8 h-8 text-white" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-foreground truncate max-w-[100px]">
                    {app.name.replace('OpticOS ', '')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Empty state */}
        {filteredApps.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No apps found matching "{search}"</p>
          </div>
        )}

        {/* Keyboard hint */}
        <div className="text-center mt-8 text-sm text-muted-foreground">
          Press <kbd className="px-2 py-1 bg-muted rounded text-xs">Esc</kbd> to close
        </div>
      </div>
    </div>
  );
}
