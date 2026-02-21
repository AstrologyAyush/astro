import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User } from '@supabase/supabase-js';

export interface UserSettings {
  language: 'hi' | 'en';
  theme: 'light' | 'dark' | 'system';
  notifications: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  profileImage?: string;
  settings: UserSettings;
  savedCharts: any[];
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  profile: UserProfile | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  settings: UserSettings;
  savedKundalis: any[];
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, firstName: string, lastName: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateSettings: (newSettings: Partial<UserSettings>) => Promise<void>;
  updateProfile: (profileData: any) => Promise<boolean>;
  saveKundali: (name: string, birthData: any, chartData: any) => Promise<boolean>;
  getSavedCharts: () => any[];
  deleteKundali: (id: string) => Promise<boolean>;
}

const defaultSettings: UserSettings = {
  language: 'hi',
  theme: 'dark',
  notifications: true,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper function to track activities
const trackActivity = async (activityType: string, activityData?: any) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from('user_activities').insert({
        user_id: user.id,
        activity_type: activityType,
        activity_data: activityData || null,
      });
    }
  } catch (error) {
    console.error('Error tracking activity:', error);
  }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        loadUserProfile(session.user);
      } else {
        setIsLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        await loadUserProfile(session.user);
        
        // Track login activity
        if (event === 'SIGNED_IN') {
          await trackActivity('login', { timestamp: new Date().toISOString() });
        }
      } else {
        setUserProfile(null);
        setSettings(defaultSettings);
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadUserProfile = async (user: User) => {
    try {
      setIsLoading(true);
      
      // Fetch profile from database
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileError) {
        console.error('Error fetching profile:', profileError);
      }

      let currentProfile = profileData;

      if (!currentProfile) {
        // Create new profile if not exists
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert({
            user_id: user.id,
            first_name: user.user_metadata?.first_name || '',
            last_name: user.user_metadata?.last_name || '',
            date_of_birth: null,
          })
          .select()
          .single();

        if (createError) {
          console.error('Error creating profile:', createError);
        } else {
          currentProfile = newProfile;
        }
      }

      // Fetch saved kundalis
      const { data: savedChartsData, error: chartsError } = await supabase
        .from('kundali_reports')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (chartsError) {
        console.error('Error fetching saved charts:', chartsError);
      }

      const profile: UserProfile = {
        id: user.id,
        email: user.email!,
        firstName: currentProfile?.first_name || '',
        lastName: currentProfile?.last_name || '',
        birthDate: currentProfile?.date_of_birth || '',
        profileImage: '',
        settings: defaultSettings,
        savedCharts: savedChartsData?.map(chart => ({
          id: chart.id,
          name: chart.name,
          birthData: chart.birth_data,
          chartData: chart.kundali_data,
          createdAt: chart.created_at,
        })) || [],
      };

      setUserProfile(profile);
      setSettings(profile.settings);
    } catch (error) {
      console.error('Error loading user profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error('Login error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const signup = async (email: string, password: string, firstName: string, lastName: string): Promise<boolean> => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            first_name: firstName,
            last_name: lastName,
          },
        },
      });

      if (error) {
        console.error('Signup error:', error);
        return false;
      }

      // Track signup activity
      await trackActivity('signup', { 
        email, 
        firstName, 
        lastName, 
        timestamp: new Date().toISOString() 
      });

      return true;
    } catch (error) {
      console.error('Signup error:', error);
      return false;
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setUserProfile(null);
      setSettings(defaultSettings);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const updateSettings = async (newSettings: Partial<UserSettings>): Promise<void> => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);

    if (user && userProfile) {
      // Update the profile with new settings
      setUserProfile({ ...userProfile, settings: updatedSettings });
    }
  };

  const updateProfile = async (profileData: any): Promise<boolean> => {
    if (!user || !userProfile) return false;

    try {
      // Update Supabase
      const updatePayload: any = {};
      if (profileData.firstName !== undefined) updatePayload.first_name = profileData.firstName;
      if (profileData.lastName !== undefined) updatePayload.last_name = profileData.lastName;
      if (profileData.birthDate !== undefined) updatePayload.date_of_birth = profileData.birthDate;

      const { error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('user_id', user.id);

      if (error) {
        console.error('Error updating profile in DB:', error);
        return false;
      }

      // Update local state
      const updatedProfile = { ...userProfile, ...profileData };
      setUserProfile(updatedProfile);
      
      // Track profile update activity
      await trackActivity('profile_update', { 
        changes: Object.keys(profileData),
        timestamp: new Date().toISOString() 
      });
      
      return true;
    } catch (error) {
      console.error('Error updating profile:', error);
      return false;
    }
  };

  const saveKundali = async (name: string, birthData: any, chartData: any): Promise<boolean> => {
    if (!user || !userProfile) return false;

    try {
      // Retrieve profile ID
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      const profileId = profileData?.id;

      const { data, error } = await supabase
        .from('kundali_reports')
        .insert({
          user_id: user.id,
          profile_id: profileId,
          name,
          birth_data: birthData,
          kundali_data: chartData,
        })
        .select()
        .single();

      if (error) {
        console.error('Error saving kundali to DB:', error);
        return false;
      }

      const newChart = {
        id: data.id,
        name: data.name,
        birthData: data.birth_data,
        chartData: data.kundali_data,
        createdAt: data.created_at,
      };

      const updatedCharts = [newChart, ...userProfile.savedCharts];
      setUserProfile({ ...userProfile, savedCharts: updatedCharts });
      
      // Track kundali calculation activity
      await trackActivity('kundali_calculation', { 
        chartName: name,
        birthData: { 
          location: birthData.location,
          date: birthData.date 
        },
        timestamp: new Date().toISOString() 
      });
      
      return true;
    } catch (error) {
      console.error('Error saving kundali:', error);
      return false;
    }
  };

  const deleteKundali = async (id: string): Promise<boolean> => {
    if (!user || !userProfile) return false;

    try {
      const { error } = await supabase
        .from('kundali_reports')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Error deleting kundali from DB:', error);
        return false;
      }

      const updatedCharts = userProfile.savedCharts.filter(chart => chart.id !== id);
      setUserProfile({ ...userProfile, savedCharts: updatedCharts });
      return true;
    } catch (error) {
      console.error('Error deleting kundali:', error);
      return false;
    }
  };

  const getSavedCharts = (): any[] => {
    return userProfile?.savedCharts || [];
  };

  const value: AuthContextType = {
    user,
    userProfile,
    profile: userProfile,
    isLoggedIn: !!user,
    isLoading,
    settings,
    savedKundalis: userProfile?.savedCharts || [],
    login,
    signup,
    logout,
    updateSettings,
    updateProfile,
    saveKundali,
    getSavedCharts,
    deleteKundali,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
