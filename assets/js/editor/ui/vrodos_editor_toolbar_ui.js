'use strict';

window.VRODOS = window.VRODOS || {};
VRODOS.editor = VRODOS.editor || {};
VRODOS.ui = VRODOS.ui || {};
VRODOS.utils = VRODOS.utils || {};
VRODOS.api = VRODOS.api || {};

(function initVrodosEditorToolbarUi() {
    const TOOLBAR_IDS = {
        pause: 'pauseRendering',
        save: 'save-scene-button',
        undo: 'undo-scene-button',
        redo: 'redo-scene-button',
        orbitAutoRotate: 'toggle-tour-around-btn',
        dimension: 'dim-change-btn',
        projection: 'projection-change-btn',
        firstPerson: 'firstPersonBlockerBtn',
        objectManipulation: 'object-manipulation-toggle',
        axisIncrease: 'axis-size-increase-btn',
        axisDecrease: 'axis-size-decrease-btn',
        translateSwitch: 'translate-switch',
        scaleLock: 'scaleLockCheckbox',
        createMenu: 'create-object-menu',
        createPlane: 'create-plane-button',
        createTeleportPoint: 'create-teleport-point-button',
        loadingNotice: 'result_download'
    };

    const toolbarUi = VRODOS.ui.editorToolbar || {
        isBound: false,

        bind() {
            if (this.isBound) {
                return true;
            }

            bindPauseControl();
            bindSceneSaveControl();
            bindUndoRedoControls();
            bindOrbitAutoRotateControl();
            bindFirstPersonControl();
            bindTransformModeControls();
            bindScaleLockControl();
            bindDimensionToggle();
            bindProjectionToggle();
            bindCreateControls();

            this.isBound = true;
            syncProjectionButton();
            return true;
        },
        syncProjectionButton
    };

    function getEnvir() {
        return VRODOS.editor.envir || null;
    }

    function getTransforms() {
        return VRODOS.editor.transforms || null;
    }

    function getElement(id) {
        return document.getElementById(id);
    }

    function setButtonActive(button, isActive) {
        if (!button) return;
        button.classList.toggle('toggle-active', Boolean(isActive));
    }

    function setToggleDataset(button, isActive) {
        if (!button) return;
        button.dataset.toggle = isActive ? 'on' : 'off';
    }

    function setToggleButtonState(button, isActive) {
        setToggleDataset(button, isActive);
        setButtonActive(button, isActive);
    }

    function requestRender(reason) {
        if (typeof VRODOS.editor.requestRender === 'function') {
            VRODOS.editor.requestRender(reason || 'editor-toolbar');
        }
    }

    function bindPauseControl() {
        const pauseBtn = getElement(TOOLBAR_IDS.pause);
        if (!pauseBtn) return;

        pauseBtn.addEventListener('mousedown', () => {
            VRODOS.ui.pauseClickFun();
        }, false);
    }

    function bindSceneSaveControl() {
        const saveButton = getElement(TOOLBAR_IDS.save);
        if (!saveButton) return;

        saveButton.addEventListener('click', () => {
            const envir = getEnvir();
            if (envir && envir.isSceneLoading) {
                const loadingNotice = getElement(TOOLBAR_IDS.loadingNotice);
                if (loadingNotice) {
                    loadingNotice.innerHTML = 'Please wait until scene loading finishes before saving.';
                }
                return;
            }

            if (saveButton.classList.contains('LinkDisabled')) {
                return;
            }

            if (typeof VRODOS.api.saveChanges === 'function') {
                VRODOS.api.saveChanges({ force: true })
                    .then(() => VRODOS.api.saveSpatialDiary?.({ sceneSaved: true }))
                    .catch((error) => console.warn('VRodos: could not save the scene.', error));
            }
        });
    }

    function bindUndoRedoControls() {
        const undoButton = getElement(TOOLBAR_IDS.undo);
        if (undoButton) {
            undoButton.addEventListener('click', () => {
                if (typeof VRODOS.editor.undoManager !== 'undefined') {
                    VRODOS.editor.undoManager.undo();
                }
            });
        }

        const redoButton = getElement(TOOLBAR_IDS.redo);
        if (redoButton) {
            redoButton.addEventListener('click', () => {
                if (typeof VRODOS.editor.undoManager !== 'undefined') {
                    VRODOS.editor.undoManager.redo();
                }
            });
        }
    }

    function bindCreateControls() {
        [[TOOLBAR_IDS.createPlane, () => VRODOS.api.createPrimitive('plane')],
            [TOOLBAR_IDS.createTeleportPoint, () => VRODOS.api.addTeleportPoint()]].forEach(([id, create]) => {
            const button = getElement(id);
            if (!button) return;
            button.addEventListener('click', () => {
                create();
                const menu = getElement(TOOLBAR_IDS.createMenu);
                if (menu) menu.open = false;
            });
        });
    }

    function bindOrbitAutoRotateControl() {
        const toggleButton = getElement(TOOLBAR_IDS.orbitAutoRotate);
        if (!toggleButton) return;

        toggleButton.addEventListener('click', () => {
            const envir = getEnvir();
            if (!envir || !envir.orbitControls) return;

            const dimButton = getElement(TOOLBAR_IDS.dimension);
            if (envir.is2d && dimButton) {
                dimButton.click();
            }

            const shouldAutoRotate = toggleButton.dataset.toggle !== 'on';
            envir.orbitControls.autoRotate = shouldAutoRotate;
            if (shouldAutoRotate) {
                envir.orbitControls.autoRotateSpeed = 1.2;
            }

            setToggleButtonState(toggleButton, shouldAutoRotate);
            requestRender('orbit-auto-rotate-toggle');
        });
    }

    function bindFirstPersonControl() {
        const blockerButton = VRODOS.editor.firstPersonBlockerBtn || getElement(TOOLBAR_IDS.firstPerson);
        if (!blockerButton) return;

        blockerButton.addEventListener('click', () => {
            if (typeof VRODOS.api.firstPersonViewWithoutLock === 'function') {
                const envir = getEnvir();
                if (envir && envir.is2d) {
                    const dimensionButton = getElement(TOOLBAR_IDS.dimension);
                    if (dimensionButton) dimensionButton.click();
                }
                VRODOS.api.firstPersonViewWithoutLock();
                setButtonActive(blockerButton, VRODOS.editor.avatarControlsEnabled);
                syncProjectionButton();
            }
        }, false);
    }

    function bindTransformModeControls() {
        const objectManipulationToggle = getElement(TOOLBAR_IDS.objectManipulation);
        if (objectManipulationToggle) {
            objectManipulationToggle.addEventListener('click', () => {
                const checked = document.querySelector("input[name='object-manipulation-switch']:checked");
                const mode = checked ? checked.value : 'translate';
                const transforms = getTransforms();

                if (transforms && typeof transforms.setMode === 'function') {
                    transforms.setMode(mode, { showProperties: true });
                }
            });
        }

        const axisIncreaseButton = getElement(TOOLBAR_IDS.axisIncrease);
        if (axisIncreaseButton) {
            axisIncreaseButton.addEventListener('click', () => {
                const transforms = getTransforms();
                if (transforms && typeof transforms.scaleSize === 'function') {
                    transforms.scaleSize(1.1);
                }
            });
        }

        const axisDecreaseButton = getElement(TOOLBAR_IDS.axisDecrease);
        if (axisDecreaseButton) {
            axisDecreaseButton.addEventListener('click', () => {
                const transforms = getTransforms();
                if (transforms && typeof transforms.scaleSize === 'function') {
                    transforms.scaleSize(0.9);
                }
            });
        }
    }

    function bindScaleLockControl() {
        const scaleLockCheckbox = getElement(TOOLBAR_IDS.scaleLock);
        if (!scaleLockCheckbox) return;

        scaleLockCheckbox.addEventListener('change', () => {
            if (typeof VRODOS.ui.setKeepScaleAspectRatio === 'function') {
                VRODOS.ui.setKeepScaleAspectRatio(scaleLockCheckbox.checked);
                return;
            }

            const envir = getEnvir();
            if (envir && envir.scene) {
                envir.scene.keepScaleAspectRatio = scaleLockCheckbox.checked;
            }
        });
    }

    function setDimensionButtonState(dimensionButton, envir) {
        if (!dimensionButton || !envir) return;

        const is3dMode = !envir.is2d;
        dimensionButton.textContent = is3dMode ? '3D' : '2D';
        dimensionButton.title = is3dMode ? '3D mode' : '2D mode';
        setButtonActive(dimensionButton, is3dMode);
    }

    function syncProjectionButton() {
        const button = getElement(TOOLBAR_IDS.projection);
        const envir = getEnvir();
        if (!button || !envir) return;
        const orthographic = envir.orbitProjection === 'orthographic';
        button.parentElement.hidden = Boolean(envir.is2d);
        button.textContent = orthographic ? 'ORTHO' : 'PERS';
        button.title = `3D projection: ${orthographic ? 'Orthographic' : 'Perspective'}`;
        button.setAttribute('aria-label', `Switch angled 3D view to ${orthographic ? 'perspective' : 'orthographic'} projection`);
        button.setAttribute('aria-pressed', orthographic ? 'true' : 'false');
        button.disabled = Boolean(envir.is2d || VRODOS.editor.avatarControlsEnabled);
        setButtonActive(button, orthographic);
    }

    function bindProjectionToggle() {
        const button = getElement(TOOLBAR_IDS.projection);
        if (!button) return;
        button.addEventListener('click', () => {
            const envir = getEnvir();
            if (!envir || typeof envir.setOrbitProjection !== 'function') return;
            envir.setOrbitProjection(envir.orbitProjection === 'orthographic' ? 'perspective' : 'orthographic');
            syncProjectionButton();
        });
    }

    function setObjectManipulationVisible(isVisible) {
        const objectManipulationToggle = getElement(TOOLBAR_IDS.objectManipulation);
        if (objectManipulationToggle) {
            objectManipulationToggle.style.display = isVisible ? '' : 'none';
        }
    }

    function enter3dMode(envir, transforms) {
        envir.setOrbitCameraMode(false);
        if (envir.gridHelper) envir.gridHelper.visible = true;
        if (envir.axesHelper) envir.axesHelper.visible = true;

        setObjectManipulationVisible(true);
        transforms.setMode('translate');
    }

    function enter2dMode(envir, transforms) {
        envir.setOrbitCameraMode(true);
        if (envir.gridHelper) envir.gridHelper.visible = false;
        if (envir.axesHelper) envir.axesHelper.visible = false;

        setObjectManipulationVisible(false);
        transforms.setMode('translate');

        if (typeof envir.getDirectorVisualObject === 'function' && envir.getDirectorVisualObject()) {
            envir.getDirectorVisualObject().visible = true;
        }
    }

    function bindDimensionToggle() {
        const dimensionButton = getElement(TOOLBAR_IDS.dimension);
        if (!dimensionButton) return;

        dimensionButton.addEventListener('click', () => {
            const envir = getEnvir();
            const transforms = getTransforms();
            const translateSwitch = getElement(TOOLBAR_IDS.translateSwitch);

            if (!envir || !envir.orbitControls || !transforms || typeof transforms.setMode !== 'function') return;
            if (translateSwitch) translateSwitch.click();

            if (envir.is2d) {
                enter3dMode(envir, transforms);
            } else {
                enter2dMode(envir, transforms);
            }

            setDimensionButtonState(dimensionButton, envir);
            syncProjectionButton();
            requestRender('dimension-toggle');
        });
    }

    VRODOS.ui.pauseClickFun = function() {
        VRODOS.editor.isPaused = !VRODOS.editor.isPaused;

        const pauseButton = getElement(TOOLBAR_IDS.pause);
        if (typeof VRODOS.ui.swapLucideIcon === 'function') {
            VRODOS.ui.swapLucideIcon(pauseButton, VRODOS.editor.isPaused ? 'pause' : 'play');
        }

        if (!VRODOS.editor.isPaused) {
            if (typeof VRODOS.editor.animate === 'function') {
                VRODOS.editor.animate();
            }
            if (pauseButton) pauseButton.style.background = '';
        } else {
            if (typeof VRODOS.editor.stopRenderLoop === 'function') {
                VRODOS.editor.stopRenderLoop();
            }
            if (pauseButton) pauseButton.style.background = 'red';
        }

        const envir = getEnvir();
        for (const node of ((envir && envir.positionalAudioNodes) || [])) {
            if (VRODOS.editor.isPaused && typeof node.pause === 'function') node.pause();
            else if (!VRODOS.editor.isPaused && typeof node.play === 'function') node.play();
        }
    };

    VRODOS.ui.hideObjectPropertiesPanels = function() {
        const panelIds = [
            'translatePanelGui',
            'rotatePanelGui',
            'scalePanelGui'
        ];

        panelIds.forEach((id) => {
            const element = getElement(id);
            if (element) element.style.display = 'none';
        });
    };

    VRODOS.ui.showObjectPropertiesPanel = function(type) {
        VRODOS.ui.hideObjectPropertiesPanels();

        const element = getElement(`${type}PanelGui`);
        if (element) element.style.display = '';
    };

    VRODOS.ui.editorToolbar = toolbarUi;
    VRODOS.ui.bindEditorToolbarControls = function() {
        return toolbarUi.bind();
    };
})();
