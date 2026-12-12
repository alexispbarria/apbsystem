/**
 * APB SALES · Interactividad de Pantalla de Login v2.0
 * ============================================================================
 * - Selector sincronizado Modo Claro / Modo Oscuro (localStorage: apb-theme)
 * - Transicion fluida entre vistas: login | recovery | recovery-sent
 * - Detector de Bloq Mayus y estado de carga AJAX compatible con PrimeFaces
 */
(function () {
    'use strict';

    var THEME_STORAGE_KEY = 'apb-theme';
    var prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var MODE_LABELS = {
        'login': { icon: 'pi-lock', text: 'Iniciar Sesión' },
        'recovery': { icon: 'pi-key', text: 'Recuperar Acceso' },
        'recovery-sent': { icon: 'pi-check-circle', text: 'Solicitud Registrada' }
    };

    var ApbLogin = {

        init: function () {
            this.initTheme();
            this.initGrowlCleaner();
            this.initCapsLockDetector();
            this.syncAriaStates('login');
        },

        initGrowlCleaner: function () {
            var cleanContainer = function (root) {
                if (!root || !root.querySelectorAll) {
                    return;
                }
                var msgs = root.querySelectorAll('.ui-growl-message');
                for (var i = 0; i < msgs.length; i++) {
                    var title = msgs[i].querySelector('.ui-growl-title');
                    var para = msgs[i].querySelector('p');
                    if (title && para) {
                        var t = (title.textContent || '').trim();
                        var d = (para.textContent || '').trim();
                        if (!d || d === t) {
                            para.style.display = 'none';
                        }
                    }
                }
            };

            var observed = [];
            var attach = function (el) {
                if (!el || observed.indexOf(el) !== -1) {
                    return;
                }
                observed.push(el);
                cleanContainer(el);
                if (typeof window.MutationObserver !== 'undefined') {
                    var obs = new window.MutationObserver(function () {
                        cleanContainer(el);
                    });
                    obs.observe(el, { childList: true, subtree: true });
                }
            };

            var existing = document.querySelectorAll('.ui-growl');
            for (var i = 0; i < existing.length; i++) {
                attach(existing[i]);
            }

            if (typeof window.MutationObserver !== 'undefined' && document.body) {
                var bodyObs = new window.MutationObserver(function (mutations) {
                    for (var m = 0; m < mutations.length; m++) {
                        var added = mutations[m].addedNodes;
                        for (var n = 0; n < added.length; n++) {
                            var node = added[n];
                            if (node && node.nodeType === 1) {
                                if (node.classList && node.classList.contains('ui-growl')) {
                                    attach(node);
                                } else if (node.querySelectorAll) {
                                    var nested = node.querySelectorAll('.ui-growl');
                                    for (var k = 0; k < nested.length; k++) {
                                        attach(nested[k]);
                                    }
                                }
                            }
                        }
                    }
                });
                bodyObs.observe(document.body, { childList: true });
            }
        },

        getTheme: function () {
            var attr = document.documentElement.getAttribute('data-theme');
            if (attr === 'dark' || attr === 'light') {
                return attr;
            }
            try {
                return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
            } catch (e) {
                return 'light';
            }
        },

        applyTheme: function (theme) {
            var resolved = theme === 'dark' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', resolved);
            try {
                localStorage.setItem(THEME_STORAGE_KEY, resolved);
            } catch (e) {
                // Ignorar si almacenamiento local esta bloqueado
            }
            this.syncThemeButtons(resolved);
        },

        syncThemeButtons: function (theme) {
            var isDark = theme === 'dark';
            var buttons = document.querySelectorAll('.apb-login-theme-btn');
            for (var i = 0; i < buttons.length; i++) {
                var btn = buttons[i];
                btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
                btn.setAttribute('title', isDark ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro');
                var icon = btn.querySelector('.apb-login-theme-icon');
                var text = btn.querySelector('.apb-login-theme-text');
                if (icon) {
                    icon.className = 'apb-login-theme-icon pi ' + (isDark ? 'pi-sun' : 'pi-moon');
                }
                if (text) {
                    text.textContent = isDark ? 'Modo claro' : 'Modo oscuro';
                }
            }
        },

        initTheme: function () {
            var self = this;
            this.syncThemeButtons(this.getTheme());

            document.addEventListener('click', function (e) {
                var btn = e.target.closest('.apb-login-theme-btn');
                if (btn) {
                    e.preventDefault();
                    var next = self.getTheme() === 'dark' ? 'light' : 'dark';
                    self.applyTheme(next);
                }
            });
        },

        switchView: function (viewName) {
            var stage = document.getElementById('apbViewsStage');
            if (!stage) {
                return;
            }

            stage.setAttribute('data-active-view', viewName);
            this.syncAriaStates(viewName);
            this.updateModeChip(viewName);

            window.setTimeout(function () {
                if (viewName === 'login') {
                    var userInput = document.getElementById('loginForm:username');
                    if (userInput) {
                        userInput.focus();
                    }
                } else if (viewName === 'recovery') {
                    var recInput = document.getElementById('recoveryForm:recoveryIdentifier');
                    if (recInput) {
                        recInput.focus();
                    }
                }
            }, 220);
        },

        syncAriaStates: function (activeView) {
            var views = document.querySelectorAll('#apbViewsStage .apb-view');
            for (var i = 0; i < views.length; i++) {
                var isCurrent = views[i].getAttribute('data-view') === activeView;
                views[i].setAttribute('aria-hidden', isCurrent ? 'false' : 'true');
            }
        },

        updateModeChip: function (viewName) {
            var chipText = document.getElementById('apbModeChipText');
            var chipIcon = document.getElementById('apbModeChipIcon');
            var cfg = MODE_LABELS[viewName] || MODE_LABELS.login;

            if (chipText) {
                chipText.textContent = cfg.text;
            }
            if (chipIcon) {
                chipIcon.className = 'pi ' + cfg.icon;
            }
        },

        setLoading: function (type, isLoading) {
            var btnId = type === 'recovery' ? 'recoveryForm:btnRecovery' : 'loginForm:btnLogin';
            var btn = document.getElementById(btnId);
            if (!btn) {
                return;
            }

            var textSpan = btn.querySelector('.ui-button-text');
            var iconSpan = btn.querySelector('.ui-icon');

            if (isLoading) {
                if (!btn.dataset.originalText && textSpan) {
                    btn.dataset.originalText = textSpan.textContent;
                }
                if (!btn.dataset.originalIcon && iconSpan) {
                    btn.dataset.originalIcon = iconSpan.className;
                }
                btn.classList.add('is-loading');
                if (textSpan) {
                    textSpan.textContent = type === 'recovery' ? 'Enviando solicitud...' : 'Ingresando...';
                }
                if (iconSpan) {
                    iconSpan.className = 'ui-button-icon-right ui-icon ui-c pi pi-spinner';
                }
            } else {
                btn.classList.remove('is-loading');
                if (textSpan && btn.dataset.originalText) {
                    textSpan.textContent = btn.dataset.originalText;
                }
                if (iconSpan && btn.dataset.originalIcon) {
                    iconSpan.className = btn.dataset.originalIcon;
                }
            }
        },

        handleLoginComplete: function (xhr, status, args) {
            this.setLoading('login', false);
            if (status === 'error' || (args && (args.loginFailed || args.validationFailed))) {
                this.triggerShake();
            }
        },

        handleRecoveryComplete: function (xhr, status, args) {
            this.setLoading('recovery', false);
            if (args && args.recoverySuccess) {
                this.switchView('recovery-sent');
            } else if (status === 'error' || (args && (args.recoverySuccess === false || args.validationFailed))) {
                this.triggerShake();
            }
        },

        triggerShake: function () {
            var card = document.getElementById('apbAuthCard');
            if (!card || prefersReducedMotion) {
                return;
            }
            card.classList.remove('is-shaking');
            void card.offsetWidth;
            card.classList.add('is-shaking');
            window.setTimeout(function () {
                card.classList.remove('is-shaking');
            }, 460);
        },

        initCapsLockDetector: function () {
            var updateBadge = function (e) {
                var target = e.target;
                if (!target || !(target.classList.contains('ui-password-input') || target.type === 'password')) {
                    return;
                }
                var badge = document.getElementById('apbCapsLockBadge');
                if (!badge) {
                    return;
                }
                var capsOn = typeof e.getModifierState === 'function' && e.getModifierState('CapsLock');
                badge.classList.toggle('is-visible', !!capsOn);
            };

            document.addEventListener('keydown', updateBadge);
            document.addEventListener('keyup', updateBadge);
            document.addEventListener('focusout', function (e) {
                if (e.target && (e.target.classList.contains('ui-password-input') || e.target.type === 'password')) {
                    var badge = document.getElementById('apbCapsLockBadge');
                    if (badge) {
                        badge.classList.remove('is-visible');
                    }
                }
            });
        }
    };

    window.ApbLogin = ApbLogin;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            ApbLogin.init();
        });
    } else {
        ApbLogin.init();
    }
})();
