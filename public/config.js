/* The one place to change prices, limits, copy and the theme dictionary. Documented in docs/engineering/SETUP.md.
   Terms are [text, weight]. A trailing * matches any word ending. */
(function (root) {
  const config = {
    version: '0.3.1',
    brand: { first: 'signal', second: 'desk', workspace: 'Demo workspace' },
    pricing: { currency: 'INR', locale: 'en-IN', note: 'Per workspace, excluding GST. These are proposed launch prices, not yet tested with buyers.' },

    /* price: per month. analyses: per month, null means fair use. history: days a saved analysis is kept.
       unlocks: features this plan adds to the ones before it. Items marked planned are shown as not built yet. */
    plans: [
      { id: 'free', name: 'Free', price: 0, seats: 1, analyses: 3, history: 7, maxSaved: 3, unlocks: ['save'],
        who: 'For trying it out', includes: ['Themes with their comments', 'Decisions with reasons'], planned: [] },
      { id: 'individual', name: 'Individual', price: 799, seats: 1, analyses: 10, history: 30, maxSaved: 50, unlocks: ['brief'],
        who: 'For one product manager or founder', includes: ['Decision brief as PDF, text or copy'], planned: [] },
      { id: 'multi', name: 'Multi-user', price: 1999, seats: 3, analyses: 50, history: 90, maxSaved: 100, unlocks: [],
        who: 'For a small product pod', includes: [], planned: ['Shared workspace and comments', 'Shared briefs'] },
      { id: 'team', name: 'Team', price: 5999, seats: 10, analyses: null, history: 365, maxSaved: 200, unlocks: ['csv'],
        who: 'For an established product team', includes: ['CSV export'], planned: ['Roles', 'Selected integrations'] },
      { id: 'enterprise', name: 'Enterprise', price: 25000, seats: null, analyses: null, history: 365, maxSaved: 200, unlocks: [], contact: true,
        who: 'For larger or regulated organisations', includes: [], planned: ['SSO and SCIM', 'Audit logs and retention controls', 'SLA and dedicated support'] }
    ],

    /* Outcomes a person can record. done: how the result reads afterwards. */
    decisions: [
      { id: 'validate', label: 'Validate', done: 'Validate next', help: 'Talk to customers before building', needsReason: false },
      { id: 'accept', label: 'Accept', done: 'Accepted', help: 'The evidence is strong enough to plan it', needsReason: false },
      { id: 'defer', label: 'Defer', done: 'Deferred', help: 'Not now. Say what would bring it back', needsReason: true },
      { id: 'reject', label: 'Reject', done: 'Rejected', help: 'We won’t do this. Say why', needsReason: true }
    ],

    /* The only usage data that may leave the browser. The Worker enforces the same lists. */
    events: {
      names: ['landing_view', 'sample_loaded', 'feedback_pasted', 'comment_removed', 'analysis_started', 'analysis_completed', 'analysis_failed',
        'theme_opened', 'evidence_opened', 'evidence_moved', 'comment_joined', 'theme_renamed', 'theme_merged', 'theme_dismissed', 'theme_restored', 'decision_saved', 'analysis_saved',
        'brief_exported', 'csv_exported', 'paywall_viewed', 'plan_selected', 'checkout_started', 'subscription_started', 'workspace_returned', 'error_shown'],
      fields: ['sample', 'plan', 'seats', 'comments', 'themes', 'aside', 'masked', 'dropped', 'latency_ms', 'cost_inr', 'since_landing_ms', 'code', 'mentions', 'quotes',
        'to', 'status', 'evidence', 'checked', 'decisions', 'how', 'from', 'simulated', 'days', 'carried'],
      codes: ['free', 'individual', 'multi', 'team', 'enterprise', 'empty', 'few', 'many', 'long', 'total', 'script', 'promise', 'save', 'aside', 'new', 'theme', 'also',
        'validate', 'accept', 'defer', 'reject', 'copy', 'download', 'pdf', 'nav', 'limit', 'history', 'brief', 'csv'],
      batch: 20
    },
    limits: {
      minComments: 5, maxComments: 100, commentChars: 600, totalChars: 30000,
      nameChars: 60, reasonChars: 280
    },
    synthesis: { minScore: 2, minThemes: 3, maxThemes: 5, recurringAt: 2, quotesShown: 2 },
    flags: { save: true, brief: true, csv: true, eventLog: true, sendEvents: true },

    sample: [
      '“I have to export transactions one by one. Month-end takes forever.”',
      '“Can we get a CSV export for all transactions? Our finance team needs it every Friday.”',
      '“The dashboard is useful, but I cannot filter by date range. I still use spreadsheets.”',
      '“Please add bulk export. We spend hours downloading invoices individually.”',
      '“Would love to invite my accountant with read-only access.”',
      '“Date filters reset whenever I switch tabs. It makes reconciliation frustrating.”',
      '“Can you send a weekly report automatically? I currently build it manually.”',
      '“Need a way to export transaction history for a custom period.”'
    ],

    checks: [
      ['value', 'Value of the accounts asking'],
      ['severity', 'How badly it hurts them'],
      ['fit', 'Fit with our strategy'],
      ['effort', 'Effort to build']
    ],

    /* A comment with praise and none of the need words is set aside, not counted as a problem. */
    praise: ['love*', 'great', 'amazing', 'excellent', 'fantastic', 'awesome', 'perfect', 'brilliant', 'thank*', 'happy with'],
    needs: ['but', 'however', 'cannot', "can't", "couldn't", "doesn't", "don't", "won't", "isn't", 'not', 'no', 'need*', 'wish',
      'please', 'would', 'want*', 'missing', 'should', 'could', 'can we', 'can you', 'until', 'except', 'hard', 'slow*', 'confus*',
      'crash*', 'bug*', 'error*', 'fail*', 'broken', 'break*', 'frustrat*', 'annoy*', 'hate*', 'too', 'only', 'if'],

    /* "Never crashes" isn't a complaint. In themes marked negatable, a term right after a negator doesn't count.
       One word from negationGaps may stand between them. */
    negators: ['no', 'never', 'not', 'without', 'zero', "doesn't", "didn't", "hasn't", "haven't", "isn't", "don't"],
    negationGaps: ['any', 'more', 'a', 'been', 'really', 'that', 'very', 'at', 'single'],

    themes: [
      { id: 'export', label: 'Bulk export & downloads',
        terms: [['export*', 3], ['download*', 2], ['csv', 2], ['excel', 1], ['bulk', 2], ['one by one', 2], ['individually', 1]],
        outcome: 'Less time spent on repeated, manual exports.',
        questions: ['How often do teams export data, and for what?', 'Which formats and filters are essential?', 'Does this block a renewal or an expansion?'] },
      { id: 'reporting', label: 'Date filters & reporting',
        terms: [['filter*', 3], ['date range*', 2], ['date', 1], ['report', 2], ['reports', 2], ['reporting', 3], ['dashboard*', 2], ['chart*', 2], ['analytics', 2], ['weekly', 1], ['monthly', 1]],
        outcome: 'More questions answered inside the product instead of in spreadsheets.',
        questions: ['Which report do you rebuild by hand today?', 'Which date ranges do you need every week?', 'Who reads the report, and what do they decide from it?'] },
      { id: 'access', label: 'Team access & permissions',
        terms: [['invite*', 3], ['permission*', 3], ['read-only', 3], ['role', 2], ['roles', 3], ['access', 2], ['collaborat*', 2], ['teammate*', 2], ['share', 1], ['sharing', 1], ['approval*', 2]],
        outcome: 'More people from each account using the product safely.',
        questions: ['Who else needs access, and what should they never see?', 'How do you share this information today?', 'Would you pay for another seat to solve it?'] },
      { id: 'reliability', label: 'Bugs & reliability', negatable: true,
        terms: [['crash*', 3], ['bug', 3], ['bugs', 3], ['buggy', 3], ['error*', 3], ['broken', 3], ['fail*', 2], ["doesn't work", 3], ['doesnt work', 3], ["don't work", 3], ['dont work', 3], ['glitch*', 3], ['not working', 3], ['stopped working', 3], ['freez*', 3], ['froze', 3], ['outage*', 3], ['data loss', 3], ['disappear*', 2]],
        outcome: 'Fewer interrupted tasks and support tickets.',
        questions: ['What were you doing when it happened?', 'How often does it happen, and on which device?', 'What did it cost you the last time?'] },
      { id: 'speed', label: 'Speed & performance', negatable: true,
        terms: [['slow*', 3], ['sluggish', 3], ['lag*', 3], ['performance', 3], ['takes forever', 1], ['loading', 2], ['load time*', 3], ['timeout*', 3], ['timed out', 3], ['times out', 3]],
        outcome: 'Faster completion of everyday tasks.',
        questions: ['Which screen feels slowest, and how long do you wait?', 'Does it get worse with more data?', 'What do you do while you wait?'] },
      { id: 'integrations', label: 'Integrations & sync',
        terms: [['integrat*', 3], ['api', 3], ['webhook*', 3], ['zapier', 3], ['slack', 2], ['sync*', 2], ['quickbooks', 2], ['xero', 2], ['salesforce', 2], ['hubspot', 2], ['connect to', 2]],
        outcome: 'Less copying between tools.',
        questions: ['Which tool would you connect first, and why?', 'What do you copy across by hand today?', 'Must it be live, or is once a day enough?'] },
      { id: 'onboarding', label: 'Setup & ease of use',
        terms: [['confus*', 3], ['onboarding', 3], ['set up', 2], ['setup', 2], ['tutorial*', 3], ['documentation', 2], ['hard to', 2], ['unclear', 3], ['complicated', 3], ['intuitive', 2], ['learning curve', 3]],
        outcome: 'More new accounts reaching a first useful result.',
        questions: ['Where did you get stuck first?', 'What did you expect to happen there?', 'Who helped you, and how long did it take?'] },
      { id: 'alerts', label: 'Notifications & alerts',
        terms: [['notif*', 3], ['alert*', 3], ['remind*', 3]],
        outcome: 'Fewer missed deadlines and less checking by hand.',
        questions: ['What did you miss the last time?', 'Where should the alert reach you?', 'How many alerts would be too many?'] },
      { id: 'pricing', label: 'Pricing & billing',
        terms: [['pricing', 3], ['price*', 3], ['expensive', 3], ['billing', 3], ['billed', 3], ['refund*', 3], ['too much money', 3], ['cost', 2], ['costs', 2], ['cheaper', 3], ['subscription*', 2]],
        outcome: 'Fewer cancellations caused by price or billing surprises.',
        questions: ['What did you expect to pay, and why?', 'What would make the price feel fair?', 'What else did you compare it with?'] },
      { id: 'support', label: 'Customer support',
        terms: [['support team', 3], ['customer support', 3], ['customer service', 3], ['support', 2], ['ticket*', 2], ['no reply', 3], ['no response', 3], ['live chat', 3], ['response time*', 3]],
        outcome: 'Problems solved sooner, with fewer repeat contacts.',
        questions: ['What were you trying to solve when you contacted us?', 'How long did you wait?', 'What would have let you fix it yourself?'] },
      { id: 'mobile', label: 'Mobile experience',
        terms: [['mobile', 3], ['iphone*', 3], ['android', 3], ['ipad*', 3], ['on my phone', 3], ['ios', 3], ['tablet*', 2]],
        outcome: 'Key tasks finished away from a desk.',
        questions: ['Which task do you need on your phone?', 'Where are you when you need it?', 'Would a mobile website be enough?'] },
      { id: 'login', label: 'Sign-in & security',
        terms: [['log in', 3], ['login*', 3], ['sign in', 3], ['password*', 3], ['sso', 3], ['2fa', 3], ['two-factor', 3], ['locked out', 3], ['security', 2]],
        outcome: 'Fewer people blocked at the door.',
        questions: ['What stops you signing in?', 'Does your company require a certain sign-in method?', 'How often are you signed out?'] },
      { id: 'search', label: 'Search',
        terms: [['search*', 3], ["can't find", 2], ['cannot find', 2]],
        outcome: 'Less time hunting for the right record.',
        questions: ['What were you looking for?', 'What did you type?', 'How did you find it in the end?'] }
    ],

    /* Used for groups found by a shared word instead of the dictionary. */
    fallbackTheme: {
      outcome: 'Not clear yet. Read the comments and write your own.',
      questions: ['What were you trying to do when this came up?', 'How do you get around it today?', 'What happens if it never changes?']
    }
  };
  if (typeof module === 'object' && module.exports) module.exports = config;
  else root.SD_CONFIG = config;
})(typeof self !== 'undefined' ? self : this);
