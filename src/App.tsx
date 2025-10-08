import React, { useState, useEffect } from 'react';
import { AuthScreen } from './components/auth-screen';
import { MainApp } from './components/main-app';
import { SanjogLogo } from './components/sanjog-logo';
import { getSupabaseClient } from './utils/supabase/client';
import { projectId, publicAnonKey } from './utils/supabase/info';

const supabase = getSupabaseClient();

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cleanup = [];

    const initializeApp = async () => {
      try {
        // Add PWA meta tags (simplified)
        const addMetaTags = () => {
          document.title = 'Sanjog - AI powered Dating | Find Your Perfect Match';
          
          // Only add essential meta tags
          if (!document.querySelector('meta[name="viewport"]')) {
            const viewport = document.createElement('meta');
            viewport.name = 'viewport';
            viewport.content = 'width=device-width, initial-scale=1.0, user-scalable=no';
            document.head.appendChild(viewport);
          }
        };

        addMetaTags();

        // Register service worker asynchronously (non-blocking)
        if ('serviceWorker' in navigator) {
          setTimeout(() => {
            navigator.serviceWorker.register('/sw.js')
              .then(() => console.log('SW registered'))
              .catch(() => console.log('SW registration failed'));
          }, 2000); // Register after app loads
        }

        // Simplified session check with shorter timeout
        try {
          const sessionPromise = supabase.auth.getSession();
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Session timeout')), 5000)
          );
          
          const { data: { session }, error: sessionError } = await Promise.race([
            sessionPromise,
            timeoutPromise
          ]);

          if (sessionError) {
            console.warn('Session error:', sessionError);
            setSession(null);
          } else {
            console.log('Session check completed:', session ? 'Session found' : 'No session');
            setSession(session);
          }
        } catch (sessionTimeoutError) {
          console.log('Session check timed out, proceeding without session');
          setSession(null);
        }

      } catch (initError) {
        console.error('App initialization error:', initError);
        setError('Failed to initialize app');
      } finally {
        setLoading(false);
      }
    };

    // Listen for auth changes (simplified)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session ? {
        user: session.user?.id,
        email: session.user?.email,
        expires_at: session.expires_at
      } : 'No session');
      setSession(session);
      setError(null);
      setRetryCount(0); // Reset retry count on auth change
    });

    // Listen for online/offline status (simplified)
    const handleOnline = () => {
      setIsOnline(true);
      setError(null);
      setRetryCount(0);
    };
    
    const handleOffline = () => {
      setIsOnline(false);
      setError('You appear to be offline. Please check your internet connection.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initialize app with a small delay
    const timeoutId = setTimeout(initializeApp, 100);
    
    cleanup.push(() => clearTimeout(timeoutId));
    cleanup.push(() => subscription.unsubscribe());
    cleanup.push(() => window.removeEventListener('online', handleOnline));
    cleanup.push(() => window.removeEventListener('offline', handleOffline));

    return () => {
      cleanup.forEach(fn => fn());
    };
  }, []);

  const handleRetry = () => {
    if (retryCount >= 3) {
      setError('Too many retry attempts. Please refresh the page.');
      return;
    }

    setLoading(true);
    setError(null);
    setRetryCount(prev => prev + 1);
    
    // Simple retry with timeout
    setTimeout(async () => {
      try {
        const sessionPromise = supabase.auth.getSession();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout')), 3000)
        );
        
        const { data: { session }, error: sessionError } = await Promise.race([
          sessionPromise,
          timeoutPromise
        ]);

        if (sessionError) {
          throw new Error('Session error: ' + sessionError.message);
        }
        
        setSession(session);
        setRetryCount(0);
      } catch (retryError) {
        console.error('Retry failed:', retryError);
        setError(`Connection failed (${retryCount + 1}/3). Please check your internet.`);
      } finally {
        setLoading(false);
      }
    }, 500);
  };

  if (loading || error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-pink-50 to-purple-50 p-4">
        <div className="text-center max-w-md">
          <div className="flex justify-center mb-6">
            <SanjogLogo size="lg" />
          </div>
          {loading && (
            <div className="w-20 h-20 border-4 border-pink-200 rounded-full animate-pulse mx-auto mb-4"></div>
          )}
          
          {loading ? (
            <div className="space-y-2">
              <p className="text-muted-foreground">Loading your perfect match experience...</p>
              {!isOnline && (
                <p className="text-orange-600 text-sm">⚠️ You appear to be offline</p>
              )}
            </div>
          ) : error ? (
            <div className="space-y-4">
              <p className="text-red-600 text-sm">{error}</p>
              {!isOnline && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <p className="text-orange-700 text-sm">
                    📶 Check your internet connection and try again
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button 
                  onClick={handleRetry}
                  disabled={!isOnline || retryCount >= 3}
                  className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 text-white px-6 py-2 rounded-lg transition-colors"
                >
                  {!isOnline ? 'Waiting for connection...' : 
                   retryCount >= 3 ? 'Too many attempts' : 
                   `Try Again ${retryCount > 0 ? `(${retryCount}/3)` : ''}`}
                </button>
                
                {retryCount >= 3 && (
                  <button 
                    onClick={() => window.location.reload()}
                    className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg transition-colors"
                  >
                    Refresh Page
                  </button>
                )}
              </div>
              
              <p className="text-xs text-muted-foreground">
                {!isOnline 
                  ? 'The app will automatically retry when you\'re back online'
                  : retryCount >= 3
                  ? 'Please refresh the page or check your internet connection'
                  : 'If the problem persists, please check your internet connection'
                }
              </p>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50">
      {!session ? (
        <AuthScreen supabase={supabase} />
      ) : (
        <MainApp session={session} supabase={supabase} />
      )}
    </div>
  );
}