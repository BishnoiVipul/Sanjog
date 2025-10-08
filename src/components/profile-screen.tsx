import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Avatar, AvatarFallback } from './ui/avatar';
import { Progress } from './ui/progress';
import { PhotoUpload } from './photo-upload';
import { PhotoRecovery } from './photo-recovery';
import { User, Edit, Save, X, Plus, Sparkles, RefreshCw } from 'lucide-react';
import { projectId } from '../utils/supabase/info';

interface ProfileScreenProps {
  session: any;
  userProfile: any;
  onUpdateProfile: (profile: any) => void;
}

export function ProfileScreen({ session, userProfile, onUpdateProfile }: ProfileScreenProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<any>({});
  const [localPhotos, setLocalPhotos] = useState<string[]>([]);
  const [showPhotoRecovery, setShowPhotoRecovery] = useState(false);

  // Initialize local photos when userProfile changes
  useEffect(() => {
    if (userProfile?.photos) {
      setLocalPhotos(userProfile.photos);
    }
  }, [userProfile?.photos]);

  const startEditing = () => {
    setEditData({ ...userProfile });
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setEditData({});
    setIsEditing(false);
  };

  const saveProfile = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/update-personality`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          personality: editData.personality || {},
          preferences: editData.preferences || {}
        })
      });

      if (response.ok) {
        const data = await response.json();
        onUpdateProfile(data.profile);
        setIsEditing(false);
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    }
  };

  const getPersonalityCompletion = () => {
    if (!userProfile?.personality) return 0;
    const traits = Object.keys(userProfile.personality);
    return Math.min((traits.length / 8) * 100, 100); // Assume 8 key traits for completion
  };

  const addPersonalityTrait = () => {
    const newData = { ...editData };
    if (!newData.personality) newData.personality = {};
    newData.personality[`trait_${Date.now()}`] = '';
    setEditData(newData);
  };

  const updatePersonalityTrait = (key: string, value: string) => {
    const newData = { ...editData };
    if (!newData.personality) newData.personality = {};
    newData.personality[key] = value;
    setEditData(newData);
  };

  const removePersonalityTrait = (key: string) => {
    const newData = { ...editData };
    if (newData.personality) {
      delete newData.personality[key];
    }
    setEditData(newData);
  };

  if (!userProfile) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p>Loading profile...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <User className="w-6 h-6 text-pink-500" />
          <h2 className="text-2xl">Your Profile</h2>
          {!userProfile?.profileComplete && (
            <Badge variant="outline" className="text-orange-600 border-orange-300">
              Incomplete
            </Badge>
          )}
        </div>
        {!isEditing ? (
          <Button onClick={startEditing} variant="outline">
            <Edit className="w-4 h-4 mr-2" />
            Edit Profile
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button onClick={saveProfile} size="sm">
              <Save className="w-4 h-4 mr-2" />
              Save
            </Button>
            <Button onClick={cancelEditing} variant="outline" size="sm">
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
          </div>
        )}
      </div>

      {/* Profile Photos */}
      <div className="space-y-4">
        <PhotoUpload
          photos={localPhotos}
          onPhotosUpdate={(photos) => {
            setLocalPhotos(photos);
            // Immediately update the parent component
            const updatedProfile = { ...userProfile, photos };
            onUpdateProfile(updatedProfile);
          }}
          session={session}
        />
        
        {/* Photo Recovery Section */}
        {(!localPhotos || localPhotos.length === 0) && (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <h4 className="font-medium text-orange-800">Missing photos?</h4>
                  <p className="text-sm text-orange-700">
                    If you had photos before but they're missing, try recovering them.
                  </p>
                </div>
                <Button 
                  onClick={() => setShowPhotoRecovery(true)}
                  variant="outline"
                  className="border-orange-300 text-orange-700 hover:bg-orange-100"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Recover Photos
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Photo Recovery Modal */}
        {showPhotoRecovery && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
                <h3 className="font-semibold">Photo Recovery</h3>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowPhotoRecovery(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <div className="p-6">
                <PhotoRecovery 
                  session={session}
                  onPhotosRecovered={(photos) => {
                    setLocalPhotos(photos);
                    const updatedProfile = { ...userProfile, photos };
                    onUpdateProfile(updatedProfile);
                    setShowPhotoRecovery(false);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Basic Profile Info */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-6">
            <Avatar className="w-24 h-24">
              <AvatarFallback className="text-2xl bg-gradient-to-br from-pink-100 to-purple-100">
                {userProfile.name?.charAt(0) || '?'}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1 space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-muted-foreground">Name</Label>
                  <p className="font-medium">{userProfile.name}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Age</Label>
                  <p className="font-medium">{userProfile.age}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Gender</Label>
                  <p className="font-medium capitalize">{userProfile.gender}</p>
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">Member Since</Label>
                  <p className="font-medium">
                    {userProfile.created_at ? new Date(userProfile.created_at).toLocaleDateString() : 'Recently'}
                  </p>
                </div>
              </div>

              {userProfile.interests && userProfile.interests.length > 0 && (
                <div>
                  <Label className="text-sm text-muted-foreground">Interests</Label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {userProfile.interests.map((interest: string, index: number) => (
                      <Badge key={index} variant="secondary">
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personality Profile */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-500" />
              Personality Profile
            </CardTitle>
            <div className="text-sm text-muted-foreground">
              {Math.round(getPersonalityCompletion())}% Complete
            </div>
          </div>
          <Progress value={getPersonalityCompletion()} className="w-full" />
        </CardHeader>
        <CardContent>
          {!isEditing ? (
            <div className="space-y-4">
              {userProfile.personality && Object.keys(userProfile.personality).length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.entries(userProfile.personality).map(([key, value], index) => (
                    <div key={index} className="p-3 bg-muted rounded-lg">
                      <Label className="text-sm font-medium capitalize">
                        {key.replace(/_/g, ' ')}
                      </Label>
                      <p className="text-sm text-muted-foreground mt-1">
                        {String(value)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Sparkles className="w-12 h-12 text-purple-400 mx-auto mb-4" />
                  <h4 className="font-medium mb-2">Build Your Personality Profile</h4>
                  <p className="text-sm text-muted-foreground mb-4">
                    Chat with your AI coach to discover and refine your personality traits for better matches.
                  </p>
                  <Button variant="outline">
                    Start AI Chat
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Personality Traits</Label>
                <Button onClick={addPersonalityTrait} size="sm" variant="outline">
                  <Plus className="w-4 h-4 mr-1" />
                  Add Trait
                </Button>
              </div>
              
              <div className="space-y-3">
                {editData.personality && Object.entries(editData.personality).map(([key, value], index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      placeholder="Trait name"
                      value={key.replace(/_/g, ' ')}
                      onChange={(e) => {
                        const newKey = e.target.value.replace(/ /g, '_');
                        const newData = { ...editData };
                        delete newData.personality[key];
                        newData.personality[newKey] = value;
                        setEditData(newData);
                      }}
                      className="flex-1"
                    />
                    <Input
                      placeholder="Description"
                      value={String(value)}
                      onChange={(e) => updatePersonalityTrait(key, e.target.value)}
                      className="flex-1"
                    />
                    <Button 
                      onClick={() => removePersonalityTrait(key)}
                      size="sm"
                      variant="outline"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dating Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Dating Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          {userProfile.preferences && Object.keys(userProfile.preferences).length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(userProfile.preferences).map(([key, value], index) => (
                <div key={index} className="p-3 bg-muted rounded-lg">
                  <Label className="text-sm font-medium capitalize">
                    {key.replace(/_/g, ' ')}
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    {String(value)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <p className="text-muted-foreground">
                Share your preferences with the AI coach to get personalized match recommendations.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}