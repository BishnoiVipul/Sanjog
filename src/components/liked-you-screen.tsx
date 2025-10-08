import { useState, useEffect, MouseEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Heart, Crown, Sparkles, RefreshCw, Lock } from 'lucide-react';
import { projectId } from '../utils/supabase/info';

// --- FIX 1: Define the shape of a user profile ---
interface Profile {
  id: string;
  name: string;
  age: number;
  photos: { url: string }[]; // Assuming photos is an array of objects with a url property
}

// --- FIX 2: Use specific types for component props ---
interface LikedYouScreenProps {
  session: Session;
  onNavigateToDiscover?: () => void;
}

export function LikedYouScreen({ session, onNavigateToDiscover }: LikedYouScreenProps) {
  // --- FIX 3: Add the correct type to your useState hook ---
  const [likedYou, setLikedYou] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPremiumModal, setShowPremiumModal] = useState(false);

  useEffect(() => {
    loadLikedYou();
  }, []);

  const loadLikedYou = async () => {
    setLoading(true);
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/liked-you`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setLikedYou(data.likedYou || []);
      }
    } catch (error) {
      console.error('Error loading liked you:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLikeBack = async (profileId: string) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/like-profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ likedUserId: profileId })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.isMatch) {
          alert('🎉 It\'s a Match! You can now message each other.');
          // The 'profile' parameter is now correctly typed as Profile
          setLikedYou(prev => prev.filter(profile => profile.id !== profileId));
        }
      }
    } catch (error) {
      console.error('Error liking back:', error);
    }
  };

  const handlePass = (profileId: string) => {
    // The 'profile' parameter is now correctly typed as Profile
    setLikedYou(prev => prev.filter(profile => profile.id !== profileId));
  };

  if (loading) {
    return (
      <div className="space-y-4 pb-20">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Heart className="w-6 h-6 text-pink-500" />
            <h2 className="text-2xl">Liked You</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-0">
                <div className="aspect-[3/4] bg-gray-200 rounded-lg"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (likedYou.length === 0) {
    return (
      <div className="space-y-4 pb-20">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Heart className="w-6 h-6 text-pink-500" />
            <h2 className="text-2xl">Liked You</h2>
            <Badge variant="secondary">0</Badge>
          </div>
          <Button onClick={loadLikedYou} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
        
        <Card>
          <CardContent className="text-center py-12">
            <Heart className="w-16 h-16 text-pink-200 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No likes yet!</h3>
            <p className="text-muted-foreground mb-6">
              Keep swiping to find people who like you. When someone likes your profile, they'll appear here.
            </p>
            <Button onClick={onNavigateToDiscover} className="bg-gradient-to-r from-pink-500 to-purple-600">
              <Sparkles className="w-4 h-4 mr-2" />
              Start Discovering
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Heart className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Liked You</h2>
          <Badge className="bg-gradient-to-r from-pink-500 to-purple-600 text-white">
            {likedYou.length}
          </Badge>
        </div>
        <Button onClick={loadLikedYou} variant="outline" size="sm">
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card className="bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-200">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Crown className="w-6 h-6 text-yellow-600" />
            <div className="flex-1">
              <h4 className="font-medium text-yellow-800">Sanjog Premium</h4>
              <p className="text-sm text-yellow-700">See who liked you first and get unlimited likes</p>
            </div>
            <Button 
              size="sm" 
              className="bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600"
              onClick={() => setShowPremiumModal(true)}
            >
              Upgrade
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-4">
        {/* The 'profile' parameter is now correctly typed as Profile */}
        {likedYou.map((profile, index) => (
          <Card key={profile.id} className="overflow-hidden group cursor-pointer">
            <CardContent className="p-0">
              <div className="relative aspect-[3/4] bg-gradient-to-br from-pink-200 via-purple-200 to-blue-200">
                <div className="absolute inset-0 flex items-center justify-center">
                  <Avatar className="w-20 h-20 border-2 border-white/30">
                    <AvatarFallback className="text-2xl bg-white/10 backdrop-blur-sm">
                      {profile.name?.charAt(0) || '?'}
                    </AvatarFallback>
                  </Avatar>
                </div>
                
                <div className="absolute top-3 right-3">
                  <div className="w-8 h-8 bg-pink-500 rounded-full flex items-center justify-center">
                    <Heart className="w-4 h-4 text-white fill-current" />
                  </div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
                  <h4 className="text-white font-medium">{profile.name}</h4>
                  <p className="text-white/80 text-sm">{profile.age} years old</p>
                </div>

                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                  {/* --- FIX 4: Add the correct type to the event parameter --- */}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e: MouseEvent) => {
                      e.stopPropagation();
                      handlePass(profile.id);
                    }}
                    className="bg-white/90 hover:bg-white"
                  >
                    Pass
                  </Button>
                  <Button
                    size="sm"
                    onClick={(e: MouseEvent) => {
                      e.stopPropagation();
                      handleLikeBack(profile.id);
                    }}
                    className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
                  >
                    <Heart className="w-4 h-4 mr-1" />
                    Like Back
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          Hover over profiles to like back or pass
        </p>
      </div>

      {showPremiumModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardContent className="p-6 text-center">
              <Crown className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold mb-2">Sanjog Premium</h3>
              <p className="text-muted-foreground mb-6">
                Premium features coming soon! Get ready for unlimited likes, advanced filters, and priority matching.
              </p>
              <div className="flex gap-3">
                <Button 
                  variant="outline" 
                  onClick={() => setShowPremiumModal(false)}
                  className="flex-1"
                >
                  Maybe Later
                </Button>
                <Button 
                  onClick={() => setShowPremiumModal(false)}
                  className="flex-1 bg-gradient-to-r from-yellow-500 to-orange-500"
                >
                  Notify Me
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}