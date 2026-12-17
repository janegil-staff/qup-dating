// apps/web/src/components/admin/counts.js
"use client";

import { createContext, useContext } from "react";

// The admin layout keeps the counts in the tabs; pages call this after a decision so they stay right
export const CountsContext = createContext(() => {});
export const useAdminCounts = () => useContext(CountsContext);
