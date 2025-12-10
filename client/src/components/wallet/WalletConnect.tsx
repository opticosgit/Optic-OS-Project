import { useState } from 'react';
import { Wallet, Shield, Zap, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useWallet } from '@/lib/wallet-context';
import logoPath from '@assets/Desain_tanpa_judul_(8)_1765011492194.png';

export function WalletConnect() {
  const { connect } = useWallet();
  const [isConnecting, setIsConnecting] = useState(false);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      await connect();
    } catch (error) {
      console.error('Failed to connect:', error);
    } finally {
      setIsConnecting(false);
    }
  };

  const features = [
    {
      icon: Lock,
      title: 'Passwordless Login',
      description: 'Secure access with cryptographic signatures'
    },
    {
      icon: Shield,
      title: 'Zero-Trust Security',
      description: 'Client-side encrypted architecture'
    },
    {
      icon: Zap,
      title: 'Instant Access',
      description: 'Sub-second Solana integration'
    }
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden">
      {/* Background gradient effects */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-lg mx-4">
        {/* Logo and branding */}
        <div className="text-center mb-8 animate-slide-down">
          <div className="flex items-center justify-center mb-4">
            <img src={logoPath} alt="OpticOS" className="w-20 h-20" />
          </div>
          <h1 className="text-4xl font-display font-bold mb-2">
            OpticOS
          </h1>
          <p className="text-muted-foreground text-lg">
            Your Wallet-Based Operating System
          </p>
        </div>

        {/* Main connect card */}
        <Card className="bg-card/80 backdrop-blur-xl border-border/50 animate-scale-in">
          <CardContent className="p-8">
            <div className="text-center mb-8">
              <h2 className="text-xl font-semibold mb-2">Connect Your Wallet</h2>
              <p className="text-muted-foreground text-sm">
                Connect your Solana wallet to access OpticOS
              </p>
            </div>

            <Button
              size="lg"
              className="w-full h-14 text-lg gap-3"
              onClick={handleConnect}
              disabled={isConnecting}
              data-testid="button-connect-wallet"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Wallet className="w-5 h-5" />
                  Connect Wallet
                  <ArrowRight className="w-5 h-5 ml-auto" />
                </>
              )}
            </Button>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              <p>Supports Phantom, Solflare, and other Solana wallets</p>
            </div>
          </CardContent>
        </Card>

        {/* Features */}
        <div className="grid grid-cols-3 gap-4 mt-8 animate-slide-up">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div 
                key={index}
                className="text-center p-4 rounded-xl bg-card/50 backdrop-blur"
              >
                <div className="w-10 h-10 mx-auto mb-3 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-sm font-medium mb-1">{feature.title}</h3>
                <p className="text-xs text-muted-foreground">{feature.description}</p>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>Powered by Solana</p>
        </div>
      </div>
    </div>
  );
}
