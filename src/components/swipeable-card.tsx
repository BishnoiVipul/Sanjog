import { useState, useRef, useEffect, MouseEvent } from 'react';
import { motion, useMotionValue, useTransform, PanInfo, MotionValue } from 'motion/react';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Heart, X, Star, Info, MapPin } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { projectId } from '../utils/supabase/info';
import { formatDistance } from '../utils/location';

// --- FIX 1: Create a detailed interface for the profile prop ---
interface Compatibility {
  score: number;
  reason: string;
}

interface Profile {
  id: string;
  name: string;
  age: number;
  bio: string;
  interests: string[];
  photoUrls: string[];
  compatibility: Compatibility;
  distance?: number | null;
}

// --- FIX 2: Use the specific Profile type for props ---
interface SwipeableCardProps {
  profile: Profile;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onTapCard: () => void;
  isTop: boolean;
}

// --- FIX 3: Create a motion-enabled version of the Card component ---
const MotionCard = motion(Card);

export function SwipeableCard({ profile, onSwipeLeft, onSwipeRight, onTapCard, isTop }: SwipeableCardProps) {
  const [exitX, setExitX] = useState(0);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  
  const x = useMotionValue(0);
  const scale = useTransform(x, [-150, 0, 150], [0.5, 1, 0.5]);
  const rotate = useTransform(x, [-150, 0, 150], [-30, 0, 30], { clamp: false });
  
  const cardBg: MotionValue<string> = useTransform(
    x,
    [-150, 0, 150],
    ["rgba(239, 68, 68, 0.1)", "rgba(255, 255, 255, 1)", "rgba(34, 197, 94, 0.1)"]
  );

  const leftIndicatorOpacity = useTransform(x, [-150, -50, 0], [1, 0.5, 0]);
  const rightIndicatorOpacity = useTransform(x, [0, 50, 150], [0, 0.5, 1]);

  useEffect(() => {
    setCurrentPhotoIndex(0);
  }, [profile]);

  const nextPhoto = () => {
    if (profile.photoUrls.length > 1) {
      setCurrentPhotoIndex((prev) => (prev + 1) % profile.photoUrls.length);
    }
  };

  const prevPhoto = () => {
    if (profile.photoUrls.length > 1) {
      setCurrentPhotoIndex((prev) => (prev - 1 + profile.photoUrls.length) % profile.photoUrls.length);
    }
  };

  // Updated 'handleDragEnd' to use a more generic event type
  const handleDragEnd = (event: any, info: PanInfo) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;

    if (offset > 100 || velocity > 500) {
      setExitX(1000);
      onSwipeRight();
    } else if (offset < -100 || velocity < -500) {
      setExitX(-1000);
      onSwipeLeft();
    }
  };

  const cardVariants = {
    enter: { scale: 0.9, y: 50, opacity: 0, rotate: 0 },
    center: { scale: isTop ? 1 : 0.95, y: isTop ? 0 : 10, opacity: isTop ? 1 : 0.8, rotate: 0, zIndex: isTop ? 2 : 1 },
    exit: { x: exitX, opacity: 0, scale: 0.5, transition: { duration: 0.2 } },
  };

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return 'bg-green-500';
    if (score >= 80) return 'bg-blue-500';
    if (score >= 70) return 'bg-yellow-500';
    if (score >= 60) return 'bg-orange-500';
    return 'bg-red-500';
  };

  return (
    <motion.div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      variants={cardVariants}
      initial="enter"
      animate="center"
      exit="exit"
      style={{ x, rotate, scale }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={handleDragEnd}
      whileTap={{ scale: 0.98 }}
    >
      <MotionCard 
        className="w-full h-[600px] overflow-hidden shadow-2xl border-0 relative"
        style={{ backgroundColor: cardBg }}
        onClick={isTop ? onTapCard : undefined}
      >
        <div className="relative h-full bg-gradient-to-b from-transparent via-transparent to-black/70">
          {profile.photoUrls.length > 0 ? (
            <>
              <div className="relative w-full h-full">
                <ImageWithFallback
                  src={profile.photoUrls[currentPhotoIndex]}
                  alt={`${profile.name} photo ${currentPhotoIndex + 1}`}
                  className="w-full h-full object-cover"
                />
                
                {profile.photoUrls.length > 1 && (
                  <>
                    <button
                      onClick={(e: MouseEvent) => {
                        e.stopPropagation();
                        prevPhoto();
                      }}
                      className="absolute left-0 top-0 w-1/3 h-full z-10"
                      aria-label="Previous photo"
                    />
                    <button
                      onClick={(e: MouseEvent) => {
                        e.stopPropagation();
                        nextPhoto();
                      }}
                      className="absolute right-0 top-0 w-1/3 h-full z-10"
                      aria-label="Next photo"
                    />
                  </>
                )}
              </div>
              
              <div className="absolute top-4 left-4 right-4 flex gap-1">
                {profile.photoUrls.map((_, idx: number) => (
                  <div 
                    key={idx} 
                    className={`flex-1 h-1 rounded-full transition-all duration-300 ${
                      idx === currentPhotoIndex ? 'bg-white' : 'bg-white/30'
                    }`} 
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-pink-200 via-purple-200 to-blue-200 flex items-center justify-center relative">
              <Avatar className="w-48 h-48 border-4 border-white/20">
                <AvatarFallback className="text-6xl bg-white/10 backdrop-blur-sm">
                  {profile.name?.charAt(0) || '?'}
                </AvatarFallback>
              </Avatar>
              <div className="absolute top-4 left-4 right-4 flex gap-1">
                <div className="flex-1 h-1 rounded-full bg-white/30" />
              </div>
            </div>
          )}

          <div className="absolute top-4 right-4">
            <Badge 
              className={`${getCompatibilityColor(profile.compatibility?.score || 75)} text-white border-0 shadow-lg`}
            >
              {profile.compatibility?.score || 75}% Match
            </Badge>
          </div>

          <div className="absolute top-16 right-4">
            <Badge variant="secondary" className="bg-white/20 text-white border-0 backdrop-blur-sm">
              {profile.age}
            </Badge>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-3xl font-bold">{profile.name}</h2>
                {profile.distance !== null && profile.distance !== undefined && (
                  <div className="flex items-center gap-1 text-white/80">
                    <MapPin className="w-4 h-4" />
                    <span className="text-sm">{formatDistance(profile.distance)}</span>
                  </div>
                )}
              </div>
              
              {profile.interests && profile.interests.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {profile.interests.slice(0, 3).map((interest: string, idx: number) => (
                    <Badge 
                      key={idx} 
                      variant="secondary" 
                      className="bg-white/20 text-white border-0 backdrop-blur-sm text-xs"
                    >
                      {interest}
                    </Badge>
                  ))}
                  {profile.interests.length > 3 && (
                    <Badge 
                      variant="secondary" 
                      className="bg-white/20 text-white border-0 backdrop-blur-sm text-xs"
                    >
                      +{profile.interests.length - 3}
                    </Badge>
                  )}
                </div>
              )}

              {isTop && (
                <div className="flex items-center gap-2 text-white/60 text-sm">
                  <Info className="w-4 h-4" />
                  <span>Tap to see more</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {isTop && (
          <>
            <motion.div
              className="absolute top-1/2 left-8 transform -translate-y-1/2 bg-red-500 text-white p-4 rounded-full opacity-0"
              style={{ opacity: leftIndicatorOpacity }}
            >
              <X className="w-8 h-8" />
            </motion.div>
            
            <motion.div
              className="absolute top-1/2 right-8 transform -translate-y-1/2 bg-green-500 text-white p-4 rounded-full opacity-0"
              style={{ opacity: rightIndicatorOpacity }}
            >
              <Heart className="w-8 h-8" />
            </motion.div>
          </>
        )}
      </MotionCard>
    </motion.div>
  );
}
