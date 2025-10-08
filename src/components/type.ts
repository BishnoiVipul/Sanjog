// src/types.ts

import type { Session } from '@supabase/supabase-js';

// The single, master User Profile interface for the entire app
export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  // This is the true shape of photos in your main state
  photos: { url: string; path: string }[]; 
  profileComplete: boolean;
  created_at?: string;
  isOffline?: boolean;
  hasError?: boolean;
  serverError?: boolean;
  errorMessage?: string;
  age?: number;
  gender?: string;
  interests?: string[];
}

// All other types remain the same
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

interface Compatibility {
  score: number;
  reason: string;
}

interface Personality {
  [key: string]: string | number;
}

export interface Match {
  id: string;
  name: string;
  age: number;
  gender: string;
  bio: string;
  interests: string[];
  photoUrls: string[];
  compatibility: Compatibility;
  personality: Personality;
}