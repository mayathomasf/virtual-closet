// Shared styles (Tailwind classes) used across the app. Change one here and
// every screen that uses it changes too, so this is the place to start when
// restyling. Colours, fonts and the page background live in app/globals.css.
//
// Use them like:  <button className={ui.buttonPrimaryFull}>
// or combined:    <p className={`mt-4 ${ui.errorText}`}>

const buttonBase = 'rounded-lg font-medium transition-colors disabled:cursor-not-allowed'
const primary = `${buttonBase} bg-stone-900 text-white hover:bg-stone-700 disabled:opacity-50 disabled:hover:bg-stone-900`

export const ui = {
  // ---- Page layout ----
  page: 'min-h-screen bg-stone-100 px-4 py-8 text-stone-900', // every logged-in page
  card: 'rounded-2xl bg-white shadow-sm', // white box on the grey background
  formCard: 'mx-auto mt-8 max-w-md space-y-5 rounded-2xl bg-white p-6 shadow-sm', // Add/Edit Item

  // ---- Text ----
  pageTitle: 'text-lg font-semibold',
  fieldLabel: 'text-sm font-medium',
  optional: 'font-normal text-stone-400', // the "(optional)" after a label
  muted: 'text-sm text-stone-500', // hints and empty states
  errorText: 'text-sm text-red-700',
  link: 'font-medium text-stone-900 underline',

  // ---- Form fields ----
  input:
    'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900',

  // ---- Buttons (also used on <Link>s that look like buttons) ----
  buttonPrimaryFull: `${primary} w-full py-2`, // the main action at the bottom of a form
  buttonPrimarySmall: `${primary} px-3 py-1.5 text-sm`, // e.g. "+ Add Item", "+ Plan Outfit"
  buttonSecondary: `${buttonBase} border border-stone-300 bg-white px-3 py-1.5 text-sm font-normal text-stone-900 hover:bg-stone-50 disabled:opacity-40`,
  buttonDangerFull: `${buttonBase} w-full border border-red-200 bg-white py-2 text-red-700 hover:bg-red-50 disabled:opacity-50`,
} as const
