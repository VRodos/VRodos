<aside id="right-elements-panel" aria-label="Scene sidebar">
    <div class="workspace-resize" data-resize="dock" role="separator" aria-label="Resize sidebar" aria-orientation="vertical" tabindex="0"></div>
    <div class="sidebar-head">
        <div role="tablist" aria-label="Scene tools" class="scene-segments">
            <button type="button" id="hierarchy-viewer-title" role="tab" aria-selected="true" aria-controls="hierarchy-viewer-container">
                <i data-lucide="layers"></i>Hierarchy
            </button>
            <button type="button" id="scene-options-tab" role="tab" aria-selected="false" aria-controls="scene-options" tabindex="-1">
                <i data-lucide="sliders-horizontal"></i>Scene options
            </button>
        </div>
        <button id="bt_close_hierarchy_toolbar" type="button"
                aria-label="Toggle scene sidebar" aria-expanded="true" title="Toggle scene sidebar">
            <i data-lucide="chevron-last"></i>
        </button>
    </div>

    <div id="hierarchy-viewer-container" role="tabpanel" aria-labelledby="hierarchy-viewer-title">
        <div class="hierarchy-search">
            <i data-lucide="search"></i>
            <input id="hierarchy-search" type="search" aria-label="Search objects" placeholder="Search objects" autocomplete="off">
            <label title="Filter objects" class="hierarchy-filter">
                <i data-lucide="funnel"></i>
                <select id="hierarchy-filter" aria-label="Filter objects">
                    <option value="">All objects</option>
                    <option value="locked">Locked</option>
                    <option value="unlocked">Unlocked</option>
                    <option value="lights">Lights</option>
                    <option value="models">3D models</option>
                </select>
            </label>
        </div>
        <div id="hierarchy-results" hidden>
            <span id="hierarchy-viewer-count" role="status"></span>
            <button type="button" id="hierarchy-reset">Clear filters</button>
        </div>
        <ul id="hierarchy-viewer" aria-label="Scene objects">
            <li id="hierarchy-skeleton" role="status">Loading objects…</li>
        </ul>
    </div>

    <div id="scene-options" role="tabpanel" aria-labelledby="scene-options-tab" hidden>
        <details open>
            <summary><i data-lucide="chevron-right"></i><i data-lucide="footprints"></i>Navigation</summary>
            <label class="scene-option">Mode
                <select id="aframeNavigationModeSelect" name="aframeNavigationModeSelect" form="3dAssetForm">
                    <option value="walk">Walk</option>
                    <option value="walkable">Walkable Surface</option>
                    <option value="fly">Fly</option>
                </select>
            </label>
            <label class="scene-option">Player movement<input type="checkbox" id="playerMovement" class="tw-toggle tw-toggle-sm" checked></label>
        </details>
        <details open>
            <summary><i data-lucide="chevron-right"></i><i data-lucide="mountain-snow"></i>Background</summary>
            <label class="scene-option">Style
                <select id="background-style">
                    <option value="4">None</option>
                    <option value="0" selected>Horizon</option>
                    <option value="1">Color</option>
                    <option value="2">Presets</option>
                    <option value="3">HDRI</option>
                </select>
            </label>
            <fieldset data-background="0" id="horizon-settings" aria-label="Build settings for sky and weather">
                <div class="sky-readout">
                    <div class="sky-line"><i data-lucide="sun"></i>Atmosphere<strong id="sky-atmosphere">Off</strong></div>
                    <div class="sky-line" id="sky-time" hidden>
                        <i data-lucide="clock-3"></i><i data-lucide="calendar-clock"></i><span>Sky time</span><strong></strong>
                    </div>
                    <div class="sky-line" id="sky-cycle" hidden><i data-lucide="orbit"></i>Day-night cycle<strong class="active">On</strong></div>
                    <div class="sky-line sky-weather"><i data-lucide="cloud"></i>Clouds<strong id="sky-clouds">Off</strong></div>
                    <div class="sky-line" id="sky-coverage" hidden>
                        <i data-lucide="cloudy"></i>Cloud coverage<strong><span aria-hidden="true"></span><span></span></strong>
                    </div>
                </div>
                <button type="button" id="configure-sky" aria-haspopup="dialog" aria-controls="compile-dialog">
                    <i data-lucide="sliders-horizontal"></i>Configure sky &amp; weather<i data-lucide="arrow-up-right"></i>
                </button>
            </fieldset>
            <fieldset data-background="1" hidden>
                <label class="scene-option">Color
                    <span class="scene-color"><input id="jscolorpick" type="color" value="#000000"><output for="jscolorpick">#000000</output></span>
                </label>
                <input type="hidden" id="sceneClearColor" name="sceneClearColor" form="3dAssetForm" value="#000000">
            </fieldset>
            <fieldset data-background="2" hidden>
                <label class="scene-option">Preset
                    <select name="presetsBcg" id="presetsBcg">
                        <option value="default">Default</option>
                        <option value="egypt">Egypt</option>
                        <option value="forest">Forest</option>
                        <option value="contact">Contact</option>
                        <option value="checkerboard">Checkerboard</option>
                        <option value="goldmine">Goldmine</option>
                        <option value="goaland">Goaland</option>
                        <option value="yavapai">Yavapai</option>
                        <option value="threetowers">Threetowers</option>
                        <option value="arches">Arches</option>
                        <option value="tron">Tron</option>
                        <option value="japan">Japan</option>
                        <option value="dream">Dream</option>
                        <option value="poison">Poison</option>
                        <option value="volcano">Volcano</option>
                        <option value="starry">Starry</option>
                        <option value="osiris">Osiris</option>
                        <option value="moon">Moon</option>
                        <option value="ocean">Ocean</option>
                    </select>
                </label>
                <label class="scene-option">Preset ground<input id="presetGroundToggle" type="checkbox" class="tw-toggle tw-toggle-sm" checked></label>
            </fieldset>
            <fieldset data-background="3" id="hdri-settings" hidden>
                <canvas width="400" height="200" aria-label="HDRI panorama preview" hidden></canvas>
                <div id="hdri-name"></div>
                <input id="hdri-file" type="file" accept=".exr,.hdr,.zip" hidden>
                <div class="hdri-actions">
                    <button id="hdri-upload" type="button">Upload HDRI</button>
                    <button id="hdri-remove" type="button" hidden>Remove</button>
                </div>
                <div id="hdri-status" role="status" aria-live="polite"></div>
                <label class="hdri-slider">Rotation <output></output>
                    <input type="range" min="0" max="360" step="1" value="0" data-setting="hdriRotation">
                </label>
                <label class="hdri-slider">Sky exposure <output></output>
                    <input type="range" min="-5" max="5" step="0.1" value="0" data-setting="hdriExposure">
                </label>
                <label class="scene-option">Use for lighting &amp; reflections
                    <input type="checkbox" class="tw-toggle tw-toggle-sm" checked data-setting="hdriLighting">
                </label>
                <label class="hdri-slider">Lighting intensity <output></output>
                    <input type="range" min="0" max="5" step="0.1" value="1" data-setting="hdriIntensity">
                </label>
                <label class="scene-option">Desktop / PC VR
                    <select data-setting="hdriResolution"><option value="4k">4K</option><option value="8k">8K</option></select>
                </label>
            </fieldset>
        </details>

        <details open>
            <summary><i data-lucide="chevron-right"></i><i data-lucide="cloud"></i>Fog</summary>
            <div id="FogTypeRadioButtonList" class="scene-segments" role="radiogroup" aria-label="Fog type">
                <input type="radio" id="RadioNoFog" name="fog-mode" checked value="none">
                <label for="RadioNoFog">None</label>
                <input type="radio" id="RadioLinearFog" name="fog-mode" value="linear">
                <label for="RadioLinearFog">Linear</label>
                <input type="radio" id="RadioExponentialFog" name="fog-mode" value="exponential">
                <label for="RadioExponentialFog" title="Exponential fog">Exp</label>
            </div>
            <input type="hidden" id="FogType" name="FogType" form="3dAssetForm" value="none">
            <div id="FogValues" hidden>
                <label class="scene-option">Color
                    <span class="scene-color"><input id="jscolorpickFog" type="color" value="#ffffff"><output for="jscolorpickFog">#FFFFFF</output></span>
                </label>
                <input type="hidden" id="FogColor" name="FogColor" form="3dAssetForm" value="#ffffff">
                <div id="fog-distances">
                    <div class="fog-fields">
                        <label>Near<span><input type="number" id="FogNear" name="FogNear" form="3dAssetForm" min="0" step="any" value="0" required>m</span></label>
                        <label>Far<span><input type="number" id="FogFar" name="FogFar" form="3dAssetForm" min="0" step="any" value="230" required>m</span></label>
                    </div>
                    <div class="fog-range">
                        <input type="range" id="fog-near-range" aria-label="Near fog distance in metres" min="0" max="240" step="0.1" value="0">
                        <input type="range" id="fog-far-range" aria-label="Far fog distance in metres" min="0" max="240" step="0.1" value="230">
                    </div>
                    <div class="fog-ticks"><span>0 m</span><span id="fog-range-max">240 m</span></div>
                </div>
                <div id="fog-exponential" hidden>
                    <label class="scene-option" for="FogDensitySlider">Density<span id="FogDensityLabel">OFF</span></label>
                    <input type="range" min="0" max="3" value="0" step="1" id="FogDensitySlider">
                    <div class="fog-ticks"><span>Off</span><span>Far</span><span>Mid</span><span>Near</span></div>
                    <input type="hidden" id="FogDensity" name="FogDensity" form="3dAssetForm" value="0">
                </div>
            </div>
        </details>

        <details open>
            <summary><i data-lucide="chevron-right"></i><i data-lucide="users"></i>Multiplayer</summary>
            <label class="scene-option">Global chat<input type="checkbox" id="enableGeneralChatCheckbox" name="enableGeneralChatCheckbox" form="3dAssetForm" class="tw-toggle tw-toggle-sm"></label>
            <label class="scene-option">Avatar selection<input type="checkbox" id="enableAvatarCheckbox" name="enableAvatarCheckbox" form="3dAssetForm" class="tw-toggle tw-toggle-sm"></label>
        </details>
    </div>
    <div id="object-controls-panel" class="tw-hidden" role="region" aria-labelledby="object-controls-title">
        <div id="object-controls-header">
            <div class="object-heading">
                <div id="object-controls-title">Object controls</div>
                <div class="object-type"><i data-lucide="box" aria-hidden="true"></i><span id="object-controls-badge" class="tw-hidden"></span></div>
            </div>
            <button type="button" id="object-controls-close" title="Close panel" aria-label="Close panel"><i data-lucide="x"></i></button>
        </div>

        <div class="object-controls-body">
            <details id="metric-panel" name="object-inspector" open hidden>
                <summary><i data-lucide="chevron-right"></i>Dimensions<small id="metric-summary"></small></summary>
                <div id="metric-size" title="Model axes at the current scale, before placement rotation">
                    <span>Width<b></b></span><span>Height<b></b></span><span>Depth<b></b></span>
                </div>
                <div id="metric-actions">
                    <button type="button" id="metric-start"><i data-lucide="ruler"></i>Calibrate scale</button>
                    <button type="button" id="metric-frame"><i data-lucide="maximize"></i>Fit model in view</button>
                </div>
            </details>

            <details id="object-properties-container" name="object-inspector" style="display:none;">
                <summary><i data-lucide="chevron-right"></i>Scene settings<small id="object-settings-summary"></small></summary>
                <?php require __DIR__ . '/vrodos-edit-3D-scene-Popups.php'; ?>
                <div id="object-category-settings"></div>
                <div id="object-physical-settings"></div>
            </details>
        </div>
    </div>
</aside>
