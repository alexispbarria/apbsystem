/**
 * APB SALES · Interactividad global v2.0
 * ============================================================================
 * - Selector de tema Modo Claro / Modo Oscuro (persistido en localStorage)
 * - Pestanas accesibles en frontend (sin perder estado)
 * - Menus dropdown desde Topbar (clic, teclado ESC y cierre exterior)
 * - Drawer movil
 * - Formateador y validador en vivo de RUT (convencion xxxxxxxx-x)
 * - Escaner de codigo de barras por camara (WebJar html5-qrcode) + atajo F2
 */
(function () {
    'use strict';

    var THEME_STORAGE_KEY = 'apb-theme';
    var qrScannerInstance = null;
    var scannerRunning = false;
    var lastScanText = '';
    var lastScanTime = 0;

    var ApbApp = {

        init: function () {
            this.initTheme();
            this.initGrowlCleaner();
            this.initTabs();
            this.initDropdowns();
            this.initMobileNav();
            this.initRutInputs();
            this.initBarcodeShortcuts();
        },

        /* ==================================================================
           LIMPIADOR DE MENSAJES DUPLICADOS EN GROWL (summary === detail)
           ================================================================== */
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

        /* ==================================================================
           MODO CLARO / MODO OSCURO
           ================================================================== */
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

        applyTheme: function (theme, persist) {
            var resolved = theme === 'dark' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', resolved);
            if (persist !== false) {
                try {
                    localStorage.setItem(THEME_STORAGE_KEY, resolved);
                } catch (e) {
                    // Ignorar si almacenamiento local no esta disponible
                }
            }
            this.syncThemeButtons(resolved);
            try {
                window.dispatchEvent(new CustomEvent('apb:themechange', { detail: { theme: resolved } }));
            } catch (e) {
                // Compatibilidad basica
            }
        },

        toggleTheme: function () {
            var next = this.getTheme() === 'dark' ? 'light' : 'dark';
            this.applyTheme(next, true);
        },

        syncThemeButtons: function (theme) {
            var isDark = theme === 'dark';
            var buttons = document.querySelectorAll('.apb-theme-toggle');
            for (var i = 0; i < buttons.length; i++) {
                var btn = buttons[i];
                btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
                btn.setAttribute('title', isDark ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro');
                var icon = btn.querySelector('.apb-theme-toggle-icon');
                var text = btn.querySelector('.apb-theme-toggle-text');
                if (icon) {
                    icon.className = 'apb-theme-toggle-icon pi ' + (isDark ? 'pi-sun' : 'pi-moon');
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
                var btn = e.target.closest('.apb-theme-toggle');
                if (btn) {
                    e.preventDefault();
                    self.toggleTheme();
                }
            });
        },

        /* ==================================================================
           PESTANAS ACCESIBLES EN FRONTEND (data-apb-tabs)
           ================================================================== */
        initTabs: function () {
            document.addEventListener('click', function (e) {
                var btn = e.target.closest('[data-apb-tab-target]');
                if (!btn) {
                    return;
                }
                e.preventDefault();
                var group = btn.getAttribute('data-apb-tab-group');
                var targetId = btn.getAttribute('data-apb-tab-target');
                if (!group || !targetId) {
                    return;
                }

                var groupBtns = document.querySelectorAll('[data-apb-tab-group="' + group + '"][data-apb-tab-target]');
                for (var i = 0; i < groupBtns.length; i++) {
                    var isCurrent = groupBtns[i] === btn;
                    groupBtns[i].classList.toggle('is-active', isCurrent);
                    groupBtns[i].setAttribute('aria-selected', isCurrent ? 'true' : 'false');
                }

                var panels = document.querySelectorAll('[data-apb-tab-panel="' + group + '"]');
                for (var j = 0; j < panels.length; j++) {
                    var show = panels[j].id === targetId;
                    panels[j].hidden = !show;
                }
            });
        },

        /* ==================================================================
           MENUS DROPDOWN DESDE TOPBAR
           ================================================================== */
        initDropdowns: function () {
            var closeAll = function (except) {
                var openDropdowns = document.querySelectorAll('.apb-dropdown.is-open');
                for (var i = 0; i < openDropdowns.length; i++) {
                    if (openDropdowns[i] !== except) {
                        openDropdowns[i].classList.remove('is-open');
                        var trig = openDropdowns[i].querySelector('[aria-expanded]');
                        if (trig) {
                            trig.setAttribute('aria-expanded', 'false');
                        }
                    }
                }
            };

            document.addEventListener('click', function (e) {
                var trigger = e.target.closest('.apb-dropdown-trigger');
                if (trigger) {
                    e.preventDefault();
                    e.stopPropagation();
                    var parent = trigger.closest('.apb-dropdown');
                    if (!parent) {
                        return;
                    }
                    var willOpen = !parent.classList.contains('is-open');
                    closeAll(parent);
                    parent.classList.toggle('is-open', willOpen);
                    trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
                    return;
                }

                if (!e.target.closest('.apb-dropdown-menu')) {
                    closeAll(null);
                } else if (e.target.closest('.apb-dropdown-link')) {
                    window.setTimeout(function () {
                        closeAll(null);
                    }, 80);
                }
            });

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') {
                    closeAll(null);
                }
            });
        },

        /* ==================================================================
           NAVEGACION MOVIL
           ================================================================== */
        initMobileNav: function () {
            var toggle = document.getElementById('apbMobileToggle');
            var drawer = document.getElementById('apbMobileNav');
            if (!toggle || !drawer) {
                return;
            }
            toggle.addEventListener('click', function () {
                var isOpen = drawer.classList.toggle('is-open');
                toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            });
        },

        /* ==================================================================
           FORMATEO Y VALIDACION EN VIVO DE RUT (CONVENCION: xxxxxxxx-x)
           ================================================================== */
        formatRutValue: function (raw) {
            if (!raw) {
                return '';
            }
            var clean = raw.toUpperCase().replace(/[^0-9K]/g, '');
            if (clean.length > 9) {
                clean = clean.substring(0, 9);
            }
            if (clean.length <= 1) {
                return clean;
            }
            var body = clean.substring(0, clean.length - 1).replace(/K/g, '');
            var dv = clean.substring(clean.length - 1);
            if (!body) {
                return dv;
            }
            return body + '-' + dv;
        },

        validateRutModulo11: function (rutStr) {
            if (!/^\d{7,8}-[0-9K]$/.test(rutStr)) {
                return false;
            }
            var parts = rutStr.split('-');
            var num = parseInt(parts[0], 10);
            if (!num || num <= 0) {
                return false;
            }
            var dv = parts[1];
            var m = 0;
            var s = 1;
            for (; num !== 0; num = Math.floor(num / 10)) {
                s = (s + (num % 10) * (9 - (m++ % 6))) % 11;
            }
            var expected = s !== 0 ? String.fromCharCode(s + 47) : 'K';
            return dv === expected;
        },

        initRutInputs: function () {
            var self = this;

            var handleRutEvent = function (target) {
                var formatted = self.formatRutValue(target.value);
                if (target.value !== formatted) {
                    target.value = formatted;
                }

                var statusId = target.getAttribute('data-rut-status') || 'apbRutLiveStatus';
                var badge = document.getElementById(statusId);
                if (!badge) {
                    return;
                }

                if (!formatted) {
                    badge.className = 'apb-rut-live-badge';
                    badge.innerHTML = '<i class="pi pi-info-circle"></i><span>Formato: xxxxxxxx-x (sin puntos)</span>';
                } else if (self.validateRutModulo11(formatted)) {
                    badge.className = 'apb-rut-live-badge is-valid';
                    badge.innerHTML = '<i class="pi pi-check-circle"></i><span>RUT válido (' + formatted + ')</span>';
                } else if (/^\d{7,8}-[0-9K]$/.test(formatted)) {
                    badge.className = 'apb-rut-live-badge is-invalid';
                    badge.innerHTML = '<i class="pi pi-times-circle"></i><span>Dígito verificador incorrecto</span>';
                } else {
                    badge.className = 'apb-rut-live-badge';
                    badge.innerHTML = '<i class="pi pi-pencil"></i><span>Formato esperado: xxxxxxxx-x</span>';
                }
            };

            document.addEventListener('input', function (e) {
                if (e.target && e.target.classList && e.target.classList.contains('apb-rut-input')) {
                    handleRutEvent(e.target);
                }
            });

            document.addEventListener('blur', function (e) {
                if (e.target && e.target.classList && e.target.classList.contains('apb-rut-input')) {
                    handleRutEvent(e.target);
                }
            }, true);
        },

        /* ==================================================================
           ATAJO F2 + ESCANER DE CODIGO DE BARRAS POR CAMARA (html5-qrcode)
           ================================================================== */
        initBarcodeShortcuts: function () {
            var self = this;
            document.addEventListener('keydown', function (e) {
                if (e.key === 'F2') {
                    var input = document.getElementById('barcodeForm:barcodeInput');
                    if (input) {
                        e.preventDefault();
                        self.focusBarcodeInput();
                    }
                }
            });
        },

        focusBarcodeInput: function () {
            var input = document.getElementById('barcodeForm:barcodeInput');
            if (input) {
                input.focus();
                input.select();
            }
        },

        playBeep: function (ok) {
            try {
                var AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) {
                    return;
                }
                var ctx = new AudioCtx();
                var osc = ctx.createOscillator();
                var gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = ok ? 920 : 320;
                gain.gain.value = 0.08;
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start();
                osc.stop(ctx.currentTime + (ok ? 0.09 : 0.18));
            } catch (err) {
                // Silencioso si el navegador bloquea audio automatico
            }
        },

        toggleCameraScanner: function () {
            if (scannerRunning) {
                this.stopCameraScanner();
            } else {
                this.startCameraScanner();
            }
        },

        startCameraScanner: function () {
            var stage = document.getElementById('apbCameraStage');
            var statusEl = document.getElementById('apbCameraStatus');
            var btn = document.getElementById('apbCameraToggleBtn');

            if (!stage) {
                return;
            }
            stage.classList.add('is-active');

            if (typeof window.Html5Qrcode === 'undefined') {
                if (statusEl) {
                    statusEl.textContent = 'Librería html5-qrcode no cargada. Verifica Clean & Build de Maven.';
                }
                return;
            }

            if (statusEl) {
                statusEl.textContent = 'Iniciando cámara para lectura de códigos de barras...';
            }

            try {
                if (!qrScannerInstance) {
                    qrScannerInstance = new window.Html5Qrcode('apbQrReader');
                }
                var self = this;
                var config = {
                    fps: 10,
                    qrbox: { width: 280, height: 130 }
                };

                qrScannerInstance.start(
                    { facingMode: 'environment' },
                    config,
                    function (decodedText) {
                        var now = Date.now();
                        if (decodedText === lastScanText && (now - lastScanTime) < 1500) {
                            return;
                        }
                        lastScanText = decodedText;
                        lastScanTime = now;

                        if (statusEl) {
                            statusEl.textContent = 'Código detectado: ' + decodedText;
                        }
                        self.playBeep(true);

                        if (typeof window.rcCodigoBarraEscaneado === 'function') {
                            window.rcCodigoBarraEscaneado([{ name: 'scannedCode', value: decodedText }]);
                        }
                    },
                    function () {
                        // Frame sin lectura
                    }
                ).then(function () {
                    scannerRunning = true;
                    if (statusEl) {
                        statusEl.textContent = 'Cámara activa · Apunta al código de barras del producto.';
                    }
                    if (btn) {
                        btn.innerHTML = '<i class="pi pi-times"></i><span>Detener cámara</span>';
                    }
                }).catch(function (err) {
                    scannerRunning = false;
                    if (statusEl) {
                        statusEl.textContent = 'No se pudo acceder a la cámara (' + err + '). Puedes usar el lector USB o escribir el código.';
                    }
                });
            } catch (ex) {
                if (statusEl) {
                    statusEl.textContent = 'Error al inicializar cámara: ' + ex.message;
                }
            }
        },

        stopCameraScanner: function () {
            var stage = document.getElementById('apbCameraStage');
            var btn = document.getElementById('apbCameraToggleBtn');

            if (qrScannerInstance && scannerRunning) {
                qrScannerInstance.stop().then(function () {
                    scannerRunning = false;
                    if (stage) { stage.classList.remove('is-active'); }
                    if (btn) { btn.innerHTML = '<i class="pi pi-camera"></i><span>Cámara</span>'; }
                }).catch(function () {
                    scannerRunning = false;
                    if (stage) { stage.classList.remove('is-active'); }
                    if (btn) { btn.innerHTML = '<i class="pi pi-camera"></i><span>Cámara</span>'; }
                });
            } else {
                scannerRunning = false;
                if (stage) { stage.classList.remove('is-active'); }
                if (btn) { btn.innerHTML = '<i class="pi pi-camera"></i><span>Cámara</span>'; }
            }
        }
    };

    window.ApbApp = ApbApp;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            ApbApp.init();
        });
    } else {
        ApbApp.init();
    }
})();
