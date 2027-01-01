import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import yachtcountLogo from '@/assets/yachtcount-logo.png';

interface LoginProps {
  onLogin: (username: string, password: string, keepLoggedIn: boolean) => Promise<{ error: string | null }>;
}

const Login = ({ onLogin }: LoginProps) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await onLogin(username, password, keepLoggedIn);
    if (result.error) {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <main className="login-screen relative flex min-h-svh items-center justify-center px-4 py-8 text-foreground">
      <div className="relative z-10 w-full max-w-[420px]">
        <Card className="login-card overflow-hidden rounded-2xl border-border bg-card/90 text-card-foreground backdrop-blur-xl">
          <CardHeader className="space-y-5 px-6 pb-6 pt-8 sm:px-8">
            <div className="flex items-center gap-3">
              <img src={yachtcountLogo} alt="" className="h-12 w-12 rounded-lg object-contain" />
              <div>
                <CardTitle className="text-2xl font-semibold tracking-tight">YachtCount</CardTitle>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Vessel operations</p>
              </div>
            </div>
            <div className="border-t border-border pt-5">
              <h1 className="text-xl font-semibold tracking-tight">Welcome aboard</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Sign in to your vessel’s workspace.</p>
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-8 sm:px-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-xs font-medium">Full name / username</Label>
              <div className="relative">
              <UserRound aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="username"
                className="h-11 rounded-lg pl-11 focus-visible:ring-offset-0"
                autoCapitalize="none"
                autoComplete="username"
                type="text"
                placeholder="e.g. John Smith"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs font-medium">Vessel password</Label>
              <div className="relative">
              <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                className="h-11 rounded-lg pl-11 pr-12 focus-visible:ring-offset-0"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter vessel password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-11 w-11 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="keepLoggedIn"
                checked={keepLoggedIn}
                onCheckedChange={(checked) => setKeepLoggedIn(checked === true)}
              />
              <Label htmlFor="keepLoggedIn" className="text-sm font-normal cursor-pointer text-muted-foreground">
                Keep me logged in
              </Label>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
            )}
            <Button type="submit" className="h-11 w-full rounded-lg font-semibold" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <ArrowRight aria-hidden="true" />}
            </Button>
          </form>
        </CardContent>
        </Card>
        <p className="mt-6 text-center text-xs text-muted-foreground">Inventory, ordering &amp; crew tasks. One workspace.</p>
      </div>
    </main>
  );
};

export default Login;
