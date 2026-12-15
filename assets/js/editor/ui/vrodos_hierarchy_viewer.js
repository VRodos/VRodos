/**
 *   Reset object in scene
 */
function _hierarchyGetRegistry() {
    return VRODOS.editor.sceneRegistry;
}

function _hierarchyGetObjectByUuid(uuid) {
    const registry = _hierarchyGetRegistry();
    return registry ? registry.get(uuid) : null;
}

function _hierarchyGetObjectByName(name) {
    const registry = _hierarchyGetRegistry();
    return registry ? registry.get(name) : null;
}

function _hierarchyGetSelectableRoots() {
    return typeof VRODOS.utils.getSelectableEditorSceneRoots === 'function'
        ? VRODOS.utils.getSelectableEditorSceneRoots()
        : [];
}

function _hierarchyGetSelectedObject() {
    return VRODOS.editor.transforms && typeof VRODOS.editor.transforms.getRealObject === 'function'
        ? VRODOS.editor.transforms.getRealObject()
        : null;
}

function _hierarchyGetSceneObjectRecord(name) {
    return typeof VRODOS.utils.sceneGetObjectRecord === 'function'
        ? VRODOS.utils.sceneGetObjectRecord(name, { create: false })
        : null;
}

const HIERARCHY_DIRECTOR_NAME = 'avatarCamera';
const HIERARCHY_LIGHT_TARGET_CATEGORY = 'lightTargetSpot';
const HIERARCHY_INTERNAL_VISUAL_NAMES = new Set(['SunSphere', 'SpotSphere', 'LampSphere', 'ambientSphere']);

function _hierarchyCategory(obj) {
    return obj ? (obj.category_name || '') : '';
}

function _hierarchyIsDirector(obj) {
    return Boolean(obj) && obj.name === HIERARCHY_DIRECTOR_NAME;
}

function _hierarchyIsLightTarget(obj) {
    return _hierarchyCategory(obj) === HIERARCHY_LIGHT_TARGET_CATEGORY;
}

function _hierarchyIsLightCategory(obj) {
    return _hierarchyCategory(obj).startsWith('light');
}

function _hierarchyIsLightSource(obj) {
    return _hierarchyIsLightCategory(obj) && !_hierarchyIsLightTarget(obj);
}

function _hierarchyIsLockedObject(obj) {
    return typeof VRODOS.utils.isEditorObjectLocked === 'function'
        ? VRODOS.utils.isEditorObjectLocked(obj)
        : Boolean(obj && obj.locked);
}

function _hierarchyIsInternalVisualObject(obj) {
    return Boolean(obj) &&
        (obj.vrodos_internal_helper === true || HIERARCHY_INTERNAL_VISUAL_NAMES.has(obj.name));
}

function _hierarchyIsTopLevelRoot(obj) {
    return _hierarchyIsDirector(obj) || !obj.parent || obj.parent.name === 'vrodosScene';
}

function _hierarchyShouldRenderObject(obj) {
    if (!obj || _hierarchyIsInternalVisualObject(obj) || !_hierarchyIsTopLevelRoot(obj)) {
        return false;
    }

    return Boolean(obj.isSelectableMesh || _hierarchyIsDirector(obj));
}

function _hierarchyCaptureTRS(obj) {
    if (!obj) {
        return null;
    }

    return {
        pos: obj.position.clone(),
        rot: obj.rotation.clone(),
        scale: obj.scale.clone()
    };
}

function _hierarchyCommitResetUndo(obj, oldTRS) {
    if (
        !obj ||
        !oldTRS ||
        typeof VRODOS.editor.undoManager === 'undefined' ||
        VRODOS.editor.undoManager.isExecuting
    ) {
        return;
    }

    const newTRS = _hierarchyCaptureTRS(obj);
    VRODOS.editor.undoManager.add(new VRODOS.editor.TransformCommand(obj, oldTRS, newTRS));
}

function _hierarchyApplyDefaultTRS(obj) {
    if (!obj) {
        return;
    }

    obj.position.set(0, 1.3, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    obj.updateMatrixWorld(true);
}

function _hierarchyApplyResetButtonState(resetButton, obj) {
    if (!resetButton) {
        return;
    }

    const isLocked = _hierarchyIsLockedObject(obj);
    const label = isLocked ? 'Reset disabled while asset is locked' : 'Reset asset';
    resetButton.disabled = isLocked;
    resetButton.setAttribute('aria-disabled', isLocked ? 'true' : 'false');
    resetButton.setAttribute('aria-label', label);
    resetButton.setAttribute('title', isLocked ? 'Unlock asset before resetting object' : 'Reset asset object');
}

function _hierarchyApplyDeleteButtonState(deleteButton, obj) {
    if (!deleteButton) {
        return;
    }

    const isLocked = _hierarchyIsLockedObject(obj);
    const label = isLocked ? 'Delete disabled while asset is locked' : 'Delete asset';
    deleteButton.disabled = isLocked;
    deleteButton.setAttribute('aria-disabled', isLocked ? 'true' : 'false');
    deleteButton.setAttribute('aria-label', label);
    deleteButton.setAttribute('title', isLocked ? 'Unlock asset before deleting object' : 'Delete asset object');
}

function _hierarchySyncResetSideEffects(obj) {
    if (!obj) {
        return;
    }

    if (_hierarchyGetSelectedObject() === obj && typeof VRODOS.editor.updatePositionsAndControls === 'function') {
        VRODOS.editor.updatePositionsAndControls({ force: true });
    }
    if (VRODOS.editor.sceneRegistry && typeof VRODOS.editor.sceneRegistry.invalidateBounds === 'function') {
        VRODOS.editor.sceneRegistry.invalidateBounds(obj);
    }
    if (typeof VRODOS.editor.requestRender === 'function') {
        VRODOS.editor.requestRender('hierarchy-reset');
    }
    if (typeof VRODOS.api.triggerAutoSave === 'function') {
        VRODOS.api.triggerAutoSave();
    }
}

VRODOS.ui.resetInScene = function(name) {
    let obj = null;

    if (name === HIERARCHY_DIRECTOR_NAME) {
        if (typeof VRODOS.editor.envir.resetDirectorTransform === 'function') {
            VRODOS.editor.envir.resetDirectorTransform();
        }
        obj = VRODOS.editor.envir.getDirectorObject();
    } else {
        obj = _hierarchyGetObjectByName(name);
        if (obj) {
            if (_hierarchyIsLockedObject(obj)) {
                if (typeof VRODOS.ui.updateHierarchyLockIcon === 'function') {
                    VRODOS.ui.updateHierarchyLockIcon(obj);
                }
                if (typeof VRODOS.editor.requestRender === 'function') {
                    VRODOS.editor.requestRender('hierarchy-reset-locked');
                }
                return;
            }
            const oldTRS = _hierarchyCaptureTRS(obj);
            _hierarchyApplyDefaultTRS(obj);
            _hierarchyCommitResetUndo(obj, oldTRS);
        }
    }

    _hierarchySyncResetSideEffects(obj);
}

/**
 * Get the Lucide icon for a scene object.
 * Tries category_slug first (taxonomy assets), then category_name (lights/pawn),
 * using the shared VRODOS_CATEGORY_ICONS map from vrodos_icons.js.
 */
function _hierarchyIconForObject(obj) {
    if (_hierarchyIsDirector(obj)) return VRODOS.ui.getCategoryIcon('director');
    const categorySlug = typeof VRODOS.utils.resolveSceneAssetCategory === 'function'
        ? VRODOS.utils.resolveSceneAssetCategory(obj)
        : obj.category_slug;
    return VRODOS.ui.getCategoryIcon(categorySlug) !== VRODOS.ui.icons.categoryIconDefault
        ? VRODOS.ui.getCategoryIcon(categorySlug)
        : VRODOS.ui.getCategoryIcon(obj.category_name);
}

/**
 * Friendly label map for light category_name values
 */
const _lightLabelMap = {
    'lightSun':     'Sun',
    'lightLamp':    'Lamp',
    'lightSpot':    'Spot',
    'lightAmbient': 'Ambient',
};

/**
 * Create a friendly display name for hierarchy items.
 * Lights: "Sun 1", "Lamp 2", etc. Target spots: "Sun 1 - Target"
 * Director stays "Director".  Others keep their asset_name.
 */
function _hierarchyDisplayName(obj) {
    if (_hierarchyIsDirector(obj)) return 'Director';

    const cat = _hierarchyCategory(obj);

    // For lights, count how many of the same type appear *before* this one in traversal order
    if (_lightLabelMap[cat]) {
        let index = 0;
        const roots = _hierarchyGetSelectableRoots();
        for (let i = 0; i < roots.length; i++) {
            const child = roots[i];
            if (child.category_name === cat && child.isSelectableMesh) {
                index++;
                if (child === obj) break;
            }
        }
        return `${_lightLabelMap[cat]  } ${  index}`;
    }

    if (_hierarchyIsLightTarget(obj)) {
        // Derive from the parent light's display name
        const parentName = obj.name.replace(`${HIERARCHY_LIGHT_TARGET_CATEGORY}_`, '');
        const parentObj = _hierarchyGetObjectByName(parentName);
        if (parentObj) {
            return `${_hierarchyDisplayName(parentObj)  } - Target`;
        }
        return 'Light Target';
    }

    return VRODOS.utils.displayText(obj.asset_name || obj.name);
}

/**
 * Resolve the "added to scene" timestamp for a hierarchy item.
 * Prefer the explicit persisted field, fall back to the legacy timestamp suffix.
 */
function _hierarchyCreatedLabel(obj) {
    if (!obj || _hierarchyIsDirector(obj)) return '';

    if (_hierarchyIsLightTarget(obj)) {
        const parentName = String(obj.name || '').replace(`${HIERARCHY_LIGHT_TARGET_CATEGORY}_`, '');
        const parentObj = _hierarchyGetObjectByName(parentName);
        if (parentObj && parentObj !== obj) {
            return _hierarchyCreatedLabel(parentObj);
        }
    }

    let addedAt = Number(obj.addedAt || 0);
    if (!Number.isFinite(addedAt) || addedAt <= 0) {
        const sceneRecord = _hierarchyGetSceneObjectRecord(obj.name);
        if (sceneRecord) {
            addedAt = Number(sceneRecord.addedAt || 0);
        }
    }

    if (Number.isFinite(addedAt) && addedAt > 0) {
        if (addedAt > 9999999999) {
            addedAt = Math.floor(addedAt / 1000);
        }
        return VRODOS.utils.formatWordPressDateTime(Math.floor(addedAt));
    }

    const name = String(obj.name || '');
    const match = name.match(/(\d{10})$/);
    if (!match) return '';

    return VRODOS.utils.formatWordPressDateTime(match[1]);
}

function _hierarchyAssetBrowserItemForObject(obj) {
    if (!obj || !window.vrodosAssetBrowserItemsById) {
        return null;
    }

    const assetId = obj.asset_id || '';
    if (assetId === '') {
        return null;
    }

    return window.vrodosAssetBrowserItemsById[String(assetId)] || null;
}

function _hierarchyAssessmentBadgesHTML(obj) {
    if (!obj) {
        return '';
    }

    const categorySlug = String(obj.category_slug || '').toLowerCase();
    const categoryName = String(obj.category_name || '').toLowerCase();
    const assetBrowserItem = _hierarchyAssetBrowserItemForObject(obj);
    const genericLevelsSource = obj.immerse_cefr_levels
        || (assetBrowserItem ? assetBrowserItem.immerse_cefr_levels || '' : '');
    const isAssessment = categorySlug === 'assessment' || categoryName === 'assessment';
    const buildLevelBadges = typeof VRODOS.ui.buildCefrLevelBadgesHTML === 'function'
        ? VRODOS.ui.buildCefrLevelBadgesHTML
        : function() { return ''; };
    const levelBadgesHTML = isAssessment
        ? buildLevelBadges(obj.assessment_levels || '', { emptyMeansAll: false, textClass: 'tw-text-emerald-200' })
        : buildLevelBadges(genericLevelsSource, { emptyMeansAll: false, textClass: 'tw-text-emerald-200' });

    if (!isAssessment && !levelBadgesHTML) {
        return '';
    }

    const assessmentType = VRODOS.utils.displayText(obj.assessment_type || obj.assessment_group || '').trim();
    let typeBadgeHTML = '';

    if (isAssessment && assessmentType) {
        typeBadgeHTML =
            `<span class="tw-inline-flex tw-items-center tw-rounded-full tw-border tw-border-sky-400/35 tw-bg-sky-500/10 tw-px-1.5 tw-py-0.5 tw-text-[7px] tw-font-bold tw-uppercase tw-tracking-[0.12em] tw-text-sky-200">${ 
            VRODOS.utils.escapeHTML(assessmentType)
            }</span>`;
    }

    if (!typeBadgeHTML && !levelBadgesHTML) {
        return '';
    }

    return `<span class="tw-mt-1 tw-flex tw-flex-col tw-gap-1 tw-leading-none">${ 
        typeBadgeHTML ? `<span class="tw-flex tw-flex-wrap tw-gap-1">${  typeBadgeHTML  }</span>` : '' 
        }${levelBadgesHTML ? `<span class="tw-flex tw-flex-wrap tw-gap-1">${  levelBadgesHTML  }</span>` : '' 
        }</span>`;
}

/**
 * Hover on hierarchy item: lightweight select (gizmo + outline, no panel).
 */
function hierarchyHoverSelect(uuid) {
    // Don't change selection on hover if a properties panel is open
    if (VRODOS.ui.isObjectControlsPanelOpen()) return;

    const obj = _hierarchyGetObjectByUuid(uuid);
    if (!obj || _hierarchyIsLockedObject(obj)) return;
    VRODOS.ui.selectObjectPreview(obj);
}

/**
 * Click on a hierarchy item: preview its excavation point before selecting the object.
 */
function hierarchyClickSelect(item, uuid) {
    const obj = _hierarchyGetObjectByUuid(uuid);
    if (!obj) return;

    const stages = _diaryHierarchy?.stages;
    const current = stages?.find((stage) => stage.id === _activeDiaryPoint);
    const usesPlacement = (entry) => entry.layers.includes(uuid) || entry.timed.includes(uuid);
    if (current && !usesPlacement(current)) {
        const stage = stages.find(usesPlacement);
        if (stage) _dispatchDiaryHierarchySelection(item, { stageId: stage.id });
    }

    if (_hierarchyIsLockedObject(obj)) return;
    // Simulate left-click event for VRODOS.ui.selectorMajor
    const fakeEvent = { button: 0 };
    VRODOS.ui.selectorMajor(fakeEvent, obj, "1");
}

function _hierarchyAttribute(value) {
    return VRODOS.utils.escapeAttribute(String(value || ''));
}

function _hierarchyHTML(value) {
    return VRODOS.utils.escapeHTML(String(value || ''));
}

function _hierarchyActionLabel(obj) {
    return VRODOS.utils.displayText(obj.asset_name || obj.name);
}

function hierarchyActionValue(actionAnchor, item, key) {
    return actionAnchor.dataset[key] || (item && item.dataset ? item.dataset[key] || '' : '');
}

function handleHierarchyActionClick(event, actionAnchor) {
    const item = actionAnchor.closest('.hierarchyItem');
    const action = actionAnchor.dataset.hierarchyAction || '';
    const uuid = hierarchyActionValue(actionAnchor, item, 'uuid');
    const name = hierarchyActionValue(actionAnchor, item, 'name');
    const assetName = hierarchyActionValue(actionAnchor, item, 'assetName') || name;

    event.preventDefault();
    event.stopPropagation();

    if (action === 'diary-release') {
        actionAnchor.dispatchEvent(new CustomEvent('vrodos:diary-release-model', { bubbles: true, detail: uuid }));
        return;
    }

    if (action === 'delete' && typeof VRODOS.ui.deleteFomScene === 'function') {
        const targetObject = _hierarchyGetObjectByUuid(uuid) || _hierarchyGetObjectByName(name);
        if (_hierarchyIsLockedObject(targetObject)) {
            if (typeof VRODOS.ui.updateHierarchyLockIcon === 'function') {
                VRODOS.ui.updateHierarchyLockIcon(targetObject);
            }
            if (typeof VRODOS.editor.requestRender === 'function') {
                VRODOS.editor.requestRender('hierarchy-delete-locked');
            }
            return;
        }
        VRODOS.ui.deleteFomScene(uuid, assetName);
        return;
    }

    if (action === 'lock' && typeof VRODOS.ui.lockOnScene === 'function') {
        VRODOS.ui.lockOnScene(uuid, assetName);
        return;
    }

    if (action === 'reset' && typeof VRODOS.ui.resetInScene === 'function') {
        VRODOS.ui.resetInScene(name);
    }
}

/**
 * Determine the correct insertion point for a hierarchy item.
 * Order: Director -> Lights grouped by type (Sun, Lamp, Spot, Ambient) each with target -> Regular objects
 */
const _lightTypeOrder = ['lightSun', 'lightLamp', 'lightSpot', 'lightAmbient'];

function _getItemCategory(item) {
    const name = item.getAttribute('data-name');
    if (!name) return null;
    if (name === HIERARCHY_DIRECTOR_NAME) return 'director';
    const sceneObj = _hierarchyGetObjectByName(name);
    return _hierarchyCategory(sceneObj);
}

function _findInsertionPoint(obj) {
    const viewer = document.getElementById('hierarchy-viewer');
    if (!viewer) return null;

    const items = viewer.querySelectorAll('.hierarchyItem');
    const categoryName = _hierarchyCategory(obj);
    const isDirector = _hierarchyIsDirector(obj);
    const isTarget = _hierarchyIsLightTarget(obj);
    const isLight = _hierarchyIsLightSource(obj);

    // Director always goes first
    if (isDirector) {
        return items.length > 0 ? items[0] : null;
    }

    // Light target: insert right after its source light
    if (isTarget) {
        const parentName = obj.name.replace(`${HIERARCHY_LIGHT_TARGET_CATEGORY}_`, '');
        for (let i = 0; i < items.length; i++) {
            if (items[i].getAttribute('data-name') === parentName) {
                return items[i].nextElementSibling;
            }
        }
    }

    // Light source: insert after the last item of the same type, or after the preceding type group
    if (isLight) {
        const typeIndex = _lightTypeOrder.indexOf(categoryName);

        // Find the last item of the same light type (including its targets)
        let lastSameType = null;
        for (let i = 0; i < items.length; i++) {
            const cat = _getItemCategory(items[i]);
            if (cat === categoryName) lastSameType = items[i];
            // Also count targets that belong to this type
            if (cat === HIERARCHY_LIGHT_TARGET_CATEGORY) {
                const pName = items[i].getAttribute('data-name').replace(`${HIERARCHY_LIGHT_TARGET_CATEGORY}_`, '');
                const pObj = _hierarchyGetObjectByName(pName);
                if (pObj && pObj.category_name === categoryName) lastSameType = items[i];
            }
        }
        if (lastSameType) return lastSameType.nextElementSibling;

        // No same-type exists yet; find insertion point after preceding type groups
        for (let t = typeIndex - 1; t >= 0; t--) {
            const precedingType = _lightTypeOrder[t];
            let lastOfPreceding = null;
            for (let i = 0; i < items.length; i++) {
                const cat = _getItemCategory(items[i]);
                if (cat === precedingType) lastOfPreceding = items[i];
                if (cat === HIERARCHY_LIGHT_TARGET_CATEGORY) {
                    const pName = items[i].getAttribute('data-name').replace(`${HIERARCHY_LIGHT_TARGET_CATEGORY}_`, '');
                    const pObj = _hierarchyGetObjectByName(pName);
                    if (pObj && pObj.category_name === precedingType) lastOfPreceding = items[i];
                }
            }
            if (lastOfPreceding) return lastOfPreceding.nextElementSibling;
        }

        // No lights at all yet; insert after director
        for (let i = 0; i < items.length; i++) {
            if (items[i].getAttribute('data-name') === HIERARCHY_DIRECTOR_NAME) {
                return items[i].nextElementSibling;
            }
        }
        return items.length > 0 ? items[0] : null;
    }

    // Regular object: append at end (before skeleton if present)
    const skeleton = document.getElementById('hierarchy-skeleton');
    return skeleton || null;
}

function _hierarchyPreparationLabel(obj) {
    const readiness = obj.userData && obj.userData.vrodosEditorReadiness;
    return readiness ? (['queued', 'preparing', 'pending'].includes(readiness.status) ? 'Preparing' : readiness.label) : '';
}

VRODOS.ui.updateHierarchyPreparationStatus = function(obj) {
    const item = VRODOS.ui.getHierarchyItemForObject(obj.uuid, obj.name);
    if (!item) { VRODOS.ui.addInHierarchyViewer(obj); return; }
    const label = item.querySelector('[data-hierarchy-object-label]');
    const status = _hierarchyPreparationLabel(obj);
    if (label) label.textContent = _hierarchyDisplayName(obj) + (status ? ` · ${status}` : '');
    _filterHierarchy();
};

function _hierarchyItemHTML(obj, object_name, created, deleteButtonHTML, resetButtonHTML, lockButtonHTML) {
    const iconName = _hierarchyIconForObject(obj);
    const assessmentBadgesHTML = _hierarchyAssessmentBadgesHTML(obj);
    const safeId = _hierarchyAttribute(obj.uuid);
    const safeName = _hierarchyAttribute(obj.name);
    const safeIconName = _hierarchyAttribute(iconName);
    const safeTitle = _hierarchyAttribute([obj.title || object_name, created].filter(Boolean).join(' · '));
    const preparationLabel = _hierarchyPreparationLabel(obj);
    const safeObjectName = _hierarchyHTML(object_name + (preparationLabel ? ` · ${preparationLabel}` : ''));
    return `<li class="hierarchyItem" id="${safeId}" data-name="${safeName}" data-uuid="${safeId}">
        <i data-lucide="${safeIconName}"></i>
        <button type="button" class="hierarchy-label" title="${safeTitle}">
            <span data-hierarchy-object-label>${safeObjectName}</span>${assessmentBadgesHTML}
        </button>
        ${lockButtonHTML}
        <i data-lucide="grip-vertical" class="hierarchy-grip"></i>
        <button type="button" popovertarget="hierarchy-menu-${safeId}" aria-label="Actions for ${safeTitle}">
            <i data-lucide="ellipsis"></i>
        </button>
        <div popover id="hierarchy-menu-${safeId}">${resetButtonHTML}${deleteButtonHTML}</div>
    </li>`;
}

function _hierarchyMatchesFilter(row, filter) {
    if (!filter) return true;
    const object = row.id && _hierarchyGetObjectByUuid(row.id);
    if (!object) return false;
    switch (filter) {
        case 'locked': return _hierarchyIsLockedObject(object);
        case 'unlocked': return !_hierarchyIsLockedObject(object);
        case 'lights': return _hierarchyIsLightCategory(object);
        case 'models': return Boolean(object.glb_path || object.editor_loaded_glb_path);
        default: return false;
    }
}

function _filterHierarchy() {
    const viewer = document.getElementById('hierarchy-viewer');
    const results = document.getElementById('hierarchy-results');
    if (!viewer || !results) return;
    const query = document.getElementById('hierarchy-search').value.trim().toLowerCase();
    const filter = document.getElementById('hierarchy-filter').value;
    const active = Boolean(query || filter);
    if (!active && results.hidden) return;
    results.hidden = !active;
    let count = 0;

    // Keep the original rows and drop targets. Restore collapsed branches on clear.
    function filterRows(list, parentMatches) {
        let any = false;
        for (const row of list.children) {
            const details = row.querySelector(':scope > details');
            const children = (details || row).querySelector(':scope > ul');
            const label = row.querySelector('summary, [data-hierarchy-object-label], .diary-hierarchy-entry');
            const matches = parentMatches || label?.textContent.toLowerCase().includes(query);
            if (children) {
                const shown = filterRows(children, matches);
                row.hidden = active && !shown && !(matches && !filter);
                if (active && !('wasOpen' in row.dataset)) {
                    row.dataset.wasOpen = details ? details.open : !children.hidden;
                }
                const open = active ? shown : row.dataset.wasOpen === 'true';
                if (details) details.open = open;
                else _setDiaryStageExpanded(row, open);
                if (!active) delete row.dataset.wasOpen;
            } else {
                row.hidden = active && (!matches || !_hierarchyMatchesFilter(row, filter));
                if (!row.hidden && label) count++;
            }
            if (!row.hidden) any = true;
        }
        return any;
    }
    filterRows(viewer, false);
    document.getElementById('hierarchy-viewer-count').textContent = count + (count === 1 ? ' result' : ' results');
}

VRODOS.ui.updateHierarchyViewerCount = function() {
    _filterHierarchy();
    const title = document.getElementById('hierarchy-viewer-title');
    const count = document.querySelectorAll('#hierarchy-viewer .hierarchyItem').length;
    if (title) title.title = count + (count === 1 ? ' object' : ' objects');
};

function _hierarchyItemMatches(item, uuid, objectName) {
    if (!item) {
        return false;
    }

    return item.id === uuid ||
        item.getAttribute('data-uuid') === uuid ||
        item.getAttribute('data-name') === objectName;
}

VRODOS.ui.getHierarchyItemsForObject = function(uuid, objectName) {
    const directItem = uuid ? document.getElementById(uuid) : null;
    if (directItem && _hierarchyItemMatches(directItem, uuid, objectName)) {
        return [directItem];
    }

    return Array.from(document.querySelectorAll('#hierarchy-viewer .hierarchyItem'))
        .filter((item) => _hierarchyItemMatches(item, uuid, objectName));
};

VRODOS.ui.getHierarchyItemForObject = function(uuid, objectName) {
    const items = VRODOS.ui.getHierarchyItemsForObject(uuid, objectName);
    return items.length > 0 ? items[0] : null;
};

VRODOS.ui.removeHierarchyEntriesForObject = function(uuid, objectName) {
    VRODOS.ui.getHierarchyItemsForObject(uuid, objectName).forEach((item) => {
        item.remove();
    });
    _layoutDiaryHierarchy();
    _notifyTimedPlacementChange(uuid);
    VRODOS.ui.updateHierarchyViewerCount();
};

VRODOS.ui.updateHierarchyLockIcon = function(object) {
    const hierarchyItem = object ? VRODOS.ui.getHierarchyItemForObject(object.uuid, object.name) : null;
    if (!hierarchyItem) {
        return;
    }

    const lockAnchor = hierarchyItem.querySelector('[data-hierarchy-action="lock"]');
    if (!lockAnchor) {
        return;
    }

    const isLocked = _hierarchyIsLockedObject(object);
    const newIcon = isLocked ? 'lock' : 'lock-open';
    const newLabel = isLocked ? 'Unlock asset' : 'Lock asset';
    lockAnchor.setAttribute('aria-label', newLabel);
    lockAnchor.setAttribute('title', `${newLabel} object`);
    lockAnchor.innerHTML = `<i data-lucide="${  newIcon  }" class="tw-w-4 tw-h-4"></i>`;

    const resetButton = hierarchyItem.querySelector('[data-hierarchy-action="reset"]');
    _hierarchyApplyResetButtonState(resetButton, object);
    const deleteButton = hierarchyItem.querySelector('[data-hierarchy-action="delete"]');
    _hierarchyApplyDeleteButtonState(deleteButton, object);
    VRODOS.ui.refreshLucideIcons({ nodes: [lockAnchor] });
    _filterHierarchy();
};

VRODOS.ui.updateHierarchyObjectType = function(object) {
    const hierarchyItem = object ? VRODOS.ui.getHierarchyItemForObject(object.uuid, object.name) : null;
    const currentIcon = hierarchyItem ? hierarchyItem.firstElementChild : null;
    if (!currentIcon || !['I', 'SVG'].includes(String(currentIcon.tagName || '').toUpperCase())) {
        return;
    }

    const replacement = document.createElement('i');
    replacement.setAttribute('data-lucide', _hierarchyIconForObject(object));
    currentIcon.replaceWith(replacement);
    VRODOS.ui.refreshLucideIcons({ nodes: [hierarchyItem] });
};

function _createHierarchyItemFragment(obj, object_name, created, deleteButtonHTML, resetButtonHTML, lockButtonHTML) {
    const temp = document.createElement('template');
    temp.innerHTML = _hierarchyItemHTML(obj, object_name, created, deleteButtonHTML, resetButtonHTML, lockButtonHTML);
    return temp.content;
}

function AppendObject(obj) {
    const viewer = document.getElementById('hierarchy-viewer');
    if (!viewer) return;

    const fragment = _hierarchyCreateObjectFragment(obj);
    if (_diaryHierarchy) {
        viewer.appendChild(fragment);
        _layoutDiaryHierarchy();
        _notifyTimedPlacementChange(obj.uuid);
        return;
    }
    let insertBefore = _findInsertionPoint(obj);
    if (!insertBefore) {
        const skeleton = document.getElementById('hierarchy-skeleton');
        if (skeleton && skeleton.parentElement === viewer) {
            insertBefore = skeleton;
        }
    }

    if (insertBefore) {
        viewer.insertBefore(fragment, insertBefore);
    } else {
        viewer.appendChild(fragment);
    }
    VRODOS.ui.updateHierarchyViewerCount();
}


function CreateDeleteButton(obj) {
    const isLocked = _hierarchyIsLockedObject(obj);
    const deleteLabel = isLocked ? 'Delete disabled while asset is locked' : 'Delete asset';
    const deleteTitle = isLocked ? 'Unlock asset before deleting object' : 'Delete asset object';
    const disabledAttr = isLocked ? ' disabled aria-disabled="true"' : ' aria-disabled="false"';

    return `<button type="button" aria-label="${  deleteLabel  }"` +
        ` title="${  deleteTitle  }" data-hierarchy-action="delete" data-uuid="${  _hierarchyAttribute(obj.uuid)  }"${  disabledAttr  }` +
        ` data-name="${  _hierarchyAttribute(obj.name)  }" data-asset-name="${  _hierarchyAttribute(_hierarchyActionLabel(obj))  }">` +
        `<i data-lucide="trash-2" class="tw-w-4 tw-h-4"></i>Delete asset</button>`;
}


function CreateLockButton(obj) {
    const isLocked = _hierarchyIsLockedObject(obj);
    const lock_ic = isLocked ? 'lock' : 'lock-open';
    const lock_label = isLocked ? 'Unlock asset' : 'Lock asset';
    return `<button type="button" aria-label="${  lock_label  }"` +
        ` title="${  lock_label  } object" data-hierarchy-action="lock" data-uuid="${  _hierarchyAttribute(obj.uuid)  }"` +
        ` data-name="${  _hierarchyAttribute(obj.name)  }" data-asset-name="${  _hierarchyAttribute(_hierarchyActionLabel(obj))  }">` +
        `<i data-lucide="${  lock_ic  }" class="tw-w-4 tw-h-4"></i></button>`;
}

function CreateResetButton(obj){
    const isLocked = _hierarchyIsLockedObject(obj);
    const resetLabel = isLocked ? 'Reset disabled while asset is locked' : 'Reset asset';
    const resetTitle = isLocked ? 'Unlock asset before resetting object' : 'Reset asset object';
    const disabledAttr = isLocked ? ' disabled aria-disabled="true"' : ' aria-disabled="false"';

    return `<button type="button" aria-label="${  resetLabel  }"` +
        ` title="${  resetTitle  }" data-hierarchy-action="reset" data-uuid="${  _hierarchyAttribute(obj.uuid)  }"${  disabledAttr  }` +
        ` data-name="${  _hierarchyAttribute(obj.name)  }">` +
        `<i data-lucide="refresh-cw" class="tw-w-4 tw-h-4"></i>Reset transform` +
        `</button>`;

}

function _hierarchyCanEditObject(obj) {
    return Boolean(obj) &&
        !_hierarchyIsDirector(obj) &&
        !_hierarchyIsLightTarget(obj);
}

function _hierarchyActionButtonsForObject(obj) {
    const canEdit = _hierarchyCanEditObject(obj);
    return {
        deleteButton: canEdit ? CreateDeleteButton(obj) : '',
        resetButton: CreateResetButton(obj),
        lockButton: canEdit ? CreateLockButton(obj) : ''
    };
}

function _hierarchyCreateObjectFragment(obj) {
    const actionButtons = _hierarchyActionButtonsForObject(obj);
    return _createHierarchyItemFragment(
        obj,
        _hierarchyDisplayName(obj),
        _hierarchyCreatedLabel(obj),
        actionButtons.deleteButton,
        actionButtons.resetButton,
        actionButtons.lockButton
    );
}

function _hierarchyCreateBuckets() {
    return {
        director: [],
        lights: [],
        targets: [],
        regular: []
    };
}

function _hierarchyBucketObject(obj, buckets) {
    if (_hierarchyIsDirector(obj)) {
        buckets.director.push(obj);
    } else if (_hierarchyIsLightTarget(obj)) {
        buckets.targets.push(obj);
    } else if (_hierarchyIsLightSource(obj)) {
        buckets.lights.push(obj);
    } else {
        buckets.regular.push(obj);
    }
}

function _hierarchyCollectRenderableBuckets() {
    const buckets = _hierarchyCreateBuckets();

    _hierarchyGetSelectableRoots().forEach((obj) => {
        if (_hierarchyShouldRenderObject(obj)) {
            _hierarchyBucketObject(obj, buckets);
        }
    });

    return buckets;
}

function _hierarchySortLightRows(lights, targets) {
    const sortedLights = [];
    const matchedTargets = new Set();

    _lightTypeOrder.forEach((type) => {
        lights.filter((light) => _hierarchyCategory(light) === type).forEach((light) => {
            sortedLights.push(light);
            const target = targets.find((candidate) =>
                candidate.name === `${HIERARCHY_LIGHT_TARGET_CATEGORY}_${  light.name}`);
            if (target) {
                sortedLights.push(target);
                matchedTargets.add(target);
            }
        });
    });

    targets.forEach((target) => {
        if (!matchedTargets.has(target)) {
            sortedLights.push(target);
        }
    });

    return sortedLights;
}

function _hierarchyGetRenderableObjects() {
    const buckets = _hierarchyCollectRenderableBuckets();
    return [].concat(
        buckets.director,
        _hierarchySortLightRows(buckets.lights, buckets.targets),
        buckets.regular
    );
}

let _diaryHierarchy = null;
let _diaryHierarchySignature = '';
let _activeDiaryPoint = '';
let _activeDiaryFind = '';
const DIARY_PLACEMENT_MIME = 'application/vrodos-diary-placement';
const DIARY_FIND_MIME = 'application/vrodos-diary-find';
const DIARY_TIMED_CATEGORIES = new Set(['decoration', 'walkable-surface', 'collision-proxy', 'door', 'poi-link',
    'chat', 'poi-chat', 'audio', 'image', 'video', '3d-text', 'poi-imagetext']);

function _notifyTimedPlacementChange(uuid) {
    if (_diaryHierarchy?.timedIds.includes(uuid)) {
        document.dispatchEvent(new CustomEvent('vrodos:diary-placement-changed'));
    }
}

VRODOS.ui.isDiaryTimedPlacement = function(object) {
    return Number(object?.asset_id) > 0 && !_hierarchyIsDirector(object) &&
        VRODOS.utils.getSceneAssetSourceCategory(object) !== 'primitive-plane' &&
        DIARY_TIMED_CATEGORIES.has(VRODOS.utils.resolveSceneAssetCategory(object));
};

VRODOS.ui.bindDiaryPlacementDrop = function(target, stageId) {
    target.addEventListener('dragover', (event) => {
        const { types } = event.dataTransfer;
        if (!types.includes(DIARY_PLACEMENT_MIME) && !types.includes(DIARY_FIND_MIME)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        target.dataset.diaryPlacementOver = '';
    });
    target.addEventListener('dragleave', (event) => {
        if (!target.contains(event.relatedTarget)) delete target.dataset.diaryPlacementOver;
    });
    target.addEventListener('drop', (event) => {
        delete target.dataset.diaryPlacementOver;
        const placementId = event.dataTransfer.getData(DIARY_PLACEMENT_MIME);
        const findId = event.dataTransfer.getData(DIARY_FIND_MIME);
        if (!placementId && !findId) return;
        event.preventDefault();
        event.stopPropagation();
        _openDiaryHierarchyAncestors(target);
        target.dispatchEvent(new CustomEvent('vrodos:diary-time-placement', { bubbles: true, detail: { placementId, findId, stageId } }));
    });
};

VRODOS.ui.setDiaryHierarchy = function(diary, activePoint, activeFind, safePointUuid, timed) {
    const stages = (diary?.stages || []).map(({ stage_id, title, recorded_on, sequence, layers }) => ({
        id: stage_id, title, date: recorded_on, order: sequence, layers, timed: [...(timed.get(stage_id) || [])]
    })).sort((a, b) => a.order - b.order);
    const finds = (diary?.finds || []).map(({ find_id, find_label, discovery_stage_id, entries }) => ({
        id: find_id, title: find_label, stageId: discovery_stage_id, models: entries.map((entry) => entry.model).filter(Boolean)
    }));
    const timedIds = (diary?.timedAssets || []).map((track) => track.placementId);
    const state = stages.length || finds.length ? { stages, models: diary.models, timedIds, finds, safePointUuid } : null;
    const signature = JSON.stringify(state);
    const activeFindMoved = activeFind && finds.find((find) => find.id === activeFind)?.stageId !==
        _diaryHierarchy?.finds.find((find) => find.id === activeFind)?.stageId;
    const selectionChanged = _activeDiaryPoint !== activePoint || _activeDiaryFind !== activeFind || activeFindMoved;
    _activeDiaryPoint = activePoint;
    _activeDiaryFind = activeFind;
    if (signature !== _diaryHierarchySignature) {
        _diaryHierarchy = state;
        _diaryHierarchySignature = signature;
        _layoutDiaryHierarchy();
        _filterHierarchy();
    }
    if (selectionChanged) _highlightDiaryHierarchySelection(true);
};

function _setDiaryStageExpanded(stage, expanded) {
    stage.lastElementChild.hidden = !expanded;
    stage.querySelector('[data-diary-stage-toggle]').setAttribute('aria-expanded', String(expanded));
}

function _openDiaryHierarchyAncestors(node) {
    const groupSelector = '[data-diary-hierarchy-group] > details';
    for (let group = node.closest(groupSelector); group; group = group.parentElement.closest(groupSelector)) {
        group.open = true;
    }
    const stage = node.closest('[data-diary-hierarchy-stage]');
    if (stage) _setDiaryStageExpanded(stage, true);
}

function _highlightDiaryHierarchySelection(expand) {
    for (const control of document.querySelectorAll('#hierarchy-viewer [data-diary-stage-id], #hierarchy-viewer [data-diary-find-id]')) {
        const stageId = control.dataset.diaryStageId;
        const current = stageId ? stageId === _activeDiaryPoint : control.dataset.diaryFindId === _activeDiaryFind;
        if (current) {
            control.setAttribute('aria-current', stageId ? 'step' : 'true');
            if (expand) _openDiaryHierarchyAncestors(control);
        } else {
            control.removeAttribute('aria-current');
        }
    }
}

function _hierarchyIcon(name) {
    const icon = document.createElement('i');
    icon.dataset.lucide = name;
    return icon;
}

function _diaryHierarchyButton(title, id, kind) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'diary-hierarchy-entry';
    control.dataset[kind === 'stage' ? 'diaryStageId' : 'diaryFindId'] = id;
    control.textContent = title;
    control.prepend(kind === 'find' ? VRODOS.ui.createDiaryIcon('find') : _hierarchyIcon('folder'));
    return control;
}

function _dispatchDiaryHierarchySelection(node, detail) {
    node.dispatchEvent(new CustomEvent('vrodos:diary-hierarchy-select', { bubbles: true, detail }));
}

function _diaryReleaseButton(uuid) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = 'Remove from diary';
    button.dataset.hierarchyAction = 'diary-release';
    button.dataset.uuid = uuid;
    button.setAttribute('aria-label', 'Remove from diary');
    const icon = document.createElement('i');
    icon.className = 'tw-w-4 tw-h-4';
    icon.setAttribute('data-lucide', 'unlink');
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon, 'Remove from diary');
    return button;
}

function _layoutDiaryHierarchy() {
    const viewer = document.getElementById('hierarchy-viewer');
    if (!viewer) return;
    const oldGroups = [...viewer.querySelectorAll(':scope > [data-diary-hierarchy-group]')];
    if (!_diaryHierarchy && !oldGroups.length) return;
    const opened = new Map([...viewer.querySelectorAll('[data-diary-hierarchy-group] > details')]
        .map((details) => [details.parentElement.dataset.diaryHierarchyGroup, details.parentElement.dataset.wasOpen ?? String(details.open)]));
    const expanded = new Map([...viewer.querySelectorAll('[data-diary-hierarchy-stage]')]
        .map((stage) => [stage.dataset.diaryHierarchyStage, stage.dataset.wasOpen ?? String(!stage.lastElementChild.hidden)]));
    const rows = new Map([...viewer.querySelectorAll('.hierarchyItem')].map((row) => [row.id, row]));
    const sortedRows = _hierarchyGetRenderableObjects().map((object) => rows.get(object.uuid)).filter(Boolean);
    for (const row of sortedRows) {
        row.removeAttribute('draggable');
        row.querySelector('[data-diary-hierarchy-membership]')?.remove();
        row.querySelector('[data-hierarchy-action="diary-release"]')?.remove();
    }

    if (!_diaryHierarchy) {
        viewer.append(...sortedRows);
        oldGroups.forEach((group) => group.remove());
        return;
    }

    const { stages, models, timedIds, finds, safePointUuid } = _diaryHierarchy;
    const memberships = new Map();
    const timedHomes = new Map();
    const points = stages.map((stage, index) => {
        for (const id of stage.timed) {
            if (!timedHomes.has(id)) timedHomes.set(id, index);
        }
        for (const id of stage.layers) {
            if (!memberships.has(id)) memberships.set(id, []);
            memberships.get(id).push(index);
        }
        return { stage, rows: [] };
    });
    const always = { key: 'scene', title: 'Always in scene', rows: [] };
    const shared = { key: 'shared', title: 'Shared across entries', rows: [] };
    const findModels = { key: 'find-models', title: 'Find models', rows: [] };
    const unassigned = { key: 'unassigned', title: 'Unassigned diary assets', rows: [] };
    const managed = new Set([...models, ...timedIds]);
    const inspection = new Set(finds.flatMap((find) => find.models));
    const linkedFinds = new Map();
    const standalone = { key: 'finds', title: 'Find diaries', kind: 'find', rows: [] };
    for (const find of finds) {
        const row = document.createElement('li');
        const control = _diaryHierarchyButton(find.title || 'Untitled find', find.id, 'find');
        control.draggable = stages.length > 0;
        row.append(control);
        if (find.stageId) {
            if (!linkedFinds.has(find.stageId)) linkedFinds.set(find.stageId, []);
            linkedFinds.get(find.stageId).push(row);
        } else standalone.rows.push(row);
    }

    for (const row of sortedRows) {
        const membershipsForAsset = memberships.get(row.id) || [];
        if (!managed.has(row.id)) {
            if (stages.length && VRODOS.ui.isDiaryTimedPlacement(_hierarchyGetObjectByUuid(row.id))) row.draggable = true;
            always.rows.push(row);
            continue;
        }
        row.querySelector('[popover]').prepend(_diaryReleaseButton(row.id));
        if (timedHomes.has(row.id)) points[timedHomes.get(row.id)].rows.push(row);
        else if (membershipsForAsset.length > 1) {
            shared.rows.push(row);
            const label = document.createElement('span');
            label.dataset.diaryHierarchyMembership = '';
            label.className = 'diary-hierarchy-note';
            label.textContent = `Entries ${membershipsForAsset.map((index) => index + 1).join(', ')}`;
            row.querySelector('[data-hierarchy-object-label]').after(label);
        } else if (membershipsForAsset.length === 1) points[membershipsForAsset[0]].rows.push(row);
        else if (inspection.has(row.id)) findModels.rows.push(row);
        else unassigned.rows.push(row);
    }
    if (!VRODOS.editor.envir?.isSceneLoading) {
        const placedIds = new Set(sortedRows.map((row) => row.id));
        for (const id of managed) {
            if (placedIds.has(id)) continue;
            const row = document.createElement('li');
            row.className = 'diary-hierarchy-note diary-hierarchy-message';
            row.append('Unavailable scene placement', _diaryReleaseButton(id));
            unassigned.rows.push(row);
        }
    }

    function groupRow({ key, title, kind, rows: groupRows }) {
        const group = document.createElement('li');
        group.dataset.diaryHierarchyGroup = key;
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = title;
        const icon = { scene: 'layers', shared: 'folder' }[key] || 'box';
        summary.prepend(_hierarchyIcon('chevron-right'), kind ? VRODOS.ui.createDiaryIcon(kind) : _hierarchyIcon(icon));
        details.open = opened.get(key) !== 'false';
        const list = document.createElement('ul');
        list.append(...groupRows);
        details.append(summary, list);
        group.append(details);
        return group;
    }

    const excavation = { key: 'excavation', title: 'Excavation diary', kind: 'excavation', rows: [] };
    for (const { stage, rows: stageRows } of points) {
        const title = [stage.title || 'Untitled entry', stage.date].filter(Boolean).join(' · ');
        const point = document.createElement('li');
        point.dataset.diaryHierarchyStage = stage.id;
        const heading = document.createElement('div');
        heading.className = 'diary-hierarchy-stage-heading';
        VRODOS.ui.bindDiaryPlacementDrop(heading, stage.id);
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.dataset.diaryStageToggle = '';
        toggle.setAttribute('aria-label', `Contents of ${title}`);
        heading.append(toggle, _diaryHierarchyButton(title, stage.id, 'stage'));
        const children = document.createElement('ul');
        children.id = `vrodos-diary-entry-contents-${stage.id}`;
        toggle.setAttribute('aria-controls', children.id);
        children.append(...(linkedFinds.get(stage.id) || []), ...stageRows);
        const sharedCount = stage.layers.filter((id) => (memberships.get(id)?.length || 0) > 1).length;
        if (sharedCount || (!children.childElementCount && !stage.layers.length && !stage.timed.length)) {
            const note = document.createElement('li');
            note.className = 'diary-hierarchy-note diary-hierarchy-message';
            note.textContent = sharedCount ? `${sharedCount} in Shared across entries` : 'No models assigned';
            children.append(note);
        }
        point.append(heading, children);
        _setDiaryStageExpanded(point, expanded.has(stage.id) ? expanded.get(stage.id) === 'true' : stage.id === _activeDiaryPoint);
        excavation.rows.push(point);
    }
    if (shared.rows.length) excavation.rows.push(groupRow(shared));
    if (stages.length) {
        const row = document.createElement('li');
        row.className = 'diary-hierarchy-stage-heading';
        const safePoint = _hierarchyGetObjectByUuid(safePointUuid);
        if (safePoint) row.id = safePointUuid;
        const control = document.createElement('button');
        control.type = 'button';
        control.className = 'diary-hierarchy-entry';
        control.dataset.diarySafePoint = '';
        control.disabled = !safePoint;
        const icon = document.createElement('i');
        icon.className = 'diary-icon';
        icon.setAttribute('data-lucide', 'map-pin');
        icon.setAttribute('aria-hidden', 'true');
        control.append(icon, 'Safe viewpoint');
        row.append(control);
        if (safePoint) row.insertAdjacentHTML('beforeend', CreateLockButton(safePoint));
        excavation.rows.unshift(row);
    }
    for (const group of [excavation, standalone, always, findModels, unassigned]) {
        if (!group.rows.length) continue;
        const node = groupRow(group);
        viewer.append(node);
    }
    oldGroups.forEach((group) => group.remove());
    _highlightDiaryHierarchySelection(false);
    if (safePointUuid && _hierarchyGetSelectedObject()?.uuid === safePointUuid) {
        VRODOS.ui.setBackgroundColorHierarchyViewer(safePointUuid, { scroll: false });
    }
    VRODOS.ui.refreshLucideIcons({ root: viewer });
}

// Highlight item in Hierarchy viewer; tracks previous selection to avoid full DOM scan
let _previousHighlightedId = null;

function _hierarchyScrollItemIntoView(item) {
    if (!item || typeof item.scrollIntoView !== 'function') {
        return;
    }

    window.requestAnimationFrame(() => {
        const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        item.scrollIntoView({
            block: 'nearest',
            inline: 'nearest',
            behavior: prefersReducedMotion ? 'auto' : 'smooth'
        });
    });
}

VRODOS.ui.setBackgroundColorHierarchyViewer = function(id, options) {
    const opts = Object.assign({ scroll: true }, options || {});

    if (_previousHighlightedId) {
        const prev = document.getElementById(_previousHighlightedId);
        if (prev) prev.classList.remove('is-selected');
    }

    const el = document.getElementById(id);
    if (el) {
        el.classList.add('is-selected');
        if (opts.scroll) {
            _openDiaryHierarchyAncestors(el);
            _hierarchyScrollItemIntoView(el);
        }
    }

    _previousHighlightedId = id;
}

// Insert registered/selectable scene children in Hierarchy Viewer.
VRODOS.ui.setHierarchyViewer = function() {
    const viewer = document.getElementById('hierarchy-viewer');
    if (!viewer) return;

    // Remove only real items, keep the skeleton placeholder if present
    viewer.querySelectorAll('.hierarchyItem').forEach((el) => { el.remove(); });

    const fragment = document.createDocumentFragment();
    _hierarchyGetRenderableObjects().forEach((obj) => {
        fragment.appendChild(_hierarchyCreateObjectFragment(obj));
    });
    viewer.appendChild(fragment);
    _layoutDiaryHierarchy();
    VRODOS.ui.updateHierarchyViewerCount();

    // Render Lucide icons in dynamically added items
    VRODOS.ui.refreshLucideIcons();
}

/**
 * Remove the skeleton loading placeholder.
 * Call this once ALL assets (lights + GLBs) have finished loading.
 */
VRODOS.ui.removeHierarchySkeleton = function() {
    const skeleton = document.getElementById('hierarchy-skeleton');
    if (skeleton) skeleton.remove();
    VRODOS.ui.updateHierarchyViewerCount();
}



// Single object add in Hierarchy
VRODOS.ui.addInHierarchyViewer = function(obj) {
    if (!_hierarchyShouldRenderObject(obj)) {
        return;
    }

    const existingItem = VRODOS.ui.getHierarchyItemForObject(obj.uuid, obj.name);
    if (existingItem) {
        VRODOS.ui.setBackgroundColorHierarchyViewer(existingItem.id || obj.uuid);
        VRODOS.ui.updateHierarchyViewerCount();
        return;
    }

    // Add as a list item
    AppendObject(obj);

    // Render Lucide icons in dynamically added items
    VRODOS.ui.refreshLucideIcons();

    VRODOS.ui.setBackgroundColorHierarchyViewer(obj.uuid);
    VRODOS.ui.updateHierarchyViewerCount();
}

/**
 * Initialize delegated event handlers on the hierarchy viewer container.
 * Call once after DOM is ready. Replaces per-item inline onmouseenter/onclick.
 */
VRODOS.ui.initHierarchyViewerEvents = function() {
    const viewer = document.getElementById('hierarchy-viewer');
    if (!viewer) return;
    VRODOS.ui.updateHierarchyViewerCount();
    if (viewer.dataset.vrodosHierarchyEventsBound === 'true') {
        return;
    }
    viewer.dataset.vrodosHierarchyEventsBound = 'true';

    const search = document.getElementById('hierarchy-search');
    const filter = document.getElementById('hierarchy-filter');
    search.addEventListener('input', _filterHierarchy);
    filter.addEventListener('change', _filterHierarchy);
    document.getElementById('hierarchy-reset').addEventListener('click', () => {
        search.value = filter.value = '';
        _filterHierarchy();
        search.focus();
    });

    viewer.addEventListener('beforetoggle', event => {
        const menu = event.target;
        if (!menu.hasAttribute('popover') || event.newState !== 'open') return;
        const rect = menu.previousElementSibling.getBoundingClientRect();
        menu.style.right = (window.innerWidth - rect.right) + 'px';
        const below = window.innerHeight - rect.bottom > 120;
        menu.style.top = below ? rect.bottom + 'px' : 'auto';
        menu.style.bottom = below ? 'auto' : (window.innerHeight - rect.top) + 'px';
    }, true);
    const closeMenu = () => viewer.querySelector(':popover-open')?.hidePopover();
    viewer.addEventListener('scroll', closeMenu);
    window.addEventListener('resize', closeMenu);

    viewer.addEventListener('dragstart', (event) => {
        const row = event.target.closest('.hierarchyItem[draggable="true"], [data-diary-find-id][draggable="true"]');
        if (!row) return;
        const { diaryFindId } = row.dataset;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(diaryFindId ? DIARY_FIND_MIME : DIARY_PLACEMENT_MIME, diaryFindId || row.id);
    });

    viewer.addEventListener('mouseenter', (e) => {
        const item = e.target.closest('.hierarchyItem');
        if (!item) return;
        const uuid = item.dataset.uuid;
        if (uuid) hierarchyHoverSelect(uuid);
    }, true); // use capture so mouseenter fires for child elements

    viewer.addEventListener('click', (e) => {
        if (e.target.closest('[popovertarget]')) return;
        const diaryToggle = e.target.closest('[data-diary-stage-toggle]');
        if (diaryToggle) {
            const stage = diaryToggle.closest('[data-diary-hierarchy-stage]');
            _setDiaryStageExpanded(stage, stage.lastElementChild.hidden);
            return;
        }
        const diaryEntry = e.target.closest('[data-diary-stage-id], [data-diary-find-id], [data-diary-safe-point]');
        if (diaryEntry) {
            const { diaryStageId: stageId, diaryFindId: findId } = diaryEntry.dataset;
            _openDiaryHierarchyAncestors(diaryEntry);
            const safePoint = diaryEntry.hasAttribute('data-diary-safe-point');
            _dispatchDiaryHierarchySelection(diaryEntry, { stageId, findId, safePoint });
            return;
        }
        const actionAnchor = e.target.closest('[data-hierarchy-action]');
        if (actionAnchor) {
            actionAnchor.closest('[popover]')?.hidePopover();
            handleHierarchyActionClick(e, actionAnchor);
            return;
        }

        if (e.target.closest('[popover]')) return;
        const item = e.target.closest('.hierarchyItem');
        if (!item) return;
        const uuid = item.dataset.uuid;
        if (uuid) hierarchyClickSelect(item, uuid);
    });
}
