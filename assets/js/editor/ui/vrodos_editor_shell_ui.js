'use strict';

window.VRODOS = window.VRODOS || {};
VRODOS.editor = VRODOS.editor || {};
VRODOS.ui = VRODOS.ui || {};

(function initVrodosEditorShellUi() {
    const SHELL_IDS = {
        hierarchyToggle: 'bt_close_hierarchy_toolbar',
        hierarchyPanel: 'right-elements-panel',
        assetBrowserToggle: 'bt_close_file_toolbar',
        assetBrowserToolbar: 'assetBrowserToolbar',
        enableGeneralChat: 'enableGeneralChatCheckbox',
        enableAvatar: 'enableAvatarCheckbox',
        playerMovement: 'playerMovement',
        navigationMode: 'aframeNavigationModeSelect',
        backgroundStyle: 'background-style',
        clearColorPicker: 'jscolorpick',
        backgroundImageInput: 'img_upload_bcg',
        fogTypeGroup: 'FogTypeRadioButtonList',
        fogColorPicker: 'jscolorpickFog',
        fogNear: 'FogNear',
        fogFar: 'FogFar',
        fogDensitySlider: 'FogDensitySlider'
    };

    const shellUi = VRODOS.ui.editorShell || {
        isBound: false,

        bind() {
            if (this.isBound) {
                return true;
            }

            bindWorkspace();
            bindSceneOptionControls();
            bindBackgroundControls();
            bindFogControls();

            this.isBound = true;
            return true;
        }
    };

    function getElement(id) {
        return document.getElementById(id);
    }

    function swapIcon(button, iconName) {
        if (typeof VRODOS.ui.swapLucideIcon === 'function') {
            VRODOS.ui.swapLucideIcon(button, iconName);
        }
    }

    function callIfAvailable(owner, methodName, args) {
        if (owner && typeof owner[methodName] === 'function') {
            owner[methodName].apply(owner, args || []);
        }
    }

    function bindWorkspace() {
        const root = getElement('vr_editor_main_div');
        const panel = getElement(SHELL_IDS.hierarchyPanel);
        const tray = getElement(SHELL_IDS.assetBrowserToolbar);
        if (!root || !panel || !tray) return;

        const assets = getElement(SHELL_IDS.assetBrowserToggle);
        const pin = getElement('asset-pin');
        const focus = getElement('workspace-focus');
        const key = 'vrodos.editor.layout';
        let layout = {};
        try {
            const saved = JSON.parse(window.localStorage.getItem(key));
            if (saved && typeof saved === 'object') layout = saved;
        } catch { /* Storage is optional in embedded editors. */ }
        function remember() {
            try {
                window.localStorage.setItem(key, JSON.stringify(layout));
            } catch { /* Keep this session's layout. */ }
        }

        panel.addEventListener('keydown', event => event.stopPropagation());
        const button = getElement(SHELL_IDS.hierarchyToggle);
        const tabs = [...panel.querySelectorAll('[role="tab"]')];
        function selectTab(selected, focusTab = true) {
            tabs.forEach(tab => {
                const active = tab === selected;
                tab.setAttribute('aria-selected', active);
                tab.tabIndex = active ? 0 : -1;
                getElement(tab.getAttribute('aria-controls')).hidden = !active;
            });
            if (focusTab) selected.focus();
        }
        shellUi.showHierarchy = () => selectTab(tabs[0], false);
        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => selectTab(tab));
            tab.addEventListener('keydown', event => {
                const next = {
                    ArrowLeft: (index + tabs.length - 1) % tabs.length,
                    ArrowRight: (index + 1) % tabs.length,
                    Home: 0,
                    End: tabs.length - 1
                }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                selectTab(tabs[next]);
            });
        });

        function showDock(open) {
            button.setAttribute('aria-expanded', open);
            panel.querySelectorAll('[role="tablist"], [role="tabpanel"], #object-controls-panel, .workspace-resize')
                .forEach(el => { el.inert = !open; });
            panel.classList.toggle('closed', !open);
            swapIcon(button, open ? 'chevron-last' : 'chevron-first');
        }

        function showAssets(open) {
            tray.classList.toggle('closed', !open);
            assets.setAttribute('aria-expanded', open);
            if (layout.assetsOpen !== open) {
                layout.assetsOpen = open;
                if (layout.pinned) remember();
            }
        }
        shellUi.assetPlaced = () => {
            if (!layout.pinned) showAssets(false);
        };

        function setFocus(active) {
            root.classList.toggle('workspace-focused', active);
            focus.setAttribute('aria-pressed', active);
            const label = active ? 'Exit focus' : 'Focus';
            focus.querySelector('span').textContent = label;
            focus.setAttribute('aria-label', label);
            focus.title = label + ' (Shift+F)';
            assets.setAttribute('aria-expanded', !active && !tray.classList.contains('closed'));
            swapIcon(focus, active ? 'minimize' : 'maximize');
        }

        const narrow = window.matchMedia('(max-width: 740px)');
        function adaptDock() {
            showDock(!layout.collapsed && !narrow.matches);
        }
        narrow.addEventListener('change', adaptDock);
        adaptDock();
        showAssets(Boolean(layout.pinned && layout.assetsOpen));
        pin.setAttribute('aria-pressed', Boolean(layout.pinned));
        button.addEventListener('click', () => {
            const open = panel.classList.contains('closed');
            showDock(open);
            if (!narrow.matches) {
                layout.collapsed = !open;
                remember();
            }
        });
        assets.addEventListener('click', () => {
            const open = tray.classList.contains('closed') || root.classList.contains('workspace-focused');
            setFocus(false);
            showAssets(open);
        });
        getElement('asset-close').addEventListener('click', () => {
            showAssets(false);
            assets.focus();
        });
        pin.addEventListener('click', () => {
            layout.pinned = !layout.pinned;
            pin.setAttribute('aria-pressed', layout.pinned);
            remember();
        });
        focus.addEventListener('click', () => setFocus(!root.classList.contains('workspace-focused')));
        root.addEventListener('click', event => {
            if (narrow.matches && event.target.closest(
                '#bt_close_file_toolbar, #vrodos-diary-edit, #create-object-menu button, #excavation-grid-toggle, #metric-start'
            )) showDock(false);
            if (!root.classList.contains('workspace-focused')) return;
            const diary = event.target.closest('#vrodos-diary-edit, #vrodos-diary-toggle, #vrodos-diary-add-find');
            if (!diary) return;
            setFocus(false);
            if (diary.id === 'vrodos-diary-edit' && diary.getAttribute('aria-expanded') === 'true') {
                event.stopPropagation();
            }
        }, true);

        bindWorkspaceResizing(root, layout, remember);
        bindWorkspaceMenus(root, focus);
        const snap = getElement('translation-snap');
        snap.addEventListener('click', () => {
            const active = snap.getAttribute('aria-pressed') !== 'true';
            VRODOS.editor.transform_controls.setTranslationSnap(active ? 0.1 : null);
            snap.setAttribute('aria-pressed', active);
        });
    }

    function bindWorkspaceResizing(root, layout, remember) {
        root.querySelectorAll('.workspace-resize').forEach(handle => {
            const dock = handle.dataset.resize === 'dock';
            const property = handle.dataset.resize;
            const size = () => dock ? handle.parentElement.offsetWidth : handle.parentElement.offsetHeight;
            const coordinate = event => dock ? event.clientX : event.clientY;
            const min = dock ? 320 : 156;
            const max = dock ? 540 : 420;
            function resize(value) {
                layout[property] = Math.round(Math.max(min, Math.min(max, value)));
                root.style.setProperty('--' + property + '-size', layout[property] + 'px');
                handle.setAttribute('aria-valuenow', layout[property]);
            }
            handle.setAttribute('aria-valuemin', min);
            handle.setAttribute('aria-valuemax', max);
            resize(Number(layout[property]) || (dock ? 368 : 220));
            let origin;
            handle.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                handle.setPointerCapture(event.pointerId);
                origin = size() + coordinate(event);
            });
            handle.addEventListener('pointermove', event => {
                if (handle.hasPointerCapture(event.pointerId)) resize(origin - coordinate(event));
            });
            handle.addEventListener('lostpointercapture', remember);
            handle.addEventListener('keydown', event => {
                const delta = (dock ? { ArrowLeft: 16, ArrowRight: -16 } : { ArrowUp: 16, ArrowDown: -16 })[event.key];
                if (!delta) return;
                event.preventDefault();
                event.stopPropagation();
                resize(size() + delta);
                remember();
            });
        });
    }

    function bindWorkspaceMenus(root, focus) {
        const menus = root.querySelectorAll('.scene_editor_upper_toolbar details, #asset-categories');
        document.addEventListener('pointerdown', event => {
            menus.forEach(menu => {
                if (!menu.contains(event.target)) menu.open = false;
            });
        }, true);
        menus.forEach(menu => {
            menu.addEventListener('click', event => {
                if (event.target.closest('button, a')) menu.open = false;
            });
            menu.addEventListener('dragend', () => { menu.open = false; });
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                const open = [...menus].find(menu => menu.open);
                if (open) {
                    open.open = false;
                    open.querySelector('summary').focus();
                    event.stopPropagation();
                }
            }
            if (event.shiftKey && event.code === 'KeyF' && !event.ctrlKey && !event.altKey && !event.metaKey &&
                !event.repeat && !event.target.closest('input:not([type=radio],[type=checkbox]), textarea, select, [contenteditable], dialog') &&
                focus.offsetWidth) {
                event.preventDefault();
                event.stopPropagation();
                focus.click();
            }
        }, true);
    }

    function bindSceneOptionControls() {
        const globalChatCheckbox = getElement(SHELL_IDS.enableGeneralChat);
        if (globalChatCheckbox) {
            globalChatCheckbox.addEventListener('change', () => {
                callIfAvailable(VRODOS.ui, 'toggleBroadcastChat', [globalChatCheckbox.checked]);
            });
        }

        const avatarCheckbox = getElement(SHELL_IDS.enableAvatar);
        if (avatarCheckbox) {
            avatarCheckbox.addEventListener('change', () => {
                callIfAvailable(VRODOS.ui, 'toggleEnableAvatar', [avatarCheckbox.checked]);
            });
        }

        const movementCheckbox = getElement(SHELL_IDS.playerMovement);
        if (movementCheckbox) {
            movementCheckbox.addEventListener('change', () => {
                callIfAvailable(VRODOS.ui, 'toggleDisableMovement', [!movementCheckbox.checked]);
            });
        }

        const navigationModeSelect = getElement(SHELL_IDS.navigationMode);
        if (navigationModeSelect) {
            navigationModeSelect.addEventListener('change', () => {
                callIfAvailable(VRODOS.ui, 'setAframeNavigationMode', [navigationModeSelect.value]);
            });
        }
    }

    function bindBackgroundControls() {
        getElement(SHELL_IDS.backgroundStyle)?.addEventListener('change', event => {
            VRODOS.ui.setBackgroundStyle(Number(event.target.value));
        });

        getElement('presetsBcg')?.addEventListener('change', event => {
            VRODOS.ui.handleBackgroundPresetChange(event.target);
        });
        getElement('presetGroundToggle')?.addEventListener('change', event => {
            VRODOS.ui.handleBackgroundPresetGroundToggle(event.target);
        });

        const clearColorPicker = getElement(SHELL_IDS.clearColorPicker);
        if (clearColorPicker) {
            clearColorPicker.addEventListener('input', () => {
                callIfAvailable(VRODOS.ui, 'updateClearColorPicker', [clearColorPicker]);
            });
        }

        const backgroundImageInput = getElement(SHELL_IDS.backgroundImageInput);
        if (backgroundImageInput) {
            backgroundImageInput.addEventListener('change', () => {
                callIfAvailable(VRODOS.api, 'uploadImage');
            });
        }
    }

    function bindFogControls() {
        getElement(SHELL_IDS.fogTypeGroup)?.addEventListener('change', () => VRODOS.ui.updateFog());

        const fogColorPicker = getElement(SHELL_IDS.fogColorPicker);
        if (fogColorPicker) {
            fogColorPicker.addEventListener('input', () => {
                callIfAvailable(VRODOS.ui, 'updateFogColorPicker', [fogColorPicker]);
            });
        }

        const near = getElement(SHELL_IDS.fogNear);
        const far = getElement(SHELL_IDS.fogFar);
        if (near && far) {
            [near, far].forEach(field => {
                const isNear = field === near;
                const range = getElement(isNear ? 'fog-near-range' : 'fog-far-range');
                range.addEventListener('input', () => {
                    const value = range.valueAsNumber;
                    if (isNear ? value < far.valueAsNumber : value > near.valueAsNumber) {
                        field.value = value;
                    }
                    VRODOS.ui.syncFogRange(near.valueAsNumber, far.valueAsNumber, true);
                });
                range.addEventListener('change', () => VRODOS.ui.updateFog());
                field.addEventListener('change', () => {
                    if (!field.validity.valid || near.valueAsNumber >= far.valueAsNumber) {
                        field.value = VRODOS.editor.envir.scene[isNear ? 'fognear' : 'fogfar'];
                        return;
                    }
                    field.value = field.valueAsNumber;
                    VRODOS.ui.updateFog();
                });
            });
        }

        const fogDensitySlider = getElement(SHELL_IDS.fogDensitySlider);
        if (fogDensitySlider) {
            fogDensitySlider.addEventListener('input', () => {
                callIfAvailable(VRODOS.ui, 'handleFogDensitySlider', [fogDensitySlider.value]);
            });
        }
    }

    VRODOS.ui.editorShell = shellUi;
    VRODOS.ui.bindEditorShellControls = function() {
        return shellUi.bind();
    };
})();
