import { useState, useEffect } from 'react';
import { Taskbar } from './Taskbar';
import { AppLauncher } from './AppLauncher';
import { Window } from './Window';
import { CommandPalette } from './CommandPalette';
import { ChatApp } from '../apps/ChatApp';
import { VaultApp } from '../apps/VaultApp';
import { DriveApp } from '../apps/DriveApp';
import { AuthenticatorApp } from '../apps/AuthenticatorApp';
import { CalendarApp } from '../apps/CalendarApp';
import { AssistantApp } from '../apps/AssistantApp';
import { useWindows } from '@/lib/window-context';
import logoPath from '@assets/Desain_tanpa_judul_(8)_1765011492194.png';

const WALLPAPERS = [
  'linear-gradient(135deg, hsl(270 30% 8%) 0%, hsl(280 40% 12%) 50%, hsl(260 35% 6%) 100%)',
  'linear-gradient(135deg, hsl(220 30% 8%) 0%, hsl(240 40% 12%) 50%, hsl(200 35% 6%) 100%)',
  'linear-gradient(135deg, hsl(0 0% 6%) 0%, hsl(270 20% 10%) 50%, hsl(0 0% 4%) 100%)',
];

export function Desktop() {
  const { windows } = useWindows();
  const [showLauncher, setShowLauncher] = useState(false);
  const [showCommand, setShowCommand] = useState(false);
  const [wallpaperIndex] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommand(true);
      }
      if (e.key === 'Escape') {
        setShowLauncher(false);
        setShowCommand(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const renderAppContent = (appId: string) => {
    switch (appId) {
      case 'chat':
        return <ChatApp />;
      case 'vault':
        return <VaultApp />;
      case 'drive':
        return <DriveApp />;
      case 'authenticator':
        return <AuthenticatorApp />;
      case 'calendar':
        return <CalendarApp />;
      case 'assistant':
        return <AssistantApp />;
      default:
        return <div className="flex items-center justify-center h-full text-muted-foreground">App not found</div>;
    }
  };

  return (
    <div 
      className="h-screen w-screen overflow-hidden relative"
      style={{ background: WALLPAPERS[wallpaperIndex] }}
    >
      {/* Ambient glow effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div 
          className="absolute -top-1/2 -left-1/2 w-full h-full rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)' }}
        />
        <div 
          className="absolute -bottom-1/2 -right-1/2 w-full h-full rounded-full opacity-10 blur-3xl"
          style={{ background: 'radial-gradient(circle, hsl(var(--primary)) 0%, transparent 70%)' }}
        />
      </div>

      {/* Desktop logo watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
        <img src={logoPath} alt="" className="w-96 h-96" />
      </div>

      {/* Windows */}
      {windows.filter(w => !w.isMinimized).map(window => (
        <Window key={window.id} window={window}>
          {renderAppContent(window.appId)}
        </Window>
      ))}

      {/* Taskbar */}
      <Taskbar onOpenLauncher={() => setShowLauncher(true)} />

      {/* App Launcher */}
      {showLauncher && (
        <AppLauncher onClose={() => setShowLauncher(false)} />
      )}

      {/* Command Palette */}
      {showCommand && (
        <CommandPalette onClose={() => setShowCommand(false)} />
      )}
    </div>
  );
}
