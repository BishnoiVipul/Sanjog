import { useState, useEffect, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { Send, Bot, User, Sparkles, ArrowLeft, RotateCcw } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';

// Defines the shape of a single chat message
interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

// Defines the shape of the data from the personality API call
interface PersonalityData {
  personality?: { [key: string]: number };
  insights?: string[];
  aiAnalysisComplete?: boolean;
  conversationDepth?: number;
}

// Uses specific types for component props
interface ChatInterfaceProps {
  session: Session;
  chatHistory: ChatMessage[];
  onUpdateChatHistory: (history: ChatMessage[]) => void;
  onBack?: () => void;
}

export function ChatInterface({ session, chatHistory, onUpdateChatHistory, onBack }: ChatInterfaceProps) {
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Scroll to bottom when new messages are added
    const scrollToBottom = () => {
      const chatContainer = document.querySelector('[data-chat-container]');
      if (chatContainer) {
        chatContainer.scrollTop = chatContainer.scrollHeight;
      }
    };
    
    // Small delay to ensure content is rendered
    setTimeout(scrollToBottom, 100);
  }, [chatHistory]);

  // Auto-save chat history
  useEffect(() => {
    if (chatHistory.length === 0) return;
    
    const saveChat = async () => {
      try {
        await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/save-chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ chatHistory })
        });
      } catch (error) {
        console.error('Error saving chat:', error);
      }
    };

    // Debounce saves to avoid too many requests
    const timeoutId = setTimeout(saveChat, 2000);
    return () => clearTimeout(timeoutId);
  }, [chatHistory, session.access_token]);

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isLoading) return;

    setIsLoading(true);
    const userMessage = message;
    setMessage('');

    // Optimistically add user message
    const tempChatHistory = [...chatHistory, 
      { role: 'user', content: userMessage, timestamp: Date.now() } as ChatMessage
    ];
    onUpdateChatHistory(tempChatHistory);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

      let response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          message: userMessage,
          chatHistory
        })
      });

      // If unauthorized, try to refresh token and retry
      if (response.status === 401) {
        console.log('Chat request unauthorized, attempting token refresh...');
        
        try {
          const { getSupabaseClient } = await import('../utils/supabase/client');
          const supabase = getSupabaseClient();
          
          const { data: { session: newSession }, error: refreshError } = await supabase.auth.refreshSession();
          
          if (!refreshError && newSession) {
            console.log('Token refreshed, retrying chat request...');
            
            response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/chat`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${newSession.access_token}`
              },
              body: JSON.stringify({
                message: userMessage,
                chatHistory
              })
            });
          }
        } catch (refreshErr) {
          console.error('Token refresh failed:', refreshErr);
        }
      }

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'An unknown error occurred' }));
        throw new Error(errorData.error || `Server error: ${response.status}`);
      }

      const data = await response.json();
      onUpdateChatHistory(data.chatHistory);
    } catch (error) {
      console.error('Chat error:', error);
      
      let fallbackResponse = "I'm having trouble connecting right now, but let's keep chatting! Tell me about your ideal date.";
      if (error instanceof Error && error.name === 'AbortError') {
        fallbackResponse = "Sorry, the response took too long. Let me try a different approach - what's one thing you value most in a relationship?";
        console.log('Request timed out - showing fallback response');
      } else {
        console.log('Network error - showing fallback response');
      }
      
      const fallbackChatHistory = [...tempChatHistory,
        { role: 'assistant', content: fallbackResponse, timestamp: Date.now() } as ChatMessage
      ];
      onUpdateChatHistory(fallbackChatHistory);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleStarterQuestion = (question: string) => {
    setMessage(question);
  };

  const resetChat = async () => {
    if (!confirm('Reset conversation? This will clear all chat history.')) return;
    
    try {
      await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/reset-chat`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      
      onUpdateChatHistory([]);
    } catch (error) {
      console.error('Error resetting chat:', error);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-white">
      <div className="flex flex-col h-full p-4">
        {/* Chat Header */}
        <div className="flex items-center gap-3 mb-4 pb-4 border-b">
          {onBack && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="p-2"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <div className="w-10 h-10 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full flex items-center justify-center">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold">Sanjog AI Coach</h3>
            <p className="text-sm text-muted-foreground">
              Let's discover your perfect match preferences!
            </p>
            {chatHistory.length > 0 && chatHistory.length < 8 && (
              <div className="mt-2">
                <div className="flex items-center gap-2">
                  <div className="w-20 bg-gray-200 rounded-full h-1">
                    <div 
                      className="bg-gradient-to-r from-pink-500 to-purple-600 h-1 rounded-full transition-all"
                      style={{ width: `${Math.min((chatHistory.filter(m => m.role === 'user').length / 8) * 100, 100)}%` }}
                    ></div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {chatHistory.filter(m => m.role === 'user').length}/8 to unlock Discover
                  </span>
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                try {
                  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/personality`, {
                    headers: {
                      'Authorization': `Bearer ${session.access_token}`
                    }
                  });
                  const data = await response.json() as PersonalityData;
                  const topTraits = Object.entries(data.personality || {})
                    .sort(([, aValue], [, bValue]) => (bValue as number) - (aValue as number))
                    .slice(0, 3)
                    .map(([trait, score]) => `${trait}: ${Math.round(score as number)}%`)
                    .join('\n');
                  
                  alert(`Personality Analysis:\n\nTop Traits:\n${topTraits}\n\nInsights: ${data.insights?.slice(0, 2).join(', ') || 'Still analyzing...'}\n\nAnalysis Complete: ${data.aiAnalysisComplete ? 'Yes ✅' : 'No ❌'}\nConversation Depth: ${data.conversationDepth}/8`);
                } catch (error) {
                  if (error instanceof Error) {
                    alert(`Personality Check Failed: ${error.message}`);
                  }
                }
              }}
              className="p-2 text-muted-foreground hover:text-purple-500"
              title="View Personality Analysis"
            >
              🧠
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (!confirm('Force unlock Discover for testing?')) return;
                try {
                  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/force-unlock`, {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${session.access_token}`
                    }
                  });
                  const data = await response.json();
                  alert(data.success ? '✅ Discover Unlocked!' : `❌ ${data.error}`);
                } catch (error) {
                  if (error instanceof Error) {
                    alert(`❌ Failed: ${error.message}`);
                  }
                }
              }}
              className="p-2 text-muted-foreground hover:text-green-500"
              title="Force Unlock Discover (Testing)"
            >
              🔓
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetChat}
              className="p-2 text-muted-foreground hover:text-red-500"
              title="Reset conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Sparkles className="w-5 h-5 text-purple-500" />
          </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 mb-4 overflow-y-auto" data-chat-container>
          <div className="space-y-4 p-2">
            {chatHistory.length === 0 && (
              <div className="text-center py-8">
                <Bot className="w-12 h-12 text-purple-400 mx-auto mb-4" />
                <h4 className="font-medium mb-2">Meet Cupid, Your AI Dating Coach!</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  I'll help you discover your personality and find amazing matches. 
                  Just start the conversation by saying hello!
                </p>
                <div className="bg-gradient-to-r from-pink-50 to-purple-50 rounded-lg p-4 mb-4">
                  <p className="text-sm text-muted-foreground">
                    💡 I'll ask engaging questions to understand your personality and unlock personalized matches for you!
                  </p>
                </div>
                <Button
                  onClick={() => setMessage("Hello!")}
                  className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
                >
                  Start Chatting
                </Button>
              </div>
            )}

            {chatHistory.map((msg, index) => (
              <div
                key={index}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}
                
                <div
                  className={`max-w-[80%] rounded-lg p-3 ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white'
                      : 'bg-muted'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  <span className="text-xs opacity-70 mt-1 block">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full flex items-center justify-center">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="bg-muted rounded-lg p-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200"></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Message Input */}
        <form onSubmit={sendMessage} className="flex gap-2">
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your thoughts about relationships, preferences, or ask for advice..."
            disabled={isLoading}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={isLoading || !message.trim()}
            className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}