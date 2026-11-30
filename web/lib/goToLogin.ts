// Used when an API call answers 401 (the login ran out while a page was open).
// A full page load of /login, not a client-side move, so nothing from the
// logged-in session is left behind in the page.
export function goToLogin() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = '/login'
}
