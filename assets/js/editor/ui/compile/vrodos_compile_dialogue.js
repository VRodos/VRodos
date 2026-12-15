window.addEventListener('DOMContentLoaded', () => {
    const Shared = VRodosCompileUI.Shared;


    /**
     * Bridge functions for Pmndrs AA derivation
     */
    function derivePmndrsAAModeFromAAQuality(value) {
        return VRodosCompileUI.General.normalizeAAQuality(value) === 'off' ? 'none' : 'msaa';
    }

    function derivePmndrsAAPresetFromAAQuality(value) {
        switch (VRodosCompileUI.General.normalizeAAQuality(value)) {
            case 'high': return 'high';
            case 'ultra': return 'ultra';
            case 'off':
            case 'balanced':
            default: return 'medium';
        }
    }

    function normalizeRuntimeMode(value) {
        return value === 'networked' ? 'networked' : 'single-player';
    }

    function getCompileDialogElements() {
        return {
            runtimeTarget: document.getElementById('compileRuntimeTargetSelect'),
            runtimeTargetHint: document.getElementById('compileRuntimeTargetHint'),
            vrHeadsetPolicyPanel: document.getElementById('compileVrHeadsetPolicyPanel'),
            vrHeadsetSkyTime: document.getElementById('compileVrHeadsetSkyTimeSelect'),
            vrHeadsetAssetQuality: document.getElementById('compileVrHeadsetAssetQualitySelect'),
            vrHeadsetBakedLighting: document.getElementById('compileVrHeadsetBakedLightingToggle'),
            runtimeMode: document.getElementById('compileRuntimeModeSelect'),
            renderQuality: document.getElementById('compileRenderQualitySelect'),
            shadowQuality: document.getElementById('compileShadowQualitySelect'),
            aaQuality: document.getElementById('compileAAQualitySelect'),
            aaQualityWrapper: document.getElementById('compileAAQualityWrapper'),
            ambientOcclusionPreset: document.getElementById('compileAmbientOcclusionPresetSelect'),
            contactShadowPreset: document.getElementById('compileContactShadowPresetSelect'),
            fpsMeter: document.getElementById('compileFPSMeterToggle'),
            hoveringInteractables: document.getElementById('compileHoveringInteractablesToggle'),
            postFx: document.getElementById('compilePostFxToggle'),
            postFxColor: document.getElementById('compilePostFxColorToggle'),
            edgeAAStrength: document.getElementById('compileEdgeAAStrengthSlider'),
            edgeAAStrengthValue: document.getElementById('compileEdgeAAStrengthValue'),
            edgeAAWrapper: document.getElementById('compileEdgeAAWrapper'),
            bloomStrength: document.getElementById('compileBloomStrengthSelect'),
            exposurePreset: document.getElementById('compileExposurePresetSelect'),
            contrastPreset: document.getElementById('compileContrastPresetSelect'),
            colorGradingWrapper: document.getElementById('compileColorGradingWrapper'),
            reflectionsEnabled: document.getElementById('compileReflectionsEnabledToggle'),
            reflectionControlsWrapper: document.getElementById('compileReflectionControlsWrapper'),
            reflectionProfile: document.getElementById('compileReflectionProfileSelect'),
            reflectionSource: document.getElementById('compileReflectionSourceSelect'),
            reflectionSourceHint: document.getElementById('compileReflectionSourceHint'),
            sceneProbeControlsWrapper: document.getElementById('compileSceneProbeControlsWrapper'),
            sceneProbeUpdateMode: document.getElementById('compileSceneProbeUpdateModeSelect'),
            sceneProbeResolution: document.getElementById('compileSceneProbeResolutionSelect'),
            envMapPreset: document.getElementById('compileEnvMapPresetSelect'),
            envMapPresetWrapper: document.getElementById('compileEnvMapPresetWrapper'),
            ssrStrength: document.getElementById('compileSSRStrengthSelect'),
            taaEnabled: document.getElementById('compilePostFxTAAToggle'),
            postFxEngine: document.getElementById('compilePostFxEngineSelect'),
            postFxEngineTabLegacy: document.getElementById('compilePostFxEngineTabLegacy'),
            postFxEngineTabPmndrs: document.getElementById('compilePostFxEngineTabPmndrs'),
            postFxEngineHint: document.getElementById('compilePostFxEngineHint'),
            postFxEngineHintBadge: document.getElementById('compilePostFxEngineHintBadge'),
            legacyHorizonStageSize: document.getElementById('compileLegacyHorizonStageSizeSlider'),
            legacyHorizonStageSizeValue: document.getElementById('compileLegacyHorizonStageSizeValue'),
            legacyHorizonStageSizeRow: document.getElementById('compileLegacyHorizonStageSizeRow'),
            pmndrsAAWrapper: document.getElementById('compilePmndrsAAWrapper'),
            pmndrsAAMode: document.getElementById('compilePmndrsAAModeSelect'),
            pmndrsAAPresetWrapper: document.getElementById('compilePmndrsAAPresetWrapper'),
            pmndrsAAPreset: document.getElementById('compilePmndrsAAPresetSelect'),
            pmndrsBloomWrapper: document.getElementById('compilePmndrsBloomWrapper'),
            pmndrsBloomIntensity: document.getElementById('compilePmndrsBloomIntensitySlider'),
            pmndrsBloomIntensityValue: document.getElementById('compilePmndrsBloomIntensityValue'),
            pmndrsBloomThreshold: document.getElementById('compilePmndrsBloomThresholdSlider'),
            pmndrsBloomThresholdValue: document.getElementById('compilePmndrsBloomThresholdValue'),
            pmndrsToneMapping: document.getElementById('compilePmndrsToneMappingSelect'),
            pmndrsExposure: document.getElementById('compilePmndrsExposureSlider'),
            pmndrsExposureValue: document.getElementById('compilePmndrsExposureValue'),
            vrHeadsetExposure: document.getElementById('compileVrHeadsetExposureSlider'),
            vrHeadsetExposureValue: document.getElementById('compileVrHeadsetExposureValue'),
            pmndrsLensFlare: document.getElementById('compilePmndrsLensFlareToggle'),
            pmndrsLut: document.getElementById('compilePmndrsLutToggle'),
            pmndrsLutWrapper: document.getElementById('compilePmndrsLutWrapper'),
            pmndrsLutLook: document.getElementById('compilePmndrsLutLookSelect'),
            pmndrsLutStrength: document.getElementById('compilePmndrsLutStrengthSlider'),
            pmndrsLutStrengthValue: document.getElementById('compilePmndrsLutStrengthValue'),
            pmndrsVignette: document.getElementById('compilePmndrsVignetteToggle'),
            pmndrsVignetteWrapper: document.getElementById('compilePmndrsVignetteWrapper'),
            pmndrsVignetteDarkness: document.getElementById('compilePmndrsVignetteDarknessSlider'),
            pmndrsVignetteDarknessValue: document.getElementById('compilePmndrsVignetteDarknessValue'),
            pmndrsNoise: document.getElementById('compilePmndrsNoiseToggle'),
            pmndrsNoiseWrapper: document.getElementById('compilePmndrsNoiseWrapper'),
            pmndrsNoiseOpacity: document.getElementById('compilePmndrsNoiseOpacitySlider'),
            pmndrsNoiseOpacityValue: document.getElementById('compilePmndrsNoiseOpacityValue'),
            pmndrsChromaticAberration: document.getElementById('compilePmndrsChromaticAberrationToggle'),
            pmndrsChromaticAberrationWrapper: document.getElementById('compilePmndrsChromaticAberrationWrapper'),
            pmndrsChromaticAberrationOffset: document.getElementById('compilePmndrsChromaticAberrationOffsetSlider'),
            pmndrsChromaticAberrationOffsetValue: document.getElementById('compilePmndrsChromaticAberrationOffsetValue'),
            pmndrsAtmosphere: document.getElementById('compilePmndrsAtmosphereToggle'),
            pmndrsAtmosphereWrapper: document.getElementById('compilePmndrsAtmosphereWrapper'),
            pmndrsAtmospherePreset: document.getElementById('compilePmndrsAtmospherePresetSelect'),
            pmndrsAtmospherePresetIntensity: document.getElementById('compilePmndrsAtmospherePresetIntensitySlider'),
            pmndrsAtmospherePresetIntensityValue: document.getElementById('compilePmndrsAtmospherePresetIntensityValue'),
            pmndrsAtmosphereQuality: document.getElementById('compilePmndrsAtmosphereQualitySelect'),
            pmndrsCelestialMode: document.getElementById('compilePmndrsCelestialModeSelect'),
            pmndrsCelestialTimePresetWrapper: document.getElementById('compilePmndrsCelestialTimePresetWrapper'),
            pmndrsCelestialTimePreset: document.getElementById('compilePmndrsCelestialTimePresetSelect'),
            pmndrsCelestialDateTimeWrapper: document.getElementById('compilePmndrsCelestialDateTimeWrapper'),
            pmndrsCelestialDate: document.getElementById('compilePmndrsCelestialDateInput'),
            pmndrsCelestialUtcTime: document.getElementById('compilePmndrsCelestialUtcTimeInput'),
            pmndrsDayNightCycle: document.getElementById('compilePmndrsDayNightCycleToggle'),
            pmndrsDayNightCycleDuration: document.getElementById('compilePmndrsDayNightCycleDurationInput'),
            pmndrsGeospatial: document.getElementById('compilePmndrsGeospatialToggle'),
            pmndrsGeospatialLatitude: document.getElementById('compilePmndrsGeospatialLatitudeInput'),
            pmndrsGeospatialLongitude: document.getElementById('compilePmndrsGeospatialLongitudeInput'),
            pmndrsGeospatialAltitude: document.getElementById('compilePmndrsGeospatialAltitudeInput'),
            pmndrsAerialPerspective: document.getElementById('compilePmndrsAerialPerspectiveToggle'),
            pmndrsClouds: document.getElementById('compilePmndrsCloudsToggle'),
            pmndrsCloudsLightShafts: document.getElementById('compilePmndrsCloudsLightShaftsToggle'),
            pmndrsCloudsWrapper: document.getElementById('compilePmndrsCloudsWrapper'),
            pmndrsCloudsQuality: document.getElementById('compilePmndrsCloudsQualitySelect'),
            pmndrsCloudsCoverage: document.getElementById('compilePmndrsCloudsCoverageSlider'),
            pmndrsCloudsCoverageValue: document.getElementById('compilePmndrsCloudsCoverageValue'),
            pmndrsCloudsStyle: document.getElementById('compilePmndrsCloudsStyleSelect'),
            pmndrsCloudsWind: document.getElementById('compilePmndrsCloudsWindToggle'),
            pmndrsCloudsWindSpeed: document.getElementById('compilePmndrsCloudsWindSpeedSlider'),
            pmndrsCloudsWindSpeedValue: document.getElementById('compilePmndrsCloudsWindSpeedValue'),
            pmndrsCloudsWindDirection: document.getElementById('compilePmndrsCloudsWindDirectionSlider'),
            pmndrsCloudsWindDirectionValue: document.getElementById('compilePmndrsCloudsWindDirectionValue'),
            pmndrsCorrectAltitude: document.getElementById('compilePmndrsCorrectAltitudeToggle'),
            pmndrsAtmosphereAdvanced: document.getElementById('compilePmndrsAtmosphereAdvanced'),
            pmndrsSunElevation: document.getElementById('compilePmndrsSunElevationSlider'),
            pmndrsSunElevationValue: document.getElementById('compilePmndrsSunElevationValue'),
            pmndrsSunAzimuth: document.getElementById('compilePmndrsSunAzimuthSlider'),
            pmndrsSunAzimuthValue: document.getElementById('compilePmndrsSunAzimuthValue'),
            pmndrsSunDistance: document.getElementById('compilePmndrsSunDistanceSlider'),
            pmndrsSunDistanceValue: document.getElementById('compilePmndrsSunDistanceValue'),
            pmndrsSunAngularRadius: document.getElementById('compilePmndrsSunAngularRadiusSlider'),
            pmndrsSunAngularRadiusValue: document.getElementById('compilePmndrsSunAngularRadiusValue'),
            pmndrsAerialStrength: document.getElementById('compilePmndrsAerialStrengthSlider'),
            pmndrsAerialStrengthValue: document.getElementById('compilePmndrsAerialStrengthValue'),
            pmndrsAlbedoScale: document.getElementById('compilePmndrsAlbedoScaleSlider'),
            pmndrsAlbedoScaleValue: document.getElementById('compilePmndrsAlbedoScaleValue'),
            pmndrsTransmittance: document.getElementById('compilePmndrsTransmittanceToggle'),
            pmndrsInscatter: document.getElementById('compilePmndrsInscatterToggle'),
            pmndrsGround: document.getElementById('compilePmndrsGroundToggle'),
            pmndrsGroundAlbedo: document.getElementById('compilePmndrsGroundAlbedoInput'),
            pmndrsRayleighScale: document.getElementById('compilePmndrsRayleighScaleSlider'),
            pmndrsRayleighScaleValue: document.getElementById('compilePmndrsRayleighScaleValue'),
            pmndrsMieScatteringScale: document.getElementById('compilePmndrsMieScatteringScaleSlider'),
            pmndrsMieScatteringScaleValue: document.getElementById('compilePmndrsMieScatteringScaleValue'),
            pmndrsMieExtinctionScale: document.getElementById('compilePmndrsMieExtinctionScaleSlider'),
            pmndrsMieExtinctionScaleValue: document.getElementById('compilePmndrsMieExtinctionScaleValue'),
            pmndrsMiePhaseG: document.getElementById('compilePmndrsMiePhaseGSlider'),
            pmndrsMiePhaseGValue: document.getElementById('compilePmndrsMiePhaseGValue'),
            pmndrsAbsorptionScale: document.getElementById('compilePmndrsAbsorptionScaleSlider'),
            pmndrsAbsorptionScaleValue: document.getElementById('compilePmndrsAbsorptionScaleValue'),
            pmndrsMoon: document.getElementById('compilePmndrsMoonToggle'),
            pmndrsMoonPhase: document.getElementById('compilePmndrsMoonPhaseSelect'),
            pmndrsHorizonLightingPreset: document.getElementById('compilePmndrsHorizonLightingPresetSelect'),
            pmndrsHorizonKeyLightIntensity: document.getElementById('compilePmndrsHorizonKeyLightIntensitySlider'),
            pmndrsHorizonKeyLightIntensityValue: document.getElementById('compilePmndrsHorizonKeyLightIntensityValue'),
            pmndrsHorizonFillLightIntensity: document.getElementById('compilePmndrsHorizonFillLightIntensitySlider'),
            pmndrsHorizonFillLightIntensityValue: document.getElementById('compilePmndrsHorizonFillLightIntensityValue'),
            pmndrsResetBtn: document.getElementById('compilePmndrsResetBtn'),
            universalPostFxGroup: document.getElementById('compileUniversalPostFxGroup'),
            engineControlsColumn: document.getElementById('compileEngineControlsColumn'),
            legacyPane: document.getElementById('compileLegacyPane'),
            pmndrsPane: document.getElementById('compilePmndrsPane'),
        };
    }

    function normalizeContractBoolean(value, fallback) {
        if (typeof value === 'boolean') return value;
        if (value === 1 || value === '1' || value === 'true') return true;
        if (value === 0 || value === '0' || value === 'false') return false;
        return Boolean(fallback);
    }

    function normalizeContractValue(value, setting) {
        const fallback = setting.default;
        if (setting.type === 'boolean') {
            return normalizeContractBoolean(value, fallback);
        }
        if (setting.type === 'number') {
            let number = Number(value);
            if (!Number.isFinite(number)) number = Number(fallback);
            if (Number.isFinite(setting.min)) number = Math.max(setting.min, number);
            if (Number.isFinite(setting.max)) number = Math.min(setting.max, number);
            if (Number.isFinite(setting.step) && setting.step > 0) {
                const base = Number.isFinite(setting.min) ? setting.min : 0;
                number = base + Math.round((number - base) / setting.step) * setting.step;
                number = Number(number.toFixed(6));
            }
            return number;
        }
        if (setting.type === 'color') {
            const color = String(value == null ? '' : value).trim();
            return /^#?[0-9a-f]{6}$/i.test(color) ? `#${color.replace(/^#/, '').toLowerCase()}` : fallback;
        }
        if (setting.type === 'enum') {
            return (setting.allowed || []).includes(value) ? value : fallback;
        }
        if (setting.pattern && !(new RegExp(setting.pattern)).test(String(value == null ? '' : value))) {
            return fallback;
        }
        return value == null ? fallback : value;
    }

    function normalizeRuntimeContractSettings(scene) {
        const settings = (window.VRODOS_RUNTIME_SETTINGS_CONTRACT || {}).sceneSettings || {};
        Object.values(settings).forEach((setting) => {
            if (setting && setting.metadataKey) {
                scene[setting.metadataKey] = normalizeContractValue(scene[setting.metadataKey], setting);
            }
        });
    }

    function ensureCompileSceneSettingsDefaults() {
		if (typeof VRODOS.editor.envir === 'undefined' || !VRODOS.editor.envir || !VRODOS.editor.envir.scene) {
			return;
		}

        const scene = VRODOS.editor.envir.scene;
        const hasLightingPreset = scene.aframePmndrsHorizonLightingPreset != null && scene.aframePmndrsHorizonLightingPreset !== '';
        const hasKeyIntensity = Number.isFinite(Number(scene.aframePmndrsHorizonKeyLightIntensity));
        const hasFillIntensity = Number.isFinite(Number(scene.aframePmndrsHorizonFillLightIntensity));

        normalizeRuntimeContractSettings(scene);
        scene.aframeRuntimeMode = normalizeRuntimeMode(scene.aframeRuntimeMode);
        scene.aframePmndrsCelestialDate = VRodosCompileUI.Atmosphere.normalizeDate(scene.aframePmndrsCelestialDate, Shared.PMNDRS_TWEAK_DEFAULTS.celestialDate);
        scene.aframePmndrsCelestialUtcTime = VRodosCompileUI.Atmosphere.normalizeUtcTime(scene.aframePmndrsCelestialUtcTime, Shared.PMNDRS_TWEAK_DEFAULTS.celestialUtcTime);

        const lightingPresetFallback = Shared.normalizePmndrsHorizonLightingPreset(
            scene.aframeHorizonSkyPreset,
            Shared.PMNDRS_TWEAK_DEFAULTS.horizonLightingPreset
        );
        if (!hasLightingPreset) {
            scene.aframePmndrsHorizonLightingPreset = lightingPresetFallback;
        }
        const helperDefaults = Shared.getPmndrsHorizonHelperDefaults(
            scene.aframePmndrsHorizonLightingPreset === 'custom'
                ? lightingPresetFallback
                : scene.aframePmndrsHorizonLightingPreset
        );
        if (!hasKeyIntensity) {
            scene.aframePmndrsHorizonKeyLightIntensity = helperDefaults.keyLightIntensity;
        }
        if (!hasFillIntensity) {
            scene.aframePmndrsHorizonFillLightIntensity = helperDefaults.fillLightIntensity;
        }

        scene.aframePostFXSSREnabled = scene.aframePostFXSSRStrength !== 'off';
        if (scene.aframePostFXBloomEnabled === false) {
            scene.aframeBloomStrength = 'off';
        }
        scene.aframePostFXBloomEnabled = scene.aframeBloomStrength !== 'off';
        scene.aframePostFXVignetteEnabled = false;
    }

    // Read the same controls the build dialog has resolved for the current target.
    function syncSkySummary(controls) {
        const panel = document.getElementById('horizon-settings');
        if (!panel) return;

        const headset = VRodosCompileUI.General.isVrHeadsetTarget(controls);
        const atmosphere = controls.postFx.checked && controls.postFxEngine.value === 'pmndrs' &&
            controls.pmndrsAtmosphere.checked;
        const clouds = atmosphere && !headset && !controls.pmndrsClouds.disabled && controls.pmndrsClouds.checked;
        const cycle = atmosphere && controls.pmndrsDayNightCycle.checked;
        const dated = cycle || controls.pmndrsCelestialMode.value === 'datetime';
        const setStatus = (id, on) => {
            const status = document.getElementById(id);
            status.textContent = on ? 'On' : 'Off';
            status.classList.toggle('active', on);
        };
        setStatus('sky-atmosphere', atmosphere);
        setStatus('sky-clouds', clouds);
        document.getElementById('sky-cycle').hidden = !cycle;

        const time = document.getElementById('sky-time');
        time.hidden = !atmosphere;
        time.classList.toggle('dated', dated);
        time.querySelector('span').textContent = cycle ? 'Start time' : 'Sky time';
        const value = time.querySelector('strong');
        if (dated) {
            const date = controls.pmndrsCelestialDate.valueAsDate;
            const utc = controls.pmndrsCelestialUtcTime.value;
            const format = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };
            value.textContent = date && utc ? date.toLocaleDateString('en-GB', format) + ' · ' + utc + ' UTC' : '—';
        } else {
            value.textContent = controls.pmndrsAtmospherePreset.selectedOptions[0].textContent;
        }

        const coverage = document.getElementById('sky-coverage');
        coverage.hidden = !clouds;
        const percent = Math.round(controls.pmndrsCloudsCoverage.valueAsNumber * 100) + '%';
        coverage.style.setProperty('--amount', percent);
        coverage.querySelector('span:last-child').textContent = percent;
    }

    function syncCompilePostFxState() {
        const controls = getCompileDialogElements();
        if (!controls.postFx || !controls.bloomStrength || !controls.postFxColor || !controls.edgeAAStrength || !controls.exposurePreset || !controls.contrastPreset || !controls.reflectionProfile || !controls.reflectionSource) {
            return;
        }

        VRodosCompileUI.General.clearRuntimeTargetUI(controls);
        applyHeadsetStereoPostFxToControls(controls);

        const postFxEnabled = controls.postFx.checked;
        const colorGradingEnabled = postFxEnabled && controls.postFxColor.checked;
        const reflectionsEnabled = !controls.reflectionsEnabled || controls.reflectionsEnabled.checked === true;
        const reflectionControlsVisible = reflectionsEnabled;
        const reflectionControlsEnabled = postFxEnabled && reflectionsEnabled;
        const scene = VRODOS.editor.envir?.scene;
        const hdri = VRODOS.ui.usesHdriLighting(scene);
        const reflectionSource = hdri ? 'hdri' : VRodosCompileUI.PostFX.normalizeReflectionSource(controls.reflectionSource.value);
        const envLightingEnabled = reflectionControlsEnabled && reflectionSource === 'hdr';
        const sceneProbeControlsVisible = reflectionControlsVisible && reflectionSource === 'scene-probe';
        const bloomEnabled = postFxEnabled && VRodosCompileUI.PostFX.normalizeBloomStrength(controls.bloomStrength.value) !== 'off';
        const engine = controls.postFxEngine ? VRodosCompileUI.PostFX.normalizeEngine(controls.postFxEngine.value) : 'legacy';
        const isPmndrs = engine === 'pmndrs';
        VRodosCompileUI.General.updateUI(controls, isPmndrs);

        const edgeAAAvailable = postFxEnabled && !isPmndrs;
        
        VRodosCompileUI.PostFX.updateUI(controls, postFxEnabled, isPmndrs, bloomEnabled);

        controls.postFxColor.disabled = !postFxEnabled;
        controls.bloomStrength.disabled = !postFxEnabled;
        controls.reflectionProfile.disabled = !reflectionControlsEnabled;
        controls.reflectionSource.disabled = hdri || !reflectionControlsEnabled;
        controls.reflectionSource.hidden = Boolean(hdri);

        if (controls.reflectionSourceHint) {
            if (reflectionSource === 'takram-sky') {
                const takramReady = isPmndrs && controls.pmndrsAtmosphere && controls.pmndrsAtmosphere.checked === true;
                controls.reflectionSourceHint.textContent = takramReady
                    ? 'Captures the active Takram sky once and reuses one global PBR environment throughout the experience.'
                    : 'Requires the PMNDRS engine and Takram atmosphere.';
                controls.reflectionSourceHint.classList.toggle('tw-text-amber-600', !takramReady);
                controls.reflectionSourceHint.classList.toggle('tw-text-slate-400', takramReady);
            } else {
                controls.reflectionSourceHint.textContent = hdri
                    ? 'Using the scene HDRI. Disable lighting under Background to change the source.'
                    : reflectionSource === 'scene-probe'
                    ? 'Captures authored scene surroundings for reflections.'
                    : 'Uses the selected HDR environment for PBR lighting and reflections.';
                controls.reflectionSourceHint.classList.remove('tw-text-amber-600');
                controls.reflectionSourceHint.classList.add('tw-text-slate-400');
            }
        }

        if (controls.reflectionControlsWrapper) {
            controls.reflectionControlsWrapper.style.display = reflectionControlsVisible ? '' : 'none';
        }
        if (controls.sceneProbeControlsWrapper) {
            controls.sceneProbeControlsWrapper.style.display = sceneProbeControlsVisible ? '' : 'none';
        }
        if (controls.sceneProbeUpdateMode) {
            controls.sceneProbeUpdateMode.disabled = !reflectionControlsEnabled || reflectionSource !== 'scene-probe';
        }
        if (controls.sceneProbeResolution) {
            controls.sceneProbeResolution.disabled = !reflectionControlsEnabled || reflectionSource !== 'scene-probe';
        }
        
        if (controls.envMapPresetWrapper) {
            controls.envMapPresetWrapper.style.display = envLightingEnabled ? '' : 'none';
        }
        if (controls.envMapPreset) {
            controls.envMapPreset.disabled = !envLightingEnabled;
        }
        
        if (controls.colorGradingWrapper) {
            controls.colorGradingWrapper.style.display = colorGradingEnabled ? '' : 'none';
        }
        if (controls.edgeAAWrapper) {
            controls.edgeAAWrapper.style.display = edgeAAAvailable ? '' : 'none';
        }
        controls.exposurePreset.disabled = !colorGradingEnabled;
        controls.contrastPreset.disabled = !colorGradingEnabled;
        controls.edgeAAStrength.disabled = !edgeAAAvailable;

        if (controls.ssrStrength) {
            controls.ssrStrength.disabled = !postFxEnabled || isPmndrs;
            controls.ssrStrength.classList.toggle('tw-opacity-60', isPmndrs);
        }
        if (controls.taaEnabled) {
            controls.taaEnabled.disabled = !postFxEnabled || isPmndrs;
            if (controls.taaEnabled.parentElement) {
                controls.taaEnabled.parentElement.classList.toggle('tw-opacity-60', isPmndrs);
            }
        }

        const pmndrsTweakEnabled = postFxEnabled && isPmndrs;
        const pmndrsAAMode = controls.pmndrsAAMode ? VRodosCompileUI.PostFX.normalizePmndrsAAMode(controls.pmndrsAAMode.value) : Shared.PMNDRS_TWEAK_DEFAULTS.aaMode;
        const pmndrsAAPresetVisible = pmndrsTweakEnabled && pmndrsAAMode !== 'none';

        if (controls.pmndrsAAWrapper) {
            controls.pmndrsAAWrapper.style.display = pmndrsTweakEnabled ? '' : 'none';
        }
        if (controls.pmndrsAAMode) {
            controls.pmndrsAAMode.disabled = !pmndrsTweakEnabled;
        }
        if (controls.pmndrsAAPresetWrapper) {
            controls.pmndrsAAPresetWrapper.style.display = pmndrsAAPresetVisible ? '' : 'none';
        }
        if (controls.pmndrsAAPreset) {
            controls.pmndrsAAPreset.disabled = !pmndrsAAPresetVisible;
        }
        
        if (controls.pmndrsBloomWrapper) {
            controls.pmndrsBloomWrapper.style.display = bloomEnabled ? '' : 'none';
        }
        
        const pmndrsAtmoChecked = pmndrsTweakEnabled && controls.pmndrsAtmosphere && controls.pmndrsAtmosphere.checked === true;
        if (controls.pmndrsAtmosphereWrapper) {
            controls.pmndrsAtmosphereWrapper.style.display = pmndrsAtmoChecked ? '' : 'none';
        }

        VRodosCompileUI.Atmosphere.setAdvancedState(controls, pmndrsAtmoChecked);
        VRodosCompileUI.General.updateValueLabels(controls);
        VRodosCompileUI.General.applyRuntimeTargetUI(controls);
        syncSkySummary(controls);
    }

    function updatePmndrsValueLabels() {
        const c = getCompileDialogElements();
        if (c.vrHeadsetExposure && c.vrHeadsetExposureValue) {
            c.vrHeadsetExposureValue.textContent = Number(c.vrHeadsetExposure.value).toFixed(2);
        }
        VRodosCompileUI.General.updateValueLabels(c);
        VRodosCompileUI.PostFX.updateValueLabels(c);
        if (c.pmndrsSunElevation && c.pmndrsSunElevationValue) {
            c.pmndrsSunElevationValue.textContent = Shared.formatDegrees(c.pmndrsSunElevation.value);
        }
        if (c.pmndrsSunAzimuth && c.pmndrsSunAzimuthValue) {
            c.pmndrsSunAzimuthValue.textContent = Shared.formatDegrees(c.pmndrsSunAzimuth.value);
        }
        if (c.pmndrsSunAngularRadius && c.pmndrsSunAngularRadiusValue) {
            c.pmndrsSunAngularRadiusValue.textContent = Shared.formatRadius(c.pmndrsSunAngularRadius.value);
        }
        if (c.pmndrsSunDistance && c.pmndrsSunDistanceValue) {
            c.pmndrsSunDistanceValue.textContent = String(Math.round(parseFloat(c.pmndrsSunDistance.value) || 0));
        }
        if (c.pmndrsAtmospherePresetIntensity && c.pmndrsAtmospherePresetIntensityValue) {
            c.pmndrsAtmospherePresetIntensityValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsAtmospherePresetIntensity.value));
        }
        if (c.pmndrsCloudsCoverage && c.pmndrsCloudsCoverageValue) {
            c.pmndrsCloudsCoverageValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsCloudsCoverage.value));
        }
        if (c.pmndrsCloudsWindSpeed && c.pmndrsCloudsWindSpeedValue) {
            c.pmndrsCloudsWindSpeedValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsCloudsWindSpeed.value));
        }
        if (c.pmndrsCloudsWindDirection && c.pmndrsCloudsWindDirectionValue) {
            c.pmndrsCloudsWindDirectionValue.textContent = Shared.formatDegrees(c.pmndrsCloudsWindDirection.value);
        }
        if (c.pmndrsAerialStrength && c.pmndrsAerialStrengthValue) {
            c.pmndrsAerialStrengthValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsAerialStrength.value));
        }
        if (c.pmndrsAlbedoScale && c.pmndrsAlbedoScaleValue) {
            c.pmndrsAlbedoScaleValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsAlbedoScale.value));
        }
        if (c.pmndrsRayleighScale && c.pmndrsRayleighScaleValue) {
            c.pmndrsRayleighScaleValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsRayleighScale.value));
        }
        if (c.pmndrsMieScatteringScale && c.pmndrsMieScatteringScaleValue) {
            c.pmndrsMieScatteringScaleValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsMieScatteringScale.value));
        }
        if (c.pmndrsMieExtinctionScale && c.pmndrsMieExtinctionScaleValue) {
            c.pmndrsMieExtinctionScaleValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsMieExtinctionScale.value));
        }
        if (c.pmndrsMiePhaseG && c.pmndrsMiePhaseGValue) {
            c.pmndrsMiePhaseGValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsMiePhaseG.value));
        }
        if (c.pmndrsAbsorptionScale && c.pmndrsAbsorptionScaleValue) {
            c.pmndrsAbsorptionScaleValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsAbsorptionScale.value));
        }
        if (c.pmndrsHorizonKeyLightIntensity && c.pmndrsHorizonKeyLightIntensityValue) {
            c.pmndrsHorizonKeyLightIntensityValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsHorizonKeyLightIntensity.value));
        }
        if (c.pmndrsHorizonFillLightIntensity && c.pmndrsHorizonFillLightIntensityValue) {
            c.pmndrsHorizonFillLightIntensityValue.textContent = Shared.formatNumber(parseFloat(c.pmndrsHorizonFillLightIntensity.value));
        }
    }

    function getSceneHeadsetSkyTime() {
        const scene = VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene : null;
        if (!scene ||
            scene.aframePostFXEnabled !== true ||
            VRodosCompileUI.PostFX.normalizeEngine(scene.aframePostFXEngine) !== 'pmndrs' ||
            scene.aframePmndrsAtmosphereEnabled === false) {
            return 'off';
        }

        const mode = VRodosCompileUI.Atmosphere.normalizeCelestialMode(scene.aframePmndrsCelestialMode);
        const authoredPreset = mode === 'preset-time'
            ? scene.aframePmndrsCelestialTimePreset
            : scene.aframePmndrsAtmospherePreset;

        return VRodosCompileUI.General.normalizeHeadsetSkyTime(authoredPreset);
    }

    function applyHeadsetSkyTimeToControls(controls) {
        if (!controls || !controls.vrHeadsetSkyTime) {
            return;
        }

        const preset = VRodosCompileUI.General.normalizeHeadsetSkyTime(controls.vrHeadsetSkyTime.value);
        controls.vrHeadsetSkyTime.value = preset;
        if (preset === 'off') {
            return;
        }

        if (controls.postFx) {
            controls.postFx.checked = true;
        }
        if (controls.postFxEngine) {
            controls.postFxEngine.value = 'pmndrs';
        }
        if (controls.pmndrsAtmosphere) {
            controls.pmndrsAtmosphere.checked = true;
        }
        if (controls.pmndrsDayNightCycle) {
            controls.pmndrsDayNightCycle.checked = false;
        }

        VRodosCompileUI.Atmosphere.applyCelestialTimePreset(controls, preset);
        updatePmndrsValueLabels();
    }

    function applyHeadsetStereoPostFxToControls(controls) {
        if (!controls || !VRodosCompileUI.General.isHeadsetStereoPostFxAuthored(controls)) {
            return;
        }

        if (controls.postFx) {
            controls.postFx.checked = true;
        }
        if (controls.renderQuality) controls.renderQuality.value = 'high';
        if (controls.pmndrsToneMapping) controls.pmndrsToneMapping.value = 'aces-filmic';
        if (controls.pmndrsAtmosphere) controls.pmndrsAtmosphere.checked = true;
        if (controls.pmndrsAtmosphereQuality) controls.pmndrsAtmosphereQuality.value = 'quality';
        if (controls.postFxEngine) {
            controls.postFxEngine.value = 'pmndrs';
        }
        if (controls.pmndrsAAMode) {
            controls.pmndrsAAMode.value = 'none';
        }
        if (controls.pmndrsAAPreset) {
            controls.pmndrsAAPreset.value = 'medium';
        }
    }

    function applyCompileDialogSettingsToScene() {
        if (typeof VRODOS.editor.envir === 'undefined' || !VRODOS.editor.envir.scene) {
            return;
        }

        const controls = getCompileDialogElements();
        if (!controls.renderQuality || !controls.shadowQuality || !controls.aaQuality || !controls.ambientOcclusionPreset || !controls.contactShadowPreset || !controls.fpsMeter || !controls.postFx || !controls.postFxColor || !controls.edgeAAStrength || !controls.bloomStrength || !controls.exposurePreset || !controls.contrastPreset || !controls.reflectionProfile || !controls.reflectionSource) {
            return;
        }

        ensureCompileSceneSettingsDefaults();

        VRodosCompileUI.General.syncToScene(controls);
        if (controls.runtimeMode) {
            VRODOS.editor.envir.scene.aframeRuntimeMode = normalizeRuntimeMode(controls.runtimeMode.value);
        }
        if (controls.hoveringInteractables) {
            VRODOS.editor.envir.scene.aframeHoveringInteractables = Boolean(controls.hoveringInteractables.checked);
        }
        applyHeadsetStereoPostFxToControls(controls);
        if (VRodosCompileUI.General.isVrHeadsetTarget(controls)) {
            controls.pmndrsToneMapping.value = 'aces-filmic';
            controls.pmndrsExposure.value = controls.vrHeadsetExposure.value;
        }
        VRodosCompileUI.PostFX.syncToScene(controls);
        
        const headsetPolicyPostFxAuthored = VRodosCompileUI.General.isHeadsetSkyTimeAuthored(controls) ||
            VRodosCompileUI.General.isHeadsetStereoPostFxAuthored(controls);
        const selectedPostFxEngine = headsetPolicyPostFxAuthored
            ? 'pmndrs'
            : controls.postFx.checked === true
            ? VRodosCompileUI.PostFX.normalizeEngine(controls.postFxEngine.value)
            : 'legacy';
        VRODOS.editor.envir.scene.aframePostFXEngine = selectedPostFxEngine;
        const edgeAAValue = VRodosCompileUI.General.normalizeEdgeAAStrengthLevel(controls.edgeAAStrength.value);
        VRODOS.editor.envir.scene.aframePostFXEdgeAAEnabled = selectedPostFxEngine !== 'pmndrs' && edgeAAValue > 0;
        VRODOS.editor.envir.scene.aframePostFXEdgeAAStrength = edgeAAValue > 0 ? edgeAAValue : (VRODOS.editor.envir.scene.aframePostFXEdgeAAStrength || 3);

        if (controls.pmndrsAAMode) {
            VRODOS.editor.envir.scene.aframePmndrsAAMode = VRodosCompileUI.PostFX.normalizePmndrsAAMode(controls.pmndrsAAMode.value);
        }
        if (controls.pmndrsAAPreset) {
            VRODOS.editor.envir.scene.aframePmndrsAAPreset = VRodosCompileUI.PostFX.normalizePmndrsAAPreset(controls.pmndrsAAPreset.value);
        }

        // Delegate Atmosphere synchronization to module
        VRodosCompileUI.Atmosphere.syncToScene(controls);
        syncSkySummary(controls);
        if (VRODOS.ui.desktopPerformanceProfiles && typeof VRODOS.ui.desktopPerformanceProfiles.captureActive === 'function') {
            VRODOS.ui.desktopPerformanceProfiles.captureActive();
        }
    }

    window.vrodosApplyCompileDialogSettingsToScene = applyCompileDialogSettingsToScene;
    VRODOS.ui.applyCompileDialogSettingsToScene = applyCompileDialogSettingsToScene;
    VRODOS.ui.ensureCompileSceneSettingsDefaults = ensureCompileSceneSettingsDefaults;

    function syncCompileDialogFromSceneSettings() {
        const controls = getCompileDialogElements();

        if (!controls.renderQuality || !controls.shadowQuality || !controls.aaQuality || !controls.ambientOcclusionPreset || !controls.contactShadowPreset || !controls.fpsMeter || !controls.postFx || !controls.postFxColor || !controls.edgeAAStrength || !controls.bloomStrength || !controls.exposurePreset || !controls.contrastPreset || !controls.reflectionProfile || !controls.reflectionSource) {
            return;
        }

        ensureCompileSceneSettingsDefaults();

        if (controls.runtimeTarget) {
            controls.runtimeTarget.value = VRodosCompileUI.General.normalizeRuntimeTarget(VRODOS.editor.envir.scene.aframeBuildTarget);
        }
        if (controls.vrHeadsetAssetQuality) {
            controls.vrHeadsetAssetQuality.value = VRODOS.editor.envir.scene.aframeVrHeadsetAssetQuality;
        }
        if (controls.vrHeadsetBakedLighting) {
            controls.vrHeadsetBakedLighting.checked = VRODOS.editor.envir.scene.aframeVrHeadsetBakedLightingEnabled === true;
        }
        controls.renderQuality.value = VRODOS.editor.envir.scene.aframeRenderQuality || 'standard';
        controls.shadowQuality.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeShadowQuality
            ? VRODOS.editor.envir.scene.aframeShadowQuality
            : 'medium';
        controls.aaQuality.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeAAQuality
            ? VRodosCompileUI.General.normalizeAAQuality(VRODOS.editor.envir.scene.aframeAAQuality)
            : 'balanced';
        controls.ambientOcclusionPreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
            ? VRodosCompileUI.General.normalizeAmbientOcclusionPreset(VRODOS.editor.envir.scene.aframeAmbientOcclusionPreset)
            : 'balanced';
        controls.contactShadowPreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
            ? VRodosCompileUI.General.normalizeContactShadowPreset(VRODOS.editor.envir.scene.aframeContactShadowPreset)
            : 'soft';
        controls.fpsMeter.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeFPSMeterEnabled);
        if (controls.runtimeMode) {
            controls.runtimeMode.value = normalizeRuntimeMode(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframeRuntimeMode : 'single-player');
        }
        if (controls.hoveringInteractables) {
            controls.hoveringInteractables.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframeHoveringInteractables !== false;
        }
        controls.postFx.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePostFXEnabled);
        if (controls.legacyHorizonStageSize) {
            controls.legacyHorizonStageSize.value = VRodosCompileUI.General.clampLegacyHorizonStageSize(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframeLegacyHorizonStageSize : 5000);
        }
        controls.postFxColor.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePostFXColorEnabled);

        const edgeAAEnabled = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePostFXEdgeAAEnabled !== false;
        const edgeAAStrength = VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePostFXEdgeAAStrength : 3;
        controls.edgeAAStrength.value = edgeAAEnabled ? VRodosCompileUI.General.normalizeEdgeAAStrengthLevel(edgeAAStrength) : 0;

        controls.bloomStrength.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
            ? VRodosCompileUI.PostFX.normalizeBloomStrength(VRODOS.editor.envir.scene.aframeBloomStrength)
            : 'off';
        controls.exposurePreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
            ? VRodosCompileUI.PostFX.normalizeExposurePreset(VRODOS.editor.envir.scene.aframeExposurePreset)
            : 'neutral';
        controls.contrastPreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
            ? VRodosCompileUI.PostFX.normalizeContrastPreset(VRODOS.editor.envir.scene.aframeContrastPreset)
            : 'balanced';
        if (controls.reflectionsEnabled) {
            controls.reflectionsEnabled.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) ||
                VRODOS.editor.envir.scene.aframeReflectionsEnabled !== false;
        }
        controls.reflectionProfile.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeReflectionProfile
            ? VRodosCompileUI.PostFX.normalizeReflectionProfile(VRODOS.editor.envir.scene.aframeReflectionProfile)
            : 'balanced';
        controls.reflectionSource.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeReflectionSource
            ? VRodosCompileUI.PostFX.normalizeReflectionSource(VRODOS.editor.envir.scene.aframeReflectionSource)
            : 'hdr';
        if (controls.sceneProbeUpdateMode) {
            controls.sceneProbeUpdateMode.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeSceneProbeUpdateMode
                ? VRodosCompileUI.PostFX.normalizeSceneProbeUpdateMode(VRODOS.editor.envir.scene.aframeSceneProbeUpdateMode)
                : Shared.SCENE_PROBE_DEFAULTS.updateMode;
        }
        if (controls.sceneProbeResolution) {
            controls.sceneProbeResolution.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeSceneProbeResolution
                ? VRodosCompileUI.PostFX.normalizeSceneProbeResolution(VRODOS.editor.envir.scene.aframeSceneProbeResolution)
                : Shared.SCENE_PROBE_DEFAULTS.resolution;
        }
        if (controls.envMapPreset) {
            controls.envMapPreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframeEnvMapPreset
                ? VRodosCompileUI.PostFX.normalizeEnvMapPreset(VRODOS.editor.envir.scene.aframeEnvMapPreset)
                : 'none';
        }
        if (controls.ssrStrength) {
            controls.ssrStrength.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePostFXSSRStrength
                ? VRodosCompileUI.PostFX.normalizeSSRStrength(VRODOS.editor.envir.scene.aframePostFXSSRStrength)
                : 'off';
        }
        if (controls.taaEnabled) {
            controls.taaEnabled.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePostFXTAAEnabled);
        }
        if (controls.postFxEngine) {
            controls.postFxEngine.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePostFXEngine
                ? VRodosCompileUI.PostFX.normalizeEngine(VRODOS.editor.envir.scene.aframePostFXEngine)
                : 'legacy';
        }
        if (controls.pmndrsAAMode) {
            let pmndrsAAModeValue = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.PostFX.normalizePmndrsAAMode(VRODOS.editor.envir.scene.aframePmndrsAAMode)
                : 'inherit';
            if (pmndrsAAModeValue === 'inherit') {
                pmndrsAAModeValue = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRodosCompileUI.PostFX.normalizeEngine(VRODOS.editor.envir.scene.aframePostFXEngine) === 'pmndrs'
                    ? derivePmndrsAAModeFromAAQuality(controls.aaQuality.value)
                    : Shared.PMNDRS_TWEAK_DEFAULTS.aaMode;
            }
            controls.pmndrsAAMode.value = pmndrsAAModeValue;
        }
        if (controls.pmndrsAAPreset) {
            let pmndrsAAPresetValue = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.PostFX.normalizePmndrsAAPreset(VRODOS.editor.envir.scene.aframePmndrsAAPreset)
                : 'inherit';
            if (pmndrsAAPresetValue === 'inherit') {
                pmndrsAAPresetValue = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRodosCompileUI.PostFX.normalizeEngine(VRODOS.editor.envir.scene.aframePostFXEngine) === 'pmndrs'
                    ? derivePmndrsAAPresetFromAAQuality(controls.aaQuality.value)
                    : Shared.PMNDRS_TWEAK_DEFAULTS.aaPreset;
            }
            controls.pmndrsAAPreset.value = pmndrsAAPresetValue;
        }

        if (controls.pmndrsBloomIntensity) {
            controls.pmndrsBloomIntensity.value = Shared.clampNumber(VRODOS.editor.envir?.scene?.aframePmndrsBloomIntensity, 0, 3, Shared.PMNDRS_TWEAK_DEFAULTS.bloomIntensity);
        }
        if (controls.pmndrsBloomThreshold) {
            controls.pmndrsBloomThreshold.value = Shared.clampNumber(VRODOS.editor.envir?.scene?.aframePmndrsBloomThreshold, 0, 1, Shared.PMNDRS_TWEAK_DEFAULTS.bloomThreshold);
        }
        if (controls.pmndrsExposure) {
            controls.pmndrsExposure.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsToneMappingExposure : 1.0, 0.1, 5, 1.0, 0.1);
        }
        if (controls.pmndrsToneMapping) {
            controls.pmndrsToneMapping.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.PostFX.normalizePmndrsToneMappingMode(VRODOS.editor.envir.scene.aframePmndrsToneMappingMode)
                : Shared.PMNDRS_TWEAK_DEFAULTS.toneMappingMode;
        }
        if (controls.vrHeadsetExposure) controls.vrHeadsetExposure.value = controls.pmndrsExposure.value;
        if (controls.pmndrsLensFlare) {
            controls.pmndrsLensFlare.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsLensFlareEnabled);
        }
        if (controls.pmndrsLut) {
            controls.pmndrsLut.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsLutEnabled);
        }
        if (controls.pmndrsLutLook) {
            controls.pmndrsLutLook.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.PostFX.normalizePmndrsLutLook(VRODOS.editor.envir.scene.aframePmndrsLutLook)
                : Shared.PMNDRS_TWEAK_DEFAULTS.lutLook;
        }
        if (controls.pmndrsLutStrength) {
            controls.pmndrsLutStrength.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsLutStrength : Shared.PMNDRS_TWEAK_DEFAULTS.lutStrength,
                0,
                1,
                Shared.PMNDRS_TWEAK_DEFAULTS.lutStrength
            );
        }
        if (controls.pmndrsVignetteDarkness) {
            controls.pmndrsVignetteDarkness.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsVignetteDarkness : 0.5, 0, 1, 0.5);
        }
        if (controls.pmndrsNoise) {
            controls.pmndrsNoise.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsNoiseEnabled);
        }
        if (controls.pmndrsNoiseOpacity) {
            controls.pmndrsNoiseOpacity.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsNoiseOpacity : Shared.PMNDRS_TWEAK_DEFAULTS.noiseOpacity,
                0,
                0.2,
                Shared.PMNDRS_TWEAK_DEFAULTS.noiseOpacity
            );
        }
        if (controls.pmndrsChromaticAberration) {
            controls.pmndrsChromaticAberration.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsChromaticAberrationEnabled);
        }
        if (controls.pmndrsChromaticAberrationOffset) {
            controls.pmndrsChromaticAberrationOffset.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsChromaticAberrationOffset : Shared.PMNDRS_TWEAK_DEFAULTS.chromaticAberrationOffset,
                0,
                0.006,
                Shared.PMNDRS_TWEAK_DEFAULTS.chromaticAberrationOffset
            );
        }
        if (controls.pmndrsAtmosphere) {
            controls.pmndrsAtmosphere.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePmndrsAtmosphereEnabled !== false;
        }
        if (controls.pmndrsAtmospherePreset) {
            controls.pmndrsAtmospherePreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsAtmospherePreset
                ? VRodosCompileUI.Atmosphere.normalizePreset(VRODOS.editor.envir.scene.aframePmndrsAtmospherePreset)
                : Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset;
        }
        if (controls.pmndrsAtmospherePresetIntensity) {
            controls.pmndrsAtmospherePresetIntensity.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsAtmospherePresetIntensity : Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePresetIntensity,
                0,
                1,
                Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePresetIntensity
            );
        }
        if (controls.pmndrsAtmosphereQuality) {
            controls.pmndrsAtmosphereQuality.value = VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsAtmosphereQuality
                ? VRodosCompileUI.Atmosphere.normalizeQuality(VRODOS.editor.envir.scene.aframePmndrsAtmosphereQuality)
                : Shared.PMNDRS_TWEAK_DEFAULTS.atmosphereQuality;
        }
        if (controls.pmndrsCelestialMode) {
            controls.pmndrsCelestialMode.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeCelestialMode(VRODOS.editor.envir.scene.aframePmndrsCelestialMode)
                : Shared.PMNDRS_TWEAK_DEFAULTS.celestialMode;
        }
        if (controls.pmndrsCelestialTimePreset) {
            controls.pmndrsCelestialTimePreset.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeCelestialTimePreset(VRODOS.editor.envir.scene.aframePmndrsCelestialTimePreset)
                : Shared.PMNDRS_TWEAK_DEFAULTS.celestialTimePreset;
        }
        if (controls.pmndrsCelestialDate) {
            controls.pmndrsCelestialDate.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeDate(VRODOS.editor.envir.scene.aframePmndrsCelestialDate, Shared.PMNDRS_TWEAK_DEFAULTS.celestialDate)
                : Shared.PMNDRS_TWEAK_DEFAULTS.celestialDate;
        }
        if (controls.pmndrsCelestialUtcTime) {
            controls.pmndrsCelestialUtcTime.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeUtcTime(VRODOS.editor.envir.scene.aframePmndrsCelestialUtcTime, Shared.PMNDRS_TWEAK_DEFAULTS.celestialUtcTime)
                : Shared.PMNDRS_TWEAK_DEFAULTS.celestialUtcTime;
        }
        if (controls.vrHeadsetSkyTime) {
            controls.vrHeadsetSkyTime.value = getSceneHeadsetSkyTime();
        }
        if (controls.pmndrsDayNightCycle) {
            controls.pmndrsDayNightCycle.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsDayNightCycleEnabled);
        }
        if (controls.pmndrsDayNightCycleDuration) {
            controls.pmndrsDayNightCycleDuration.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsDayNightCycleDurationMinutes : Shared.PMNDRS_TWEAK_DEFAULTS.dayNightCycleDurationMinutes,
                0.25,
                1440,
                Shared.PMNDRS_TWEAK_DEFAULTS.dayNightCycleDurationMinutes
            );
        }
        if (controls.pmndrsGeospatial) {
            controls.pmndrsGeospatial.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsGeospatialEnabled);
        }
        if (controls.pmndrsAerialPerspective) {
            controls.pmndrsAerialPerspective.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsAerialPerspectiveEnabled);
        }
        if (controls.pmndrsClouds) {
            controls.pmndrsClouds.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsCloudsEnabled);
        }
        if (controls.pmndrsCloudsLightShafts) {
            controls.pmndrsCloudsLightShafts.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) ||
                VRODOS.editor.envir.scene.aframePmndrsCloudsLightShaftsEnabled !== false;
        }
        if (controls.pmndrsCloudsQuality) {
            controls.pmndrsCloudsQuality.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeCloudsQuality(VRODOS.editor.envir.scene.aframePmndrsCloudsQuality)
                : Shared.PMNDRS_TWEAK_DEFAULTS.cloudsQuality;
        }
        if (controls.pmndrsCloudsCoverage) {
            controls.pmndrsCloudsCoverage.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsCloudsCoverage : Shared.PMNDRS_TWEAK_DEFAULTS.cloudsCoverage,
                0,
                1,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsCoverage,
                0.01
            );
        }
        if (controls.pmndrsCloudsStyle) {
            controls.pmndrsCloudsStyle.value = VRODOS.editor.envir && VRODOS.editor.envir.scene
                ? VRodosCompileUI.Atmosphere.normalizeCloudsStyle(VRODOS.editor.envir.scene.aframePmndrsCloudsStyle)
                : Shared.PMNDRS_TWEAK_DEFAULTS.cloudsStyle;
        }
        if (controls.pmndrsCloudsWind) {
            controls.pmndrsCloudsWind.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) ||
                VRODOS.editor.envir.scene.aframePmndrsCloudsWindEnabled !== false;
        }
        if (controls.pmndrsCloudsWindSpeed) {
            controls.pmndrsCloudsWindSpeed.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsCloudsWindSpeed : Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindSpeed,
                0,
                2,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindSpeed,
                0.05
            );
        }
        if (controls.pmndrsCloudsWindDirection) {
            controls.pmndrsCloudsWindDirection.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsCloudsWindDirectionDeg : Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindDirectionDeg,
                0,
                360,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindDirectionDeg,
                1
            );
        }
        if (controls.pmndrsCorrectAltitude) {
            controls.pmndrsCorrectAltitude.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePmndrsCorrectAltitudeEnabled !== false;
        }
        if (controls.pmndrsGeospatialLatitude) {
            controls.pmndrsGeospatialLatitude.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsGeospatialLatitudeDeg : Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLatitudeDeg, -90, 90, Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLatitudeDeg);
        }
        if (controls.pmndrsGeospatialLongitude) {
            controls.pmndrsGeospatialLongitude.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsGeospatialLongitudeDeg : Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLongitudeDeg, -180, 180, Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLongitudeDeg);
        }
        if (controls.pmndrsGeospatialAltitude) {
            controls.pmndrsGeospatialAltitude.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsGeospatialAltitudeMeters : Shared.PMNDRS_TWEAK_DEFAULTS.geospatialAltitudeMeters, -500, 20000, Shared.PMNDRS_TWEAK_DEFAULTS.geospatialAltitudeMeters);
        }
        const lightingPresetFallback = Shared.normalizePmndrsHorizonLightingPreset(
            VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframeHorizonSkyPreset : 'natural',
            Shared.PMNDRS_TWEAK_DEFAULTS.horizonLightingPreset
        );
        const resolvedHorizonLightingPreset = Shared.normalizePmndrsHorizonLightingPreset(
            VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsHorizonLightingPreset : lightingPresetFallback,
            lightingPresetFallback
        );
        const helperDefaults = Shared.getPmndrsHorizonHelperDefaults(
            resolvedHorizonLightingPreset === 'custom' ? lightingPresetFallback : resolvedHorizonLightingPreset
        );
        if (controls.pmndrsHorizonLightingPreset) {
            controls.pmndrsHorizonLightingPreset.value = resolvedHorizonLightingPreset;
        }
        const resolvedAtmospherePreset = VRodosCompileUI.Atmosphere.normalizePreset(
            controls.pmndrsAtmospherePreset ? controls.pmndrsAtmospherePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset
        );
        const resolvedCelestialMode = VRodosCompileUI.Atmosphere.normalizeCelestialMode(
            controls.pmndrsCelestialMode ? controls.pmndrsCelestialMode.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialMode
        );
        if (resolvedCelestialMode === 'preset-time') {
            VRodosCompileUI.Atmosphere.applyCelestialTimePreset(
                controls,
                controls.pmndrsCelestialTimePreset ? controls.pmndrsCelestialTimePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialTimePreset
            );
        } else if (resolvedCelestialMode !== 'datetime' && resolvedAtmospherePreset !== 'custom') {
            VRodosCompileUI.Atmosphere.applyLookPreset(controls, resolvedAtmospherePreset);
        } else {
            if (controls.pmndrsSunElevation) {
                controls.pmndrsSunElevation.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsSunElevationDeg : Shared.PMNDRS_TWEAK_DEFAULTS.sunElevationDeg, -18, 85, Shared.PMNDRS_TWEAK_DEFAULTS.sunElevationDeg);
            }
            if (controls.pmndrsSunAzimuth) {
                controls.pmndrsSunAzimuth.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsSunAzimuthDeg : Shared.PMNDRS_TWEAK_DEFAULTS.sunAzimuthDeg, -180, 180, Shared.PMNDRS_TWEAK_DEFAULTS.sunAzimuthDeg);
            }
            if (controls.pmndrsSunDistance) {
                controls.pmndrsSunDistance.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsSunDistance : Shared.PMNDRS_TWEAK_DEFAULTS.sunDistance, 1500, 20000, Shared.PMNDRS_TWEAK_DEFAULTS.sunDistance);
            }
            if (controls.pmndrsSunAngularRadius) {
                controls.pmndrsSunAngularRadius.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsSunAngularRadius : Shared.PMNDRS_TWEAK_DEFAULTS.sunAngularRadius, 0.002, 0.03, Shared.PMNDRS_TWEAK_DEFAULTS.sunAngularRadius);
            }
            if (controls.pmndrsAerialStrength) {
                controls.pmndrsAerialStrength.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsAerialStrength : Shared.PMNDRS_TWEAK_DEFAULTS.aerialStrength, 0, 2, Shared.PMNDRS_TWEAK_DEFAULTS.aerialStrength);
            }
            if (controls.pmndrsAlbedoScale) {
                controls.pmndrsAlbedoScale.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsAlbedoScale : Shared.PMNDRS_TWEAK_DEFAULTS.albedoScale, 0, 2, Shared.PMNDRS_TWEAK_DEFAULTS.albedoScale);
            }
            if (controls.pmndrsTransmittance) {
                controls.pmndrsTransmittance.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePmndrsTransmittanceEnabled !== false;
            }
            if (controls.pmndrsInscatter) {
                controls.pmndrsInscatter.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePmndrsInscatterEnabled !== false;
            }
            if (controls.pmndrsGround) {
                controls.pmndrsGround.checked = !(VRODOS.editor.envir && VRODOS.editor.envir.scene) || VRODOS.editor.envir.scene.aframePmndrsGroundEnabled !== false;
            }
            if (controls.pmndrsGroundAlbedo) {
                controls.pmndrsGroundAlbedo.value = Shared.normalizeColorHex(
                    VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsGroundAlbedo : Shared.PMNDRS_TWEAK_DEFAULTS.groundAlbedo,
                    Shared.PMNDRS_TWEAK_DEFAULTS.groundAlbedo
                );
            }
            if (controls.pmndrsRayleighScale) {
                controls.pmndrsRayleighScale.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsRayleighScale : Shared.PMNDRS_TWEAK_DEFAULTS.rayleighScale, 0.1, 3, Shared.PMNDRS_TWEAK_DEFAULTS.rayleighScale);
            }
            if (controls.pmndrsMieScatteringScale) {
                controls.pmndrsMieScatteringScale.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsMieScatteringScale : Shared.PMNDRS_TWEAK_DEFAULTS.mieScatteringScale, 0.1, 3, Shared.PMNDRS_TWEAK_DEFAULTS.mieScatteringScale);
            }
            if (controls.pmndrsMieExtinctionScale) {
                controls.pmndrsMieExtinctionScale.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsMieExtinctionScale : Shared.PMNDRS_TWEAK_DEFAULTS.mieExtinctionScale, 0.1, 3, Shared.PMNDRS_TWEAK_DEFAULTS.mieExtinctionScale);
            }
            if (controls.pmndrsMiePhaseG) {
                controls.pmndrsMiePhaseG.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsMiePhaseG : Shared.PMNDRS_TWEAK_DEFAULTS.miePhaseG, 0, 0.99, Shared.PMNDRS_TWEAK_DEFAULTS.miePhaseG);
            }
            if (controls.pmndrsAbsorptionScale) {
                controls.pmndrsAbsorptionScale.value = Shared.clampNumber(VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsAbsorptionScale : Shared.PMNDRS_TWEAK_DEFAULTS.absorptionScale, 0.1, 3, Shared.PMNDRS_TWEAK_DEFAULTS.absorptionScale);
            }
            if (controls.pmndrsMoon) {
                controls.pmndrsMoon.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsMoonEnabled);
            }
        }
        if (resolvedCelestialMode === 'datetime' && controls.pmndrsMoon) {
            controls.pmndrsMoon.checked = Boolean(VRODOS.editor.envir && VRODOS.editor.envir.scene && VRODOS.editor.envir.scene.aframePmndrsMoonEnabled);
        }
        if (controls.pmndrsMoonPhase) {
            controls.pmndrsMoonPhase.value = VRodosCompileUI.Atmosphere.normalizeMoonPhase(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsMoonPhase : Shared.PMNDRS_TWEAK_DEFAULTS.moonPhase
            );
        }
        if (controls.pmndrsHorizonKeyLightIntensity) {
            controls.pmndrsHorizonKeyLightIntensity.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsHorizonKeyLightIntensity : helperDefaults.keyLightIntensity,
                0,
                3,
                helperDefaults.keyLightIntensity
            );
        }
        if (controls.pmndrsHorizonFillLightIntensity) {
            controls.pmndrsHorizonFillLightIntensity.value = Shared.clampNumber(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframePmndrsHorizonFillLightIntensity : helperDefaults.fillLightIntensity,
                0,
                3,
                helperDefaults.fillLightIntensity
            );
        }
        updatePmndrsValueLabels();

        syncCompilePostFxState();
    }

    window.syncCompileDialogFromSceneSettings = syncCompileDialogFromSceneSettings;
    VRODOS.ui.syncCompileDialogFromSceneSettings = syncCompileDialogFromSceneSettings;

    const controls = getCompileDialogElements();
    VRODOS.ui.focusSkySettings = function() {
        let target = controls.pmndrsAtmosphere;
        if (VRodosCompileUI.General.isVrHeadsetTarget(controls)) {
            target = controls.vrHeadsetSkyTime;
        } else {
            VRODOS.ui.desktopPerformanceProfiles.switchProfile('custom');
            // Show the prerequisite without enabling effects or changing engines.
            if (!controls.postFx.checked) target = controls.postFx;
            else if (controls.postFxEngine.value !== 'pmndrs') target = controls.postFxEngineTabPmndrs;
        }
        target.focus({ preventScroll: true });
        if (target === controls.pmndrsAtmosphere) {
            document.getElementById('compileAtmosphereCard').scrollIntoView({ block: 'start' });
        } else {
            target.scrollIntoView({ block: 'center', inline: 'nearest' });
        }
    };

    if (controls.runtimeTarget) {
        controls.runtimeTarget.addEventListener('change', () => {
            if (VRodosCompileUI.General.isVrHeadsetTarget(controls)) {
                controls.vrHeadsetExposure.value = controls.pmndrsExposure.value;
                updatePmndrsValueLabels();
            }
            syncCompilePostFxState();
        });
    }
    if (controls.vrHeadsetSkyTime) {
        controls.vrHeadsetSkyTime.addEventListener('change', () => {
            applyHeadsetSkyTimeToControls(controls);
            syncCompilePostFxState();
            VRodosCompileUI.PostFX.syncToScene(controls);
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.vrHeadsetAssetQuality) {
        controls.vrHeadsetAssetQuality.addEventListener('change', () => {
            VRodosCompileUI.General.syncToScene(controls);
        });
    }
    if (controls.vrHeadsetBakedLighting) {
        controls.vrHeadsetBakedLighting.addEventListener('change', () => VRodosCompileUI.General.syncToScene(controls));
    }
    if (controls.vrHeadsetExposure) {
        const syncHeadsetExposure = () => {
            controls.pmndrsExposure.value = controls.vrHeadsetExposure.value;
            controls.vrHeadsetExposureValue.textContent = Number(controls.vrHeadsetExposure.value).toFixed(2);
            if (VRODOS.editor && VRODOS.editor.envir && VRODOS.editor.envir.scene) {
                VRODOS.editor.envir.scene.aframePmndrsToneMappingExposureAuthored = true;
            }
            VRodosCompileUI.PostFX.syncToScene(controls);
        };
        controls.vrHeadsetExposure.addEventListener('input', syncHeadsetExposure);
        controls.vrHeadsetExposure.addEventListener('change', syncHeadsetExposure);
    }
    if (controls.renderQuality) {
        controls.renderQuality.addEventListener('change', () => {
            syncCompilePostFxState();
        });
    }
    if (controls.shadowQuality) {
        controls.shadowQuality.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.aaQuality) {
        controls.aaQuality.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.ambientOcclusionPreset) {
        controls.ambientOcclusionPreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.contactShadowPreset) {
        controls.contactShadowPreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.fpsMeter) {
        controls.fpsMeter.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.runtimeMode) {
        controls.runtimeMode.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.hoveringInteractables) {
        controls.hoveringInteractables.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.legacyHorizonStageSize) {
        controls.legacyHorizonStageSize.addEventListener('input', updatePmndrsValueLabels);
        controls.legacyHorizonStageSize.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.postFx) {
        controls.postFx.addEventListener('change', () => {
            syncCompilePostFxState();
        });
    }
    if (controls.postFxColor) {
        controls.postFxColor.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.edgeAAStrength) {
        controls.edgeAAStrength.addEventListener('input', () => {
            VRodosCompileUI.General.updateValueLabels(controls);
        });
        controls.edgeAAStrength.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.bloomStrength) {
        controls.bloomStrength.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.exposurePreset) {
        controls.exposurePreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.contrastPreset) {
        controls.contrastPreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.reflectionProfile) {
        controls.reflectionProfile.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.reflectionsEnabled) {
        controls.reflectionsEnabled.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.reflectionSource) {
        controls.reflectionSource.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.sceneProbeUpdateMode) {
        controls.sceneProbeUpdateMode.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.sceneProbeResolution) {
        controls.sceneProbeResolution.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.envMapPreset) {
        controls.envMapPreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.ssrStrength) {
        controls.ssrStrength.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.taaEnabled) {
        controls.taaEnabled.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.postFxEngine) {
        controls.postFxEngine.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsAAMode) {
        controls.pmndrsAAMode.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsAAPreset) {
        controls.pmndrsAAPreset.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsToneMapping) {
        controls.pmndrsToneMapping.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsLensFlare) {
        controls.pmndrsLensFlare.addEventListener('change', syncCompilePostFxState);
    }
    // Tab strip — clicking a tab writes the engine value into the hidden input
    // and re-runs the show/hide gating. Disabled tabs (when postFx is off) are no-ops.
    function bindEngineTab(tabEl) {
        if (!tabEl) return;
        tabEl.addEventListener('click', (e) => {
            e.preventDefault();
            if (tabEl.disabled) return;
            const engine = tabEl.getAttribute('data-engine') === 'pmndrs' ? 'pmndrs' : 'legacy';
            if (controls.postFxEngine) {
                controls.postFxEngine.value = engine;
            }
            syncCompilePostFxState();
        });
    }
    bindEngineTab(controls.postFxEngineTabLegacy);
    bindEngineTab(controls.postFxEngineTabPmndrs);
    const engineTabs = [controls.postFxEngineTabLegacy, controls.postFxEngineTabPmndrs].filter(Boolean);
    engineTabs.forEach((tab, index) => {
        tab.addEventListener('keydown', (event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            let next = index;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = engineTabs.length - 1;
            if (event.key === 'ArrowLeft') next = (index - 1 + engineTabs.length) % engineTabs.length;
            if (event.key === 'ArrowRight') next = (index + 1) % engineTabs.length;
            engineTabs[next].focus();
            engineTabs[next].click();
        });
    });
    [
        controls.pmndrsBloomIntensity,
        controls.pmndrsBloomThreshold,
        controls.pmndrsExposure,
        controls.pmndrsLutStrength,
        controls.pmndrsVignetteDarkness,
        controls.pmndrsNoiseOpacity,
        controls.pmndrsChromaticAberrationOffset,
        controls.pmndrsAtmospherePresetIntensity,
        controls.pmndrsCloudsCoverage,
        controls.pmndrsCloudsWindSpeed,
        controls.pmndrsCloudsWindDirection
    ].forEach((el) => {
        if (el) {
            el.addEventListener('input', updatePmndrsValueLabels);
        }
    });
    if (controls.pmndrsExposure) {
        const markPmndrsExposureAuthored = () => {
            if (VRODOS.editor && VRODOS.editor.envir && VRODOS.editor.envir.scene) {
                VRODOS.editor.envir.scene.aframePmndrsToneMappingExposureAuthored = true;
            }
        };
        controls.pmndrsExposure.addEventListener('input', markPmndrsExposureAuthored);
        controls.pmndrsExposure.addEventListener('change', markPmndrsExposureAuthored);
    }
    [
        controls.pmndrsSunElevation,
        controls.pmndrsSunAzimuth,
        controls.pmndrsSunAngularRadius,
        controls.pmndrsSunDistance,
        controls.pmndrsAerialStrength,
        controls.pmndrsAlbedoScale,
        controls.pmndrsRayleighScale,
        controls.pmndrsMieScatteringScale,
        controls.pmndrsMieExtinctionScale,
        controls.pmndrsMiePhaseG,
        controls.pmndrsAbsorptionScale
    ].forEach((el) => {
        if (el) {
            el.addEventListener('input', () => {
                updatePmndrsValueLabels();
                VRodosCompileUI.Atmosphere.markCustom(controls);
            });
        }
    });
    [
        controls.pmndrsHorizonKeyLightIntensity,
        controls.pmndrsHorizonFillLightIntensity
    ].forEach((el) => {
        if (el) {
            el.addEventListener('input', () => {
                updatePmndrsValueLabels();
                VRodosCompileUI.Atmosphere.markHorizonLightingCustom(controls);
            });
            el.addEventListener('change', syncCompilePostFxState);
        }
    });
    if (controls.pmndrsHorizonLightingPreset) {
        controls.pmndrsHorizonLightingPreset.addEventListener('change', () => {
            const fallbackPreset = Shared.normalizePmndrsHorizonLightingPreset(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframeHorizonSkyPreset : 'natural',
                Shared.PMNDRS_TWEAK_DEFAULTS.horizonLightingPreset
            );
            const preset = Shared.normalizePmndrsHorizonLightingPreset(controls.pmndrsHorizonLightingPreset.value, fallbackPreset);
            if (preset !== 'custom') {
                VRodosCompileUI.Atmosphere.applyHorizonLightingPreset(controls, preset);
            }
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    [
        controls.pmndrsTransmittance,
        controls.pmndrsInscatter,
        controls.pmndrsGround,
        controls.pmndrsGroundAlbedo,
        controls.pmndrsMoon
    ].forEach((el) => {
        if (el) {
            el.addEventListener('change', () => {
                const presetTimeMoonOverride = el === controls.pmndrsMoon &&
                    ['preset-time', 'datetime'].indexOf(VRodosCompileUI.Atmosphere.normalizeCelestialMode(controls.pmndrsCelestialMode ? controls.pmndrsCelestialMode.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialMode)) !== -1;
                if (!presetTimeMoonOverride) {
                    VRodosCompileUI.Atmosphere.markCustom(controls);
                }
                updatePmndrsValueLabels();
                syncCompilePostFxState();
            });
        }
    });
    if (controls.pmndrsVignette) {
        controls.pmndrsVignette.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsMoonPhase) {
        controls.pmndrsMoonPhase.addEventListener('change', () => {
            controls.pmndrsMoonPhase.value = VRodosCompileUI.Atmosphere.normalizeMoonPhase(controls.pmndrsMoonPhase.value);
            VRodosCompileUI.Atmosphere.syncToScene(controls);
            syncCompilePostFxState();
        });
    }
    if (controls.pmndrsLut) {
        controls.pmndrsLut.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsLutLook) {
        controls.pmndrsLutLook.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsNoise) {
        controls.pmndrsNoise.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsChromaticAberration) {
        controls.pmndrsChromaticAberration.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsAtmosphere) {
        controls.pmndrsAtmosphere.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsCelestialMode) {
        controls.pmndrsCelestialMode.addEventListener('change', () => {
            const mode = VRodosCompileUI.Atmosphere.normalizeCelestialMode(controls.pmndrsCelestialMode.value);
            controls.pmndrsCelestialMode.value = mode;
            if (mode === 'preset-time') {
                const skyTimePreset = VRodosCompileUI.Atmosphere.normalizePreset(controls.pmndrsAtmospherePreset ? controls.pmndrsAtmospherePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset);
                if (skyTimePreset !== 'custom') {
                    VRodosCompileUI.Atmosphere.applyLookPreset(controls, skyTimePreset);
                } else {
                    VRodosCompileUI.Atmosphere.applyCelestialTimePreset(
                        controls,
                        controls.pmndrsCelestialTimePreset ? controls.pmndrsCelestialTimePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialTimePreset
                    );
                }
            } else if (mode === 'manual') {
                VRodosCompileUI.Atmosphere.markCustom(controls);
            }
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsCelestialTimePreset) {
        controls.pmndrsCelestialTimePreset.addEventListener('change', () => {
            if (controls.pmndrsCelestialMode) {
                controls.pmndrsCelestialMode.value = 'preset-time';
            }
            VRodosCompileUI.Atmosphere.applyCelestialTimePreset(controls, controls.pmndrsCelestialTimePreset.value);
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    [controls.pmndrsCelestialDate, controls.pmndrsCelestialUtcTime].forEach((el) => {
        if (el) {
            el.addEventListener('change', () => {
                if (controls.pmndrsCelestialMode) {
                    controls.pmndrsCelestialMode.value = 'datetime';
                }
                syncCompilePostFxState();
                VRodosCompileUI.Atmosphere.syncToScene(controls);
            });
        }
    });
    if (controls.pmndrsDayNightCycle) {
        controls.pmndrsDayNightCycle.addEventListener('change', () => {
            if (controls.pmndrsDayNightCycle.checked === true && controls.pmndrsCelestialMode) {
                controls.pmndrsCelestialMode.value = 'datetime';
            }
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsDayNightCycleDuration) {
        controls.pmndrsDayNightCycleDuration.addEventListener('change', () => {
            controls.pmndrsDayNightCycleDuration.value = Shared.clampNumber(
                controls.pmndrsDayNightCycleDuration.value,
                0.25,
                1440,
                Shared.PMNDRS_TWEAK_DEFAULTS.dayNightCycleDurationMinutes
            );
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    [
        controls.pmndrsGeospatial,
        controls.pmndrsCorrectAltitude,
        controls.pmndrsAerialPerspective,
        controls.pmndrsClouds,
        controls.pmndrsCloudsLightShafts,
        controls.pmndrsCloudsQuality,
        controls.pmndrsCloudsStyle,
        controls.pmndrsCloudsWind,
        controls.pmndrsGeospatialLatitude,
        controls.pmndrsGeospatialLongitude,
        controls.pmndrsGeospatialAltitude
    ].forEach((el) => {
        if (el) {
            el.addEventListener('change', () => {
                syncCompilePostFxState();
                VRodosCompileUI.Atmosphere.syncToScene(controls);
            });
        }
    });
    if (controls.pmndrsAtmospherePreset) {
        controls.pmndrsAtmospherePreset.addEventListener('change', () => {
            const preset = VRodosCompileUI.Atmosphere.normalizePreset(controls.pmndrsAtmospherePreset.value);
            if (preset !== 'custom') {
                VRodosCompileUI.Atmosphere.applyLookPreset(controls, preset);
            } else if (controls.pmndrsCelestialMode) {
                controls.pmndrsCelestialMode.value = 'manual';
            }
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsAtmospherePresetIntensity) {
        controls.pmndrsAtmospherePresetIntensity.addEventListener('input', () => {
            const celestialMode = VRodosCompileUI.Atmosphere.normalizeCelestialMode(controls.pmndrsCelestialMode ? controls.pmndrsCelestialMode.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialMode);
            const preset = celestialMode === 'preset-time'
                ? VRodosCompileUI.Atmosphere.normalizeCelestialTimePreset(controls.pmndrsCelestialTimePreset ? controls.pmndrsCelestialTimePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.celestialTimePreset)
                : VRodosCompileUI.Atmosphere.normalizePreset(controls.pmndrsAtmospherePreset ? controls.pmndrsAtmospherePreset.value : Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset);
            if (celestialMode === 'preset-time') {
                VRodosCompileUI.Atmosphere.applyCelestialTimePreset(controls, preset);
            } else if (celestialMode !== 'datetime' && preset !== 'custom') {
                VRodosCompileUI.Atmosphere.applyLookPreset(controls, preset);
            }
            updatePmndrsValueLabels();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
        controls.pmndrsAtmospherePresetIntensity.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsAtmosphereQuality) {
        controls.pmndrsAtmosphereQuality.addEventListener('change', syncCompilePostFxState);
    }
    if (controls.pmndrsCloudsCoverage) {
        controls.pmndrsCloudsCoverage.addEventListener('input', () => syncSkySummary(controls));
        controls.pmndrsCloudsCoverage.addEventListener('change', () => {
            controls.pmndrsCloudsCoverage.value = Shared.clampNumber(
                controls.pmndrsCloudsCoverage.value,
                0,
                1,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsCoverage,
                0.01
            );
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsCloudsWindSpeed) {
        controls.pmndrsCloudsWindSpeed.addEventListener('change', () => {
            controls.pmndrsCloudsWindSpeed.value = Shared.clampNumber(
                controls.pmndrsCloudsWindSpeed.value,
                0,
                2,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindSpeed,
                0.05
            );
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsCloudsWindDirection) {
        controls.pmndrsCloudsWindDirection.addEventListener('change', () => {
            controls.pmndrsCloudsWindDirection.value = Shared.clampNumber(
                controls.pmndrsCloudsWindDirection.value,
                0,
                360,
                Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindDirectionDeg,
                1
            );
            updatePmndrsValueLabels();
            syncCompilePostFxState();
            VRodosCompileUI.Atmosphere.syncToScene(controls);
        });
    }
    if (controls.pmndrsResetBtn) {
        controls.pmndrsResetBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const c = getCompileDialogElements();
            if (c.pmndrsAAMode) c.pmndrsAAMode.value = Shared.PMNDRS_TWEAK_DEFAULTS.aaMode;
            if (c.pmndrsAAPreset) c.pmndrsAAPreset.value = Shared.PMNDRS_TWEAK_DEFAULTS.aaPreset;
            if (c.pmndrsBloomIntensity) c.pmndrsBloomIntensity.value = Shared.PMNDRS_TWEAK_DEFAULTS.bloomIntensity;
            if (c.pmndrsBloomThreshold) c.pmndrsBloomThreshold.value = Shared.PMNDRS_TWEAK_DEFAULTS.bloomThreshold;
            if (c.pmndrsExposure) c.pmndrsExposure.value = Shared.PMNDRS_TWEAK_DEFAULTS.toneMappingExposure;
            if (c.pmndrsToneMapping) c.pmndrsToneMapping.value = Shared.PMNDRS_TWEAK_DEFAULTS.toneMappingMode;
            if (c.vrHeadsetExposure) c.vrHeadsetExposure.value = c.pmndrsExposure.value;
            if (c.pmndrsLensFlare) c.pmndrsLensFlare.checked = Shared.PMNDRS_TWEAK_DEFAULTS.lensFlareEnabled;
            if (c.pmndrsLut) c.pmndrsLut.checked = Shared.PMNDRS_TWEAK_DEFAULTS.lutEnabled;
            if (c.pmndrsLutLook) c.pmndrsLutLook.value = Shared.PMNDRS_TWEAK_DEFAULTS.lutLook;
            if (c.pmndrsLutStrength) c.pmndrsLutStrength.value = Shared.PMNDRS_TWEAK_DEFAULTS.lutStrength;
            if (c.pmndrsVignette) c.pmndrsVignette.checked = Shared.PMNDRS_TWEAK_DEFAULTS.vignetteEnabled;
            if (c.pmndrsVignetteDarkness) c.pmndrsVignetteDarkness.value = Shared.PMNDRS_TWEAK_DEFAULTS.vignetteDarkness;
            if (c.pmndrsNoise) c.pmndrsNoise.checked = Shared.PMNDRS_TWEAK_DEFAULTS.noiseEnabled;
            if (c.pmndrsNoiseOpacity) c.pmndrsNoiseOpacity.value = Shared.PMNDRS_TWEAK_DEFAULTS.noiseOpacity;
            if (c.pmndrsChromaticAberration) c.pmndrsChromaticAberration.checked = Shared.PMNDRS_TWEAK_DEFAULTS.chromaticAberrationEnabled;
            if (c.pmndrsChromaticAberrationOffset) c.pmndrsChromaticAberrationOffset.value = Shared.PMNDRS_TWEAK_DEFAULTS.chromaticAberrationOffset;
            if (c.pmndrsAtmosphere) c.pmndrsAtmosphere.checked = Shared.PMNDRS_TWEAK_DEFAULTS.atmosphereEnabled;
            if (c.pmndrsAtmospherePreset) c.pmndrsAtmospherePreset.value = Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset;
            if (c.pmndrsAtmospherePresetIntensity) c.pmndrsAtmospherePresetIntensity.value = Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePresetIntensity;
            if (c.pmndrsAtmosphereQuality) c.pmndrsAtmosphereQuality.value = Shared.PMNDRS_TWEAK_DEFAULTS.atmosphereQuality;
            if (c.pmndrsClouds) c.pmndrsClouds.checked = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsEnabled;
            if (c.pmndrsCloudsLightShafts) c.pmndrsCloudsLightShafts.checked = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsLightShaftsEnabled;
            if (c.pmndrsCloudsQuality) c.pmndrsCloudsQuality.value = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsQuality;
            if (c.pmndrsCloudsCoverage) c.pmndrsCloudsCoverage.value = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsCoverage;
            if (c.pmndrsCloudsStyle) c.pmndrsCloudsStyle.value = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsStyle;
            if (c.pmndrsCloudsWind) c.pmndrsCloudsWind.checked = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindEnabled;
            if (c.pmndrsCloudsWindSpeed) c.pmndrsCloudsWindSpeed.value = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindSpeed;
            if (c.pmndrsCloudsWindDirection) c.pmndrsCloudsWindDirection.value = Shared.PMNDRS_TWEAK_DEFAULTS.cloudsWindDirectionDeg;
            if (c.pmndrsCelestialMode) c.pmndrsCelestialMode.value = Shared.PMNDRS_TWEAK_DEFAULTS.celestialMode;
            if (c.pmndrsCelestialTimePreset) c.pmndrsCelestialTimePreset.value = Shared.PMNDRS_TWEAK_DEFAULTS.celestialTimePreset;
            if (c.pmndrsCelestialDate) c.pmndrsCelestialDate.value = Shared.PMNDRS_TWEAK_DEFAULTS.celestialDate;
            if (c.pmndrsCelestialUtcTime) c.pmndrsCelestialUtcTime.value = Shared.PMNDRS_TWEAK_DEFAULTS.celestialUtcTime;
            if (c.pmndrsDayNightCycle) c.pmndrsDayNightCycle.checked = Shared.PMNDRS_TWEAK_DEFAULTS.dayNightCycleEnabled;
            if (c.pmndrsDayNightCycleDuration) c.pmndrsDayNightCycleDuration.value = Shared.PMNDRS_TWEAK_DEFAULTS.dayNightCycleDurationMinutes;
            if (c.pmndrsMoonPhase) c.pmndrsMoonPhase.value = Shared.PMNDRS_TWEAK_DEFAULTS.moonPhase;
            if (c.pmndrsGeospatial) c.pmndrsGeospatial.checked = Shared.PMNDRS_TWEAK_DEFAULTS.geospatialEnabled;
            if (c.pmndrsAerialPerspective) c.pmndrsAerialPerspective.checked = Shared.PMNDRS_TWEAK_DEFAULTS.aerialPerspectiveEnabled;
            if (c.pmndrsCorrectAltitude) c.pmndrsCorrectAltitude.checked = Shared.PMNDRS_TWEAK_DEFAULTS.correctAltitudeEnabled;
            if (c.pmndrsGeospatialLatitude) c.pmndrsGeospatialLatitude.value = Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLatitudeDeg;
            if (c.pmndrsGeospatialLongitude) c.pmndrsGeospatialLongitude.value = Shared.PMNDRS_TWEAK_DEFAULTS.geospatialLongitudeDeg;
            if (c.pmndrsGeospatialAltitude) c.pmndrsGeospatialAltitude.value = Shared.PMNDRS_TWEAK_DEFAULTS.geospatialAltitudeMeters;
            const lightingPresetFallback = Shared.normalizePmndrsHorizonLightingPreset(
                VRODOS.editor.envir && VRODOS.editor.envir.scene ? VRODOS.editor.envir.scene.aframeHorizonSkyPreset : 'natural',
                Shared.PMNDRS_TWEAK_DEFAULTS.horizonLightingPreset
            );
            if (c.pmndrsHorizonLightingPreset) c.pmndrsHorizonLightingPreset.value = lightingPresetFallback;
            const helperDefaults = Shared.getPmndrsHorizonHelperDefaults(lightingPresetFallback);
            if (c.pmndrsHorizonKeyLightIntensity) c.pmndrsHorizonKeyLightIntensity.value = helperDefaults.keyLightIntensity;
            if (c.pmndrsHorizonFillLightIntensity) c.pmndrsHorizonFillLightIntensity.value = helperDefaults.fillLightIntensity;
            if (VRODOS.editor && VRODOS.editor.envir && VRODOS.editor.envir.scene) {
                VRODOS.editor.envir.scene.aframePmndrsToneMappingExposureAuthored = false;
            }
            VRodosCompileUI.Atmosphere.applyLookPreset(c, Shared.PMNDRS_TWEAK_DEFAULTS.atmospherePreset);
            updatePmndrsValueLabels();
            syncCompilePostFxState();
        });
    }

    // Initial synchronization moved to vrodos_editor_initializer.js to ensure environment is ready

});
