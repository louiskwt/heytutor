"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEMO_USER_CASE, MOCK_APPLICATIONS, MOCK_MATCHES } from "./sample-data";
import type {
  ApplicationRecord,
  CaseRecord,
  ContactInfo,
  MatchRecord,
  MockUser,
} from "./types";

type MockStore = {
  loggedIn: boolean;
  setLoggedIn: (v: boolean) => void;
  user: MockUser | null;
  login: (email: string) => void;
  logout: () => void;
  contact: ContactInfo | undefined;
  saveContact: (contact: ContactInfo) => void;
  telegramLinked: boolean;
  setTelegramLinked: (v: boolean) => void;
  ownCases: CaseRecord[];
  addOwnCase: (caseRecord: CaseRecord) => void;
  updateOwnCase: (caseRecord: CaseRecord) => void;
  applications: ApplicationRecord[];
  matches: MatchRecord[];
  sendApplication: (applicantCaseId: number, targetCaseId: number) => void;
  respondApplication: (id: number, action: "accept" | "decline") => void;
  lastHomeView: "student" | "tutor";
  setLastHomeView: (v: "student" | "tutor") => void;
  pendingReturn: string | null;
  setPendingReturn: (path: string | null) => void;
  authError: string | null;
  setAuthError: (msg: string | null) => void;
  isPremium: boolean;
};

const MockContext = createContext<MockStore | null>(null);

const defaultUser: MockUser = {
  email: "demo@heytutor.hk",
  telegramLinked: false,
  isPremium: false,
  ownCaseIds: [DEMO_USER_CASE.id],
};

export function MockStoreProvider({ children }: { children: ReactNode }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [user, setUser] = useState<MockUser | null>(null);
  const [contact, setContact] = useState<ContactInfo | undefined>();
  const [ownCases, setOwnCases] = useState<CaseRecord[]>([DEMO_USER_CASE]);
  const [applications, setApplications] =
    useState<ApplicationRecord[]>(MOCK_APPLICATIONS);
  const [matches, setMatches] = useState<MatchRecord[]>(MOCK_MATCHES);
  const [lastHomeView, setLastHomeView] = useState<"student" | "tutor">("student");
  const [pendingReturn, setPendingReturn] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [telegramLinked, setTelegramLinked] = useState(false);
  const isPremium = user?.isPremium ?? false;

  const login = useCallback((email: string) => {
    setUser({ ...defaultUser, email, ownCaseIds: ownCases.map((c) => c.id) });
    setLoggedIn(true);
    setAuthError(null);
  }, [ownCases]);

  const logout = useCallback(() => {
    setLoggedIn(false);
    setUser(null);
    setContact(undefined);
  }, []);

  const saveContact = useCallback((value: ContactInfo) => {
    setContact(value);
    setUser((prev) => (prev ? { ...prev, contact: value } : prev));
  }, []);

  const addOwnCase = useCallback((caseRecord: CaseRecord) => {
    setOwnCases((prev) => [...prev, caseRecord]);
  }, []);

  const updateOwnCase = useCallback((caseRecord: CaseRecord) => {
    setOwnCases((prev) =>
      prev.map((c) => (c.id === caseRecord.id ? caseRecord : c)),
    );
  }, []);

  const sendApplication = useCallback((applicantCaseId: number, targetCaseId: number) => {
    const next: ApplicationRecord = {
      id: Date.now(),
      applicantCaseId,
      targetCaseId,
      direction: "sent",
      status: "pending",
      expiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    setApplications((prev) => [next, ...prev]);
  }, []);

  const respondApplication = useCallback((id: number, action: "accept" | "decline") => {
    setApplications((prev) => {
      const updated = prev.map((app) =>
        app.id === id
          ? {
              ...app,
              status: action === "accept" ? ("accepted" as const) : ("declined" as const),
            }
          : app,
      );
      if (action === "accept") {
        const app = prev.find((a) => a.id === id);
        if (app) {
          setMatches((mPrev) => [
            {
              id: Date.now(),
              studentCaseId:
                app.applicantCaseId < 200 ? app.applicantCaseId : app.targetCaseId,
              tutorCaseId:
                app.applicantCaseId >= 200 ? app.applicantCaseId : app.targetCaseId,
              contactLine: "電話：+85260000000",
              createdAt: new Date().toISOString(),
            },
            ...mPrev,
          ]);
        }
      }
      return updated;
    });
  }, []);

  const value = useMemo<MockStore>(
    () => ({
      loggedIn,
      setLoggedIn,
      user,
      login,
      logout,
      contact,
      saveContact,
      telegramLinked,
      setTelegramLinked,
      ownCases,
      addOwnCase,
      updateOwnCase,
      applications,
      matches,
      sendApplication,
      respondApplication,
      lastHomeView,
      setLastHomeView,
      pendingReturn,
      setPendingReturn,
      authError,
      setAuthError,
      isPremium,
    }),
    [
      loggedIn,
      user,
      login,
      logout,
      contact,
      saveContact,
      telegramLinked,
      ownCases,
      addOwnCase,
      updateOwnCase,
      applications,
      matches,
      sendApplication,
      respondApplication,
      lastHomeView,
      pendingReturn,
      authError,
      isPremium,
    ],
  );

  return <MockContext.Provider value={value}>{children}</MockContext.Provider>;
}

export function useMockStore() {
  const ctx = useContext(MockContext);
  if (!ctx) throw new Error("useMockStore must be used within MockStoreProvider");
  return ctx;
}