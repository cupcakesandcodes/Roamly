import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { snakeToCamel, camelToSnake } from '../utils/caseUtils';

const AuthContext = createContext(null);

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within AuthProvider');
    return ctx;
}

// Supabase users expose `id`; the app reads `uid` — normalize once here.
const normalizeUser = (user) => (user ? { ...user, uid: user.id } : null);

export function AuthProvider({ children }) {
    const [currentUser, setCurrentUser] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    // Fetch profile by UID
    async function fetchProfile(uid) {
        if (!uid) return null;
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', uid)
            .single();
        if (error) {
            console.warn(`Profile fetch failed for ${uid}:`, error.message);
            return null;
        }
        return snakeToCamel(data);
    }

    // Create or upsert a profile
    async function createProfile(uid, profileData) {
        const { error } = await supabase
            .from('profiles')
            .upsert({ id: uid, ...camelToSnake(profileData), created_at: new Date().toISOString() });
        if (error) throw error;
    }

    // Listen to auth state
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log('Auth state change:', event, session?.user?.id);

            setCurrentUser(normalizeUser(session?.user ?? null));

            if (session?.user) {
                // Fetch existing profile
                let profile = await fetchProfile(session.user.id);

                // If no profile exists (new Google/email user), create one
                if (!profile && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
                    const intendedRole = sessionStorage.getItem('roamly_google_role') || 'traveler';
                    sessionStorage.removeItem('roamly_google_role');
                    // Minimal profile from auth data so the app doesn't break (keeps chosen role)
                    const fallbackProfile = {
                        id: session.user.id,
                        displayName: session.user.user_metadata?.full_name || session.user.email || 'User',
                        email: session.user.email || '',
                        role: intendedRole,
                        profilePhoto: session.user.user_metadata?.avatar_url || '',
                        onboardingComplete: false,
                    };
                    try {
                        await createProfile(session.user.id, {
                            display_name: session.user.user_metadata?.full_name || session.user.email || '',
                            email: session.user.email || '',
                            role: intendedRole,
                            profile_photo: session.user.user_metadata?.avatar_url || '',
                            onboarding_complete: false,
                        });
                        profile = (await fetchProfile(session.user.id)) || fallbackProfile;
                        console.log('Profile created for new user:', session.user.id);
                    } catch (err) {
                        console.error('Profile creation failed:', err);
                        profile = fallbackProfile;
                    }
                }

                // If profile already existed OR was just created, respect the Google-role choice
                // so that a returning user who picked "Agent" isn't stuck as "Traveler".
                const chosenRole = sessionStorage.getItem('roamly_google_role');
                if (chosenRole && profile && profile.role !== chosenRole) {
                    try {
                        await supabase
                            .from('profiles')
                            .update({ role: chosenRole, updated_at: new Date().toISOString() })
                            .eq('id', session.user.id);
                        const updated = await fetchProfile(session.user.id);
                        if (updated) setUserProfile(updated);
                    } catch (err) {
                        console.error('Failed to update profile role:', err);
                    }
                }

                setUserProfile(profile);
            } else {
                setUserProfile(null);
            }
            setLoading(false);
        });
        return () => subscription.unsubscribe();
    }, []);

    // ── Auth Methods ──

    async function signUpWithEmail(name, email, password, role) {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { display_name: name }
            }
        });
        if (error) throw error;

        const user = data.user;
        await createProfile(user.id, {
            display_name: name,
            email,
            role,
            profile_photo: '',
            onboarding_complete: false,
        });
        const profile = await fetchProfile(user.id);
        setUserProfile(profile);
        return user;
    }

    async function signInWithEmail(email, password) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const profile = await fetchProfile(data.user.id);
        setUserProfile(profile);
        return data.user;
    }

    async function signInWithGoogle(role) {
        sessionStorage.setItem('roamly_google_role', role || 'traveler');
        sessionStorage.setItem('roamly_google_redirect_done', 'true');
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/login`
            }
        });
        if (error) throw error;
    }

    async function logout() {
        await supabase.auth.signOut();
        setCurrentUser(null);
        setUserProfile(null);
    }

    // ── Profile Methods ──

    async function updateUserProfile(data) {
        if (!currentUser) throw new Error('Not authenticated');
        const { error } = await supabase
            .from('profiles')
            .update({ ...camelToSnake(data), updated_at: new Date().toISOString() })
            .eq('id', currentUser.id);
        if (error) throw error;
        const profile = await fetchProfile(currentUser.id);
        setUserProfile(profile);
        return profile;
    }

    async function uploadProfilePhoto(file) {
        if (!currentUser) throw new Error('Not authenticated');
        const fileName = `${currentUser.id}/${file.name}`;
        const { error: uploadError } = await supabase
            .storage
            .from('profile-photos')
            .upload(fileName, file, { upsert: true });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase
            .storage
            .from('profile-photos')
            .getPublicUrl(fileName);
        const url = urlData.publicUrl;

        await supabase
            .from('profiles')
            .update({ profile_photo: url })
            .eq('id', currentUser.id);

        await supabase.auth.updateUser({
            data: { avatar_url: url }
        });

        const profile = await fetchProfile(currentUser.id);
        setUserProfile(profile);
        return url;
    }

    async function completeOnboarding(profileData) {
        if (!currentUser) throw new Error('Not authenticated');
        await supabase
            .from('profiles')
            .update({ ...camelToSnake(profileData), onboarding_complete: true, updated_at: new Date().toISOString() })
            .eq('id', currentUser.id);
        const profile = await fetchProfile(currentUser.id);
        setUserProfile(profile);
        return profile;
    }

    const value = {
        currentUser,
        userProfile,
        loading,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        logout,
        updateUserProfile,
        uploadProfilePhoto,
        completeOnboarding,
        fetchProfile,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}
