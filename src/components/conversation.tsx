import { useState, useEffect, useRef, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader } from './ui/card';
import { Avatar, AvatarFallback } from './ui/avatar';
import { ArrowLeft, Send, Shield, Loader2 } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import E2EEncryption from '../utils/encryption';
import { projectId } from '../utils/supabase/info';

// --- FIX 1: Define the shape of your data objects ---
interface Message {
  id: string;
  senderId: string;
  content: string;
  timestamp: number;
  encryptedData?: any; // Define properties that might exist
  iv?: any;
}

interface Participant {
  id: string;
  name: string;
  publicKey?: string;
}

// --- FIX 2: Use specific types for component props ---
interface ConversationProps {
  session: Session;
  conversationId: string;
  onBack: () => void;
}

export function Conversation({ session, conversationId, onBack }: ConversationProps) {
  // --- FIX 3: Add types to your state hooks ---
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [otherParticipant, setOtherParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [userKeys, setUserKeys] = useState({ publicKey: '', privateKey: '' });
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    initializeEncryption();
    loadConversation();
  }, [conversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const initializeEncryption = async () => {
    try {
      const storedPrivateKey = localStorage.getItem(`privateKey_${session.user.id}`);
      const storedPublicKey = localStorage.getItem(`publicKey_${session.user.id}`);
      
      if (storedPrivateKey && storedPublicKey) {
        setUserKeys({ privateKey: storedPrivateKey, publicKey: storedPublicKey });
      } else {
        const keys = await E2EEncryption.initializeKeys();
        setUserKeys(keys);
        
        localStorage.setItem(`privateKey_${session.user.id}`, keys.privateKey);
        localStorage.setItem(`publicKey_${session.user.id}`, keys.publicKey);
        
        await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/set-public-key`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ publicKey: keys.publicKey })
        });
      }
    } catch (error) {
      console.error('Encryption initialization error:', error);
    }
  };

  const loadConversation = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/conversation/${conversationId}`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (response.ok) {
        // --- FIX 4: Add a type for the API response data ---
        const data: { otherParticipant: Participant; messages: Message[] } = await response.json();
        setOtherParticipant(data.otherParticipant);
        
        if (data.otherParticipant?.id?.startsWith('sample')) {
          const plainMessages = data.messages.map((msg: Message) => ({
            ...msg,
            content: msg.content || msg.encryptedData || '[Demo message]'
          }));
          setMessages(plainMessages);
        } else {
          const decryptedMessages = await Promise.all(
            data.messages.map(async (msg: Message) => {
              try {
                const decryptedContent = await E2EEncryption.decryptMessage(
                  msg.encryptedData,
                  msg.iv,
                  userKeys.privateKey
                );
                return { ...msg, content: decryptedContent };
              } catch (error) {
                console.error('Message decryption failed:', error);
                return { ...msg, content: '[Message could not be decrypted]' };
              }
            })
          );
          setMessages(decryptedMessages);
        }
      } else if (response.status === 404) {
        console.log('Conversation not found, starting fresh');
        setMessages([]);
      }
    } catch (error) {
      console.error('Error loading conversation:', error);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    setSending(true);
    
    try {
      const isSampleProfile = otherParticipant?.id?.startsWith('sample');
      
      if (isSampleProfile) {
        const userMessage: Message = {
          id: `msg_${Date.now()}`,
          senderId: session.user.id,
          content: newMessage.trim(),
          timestamp: Date.now()
        };
        
        setMessages(prev => [...prev, userMessage]);
        setNewMessage('');
        
        setTimeout(() => {
          const replies = [
            "Hey! Thanks for messaging me! 😊",
            "This is just a demo conversation with a sample profile! 🤖",
            "I love that you're trying out the messaging feature! ❤️",
            "In the real app, you'd be chatting with real people! 🌟",
            "Hope you're enjoying the Sanjog experience! 💕"
          ];
          
          const randomReply = replies[Math.floor(Math.random() * replies.length)];
          const botReply: Message = {
            id: `reply_${Date.now()}`,
            senderId: otherParticipant?.id || 'unknown',
            content: randomReply,
            timestamp: Date.now()
          };
          
          setMessages(prev => [...prev, botReply]);
        }, 1500);
        
        setSending(false);
        return;
      }

      if (!otherParticipant?.publicKey) {
        alert('Unable to send message - encryption keys not available');
        setSending(false);
        return;
      }

      const { encryptedData, iv } = await E2EEncryption.encryptMessage(
        newMessage.trim(),
        otherParticipant.publicKey
      );

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/send-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          recipientId: otherParticipant.id,
          encryptedData,
          iv
        })
      });

      if (response.ok) {
        const tempMessage: Message = {
          id: `temp_${Date.now()}`,
          senderId: session.user.id,
          content: newMessage.trim(),
          timestamp: Date.now()
        };
        
        setMessages(prev => [...prev, tempMessage]);
        setNewMessage('');
        
        setTimeout(loadConversation, 500);
      } else {
        throw new Error('Failed to send message');
      }
    } catch (error) {
      console.error('Send message error:', error);
      alert('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-pink-500" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <CardHeader className="flex flex-row items-center gap-3 py-4 border-b">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        
        <Avatar className="w-10 h-10">
          <AvatarFallback className="bg-gradient-to-br from-pink-100 to-purple-100">
            {otherParticipant?.name?.charAt(0) || '?'}
          </AvatarFallback>
        </Avatar>
        
        <div className="flex-1">
          <h3 className="font-semibold">{otherParticipant?.name || 'Unknown'}</h3>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Shield className="w-3 h-3 text-green-500" />
            {otherParticipant?.id?.startsWith('sample') ? 'Demo conversation' : 'End-to-end encrypted'}
          </div>
        </div>
      </CardHeader>

      {/* Messages */}
      <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <h4 className="font-medium mb-2">Start your conversation!</h4>
            <p className="text-sm text-muted-foreground">
              {otherParticipant?.id?.startsWith('sample') 
                ? 'This is a demo conversation with a sample profile.'
                : 'Your messages are end-to-end encrypted for privacy.'
              }
            </p>
          </div>
        ) : (
          messages.map((message: Message) => {
            const isOwnMessage = message.senderId === session.user.id;
            
            return (
              <div
                key={message.id}
                className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl p-3 ${
                    isOwnMessage
                      ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white'
                      : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <p className={`text-xs mt-1 ${isOwnMessage ? 'text-pink-100' : 'text-gray-500'}`}>
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </CardContent>

      {/* Message Input */}
      <div className="p-4 border-t">
        <form onSubmit={sendMessage} className="flex gap-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder={otherParticipant?.id?.startsWith('sample') ? "Try messaging this demo profile..." : "Type a message..."}
            disabled={sending}
            className="flex-1"
          />
          <Button
            type="submit"
            disabled={sending || !newMessage.trim()}
            className="bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </form>
        
        {!otherParticipant?.id?.startsWith('sample') && !otherParticipant?.publicKey && (
          <p className="text-xs text-muted-foreground mt-2">
            Waiting for encryption keys to be set up...
          </p>
        )}
        
        {otherParticipant?.id?.startsWith('sample') && (
          <p className="text-xs text-muted-foreground mt-2">
            💡 This is a demo conversation - sample profile will auto-reply!
          </p>
        )}
      </div>
    </div>
  );
}