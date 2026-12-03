/** VanBlaisa Review Intelligence Lite — renderer-backed Display Builder. */
(() => {
    'use strict';

    const root = document.getElementById('vbril-builder');
    if (!root) return;

    const form = root.querySelector('#vbril-controls');
    const frame = root.querySelector('#vbril-preview');
    const initialTemplate = root.querySelector('#vbril-preview-template');
    const previewContent = root.querySelector('#vbril-preview-content');
    const state = root.querySelector('#vbril-dirty');
    const notice = root.querySelector('#vbril-notice');
    if (!form || !frame || !state || !notice) return;

    const modeKey = 'vbrilPreviewMode';
    const contentKey = 'vbrilPreviewContent';
    let timer;
    let request;
    let resizeObserver;
    let savedConfig = {...vbrilBuilder.saved};
    let currentPreset = savedConfig.display_preset || 'trust-grid';
    let drafts = {[currentPreset]: {...savedConfig}};

    // These controls describe site-owned collection/fallback behavior, not a
    // visual factory preset. Preserve them when switching or resetting presets.
    const siteOwnedFields = [
        'review_form_placement',
        'website_review_form_heading',
        'website_review_form_intro',
        'website_review_field_help_text',
        'website_review_button_label',
        'review_form_show_email',
        'review_form_match_display',
        'empty_state_mode',
        'empty_state_heading',
        'empty_state_message',
        'empty_state_button_label',
        'empty_state_button_url'
    ];

    const preserveSiteOwned = (target, source) => {
        const merged = {...(target || {})};
        siteOwnedFields.forEach(name => {
            if (source && Object.prototype.hasOwnProperty.call(source, name)) {
                merged[name] = source[name];
            }
        });
        return merged;
    };

    const names = () => [
        ...new Set(
            Array.from(form.elements)
                .filter(field => field.name)
                .map(field => field.name)
        )
    ];

    const readField = name => {
        const controls = [...form.querySelectorAll(`[name="${CSS.escape(name)}"]`)];
        if (!controls.length) return undefined;
        if (controls[0].type === 'radio') return controls.find(control => control.checked)?.value;
        if (controls[0].type === 'checkbox') return controls[0].checked;
        return controls[0].value;
    };

    const snapshot = () => Object.fromEntries(names().map(name => [name, readField(name)]));

    const applyConfig = config => {
        names().forEach(name => {
            if (!Object.prototype.hasOwnProperty.call(config, name)) return;
            const controls = [...form.querySelectorAll(`[name="${CSS.escape(name)}"]`)];
            controls.forEach(control => {
                if (control.type === 'radio') {
                    control.checked = control.value === String(config[name]);
                } else if (control.type === 'checkbox') {
                    control.checked = config[name] === true || config[name] === 1 || config[name] === '1';
                } else {
                    control.value = String(config[name] ?? '');
                }
            });
        });
    };

    const signature = config => JSON.stringify(
        Object.fromEntries(
            names().sort().map(name => {
                const field = form.querySelector(`[name="${CSS.escape(name)}"]`);
                const value = field?.type === 'checkbox' ? Boolean(config[name]) : String(config[name] ?? '');
                return [name, value];
            })
        )
    );

    const updateDirty = () => {
        const dirty = signature(snapshot()) !== signature(savedConfig);
        state.textContent = dirty ? 'Unsaved changes' : 'Saved';
        state.classList.toggle('is-dirty', dirty);
    };

    const body = action => {
        const data = new URLSearchParams(new FormData(form));
        data.set('action', action);
        data.set('nonce', vbrilBuilder.nonce);
        data.set('preview_content', previewContent?.value || 'actual');
        return data;
    };

    const message = (text, error = false) => {
        notice.hidden = false;
        notice.className = `notice inline ${error ? 'notice-error' : 'notice-success'}`;
        notice.textContent = text;
    };

    const previewDocument = content => {
        const assets = vbrilBuilder.previewAssets || {};
        const css = [assets.frontendCss, assets.controlsCss, assets.googleCss]
            .filter(Boolean)
            .map(url => `<link rel="stylesheet" href="${String(url).replace(/"/g, '&quot;')}">`)
            .join('');
        const scripts = [assets.frontendJs, assets.googleJs]
            .filter(Boolean)
            .map(url => `<script src="${String(url).replace(/"/g, '&quot;')}"><\/script>`)
            .join('');

        return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css}<style>html{background:#fff}body{margin:0;min-width:0;background:#fff}#vbril-preview-root{box-sizing:border-box;width:100%;min-width:0;padding:0}*{box-sizing:border-box}</style></head><body><main id="vbril-preview-root">${content}</main>${scripts}</body></html>`;
    };

    const fitFrame = () => {
        try {
            const doc = frame.contentDocument;
            if (!doc) return;
            const height = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight || 0, 320);
            frame.style.height = `${Math.min(height + 2, 5000)}px`;
        } catch (error) {
            // The preview is same-origin srcdoc; resizing failure must not block saving.
        }
    };

    const observeFrame = () => {
        if (resizeObserver) resizeObserver.disconnect();
        try {
            const doc = frame.contentDocument;
            if (!doc || !window.ResizeObserver) {
                fitFrame();
                return;
            }
            resizeObserver = new ResizeObserver(fitFrame);
            resizeObserver.observe(doc.documentElement);
            if (doc.body) resizeObserver.observe(doc.body);
            fitFrame();
        } catch (error) {
            fitFrame();
        }
    };

    const setPreviewHtml = html => {
        frame.setAttribute('aria-busy', 'true');
        frame.onload = () => {
            frame.removeAttribute('aria-busy');
            observeFrame();
        };
        frame.srcdoc = previewDocument(html || '');
    };

    const setMode = (mode, persist = false) => {
        if (!['desktop', 'tablet', 'mobile'].includes(mode)) return;
        frame.className = `vbril-preview-${mode}`;
        root.querySelectorAll('[data-width]').forEach(button => {
            const active = button.dataset.width === mode;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        if (persist) sessionStorage.setItem(modeKey, mode);
        window.setTimeout(fitFrame, 50);
    };

    const automaticMode = () => {
        if (window.innerWidth < 600) return 'mobile';
        if (window.innerWidth < 950) return 'tablet';
        return 'desktop';
    };

    const refresh = () => {
        if (request) request.abort();
        const controller = new AbortController();
        request = controller;
        frame.setAttribute('aria-busy', 'true');

        return fetch(vbrilBuilder.ajaxUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: body('vbril_preview'),
            signal: controller.signal
        })
            .then(response => response.json())
            .then(response => {
                if (!response.success) throw new Error(response.data?.message || 'Preview failed');
                setPreviewHtml(response.data.html);
            })
            .catch(error => {
                if (error.name !== 'AbortError') {
                    frame.removeAttribute('aria-busy');
                    message(error.message, true);
                }
            })
            .finally(() => {
                if (request === controller) request = null;
            });
    };

    const queueRefresh = () => {
        clearTimeout(timer);
        timer = window.setTimeout(refresh, 250);
    };

    setMode(sessionStorage.getItem(modeKey) || automaticMode());
    if (previewContent) {
        const storedContent = sessionStorage.getItem(contentKey);
        if (['actual', 'sample', 'google', 'empty'].includes(storedContent)) previewContent.value = storedContent;
    }
    applyConfig(savedConfig);
    updateDirty();
    if (!previewContent || previewContent.value === 'actual') {
        setPreviewHtml(initialTemplate?.innerHTML || '');
    } else {
        refresh();
    }

    form.addEventListener('input', event => {
        if (event.target.name === 'display_preset') return;
        drafts[currentPreset] = {...snapshot(), display_preset: currentPreset};
        updateDirty();
        queueRefresh();
    });

    form.querySelectorAll('[name="display_preset"]').forEach(field => {
        field.addEventListener('change', () => {
            const previous = {...snapshot(), display_preset: currentPreset};
            drafts[currentPreset] = previous;
            const target = field.value;
            let targetConfig;

            if (drafts[target]) targetConfig = drafts[target];
            else if (target === savedConfig.display_preset) targetConfig = savedConfig;
            else targetConfig = vbrilBuilder.presets[target];

            targetConfig = preserveSiteOwned(targetConfig, previous);
            currentPreset = target;
            drafts[target] = {...targetConfig, display_preset: target};
            applyConfig(drafts[target]);
            updateDirty();
            refresh();
        });
    });

    previewContent?.addEventListener('change', () => {
        sessionStorage.setItem(contentKey, previewContent.value);
        refresh();
    });

    root.querySelector('#vbril-save')?.addEventListener('click', event => {
        const button = event.currentTarget;
        button.disabled = true;
        fetch(vbrilBuilder.ajaxUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: body('vbril_save_builder')
        })
            .then(response => response.json())
            .then(response => {
                if (!response.success) throw new Error(response.data?.message || 'Save failed');
                if (!response.data?.persisted || !response.data?.config) {
                    throw new Error('The server did not verify that the display settings were persisted.');
                }
                savedConfig = {...response.data.config};
                currentPreset = savedConfig.display_preset;
                drafts[currentPreset] = {...savedConfig};
                applyConfig(savedConfig);
                updateDirty();
                message(`${response.data.message} Your display is ready to publish.`);
                return refresh();
            })
            .catch(error => message(error.message, true))
            .finally(() => {
                button.disabled = false;
                button.focus();
            });
    });

    root.querySelector('#vbril-reset')?.addEventListener('click', () => {
        drafts = {[savedConfig.display_preset]: {...savedConfig}};
        currentPreset = savedConfig.display_preset;
        applyConfig(savedConfig);
        updateDirty();
        refresh();
    });

    root.querySelector('#vbril-reset-preset')?.addEventListener('click', () => {
        const factory = {
            ...preserveSiteOwned(vbrilBuilder.presets[currentPreset], snapshot()),
            display_preset: currentPreset
        };
        drafts[currentPreset] = factory;
        applyConfig(factory);
        updateDirty();
        refresh();
    });

    root.querySelector('#vbril-copy')?.addEventListener('click', () => {
        navigator.clipboard.writeText(vbrilBuilder.shortcode)
            .then(() => message('Shortcode copied.'))
            .catch(() => window.prompt('Copy this shortcode:', vbrilBuilder.shortcode));
    });

    window.addEventListener('beforeunload', event => {
        if (signature(snapshot()) === signature(savedConfig)) return;
        event.preventDefault();
        event.returnValue = '';
    });

    root.querySelectorAll('[data-width]').forEach(button => {
        button.addEventListener('click', () => setMode(button.dataset.width, true));
    });
})();
