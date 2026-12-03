/**
 * VanBlaisa Review Intelligence Lite — local-review frontend behaviour.
 *
 * Handles local-review carousels, accessible full-review dialogs, and
 * duplicate public-form submissions. It does not send analytics or telemetry.
 */
(() => {
    'use strict';

    const initializeAll = () => {
        initializeCarousels();
        initializeReadMoreDialogs();
        initializeReviewForms();
    };

    const initializeCarousels = () => {
        document.querySelectorAll('.varm-layout-carousel').forEach(wrapper => {
            if (wrapper.dataset.vbrilCarouselReady === '1') return;

            const container = wrapper.querySelector('.varm-reviews-container');
            const previous = wrapper.querySelector('.varm-carousel-prev');
            const next = wrapper.querySelector('.varm-carousel-next');
            if (!container || !previous || !next) return;

            wrapper.dataset.vbrilCarouselReady = '1';
            const scrollAmount = () => {
                const card = container.querySelector('.varm-review-card');
                if (!card) return Math.max(container.clientWidth * 0.85, 280);
                const gap = Number.parseFloat(window.getComputedStyle(container).gap || '24') || 24;
                return card.getBoundingClientRect().width + gap;
            };

            previous.addEventListener('click', () => {
                container.scrollBy({ left: -scrollAmount(), behavior: 'smooth' });
            });
            next.addEventListener('click', () => {
                container.scrollBy({ left: scrollAmount(), behavior: 'smooth' });
            });
        });
    };

    const createReviewDialog = () => {
        const overlay = document.createElement('div');
        overlay.className = 'varm-review-modal-overlay';

        const dialog = document.createElement('div');
        dialog.className = 'varm-review-modal';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'varm-review-modal-title');

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'varm-review-modal-close';
        close.setAttribute('aria-label', 'Close review');
        close.textContent = '×';

        const title = document.createElement('h3');
        title.id = 'varm-review-modal-title';
        title.textContent = 'Full review';

        const content = document.createElement('div');
        content.className = 'varm-review-modal-content';

        dialog.append(close, title, content);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        return { overlay, close, content };
    };

    const initializeReadMoreDialogs = () => {
        const buttons = document.querySelectorAll('.varm-read-more');
        if (!buttons.length) return;

        let overlay = document.querySelector('.varm-review-modal-overlay');
        let close;
        let content;
        if (!overlay) {
            ({ overlay, close, content } = createReviewDialog());
        } else {
            close = overlay.querySelector('.varm-review-modal-close');
            content = overlay.querySelector('.varm-review-modal-content');
        }
        if (!close || !content || overlay.dataset.vbrilDialogReady === '1') return;
        overlay.dataset.vbrilDialogReady = '1';

        let lastFocus = null;
        const closeDialog = () => {
            overlay.classList.remove('is-open');
            document.body.style.overflow = '';
            if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
        };
        const openDialog = (text, sourceButton) => {
            lastFocus = sourceButton;
            content.textContent = text || '';
            overlay.classList.add('is-open');
            document.body.style.overflow = 'hidden';
            close.focus();
        };

        close.addEventListener('click', closeDialog);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) closeDialog();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && overlay.classList.contains('is-open')) closeDialog();
        });

        buttons.forEach(button => {
            if (button.dataset.vbrilReadMoreReady === '1') return;
            button.dataset.vbrilReadMoreReady = '1';
            button.addEventListener('click', () => openDialog(button.dataset.fullText || '', button));
        });
    };

    const initializeReviewForms = () => {
        document.querySelectorAll('[data-vbril-review-form="1"]').forEach(form => {
            if (form.dataset.vbrilFormReady === '1') return;
            form.dataset.vbrilFormReady = '1';
            form.addEventListener('submit', event => {
                if (form.dataset.previewForm === '1') {
                    event.preventDefault();
                    return;
                }
                const button = form.querySelector('[type="submit"]');
                if (!button || button.disabled) {
                    event.preventDefault();
                    return;
                }
                button.disabled = true;
                button.setAttribute('aria-busy', 'true');
            });
        });

        const success = document.querySelector('.varm-review-form-success');
        if (success && typeof success.focus === 'function') success.focus({ preventScroll: true });
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeAll);
    else initializeAll();
    document.addEventListener('varmPreviewUpdated', initializeAll);
})();
