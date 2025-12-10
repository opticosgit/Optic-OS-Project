import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { ConnectionProvider, WalletProvider as SolanaWalletProvider, useWallet as useSolanaWallet, useConnection } from '@solana/wallet-adapter-react';
import { WalletModalProvider, useWalletModal } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import { clusterApiUrl, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { apiRequest } from './queryClient';
import { getEncryptionPublicKey } from './encryption';
import type { WalletState } from './types';
import type { User } from '@shared/schema';

interface WalletContextType {
  wallet: WalletState;
  user: User | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  signMessage: (message: string) => Promise<string>;
  isLoading: boolean;
}

const WalletContext = createContext<WalletContextType | undefined>(undefined);

function WalletContextProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const solanaWallet = useSolanaWallet();
  const { setVisible } = useWalletModal();
  
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    address: null,
    balance: 0,
    network: 'mainnet-beta',
  });
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  // Use refs to track authentication state
  const authStateRef = useRef<'idle' | 'authenticating' | 'authenticated'>('idle');
  const authenticatedAddressRef = useRef<string | null>(null);

  // Handle authentication when wallet connects
  useEffect(() => {
    // Not connected - reset if needed
    if (!solanaWallet.connected || !solanaWallet.publicKey) {
      if (authStateRef.current !== 'idle' || authenticatedAddressRef.current !== null) {
        authStateRef.current = 'idle';
        authenticatedAddressRef.current = null;
        setWallet({
          connected: false,
          address: null,
          balance: 0,
          network: 'mainnet-beta',
        });
        setUser(null);
      }
      return;
    }

    const address = solanaWallet.publicKey.toBase58();
    
    // Already authenticated with this address - skip
    if (authStateRef.current === 'authenticated' && authenticatedAddressRef.current === address) {
      return;
    }
    
    // Already authenticating - skip  
    if (authStateRef.current === 'authenticating') {
      return;
    }

    // Not ready to sign yet - poll for readiness
    if (!solanaWallet.signMessage) {
      const checkReady = setInterval(() => {
        if (solanaWallet.signMessage) {
          clearInterval(checkReady);
          // Trigger re-run by forcing a state update
          setIsLoading(prev => prev);
        }
      }, 100);
      
      // Cleanup after 10 seconds
      setTimeout(() => clearInterval(checkReady), 10000);
      return;
    }

    // Start authentication
    authStateRef.current = 'authenticating';
    setIsLoading(true);
    
    const authenticate = async () => {
      try {
        // Get balance
        let balance = 0;
        try {
          const lamports = await connection.getBalance(solanaWallet.publicKey!);
          balance = lamports / LAMPORTS_PER_SOL;
        } catch (e) {
          // Balance fetch can fail on mainnet due to rate limits
        }
        
        // Get challenge
        const challengeResponse = await fetch(`/api/auth/challenge?walletAddress=${encodeURIComponent(address)}`);
        if (!challengeResponse.ok) {
          throw new Error('Failed to get challenge');
        }
        const { message: challengeMessage } = await challengeResponse.json();
        
        // Sign message
        const encodedMessage = new TextEncoder().encode(challengeMessage);
        const signatureBytes = await solanaWallet.signMessage!(encodedMessage);
        const signature = btoa(Array.from(signatureBytes).map(b => String.fromCharCode(b)).join(''));
        
        // Authenticate with backend
        const response = await apiRequest('POST', '/api/auth/wallet', { 
          walletAddress: address,
          signature,
          message: challengeMessage
        });
        
        if (!response.ok) {
          throw new Error('Authentication failed');
        }
        
        const userData: User = await response.json();
        
        // SUCCESS - update refs and state
        authStateRef.current = 'authenticated';
        authenticatedAddressRef.current = address;
        
        setUser(userData);
        setWallet({
          connected: true,
          address,
          balance,
          network: 'mainnet-beta',
        });
        
        // Update encryption key in background
        const encryptionPublicKey = getEncryptionPublicKey();
        if (!userData.encryptionPublicKey || userData.encryptionPublicKey !== encryptionPublicKey) {
          apiRequest('PATCH', `/api/users/${userData.id}`, { encryptionPublicKey }).catch(() => {});
        }
        
      } catch (error) {
        authStateRef.current = 'idle';
        const errorMessage = error instanceof Error ? error.message : String(error);
        // Only disconnect on non-rejection errors
        if (!errorMessage.toLowerCase().includes('reject')) {
          solanaWallet.disconnect();
        }
      } finally {
        setIsLoading(false);
      }
    };

    authenticate();
  }, [solanaWallet.connected, solanaWallet.publicKey, solanaWallet.signMessage, connection]);

  const connect = useCallback(async () => {
    setVisible(true);
  }, [setVisible]);

  const disconnect = useCallback(() => {
    authStateRef.current = 'idle';
    authenticatedAddressRef.current = null;
    solanaWallet.disconnect();
    setWallet({
      connected: false,
      address: null,
      balance: 0,
      network: 'mainnet-beta',
    });
    setUser(null);
  }, [solanaWallet]);

  const signMessage = useCallback(async (message: string): Promise<string> => {
    if (!solanaWallet.signMessage) {
      throw new Error('Wallet does not support message signing');
    }
    const encodedMessage = new TextEncoder().encode(message);
    const signature = await solanaWallet.signMessage(encodedMessage);
    const base64 = btoa(Array.from(signature).map(b => String.fromCharCode(b)).join(''));
    return base64;
  }, [solanaWallet.signMessage]);

  const contextValue = useMemo(() => ({
    wallet,
    user,
    connect,
    disconnect,
    signMessage,
    isLoading,
  }), [wallet, user, connect, disconnect, signMessage, isLoading]);

  return (
    <WalletContext.Provider value={contextValue}>
      {children}
    </WalletContext.Provider>
  );
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => clusterApiUrl('mainnet-beta'), []);
  
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter(),
    ],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <SolanaWalletProvider wallets={wallets} autoConnect={false}>
        <WalletModalProvider>
          <WalletContextProvider>
            {children}
          </WalletContextProvider>
        </WalletModalProvider>
      </SolanaWalletProvider>
    </ConnectionProvider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (context === undefined) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
