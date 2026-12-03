# Google Connected Reviews compliance record

**Plugin:** VanBlaisa Review Intelligence Lite 1.0.1
**Review date:** 3 August 2026  
**Integration:** Google Maps JavaScript API, Places library, `Place.fetchFields()`

## Purpose

The optional `[vanblaisa_google_reviews]` shortcode displays the reviews that Google Maps returns for one administrator-configured Place ID. It is a separate live source and is not an import into the local WordPress review library.

## Data sent to Google

Only after the configured loading condition is satisfied, the visitor's browser loads the Google Maps JavaScript API and requests Place fields using:

- the administrator-supplied browser API key;
- the administrator-supplied Place ID;
- the bounded Place field `reviews`;
- third-party `Place.attributions`, which Google returns with every Place request without adding it to the field list;
- ordinary browser and network request information available to Google.

Click-to-load is the default. Automatic loading requires an explicit administrator acknowledgement. The `vbril_google_reviews_can_load` filter can block the external load for consent-manager integration.

## Google data received and displayed

The browser may receive:

- Google-selected reviews in Google-provided order;
- exact localized and original review text;
- rating and publication/visit dates;
- author attribution (name, avatar and profile URI where supplied);
- optional individual-review and reporting URIs when supplied;
- third-party Place attributions.

The display includes visible `Google Maps` text attribution, keeps Google content in a visually distinct container, explains the ordering, and renders all attributable reviews in returned order. Optional author profile, individual-review and reporting links are displayed when Google supplies safe HTTPS URIs. The compact text form is used in the responsive attribution footer so it remains legible without crowding narrow 320px containers; it follows Google’s required capitalization, non-translation attribute, typography, size and permitted colours. A review is not rendered if the required author name cannot be rendered safely.

## Persisted data inventory

The plugin stores only locally owned configuration:

- enabled/disabled state;
- administrator-supplied browser API key;
- Place ID;
- click/automatic load mode and automatic-load acknowledgement;
- administrator-supplied local display heading.

The browser key is not treated as a secret; it is included in configured shortcode page markup and must be restricted in Google Cloud to authorised HTTP referrers and the required APIs.

## Prohibited persistence

Google-supplied review/place payloads are not sent back to WordPress and are not stored in:

- posts or post metadata;
- options or transients;
- object cache;
- files or logs;
- AJAX/REST payloads;
- localStorage, sessionStorage or IndexedDB;
- service-worker caches.

There is no PHP Places request and no server-side review proxy. Google review data exists only in JavaScript memory for the current page session.

## Source separation

Google Connected Reviews are excluded from:

- `varm_review` creation and local review queries;
- local moderation and editing;
- Review Intelligence calculations;
- local aggregate ratings;
- local Review JSON-LD schema;
- local exports, enrichment and public-submission workflows.

Historical records created by the former pre-release Lite importer are recognised only when both `_varm_source=google` and the exact 64-character SHA-256 `_varm_google_review_id` marker are present. They are excluded from Lite displays, intelligence and schema. An administrator may explicitly purge only those exact records with a capability and nonce protected action.

## Policy and privacy references

- Google Maps Platform Terms: https://cloud.google.com/maps-platform/terms
- Google Places policies and attribution requirements: https://developers.google.com/maps/documentation/places/web-service/policies
- Google Privacy Policy: https://policies.google.com/privacy
- WordPress.org Detailed Plugin Guidelines: https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/

The site administrator remains responsible for their Google Cloud project, billing, API/key restrictions, regional terms, privacy disclosure and any additional consent obligations.
