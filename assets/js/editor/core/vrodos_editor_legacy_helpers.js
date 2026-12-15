'use strict';

VRODOS.ui.transform.setSize = function() {
    if (!VRODOS.editor.transforms || !VRODOS.editor.transforms.getRealObject()) return;

    // Use a fixed size for the transform controls, regardless of the object dimensions or zoom level.
    // Three.js natively keeps the gizmo size consistent relative to the screen.
    VRODOS.editor.transforms.setSize(1.2);
};

VRODOS.ui.fillinWidgetAssetTRS = function(selectedObject) {
    if (selectedObject) {
        const asset_id = selectedObject.value;
        VRODOS.api.fetchAssetAndSetWidget(asset_id, selectedObject);
    }
};

VRODOS.utils.rgbToHex = function(red, green, blue) {
    const rgb = (red << 16) | (green << 8) | (blue << 0);
    return `#${  (0x1000000 + rgb).toString(16).slice(1)}`;
};

VRODOS.ui.updateClearColorPicker = function(input) {
    const hex = input.value;
    input.nextElementSibling.value = hex.toUpperCase();
    document.getElementById('sceneClearColor').value = hex;
    if (VRODOS.editor.envir && VRODOS.editor.envir.scene) {
        VRODOS.editor.envir.scene.background = new THREE.Color(hex);
    }
    VRODOS.api.saveChanges();
};

VRODOS.ui.setBackgroundPresetSelection = function(presetValue) {
    if (!VRODOS.editor.envir || !VRODOS.editor.envir.scene) return;

    VRODOS.editor.envir.scene.preset_selection = presetValue;
    VRODOS.editor.envir.scene.backgroundPresetOption = presetValue;
    VRODOS.editor.envir.scene.bcg_selection = 2;
    VRODOS.editor.envir.scene.backgroundStyleOption = 2;
};

VRODOS.ui.setBackgroundPresetGroundEnabled = function(isEnabled) {
    if (!VRODOS.editor.envir || !VRODOS.editor.envir.scene) return;

    VRODOS.editor.envir.scene.backgroundPresetGroundEnabled = Boolean(isEnabled);
};

VRODOS.ui.setHorizonSkyPresetSelection = function(presetValue) {
    if (!VRODOS.editor.envir || !VRODOS.editor.envir.scene) return;

    VRODOS.editor.envir.scene.aframeHorizonSkyPreset = (presetValue === 'clear' || presetValue === 'crisp') ? presetValue : 'natural';
};

VRODOS.ui.handleBackgroundPresetChange = function(selectElement) {
    if (!selectElement) return;

    VRODOS.ui.setBackgroundPresetSelection(selectElement.value);

    VRODOS.api.saveChanges();
};

VRODOS.ui.handleBackgroundPresetGroundToggle = function(checkboxElement) {
    if (!checkboxElement) return;

    VRODOS.ui.setBackgroundPresetGroundEnabled(checkboxElement.checked);
    VRODOS.api.saveChanges();
};

VRODOS.ui.handleHorizonSkyPresetChange = function(selectElement) {
    if (!selectElement) return;

    VRODOS.ui.setHorizonSkyPresetSelection(selectElement.value);

    VRODOS.api.saveChanges();
};

VRODOS.ui.normalizeAframeNavigationMode = function(mode, fallback) {
    if (['walk', 'walkable', 'fly'].includes(mode)) {
        return mode;
    }

    return fallback || 'walkable';
};

VRODOS.ui.setAframeNavigationMode = function(mode) {
    if (!VRODOS.editor.envir || !VRODOS.editor.envir.scene) return;

    const normalizedMode = VRODOS.ui.normalizeAframeNavigationMode(mode);
    VRODOS.editor.envir.scene.aframeNavigationMode = normalizedMode;
    VRODOS.editor.envir.scene.aframeCollisionMode = normalizedMode === 'walkable' ? 'auto' : 'off';

    const navigationModeSelect = document.getElementById('aframeNavigationModeSelect');
    if (navigationModeSelect) {
        navigationModeSelect.value = normalizedMode;
    }

    VRODOS.editor.requestRender('navigation-mode');
    VRODOS.api.saveChanges();
};

VRODOS.ui.toggleAframeCollisionMode = function(isEnabled) {
    VRODOS.ui.setAframeNavigationMode(isEnabled ? 'walkable' : 'walk');
};

function getEditorSceneSettingsScene() {
    return VRODOS.editor && VRODOS.editor.envir ? VRODOS.editor.envir.scene : null;
}

function normalizeEditorSceneBoolean(value) {
    return value === true || value === 1 || value === '1' || value === 'true';
}

function setEditorSceneBooleanSetting(settingKey, value, options) {
    const scene = getEditorSceneSettingsScene();
    if (!scene) return;

    scene[settingKey] = normalizeEditorSceneBoolean(value);
    if (!options || options.save !== false) {
        VRODOS.api.saveChanges();
    }
}

VRODOS.ui.setKeepScaleAspectRatio = function(value) {
    setEditorSceneBooleanSetting('keepScaleAspectRatio', value, { save: false });
};

VRODOS.ui.toggleBroadcastChat = function(value) {
    setEditorSceneBooleanSetting('enableGeneralChat', value);
};

VRODOS.ui.toggleEnableAvatar = function(value) {
    setEditorSceneBooleanSetting('enableAvatar', value);
};

VRODOS.ui.toggleDisableMovement = function(value) {
    setEditorSceneBooleanSetting('disableMovement', value);
};

window.setAframeNavigationMode = function(mode) {
    VRODOS.ui.setAframeNavigationMode(mode);
};

window.toggleAframeCollisionMode = function(isEnabled) {
    VRODOS.ui.toggleAframeCollisionMode(isEnabled);
};

window.keepScaleAspectRatio = VRODOS.ui.setKeepScaleAspectRatio;
window.toggleBroadcastChat = VRODOS.ui.toggleBroadcastChat;
window.toggleEnableAvatar = VRODOS.ui.toggleEnableAvatar;
window.toggleDisableMovement = VRODOS.ui.toggleDisableMovement;

VRODOS.ui.setBackgroundStyle = function(style) {
    const scene = VRODOS.editor.envir.scene;
    scene.backgroundStyleOption = style;
    if (style === 0) {
        scene.background = new THREE.Color(0xffffff);
    } else if (style === 1) {
        scene.background = new THREE.Color(document.getElementById('jscolorpick').value);
    } else if (style === 2) {
        VRODOS.ui.setBackgroundPresetSelection(document.getElementById('presetsBcg').value);
        VRODOS.ui.setBackgroundPresetGroundEnabled(document.getElementById('presetGroundToggle').checked);
    }
    VRODOS.ui.syncBackgroundControls();
    VRODOS.api.saveChanges();
};

window.updateClearColorPicker = VRODOS.ui.updateClearColorPicker;
window.handleBackgroundPresetChange = VRODOS.ui.handleBackgroundPresetChange;
window.handleBackgroundPresetGroundToggle = VRODOS.ui.handleBackgroundPresetGroundToggle;
window.handleHorizonSkyPresetChange = VRODOS.ui.handleHorizonSkyPresetChange;

VRODOS.utils.hexToRgb = function(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
};

VRODOS.ui.updateFogColorPicker = function(input) {
    document.getElementById('FogColor').value = input.value;
    input.nextElementSibling.value = input.value.toUpperCase();
    VRODOS.ui.updateFog("editing");
};

VRODOS.ui.handleFogDensitySlider = function(index) {
    const density = VRODOS.utils.mapSliderToDensity(index);
    document.getElementById('FogDensity').value = density;
    VRODOS.ui.updateFogDensityLabel(index);
    VRODOS.ui.updateFog("editing");
};

VRODOS.ui.updateFogDensityLabel = function(index) {
    const labels = ["OFF", "FAR", "MID", "NEAR"];
    const labelEl = document.getElementById("FogDensityLabel");
    if (labelEl) labelEl.innerText = labels[index] || "OFF";
};

VRODOS.utils.mapSliderToDensity = function(index) {
    const mapping = [0.0, 0.001, 0.005, 0.01];
    return mapping[index] ?? 0.001;
};

VRODOS.utils.mapDensityToSlider = function(density) {
    const mapping = [0.0, 0.001, 0.005, 0.01];
    let closestIndex = 0;
    let minDiff = Infinity;
    for (let i = 0; i < mapping.length; i++) {
        const diff = Math.abs(mapping[i] - density);
        if (diff < minDiff) {
            minDiff = diff;
            closestIndex = i;
        }
    }
    return closestIndex;
};

// The text fields retain full precision, including values outside the initial scale.
VRODOS.ui.syncFogRange = function(near, far, dragging = false) {
    const start = document.getElementById('fog-near-range');
    const end = document.getElementById('fog-far-range');
    const max = dragging ? Number(end.max) : Math.max(60, Math.ceil(far / 60) * 60);
    start.max = end.max = max;
    start.value = near;
    end.value = far;
    start.parentElement.style.setProperty('--near', (100 * near / max) + '%');
    start.parentElement.style.setProperty('--far', (100 * far / max) + '%');
    document.getElementById('fog-range-max').textContent = max + ' m';
};

VRODOS.ui.updateFog = function(whencalled) {
    if (!VRODOS.editor.envir?.scene) return;

    const colorInput = document.getElementById('jscolorpickFog');
    if (!colorInput) return;

    const fogType = document.querySelector('input[name="fog-mode"]:checked').value;
    document.getElementById('FogType').value = fogType;
    const fogNear = parseFloat(document.getElementById('FogNear').value || 0);
    const fogFar = parseFloat(document.getElementById('FogFar').value || 1000);
    VRODOS.ui.syncFogRange(fogNear, fogFar);
    const fogDensity = parseFloat(document.getElementById('FogDensity').value || 0.00000001);

    const scene = VRODOS.editor.envir.scene;
    scene.fogcolor = colorInput.value;
    scene.fognear = fogNear;
    scene.fogfar = fogFar;
    scene.fogdensity = fogDensity;
    scene.fog = null; // Fog renders in compiled scenes only.
    scene.fogtype = fogType;
    scene.fogCategory = ['none', 'linear', 'exponential'].indexOf(fogType);
    document.getElementById('FogValues').hidden = fogType === 'none';
    document.getElementById('fog-distances').hidden = fogType !== 'linear';
    document.getElementById('fog-exponential').hidden = fogType !== 'exponential';

    if (whencalled !== "undo" && whencalled !== "loading") {
        VRODOS.api.saveChanges();
    }
};

window.updateFogColorPicker = VRODOS.ui.updateFogColorPicker;
window.handleFogDensitySlider = VRODOS.ui.handleFogDensitySlider;
window.updateFog = VRODOS.ui.updateFog;
