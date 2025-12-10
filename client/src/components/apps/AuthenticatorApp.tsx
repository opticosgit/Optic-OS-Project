import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Plus, Search, Copy, Check, QrCode, Settings, Trash2, MoreVertical, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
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
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { generateTOTP, getTimeRemaining } from '@/lib/totp';
import { encryptSymmetric, decryptSymmetric } from '@/lib/encryption';
import type { TotpCode } from '@shared/schema';

const COLORS = [
  'from-gray-700 to-gray-900',
  'from-red-500 to-orange-500',
  'from-indigo-500 to-purple-600',
  'from-blue-500 to-blue-600',
  'from-yellow-500 to-yellow-600',
  'from-green-500 to-green-600',
];

interface TotpWithCode extends TotpCode {
  code: string;
  timeRemaining: number;
}

export function AuthenticatorApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [codes, setCodes] = useState<TotpWithCode[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: '', issuer: '', secret: '' });
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  
  const codesRef = useRef<TotpWithCode[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const { data: totpCodes = [], isLoading } = useQuery<TotpCode[]>({
    queryKey: ['/api/totp', user?.id],
    enabled: !!user?.id,
  });

  const decryptSecret = useCallback((record: TotpCode): string | null => {
    try {
      const parsed = JSON.parse(record.encryptedSecret);
      if (parsed.encrypted && parsed.nonce) {
        return decryptSymmetric(parsed.encrypted, parsed.nonce);
      }
    } catch {
      // Not JSON - treat as plaintext secret
    }
    return record.encryptedSecret;
  }, []);

  const regenerateCodes = useCallback(async (records: TotpCode[]): Promise<TotpWithCode[]> => {
    const timeRemaining = getTimeRemaining();
    const results: TotpWithCode[] = [];
    
    for (const t of records) {
      const secret = decryptSecret(t);
      let code = '------';
      if (secret) {
        try {
          code = await generateTOTP(secret);
        } catch {
          code = '------';
        }
      }
      results.push({ ...t, code, timeRemaining });
    }
    
    return results;
  }, [decryptSecret]);

  // Initial load and when totpCodes changes
  useEffect(() => {
    if (!totpCodes.length) {
      setCodes([]);
      codesRef.current = [];
      return;
    }

    let mounted = true;

    regenerateCodes(totpCodes).then(newCodes => {
      if (mounted) {
        setCodes(newCodes);
        codesRef.current = newCodes;
      }
    });

    return () => {
      mounted = false;
    };
  }, [totpCodes, regenerateCodes]);

  // Single interval for countdown - uses ref to avoid recreating
  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      const timeRemaining = getTimeRemaining();
      const currentCodes = codesRef.current;
      
      if (!currentCodes.length) return;

      if (timeRemaining === 30) {
        // Time to regenerate codes
        regenerateCodes(currentCodes).then(newCodes => {
          setCodes(newCodes);
          codesRef.current = newCodes;
        });
      } else {
        // Just update the countdown
        const updated = currentCodes.map(c => ({ ...c, timeRemaining }));
        setCodes(updated);
        codesRef.current = updated;
      }
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [regenerateCodes]);

  const createMutation = useMutation({
    mutationFn: async (data: { userId: string; name: string; issuer?: string; encryptedSecret: string; color?: string }) => {
      const res = await apiRequest('POST', '/api/totp', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/totp', user?.id] });
      setIsAddDialogOpen(false);
      setNewAccount({ name: '', issuer: '', secret: '' });
      toast({ title: 'Account added' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to add account', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/totp/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/totp', user?.id] });
      toast({ title: 'Account removed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to remove account.', variant: 'destructive' });
    },
  });

  const filteredCodes = codes.filter(code =>
    code.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    code.issuer?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCopy = async (code: string, id: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    toast({
      title: 'Code Copied',
      description: 'Authentication code copied to clipboard',
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatCode = (code: string) => {
    if (code.length < 6) return code;
    return code.slice(0, 3) + ' ' + code.slice(3);
  };

  const getProgressColor = (time: number) => {
    if (time <= 5) return 'text-red-500';
    if (time <= 10) return 'text-yellow-500';
    return 'text-primary';
  };

  const handleAddAccount = () => {
    if (!user?.id || !newAccount.name || !newAccount.secret) return;
    
    const { encrypted, nonce } = encryptSymmetric(newAccount.secret);
    const encryptedSecret = JSON.stringify({ encrypted, nonce });
    
    createMutation.mutate({
      userId: user?.id,
      name: newAccount.name,
      issuer: newAccount.issuer || undefined,
      encryptedSecret,
      color: selectedColor,
    });
  };


  return (
    <div className="flex flex-col h-full">
      <div className="p-4 flex items-center gap-4 border-b border-border/50">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search accounts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-auth-search"
          />
        </div>

        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2" data-testid="button-add-totp">
              <Plus className="w-4 h-4" />
              Add Account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Authenticator Account</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Account Name</Label>
                <Input
                  placeholder="e.g., GitHub"
                  value={newAccount.name}
                  onChange={(e) => setNewAccount(p => ({ ...p, name: e.target.value }))}
                  data-testid="input-totp-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Issuer (Optional)</Label>
                <Input
                  placeholder="e.g., GitHub Inc."
                  value={newAccount.issuer}
                  onChange={(e) => setNewAccount(p => ({ ...p, issuer: e.target.value }))}
                  data-testid="input-totp-issuer"
                />
              </div>
              <div className="space-y-2">
                <Label>Secret Key</Label>
                <Input
                  placeholder="Enter the secret key"
                  value={newAccount.secret}
                  onChange={(e) => setNewAccount(p => ({ ...p, secret: e.target.value }))}
                  data-testid="input-totp-secret"
                />
              </div>
              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-2">
                  {COLORS.map((color, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedColor(color)}
                      className={`w-8 h-8 rounded-full bg-gradient-to-br ${color} transition-all ${selectedColor === color ? 'ring-2 ring-offset-2 ring-primary' : ''}`}
                      data-testid={`button-totp-color-${i}`}
                    />
                  ))}
                </div>
              </div>
              <Button
                className="w-full"
                onClick={handleAddAccount}
                disabled={!newAccount.name || !newAccount.secret || createMutation.isPending}
                data-testid="button-save-totp"
              >
                {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Add Account
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex-1 overflow-auto p-4">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredCodes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <QrCode className="w-12 h-12 mb-4 opacity-50" />
            <p>No authenticator accounts</p>
            <p className="text-sm">Add your first 2FA account to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCodes.map((item) => (
              <Card 
                key={item.id} 
                className="overflow-visible"
                data-testid={`card-totp-${item.id}`}
              >
                <div className={`h-2 bg-gradient-to-r ${item.color || COLORS[0]} rounded-t-md`} />
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="min-w-0">
                      <h3 className="font-medium truncate">{item.name}</h3>
                      {item.issuer && (
                        <p className="text-sm text-muted-foreground truncate">{item.issuer}</p>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>
                          <Settings className="w-4 h-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(item.id)}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleCopy(item.code, item.id)}
                      className="flex items-center gap-2 group min-w-0"
                      data-testid={`button-copy-totp-${item.id}`}
                    >
                      <span className="text-3xl font-mono font-bold tracking-wider group-hover:text-primary transition-colors">
                        {formatCode(item.code)}
                      </span>
                      {copiedId === item.id ? (
                        <Check className="w-5 h-5 text-green-500 flex-shrink-0" />
                      ) : (
                        <Copy className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                      )}
                    </button>

                    <div className="relative w-12 h-12 flex-shrink-0">
                      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-muted/30"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <path
                          className={`${getProgressColor(item.timeRemaining)} transition-all`}
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeDasharray={`${(item.timeRemaining / 30) * 100}, 100`}
                        />
                      </svg>
                      <span className={`absolute inset-0 flex items-center justify-center text-sm font-medium ${getProgressColor(item.timeRemaining)}`}>
                        {item.timeRemaining}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-border/50 text-center text-sm text-muted-foreground">
        Codes refresh every 30 seconds. Seeds are encrypted with your wallet key.
      </div>
    </div>
  );
}
