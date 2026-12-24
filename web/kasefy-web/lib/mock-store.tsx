"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEMO_EMAIL } from "./texts";
import {
  DEMO_USER_CASE,
  MOCK_APPLICATIONS,
  MOCK_MATCHES,
  SAMPLE_TUTOR_MATCH_COUNTS,
  SAMPLE_VIEW_COUNTS,
} from "./sample-data";
import { resolveAllCases } from "./resolve-case";
import { caseNumber } from "./format";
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
  savedNumbers: string[];
  isBookmarked: (number: string) => boolean;
  toggleBookmark: (number: string) => void;
  saveBookmark: (number: string) => void;
  viewCounts: Record<string, number>;
  recordCaseView: (number: string, viewerIsOwner: boolean) => void;
  tutorMatchCount: (ownerId?: string) => number | undefined;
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
  email: DEMO_EMAIL,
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
  const [savedByAccount, setSavedByAccount] = useState<Record<string, string[]>>({});
  const [viewCounts, setViewCounts] = useState<Record<string, number>>(SAMPLE_VIEW_COUNTS);
  const [tutorMatchCounts, setTutorMatchCounts] = useState<Record<string, number>>(
    SAMPLE_TUTOR_MATCH_COUNTS,
  );
  const isPremium = user?.isPremium ?? false;
  const savedNumbers = useMemo(
    () => (user ? (savedByAccount[user.email] ?? []) : []),
    [savedByAccount, user],
  );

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
    const owned = {
      ...caseRecord,
      ownerId: caseRecord.ownerId ?? user?.email,
    };
    setOwnCases((prev) => {
      const exists = prev.some(
        (item) => item.id === owned.id && item.kind === owned.kind,
      );
      if (exists) {
        return prev.map((item) =>
          item.id === owned.id && item.kind === owned.kind ? owned : item,
        );
      }
      return [...prev, owned];
    });
    const number = caseNumber(owned.id, owned.kind);
    setViewCounts((prev) => (number in prev ? prev : { ...prev, [number]: 0 }));
    if (owned.kind === "tutor" && owned.ownerId) {
      setTutorMatchCounts((prev) =>
        owned.ownerId! in prev ? prev : { ...prev, [owned.ownerId!]: 0 },
      );
    }
  }, [user]);

  const updateOwnCase = useCallback((caseRecord: CaseRecord) => {
    setOwnCases((prev) => {
      const exists = prev.some(
        (item) => item.id === caseRecord.id && item.kind === caseRecord.kind,
      );
      if (!exists) return [...prev, caseRecord];
      return prev.map((item) =>
        item.id === caseRecord.id && item.kind === caseRecord.kind
          ? caseRecord
          : item,
      );
    });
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

  const isBookmarked = useCallback(
    (number: string) => savedNumbers.includes(number.toUpperCase()),
    [savedNumbers],
  );

  const saveBookmark = useCallback(
    (number: string) => {
      if (!user) return;
      const key = number.toUpperCase();
      setSavedByAccount((prev) => {
        const current = prev[user.email] ?? [];
        if (current.includes(key)) return prev;
        return { ...prev, [user.email]: [key, ...current] };
      });
    },
    [user],
  );

  const toggleBookmark = useCallback(
    (number: string) => {
      if (!user) return;
      const key = number.toUpperCase();
      setSavedByAccount((prev) => {
        const current = prev[user.email] ?? [];
        const next = current.includes(key)
          ? current.filter((item) => item !== key)
          : [key, ...current];
        return { ...prev, [user.email]: next };
      });
    },
    [user],
  );

  const recordCaseView = useCallback((number: string, viewerIsOwner: boolean) => {
    if (viewerIsOwner) return;
    const key = number.toUpperCase();
    const sessionKey = `kasefy-viewed:${key}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(sessionKey)) return;
    if (typeof window !== "undefined") sessionStorage.setItem(sessionKey, "1");
    setViewCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
  }, []);

  const tutorMatchCount = useCallback(
    (ownerId?: string) => {
      if (!ownerId) return undefined;
      return tutorMatchCounts[ownerId];
    },
    [tutorMatchCounts],
  );

  const respondApplication = useCallback((id: number, action: "accept" | "decline") => {
    setApplications((prev) => {
      const app = prev.find((item) => item.id === id);
      if (!app || app.status === "accepted" || app.status === "declined") return prev;
      const updated = prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: action === "accept" ? ("accepted" as const) : ("declined" as const),
            }
          : item,
      );
      if (action === "accept") {
        const catalog = resolveAllCases(ownCases);
        const applicant = catalog.find((item) => item.id === app.applicantCaseId);
        const target = catalog.find((item) => item.id === app.targetCaseId);
        if (applicant && target) {
          const student = applicant.kind === "student" ? applicant : target;
          const tutor = applicant.kind === "tutor" ? applicant : target;
          setMatches((mPrev) => {
            if (mPrev.some((match) => match.studentCaseId === student.id && match.tutorCaseId === tutor.id)) {
              return mPrev;
            }
            return [
              {
                id: Date.now(),
                studentCaseId: student.id,
                tutorCaseId: tutor.id,
                contactLine: "電話：+85260000000",
                createdAt: new Date().toISOString(),
              },
              ...mPrev,
            ];
          });
          if (tutor.ownerId) {
            setTutorMatchCounts((counts) => ({
              ...counts,
              [tutor.ownerId!]: (counts[tutor.ownerId!] ?? 0) + 1,
            }));
          }
        }
      }
      return updated;
    });
  }, [ownCases]);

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
      savedNumbers,
      isBookmarked,
      toggleBookmark,
      saveBookmark,
      viewCounts,
      recordCaseView,
      tutorMatchCount,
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
      savedNumbers,
      isBookmarked,
      toggleBookmark,
      saveBookmark,
      viewCounts,
      recordCaseView,
      tutorMatchCount,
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