import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Profile } from '../types';
import { indexById } from '../lib/domainUtils';
import {
  getClimberCustomizations,
  loadCachedProfiles,
  resolveInitialActiveUser,
  saveClimberCustomization
} from './auth/profileHelpers';
import { useAuthSync } from './auth/useAuthSync';
import { useAuthActions as useAuthActionCallbacks } from './auth/useAuthActions';
import type {
  AuthActionsContextValue,
  AuthContextType,
  AuthStateContextValue,
  ClimberCustomization,
  UpdateClimberInput
} from './auth/types';

export { getClimberCustomizations, saveClimberCustomization };
export type {
  AuthActionsContextValue,
  AuthContextType,
  AuthStateContextValue,
  ClimberCustomization,
  UpdateClimberInput
};

const AuthStateContext = createContext<AuthStateContextValue | undefined>(undefined);
const AuthActionsContext = createContext<AuthActionsContextValue | undefined>(undefined);
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [climbers, setClimbers] = useState<Profile[]>(() => loadCachedProfiles());
  const [currentUser, setCurrentUser] = useState<Profile | null>(() =>
    resolveInitialActiveUser(loadCachedProfiles())
  );
  const [isDemoMode, setIsDemoMode] = useState<boolean>(!isSupabaseConfigured);
  const [loading, setLoading] = useState<boolean>(true);

  const climbersById = useMemo(() => indexById(climbers), [climbers]);

  const stateRef = useRef({ climbers, climbersById, currentUser });
  stateRef.current = { climbers, climbersById, currentUser };

  useAuthSync({
    currentUser,
    setClimbers,
    setCurrentUser,
    setIsDemoMode,
    setLoading
  });

  const actionsValue = useAuthActionCallbacks({
    stateRef,
    setClimbers,
    setCurrentUser
  });

  const stateValue = useMemo<AuthStateContextValue>(
    () => ({
      currentUser,
      climbers,
      climbersById,
      isAuthenticated: Boolean(currentUser),
      isDemoMode,
      loading
    }),
    [currentUser, climbers, climbersById, isDemoMode, loading]
  );

  const contextValue = useMemo<AuthContextType>(
    () => ({ ...stateValue, ...actionsValue }),
    [stateValue, actionsValue]
  );

  return (
    <AuthActionsContext.Provider value={actionsValue}>
      <AuthStateContext.Provider value={stateValue}>
        <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
      </AuthStateContext.Provider>
    </AuthActionsContext.Provider>
  );
};

export const useAuthState = (): AuthStateContextValue => {
  const context = useContext(AuthStateContext);
  if (!context) {
    throw new Error('useAuthState must be used within an AuthProvider');
  }
  return context;
};

export const useAuthActions = (): AuthActionsContextValue => {
  const context = useContext(AuthActionsContext);
  if (!context) {
    throw new Error('useAuthActions must be used within an AuthProvider');
  }
  return context;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
