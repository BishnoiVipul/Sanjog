import { useState, FormEvent, ChangeEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardHeader, CardContent } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Checkbox } from './ui/checkbox';
import { PhotoUpload } from './photo-upload';
import { LocationPermission } from './location-permission';
import { SanjogLogo } from './sanjog-logo';
import { ArrowLeft } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { type UserLocation } from '../utils/location';
import type { UserProfile } from './type'; // Import the shared UserProfile type

// --- FIX: Define the shape of your form data ---
interface FormData {
  email: string;
  password: string;
  name: string;
  age: string;
  gender: string;
  height: string;
  location: string;
  interestedInGender: string;
  personalityPreference: 'similar' | 'opposite' | 'balanced';
  interests: string[];
}

interface AuthScreenProps {
  supabase: SupabaseClient;
}

export function AuthScreen({ supabase }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [showLocationPermission, setShowLocationPermission] = useState(false);
  const [tempSession, setTempSession] = useState<Session | null>(null);
  const [tempProfile, setTempProfile] = useState<UserProfile | null>(null);
  const [formData, setFormData] = useState<FormData>({
    email: '', password: '', name: '', age: '', gender: '', height: '',
    location: '', interestedInGender: '', personalityPreference: 'similar', interests: []
  });

  const interests = [
    'Travel', 'Fitness', 'Music', 'Movies', 'Books', 'Cooking', 'Art', 'Sports',
    'Gaming', 'Photography', 'Dancing', 'Hiking', 'Technology', 'Fashion'
  ];

  const handleInterestToggle = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);

    console.log('Attempting sign in for:', formData.email);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      console.log('Sign in response:', { data, error });

      if (error) {
        console.error('Sign in error details:', error);
        alert(`Sign in error: ${error.message}`);
      } else if (data?.user) {
        console.log('Sign in successful for user:', data.user.id);
      } else {
        console.error('Sign in succeeded but no user data received');
        alert('Sign in succeeded but something went wrong. Please try again.');
      }
    } catch (error) {
      console.error('Sign in exception:', error);
      if (error instanceof Error) {
        alert('An error occurred during sign in: ' + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${publicAnonKey}`
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Signup failed');
      }

      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        alert(`Sign in after signup error: ${error.message}`);
        return;
      }
      if (!authData.session || !authData.user) {
        throw new Error("Sign in failed to return session or user.");
      }

      setTempSession(authData.session);
      setTempProfile({
        id: authData.user.id,
        name: formData.name,
        email: formData.email,
        photos: [],
        profileComplete: false
      });
      setShowPhotoUpload(true);
    } catch (error) {
      console.error('Sign up error:', error);
      if (error instanceof Error) {
        alert(`Sign up error: ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUploadComplete = () => {
    setShowPhotoUpload(false);
    setShowLocationPermission(true);
  };

  const handleLocationUpdate = async (location: UserLocation | null) => {
    if (tempSession && tempProfile) {
      try {
        const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/update-profile`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${tempSession.access_token}`
          },
          body: JSON.stringify({
            location: location ? { ...location, lastUpdated: new Date().toISOString() } : null
          })
        });

        if (!response.ok) {
          console.warn('Failed to update location in profile');
        }
      } catch (error) {
        console.warn('Location update error:', error);
      }
    }
    
    setShowLocationPermission(false);
  };

  const handleBackToSignup = () => {
    setShowPhotoUpload(false);
    setShowLocationPermission(false);
    setTempSession(null);
    setTempProfile(null);
  };

  if (showLocationPermission && tempSession && tempProfile) {
    return (
      <div className="min-h-screen p-2 sm:p-4 bg-gradient-to-br from-pink-50 to-purple-50">
        <div className="max-w-md mx-auto pt-20">
          <div className="text-center mb-8">
            <h1 className="text-2xl bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent mb-2">
              One Last Step, {tempProfile.name}!
            </h1>
            <p className="text-muted-foreground">
              Enable location to find amazing matches near you
            </p>
          </div>
          
          <LocationPermission
            onLocationUpdate={handleLocationUpdate}
            showSkipOption={true}
          />
        </div>
      </div>
    );
  }

  if (showPhotoUpload && tempSession && tempProfile) {
    return (
      <div className="min-h-screen p-2 sm:p-4 bg-gradient-to-br from-pink-50 to-purple-50">
        <div className="max-w-2xl mx-auto">
          <div className="mb-6">
            <Button 
              variant="ghost" 
              onClick={handleBackToSignup}
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <div className="text-center mb-6">
              <h1 className="text-2xl bg-gradient-to-r from-pink-500 to-purple-600 bg-clip-text text-transparent mb-2">
                Almost Done, {tempProfile.name}!
              </h1>
              <p className="text-muted-foreground">
                Add at least 3 photos to complete your Sanjog profile and start getting amazing matches.
              </p>
            </div>
          </div>
          
          <PhotoUpload
            session={tempSession}
            userProfile={{
              ...tempProfile,
              photos: tempProfile.photos.map(photo => photo.url), // Transform photos to string[]
            }}
            onProfileUpdate={(profile) =>
              setTempProfile(prev => ({
                id: prev?.id || '', // Ensure `id` is always defined
                name: prev?.name || '', // Ensure `name` is always defined
                profileComplete: prev?.profileComplete || false, // Ensure `profileComplete` is always defined
                ...prev,
                ...profile,
                photos: profile.photos.map(photo => ({ url: photo, path: '' })), // Map back to original structure
              }))
            }
            onComplete={handlePhotoUploadComplete}
          />

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-2 sm:p-4">
      <Card className="w-full max-w-md mx-2">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <SanjogLogo size="lg" />
          </div>
          <p className="text-muted-foreground">
            Find your perfect match with smart personality insights
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                required
              />
            </div>

            {isSignUp && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="age">Age</Label>
                    <Input
                      id="age"
                      type="number"
                      min="18"
                      max="100"
                      value={formData.age}
                      onChange={(e) => setFormData(prev => ({ ...prev, age: e.target.value }))}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select 
                      value={formData.gender} 
                      onValueChange={(value: string) => setFormData(prev => ({ ...prev, gender: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="non-binary">Non-binary</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="height">Height</Label>
                    <Select 
                      value={formData.height} 
                      onValueChange={(value: string) => setFormData(prev => ({ ...prev, height: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select height" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="4'10">4'10" (147 cm)</SelectItem>
                        <SelectItem value="4'11">4'11" (150 cm)</SelectItem>
                        <SelectItem value="5'0">5'0" (152 cm)</SelectItem>
                        <SelectItem value="5'1">5'1" (155 cm)</SelectItem>
                        <SelectItem value="5'2">5'2" (157 cm)</SelectItem>
                        <SelectItem value="5'3">5'3" (160 cm)</SelectItem>
                        <SelectItem value="5'4">5'4" (163 cm)</SelectItem>
                        <SelectItem value="5'5">5'5" (165 cm)</SelectItem>
                        <SelectItem value="5'6">5'6" (168 cm)</SelectItem>
                        <SelectItem value="5'7">5'7" (170 cm)</SelectItem>
                        <SelectItem value="5'8">5'8" (173 cm)</SelectItem>
                        <SelectItem value="5'9">5'9" (175 cm)</SelectItem>
                        <SelectItem value="5'10">5'10" (178 cm)</SelectItem>
                        <SelectItem value="5'11">5'11" (180 cm)</SelectItem>
                        <SelectItem value="6'0">6'0" (183 cm)</SelectItem>
                        <SelectItem value="6'1">6'1" (185 cm)</SelectItem>
                        <SelectItem value="6'2">6'2" (188 cm)</SelectItem>
                        <SelectItem value="6'3">6'3" (191 cm)</SelectItem>
                        <SelectItem value="6'4">6'4" (193 cm)</SelectItem>
                        <SelectItem value="6'5+">6'5"+ (196+ cm)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      placeholder="City, State/Country"
                      value={formData.location}
                      onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Interested in</Label>
                  <Select 
                    value={formData.interestedInGender} 
                    onValueChange={(value: string) => setFormData(prev => ({ ...prev, interestedInGender: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Who are you looking for?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Men</SelectItem>
                      <SelectItem value="female">Women</SelectItem>
                      <SelectItem value="non-binary">Non-binary</SelectItem>
                      <SelectItem value="everyone">Everyone</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Personality Preference</Label>
                  <Select 
                    value={formData.personalityPreference} 
                    onValueChange={(value: string) => setFormData(prev => ({ ...prev, personalityPreference: value as FormData['personalityPreference'] }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="similar">Similar to me (birds of a feather)</SelectItem>
                      <SelectItem value="opposite">Opposite to me (opposites attract)</SelectItem>
                      <SelectItem value="balanced">Balanced mix</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Do you prefer someone with similar traits or complementary differences?
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Interests (select a few)</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {interests.map((interest) => (
                      <div key={interest} className="flex items-center space-x-1 sm:space-x-2">
                        <Checkbox
                          id={interest}
                          checked={formData.interests.includes(interest)}
                          onCheckedChange={() => handleInterestToggle(interest)}
                        />
                        <Label 
                          htmlFor={interest} 
                          className="text-xs sm:text-sm cursor-pointer flex-1"
                        >
                          {interest}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
              disabled={loading}
            >
              {loading ? 'Please wait...' : (isSignUp ? 'Create Account' : 'Sign In')}
            </Button>

            {!isSignUp && formData.email && (
              <Button 
                type="button"
                variant="outline"
                className="w-full text-xs"
                onClick={async () => {
                  try {
                    const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/debug-user/${encodeURIComponent(formData.email)}`, {
                      headers: { 'Authorization': `Bearer ${publicAnonKey}` }
                    });
                    const data = await response.json();
                    console.log('User exists check:', data);
                    
                    if (data.exists) {
                      alert(`✅ Account found!\nUser ID: ${data.userId}\nName: ${data.name}\nPhotos: ${data.photosCount}\nProfile Complete: ${data.profileComplete ? 'Yes' : 'No'}`);
                    } else {
                      alert('❌ Account not found in database. You may need to sign up first.');
                    }
                  } catch (error) {
                    if (error instanceof Error) {
                        alert('Failed to check account: ' + error.message);
                    }
                  }
                }}
              >
                🔍 Check if account exists
              </Button>
            )}
          </form>

          <div className="mt-4 text-center">
            <Button
              variant="ghost"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-sm"
            >
              {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}