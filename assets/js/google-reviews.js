/**
 * VanBlaisa Review Intelligence Lite — live Google Connected Reviews.
 *
 * Google review payloads remain in browser memory only. Display styling is
 * inherited from the same saved Display Builder configuration and frontend
 * renderer classes used by local reviews.
 */
(() => {
    'use strict';

    const SELECTOR = '[data-vbril-google-reviews="1"]';
    const state = window.vbrilGoogleReviewsState = window.vbrilGoogleReviewsState || {
        loader: null,
        callbackName: '',
        authFailure: false,
        authReject: null,
    };
    const messages = window.vbrilGoogleReviews || {};

    const safeHttpsUrl = value => {
        if (typeof value !== 'string' || !value) return '';
        try {
            const url = new URL(value, window.location.href);
            return url.protocol === 'https:' ? url.href : '';
        } catch (error) {
            return '';
        }
    };

    const element = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (typeof text === 'string') node.textContent = text;
        return node;
    };

    const externalLink = (url, text, className) => {
        const safe = safeHttpsUrl(url);
        if (!safe) return null;
        const link = element('a', className || '', text || safe);
        link.href = safe;
        link.target = '_blank';
        link.rel = 'noopener noreferrer nofollow';
        return link;
    };

    const resetLoader = () => {
        state.loader = null;
        state.callbackName = '';
        state.authReject = null;
    };

    const installAuthFailureHandler = () => {
        if (window.__vbrilGoogleAuthHandlerInstalled) return;
        window.__vbrilGoogleAuthHandlerInstalled = true;
        const previous = typeof window.gm_authFailure === 'function' ? window.gm_authFailure : null;
        window.gm_authFailure = () => {
            state.authFailure = true;
            if (typeof state.authReject === 'function') {
                state.authReject(new Error('Google Maps authentication failed. Check browser-key restrictions, enabled APIs and billing.'));
            }
            if (previous) {
                try { previous(); } catch (error) { /* Preserve the prior handler without breaking this integration. */ }
            }
        };
    };

    const loadGoogleMaps = apiKey => {
        if (window.google && window.google.maps && typeof window.google.maps.importLibrary === 'function') {
            return Promise.resolve(window.google.maps);
        }
        if (state.loader) return state.loader;

        installAuthFailureHandler();
        state.authFailure = false;
        state.loader = new Promise((resolve, reject) => {
            state.authReject = reject;
            const existing = document.querySelector('script[data-vbril-google-maps="1"]');
            if (existing) {
                existing.addEventListener('load', () => {
                    if (window.google && window.google.maps && typeof window.google.maps.importLibrary === 'function') {
                        resolve(window.google.maps);
                    } else {
                        reject(new Error('Google Maps API loaded without importLibrary.'));
                    }
                }, { once: true });
                existing.addEventListener('error', () => reject(new Error('Google Maps API failed to load.')), { once: true });
                return;
            }

            const callbackName = '__vbrilGoogleMapsReady_' + Math.random().toString(36).slice(2);
            state.callbackName = callbackName;
            window[callbackName] = () => {
                try {
                    if (state.authFailure) {
                        reject(new Error('Google Maps authentication failed. Check browser-key restrictions, enabled APIs and billing.'));
                    } else if (window.google && window.google.maps && typeof window.google.maps.importLibrary === 'function') {
                        resolve(window.google.maps);
                    } else {
                        reject(new Error('Google Maps API is unavailable.'));
                    }
                } finally {
                    try { delete window[callbackName]; } catch (error) { window[callbackName] = undefined; }
                    state.callbackName = '';
                }
            };

            const params = new URLSearchParams({
                key: apiKey,
                loading: 'async',
                v: 'weekly',
                callback: callbackName,
                auth_referrer_policy: 'origin',
                libraries: 'places',
            });
            const script = document.createElement('script');
            script.src = 'https://maps.googleapis.com/maps/api/js?' + params.toString();
            script.async = true;
            script.defer = true;
            script.dataset.vbrilGoogleMaps = '1';
            script.referrerPolicy = 'strict-origin-when-cross-origin';
            script.onerror = () => {
                try { delete window[callbackName]; } catch (error) { window[callbackName] = undefined; }
                script.remove();
                resetLoader();
                reject(new Error('Google Maps API failed to load.'));
            };
            document.head.appendChild(script);
        }).catch(error => {
            resetLoader();
            throw error;
        });

        return state.loader;
    };

    const formatMessage = (template, value) => String(template || '').replace('%s', String(value));

    const reviewDate = review => {
        if (review && review.publishTime instanceof Date && !Number.isNaN(review.publishTime.getTime())) {
            const time = element('time', '', review.relativePublishTimeDescription || review.publishTime.toLocaleDateString());
            time.dateTime = review.publishTime.toISOString();
            return time;
        }
        if (review && typeof review.relativePublishTimeDescription === 'string' && review.relativePublishTimeDescription.trim()) {
            return document.createTextNode(review.relativePublishTimeDescription.trim());
        }
        return null;
    };

    /**
     * Return null unless the required author name and every supplied author URI
     * can be displayed safely.
     */
    const renderHeader = review => {
        const attribution = review && review.authorAttribution;
        if (!attribution || typeof attribution.displayName !== 'string' || !attribution.displayName.trim()) return null;

        const rawPhoto = typeof attribution.photoURI === 'string' ? attribution.photoURI : '';
        const rawProfile = typeof attribution.uri === 'string' ? attribution.uri : '';
        const photoUrl = rawPhoto ? safeHttpsUrl(rawPhoto) : '';
        const profileUrl = rawProfile ? safeHttpsUrl(rawProfile) : '';
        if ((rawPhoto && !photoUrl) || (rawProfile && !profileUrl)) return null;

        const header = element('div', 'varm-card-header vbril-google-review__author');
        const avatar = element('div', 'varm-reviewer-avatar');
        if (photoUrl) {
            const image = document.createElement('img');
            image.src = photoUrl;
            image.alt = '';
            image.loading = 'lazy';
            image.referrerPolicy = 'strict-origin-when-cross-origin';
            avatar.appendChild(image);
        } else {
            const fallback = element('div', 'varm-avatar-placeholder', attribution.displayName.trim().charAt(0).toUpperCase());
            fallback.setAttribute('aria-hidden', 'true');
            avatar.appendChild(fallback);
        }
        header.appendChild(avatar);

        const identity = element('div', 'varm-reviewer-info vbril-google-review__identity');
        const authorLink = profileUrl
            ? externalLink(profileUrl, attribution.displayName.trim(), 'varm-reviewer-name vbril-google-review__author-name')
            : null;
        identity.appendChild(authorLink || element('span', 'varm-reviewer-name vbril-google-review__author-name', attribution.displayName.trim()));

        const dateNode = reviewDate(review);
        if (dateNode) {
            const date = element('span', 'varm-review-date vbril-google-review__date');
            date.appendChild(dateNode);
            identity.appendChild(date);
        }
        if (review && Number.isInteger(review.visitDateYear) && Number.isInteger(review.visitDateMonth)) {
            const visit = new Date(Date.UTC(review.visitDateYear, review.visitDateMonth, 1));
            if (!Number.isNaN(visit.getTime())) {
                identity.appendChild(element(
                    'span',
                    'varm-review-date vbril-google-review__visit',
                    (messages.visited || 'Visited') + ' ' + visit.toLocaleDateString(undefined, { year: 'numeric', month: 'long', timeZone: 'UTC' })
                ));
            }
        }

        header.appendChild(identity);
        return header;
    };

    const renderStars = rating => {
        const numeric = Math.max(0, Math.min(5, Number(rating) || 0));
        const wrapper = element('div', 'varm-star-rating vbril-google-review__rating');
        wrapper.setAttribute('aria-label', formatMessage(messages.ratingLabel || 'Rated %s out of 5 stars', numeric.toFixed(1)));

        for (let index = 1; index <= 5; index += 1) {
            const filled = index <= Math.round(numeric);
            const star = element('span', 'varm-star ' + (filled ? 'varm-star-filled' : 'varm-star-empty'), '★');
            star.setAttribute('aria-hidden', 'true');
            wrapper.appendChild(star);
        }
        wrapper.appendChild(element('span', 'vbril-google-review__rating-value', numeric.toFixed(1)));
        return wrapper;
    };

    const renderReviewText = (card, review) => {
        const localized = typeof review.text === 'string' ? review.text : '';
        const original = typeof review.originalText === 'string' ? review.originalText : '';
        const hasLocalized = Boolean(localized.trim());
        const hasOriginal = Boolean(original.trim());
        const shown = hasLocalized ? localized : (hasOriginal ? original : '');
        if (!shown) return;

        const wrapper = element('div', 'varm-review-text vbril-google-review__text');
        const body = element('div', 'varm-text-original', shown);
        const language = hasLocalized ? review.textLanguageCode : review.originalTextLanguageCode;
        if (typeof language === 'string' && language.trim()) body.lang = language.trim();
        wrapper.appendChild(body);

        if (hasLocalized && hasOriginal && localized !== original) {
            wrapper.appendChild(element('p', 'vbril-google-review__translation', messages.translated || 'Google Maps translated this review.'));
            const details = element('details', 'vbril-google-review__original');
            details.appendChild(element('summary', '', messages.showOriginal || 'Show original review text'));
            const originalBody = element('div', 'vbril-google-review__original-text', original);
            if (typeof review.originalTextLanguageCode === 'string' && review.originalTextLanguageCode.trim()) {
                originalBody.lang = review.originalTextLanguageCode.trim();
            }
            details.appendChild(originalBody);
            wrapper.appendChild(details);
        }
        card.appendChild(wrapper);
    };

    const renderReview = review => {
        if (!review || typeof review !== 'object') return null;
        const header = renderHeader(review);
        if (!header) return null;

        const card = element('article', 'varm-review-card vbril-google-review');
        card.appendChild(element('div', 'varm-card-glow'));
        card.appendChild(header);
        if (typeof review.rating === 'number') card.appendChild(renderStars(review.rating));
        renderReviewText(card, review);

        const footer = element('div', 'varm-card-footer vbril-google-review__actions');
        footer.appendChild(element('span', 'varm-review-source-label', 'Google Maps review'));

        const links = element('span', 'vbril-google-review__action-links');
        const sourceUrl = safeHttpsUrl(review.googleMapsURI || '');
        const reviewLink = sourceUrl ? externalLink(sourceUrl, messages.viewReview || 'View this review on Google Maps', 'varm-review-source-link') : null;
        if (reviewLink) links.appendChild(reviewLink);
        const flagLink = externalLink(review.flagContentURI || '', messages.report || 'Report this review to Google', 'varm-review-source-link');
        if (flagLink) links.appendChild(flagLink);
        if (links.childNodes.length) footer.appendChild(links);
        card.appendChild(footer);
        return card;
    };

    const renderAttributions = place => {
        const footer = element('div', 'vbril-google-reviews__attribution');
        const googleMaps = element('span', 'vbril-google-maps-attribution', 'Google Maps');
        googleMaps.setAttribute('translate', 'no');
        footer.appendChild(googleMaps);

        const attributions = Array.isArray(place.attributions) ? place.attributions : [];
        attributions.forEach(item => {
            if (typeof item === 'string' && item.trim()) {
                footer.appendChild(document.createTextNode(' · ' + item.trim()));
                return;
            }
            if (!item || typeof item.provider !== 'string' || !item.provider.trim()) return;
            footer.appendChild(document.createTextNode(' · '));
            const provider = externalLink(item.providerURI || '', item.provider.trim(), 'vbril-google-provider');
            footer.appendChild(provider || document.createTextNode(item.provider.trim()));
        });
        return footer;
    };

    const renderControls = root => {
        if (!root.classList.contains('varm-layout-carousel') || root.dataset.navigation !== '1') return null;
        const controls = element('div', 'varm-carousel-controls');
        controls.setAttribute('aria-label', 'Google review carousel controls');
        const previous = element('button', 'varm-carousel-btn varm-carousel-prev', '‹');
        previous.type = 'button';
        previous.setAttribute('aria-label', 'Previous reviews');
        const next = element('button', 'varm-carousel-btn varm-carousel-next', '›');
        next.type = 'button';
        next.setAttribute('aria-label', 'Next reviews');
        controls.append(previous, next);
        return controls;
    };

    const showEmptyFallback = (root, fallback) => {
        if (root.dataset.emptyMode === 'hidden') {
            root.hidden = true;
            return;
        }
        root.hidden = false;
        if (fallback) fallback.hidden = false;
    };

    const renderPlace = (root, place) => {
        const content = root.querySelector('.vbril-google-reviews__content');
        const placeholder = root.querySelector('.vbril-google-reviews__placeholder');
        const status = root.querySelector('.vbril-google-reviews__status');
        const fallback = root.querySelector('.vbril-google-reviews__fallback');
        const titleNode = root.querySelector('.vbril-google-reviews__title');
        const reviews = Array.isArray(place.reviews) ? place.reviews : [];
        const grid = element('div', 'varm-reviews-container vbril-google-reviews__grid');

        reviews.forEach(review => {
            const card = renderReview(review);
            if (card) grid.appendChild(card);
        });

        content.replaceChildren();
        placeholder.hidden = true;
        status.textContent = '';
        root.dataset.vbrilState = 'loaded';

        if (!grid.childNodes.length) {
            content.hidden = true;
            showEmptyFallback(root, fallback);
            document.dispatchEvent(new CustomEvent('varmPreviewUpdated'));
            root.dispatchEvent(new CustomEvent('vbrilGoogleReviewsLoaded', { bubbles: true, detail: { count: 0 } }));
            return;
        }

        const heading = element('div', 'vbril-google-reviews__heading');
        if (titleNode && titleNode.textContent.trim()) {
            heading.appendChild(element('h3', 'varm-section-title vbril-google-reviews__place-name', titleNode.textContent.trim()));
        }
        heading.appendChild(element('p', 'varm-section-subtitle vbril-google-reviews__selection', messages.selectionNotice || 'Reviews are selected and ordered by Google Maps.'));
        content.appendChild(heading);

        const controls = renderControls(root);
        if (controls && grid.childNodes.length > 1) content.appendChild(controls);
        content.appendChild(grid);

        const links = element('div', 'vbril-google-reviews__place-links');
        const reviewsUri = place.googleMapsLinks && place.googleMapsLinks.reviewsURI ? place.googleMapsLinks.reviewsURI : place.googleMapsURI;
        const allLink = externalLink(reviewsUri || '', messages.viewAll || 'View all reviews on Google Maps');
        if (allLink) links.appendChild(allLink);
        if (links.childNodes.length) content.appendChild(links);

        content.appendChild(renderAttributions(place));
        content.hidden = false;
        root.hidden = false;
        if (fallback) fallback.hidden = true;

        document.dispatchEvent(new CustomEvent('varmPreviewUpdated'));
        root.dispatchEvent(new CustomEvent('vbrilGoogleReviewsLoaded', { bubbles: true, detail: { count: grid.childNodes.length } }));
    };

    const previewPlace = () => ({
        reviews: [
            {
                authorAttribution: { displayName: 'Alex Morgan' },
                rating: 5,
                relativePublishTimeDescription: '2 months ago',
                text: 'Professional, clear and responsive from the first conversation through to completion.',
            },
            {
                authorAttribution: { displayName: 'Jordan Lee' },
                rating: 5,
                relativePublishTimeDescription: '4 months ago',
                text: 'A polished experience and excellent communication throughout.',
            },
            {
                authorAttribution: { displayName: 'Priya Nair' },
                rating: 4,
                relativePublishTimeDescription: '6 months ago',
                text: 'The team made every step straightforward and delivered exactly what was promised.',
            },
        ],
        attributions: [],
    });

    const loadContainer = async root => {
        if (!root || root.dataset.vbrilState === 'loading' || root.dataset.vbrilState === 'loaded') return;
        if (root.dataset.canLoad !== '1') return;

        const status = root.querySelector('.vbril-google-reviews__status');
        const button = root.querySelector('.vbril-google-reviews__load');
        const fallback = root.querySelector('.vbril-google-reviews__fallback');
        root.hidden = false;
        if (fallback) fallback.hidden = true;
        root.dataset.vbrilState = 'loading';
        if (button) {
            button.disabled = true;
            button.setAttribute('aria-busy', 'true');
        }
        if (status) status.textContent = messages.loading || 'Loading reviews from Google Maps…';

        try {
            if (root.dataset.previewSample === '1') {
                renderPlace(root, previewPlace());
                return;
            }

            const key = root.dataset.apiKey || '';
            const placeId = root.dataset.placeId || '';
            await loadGoogleMaps(key);
            const library = await window.google.maps.importLibrary('places');
            if (!library || typeof library.Place !== 'function') throw new Error('Google Places library is unavailable.');
            const place = new library.Place({ id: placeId });
            await place.fetchFields({ fields: ['reviews'] });
            renderPlace(root, place);
        } catch (error) {
            root.dataset.vbrilState = 'error';
            const baseMessage = messages.error || 'Google reviews could not be loaded.';
            const detail = error && typeof error.message === 'string' ? error.message.trim() : '';
            if (status) status.textContent = root.dataset.debug === '1' && detail ? baseMessage + ' ' + detail : baseMessage;
            showEmptyFallback(root, fallback);
            document.dispatchEvent(new CustomEvent('varmPreviewUpdated'));
            if (button) {
                button.disabled = false;
                button.removeAttribute('aria-busy');
                button.textContent = messages.retry || 'Try again';
            }
            root.dispatchEvent(new CustomEvent('vbrilGoogleReviewsError', { bubbles: true, detail: { code: 'google_reviews_unavailable' } }));
        }
    };

    const initialize = root => {
        if (!root || root.dataset.vbrilInitialized === '1') return;
        root.dataset.vbrilInitialized = '1';
        const button = root.querySelector('.vbril-google-reviews__load');
        if (button) button.addEventListener('click', () => loadContainer(root));
        if (root.dataset.previewSample === '1' || (root.dataset.loadMode === 'automatic' && root.dataset.canLoad === '1')) {
            loadContainer(root);
        }
    };

    const initializeAll = scope => {
        (scope || document).querySelectorAll(SELECTOR).forEach(initialize);
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => initializeAll(document));
    else initializeAll(document);

    document.addEventListener('vbrilGoogleReviewsRefresh', event => initializeAll(event.detail && event.detail.root ? event.detail.root : document));
})();
