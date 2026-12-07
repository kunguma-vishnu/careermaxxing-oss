import type { HiringBoard } from '@/lib/hiring/types';

/**
 * Verified employer job boards — the seed list for the /hiring-now sync.
 *
 * Every entry here was verified live on 2026-08-18 by fetching the
 * provider's public job-board API (Greenhouse boards-api / Lever postings
 * / Ashby posting-api) and confirming BOTH that the board is live with
 * open jobs AND that the feed's own content (locations, titles, hosted
 * URLs) matches the intended company. The second check matters: board
 * tokens collide across unrelated companies — lever "porter" is a US
 * healthcare staffer (not Porter India), ashby "navi" is a SF startup
 * (not Navi India), ashby "leap" and greenhouse "wise" were similarly
 * different companies, all discovered and dropped during verification.
 * Candidates that 404'd or returned an empty board (Razorpay, Swiggy,
 * Zerodha, Zomato, Chargebee, BrowserStack, MoEngage, CleverTap,
 * Freshworks, Scaler and ~60 others use their own/other ATSes) were
 * dropped, not guessed at. Re-verify liveness AND identity before adding
 * a new entry — a wrong token is either a permanent silent fetch failure
 * or, worse, another company's jobs under our label.
 *
 * Global employers (Stripe, Databricks, GitLab…) are included deliberately:
 * they hire in India at scale, and the location normalizer buckets their
 * non-India openings as `non_india`, which the public page never shows —
 * a company only gets a card when it has live India-relevant roles.
 */
export const VERIFIED_BOARDS: HiringBoard[] = [
  { name: 'Airbnb', slug: 'airbnb', provider: 'greenhouse', boardToken: 'airbnb', website: 'https://airbnb.com' },
  { name: 'Atlan', slug: 'atlan', provider: 'ashby', boardToken: 'atlan', website: 'https://atlan.com' },
  { name: 'Coinbase', slug: 'coinbase', provider: 'greenhouse', boardToken: 'coinbase', website: 'https://coinbase.com' },
  { name: 'CRED', slug: 'cred', provider: 'lever', boardToken: 'cred', website: 'https://cred.club' },
  { name: 'Databricks', slug: 'databricks', provider: 'greenhouse', boardToken: 'databricks', website: 'https://databricks.com' },
  { name: 'DevRev', slug: 'devrev', provider: 'greenhouse', boardToken: 'devrev', website: 'https://devrev.ai' },
  { name: 'Druva', slug: 'druva', provider: 'greenhouse', boardToken: 'druva', website: 'https://druva.com' },
  { name: 'Elastic', slug: 'elastic', provider: 'greenhouse', boardToken: 'elastic', website: 'https://elastic.co' },
  { name: 'Flexport', slug: 'flexport', provider: 'greenhouse', boardToken: 'flexport', website: 'https://flexport.com' },
  { name: 'GitLab', slug: 'gitlab', provider: 'greenhouse', boardToken: 'gitlab', website: 'https://gitlab.com' },
  { name: 'Glance', slug: 'glance', provider: 'greenhouse', boardToken: 'glance', website: 'https://glance.com' },
  { name: 'Grafana Labs', slug: 'grafana-labs', provider: 'greenhouse', boardToken: 'grafanalabs', website: 'https://grafana.com' },
  { name: 'Groww', slug: 'groww', provider: 'greenhouse', boardToken: 'groww', website: 'https://groww.in' },
  { name: 'InMobi', slug: 'inmobi', provider: 'greenhouse', boardToken: 'inmobi', website: 'https://inmobi.com' },
  { name: 'Meesho', slug: 'meesho', provider: 'lever', boardToken: 'meesho', website: 'https://meesho.com' },
  { name: 'Mindtickle', slug: 'mindtickle', provider: 'lever', boardToken: 'mindtickle', website: 'https://mindtickle.com' },
  { name: 'MongoDB', slug: 'mongodb', provider: 'greenhouse', boardToken: 'mongodb', website: 'https://mongodb.com' },
  { name: 'Netradyne', slug: 'netradyne', provider: 'greenhouse', boardToken: 'netradyne', website: 'https://netradyne.com' },
  { name: 'Nium', slug: 'nium', provider: 'lever', boardToken: 'nium', website: 'https://nium.com' },
  { name: 'Notion', slug: 'notion', provider: 'ashby', boardToken: 'notion', website: 'https://notion.com' },
  { name: 'Observe.AI', slug: 'observe-ai', provider: 'greenhouse', boardToken: 'observeai', website: 'https://observe.ai' },
  { name: 'Okta', slug: 'okta', provider: 'greenhouse', boardToken: 'okta', website: 'https://okta.com' },
  { name: 'Paytm', slug: 'paytm', provider: 'lever', boardToken: 'paytm', website: 'https://paytm.com' },
  { name: 'PhonePe', slug: 'phonepe', provider: 'greenhouse', boardToken: 'phonepe', website: 'https://phonepe.com' },
  { name: 'Postman', slug: 'postman', provider: 'greenhouse', boardToken: 'postman', website: 'https://postman.com' },
  { name: 'Rubrik', slug: 'rubrik', provider: 'greenhouse', boardToken: 'rubrik', website: 'https://rubrik.com' },
  { name: 'Sarvam AI', slug: 'sarvam-ai', provider: 'ashby', boardToken: 'sarvam', website: 'https://sarvam.ai' },
  { name: 'Sigmoid', slug: 'sigmoid', provider: 'greenhouse', boardToken: 'sigmoid', website: 'https://sigmoid.com' },
  { name: 'Stripe', slug: 'stripe', provider: 'greenhouse', boardToken: 'stripe', website: 'https://stripe.com' },
  { name: 'Turing', slug: 'turing', provider: 'greenhouse', boardToken: 'turing', website: 'https://turing.com' },
  { name: 'Twilio', slug: 'twilio', provider: 'greenhouse', boardToken: 'twilio', website: 'https://twilio.com' },
  { name: 'Zenoti', slug: 'zenoti', provider: 'greenhouse', boardToken: 'zenoti', website: 'https://zenoti.com' },
  { name: 'Zeta', slug: 'zeta', provider: 'lever', boardToken: 'zeta', website: 'https://zeta.tech' },
];
