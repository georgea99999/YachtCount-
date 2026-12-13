import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import { useAuth } from "./hooks/useAuth";
import { useState } from "react";
import PublicLockerView from "./pages/PublicLockerView";
import { Button } from "@/components/ui/button";

const queryClient = new QueryClient();

const AppContent = () => {
  const { session, loading, login, logout } = useAuth();
  const [showCrewLogin, setShowCrewLogin] = useState(false);
  const [lockerParams] = useState(() => new URLSearchParams(window.location.search));
  const hasLockerLink = lockerParams.has('store') || lockerParams.has('locker');

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!session) {
    if (hasLockerLink && !showCrewLogin) return <PublicLockerView storeId={lockerParams.get('store')} lockerId={lockerParams.get('locker')} onSignIn={() => setShowCrewLogin(true)} />;
    if (hasLockerLink) return <div><div className="absolute left-4 top-4 z-20"><Button variant="secondary" onClick={() => setShowCrewLogin(false)}>Back to locker</Button></div><Login onLogin={login} /></div>;
    return <Login onLogin={login} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index onLogout={logout} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AppContent />
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
