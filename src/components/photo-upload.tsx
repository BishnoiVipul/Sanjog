import { useState, useRef, useEffect, ChangeEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Button } from './ui/button';
import { X, Camera, Upload, Loader2, Sparkles } from 'lucide-react';
import { projectId, publicAnonKey } from '../utils/supabase/info';

interface UserProfile {
  photos: string[];
  [key: string]: any; 
}

interface PhotoUploadProps {
  photos?: string[];
  onPhotosUpdate?: (photos: string[]) => void;
  maxPhotos?: number;
  minPhotos?: number;
  session?: Session | null;
  userProfile?: UserProfile | null;
  onProfileUpdate?: (profile: UserProfile) => void;
  onComplete?: () => void;
}

export function PhotoUpload({ 
  photos = [], 
  onPhotosUpdate, 
  maxPhotos = 6, 
  minPhotos = 3,
  session,
  userProfile,
  onProfileUpdate,
  onComplete
}: PhotoUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [loadingPhotos, setLoadingPhotos] = useState<Set<string>>(new Set());
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const photosFromProps = Array.isArray(photos) ? photos : [];
  const photosFromProfile = userProfile?.photos && Array.isArray(userProfile.photos) ? userProfile.photos : [];
  const safePhotos = photosFromProps.length > 0 ? photosFromProps : photosFromProfile;

  useEffect(() => {
    const loadPhotoUrls = async () => {
      const newUrls: Record<string, string> = {};

      for (const photo of safePhotos) {
        if (!photoUrls[photo]) {
          if (photo.startsWith('data:') || photo.startsWith('http')) {
            console.log(`Using direct URL for photo: ${photo.substring(0, 50)}...`);
            newUrls[photo] = photo;
            continue;
          }
          
          setLoadingPhotos(prev => new Set([...prev, photo]));
          
          try {
            console.log(`Fetching photo URL for: ${photo}`);
            const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${photo}`, {
              headers: { 'Authorization': `Bearer ${session?.access_token || publicAnonKey}` }
            });
            
            console.log(`Photo URL response for ${photo}:`, response.status);
            
            if (response.ok) {
              const data = await response.json();
              console.log(`Photo URL data for ${photo}:`, data);
              newUrls[photo] = data.url;
            } else {
              const errorText = await response.text();
              console.error(`Failed to fetch photo URL for ${photo}: ${response.status} - ${errorText}`);
            }
          } catch (error) {
            console.error(`Error loading photo URL for ${photo}:`, error);
          }
          
          setLoadingPhotos(prev => {
            const updated = new Set(prev);
            updated.delete(photo);
            return updated;
          });
        }
      }

      if (Object.keys(newUrls).length > 0) {
        setPhotoUrls(prev => ({ ...prev, ...newUrls }));
      }
    };

    if (safePhotos.length > 0 && session?.access_token) {
      loadPhotoUrls();
    }
  }, [safePhotos, session?.access_token]);

  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    uploadPhoto(file);
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadPhoto = async (file: File) => {
    if (safePhotos.length >= maxPhotos) {
      alert(`Maximum ${maxPhotos} photos allowed`);
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      alert('Please select a valid image file (JPEG, PNG, or WebP)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be smaller than 5MB');
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('photo', file);

      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/upload-photo`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session?.access_token || publicAnonKey}`
        },
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Upload failed');
      }

      const data = await response.json();
      
      if (data.success && data.fileName) {
        const updatedPhotos = [...safePhotos, data.fileName];
        
        if (onPhotosUpdate) {
          onPhotosUpdate(updatedPhotos);
        } else if (onProfileUpdate && userProfile) {
          onProfileUpdate({ ...userProfile, photos: updatedPhotos, profileComplete: updatedPhotos.length >= minPhotos });
        }
        
        try {
          const urlResponse = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${data.fileName}`, {
            headers: { 'Authorization': `Bearer ${session?.access_token || publicAnonKey}` }
          });
          
          if (urlResponse.ok) {
            const urlData = await urlResponse.json();
            setPhotoUrls(prev => ({ ...prev, [data.fileName]: urlData.url }));
          }
        } catch (urlError) {
          console.error('Failed to load new photo URL:', urlError);
        }
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert(error instanceof Error ? error.message : 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const deletePhoto = async (photoFileName: string) => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${photoFileName}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session?.access_token || publicAnonKey}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to delete photo');
      }

      const updatedPhotos = safePhotos.filter(p => p !== photoFileName);
      
      if (onPhotosUpdate) {
        onPhotosUpdate(updatedPhotos);
      } else if (onProfileUpdate && userProfile) {
        onProfileUpdate({ ...userProfile, photos: updatedPhotos });
      }
      
      setPhotoUrls(prev => {
        const newUrls = { ...prev };
        delete newUrls[photoFileName];
        return newUrls;
      });
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete photo');
    }
  };

  const openFileSelector = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-pink-500" />
          <span className="font-medium">Profile Photos</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm px-2 py-1 rounded-full ${
            safePhotos.length >= minPhotos 
              ? 'bg-green-100 text-green-700' 
              : 'bg-orange-100 text-orange-700'
          }`}>
            {safePhotos.length}/{minPhotos} minimum
          </span>
          {safePhotos.length >= minPhotos && (
            <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
              <span className="text-white text-xs">✓</span>
            </div>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Great! Your profile is ready. You can add up to {maxPhotos} photos total.
      </p>

      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: maxPhotos }).map((_, index: number) => {
          const photo = safePhotos[index];
          const isLoading = photo && loadingPhotos.has(photo);
          const photoUrl = photo ? photoUrls[photo] : null;

          return (
            <div key={index} className="relative">
              {photo ? (
                <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
                  {isLoading || !photoUrl ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-200">
                      <Camera className="w-8 h-8 text-gray-400 mb-1" />
                      <span className="text-xs text-gray-500">Loading...</span>
                    </div>
                  ) : (
                    <img 
                      src={photoUrl} 
                      alt={`Photo ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  )}
                  {index === 0 && (
                    <div className="absolute bottom-2 left-2 bg-black text-white text-xs px-2 py-1 rounded">
                      Main
                    </div>
                  )}
                  <button
                    onClick={() => deletePhoto(photo)}
                    aria-label={`Delete photo ${index + 1}`}
                    className="absolute top-2 right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={openFileSelector}
                  disabled={uploading}
                  className="aspect-square border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center hover:border-pink-400 hover:bg-pink-50 transition-colors disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="w-6 h-6 text-gray-400 animate-spin" />
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-gray-400 mb-1" />
                      <span className="text-xs text-gray-500">Add Photo</span>
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Upload Guidelines */}
      <div className="text-xs text-muted-foreground space-y-1">
        <div className="flex items-center gap-1">
          <span>•</span>
          <span>Upload high-quality photos that show your face clearly.</span>
        </div>
        <div className="flex items-center gap-1">
          <span>•</span>
          <span>Accepted formats: JPEG, PNG, WebP (max 5MB each)</span>
        </div>
        <div className="flex items-center gap-1">
          <span>•</span>
          <span>Your first photo will be your main profile picture</span>
        </div>
      </div>

      {/* Debug Section */}
      {session && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <div className="text-sm font-medium text-yellow-800 mb-2">Debug Info</div>
          <div className="text-xs text-yellow-700 space-y-1">
            <div>Photos: {JSON.stringify(safePhotos)}</div>
            <div>Photo URLs: {JSON.stringify(Object.keys(photoUrls))}</div>
            <div>Loading: {JSON.stringify(Array.from(loadingPhotos))}</div>
            <div>Session: {session?.access_token ? 'Available' : 'Missing'}</div>
          </div>
          <div className="flex gap-2 mt-2">
            <Button
              onClick={async () => {
                try {
                  console.log('Checking photos...');
                  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/debug-photos`, {
                    headers: { 'Authorization': `Bearer ${session?.access_token}` }
                  });
                  
                  if (response.ok) {
                    const data = await response.json();
                    console.log('Current user photos:', data);
                    
                    let photoInfo = '';
                    // --- FIX: Add type to forEach parameter ---
                    data.photos.forEach((photo: string, index: number) => {
                      const type = photo.startsWith('data:') ? 'Data URL' : 
                                   photo.startsWith('http') ? 'HTTP URL' : 'File name';
                      const preview = photo.length > 50 ? photo.substring(0, 50) + '...' : photo;
                      photoInfo += `\n${index + 1}. ${type}: ${preview}`;
                    });
                    
                    alert(`Found ${data.photos.length} photos:${photoInfo}`);
                  }
                } catch (error) {
                  if (error instanceof Error) {
                    alert('Error checking photos: ' + error.message);
                  }
                }
              }}
              variant="outline"
              size="sm"
            >
              Check Photos
            </Button>
            <Button
              onClick={async () => {
                try {
                  console.log('Testing photo URLs...');
                  let results = '';
                  
                  for (let i = 0; i < safePhotos.length; i++) {
                    const photo = safePhotos[i];
                    try {
                      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/photo/${photo}`, {
                        headers: { 'Authorization': `Bearer ${session?.access_token}` }
                      });
                      
                      if (response.ok) {
                        const data = await response.json();
                        const urlType = data.url.startsWith('data:') ? 'Data URL' : 
                                        data.url.startsWith('http') ? 'HTTP URL' : 'Unknown';
                        results += `\n${i + 1}. ✅ ${urlType} (${data.url.substring(0, 30)}...)`;
                      } else {
                        results += `\n${i + 1}. ❌ Failed: ${response.status}`;
                      }
                    } catch (error) {
                      if (error instanceof Error) {
                        results += `\n${i + 1}. ❌ Error: ${error.message}`;
                      }
                    }
                  }
                  
                  alert('Photo URL Test Results:' + results);
                } catch (error) {
                  if (error instanceof Error) {
                    alert('Error testing photo URLs: ' + error.message);
                  }
                }
              }}
              variant="outline"
              size="sm"
            >
              Test URLs
            </Button>
            <Button
              onClick={async () => {
                try {
                  console.log('Clearing photos...');
                  const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-4644327c/debug-clear-photos`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${session?.access_token}` }
                  });
                  
                  if (response.ok) {
                    const data = await response.json();
                    console.log('Photos cleared:', data);
                    if (onPhotosUpdate) {
                      onPhotosUpdate([]);
                    } else if (onProfileUpdate && userProfile) {
                      onProfileUpdate({ ...userProfile, photos: [] });
                    }
                    setPhotoUrls({});
                    alert('All photos cleared successfully!');
                  }
                } catch (error) {
                  if (error instanceof Error) {
                    alert('Error clearing photos: ' + error.message);
                  }
                }
              }}
              variant="outline"
              size="sm"
            >
              Clear All Photos
            </Button>
          </div>
        </div>
      )}

      {/* Continue Button */}
      {safePhotos.length >= minPhotos && (
        <div className="mt-6 pt-4 border-t border-gray-200">
          <Button
            onClick={() => {
              if (onComplete) {
                onComplete();
              } else {
                if (onProfileUpdate && userProfile) {
                  onProfileUpdate({ ...userProfile, profileComplete: true });
                }
              }
            }}
            className="w-full bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white py-3"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Continue to Sanjog
          </Button>
          <p className="text-center text-xs text-muted-foreground mt-2">
            Your profile is ready! Start discovering amazing matches.
          </p>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
        placeholder="Upload your photo"
      />
    </div>
  );
}