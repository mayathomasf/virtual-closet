// Shared styles (Tailwind classes) used across the app. Change one here and
// every screen that uses it changes too, so this is the place to start when
// restyling. Colours, fonts and the page background live in app/globals.css
// (cream, lace, blush, petal, rose, rosewood, lavender, cocoa, mocha, latte).
//
// Use them like:  <button className={ui.buttonPrimaryFull}>
// or combined:    <p className={`mt-4 ${ui.errorText}`}>

const buttonBase =
  'rounded-full font-display font-semibold tracking-wide transition-colors disabled:cursor-not-allowed'
const primary = `${buttonBase} bg-rosewood text-lace shadow-sm hover:bg-cocoa disabled:opacity-50 disabled:hover:bg-rosewood`

// A soft pink shadow, so cards look like they float on the page
const softShadow = 'shadow-[0_4px_18px_rgba(163,93,110,0.10)]'

export const ui = {
  // ---- Page layout ----
  page: 'min-h-screen px-4 py-8 text-cocoa', // every logged-in page (the background is on <body>)
  card: `rounded-3xl border border-petal/70 bg-lace ${softShadow}`, // framed box on the page
  formCard: `mx-auto mt-8 max-w-md space-y-5 rounded-3xl border border-petal/70 bg-lace p-6 ${softShadow}`, // Add/Edit Item

  // ---- Text ----
  logo: 'font-script text-rosewood', // "Armoire"
  pageTitle: 'font-display text-xl font-semibold uppercase tracking-[0.18em] text-cocoa',
  // Small headings with a dotted line under them (e.g. the planner's category rows)
  sectionTitle:
    'border-b border-dotted border-rose pb-1 font-display text-sm font-semibold uppercase tracking-[0.18em] text-mocha',
  fieldLabel: 'font-display text-base font-semibold tracking-wide text-mocha',
  optional: 'font-sans text-xs font-normal italic tracking-normal text-latte', // "(optional)" after a label
  muted: 'text-sm text-mocha', // hints and empty states
  errorText: 'text-sm text-red-700',
  link: 'font-medium text-rosewood underline decoration-dotted underline-offset-4 hover:text-cocoa',

  // ---- Form fields ----
  input:
    'mt-1 w-full rounded-xl border border-petal bg-white/80 px-3 py-2 text-cocoa placeholder:text-latte outline-none transition focus:border-rose focus:ring-2 focus:ring-blush',

  // ---- Buttons (also used on <Link>s that look like buttons) ----
  buttonPrimaryFull: `${primary} w-full py-2.5 text-lg`, // the main action at the bottom of a form
  buttonPrimarySmall: `${primary} px-4 py-1.5 text-base`, // e.g. "+ Add Item", "+ Plan Outfit"
  buttonSecondary: `${buttonBase} border border-petal bg-lace px-4 py-1.5 text-base text-cocoa hover:bg-blush disabled:opacity-40`,
  buttonDangerFull: `${buttonBase} w-full border border-red-200 bg-lace py-2.5 text-lg text-red-700 hover:bg-red-50 disabled:opacity-50`,
} as const
