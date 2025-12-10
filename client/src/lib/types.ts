// OpticOS Frontend Types

export interface WalletState {
  connected: boolean;
  address: string | null;
  balance: number;
  network: 'mainnet-beta' | 'devnet' | 'testnet';
}

export interface AppWindow {
  id: string;
  appId: string;
  title: string;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  position: { x: number; y: number };
  size: { width: number; height: number };
}

export interface AppDefinition {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface Contact {
  id: string;
  walletAddress: string;
  displayName: string | null;
  avatar: string | null;
  lastMessage?: string;
  lastMessageTime?: Date;
  unreadCount?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: Date;
  read: boolean;
}

export interface VaultItem {
  id: string;
  type: 'password' | 'key' | 'note' | 'seed';
  name: string;
  website?: string;
  username?: string;
  password?: string;
  notes?: string;
  category?: string;
  favorite: boolean;
  strength?: number;
}

export interface DriveItem {
  id: string;
  name: string;
  type: string;
  size: number;
  isFolder: boolean;
  starred: boolean;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TotpItem {
  id: string;
  name: string;
  issuer: string | null;
  secret: string;
  code: string;
  timeRemaining: number;
  color: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  color: string;
  location?: string;
  recurring?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Date;
}

export interface AssistantConversation {
  id: string;
  title: string | null;
  createdAt: Date;
  messages: AssistantMessage[];
}

export type ViewMode = 'grid' | 'list';
export type CalendarView = 'day' | 'week' | 'month';
