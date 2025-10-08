import { useState, useEffect, ChangeEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Badge } from './ui/badge';
import { Conversation } from './conversation';
import { MessageCircle, Search, Heart, Shield } from 'lucide-react';
import { projectId } from '../utils/supabase/info';
import E2EEncryption from '../utils/encryption';

// --- FIX 1: Define the shape of your data objects ---
interface Participant {
  id: string;
  name: string;
  // add other profile properties if available, e.g., avatarUrl
}

interface LastMessage {
  content: string;
  timestamp: string | number;
  encryptedData?: any;
  iv?: any;
}

interface Conversation {
  id: string;
  otherParticipant: Participant;
  lastMessage: LastMessage | null;
  lastMessageTime: string | number;
  unreadCount: number;
  isMatch: boolean;
  matchedAt?: string | number;
  created_at?: string | number; // For sorting conversations without matches
}

// --- FIX 2: Use specific types for props ---
interface MessagesScreenProps {
  session: Session;
  onNavigateToDiscover?: () => void;
}

export function MessagesScreen({ session, onNavigateToDiscover }: MessagesScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  // --- FIX 3: Add the correct type to your useState hooks ---
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeConversation, setActiveConversation] = useState<string | null>(null);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    setLoading(true);
    try {
      // First load all matches
      const matchesResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/user-matches`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });

      let allConversations: Conversation[] = [];

      if (matchesResponse.ok) {
        const matchData: { matches: { matchId: string, profile: Participant, matchedAt: string }[] } = await matchesResponse.json();
        // Convert matches to conversation format
        allConversations = matchData.matches.map(match => ({
          id: match.matchId,
          otherParticipant: match.profile,
          lastMessage: null,
          lastMessageTime: match.matchedAt,
          unreadCount: 0,
          isMatch: true,
          matchedAt: match.matchedAt
        }));
      }

      // Then load existing conversations with messages
      const convosResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/conversations`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });

      if (convosResponse.ok) {
        const data: { conversations?: Conversation[] } = await convosResponse.json();
        const existingConversations = data.conversations || [];
        
        const conversationsWithDecrypted = await Promise.all(
          existingConversations.map(async (conv: Conversation) => {
            if (conv.lastMessage) {
              try {
                const privateKey = localStorage.getItem(`privateKey_${session.user.id}`);
                if (privateKey && conv.lastMessage.encryptedData) {
                  const decryptedContent = await E2EEncryption.decryptMessage(
                    conv.lastMessage.encryptedData,
                    conv.lastMessage.iv,
                    privateKey
                  );
                  conv.lastMessage.content = decryptedContent;
                }
              } catch (error) {
                console.error('Failed to decrypt last message:', error);
                conv.lastMessage.content = '[Encrypted message]';
              }
            }
            return conv;
          })
        );
        
        const conversationMap = new Map<string, Conversation>();
        
        allConversations.forEach(conv => {
          conversationMap.set(conv.id, conv);
        });
        
        conversationsWithDecrypted.forEach(conv => {
          const existingConv = conversationMap.get(conv.id);
          conversationMap.set(conv.id, {
            ...(existingConv || {}),
            ...conv,
            isMatch: true
          });
        });
        
        const sortedConversations = Array.from(conversationMap.values()).sort((a, b) => {
          const timeA = new Date(a.lastMessageTime || a.matchedAt || a.created_at || 0).getTime();
          const timeB = new Date(b.lastMessageTime || b.matchedAt || b.created_at || 0).getTime();
          return timeB - timeA;
        });
        
        setConversations(sortedConversations);
      } else {
        setConversations(allConversations);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };
  
  // --- FIX 4: Add type to function parameter ---
  const getTimeAgo = (timestamp: string | number | Date) => {
    const now = new Date();
    const messageTime = new Date(timestamp);
    const diffInMs = now.getTime() - messageTime.getTime();
    const diffInMins = Math.floor(diffInMs / 60000);
    const diffInHours = Math.floor(diffInMs / 3600000);
    const diffInDays = Math.floor(diffInMs / 86400000);

    if (diffInMins < 1) return 'now';
    if (diffInMins < 60) return `${diffInMins}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    return `${diffInDays}d ago`;
  };

  const filteredConversations = conversations.filter(conv =>
    conv.otherParticipant?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (activeConversation) {
    return (
      <div className="h-[calc(100vh-140px)]">
        <Conversation
          session={session}
          conversationId={activeConversation}
          onBack={() => setActiveConversation(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20 max-h-[calc(100vh-140px)] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Messages</h2>
          <Badge variant="secondary">{conversations.length} chats</Badge>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      <Card className="bg-green-50 border-green-200">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-green-700">
            <Shield className="w-4 h-4" />
            <span className="text-sm font-medium">All messages are end-to-end encrypted</span>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                      <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredConversations.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <MessageCircle className="w-12 h-12 text-purple-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">
                {searchQuery ? 'No conversations found' : 'No messages yet!'}
              </h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery 
                  ? 'Try searching for a different name.'
                  : 'Start liking profiles to get matches and begin conversations!'
                }
              </p>
              {!searchQuery && (
                <Button variant="outline" onClick={onNavigateToDiscover}>
                  <Heart className="w-4 h-4 mr-2" />
                  Discover People
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          filteredConversations.map((conversation) => (
            <Card 
              key={conversation.id} 
              className="cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => setActiveConversation(conversation.id)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar className="w-12 h-12">
                      <AvatarFallback className="bg-gradient-to-br from-pink-100 to-purple-100">
                        {conversation.otherParticipant?.name?.charAt(0) || '?'}
                      </AvatarFallback>
                    </Avatar>
                    {conversation.lastMessage && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                        <Shield className="w-2 h-2 text-white" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="font-medium truncate">{conversation.otherParticipant?.name || 'Unknown'}</h4>
                      <span className="text-xs text-muted-foreground">
                        {conversation.lastMessage ? getTimeAgo(conversation.lastMessage.timestamp) : ''}
                      </span>
                    </div>
                    <p className="text-sm truncate text-muted-foreground">
                      {conversation.lastMessage?.content || 
                        (conversation.isMatch && !conversation.lastMessage ? 
                          '🎉 It\'s a Match! Say hello!' : 'Start a conversation...'
                        )
                      }
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      {conversation.isMatch && !conversation.lastMessage && (
                        <Badge className="bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs px-2 py-0.5">
                          New Match
                        </Badge>
                      )}
                      <div className="flex items-center gap-1">
                        <Heart className="w-3 h-3 text-pink-400" />
                        <span className="text-xs text-muted-foreground">
                          Matched {getTimeAgo(conversation.matchedAt || conversation.created_at || new Date())}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}