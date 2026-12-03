# Privacy and external services

VanBlaisa Review Intelligence Lite (VRI Lite) does not require an account, licence or telemetry connection to VanBlaisa.

## Local review submissions

The optional public form stores the submitted reviewer name, rating, review text and optional email address on the WordPress site for moderation. The email address is private review metadata and is not rendered publicly or included in schema. Abuse throttling uses a salted one-way HMAC derived from the source address; the raw address is not retained by the plugin solely for rate limiting.

## Google Connected Reviews

Google Connected Reviews is optional and uses the Google Maps JavaScript API and Places library. The administrator stores a Google Maps browser API key, a Place ID and local display preferences. The Cloud project must enable Maps JavaScript API, Places API and Places API (New), with billing active.

The default mode is **Click to load**. In that mode, the plugin renders a local notice and does not contact Google until the visitor clicks the load button. Administrators may deliberately enable automatic loading after acknowledging that the visitor's browser will contact Google when the review display loads.

When loaded, the visitor's browser sends the browser API key, Place ID and ordinary network/request information to Google, which may include the visitor's IP address, browser or user-agent information, page/referrer information and timing information. Google returns the available review and attribution fields directly to the browser.

The plugin does not transmit the returned Google review payload to WordPress and does not store Google-supplied review text, ratings, authors, photos, dates, URLs, place names, aggregate ratings, attributions or response payloads in posts, metadata, options, transients, files, logs, localStorage, sessionStorage or IndexedDB. The data exists only in JavaScript memory for the current page session.

Google reviews are visually and technically separate from locally owned reviews. They are excluded from local moderation, Review Intelligence, aggregate ratings, AI enrichment and schema.

The browser API key is included in the page markup on pages containing the configured Google review shortcode and is used only if Google Maps is loaded. Site administrators should restrict it in Google Cloud to authorised website referrers and only the APIs required by the integration.

Google Maps Platform Terms: https://cloud.google.com/maps-platform/terms

Google Places policies and attribution requirements: https://developers.google.com/maps/documentation/places/web-service/policies

Google Privacy Policy: https://policies.google.com/privacy

## Suggested privacy-policy wording

> This website may display reviews supplied live by Google Maps. By default, Google is contacted only after you choose to load those reviews; the site owner may instead configure automatic loading. When the Google review display loads, your browser sends the configured Place ID and browser API key, along with ordinary request data such as your IP address, browser information and page/referrer information, directly to Google. Google supplies the review and attribution content directly to your browser. VanBlaisa Review Intelligence Lite does not make a server-side Place Details REST request or store the Google review payload in WordPress. Google's privacy policy and Google Maps Platform terms apply.

The WordPress site owner remains responsible for determining whether additional consent controls or privacy disclosures are required for their jurisdiction and configuration. The `vbril_google_reviews_can_load` filter can be used to connect the display to a consent-management system.
