// apps/web/src/lib/me.js
"use client";

import { createContext, useContext } from "react";

// The signed-in user, provided by app/(app)/layout.jsx
export const MeContext = createContext(null);
export const useMe = () => useContext(MeContext);
