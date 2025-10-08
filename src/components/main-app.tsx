import { useState, useEffect } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { ChatInterface } from './chat-interface';
import { ProfileScreen } from './profile-screen';
import { LikedYouScreen } from './liked-you-screen';
import { SuggestionsScreen } from './suggestions-screen';
import { MessagesScreen } from './messages-screen';
import { BottomNav } from './bottom-nav';
import { PhotoUpload } from './photo-upload';
import { SanjogLogo } from './sanjog-logo';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { LogOut, Sparkles, Heart, Camera, AlertCircle } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { makeAuthenticatedRequest } from '../utils/session-helper';
// --- FIX: Always import UserProfile from the central types.ts file ---
import type { UserProfile } from './type';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface MainAppProps {
  session: Session;
  supabase: SupabaseClient;
}

export function MainApp({ session, supabase }: MainAppProps) {
  const [activeTab, setActiveTab] = useState('suggestions');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);

  useEffect(() => {
    const initProfile = async () => {
      setProfileLoading(true);
      if (!session || !session.access_token) {
        setUserProfile({
          id: 'no-session',
          name: 'User',
          photos: [],
          profileComplete: false,
          isOffline: true,
        });
        setProfileLoading(false);
        return;
      }
      if (!navigator.onLine) {
        setUserProfile({
          id: session.user.id,
          name: session.user.email?.split('@')[0] || 'User',
          email: session.user.email,
          photos: [],
          profileComplete: false,
          isOffline: true,
        });
        setProfileLoading(false);
        return;
      }
      if (navigator.onLine && session?.access_token) {
        try {
          await fetch(
            `https://${projectId}.supabase.co/functions/v1/make-server-4644327c/create-sample-users`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${session.access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );
        } catch {}
      }
      await loadUserProfile();
      setProfileLoading(false);
    };
    const initTimer = setTimeout(initProfile, 100);
    return () => clearTimeout(initTimer);
  }, [session?.access_token]);

  const loadUserProfile = async (retryCount = 0) => {
    const maxRetries = 2;
    try {
      if (!navigator.onLine) {
        setUserProfile({
          id: session?.user?.id || 'offline-user',
          name: session?.user?.email?.split('@')[0] || 'User',
          photos: [],
          profileComplete: false,
          isOffline: true,
        });
        return;
      }
      if (!session || !session.access_token) {
        setUserProfile({
          id: session?.user?.id || 'unknown',
          name: session?.user?.email?.split('@')[0] || 'User',
          photos: [],
          profileComplete: false,
        });
        return;
      }
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-4644327c/health`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${session.access_token}` },
            signal: controller.signal,
          }
        );
        clearTimeout(timeoutId);
      } catch (healthError) {
        if (
          healthError instanceof Error &&
          (healthError.name === 'AbortError' ||
            healthError.message.includes('Failed to fetch'))
        ) {
          setUserProfile({
            id: session.user.id,
            name: session.user.email?.split('@')[0] || 'User',
            email: session.user.email,
            photos: [],
            profileComplete: false,
            isOffline: true,
            serverError: true,
          });
          return;
        }
      }
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await makeAuthenticatedRequest(
          `https://${projectId}.supabase.co/functions/v1/make-server-4644327c/profile`,
          {
            signal: controller.signal,
            headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
          },
          session
        );
        clearTimeout(timeoutId);
        if (response.ok) {
          const data = await response.json();
          if (data.profile) {
            setUserProfile(data.profile);
            setChatHistory(data.chatHistory || []);
          } else if (data.id) {
            setUserProfile(data);
            setChatHistory([]);
          } else if (data.success && data.profile) {
            setUserProfile(data.profile);
            setChatHistory(data.chatHistory || []);
          } else {
            throw new Error('Invalid profile response format');
          }
          return;
        } else if (response.status === 404) {
          try {
            const createResponse = await makeAuthenticatedRequest(
              `https://${projectId}.supabase.co/functions/v1/make-server-4644327c/profile`,
              {
                method: 'PUT',
                body: JSON.stringify({
                  name: session.user.email?.split('@')[0] || 'User',
                  email: session.user.email,
                  photos: [],
                  profileComplete: false,
                  created_at: new Date().toISOString(),
                }),
              },
              session
            );
            if (createResponse.ok) {
              const createdProfile = await createResponse.json();
              setUserProfile(
                createdProfile.profile || {
                  id: session.user.id,
                  name: session.user.email?.split('@')[0] || 'User',
                  email: session.user.email,
                  photos: [],
                  profileComplete: false,
                  created_at: new Date().toISOString(),
                }
              );
              return;
            }
          } catch {}
          setUserProfile({
            id: session.user.id,
            name: session.user.email?.split('@')[0] || 'User',
            email: session.user.email,
            photos: [],
            profileComplete: false,
            created_at: new Date().toISOString(),
          });
          return;
        } else {
          throw new Error(
            `Server responded with ${response.status}: ${await response.text()}`
          );
        }
      } catch (fetchError) {
        clearTimeout(timeoutId);
        throw fetchError;
      }
    } catch (error) {
      const isNetworkError =
        error instanceof Error &&
        (error.name === 'AbortError' ||
          error.name === 'TypeError' ||
          error.message.includes('fetch') ||
          error.message.includes('Failed to fetch') ||
          error.message.includes('Network error'));
      if (isNetworkError && retryCount < maxRetries) {
        setTimeout(() => {
          loadUserProfile(retryCount + 1);
        }, (retryCount + 1) * 500);
        return;
      }
      setNetworkError(isNetworkError);
      if (
        error instanceof Error &&
        !isNetworkError &&
        error.message.includes('404')
      ) {
        try {
          const createResponse = await makeAuthenticatedRequest(
            `https://${projectId}.supabase.co/functions/v1/make-server-4644327c/profile`,
            {
              method: 'PUT',
              body: JSON.stringify({
                name: session?.user?.email?.split('@')[0] || 'User',
                email: session?.user?.email,
                photos: [],
                profileComplete: false,
                created_at: new Date().toISOString(),
              }),
            },
            session
          );
          if (createResponse.ok) {
            setTimeout(() => loadUserProfile(retryCount + 1), 500);
            return;
          }
        } catch {}
      }
      setUserProfile({
        id: session?.user?.id || 'fallback-user',
        name: session?.user?.email?.split('@')[0] || 'User',
        email: session?.user?.email,
        photos: [],
        profileComplete: false,
        hasError: true,
        errorMessage: isNetworkError
          ? 'Network connection issue'
          : 'Server error',
      });
    }
  };

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        alert('Failed to sign out: ' + error.message);
      }
    } catch {
      alert('An error occurred while signing out');
    }
  };

  const updateProfile = (newProfile: UserProfile) => {
    setUserProfile(newProfile);
  };

  const updateChatHistory = (newHistory: ChatMessage[]) => {
    setChatHistory(newHistory);
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50 flex items-center justify-center">
        <div className="text-center max-w-sm px-4">
          <div className="flex justify-center mb-4">
            <SanjogLogo size="md" />
          </div>
          <h3 className="text-lg bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent mb-2">
            Setting up your profile...
          </h3>
          <p className="text-muted-foreground text-sm mb-4">This will just take a moment</p>
          {!navigator.onLine && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm">
              <p className="text-orange-700">⚠️ You appear to be offline</p>
              <p className="text-orange-600 text-xs mt-1">Some features may not work properly</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (userProfile && !userProfile.profileComplete) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50">
        <header className="bg-white shadow-sm border-b">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="w-6 h-6 text-pink-500" />
              <Sparkles className="w-4 h-4 text-purple-500" />
              <h1 className="text-lg bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent">
                Sanjog
              </h1>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="text-xs p-2"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>
        <main className="max-w-2xl mx-auto p-4">
          <div className="mb-6">
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 flex items-start gap-3 mb-6">
              <AlertCircle className="w-5 h-5 text-orange-500 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-medium text-orange-800 mb-1">Complete Your Profile</h3>
                <p className="text-sm text-orange-700">
                  You need to add at least 3 photos to start discovering matches and using all app features.
                </p>
              </div>
            </div>
            <div className="text-center mb-6">
              <h1 className="text-2xl bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent mb-2">
                Almost There, {userProfile.name}!
              </h1>
              <p className="text-muted-foreground">
                Add your photos to complete your Sanjog profile and start getting amazing matches.
              </p>
            </div>
          </div>
          <PhotoUpload
            session={session}
            userProfile={userProfile}  // No mapping, use full object
            onProfileUpdate={updateProfile}
            onComplete={() => {
              if (!userProfile) return;
              const completeProfile = { ...userProfile, profileComplete: true };
              updateProfile(completeProfile);
              fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/complete-profile`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({ profileComplete: true }),
              }).catch((error) => {
                console.error('Failed to update profile completion status:', error);
              });
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${activeTab === 'chat' ? '' : 'pb-16'}`}>
      {(userProfile?.hasError || userProfile?.isOffline || !navigator.onLine) && (
        <div className="bg-orange-500 text-white text-center py-2 px-4 text-sm relative z-50 flex items-center justify-center gap-2">
          {!navigator.onLine ? (
            <span>📶 You're offline. Some features may not work.</span>
          ) : userProfile?.hasError ? (
            <>
              <span>⚠️ Connection issues detected.</span>
              {networkError && (
                <button
                  onClick={() => {
                    setNetworkError(false);
                    setProfileLoading(true);
                    loadUserProfile();
                  }}
                  className="underline hover:no-underline ml-2"
                >
                  Retry
                </button>
              )}
            </>
          ) : (
            <span>⚠️ Limited connectivity mode</span>
          )}
        </div>
      )}

      {activeTab !== 'chat' && (
        <header className="bg-white shadow-sm border-b sticky top-0 z-40">
          <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
            <SanjogLogo size="sm" />
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground hidden sm:block">
                {userProfile?.name || session.user.email?.split('@')[0]}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="text-xs p-2"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </header>
      )}

      {activeTab === 'chat' ? (
        <div className="flex-1">
          <ChatInterface
            session={session}
            chatHistory={chatHistory}
            onUpdateChatHistory={updateChatHistory}
            onBack={() => setActiveTab('suggestions')}
          />
        </div>
      ) : (
        <main className="max-w-md mx-auto p-4">
          {activeTab === 'suggestions' && userProfile && (
            <SuggestionsScreen
              session={session}
              onNavigateToChat={() => setActiveTab('chat')}
              onNavigateToLikedYou={() => setActiveTab('likedyou')}
            />
          )}
          {activeTab === 'likedyou' && (
            <LikedYouScreen
              session={session}
              onNavigateToDiscover={() => setActiveTab('suggestions')}
            />
          )}
          {activeTab === 'messages' && (
            <MessagesScreen
              session={session}
              onNavigateToDiscover={() => setActiveTab('suggestions')}
            />
          )}
          {activeTab === 'profile' && userProfile && (
            <ProfileScreen
              session={session}
              userProfile={userProfile}
              onUpdateProfile={updateProfile}
            />
          )}
        </main>
      )}
      {activeTab !== 'chat' && (
        <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
      )}
    </div>
  );
}
