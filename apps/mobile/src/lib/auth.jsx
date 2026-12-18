// apps/mobile/src/lib/auth.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createApi } from "@qup-dating/shared/api";
import { API_URL } from "./config";
import { storage } from "./storage";
import { setReportUser } from "./errorReports";

const TOKEN_KEY = "session";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const token = useRef(null);
  const [me, setMe] = useState(null);
  const [ready, setReady] = useState(false);

  const api = useMemo(() => createApi({ baseUrl: API_URL, getToken: () => token.current }), []);

  // Error reports know which account had the problem (its ID only)
  useEffect(() => {
    setReportUser(me?.id ?? null);
  }, [me?.id]);

  useEffect(() => {
    (async () => {
      token.current = await storage.get(TOKEN_KEY);
      if (token.current) {
        try {
          setMe((await api.me()).user);
        } catch {
          token.current = null;
          await storage.remove(TOKEN_KEY);
        }
      }
      setReady(true);
    })();
  }, [api]);

  const signIn = useCallback(async ({ token: t, user }) => {
    token.current = t;
    await storage.set(TOKEN_KEY, t);
    setMe(user);
  }, []);

  const signOut = useCallback(async () => {
    token.current = null;
    await storage.remove(TOKEN_KEY);
    setMe(null);
  }, []);

  const getToken = useCallback(() => token.current, []);
  const value = useMemo(() => ({ api, me, setMe, ready, signIn, signOut, getToken }), [api, me, ready, signIn, signOut, getToken]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
