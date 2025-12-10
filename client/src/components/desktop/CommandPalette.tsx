import { useState } from 'react';
import { 
  MessageSquare, 
  Shield, 
  HardDrive, 
  KeyRound, 
  Calendar, 
  Bot,
  Search,
  Sun,
  Moon,
  LogOut,
  Settings
} from 'lucide-react';
import { useWindows } from '@/lib/window-context';
import { useWallet } from '@/lib/wallet-context';
import { useTheme } from '@/lib/theme-context';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';

interface CommandPaletteProps {
  onClose: () => void;
}

export function CommandPalette({ onClose }: CommandPaletteProps) {
  const { openWindow } = useWindows();
  const { disconnect } = useWallet();
  const { theme, toggleTheme } = useTheme();

  const apps = [
    { id: 'chat', name: 'OpticOS Chat', icon: MessageSquare },
    { id: 'vault', name: 'OpticOS Vault', icon: Shield },
    { id: 'drive', name: 'OpticOS Drive', icon: HardDrive },
    { id: 'authenticator', name: 'OpticOS Authenticator', icon: KeyRound },
    { id: 'calendar', name: 'OpticOS Calendar', icon: Calendar },
    { id: 'assistant', name: 'OpticOS Assistant', icon: Bot },
  ];

  const handleAppSelect = (appId: string, appName: string) => {
    openWindow(appId, appName);
    onClose();
  };

  const handleThemeToggle = () => {
    toggleTheme();
    onClose();
  };

  const handleDisconnect = () => {
    disconnect();
    onClose();
  };

  return (
    <CommandDialog open={true} onOpenChange={onClose}>
      <CommandInput 
        placeholder="Search apps, files, settings..." 
        data-testid="input-command-search"
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        
        <CommandGroup heading="Apps">
          {apps.map((app) => {
            const Icon = app.icon;
            return (
              <CommandItem
                key={app.id}
                onSelect={() => handleAppSelect(app.id, app.name)}
                data-testid={`command-item-${app.id}`}
              >
                <Icon className="mr-2 h-4 w-4" />
                <span>{app.name}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Actions">
          <CommandItem onSelect={handleThemeToggle} data-testid="command-item-theme">
            {theme === 'dark' ? (
              <Sun className="mr-2 h-4 w-4" />
            ) : (
              <Moon className="mr-2 h-4 w-4" />
            )}
            <span>Toggle Theme</span>
          </CommandItem>
          <CommandItem onSelect={handleDisconnect} data-testid="command-item-disconnect">
            <LogOut className="mr-2 h-4 w-4" />
            <span>Disconnect Wallet</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
