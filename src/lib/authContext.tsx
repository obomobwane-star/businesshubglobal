import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { auth, authFetch, logOut } from './firebase';

export interface ClientProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  country: string;
  companyName: string;
  businessCategory: string;
  website: string;
  businessDescription: string;
  contactPreference: string;
  isIndividual: boolean;
  role: 'client' | 'staff' | 'admin';
  staffRole?: string;
  staffIdCode?: string;
  jobTitle?: string;
  departmentId?: number | null;
  employmentType?: string;
  isActive: boolean;
}

interface AuthContextValue {
  user: User | null;
  profile: ClientProfile | null;
  loading: boolean;
  authReady: boolean;
  error: string;
  canClaimInitialAdmin: boolean;
  emailVerified: boolean;
  refreshProfile: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState('');
  const [canClaimInitialAdmin, setCanClaimInitialAdmin] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);

  const loadProfile = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setCanClaimInitialAdmin(false);
      setEmailVerified(false);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/portal/me');
      const data = (await res.json()) as {
        profile?: ClientProfile;
        canClaimInitialAdmin?: boolean;
        emailVerified?: boolean;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setError(data.error || 'Could not load your account profile.');
        setProfile(null);
      } else {
        setProfile(data.profile);
        setCanClaimInitialAdmin(Boolean(data.canClaimInitialAdmin));
        setEmailVerified(Boolean(data.emailVerified));
      }
    } catch {
      setError('Unable to reach the authentication service.');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      void loadProfile(firebaseUser);
    });
    return () => unsub();
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    await loadProfile(auth.currentUser);
  }, [loadProfile]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authReady,
        error,
        canClaimInitialAdmin,
        emailVerified,
        refreshProfile,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
