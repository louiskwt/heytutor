export type HomeView = "student" | "tutor";

const KEY = "kasefy-home-view";

export function readHomeView(): HomeView {
  if (typeof window === "undefined") return "student";
  return window.localStorage.getItem(KEY) === "tutor" ? "tutor" : "student";
}

export function writeHomeView(view: HomeView) {
  window.localStorage.setItem(KEY, view);
}
