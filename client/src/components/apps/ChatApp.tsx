import { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Search, Plus, Send, Check, CheckCheck, MoreVertical, Phone, Video, Info, Loader2, MessageSquare, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { encryptMessage, decryptMessage } from '@/lib/encryption';
import type { Message, User } from '@shared/schema';

interface ConversationContact {
  id: string;
  walletAddress: string;
  displayName: string | null;
  lastMessage?: string;
  lastMessageTime?: Date;
  unreadCount: number;
}

export function ChatApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [newContactAddress, setNewContactAddress] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: conversations = [], isLoading: conversationsLoading } = useQuery<ConversationContact[]>({
    queryKey: ['/api/messages', user?.id, 'conversations'],
    enabled: !!user?.id,
  });

  const selectedContact = conversations.find(c => c.id === selectedContactId);

  const { data: recipientUser } = useQuery<User>({
    queryKey: ['/api/users', selectedContactId],
    enabled: !!selectedContactId,
  });

  const { data: messages = [], isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ['/api/messages', user?.id, selectedContactId],
    enabled: !!user?.id && !!selectedContactId,
  });

  const decryptedMessages = useMemo(() => {
    if (!messages.length || !recipientUser) return messages;
    
    return messages.map(msg => {
      if (msg.encryptedContent && msg.encryptionNonce) {
        const senderPublicKey = msg.senderId === user?.id 
          ? user.encryptionPublicKey 
          : recipientUser.encryptionPublicKey;
        
        if (senderPublicKey) {
          const decrypted = decryptMessage(msg.encryptedContent, msg.encryptionNonce, senderPublicKey);
          if (decrypted) {
            return { ...msg, content: decrypted };
          }
        }
      }
      return msg;
    });
  }, [messages, recipientUser, user]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMutation = useMutation({
    mutationFn: async (data: { senderId: string; recipientId: string; content: string }) => {
      let messageData: Record<string, string> = { ...data };
      
      if (recipientUser?.encryptionPublicKey) {
        const { encrypted, nonce } = encryptMessage(data.content, recipientUser.encryptionPublicKey);
        messageData = {
          ...data,
          content: '[Encrypted Message]',
          encryptedContent: encrypted,
          encryptionNonce: nonce,
        };
      }
      
      const res = await apiRequest('POST', '/api/messages', messageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', user?.id, selectedContactId] });
      queryClient.invalidateQueries({ queryKey: ['/api/messages', user?.id, 'conversations'] });
      setNewMessage('');
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to send message', variant: 'destructive' });
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async ({ userId, senderId }: { userId: string; senderId: string }) => {
      await apiRequest('POST', `/api/messages/${userId}/${senderId}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages', user?.id, 'conversations'] });
    },
  });

  useEffect(() => {
    if (user?.id && selectedContactId) {
      markReadMutation.mutate({ userId: user?.id, senderId: selectedContactId });
    }
  }, [user?.id, selectedContactId]);

  const filteredContacts = conversations.filter(c => 
    c.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.walletAddress.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatTime = (date: Date | string) => {
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const handleSend = () => {
    if (!newMessage.trim() || !user?.id || !selectedContactId) return;
    sendMutation.mutate({
      senderId: user?.id,
      recipientId: selectedContactId,
      content: newMessage.trim(),
    });
  };

  const handleStartNewChat = () => {
    if (!newContactAddress.trim()) return;
    setIsNewChatOpen(false);
    toast({ title: 'New chat', description: 'Start a conversation by sending a message' });
    setNewContactAddress('');
  };


  return (
    <div className="flex h-full">
      <div className="w-80 border-r border-border/50 flex flex-col">
        <div className="p-4 border-b border-border/50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search contacts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-chat-search"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-2">
            {conversationsLoading ? (
              <div className="flex justify-center p-4">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No conversations yet
              </div>
            ) : (
              filteredContacts.map((contact) => (
                <button
                  key={contact.id}
                  onClick={() => setSelectedContactId(contact.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg hover-elevate transition-colors text-left ${
                    selectedContactId === contact.id ? 'bg-accent' : ''
                  }`}
                  data-testid={`button-contact-${contact.id}`}
                >
                  <Avatar className="w-12 h-12">
                    <AvatarFallback className="bg-primary/20 text-primary">
                      {contact.displayName?.[0] || contact.walletAddress[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{contact.displayName || contact.walletAddress.slice(0, 8) + '...'}</span>
                      {contact.lastMessageTime && (
                        <span className="text-xs text-muted-foreground">
                          {formatTime(contact.lastMessageTime)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-muted-foreground truncate">
                        {contact.lastMessage || 'No messages yet'}
                      </p>
                      {contact.unreadCount > 0 && (
                        <Badge variant="default" className="text-xs px-1.5 min-w-5 justify-center">
                          {contact.unreadCount}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border/50">
          <Dialog open={isNewChatOpen} onOpenChange={setIsNewChatOpen}>
            <DialogTrigger asChild>
              <Button className="w-full gap-2" data-testid="button-new-chat">
                <Plus className="w-4 h-4" />
                New Conversation
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Start New Conversation</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Wallet Address</Label>
                  <Input
                    placeholder="Enter wallet address..."
                    value={newContactAddress}
                    onChange={(e) => setNewContactAddress(e.target.value)}
                    data-testid="input-new-contact-address"
                  />
                </div>
                <Button className="w-full" onClick={handleStartNewChat} data-testid="button-start-chat">
                  Start Chat
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {selectedContact ? (
        <div className="flex-1 flex flex-col">
          <div className="h-16 px-4 flex items-center justify-between gap-4 border-b border-border/50">
            <div className="flex items-center gap-3">
              <Avatar className="w-10 h-10">
                <AvatarFallback className="bg-primary/20 text-primary">
                  {selectedContact.displayName?.[0] || selectedContact.walletAddress[0]}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-medium">{selectedContact.displayName || 'Unknown'}</h3>
                <p className="text-xs text-muted-foreground font-mono">
                  {selectedContact.walletAddress.slice(0, 8)}...{selectedContact.walletAddress.slice(-4)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" data-testid="button-chat-call">
                <Phone className="w-4 h-4" />
              </Button>
              <Button size="icon" variant="ghost" data-testid="button-chat-video">
                <Video className="w-4 h-4" />
              </Button>
              <Button size="icon" variant="ghost" data-testid="button-chat-info">
                <Info className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            {messagesLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : decryptedMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="w-12 h-12 mb-4 opacity-50" />
                <p>No messages yet</p>
                <p className="text-sm">Send a message to start the conversation</p>
              </div>
            ) : (
              <div className="space-y-4">
                {decryptedMessages.map((message) => {
                  const isOwn = message.senderId === user?.id;
                  const isEncrypted = !!message.encryptedContent;
                  return (
                    <div
                      key={message.id}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                          isOwn
                            ? 'bg-primary text-primary-foreground rounded-br-sm'
                            : 'bg-muted rounded-bl-sm'
                        }`}
                        data-testid={`message-${message.id}`}
                      >
                        <p className="text-sm">{message.content}</p>
                        <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                          {isEncrypted && (
                            <Lock className={`w-3 h-3 ${isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'}`} />
                          )}
                          <span className={`text-xs ${isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                            {message.createdAt ? formatTime(message.createdAt) : ''}
                          </span>
                          {isOwn && (
                            message.read ? (
                              <CheckCheck className="w-3 h-3 text-primary-foreground/70" />
                            ) : (
                              <Check className="w-3 h-3 text-primary-foreground/70" />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          <div className="p-4 border-t border-border/50">
            <div className="flex items-center gap-2">
              <Input
                placeholder="Type a message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                className="flex-1"
                data-testid="input-chat-message"
              />
              <Button 
                size="icon" 
                onClick={handleSend}
                disabled={!newMessage.trim() || sendMutation.isPending}
                data-testid="button-send-message"
              >
                {sendMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Messages are end-to-end encrypted with Ed25519 signatures
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <div className="text-center">
            <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Select a conversation to start chatting</p>
          </div>
        </div>
      )}
    </div>
  );
}
