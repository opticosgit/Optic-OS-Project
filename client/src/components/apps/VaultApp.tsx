import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  Search, Plus, Key, FileText, CreditCard, Fingerprint,
  Eye, EyeOff, Copy, Star, StarOff, MoreVertical, Trash2,
  RefreshCw, Check, Shield, Globe, User, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { encryptSymmetric, decryptSymmetric } from '@/lib/encryption';
import type { VaultEntry } from '@shared/schema';

const CATEGORIES = [
  { id: 'all', name: 'All Items', icon: Shield },
  { id: 'password', name: 'Passwords', icon: Key },
  { id: 'key', name: 'API Keys', icon: Fingerprint },
  { id: 'seed', name: 'Seed Phrases', icon: CreditCard },
  { id: 'note', name: 'Secure Notes', icon: FileText },
];

function calculateStrength(password: string): number {
  let strength = 0;
  if (password.length >= 8) strength += 20;
  if (password.length >= 12) strength += 10;
  if (password.length >= 16) strength += 10;
  if (/[a-z]/.test(password)) strength += 15;
  if (/[A-Z]/.test(password)) strength += 15;
  if (/[0-9]/.test(password)) strength += 15;
  if (/[^a-zA-Z0-9]/.test(password)) strength += 15;
  return Math.min(100, strength);
}

export function VaultApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPassword, setShowPassword] = useState<Record<string, boolean>>({});
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newItem, setNewItem] = useState({
    type: 'password',
    name: '',
    website: '',
    username: '',
    password: '',
    notes: '',
  });

  const { data: entries = [], isLoading } = useQuery<VaultEntry[]>({
    queryKey: ['/api/vault', user?.id],
    enabled: !!user?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { userId: string; type: string; name: string; encryptedData: string; website?: string; username?: string }) => {
      const res = await apiRequest('POST', '/api/vault', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vault', user?.id] });
      setIsAddDialogOpen(false);
      setNewItem({ type: 'password', name: '', website: '', username: '', password: '', notes: '' });
      toast({ title: 'Item added', description: 'Your secure item has been saved.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to add item.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/vault/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vault', user?.id] });
      toast({ title: 'Item deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete item.', variant: 'destructive' });
    },
  });

  const toggleFavoriteMutation = useMutation({
    mutationFn: async ({ id, favorite }: { id: string; favorite: boolean }) => {
      const res = await apiRequest('PATCH', `/api/vault/${id}`, { favorite });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vault', user?.id] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update item.', variant: 'destructive' });
    },
  });

  const filteredItems = entries.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.type === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.website?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.username?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getStrengthColor = (strength: number) => {
    if (strength >= 80) return 'bg-green-500';
    if (strength >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getStrengthLabel = (strength: number) => {
    if (strength >= 80) return 'Strong';
    if (strength >= 60) return 'Medium';
    return 'Weak';
  };

  const handleCopy = async (text: string, field: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast({
      title: 'Copied',
      description: `${field} copied to clipboard. Auto-clearing in 30s.`,
    });
    setTimeout(() => setCopiedField(null), 2000);
    setTimeout(() => navigator.clipboard.writeText(''), 30000);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < 20; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  };

  const handleAddItem = () => {
    if (!user?.id || !newItem.name) return;
    
    const plaintext = JSON.stringify({
      password: newItem.password,
      notes: newItem.notes,
    });
    
    const { encrypted, nonce } = encryptSymmetric(plaintext);
    const encryptedData = JSON.stringify({ encrypted, nonce });

    createMutation.mutate({
      userId: user?.id,
      type: newItem.type,
      name: newItem.name,
      encryptedData,
      website: newItem.website || undefined,
      username: newItem.username || undefined,
    });
  };

  const decryptData = (entry: VaultEntry): { password?: string; notes?: string } => {
    try {
      const parsed = JSON.parse(entry.encryptedData);
      
      if (parsed.encrypted && parsed.nonce) {
        const decrypted = decryptSymmetric(parsed.encrypted, parsed.nonce);
        if (decrypted) {
          return JSON.parse(decrypted);
        }
        return {};
      }
      
      return parsed;
    } catch {
      return {};
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'password': return Key;
      case 'key': return Fingerprint;
      case 'seed': return CreditCard;
      case 'note': return FileText;
      default: return Shield;
    }
  };


  return (
    <div className="flex h-full">
      <div className="w-56 border-r border-border/50 flex flex-col">
        <div className="p-4 border-b border-border/50">
          <h2 className="font-semibold flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            Vault
          </h2>
        </div>
        <ScrollArea className="flex-1 p-2">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            const count = category.id === 'all' 
              ? entries.length 
              : entries.filter(i => i.type === category.id).length;
            return (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover-elevate text-left ${
                  selectedCategory === category.id ? 'bg-accent' : ''
                }`}
                data-testid={`button-category-${category.id}`}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4" />
                  <span className="text-sm">{category.name}</span>
                </div>
                <Badge variant="secondary" className="text-xs">{count}</Badge>
              </button>
            );
          })}
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="p-4 flex items-center gap-4 border-b border-border/50">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search vault..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-vault-search"
            />
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-add-vault-item">
                <Plus className="w-4 h-4" />
                Add Item
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Item</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={newItem.type} onValueChange={(v) => setNewItem(p => ({ ...p, type: v }))}>
                    <SelectTrigger data-testid="select-item-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="password">Password</SelectItem>
                      <SelectItem value="key">API Key</SelectItem>
                      <SelectItem value="seed">Seed Phrase</SelectItem>
                      <SelectItem value="note">Secure Note</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    value={newItem.name}
                    onChange={(e) => setNewItem(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g., GitHub"
                    data-testid="input-item-name"
                  />
                </div>
                {newItem.type === 'password' && (
                  <>
                    <div className="space-y-2">
                      <Label>Website</Label>
                      <Input
                        value={newItem.website}
                        onChange={(e) => setNewItem(p => ({ ...p, website: e.target.value }))}
                        placeholder="github.com"
                        data-testid="input-item-website"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Username</Label>
                      <Input
                        value={newItem.username}
                        onChange={(e) => setNewItem(p => ({ ...p, username: e.target.value }))}
                        placeholder="your@email.com"
                        data-testid="input-item-username"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Password</Label>
                      <div className="flex gap-2">
                        <Input
                          type={showPassword['new'] ? 'text' : 'password'}
                          value={newItem.password}
                          onChange={(e) => setNewItem(p => ({ ...p, password: e.target.value }))}
                          data-testid="input-item-password"
                        />
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => setShowPassword(p => ({ ...p, new: !p.new }))}
                        >
                          {showPassword['new'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => setNewItem(p => ({ ...p, password: generatePassword() }))}
                          data-testid="button-generate-password"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </Button>
                      </div>
                      {newItem.password && (
                        <div className="space-y-1">
                          <Progress value={calculateStrength(newItem.password)} className="h-1" />
                          <p className="text-xs text-muted-foreground">
                            Strength: {getStrengthLabel(calculateStrength(newItem.password))}
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}
                {(newItem.type === 'key' || newItem.type === 'seed' || newItem.type === 'note') && (
                  <div className="space-y-2">
                    <Label>{newItem.type === 'note' ? 'Content' : 'Secret'}</Label>
                    <Textarea
                      value={newItem.notes}
                      onChange={(e) => setNewItem(p => ({ ...p, notes: e.target.value }))}
                      placeholder={newItem.type === 'seed' ? 'Enter your seed phrase...' : 'Enter content...'}
                      rows={4}
                      data-testid="input-item-notes"
                    />
                  </div>
                )}
                <Button
                  className="w-full"
                  onClick={handleAddItem}
                  disabled={!newItem.name || createMutation.isPending}
                  data-testid="button-save-item"
                >
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Save Item
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <ScrollArea className="flex-1 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const Icon = getTypeIcon(item.type);
                const decrypted = decryptData(item);
                const strength = decrypted.password ? calculateStrength(decrypted.password) : 100;
                return (
                  <Card 
                    key={item.id} 
                    className="hover-elevate"
                    data-testid={`card-vault-item-${item.id}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Icon className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="font-medium">{item.name}</h3>
                            {item.website && (
                              <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <Globe className="w-3 h-3" />
                                {item.website}
                              </p>
                            )}
                            {item.username && (
                              <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <User className="w-3 h-3" />
                                {item.username}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="shrink-0"
                            onClick={() => toggleFavoriteMutation.mutate({ id: item.id, favorite: !item.favorite })}
                            data-testid={`button-favorite-${item.id}`}
                          >
                            {item.favorite ? (
                              <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                            ) : (
                              <StarOff className="w-4 h-4" />
                            )}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button size="icon" variant="ghost">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => deleteMutation.mutate(item.id)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>

                      {item.type === 'password' && decrypted.password && (
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Password Strength</span>
                            <span className={strength >= 80 ? 'text-green-500' : strength >= 60 ? 'text-yellow-500' : 'text-red-500'}>
                              {getStrengthLabel(strength)}
                            </span>
                          </div>
                          <Progress value={strength} className="h-1" />
                        </div>
                      )}

                      <div className="mt-4 flex items-center gap-2 flex-wrap">
                        {decrypted.password && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1"
                              onClick={() => setShowPassword(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                              data-testid={`button-toggle-password-${item.id}`}
                            >
                              {showPassword[item.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              {showPassword[item.id] ? 'Hide' : 'Show'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1"
                              onClick={() => handleCopy(decrypted.password!, 'Password')}
                              data-testid={`button-copy-password-${item.id}`}
                            >
                              {copiedField === 'Password' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              Copy
                            </Button>
                          </>
                        )}
                        {item.username && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="gap-1"
                            onClick={() => handleCopy(item.username!, 'Username')}
                            data-testid={`button-copy-username-${item.id}`}
                          >
                            {copiedField === 'Username' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            Username
                          </Button>
                        )}
                      </div>

                      {showPassword[item.id] && decrypted.password && (
                        <div className="mt-2 p-2 bg-muted rounded text-sm font-mono break-all">
                          {decrypted.password}
                        </div>
                      )}

                      {decrypted.notes && item.type !== 'password' && (
                        <div className="mt-2 p-2 bg-muted rounded text-sm break-all">
                          {showPassword[item.id] ? decrypted.notes : '••••••••••••'}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {!isLoading && filteredItems.length === 0 && (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Shield className="w-12 h-12 mb-4 opacity-50" />
              <p>No items found</p>
              <p className="text-sm">Add your first secure item to get started</p>
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
