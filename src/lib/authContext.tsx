import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { BOOTSTRAP_ADMIN_EMAIL } from './authRedirect';
import { auth, logOut } from './firebase';
import {
  checkAdminDocExists,
  createInitialUserProfile,
  getUserProfile,
  type AppRole,
} from './firestoreService';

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
  /** Compatibility role used by legacy workspace components ('client' | 'staff' | 'admin') */
  role: 'client' | 'staff' | 'admin';
  /** Canonical Firestore role ('customer' | 'provider' | 'staff' | 'admin') */
  appRole: AppRole;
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
  isAdmin: boolean;
  isStaff: boolean;
  isProvider: boolean;
  refreshProfile: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapToClientProfile(params: {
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
  appRole: AppRole;
  isActive: boolean;
}): ClientProfile {
  const legacyRole: 'client' | 'staff' | 'admin' =
    params.appRole === 'admin' ? 'admin' : params.appRole === 'staff' ? 'staff' : 'client';
  return {
    id: 1,
    uid: params.uid,
    email: params.email,
    fullName: params.fullName,
    phone: params.phone,
    country: params.country,
    companyName: params.companyName,
    businessCategory: params.businessCategory,
    website: params.website,
    businessDescription: params.businessDescription,
    contactPreference: params.contactPreference,
    isIndividual: params.isIndividual,
    role: legacyRole,
    appRole: params.appRole,
    isActive: params.isActive,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [error, setError] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadProfile = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setEmailVerified(false);
      setIsAdmin(false);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const verified = Boolean(firebaseUser.emailVerified);
    setEmailVerified(verified);

    try {
      const normalizedEmail = (firebaseUser.email ?? '').toLowerCase();
      const isBootstrapAdminEmail = verified && normalizedEmail === BOOTSTRAP_ADMIN_EMAIL;
      const hasAdminMarker = verified ? await checkAdminDocExists(firebaseUser.uid) : false;
      const adminFlag = isBootstrapAdminEmail || hasAdminMarker;

      let fsProfile = await getUserProfile(firebaseUser.uid);
      if (!fsProfile) {
        fsProfile = await createInitialUserProfile({
          uid: firebaseUser.uid,
          email: normalizedEmail,
          fullName: firebaseUser.displayName || normalizedEmail.split('@')[0] || 'Customer',
          isIndividual: true,
        });
      }

      const effectiveRole: AppRole = adminFlag
        ? 'admin'
        : fsProfile.role === 'staff' || fsProfile.role === 'provider'
        ? fsProfile.role
        : 'customer';

      setIsAdmin(effectiveRole === 'admin');
      setProfile(
        mapToClientProfile({
          uid: firebaseUser.uid,
          email: fsProfile.email || normalizedEmail,
          fullName: fsProfile.fullName || firebaseUser.displayName || '',
          phone: fsProfile.phone || '',
          country: fsProfile.country || '',
          companyName: fsProfile.companyName || '',
          businessCategory: fsProfile.businessCategory || '',
          website: fsProfile.website || '',
          businessDescription: fsProfile.businessDescription || '',
          contactPreference: fsProfile.contactPreference || 'email',
          isIndividual: Boolean(fsProfile.isIndividual),
          appRole: effectiveRole,
          isActive: fsProfile.isActive !== false,
        })
      );
    } catch {
      // Keep authenticated session usable with baseline safe customer role even if Firestore rules block initial read
      const verifiedEmail = Boolean(firebaseUser.emailVerified);
      const email = (firebaseUser.email ?? '').toLowerCase();
      const fallbackAdmin = verifiedEmail && email === BOOTSTRAP_ADMIN_EMAIL;
      setIsAdmin(fallbackAdmin);
      setProfile(
        mapToClientProfile({
          uid: firebaseUser.uid,
          email,
          fullName: firebaseUser.displayName || email.split('@')[0] || 'Customer',
          phone: '',
          country: '',
          companyName: '',
          businessCategory: '',
          website: '',
          businessDescription: '',
          contactPreference: 'email',
          isIndividual: true,
          appRole: fallbackAdmin ? 'admin' : 'customer',
          isActive: true,
        })
      );
      setError('Profile sync paused — please verify your email address or try refreshing.');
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

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const fresh = auth.currentUser;
    const isNowVerified = Boolean(fresh.emailVerified);
    setEmailVerified(isNowVerified);
    await loadProfile(fresh);
    return isNowVerified;
  }, [loadProfile]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    setEmailVerified(false);
  }, []);

  const isStaff = isAdmin || profile?.appRole === 'staff';
  const isProvider = profile?.appRole === 'provider';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authReady,
        error,
        canClaimInitialAdmin: false,
        emailVerified,
        isAdmin,
        isStaff,
        isProvider,
        refreshProfile,
        refreshEmailVerification,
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
