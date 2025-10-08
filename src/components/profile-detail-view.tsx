import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback } from './ui/avatar';
import { 
  ArrowLeft, 
  Heart, 
  X, 
  Star, 
  MapPin, 
  MessageCircle, 
  Calendar,
  Briefcase,
  GraduationCap,
  Music,
  Camera,
  Coffee
} from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { projectId } from '../utils/supabase/info';

interface ProfileDetailViewProps {
  profile: any;
  onBack: () => void;
  onLike: () => void;
  onPass: () => void;
  onMessage: () => void;
}

export function ProfileDetailView({ profile, onBack, onLike, onPass, onMessage }: ProfileDetailViewProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [photosLoading, setPhotosLoading] = useState(true);

  // Load photos for profile detail view
  useEffect(() => {
    const loadPhotos = async () => {
      setPhotosLoading(true);
      
      // If profile already has photoUrls (sample profiles), use them directly
      if (profile?.photoUrls && profile.photoUrls.length > 0) {
        setPhotoUrls(profile.photoUrls);
        setPhotosLoading(false);
        return;
      }
      
      // If profile has photos (uploaded files), load them from server
      if (profile?.photos && profile.photos.length > 0) {
        const urls: string[] = [];
        
        for (const photo of profile.photos) {
          try {
            const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${photo}`);
            
            if (response.ok) {
              const contentType = response.headers.get('content-type');
              if (contentType && contentType.includes('application/json')) {
                try {
                  const data = await response.json();
                  if (data.url) {
                    urls.push(data.url);
                  }
                } catch (jsonError) {
                  console.error(`JSON parse error for ${photo}:`, jsonError);
                }
              } else {
                console.error(`Non-JSON response for ${photo}`);
              }
            }
          } catch (error) {
            console.error(`Error loading photo ${photo}:`, error);
          }
        }
        
        setPhotoUrls(urls);
      } else {
        setPhotoUrls([]);
      }
      
      setPhotosLoading(false);
    };

    if (profile) {
      loadPhotos();
    }
  }, [profile?.photos, profile?.photoUrls]);
  
  // Enhanced profile data with multiple slides
  const profileSlides = [
    {
      type: 'main',
      title: profile.name,
      subtitle: `${profile.age} • 2 km away`,
      content: profile.compatibility?.reason || "Discover what makes us compatible",
      bgColor: 'from-pink-400 via-purple-500 to-blue-500'
    },
    {
      type: 'interests',
      title: 'My Interests',
      subtitle: 'What I love doing',
      content: profile.interests || ['Travel', 'Photography', 'Music'],
      bgColor: 'from-green-400 via-teal-500 to-blue-500',
      icon: <Music className="w-8 h-8" />
    },
    {
      type: 'personality',
      title: 'Personality',
      subtitle: 'Get to know me',
      content: profile.personality || { outgoing: 'high', creative: 'medium', adventurous: 'high' },
      bgColor: 'from-orange-400 via-red-500 to-pink-500',
      icon: <Star className="w-8 h-8" />
    },
    {
      type: 'lifestyle',
      title: 'Lifestyle',
      subtitle: 'How I live life',
      content: {
        work: 'Creative Professional',
        education: 'University Graduate',
        hobbies: 'Photography, Travel, Cooking',
        looking_for: 'Something serious'
      },
      bgColor: 'from-purple-400 via-indigo-500 to-blue-500',
      icon: <Coffee className="w-8 h-8" />
    }
  ];

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % profileSlides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + profileSlides.length) % profileSlides.length);
  };

  const handleSwipeEnd = (event: any, info: any) => {
    if (info.offset.x > 50) {
      prevSlide();
    } else if (info.offset.x < -50) {
      nextSlide();
    }
  };

  const renderSlideContent = (slide: any) => {
    switch (slide.type) {
      case 'main':
        return (
          <div className="text-center space-y-6">
            {/* Profile Photo */}
            <div className="relative w-32 h-32 mx-auto">
              {photosLoading ? (
                <div className="w-32 h-32 bg-white/20 rounded-full flex items-center justify-center border-4 border-white/30">
                  <div className="w-8 h-8 border-2 border-white/50 border-t-white rounded-full animate-spin"></div>
                </div>
              ) : photoUrls.length > 0 ? (
                <ImageWithFallback
                  src={photoUrls[0]}
                  alt={`${profile.name} photo`}
                  className="w-32 h-32 rounded-full object-cover border-4 border-white/30"
                />
              ) : (
                <Avatar className="w-32 h-32 border-4 border-white/30">
                  <AvatarFallback className="text-4xl bg-white/10 backdrop-blur-sm">
                    {profile.name?.charAt(0) || '?'}
                  </AvatarFallback>
                </Avatar>
              )}
            </div>
            <div>
              <h1 className="text-4xl font-bold mb-2">{slide.title}</h1>
              <p className="text-xl text-white/80 mb-4">{slide.subtitle}</p>
              <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4">
                <p className="text-white/90">{slide.content}</p>
              </div>
            </div>
          </div>
        );
      
      case 'interests':
        return (
          <div className="text-center space-y-6">
            <div className="flex justify-center">
              {slide.icon}
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-2">{slide.title}</h2>
              <p className="text-lg text-white/80 mb-6">{slide.subtitle}</p>
              <div className="grid grid-cols-2 gap-3">
                {(Array.isArray(slide.content) ? slide.content : []).map((interest: string, idx: number) => (
                  <Badge 
                    key={idx} 
                    className="bg-white/20 text-white border-0 backdrop-blur-sm py-2 px-4 text-sm hover:bg-white/30 transition-colors"
                  >
                    {interest}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        );
      
      case 'personality':
        return (
          <div className="text-center space-y-6">
            <div className="flex justify-center">
              {slide.icon}
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-2">{slide.title}</h2>
              <p className="text-lg text-white/80 mb-6">{slide.subtitle}</p>
              <div className="space-y-4">
                {Object.entries(slide.content || {}).map(([trait, level], idx) => (
                  <div key={idx} className="bg-white/20 backdrop-blur-sm rounded-lg p-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="capitalize font-medium">{trait.replace('_', ' ')}</span>
                      <Badge className="bg-white/30 text-white border-0 capitalize">
                        {String(level)}
                      </Badge>
                    </div>
                    <div className="w-full bg-white/20 rounded-full h-2">
                      <div 
                        className="progress-bar"
                        style={{ 
                          width: `${level === 'high' ? 85 : level === 'medium' ? 60 : 35}%` 
                        }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      
      case 'lifestyle':
        return (
          <div className="text-center space-y-6">
            <div className="flex justify-center">
              {slide.icon}
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-2">{slide.title}</h2>
              <p className="text-lg text-white/80 mb-6">{slide.subtitle}</p>
              <div className="space-y-4">
                <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4 flex items-center gap-3">
                  <Briefcase className="w-5 h-5" />
                  <span>{slide.content.work}</span>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4 flex items-center gap-3">
                  <GraduationCap className="w-5 h-5" />
                  <span>{slide.content.education}</span>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4 flex items-center gap-3">
                  <Camera className="w-5 h-5" />
                  <span>{slide.content.hobbies}</span>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4 flex items-center gap-3">
                  <Heart className="w-5 h-5" />
                  <span>Looking for: {slide.content.looking_for}</span>
                </div>
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  const currentSlideData = profileSlides[currentSlide];

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/50 to-transparent">
        <div className="flex items-center justify-between">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={onBack}
            className="text-white hover:bg-white/20"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          
          {/* Slide indicators */}
          <div className="flex gap-2">
            {profileSlides.map((_, idx) => (
              <div 
                key={idx} 
                className={`w-8 h-1 rounded-full transition-all ${
                  idx === currentSlide ? 'bg-white' : 'bg-white/30'
                }`} 
              />
            ))}
          </div>
          
          <div className="flex items-center gap-2">
            <Badge className="bg-green-500 text-white border-0">
              {profile.compatibility?.score || 75}% Match
            </Badge>
          </div>
        </div>
      </div>

      {/* Slide Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentSlide}
          className={`h-full bg-gradient-to-br ${currentSlideData.bgColor} flex items-center justify-center p-8`}
          initial={{ opacity: 0, x: 100 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -100 }}
          transition={{ duration: 0.3 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          onDragEnd={handleSwipeEnd}
          whileDrag={{ scale: 0.95 }}
        >
          <div className="w-full max-w-md text-white">
            {renderSlideContent(currentSlideData)}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation hints */}
      <div className="absolute bottom-24 left-1/2 transform -translate-x-1/2 text-white/60 text-sm text-center">
        <p>← Swipe to explore →</p>
      </div>

      {/* Action Buttons */}
      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex justify-center items-center gap-6">
          <Button
            size="lg"
            variant="outline"
            onClick={onPass}
            className="w-16 h-16 rounded-full border-2 border-white/30 bg-white/10 hover:bg-red-500/20 hover:border-red-400 backdrop-blur-sm"
          >
            <X className="w-8 h-8 text-white" />
          </Button>

          <Button
            size="lg"
            onClick={onMessage}
            className="w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600"
          >
            <MessageCircle className="w-6 h-6 text-white" />
          </Button>

          <Button
            size="lg"
            onClick={onLike}
            className="w-16 h-16 rounded-full bg-gradient-to-r from-pink-500 to-red-500 hover:from-pink-600 hover:to-red-600"
          >
            <Heart className="w-8 h-8 text-white" />
          </Button>
        </div>
        
        <div className="text-center mt-4 space-y-1">
          <p className="text-white/80 text-sm">Tap ✕ to pass • 💬 to message • ❤️ to like</p>
          <p className="text-white/60 text-xs">Swipe left/right to see more about {profile.name}</p>
        </div>
      </div>
    </div>
  );
}