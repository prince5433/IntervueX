export const ROLE_LABELS = {
  INTERVIEWER: "Interviewer",
  INTERVIEWEE: "Interviewee",
  UNASSIGNED: "Choose your role",
};

export function roleRedirect(role, pathname) {
  const matches = (route) => pathname === route || pathname.startsWith(`${route}/`);
  if (role === "UNASSIGNED" && !matches("/onboarding")) return "/onboarding";
  if (role === "INTERVIEWER" && ["/onboarding", "/explore", "/interviewers", "/appointments"].some(matches)) return "/dashboard";
  if (role === "INTERVIEWEE" && matches("/onboarding")) return "/explore";
  if (role === "INTERVIEWEE" && matches("/dashboard")) return "/appointments";
  return null;
}
