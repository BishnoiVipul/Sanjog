import { useState, useEffect } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Heart, MessageCircle, Calendar, Sparkles, RefreshCw } from 'lucide-react';
import { Conversation } from './conversation';
import { projectId } from '../utils/supabase/info';

// --- FIX 1: Create detailed interfaces for your nested data ---
interface Compatibility {
  score: number;
  reason: string;
}

interface Personality {
  [key: string]: string | number; // Represents an object with unknown keys
}

interface Match {
  id: string;
  name: string;
  age: number;
  gender: string;
  interests: string[];
  photos: string[];
  compatibility: Compatibility; // Use the nested interface
  personality: Personality;   // Use the nested interface
}

// --- FIX 2: Use specific types for props ---
interface MatchesScreenProps {
  session: Session;
}

export function MatchesScreen({ session }: MatchesScreenProps) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  // --- FIX 3: Add a specific type to your state hook ---
  const [activeConversation, setActiveConversation] = useState<string | null>(null);

  useEffect(() => {
    loadMatches();
  }, []);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/matches`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        // --- FIX 4: Add a type for the API response data ---
        const data: { matches?: Match[] } = await response.json();
        setMatches(data.matches || []);
      } else {
        console.error('Failed to load matches:', response.status);
      }
    } catch (error) {
      console.error('Error loading matches:', error);
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('Matches request timed out');
      }
    } finally {
      setLoading(false);
    }
  };

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return 'bg-green-500';
    if (score >= 80) return 'bg-blue-500';
    if (score >= 70) return 'bg-yellow-500';
    if (score >= 60) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getCompatibilityText = (score: number) => {
    if (score >= 90) return 'Excellent Match';
    if (score >= 80) return 'Great Match';
    if (score >= 70) return 'Good Match';
    if (score >= 60) return 'Fair Match';
    return 'Low Match';
  };

  const handleStartConversation = async (matchId: string) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/start-conversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ matchId })
      });

      if (response.ok) {
        const data: { conversationId: string } = await response.json();
        setActiveConversation(data.conversationId);
      } else {
        throw new Error('Failed to start conversation');
      }
    } catch (error) {
      console.error('Error starting conversation:', error);
      alert('Failed to start conversation. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 mb-6">
          <Heart className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Your Matches</h2>
        </div>
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="flex gap-4">
                <div className="w-20 h-20 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (activeConversation) {
    return (
      <Conversation
        session={session}
        conversationId={activeConversation}
        onBack={() => setActiveConversation(null)}
      />
    );
  }

  return (
    <div className="space-y-6 max-h-[calc(100vh-140px)] overflow-y-auto pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Heart className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Your Matches</h2>
          <Badge variant="secondary">{matches.length} found</Badge>
        </div>
        <Button onClick={loadMatches} variant="outline" size="sm">
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Sparkles className="w-12 h-12 text-purple-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No matches yet!</h3>
            <p className="text-muted-foreground mb-4">
              Chat with your AI coach to improve your personality profile and get better matches.
            </p>
            <Button variant="outline">
              <MessageCircle className="w-4 h-4 mr-2" />
              Talk to AI Coach
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {matches.map((match, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="flex gap-6">
                  <div className="relative">
                    <Avatar className="w-20 h-20">
                      <AvatarFallback className="text-lg bg-gradient-to-br from-pink-100 to-purple-100">
                        {match.name?.charAt(0) || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div 
                      className={`absolute -top-1 -right-1 w-6 h-6 ${getCompatibilityColor(match.compatibility.score)} rounded-full flex items-center justify-center text-white text-xs font-bold`}
                    >
                      {match.compatibility.score}
                    </div>
                  </div>

                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="text-lg font-semibold">{match.name}</h3>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {match.age} years old
                          </span>
                          <span className="capitalize">{match.gender}</span>
                        </div>
                      </div>
                      <Badge 
                        className={`${getCompatibilityColor(match.compatibility.score)} text-white`}
                      >
                        {getCompatibilityText(match.compatibility.score)}
                      </Badge>
                    </div>

                    <p className="text-sm text-muted-foreground mb-3">
                      {match.compatibility.reason}
                    </p>

                    {match.interests && match.interests.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs text-muted-foreground mb-1">Interests:</p>
                        <div className="flex flex-wrap gap-1">
                          {match.interests.slice(0, 6).map((interest, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {interest}
                            </Badge>
                          ))}
                          {match.interests.length > 6 && (
                            <Badge variant="outline" className="text-xs">
                              +{match.interests.length - 6} more
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    {match.personality && Object.keys(match.personality).length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs text-muted-foreground mb-1">Personality:</p>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(match.personality).slice(0, 3).map(([key, value], idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {key}: {String(value)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
                      >
                        <Heart className="w-4 h-4 mr-1" />
                        Like
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleStartConversation(match.id)}
                      >
                        <MessageCircle className="w-4 h-4 mr-1" />
                        Message
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}