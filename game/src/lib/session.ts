// The player's token. Kept in localStorage (not sessionStorage as in TechCare) so a
// player stays signed in across visits: their username is their identity.
const KEY = "santa-rush:token";

export const session = {
  get: () => localStorage.getItem(KEY),
  set: (token: string) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};
