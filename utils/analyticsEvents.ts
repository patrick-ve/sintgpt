// Event names for Workers Analytics Engine. Queries filter on these names, so
// keep them stable. The server writes its own events; the browser may send
// only the client events, through POST /api/events.

export const SERVER_EVENTS = [
  'Generate poem',
  'Regenerate poem',
  'Poem generation failed',
  'Rate limited',
  'Proceed to payment',
  'Payments unavailable',
  'Poem aborted',
  'Payment verified',
  'Payment webhook',
  'Surprise ideas',
  'Surprise ideas failed',
  // Surprise ideas written after a poem for a visitor without Gezin or above
  // (server/utils/surpriseTeaser.ts; cost fields like Surprise ideas), and the
  // buyer who gets all 3 after paying.
  'Surprise teaser',
  'Surprise unlocked',
  'Gift claimed',
  // "Write first, then pay" (server/utils/poemPreview.ts): a poem written for a
  // free visitor without poems left (cost fields like Generate poem), and the
  // buyer who gets it after paying (detail new/expired, value = minutes).
  'Poem preview',
  'Poem unlocked',
  // A 5xx or an unhandled error on the server (server/plugins/logging.ts).
  'Server error',
  // The contact form (server/api/contact.post.ts); detail is the topic, or
  // why a message was refused or not sent. Never the message or the address.
  'Contact sent',
  'Contact refused',
  'Contact failed',
  // The customer survey (server/api/survey.post.ts); detail is with/no email
  // (value = questions answered), or why an answer was refused or not sent.
  // Never an answer or the address.
  'Survey sent',
  'Survey refused',
  'Survey failed',
  // The public MCP server (server/routes/mcp.ts); detail is the assistant
  // (chatgpt, claude, other). A connection, and a filled-in form link with the
  // poem settings and the coarse form use. Never the name or the fun facts.
  'MCP connect',
  'MCP tool',
] as const;

export const CLIENT_EVENTS = [
  'Page view',
  'Form started',
  'Form refused',
  'No poems left',
  'Poem ready',
  'Rate poem',
  'Edit poem',
  'Poem stream failed',
  // The page asks for the same poem again after a dropped connection
  // (detail network, with the retry number in value; or manual).
  'Poem retry',
  'Open poem from history',
  'Open history',
  'Delete poem',
  'Clear history',
  'Switch language',
  'Payment succeeded',
  'Payment returned',
  // Access back with a payment ID: detail modal (payment window), page (the
  // form on /herstel) or link (a /herstel#pay_… link from another device).
  'Access restored',
  'Restore failed',
  // A way to /herstel or to Dodo's customer portal (detail: modal, limit,
  // preview, footer, contact, portal), and the buyer's link for another
  // device (Restore link: open, copy, copy failed, mail).
  'Restore help',
  'Restore link',
  'Show payment modal',
  'Close payment modal',
  'Continue after payment',
  'Go to poem form',
  'Contact',
  // The line after a copy that offers the survey: shown, opened or dismissed.
  'Survey offer',
  'Sale offer',
  // "Write first, then pay": the start of the poem is on the page. Detail
  // visible/hidden (was the tab in view when it arrived) or restored (a
  // preview from before a reload or the payment page). The server's
  // "Poem preview" minus these is the visitors who left during the wait.
  'Preview shown',
  'PDF failed',
  'Copy failed',
  'Copy share link',
  'Copy to clipboard',
  'Save as PDF',
  'Share PDF',
  'Shared via WhatsApp',
  'Shared via Email',
  'Shared via Facebook',
  'Shared via share sheet',
  'Open shared poem',
  'Shared poem to form',
  'Scroll to poem form',
  'Scroll to FAQ',
  'Play video',
  'Show example',
  'Draw lootjes',
  'Show surprise ideas',
  // A/B test copy gate (utils/copyGate.ts): the browser got its group
  // (detail copy-gate:A or copy-gate:B), and a group-B visitor pressed copy or
  // PDF and got the payment window instead (detail copy or pdf).
  'Experiment',
  'Copy gate',
  'Open devtools',
  'New poem',
  // A script error in the browser (plugins/errors.client.ts); detail is the
  // error type and the start of its message, without quoted text.
  'Client error',
] as const;

export type ServerEventName = (typeof SERVER_EVENTS)[number];
export type ClientEventName = (typeof CLIENT_EVENTS)[number];
export type AnalyticsEventName = ServerEventName | ClientEventName;

/** What a client event may carry besides its name. Short, and never personal. */
export interface ClientEventProps {
  /** A fixed value such as a style or a referring domain, never visitor text. */
  detail?: string;
  /** A count, such as the number of people in a lootjes draw. */
  value?: number;
  /** Campaign tags from the landing URL (utm_source, utm_medium, utm_campaign). */
  source?: string;
  medium?: string;
  campaign?: string;
}

/** Campaign tags are lower case and short, so free text cannot get in. */
export const CAMPAIGN_PATTERN = /^[a-z0-9_.-]{1,40}$/;

export const DETAIL_MAX_LENGTH = 60;
export const DETAIL_PATTERN = /^[\p{L}\p{N} ._:/-]*$/u;
export const PATH_MAX_LENGTH = 200;
