'use strict';

window.VRODOS = window.VRODOS || {};
VRODOS.editor = VRODOS.editor || {};
VRODOS.ui = VRODOS.ui || {};

(function initVrodosEditorShellUi() {
    const SHELL_IDS = {
        hierarchyToggle: 'bt_close_hierarchy_toolbar',
        hierarchyPanel: 'right-elements-panel',
        compass: 'scene-editor-compass',
        assetBrowserToggle: 'bt_close_file_toolbar',
        assetBrowserToolbar: 'assetBrowserToolbar',
        clearVisionToggle: 'toggleUIBtn',
        scenesPanel: 'scenesInsideVREditor',
        sceneListToggle: 'scenesList-toggle-btn',
        objectControlsPanel: 'object-controls-panel',
        enableGeneralChat: 'enableGeneralChatCheckbox',
        enableAvatar: 'enableAvatarCheckbox',
        playerMovement: 'playerMovement',
        navigationMode: 'aframeNavigationModeSelect',
        backgroundStyle: 'background-style',
        horizonSkyPreset: 'horizonSkyPreset',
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

            bindHierarchyToggle();
            bindAssetBrowserToggle();
            bindClearVisionToggle();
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

    function queryElement(selector) {
        return document.querySelector(selector);
    }

    function closestTarget(event, selector) {
        const target = event.target;
        if (!target || typeof target.closest !== 'function') return null;
        return target.closest(selector);
    }

    function refreshLucideIcons() {
        VRODOS.ui.refreshLucideIcons();
    }

    function swapIcon(button, iconName) {
        if (typeof VRODOS.ui.swapLucideIcon === 'function') {
            VRODOS.ui.swapLucideIcon(button, iconName);
        }
    }

    function requestShellRender(reason) {
        if (typeof VRODOS.editor.requestRender === 'function') {
            VRODOS.editor.requestRender(reason || 'editor-shell');
        }
    }

    function callIfAvailable(owner, methodName, args) {
        if (owner && typeof owner[methodName] === 'function') {
            owner[methodName].apply(owner, args || []);
        }
    }

    function getEnvir() {
        return VRODOS.editor.envir || null;
    }

    function getDirectorRig(envir) {
        return envir && typeof envir.getDirectorRig === 'function' ? envir.getDirectorRig() : null;
    }

    function setTwoStateButton(button, isOn, onClass, offClass, onIcon, offIcon) {
        button.classList.toggle(onClass, isOn);
        button.classList.toggle(offClass, !isOn);
        button.dataset.toggle = isOn ? 'on' : 'off';
        swapIcon(button, isOn ? onIcon : offIcon);
    }

    function setClosedClass(element, isClosed) {
        if (element) {
            element.classList.toggle('closed', Boolean(isClosed));
        }
    }

    function setCompassPanelClosed(compass, isClosed) {
        if (compass) {
            compass.classList.toggle('panel-closed', Boolean(isClosed));
        }
    }

    function bindHierarchyToggle() {
        const panel = getElement(SHELL_IDS.hierarchyPanel);
        if (!panel) return;

        panel.addEventListener('keydown', event => event.stopPropagation());
        const button = getElement(SHELL_IDS.hierarchyToggle);
        const tabs = [...panel.querySelectorAll('[role="tab"]')];
        function selectTab(selected) {
            tabs.forEach(tab => {
                const active = tab === selected;
                tab.setAttribute('aria-selected', active);
                tab.tabIndex = active ? 0 : -1;
                getElement(tab.getAttribute('aria-controls')).hidden = !active;
            });
            selected.focus();
        }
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

        button.addEventListener('click', () => {
            const open = panel.classList.contains('closed');
            setTwoStateButton(button, open, 'HierarchyToggleOn', 'HierarchyToggleOff', 'chevron-last', 'chevron-first');
            button.setAttribute('aria-expanded', open);
            panel.querySelectorAll('[role="tablist"], [role="tabpanel"]').forEach(el => { el.inert = !open; });
            setClosedClass(panel, !open);
            setCompassPanelClosed(getElement(SHELL_IDS.compass), !open);
            refreshLucideIcons();
        });
    }

    function bindAssetBrowserToggle() {
        document.addEventListener('click', (event) => {
            const button = closestTarget(event, `#${SHELL_IDS.assetBrowserToggle}`);
            if (!button) return;

            event.preventDefault();

            const toolbar = getElement(SHELL_IDS.assetBrowserToolbar);
            if (!toolbar) return;

            const shouldOpen = !button.classList.contains('AssetsToggleOn');
            setTwoStateButton(button, shouldOpen, 'AssetsToggleOn', 'AssetsToggleOff', 'chevron-left', 'chevron-right');
            setClosedClass(toolbar, !shouldOpen);
            refreshLucideIcons();
        });
    }

    function bindClearVisionToggle() {
        const toggleButton = getElement(SHELL_IDS.clearVisionToggle);
        if (!toggleButton) {
            return;
        }

        const elementsToToggle = [
            getElement('metric-overlay'),
            getElement(SHELL_IDS.hierarchyPanel),
            getElement(SHELL_IDS.compass),
            getElement(SHELL_IDS.objectControlsPanel),
            queryElement('.environmentBar'),
            getElement(SHELL_IDS.scenesPanel),
            getElement(SHELL_IDS.assetBrowserToolbar),
            getElement(SHELL_IDS.assetBrowserToggle),
            getElement(SHELL_IDS.sceneListToggle)
        ].filter(Boolean);

        toggleButton.addEventListener('click', function() {
            const isHiding = this.dataset.toggle === 'on';

            if (isHiding) {
                hideEditorChrome(this, elementsToToggle);
            } else {
                showEditorChrome(this, elementsToToggle);
            }

            if (VRODOS.editor.envir && VRODOS.editor.envir.turboResize) {
                VRODOS.editor.envir.turboResize();
            }
            requestShellRender('clear-vision-toggle');
        });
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
        getElement(SHELL_IDS.horizonSkyPreset)?.addEventListener('change', event => {
            VRODOS.ui.handleHorizonSkyPresetChange(event.target);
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

    function setElementsDisplayHidden(elements, isHidden) {
        elements.forEach((element) => {
            if (isHidden) {
                element.style.setProperty('display', 'none', 'important');
                return;
            }

            element.style.removeProperty('display');
        });
    }

    function setCoreEditorHelpersVisible(isVisible) {
        const envir = getEnvir();
        if (VRODOS.editor.transforms && typeof VRODOS.editor.transforms.setVisible === 'function') {
            VRODOS.editor.transforms.setVisible(isVisible);
        }
        if (envir && envir.gridHelper) envir.gridHelper.visible = isVisible && !envir.is2d;
        if (envir && envir.axesHelper) envir.axesHelper.visible = isVisible && !envir.is2d;
    }

    function hideEditorChrome(button, elementsToToggle) {
        VRODOS.ui.measurements?.cancel();
        button.classList.add('tw-opacity-40');
        swapIcon(button, 'eye-off');
        button.dataset.toggle = 'off';

        setElementsDisplayHidden(elementsToToggle, true);

        setCoreEditorHelpersVisible(false);
        const rig = getDirectorRig(getEnvir());
        if (rig) rig.visible = false;
        if (typeof VRODOS.ui.removeAllCelOutlines === 'function') VRODOS.ui.removeAllCelOutlines();
        VRODOS.ui.setVisiblityLightHelpingElements(false);
    }

    function showEditorChrome(button, elementsToToggle) {
        button.classList.remove('tw-opacity-40');
        swapIcon(button, 'eye');
        button.dataset.toggle = 'on';

        setElementsDisplayHidden(elementsToToggle, false);

        setCoreEditorHelpersVisible(true);

        const selectedObject = VRODOS.editor.transforms ? VRODOS.editor.transforms.getRealObject() : null;
        if (selectedObject && typeof VRODOS.ui.addCelOutline === 'function') {
            VRODOS.ui.addCelOutline(selectedObject);
        }

        VRODOS.ui.setVisiblityLightHelpingElements(true);

        const envir = getEnvir();
        const rig = getDirectorRig(envir);
        if (!envir || !rig) return;

        if (envir.thirdPersonView || VRODOS.editor.avatarControlsEnabled) {
            rig.visible = false;
        } else {
            rig.visible = true;
        }
    }

    function getLightHelperVisibilityTargets() {
        const targets = new Set();
        const envir = VRODOS.editor.envir || null;
        const scene = envir ? envir.scene : null;
        const registry = VRODOS.editor.sceneRegistry || null;
        const selectableRoots = registry && typeof registry.getSelectableRoots === 'function'
            ? registry.getSelectableRoots({ rebuildIfEmpty: false })
            : [];

        function addLightVisibilityTarget(currentObject) {
            if (!currentObject) return;

            const category = currentObject.category_name || '';
            if (category === 'lightHelper' || category === 'lightTargetSpot' || currentObject.type === 'CameraHelper') {
                targets.add(currentObject);
                return;
            }

            if (
                (
                    category === 'lightSun' ||
                    category === 'lightLamp' ||
                    category === 'lightSpot'
                ) &&
                currentObject.children[0]
            ) {
                targets.add(currentObject.children[0]);
            }
        }

        selectableRoots.forEach(addLightVisibilityTarget);

        if (scene && Array.isArray(scene.children)) {
            scene.children.forEach(addLightVisibilityTarget);
        }

        return Array.from(targets);
    }

    VRODOS.ui.setVisiblityLightHelpingElements = function(statusVisibility) {
        if (!VRODOS.editor.envir) {
            return;
        }

        getLightHelperVisibilityTargets().forEach((currentObject) => {
            currentObject.visible = statusVisibility;
        });
    };

    VRODOS.ui.editorShell = shellUi;
    VRODOS.ui.bindEditorShellControls = function() {
        return shellUi.bind();
    };
})();
