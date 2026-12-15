"use strict";

window.VRODOS = window.VRODOS || {};
VRODOS.api = VRODOS.api || {};
VRODOS.config = VRODOS.config || {};
VRODOS.editor = VRODOS.editor || {};
VRODOS.ui = VRODOS.ui || {};

function vrodosSceneSettingsSetChecked(id, checked) {
    const element = document.getElementById(id);
    if (element) {
        element.checked = checked;
    }
    return element;
}

function vrodosSceneSettingsSetValue(id, value) {
    const element = document.getElementById(id);
    if (element && value !== undefined && value !== null) {
        element.value = value;
        if (element.type === 'color') element.nextElementSibling.value = element.value.toUpperCase();
    }
    return element;
}

function vrodosSceneSettingsNormalizeHexColor(value, fallback) {
    const colorValue = value || fallback || '#000000';
    return String(colorValue).startsWith('#') ? String(colorValue) : `#${colorValue}`;
}

function vrodosSceneSettingsSyncClearColor(colorValue) {
    const normalizedColor = vrodosSceneSettingsNormalizeHexColor(colorValue, '#000000');
    const scene = VRODOS.editor && VRODOS.editor.envir ? VRODOS.editor.envir.scene : null;

    vrodosSceneSettingsSetValue('sceneClearColor', normalizedColor);
    vrodosSceneSettingsSetValue('jscolorpick', normalizedColor);

    if (scene && scene.backgroundStyleOption !== 4 && window.THREE) {
        scene.background = new THREE.Color(normalizedColor);
    }
}

VRODOS.ui.syncBackgroundControls = function() {
    const scene = VRODOS.editor.envir.scene;
    const style = scene.backgroundStyleOption;
    scene.bcg_selection = style;
    if (style === 4) scene.background = null;
    vrodosSceneSettingsSetValue('background-style', style);
    document.querySelectorAll('#scene-options [data-background]').forEach(group => {
        group.hidden = group.disabled = Number(group.dataset.background) !== style;
    });
    document.getElementsByName('horizonSkyPreset').forEach(input => {
        input.checked = input.value === (scene.aframeHorizonSkyPreset || 'natural');
    });
    const preset = vrodosSceneSettingsSetValue('presetsBcg', scene.backgroundPresetOption);
    if (preset && !preset.value) preset.value = 'default';
    vrodosSceneSettingsSetChecked('presetGroundToggle', scene.backgroundPresetGroundEnabled);
    const thumb = document.getElementById('uploadImgThumb');
    if (thumb) {
        thumb.hidden = !scene.img_bcg_path || scene.img_bcg_path === '0';
        if (!thumb.hidden) thumb.src = scene.img_bcg_path;
    }
};

function vrodosSceneSettingsSyncFogField(key, parsedValue) {
    const modes = document.getElementsByName('fog-mode');
    if (key === 'fogCategory' && modes[parsedValue]) {
        modes[parsedValue].checked = true;
    } else if (key === 'fogtype') {
        modes.forEach(input => { if (input.value === parsedValue) input.checked = true; });
    } else if (key === 'fogcolor') {
        const normalizedColor = vrodosSceneSettingsNormalizeHexColor(parsedValue, '#ffffff');
        vrodosSceneSettingsSetValue('jscolorpickFog', normalizedColor);
        vrodosSceneSettingsSetValue('FogColor', normalizedColor);
    } else if (key === 'fognear') {
        vrodosSceneSettingsSetValue('FogNear', parsedValue);
    } else if (key === 'fogfar') {
        vrodosSceneSettingsSetValue('FogFar', parsedValue);
    } else if (key === 'fogdensity') {
        vrodosSceneSettingsSetValue('FogDensity', parsedValue);
        if (VRODOS.utils && typeof VRODOS.utils.mapDensityToSlider === 'function') {
            const sliderIndex = VRODOS.utils.mapDensityToSlider(parsedValue);
            vrodosSceneSettingsSetValue('FogDensitySlider', sliderIndex);
            if (VRODOS.ui && typeof VRODOS.ui.updateFogDensityLabel === 'function') {
                VRODOS.ui.updateFogDensityLabel(sliderIndex);
            }
        }
    }
}

VRODOS.api.syncSceneSetting = function(key, value) {
    if (!VRODOS.config.SCENE_SETTINGS_SCHEMA[key]) return;

    const config = VRODOS.config.SCENE_SETTINGS_SCHEMA[key];
    const envirKey = config.envirKey;

    let parsedValue = value;
    if (config.type === 'boolean') {
        parsedValue = (value === true || value === 'true');
        if (value === false || value === 'false') parsedValue = false;
    } else if (config.type === 'number') {
        parsedValue = parseFloat(value);
        if (isNaN(parsedValue)) parsedValue = config.default;
    } else if (config.type === 'color') {
        parsedValue = value || config.default;
    }

    if (key === 'aframeNavigationMode') {
        parsedValue = ['walk', 'walkable', 'fly'].includes(parsedValue)
            ? parsedValue
            : (VRODOS.editor.envir.scene.aframeCollisionMode === 'off' ? 'walk' : 'walkable');
    }

    VRODOS.editor.envir.scene[envirKey] = parsedValue;
    if (key === 'aframeNavigationMode') {
        VRODOS.editor.envir.scene.aframeCollisionMode = parsedValue === 'walkable' ? 'auto' : 'off';
    } else if (key === 'aframeCollisionMode' && ['walk', 'walkable', 'fly'].includes(VRODOS.editor.envir.scene.aframeNavigationMode)) {
        VRODOS.editor.envir.scene.aframeCollisionMode = VRODOS.editor.envir.scene.aframeNavigationMode === 'walkable' ? 'auto' : 'off';
    }

    const checkboxMap = {
        enableGeneralChat: 'enableGeneralChatCheckbox',
        enableAvatar: 'enableAvatarCheckbox',
        disableMovement: 'playerMovement'
    };

    if (checkboxMap[key]) {
        const element = document.getElementById(checkboxMap[key]);
        if (element) {
            element.checked = key === 'disableMovement' ? !parsedValue : parsedValue;
        }
    }

    const selectMap = {
        aframeNavigationMode: 'aframeNavigationModeSelect'
    };

    if (selectMap[key]) {
        const element = document.getElementById(selectMap[key]);
        if (element) {
            element.value = parsedValue;
        }
    }

    if (key === 'ClearColor') {
        vrodosSceneSettingsSyncClearColor(parsedValue);
    }

    if (key.startsWith('background') || key === 'aframeHorizonSkyPreset') {
        if (key === 'backgroundImagePath') VRODOS.editor.envir.scene.img_bcg_path = parsedValue;
        if (key === 'backgroundPresetOption') VRODOS.editor.envir.scene.preset_selection = parsedValue;
        VRODOS.ui.syncBackgroundControls();
    }

    if (key.startsWith('fog')) {
        vrodosSceneSettingsSyncFogField(key, parsedValue);
        VRODOS.ui.updateFog('loading');
    }
};
