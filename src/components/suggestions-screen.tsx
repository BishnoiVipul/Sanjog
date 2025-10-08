import { useState, useEffect } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { SwipeableCard } from './swipeable-card';
import { ProfileDetailView } from './profile-detail-view';
import { AnimatePresence } from 'motion/react';
import { Heart, X, Star, Lightbulb, RefreshCw, Zap, Sparkles } from 'lucide-react';
import { projectId } from '../utils/supabase/info';

// --- FIX 1: Create detailed interfaces for your data ---
interface Compatibility {
  score: number;
  reason: string;
}

interface Personality {
  [key: string]: string | number;
}

// Interface for the raw data from the API
interface MatchData {
  id: string;
  name: string;
  age: number;
  gender: string;
  bio: string;
  interests: string[];
  photos: (string | { path: string })[];
  compatibility: Compatibility;
  personality: Personality;
}

// Interface for the processed data used in the component's state
interface ProcessedMatch extends Omit<MatchData, 'photos'> {
  photoUrls: string[];
}

// --- FIX 2: Use specific types for props ---
interface SuggestionsScreenProps {
  session: Session;
  onNavigateToChat?: () => void;
  onNavigateToLikedYou?: () => void;
}

export function SuggestionsScreen({ session, onNavigateToChat, onNavigateToLikedYou }: SuggestionsScreenProps) {
  // --- FIX 3: Add correct types to useState hooks ---
  const [suggestions, setSuggestions] = useState<ProcessedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showDetailView, setShowDetailView] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<ProcessedMatch | null>(null);
  const [likedProfiles, setLikedProfiles] = useState<string[]>([]);
  const [needsAnalysis, setNeedsAnalysis] = useState(false);
  const [conversationDepth, setConversationDepth] = useState(0);

  useEffect(() => {
    loadSuggestions();
  }, []);

  const loadSuggestions = async () => {
    setLoading(true);
    try {
      // Check network connectivity
      if (!navigator.onLine) {
        console.log('Device offline, showing local fallback content');
        setSuggestions([]);
        setLoading(false);
        return;
      }

      // First try to auto-fix broken photos silently
      try {
        await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/fix-broken-photos`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`
          }
        });
      } catch (fixError) {
        // Ignore errors from cleanup - continue loading suggestions
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/matches`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Cache-Control': 'no-cache'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.status === 403) {
        const data = await response.json();
        if (data.requiresAnalysis) {
          // Show AI analysis required screen
          setNeedsAnalysis(true);
          setConversationDepth(data.conversationDepth || 0);
          setLoading(false);
          return;
        }
      }

      if (response.ok) {
        const data: { matches?: MatchData[], needsPersonalityAssessment?: boolean, conversationDepth?: number } = await response.json();
        
        if (data.needsPersonalityAssessment) {
          setNeedsAnalysis(true);
          setConversationDepth(data.conversationDepth || 0);
          setLoading(false);
          return;
        }

        // Use actual matches from server
        const serverMatches = data.matches || [];
        
        // Convert photos to photoUrls for display
        let totalBrokenPhotos = 0;
        const processedMatches = await Promise.all(serverMatches.map(async (match: MatchData): Promise<ProcessedMatch> => {
          const photoUrls: string[] = [];
          let brokenPhotosForThisUser = 0;
          
          if (match.photos && match.photos.length > 0) {
            for (const photo of match.photos) {
              try {
                // If photo is already a URL (HTTP or data URL), use it directly
                if (typeof photo === 'string' && (photo.startsWith('http') || photo.startsWith('data:'))) {
                  photoUrls.push(photo);
                } else {
                  // Otherwise try to fetch from server
                  const photoResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${photo}`, {
                    headers: { 'Authorization': `Bearer ${session.access_token}` }
                  });
                  
                  if (photoResponse.ok) {
                    const photoData = await photoResponse.json();
                    photoUrls.push(photoData.url);
                  } else if (photoResponse.status === 404) {
                    // Photo file doesn't exist, skip it (will use fallback later)
                    brokenPhotosForThisUser++;
                    totalBrokenPhotos++;
                  } else {
                    console.error(`Failed to fetch URL for ${match.name}, status:`, photoResponse.status);
                  }
                }
              } catch (error) {
                console.error('Failed to load photo URL:', error);
              }
            }
          }
          
          // Generate diverse placeholder photos based on user's name/gender for better variety
          const getPlaceholderPhoto = (match: MatchData) => {
            const placeholders = [
              'https://images.unsplash.com/photo-1494790108755-2616b612b47c?w=600&q=80', // Woman
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80', // Man
              'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=600&q=80', // Woman
              'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=600&q=80', // Man
              'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600&q=80', // Woman
              'https://images.unsplash.com/photo-1507591064344-4c6ce005b128?w=600&q=80'  // Man
            ];
            
            // Use name hash to consistently pick same placeholder for same user
            const hash = match.name.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
            return placeholders[hash % placeholders.length];
          };

          const { photos, ...restOfMatch } = match;
          const finalMatch: ProcessedMatch = {
            ...restOfMatch,
            photoUrls: photoUrls.length > 0 ? photoUrls : [getPlaceholderPhoto(match)]
          };
          
          return finalMatch;
        }));

        // Log summary of photo issues (much cleaner than individual warnings)
        if (totalBrokenPhotos > 0) {
          console.log(`📸 Found ${totalBrokenPhotos} broken photo references, using placeholders. These will be cleaned up automatically.`);
        }
        
        setSuggestions(processedMatches);
        setCurrentIndex(0);
        setNeedsAnalysis(false);
      }
    } catch (error) {
      console.error('Error loading suggestions:', error);
      
      // If it's a network error, show fallback suggestions
      if (error instanceof Error && (error.name === 'AbortError' || error.message.includes('fetch'))) {
        console.log('Network error, providing fallback suggestions');
        // Fallback suggestions logic was here, removed for brevity as per your example, but can be added back if needed.
        setSuggestions([]); 
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (profileId?: string) => {
    const profile = profileId ? suggestions.find(s => s.id === profileId) : suggestions[currentIndex];
    if (profile) {
      setLikedProfiles(prev => [...prev, profile.id]);
      
      // Send like to server
      try {
        const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/like-profile`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ likedUserId: profile.id })
        });

        if (response.ok) {
          const data = await response.json();
          if (data.isMatch) {
            // Show match notification
            alert('🎉 It\'s a Match! You can now message each other.');
          }
        }
      } catch (error) {
        console.error('Error liking profile:', error);
      }
    }
    nextProfile();
  };

  const handlePass = () => {
    nextProfile();
  };

  const handleSuperLike = () => {
    const profile = suggestions[currentIndex];
    if (profile) {
      setLikedProfiles(prev => [...prev, profile.id]);
      // TODO: Send super like to server
    }
    nextProfile();
  };

  const nextProfile = () => {
    if (currentIndex < suggestions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      loadSuggestions(); // Load more suggestions
    }
  };

  const handleCardTap = (profile: ProcessedMatch) => {
    setSelectedProfile(profile);
    setShowDetailView(true);
  };

  const handleStartConversation = async (profileId: string) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/start-conversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ matchId: profileId })
      });

      if (response.ok) {
        // Handle successful conversation start
        alert('Conversation started! Check your messages.');
        setShowDetailView(false);
      } else {
        throw new Error('Failed to start conversation');
      }
    } catch (error) {
      console.error('Error starting conversation:', error);
      alert('Failed to start conversation. Please try again.');
    }
  };

  // Show AI analysis required screen
  if (needsAnalysis) {
    const minMessages = 8;
    const progress = Math.min((conversationDepth / minMessages) * 100, 100);
    
    return (
      <div className="space-y-6 pb-20 max-h-[calc(100vh-140px)] overflow-hidden text-center px-4">
        <div className="max-w-md mx-auto pt-12">
          <div className="mb-8">
            <div className="w-24 h-24 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-12 h-12 text-white animate-pulse" />
            </div>
            <h2 className="text-2xl font-bold bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent mb-2">
              Unlock Discover!
            </h2>
            <p className="text-muted-foreground">
              Chat with Sanjog AI to analyze your personality and find perfect matches
            </p>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-lg border mb-6">
            <div className="mb-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium">Progress</span>
                <span className="text-sm text-muted-foreground">{conversationDepth}/{minMessages} messages</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-pink-500 to-purple-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>
            
            <div className="space-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${conversationDepth >= 2 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span>Share your interests and hobbies</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${conversationDepth >= 4 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span>Discuss your relationship goals</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${conversationDepth >= 6 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span>Talk about your values and lifestyle</span>
              </div>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${conversationDepth >= 8 ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span>Complete personality analysis</span>
              </div>
            </div>
          </div>

          <Button 
            onClick={onNavigateToChat}
            className="w-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white py-3"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Chat with Sanjog AI
          </Button>
          
          <p className="text-xs text-muted-foreground mt-4">
            Our AI analyzes your personality to find compatible matches based on your preferences
          </p>
        </div>
      </div>
    );
  }

  // Show detail view if selected
  if (showDetailView && selectedProfile) {
    return (
      <ProfileDetailView
        profile={selectedProfile}
        onBack={() => setShowDetailView(false)}
        onLike={() => {
          if (selectedProfile) handleLike(selectedProfile.id);
          setShowDetailView(false);
        }}
        onPass={() => {
          handlePass();
          setShowDetailView(false);
        }}
        onMessage={() => {
          if (selectedProfile) handleStartConversation(selectedProfile.id)
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="space-y-4 pb-20 max-h-[calc(100vh-140px)] overflow-hidden">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-6 h-6 text-pink-500" />
            <h2 className="text-2xl">Discover</h2>
          </div>
        </div>
        <div className="relative h-[500px] max-w-sm mx-auto">
          <div className="absolute inset-0 bg-gray-200 rounded-xl animate-pulse"></div>
        </div>
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <div className="space-y-4 pb-20 max-h-[calc(100vh-140px)] overflow-hidden">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-6 h-6 text-pink-500" />
            <h2 className="text-2xl">Discover</h2>
          </div>
          <div className="flex gap-2">
            <Button onClick={loadSuggestions} variant="outline" size="sm">
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>
            <Button
              onClick={() => {
                const current = suggestions[currentIndex];
                alert(`Debug Info:\n• Loaded ${suggestions.length} profiles\n• Current: ${current?.name || 'None'}\n• Photos: ${current?.photoUrls?.length || 0}\n• Index: ${currentIndex}`);
              }}
              variant="outline"
              size="sm"
              className="px-2"
            >
              🔍
            </Button>
            <Button
              onClick={async () => {
                try {
                  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/fix-broken-photos`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${session.access_token}` }
                  });
                  
                  if (response.ok) {
                    const data = await response.json();
                    alert(`Fixed broken photo references for ${data.fixedCount} users. Refreshing...`);
                    loadSuggestions();
                  } else {
                    alert('Failed to fix photos');
                  }
                } catch (error) {
                  if (error instanceof Error) {
                    alert('Error fixing photos: ' + error.message);
                  }
                }
              }}
              variant="outline"
              size="sm"
              className="px-2"
            >
              🔧
            </Button>
          </div>
        </div>
        <div className="text-center py-12">
          <Lightbulb className="w-12 h-12 text-purple-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No suggestions yet!</h3>
          <p className="text-muted-foreground mb-4">
            Complete your profile and chat with the AI coach to get personalized suggestions.
          </p>
          <Button variant="outline" onClick={loadSuggestions}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  const visibleSuggestions = suggestions.slice(currentIndex, currentIndex + 3);

  if (visibleSuggestions.length === 0) {
    return (
      <div className="space-y-4 pb-20 max-h-[calc(100vh-140px)] overflow-hidden">
        <div className="text-center py-12">
          <Zap className="w-12 h-12 text-purple-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">All caught up!</h3>
          <p className="text-muted-foreground mb-4">
            You've seen all available suggestions. Check back later for more!
          </p>
          <Button onClick={loadSuggestions} className="bg-gradient-to-r from-pink-500 to-purple-600">
            <RefreshCw className="w-4 h-4 mr-2" />
            Find More People
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="pb-20 overflow-hidden"
      onTouchStart={(e) => {
        const touch = e.touches[0];
        (e.currentTarget as HTMLElement).dataset.startY = touch.clientY.toString();
      }}
      onTouchEnd={(e) => {
        const startY = parseFloat((e.currentTarget as HTMLElement).dataset.startY || '0');
        const endY = e.changedTouches[0].clientY;
        const deltaY = endY - startY;
        
        if (deltaY > 100 && onNavigateToLikedYou) {
          onNavigateToLikedYou();
        }
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6 px-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Discover</h2>
          <Badge variant="secondary" className="bg-gradient-to-r from-pink-100 to-purple-100">
            {suggestions.length - currentIndex} left
          </Badge>
        </div>
        
        {likedProfiles.length > 0 && (
          <Badge className="bg-green-500 text-white">
            {likedProfiles.length} ❤️
          </Badge>
        )}
      </div>

      {/* Swipeable Cards Stack */}
      <div className="relative h-[600px] max-w-sm mx-auto">
        <AnimatePresence>
          {visibleSuggestions.map((suggestion, index) => (
            <SwipeableCard
              key={`${suggestion.id}-${currentIndex + index}`}
              profile={suggestion}
              onSwipeLeft={handlePass}
              onSwipeRight={handleLike}
              onTapCard={() => handleCardTap(suggestion)}
              isTop={index === 0}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center items-center gap-6 mt-8 px-4">
        <Button
          size="lg"
          variant="outline"
          onClick={handlePass}
          className="w-16 h-16 rounded-full border-2 border-gray-300 hover:border-red-400 hover:bg-red-50 transition-all"
        >
          <X className="w-7 h-7 text-gray-600 hover:text-red-500" />
        </Button>

        <Button
          size="lg"
          onClick={handleSuperLike}
          className="w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 hover:scale-110 transition-all"
        >
          <Star className="w-6 h-6 text-white" />
        </Button>

        <Button
          size="lg"
          onClick={() => handleLike()}
          className="w-16 h-16 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 hover:scale-110 transition-all"
        >
          <Heart className="w-7 h-7 text-white" />
        </Button>
      </div>

      <div className="text-center mt-4 space-y-1 px-4">
        <p className="text-sm text-muted-foreground">
          Swipe left to pass • Tap card for details • Swipe right to like
        </p>
        <p className="text-xs text-muted-foreground">
          Swipe down to see who liked you ⬇️ • Or use buttons ✕ 🌟 ❤️
        </p>
      </div>
    </div>
  );
}