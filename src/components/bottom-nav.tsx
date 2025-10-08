import React from 'react';
import { Button } from './ui/button';
import { MessageCircle, Heart, User, Sparkles, Lightbulb } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  const navItems = [
    { id: 'suggestions', label: 'Discover', icon: Lightbulb },
    { id: 'likedyou', label: 'Liked You', icon: Heart },
    { id: 'chat', label: 'Sanjog AI', icon: Sparkles },
    { id: 'messages', label: 'Messages', icon: MessageCircle },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-50">
      <div className="max-w-md mx-auto grid grid-cols-5 gap-0">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center gap-1 py-2 px-1 h-auto rounded-none ${
                isActive 
                  ? 'text-pink-500 bg-pink-50' 
                  : 'text-gray-600 hover:text-pink-500 hover:bg-pink-50'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'text-pink-500' : ''}`} />
              <span className="text-xs">{item.label}</span>
              {isActive && (
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-12 h-0.5 bg-pink-500"></div>
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
}