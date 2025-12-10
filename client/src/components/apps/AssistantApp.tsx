import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  Send, Plus, Trash2, MoreVertical, Bot, User, 
  Copy, Check, Sparkles, MessageSquare, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import type { Conversation, AiMessage } from '@shared/schema';

const GUEST_ASSISTANT_KEY = 'opticos_assistant_guest_id';

function getOrCreateGuestId(): string {
  try {
    let guestId = localStorage.getItem(GUEST_ASSISTANT_KEY);
    if (!guestId) {
      guestId = crypto.randomUUID();
      localStorage.setItem(GUEST_ASSISTANT_KEY, guestId);
    }
    return guestId;
  } catch {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
}

export function AssistantApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeUserId = useMemo(() => user?.id || getOrCreateGuestId(), [user?.id]);

  const { data: conversations = [], isLoading: conversationsLoading } = useQuery<Conversation[]>({
    queryKey: ['/api/assistant', activeUserId, 'conversations'],
    enabled: !!activeUserId,
  });

  const activeConversation = conversations.find(c => c.id === activeConversationId) || conversations[0];

  const { data: messages = [], isLoading: messagesLoading } = useQuery<AiMessage[]>({
    queryKey: ['/api/assistant/conversations', activeConversation?.id, 'messages'],
    enabled: !!activeConversation?.id,
  });

  useEffect(() => {
    if (conversations.length > 0 && !activeConversationId) {
      setActiveConversationId(conversations[0].id);
    }
  }, [conversations, activeConversationId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const createConversationMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/assistant/conversations', {
        userId: activeUserId,
        title: 'New Conversation',
      });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ['/api/assistant', activeUserId, 'conversations'] });
      setActiveConversationId(data.id);
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create conversation.', variant: 'destructive' });
    },
  });

  const deleteConversationMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/assistant/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/assistant', activeUserId, 'conversations'] });
      setActiveConversationId(null);
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete conversation.', variant: 'destructive' });
    },
  });

  const chatMutation = useMutation({
    mutationFn: async ({ conversationId, content }: { conversationId: string; content: string }) => {
      const res = await apiRequest('POST', '/api/assistant/chat', { conversationId, content });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/assistant/conversations', activeConversation?.id, 'messages'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to get AI response.', variant: 'destructive' });
    },
  });

  const handleSend = async () => {
    if (!inputValue.trim() || !activeConversation?.id || chatMutation.isPending) return;

    const content = inputValue.trim();
    setInputValue('');
    
    queryClient.setQueryData<AiMessage[]>(
      ['/api/assistant/conversations', activeConversation.id, 'messages'],
      (old = []) => [...old, {
        id: `temp-${Date.now()}`,
        conversationId: activeConversation.id,
        role: 'user',
        content,
        createdAt: new Date(),
      }]
    );

    chatMutation.mutate({ conversationId: activeConversation.id, content });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    toast({ title: 'Copied to clipboard' });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleNewConversation = () => {
    createConversationMutation.mutate();
  };

  const renderMarkdown = (content: string) => {
    const parts = content.split(/(```[\s\S]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith('```')) {
        const lines = part.split('\n');
        const code = lines.slice(1, -1).join('\n');
        return (
          <pre key={i} className="bg-muted/50 rounded-lg p-4 my-2 overflow-x-auto">
            <code className="text-sm font-mono">{code}</code>
          </pre>
        );
      }
      const boldParts = part.split(/(\*\*.*?\*\*)/g);
      return (
        <span key={i}>
          {boldParts.map((bp, j) => {
            if (bp.startsWith('**') && bp.endsWith('**')) {
              return <strong key={j}>{bp.slice(2, -2)}</strong>;
            }
            return bp;
          })}
        </span>
      );
    });
  };


  return (
    <div className="flex h-full">
      <div className="w-64 border-r border-border/50 flex flex-col">
        <div className="p-4 border-b border-border/50">
          <Button 
            className="w-full gap-2" 
            onClick={handleNewConversation}
            disabled={createConversationMutation.isPending}
            data-testid="button-new-conversation"
          >
            {createConversationMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            New Chat
          </Button>
        </div>
        
        <ScrollArea className="flex-1 p-2">
          {conversationsLoading ? (
            <div className="flex justify-center p-4">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            conversations.map(conv => (
              <button
                key={conv.id}
                onClick={() => setActiveConversationId(conv.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-lg text-left hover-elevate ${
                  activeConversationId === conv.id ? 'bg-accent' : ''
                }`}
                data-testid={`button-conversation-${conv.id}`}
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{conv.title || 'New Conversation'}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(conv.createdAt!).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))
          )}
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="h-14 px-4 flex items-center justify-between border-b border-border/50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-semibold">{activeConversation?.title || 'OpticOS Assistant'}</h2>
          </div>
          {activeConversation && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={() => deleteConversationMutation.mutate(activeConversation.id)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Conversation
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {!activeConversation ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Bot className="w-16 h-16 mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">OpticOS Assistant</h3>
              <p className="text-sm text-center max-w-md mb-4">
                Your private AI assistant powered by OpenAI. Click "New Chat" to start a conversation.
              </p>
            </div>
          ) : messagesLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Bot className="w-16 h-16 mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">OpticOS Assistant</h3>
              <p className="text-sm text-center max-w-md">
                Your private AI assistant powered by OpenAI. Ask me anything about coding, 
                blockchain, or get help with your projects.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map(message => (
                <div
                  key={message.id}
                  className={`flex gap-4 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                  data-testid={`message-${message.id}`}
                >
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarFallback className={message.role === 'assistant' ? 'bg-primary text-primary-foreground' : 'bg-muted'}>
                      {message.role === 'assistant' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    </AvatarFallback>
                  </Avatar>
                  <div className={`flex-1 ${message.role === 'user' ? 'text-right' : ''}`}>
                    <div
                      className={`inline-block max-w-[80%] rounded-2xl px-4 py-3 ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground text-left'
                          : 'bg-muted text-left'
                      }`}
                    >
                      <div className="text-sm whitespace-pre-wrap">
                        {message.role === 'assistant' ? renderMarkdown(message.content) : message.content}
                      </div>
                    </div>
                    {message.role === 'assistant' && (
                      <div className="mt-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 text-xs"
                          onClick={() => handleCopy(message.content, message.id)}
                          data-testid={`button-copy-message-${message.id}`}
                        >
                          {copiedId === message.id ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {chatMutation.isPending && (
                <div className="flex gap-4">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      <Bot className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-muted rounded-2xl px-4 py-3">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        <div className="p-4 border-t border-border/50">
          <div className="flex items-end gap-2">
            <Textarea
              ref={textareaRef}
              placeholder="Ask the assistant anything..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="min-h-[48px] max-h-[200px] resize-none"
              rows={1}
              disabled={!activeConversation}
              data-testid="input-assistant-message"
            />
            <Button 
              size="icon" 
              onClick={handleSend}
              disabled={!inputValue.trim() || chatMutation.isPending || !activeConversation}
              data-testid="button-send-assistant"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            Powered by OpenAI. Your conversations are stored securely.
          </p>
        </div>
      </div>
    </div>
  );
}
