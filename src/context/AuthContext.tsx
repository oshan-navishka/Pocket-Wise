import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import { auth, db } from "../services/firebase";
import type { UserProfile } from "../types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      if (!firebaseUser) setProfile(null);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;

    const unsubProfile = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const data = snap.data() as Partial<UserProfile> | undefined;
        setProfile({
          uid: user.uid,
          name: data?.name ?? user.displayName ?? "User",
          email: data?.email ?? user.email ?? "",
          budget: data?.budget ?? 0,
          photoURL: data?.photoURL ?? undefined,
          // Field absent on existing users → treat as true (already done).
          hasSeenOnboarding: data?.hasSeenOnboarding ?? true,
        });
      },
      () => {
        setProfile({
          uid: user.uid,
          name: user.displayName ?? "User",
          email: user.email ?? "",
          budget: 0,
        });
      }
    );

    return unsubProfile;
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
