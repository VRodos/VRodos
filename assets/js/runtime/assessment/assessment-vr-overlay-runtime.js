(function () {
    "use strict";

    const namespace = window.VRodosImmerseAssessment = window.VRodosImmerseAssessment || {};
    const decodeDisplayText = namespace.decodeDisplayText;
    const normalizeComparableText = namespace.normalizeComparableText;
    const normalizeWordSearchText = namespace.normalizeWordSearchText;
    const normalizeFreeText = namespace.normalizeFreeText;

    const toArray = namespace.toArray;
    const shuffleArray = namespace.shuffleArray;
    const shuffleFillGapWordBank = namespace.shuffleFillGapWordBank;
    const arrayEquals = namespace.arrayEquals;
    const normalizeAssessmentLineBreaks = namespace.normalizeAssessmentLineBreaks;
    const normalizeQuestionItems = namespace.normalizeQuestionItems;
    const normalizePairEntries = namespace.normalizePairEntries;
    const normalizeGridEntries = namespace.normalizeGridEntries;
    const normalizeTextAnnotations = namespace.normalizeTextAnnotations;
    const buildAssessmentResult = namespace.buildAssessmentResult;
    const summarizeAssessmentResult = namespace.summarizeAssessmentResult;
    const resolveAssessmentRendererKey = namespace.resolveAssessmentRendererKey;
    const normalizeAssessmentPayloadForRenderer = namespace.normalizeAssessmentPayloadForRenderer;

    const PANEL_WIDTH = 2.05;
    const PANEL_HEIGHT = 1.44;
    const QUESTION_PROMPT_FONT_SIZE = 40;
    const TRUE_FALSE_PROMPT_FONT_SIZE = 34;
    const QUESTION_ANSWER_TEXT_SIZE = 30;
    const TRUE_FALSE_ANSWER_TEXT_SIZE = 30;
    const INFO_TEXT_FONT_SIZE = 26;
    const BINGO_INSTRUCTION_FONT_SIZE = 28;
    const UNSUPPORTED_MESSAGE_FONT_SIZE = 30;

    function value(value, fallback) {
        const text = decodeDisplayText ? decodeDisplayText(value || "") : String(value || "");
        return text || fallback || "";
    }

    function makeRuntime() {
        return {
            payload: null,
            state: null,
            api: null,
            lastResult: null,
            renderer: null,
            rendererKey: "",
            renderCount: 0,
            lastOpenDiagnostics: null,
            spatialUiLoadPending: false,
            pendingPayload: null
        };
    }

    function getOverlayApi() {
        return window.VRODOSRuntimeOverlay || null;
    }

    function getSpatialUiApi() {
        const spatialUi = window.VRODOSSpatialUI || null;
        return spatialUi && typeof spatialUi.isAvailable === "function" && spatialUi.isAvailable()
            ? spatialUi
            : null;
    }

    function recordVrDiagnostic(level, message, details) {
        const spatialUi = window.VRODOSSpatialUI || null;
        if (spatialUi && typeof spatialUi.recordDiagnostic === "function") {
            spatialUi.recordDiagnostic(level || "info", "assessment: " + (message || ""), details || {});
            return;
        }
        const overlayApi = getOverlayApi();
        if (overlayApi && typeof overlayApi.recordDiagnostic === "function") {
            overlayApi.recordDiagnostic(level || "info", "assessment: " + (message || ""), details || {});
        }
    }

    function createFrame(runtime, status, primary, options) {
        const api = runtime.api;
        const payload = runtime.payload || {};
        const frameOptions = Object.assign({
            title: value(payload.title, "Assessment"),
            status: status || "",
            scrollContent: true,
            titleMaxLines: 2,
            titleWhiteSpace: "normal",
            titleWordBreak: "break-word",
            onClose: function () {
                runtime.close("close");
            },
            primary
        }, options || {});
        return api.frame(frameOptions);
    }

    function addInfo(api, frame, message) {
        const info = api.container(frame.content, {
            backgroundColor: "#e0f2fe",
            borderRadius: 16,
            paddingX: 24,
            paddingY: 16,
            width: "100%"
        });
        api.text(info, {
            text: message,
            color: "#075985",
            fontSize: INFO_TEXT_FONT_SIZE,
            lineHeight: "120%"
        });
    }

    function resolveVrRendererKey(payload) {
        if (!payload) {
            return "";
        }

        if (typeof resolveAssessmentRendererKey === "function") {
            const sharedKey = resolveAssessmentRendererKey(payload, { ignoreSupported: true });
            if (sharedKey && VR_RENDERERS[sharedKey]) {
                return sharedKey;
            }
        }

        return "";
    }

    function normalizeVrPayloadForRenderer(payload, rendererKey) {
        return typeof normalizeAssessmentPayloadForRenderer === "function"
            ? normalizeAssessmentPayloadForRenderer(payload, rendererKey)
            : payload;
    }

    function getContentArray(content, fieldName) {
        return content && typeof content === "object" && Array.isArray(content[fieldName])
            ? content[fieldName]
            : [];
    }

    function getPayloadContentLength(payload) {
        if (payload && typeof payload.contentEncodedLength === "number") {
            return payload.contentEncodedLength;
        }
        if (!payload || typeof payload.content === "undefined") {
            return 0;
        }
        try {
            return JSON.stringify(payload.content).length;
        } catch (err) {
            return 0;
        }
    }

    function getStateCountDiagnostics(rendererKey, state) {
        const diagnostics = {
            normalizedQuestionCount: 0,
            normalizedPlayableQuestionCount: 0,
            normalizedPairCount: 0,
            normalizedGridCount: 0,
            normalizedTextAnnotationCount: 0,
            normalizedTextWordBankCount: 0
        };

        if (!state || typeof state !== "object") {
            return diagnostics;
        }

        if ((rendererKey === "Question" || rendererKey === "ImageQuiz") && Array.isArray(state.items)) {
            diagnostics.normalizedQuestionCount = state.items.length;
            diagnostics.normalizedPlayableQuestionCount = state.items.filter((item) =>
                item && (item.prompt || item.imageUrl) && Array.isArray(item.answers) && item.answers.length > 0
            ).length;
        }
        if (rendererKey === "Pair" && Array.isArray(state.entries)) {
            diagnostics.normalizedPairCount = state.entries.length;
        }
        if (rendererKey === "Grid" && Array.isArray(state.entries)) {
            diagnostics.normalizedGridCount = state.entries.length;
        }
        if (rendererKey === "Text") {
            diagnostics.normalizedTextAnnotationCount = Array.isArray(state.annotations) ? state.annotations.length : 0;
            diagnostics.normalizedTextWordBankCount = Array.isArray(state.wordBank) ? state.wordBank.length : 0;
        }

        return diagnostics;
    }

    function isVrAssessmentStateEmpty(rendererKey, state) {
        if (!rendererKey || !state || typeof state !== "object") {
            return true;
        }
        if (rendererKey === "Question" || rendererKey === "ImageQuiz") {
            return !Array.isArray(state.items) || state.items.length === 0;
        }
        if (rendererKey === "Pair" || rendererKey === "Grid") {
            return !Array.isArray(state.entries) || state.entries.length === 0;
        }
        if (rendererKey === "Text") {
            if (!Array.isArray(state.annotations) || state.annotations.length === 0) {
                return true;
            }
            return state.mode !== "highlight" && (!Array.isArray(state.wordBank) || state.wordBank.length === 0);
        }
        return false;
    }

    function getVrAssessmentPayloadDiagnostics(payload, rendererKey, state) {
        const content = payload ? payload.content : null;
        const contentIsArray = Array.isArray(content);
        const contentObject = content && typeof content === "object" && !contentIsArray ? content : {};
        const contentKeys = contentObject ? Object.keys(contentObject).slice(0, 12) : [];
        const stateCounts = getStateCountDiagnostics(rendererKey, state);

        return Object.assign({
            sourceId: payload && payload.sourceId || "",
            group: payload && payload.group || "",
            type: payload && payload.type || "",
            supported: Boolean(payload && payload.supported),
            contentLength: getPayloadContentLength(payload),
            contentType: contentIsArray ? "array" : typeof content,
            contentKeys,
            contentNormalizedFrom: payload && (payload.assessmentContentNormalizedFrom || payload.vrContentNormalizedFrom) || "",
            questionCount: contentIsArray && (rendererKey === "Question" || rendererKey === "ImageQuiz")
                ? content.length
                : getContentArray(contentObject, "questions").length,
            pairCount: contentIsArray && rendererKey === "Pair"
                ? content.length
                : getContentArray(contentObject, "pairs").length,
            wordCount: contentIsArray && rendererKey === "Grid"
                ? content.length
                : getContentArray(contentObject, "words").length,
            annotationCount: contentIsArray && rendererKey === "Text"
                ? content.length
                : getContentArray(contentObject, "annotations").length,
            rendererKey: rendererKey || "",
            desktopRendererKey: typeof namespace.resolveAssessmentRendererKey === "function"
                ? namespace.resolveAssessmentRendererKey(payload)
                : "",
            stateEmpty: isVrAssessmentStateEmpty(rendererKey, state)
        }, stateCounts);
    }

    function isImageQuizPayload(payload) {
        return resolveVrRendererKey(payload) === "ImageQuiz";
    }

    function isQuestionPayload(payload) {
        const rendererKey = resolveVrRendererKey(payload);
        return rendererKey === "Question" || rendererKey === "ImageQuiz";
    }

    function createQuestionRenderer() {
        return {
            createState: function (payload) {
                const typeKey = normalizeComparableText(payload && payload.type);
                return {
                    items: normalizeQuestionItems(payload),
                    isImageQuiz: isImageQuizPayload(payload),
                    isTrueFalse: typeKey === "true or false" || typeKey === "true/false",
                    activeIndex: 0,
                    selectedByIndex: [],
                    view: null
                };
            },
            render: function (runtime) {
                const state = runtime.state;
                const item = state.items[state.activeIndex];
                if (!item || !item.answers.length) {
                    renderUnsupported(runtime, "This assessment has no playable question content.");
                    return;
                }

                const selectedIndex = Number.isInteger(state.selectedByIndex[state.activeIndex])
                    ? state.selectedByIndex[state.activeIndex]
                    : null;
                if (state.view && state.view.api === runtime.api && state.view.activeIndex === state.activeIndex && typeof runtime.api.updateButton === "function") {
                    updateQuestionView(runtime, selectedIndex);
                    return;
                }

                const frame = createFrame(runtime, "Question " + (state.activeIndex + 1) + " of " + state.items.length,
                    questionPrimaryButtonOptions(runtime, selectedIndex),
                    state.isImageQuiz ? {
                    paddingX: 48,
                    paddingTop: 28,
                    paddingBottom: 20,
                    gapY: 18,
                    footerHeight: 92,
                    footerPaddingBottom: 24,
                    statusFontSize: 23,
                    scrollGapY: 18
                } : undefined);
                state.view = {
                    api: runtime.api,
                    activeIndex: state.activeIndex,
                    primaryButton: frame.primaryButton || null,
                    answerButtons: [],
                    answerIndicators: []
                };

                if (state.isImageQuiz && item.imageUrl) {
                    renderImageQuizQuestion(runtime, frame, item, selectedIndex);
                    return;
                }

                runtime.api.text(frame.content, {
                    text: item.prompt || "Question " + (state.activeIndex + 1),
                    color: "#0f172a",
                    fontSize: state.isTrueFalse ? TRUE_FALSE_PROMPT_FONT_SIZE : QUESTION_PROMPT_FONT_SIZE,
                    fontWeight: 500,
                    lineHeight: "125%"
                });

                if (item.imageUrl) {
                    runtime.api.image(frame.content, {
                        width: 820,
                        height: 360,
                        src: item.imageUrl
                    });
                }

                renderQuestionAnswerGrid(runtime, frame.content, item, selectedIndex, {
                    columns: state.isTrueFalse ? 1 : 2,
                    itemHeight: 92,
                    textSize: state.isTrueFalse ? TRUE_FALSE_ANSWER_TEXT_SIZE : QUESTION_ANSWER_TEXT_SIZE
                });
            }
        };
    }

    function getQuestionSelectedIndex(state) {
        return Number.isInteger(state.selectedByIndex[state.activeIndex])
            ? state.selectedByIndex[state.activeIndex]
            : null;
    }

    function questionPrimaryButtonOptions(runtime, selectedIndex) {
        const state = runtime.state;
        return {
            label: state.activeIndex >= state.items.length - 1 ? "Finish" : "Next",
            disabled: selectedIndex === null,
            onClick: function () {
                if (getQuestionSelectedIndex(state) === null) {
                    return;
                }
                if (state.activeIndex >= state.items.length - 1) {
                    finishQuestion(runtime);
                    return;
                }
                state.activeIndex += 1;
                runtime.rerender();
            }
        };
    }

    function questionAnswerButtonOptions(runtime, item, index, selectedIndex, options) {
        const opts = options || {};
        const selected = selectedIndex === index;
        return {
            label: item.answers[index] || "Option " + (index + 1),
            variant: selected ? "positive" : "secondary",
            width: opts.width,
            minWidth: opts.minWidth,
            flexGrow: opts.flexGrow,
            flexShrink: opts.flexShrink,
            minHeight: opts.minHeight || opts.itemHeight,
            textSize: opts.textSize,
            lineHeight: opts.lineHeight,
            onClick: function () {
                runtime.state.selectedByIndex[runtime.state.activeIndex] = index;
                runtime.rerender();
            }
        };
    }

    function questionAnswerGridButtonLayout(options) {
        const cfg = options || {};
        return {
            minWidth: cfg.itemMinWidth !== undefined ? cfg.itemMinWidth : 0,
            flexGrow: cfg.itemFlexGrow !== undefined ? cfg.itemFlexGrow : 1,
            flexShrink: cfg.itemFlexShrink !== undefined ? cfg.itemFlexShrink : 1,
            minHeight: cfg.itemHeight || cfg.height || 84,
            textSize: cfg.textSize || 30,
            lineHeight: cfg.lineHeight || "120%"
        };
    }

    function renderQuestionAnswerGrid(runtime, parent, item, selectedIndex, options) {
        const cfg = options || {};
        const columns = Math.max(1, Number(cfg.columns) || 2);
        const grid = runtime.api.column(parent, {
            gapRow: cfg.gapY !== undefined ? cfg.gapY : 22,
            width: cfg.width || "100%"
        });
        for (let index = 0; index < item.answers.length; index += columns) {
            const row = runtime.api.row(grid, {
                gapColumn: cfg.gapX !== undefined ? cfg.gapX : 22,
                alignItems: "stretch",
                justifyContent: "center",
                width: "100%"
            });
            item.answers.slice(index, index + columns).forEach((_answer, offset) => {
                const answerIndex = index + offset;
                const button = runtime.api.button(row, questionAnswerButtonOptions(
                    runtime,
                    item,
                    answerIndex,
                    selectedIndex,
                    questionAnswerGridButtonLayout(cfg)
                ));
                runtime.state.view.answerButtons[answerIndex] = button;
            });
        }
    }

    function renderImageQuizQuestion(runtime, frame, item, selectedIndex) {
        const api = runtime.api;
        if (item.prompt) {
            api.text(frame.content, {
                text: item.prompt,
                color: "#0f172a",
                fontSize: 29,
                lineHeight: "125%",
                fontWeight: 600,
                flexShrink: 0
            });
        }
        const layout = api.row(frame.content, { alignItems: "flex-start", gapColumn: 24, width: "100%", flexShrink: 0 });
        const imageColumn = api.column(layout, { alignItems: "center", flexShrink: 0, width: "57%" });
        const answerColumn = api.column(layout, { flexGrow: 1, flexBasis: 0, minWidth: 0, gapRow: 10 });
        api.image(imageColumn, {
            width: "100%",
            maxHeight: 392,
            src: item.imageUrl,
            objectFit: "contain",
            keepAspectRatio: true,
            borderRadius: 14
        });

        const view = runtime.state.view;
        const columns = namespace.imageQuizAnswerColumns(item.answers);
        for (let start = 0; start < item.answers.length; start += columns) {
            const row = api.row(answerColumn, { width: "100%", gapColumn: 10, alignItems: "stretch", flexShrink: 0 });
            item.answers.slice(start, start + columns).forEach((answer, offset) => {
                const index = start + offset;
                view.answerButtons[index] = api.button(row, {
                    ...imageQuizAnswerOptions(runtime, item, index, selectedIndex),
                    renderContent(button) {
                        const content = api.row(button, { width: "100%", flexGrow: 1, gapColumn: 9, alignItems: "center" });
                        const ring = api.container(content, {
                            width: 24, height: 24, flexShrink: 0, borderRadius: 12, borderWidth: 2,
                            backgroundColor: "#ffffff", borderColor: index === selectedIndex ? "#0b5c55" : "#61716e",
                            alignItems: "center", justifyContent: "center"
                        });
                        const dot = api.container(ring, {
                            width: 12, height: 12, borderRadius: 6, backgroundColor: "#0b5c55",
                            visibility: index === selectedIndex ? "visible" : "hidden"
                        });
                        const label = api.column(content, { flexGrow: 1, flexBasis: 0, minWidth: 0 });
                        api.text(label, {
                            text: answer || `Option ${index + 1}`, fontSize: 24, fontWeight: 600, lineHeight: "125%",
                            color: "#162b2e", width: "100%", flexShrink: 0, zIndex: 31
                        });
                        view.answerIndicators[index] = { ring, dot };
                    }
                });
            });
        }
    }

    function imageQuizAnswerOptions(runtime, item, index, selectedIndex) {
        const selected = index === selectedIndex;
        return {
            ...questionAnswerButtonOptions(runtime, item, index, selectedIndex, {
                width: namespace.imageQuizAnswerColumns(item.answers) === 2 ? "48%" : "100%",
                minHeight: 74
            }),
            height: "auto",
            paddingX: 12,
            paddingY: 10,
            variant: "secondary",
            backgroundColor: selected ? "#dcefeb" : "#f5f2ea",
            borderColor: selected ? "#0b5c55" : "#a6a296",
            borderWidth: 2,
            borderRadius: 14,
            hoverBackgroundColor: selected ? "#dcefeb" : "#ede9dd",
            hoverBorderColor: "#0b5c55"
        };
    }

    function updateQuestionView(runtime, selectedIndex) {
        const state = runtime.state;
        const item = state.items[state.activeIndex];
        const view = state.view || {};
        runtime.api.updateButton(view.primaryButton, questionPrimaryButtonOptions(runtime, selectedIndex));
        (view.answerButtons || []).forEach((button, index) => {
            if (!button) {
                return;
            }
            const options = state.isImageQuiz && item.imageUrl
                ? imageQuizAnswerOptions(runtime, item, index, selectedIndex)
                : questionAnswerButtonOptions(runtime, item, index, selectedIndex, questionAnswerGridButtonLayout({
                    itemHeight: 92,
                    textSize: state.isTrueFalse ? TRUE_FALSE_ANSWER_TEXT_SIZE : QUESTION_ANSWER_TEXT_SIZE
                }));
            runtime.api.updateButton(button, options);
            const indicator = view.answerIndicators?.[index];
            if (indicator) {
                const selected = index === selectedIndex;
                indicator.ring.setProperties({ borderColor: selected ? "#0b5c55" : "#61716e" });
                indicator.dot.setProperties({ visibility: selected ? "visible" : "hidden" });
            }
        });
    }

    function finishQuestion(runtime) {
        const state = runtime.state;
        const answers = namespace.buildQuestionAnswers(state);

        runtime.finish(
            { answers },
            { isCorrect: namespace.gradeResponses(answers, "isCorrect", true) }
        );
    }

    function createPairRenderer() {
        return {
            createState: function (payload) {
                const entries = normalizePairEntries(payload);
                const ids = entries.map((entry) => entry.id);
                return {
                    mode: normalizeComparableText(payload && payload.type) === "drag and drop" ? "dragdrop" : "matching",
                    entries,
                    entriesById: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
                    sourceOrder: shuffleArray(ids),
                    targetOrder: shuffleArray(ids),
                    matchesBySource: {},
                    assignmentsByTarget: {},
                    selectedSourceId: "",
                    view: null
                };
            },
            render: function (runtime) {
                const state = runtime.state;
                if (!state.entries.length) {
                    renderUnsupported(runtime, "This pair assessment is empty.");
                    return;
                }

                const placed = state.mode === "dragdrop"
                    ? Object.keys(state.assignmentsByTarget).length
                    : Object.keys(state.matchesBySource).length;
                if (state.view && state.view.api === runtime.api && typeof runtime.api.updateButton === "function") {
                    updatePairView(runtime, placed);
                    return;
                }

                const completeButtonOptions = pairCompleteButtonOptions(runtime, state, placed);
                const frame = createFrame(runtime, pairStatusText(state, placed), completeButtonOptions, {
                    headerHeight: 124,
                    paddingX: 62,
                    paddingTop: 24,
                    paddingBottom: 18,
                    gapY: 12,
                    footerHeight: 88,
                    footerPaddingBottom: 24,
                    statusFontSize: 20,
                    statusWhiteSpace: "nowrap",
                    scrollGapY: 12
                });
                state.view = {
                    api: runtime.api,
                    statusText: frame.statusText || null,
                    primaryButton: frame.primaryButton || null,
                    sourceButtons: {},
                    targetButtons: {}
                };

                const columns = runtime.api.row(frame.content, {
                    alignItems: "flex-start",
                    flexShrink: 0,
                    gapColumn: 34,
                    width: "100%"
                });
                const sourceColumn = runtime.api.column(columns, {
                    flexGrow: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    gapRow: 14
                });
                const targetColumn = runtime.api.column(columns, {
                    flexGrow: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    gapRow: 14
                });
                runtime.api.text(sourceColumn, {
                    text: "Sources",
                    color: "#475569",
                    fontSize: 24,
                    fontWeight: 600
                });
                runtime.api.text(targetColumn, {
                    text: "Targets",
                    color: "#475569",
                    fontSize: 24,
                    fontWeight: 600
                });

                const buttonSizing = getPairButtonSizing(state);
                state.sourceOrder.forEach((sourceId) => {
                    state.view.sourceButtons[sourceId] = runtime.api.button(sourceColumn, Object.assign(
                        pairSourceButtonOptions(runtime, state, sourceId),
                        buttonSizing
                    ));
                });

                state.targetOrder.forEach((targetId) => {
                    state.view.targetButtons[targetId] = runtime.api.button(targetColumn, Object.assign(
                        pairTargetButtonOptions(runtime, state, targetId),
                        buttonSizing
                    ));
                });
            }
        };
    }

    function getPairButtonSizing(state) {
        return {
            width: "100%",
            height: "auto",
            minHeight: state.entries.length > 6 ? 58 : 76,
            paddingY: 12,
            textSize: state.entries.length > 6 ? 19 : 22,
            lineHeight: "126%"
        };
    }

    function pairStatusText(state, placed) {
        return "Matched " + placed + " of " + state.entries.length + " pairs";
    }

    function pairCompleteButtonOptions(runtime, state, placed) {
        return {
            label: "Complete",
            disabled: placed !== state.entries.length,
            width: 190,
            height: 56,
            textSize: 22,
            lineHeight: "118%",
            onClick: function () {
                finishPair(runtime);
            }
        };
    }

    function pairSourceButtonOptions(runtime, state, sourceId) {
        const entry = state.entriesById[sourceId];
        const matchedTargetId = state.matchesBySource[sourceId] || "";
        const assigned = state.mode === "matching" ? Boolean(matchedTargetId) : Object.values(state.assignmentsByTarget).includes(sourceId);
        const selected = state.selectedSourceId === sourceId;
        return {
            label: entry ? entry.source || "Source" : "Source",
            variant: assigned ? "positive" : (selected ? "primary" : "secondary"),
            onClick: function () {
                if (state.mode === "matching" && state.matchesBySource[sourceId]) {
                    delete state.matchesBySource[sourceId];
                } else {
                    state.selectedSourceId = state.selectedSourceId === sourceId ? "" : sourceId;
                }
                runtime.rerender();
            }
        };
    }

    function pairTargetButtonOptions(runtime, state, targetId) {
        const entry = state.entriesById[targetId];
        const sourceId = sourceForTarget(state, targetId);
        const sourceEntry = sourceId ? state.entriesById[sourceId] : null;
        return {
            label: entry
                ? (entry.target || "Target") + (sourceEntry ? " <- " + (sourceEntry.source || "Source") : "")
                : "Target",
            variant: sourceId ? "positive" : "secondary",
            onClick: function () {
                if (sourceId) {
                    clearTarget(state, targetId);
                } else if (state.selectedSourceId) {
                    assignPair(state, state.selectedSourceId, targetId);
                }
                runtime.rerender();
            }
        };
    }

    function updatePairView(runtime, placed) {
        const state = runtime.state;
        const view = state && state.view;
        if (!view) {
            return;
        }
        const buttonSizing = getPairButtonSizing(state);
        if (view.statusText && typeof runtime.api.updateText === "function") {
            runtime.api.updateText(view.statusText, {
                text: pairStatusText(state, placed),
                color: "#5a5a5a",
                fontSize: 20,
                lineHeight: "110%",
                flexGrow: 1,
                flexShrink: 1,
                wordBreak: "keep-all",
                whiteSpace: "nowrap"
            });
        }
        runtime.api.updateButton(view.primaryButton, pairCompleteButtonOptions(runtime, state, placed));
        state.sourceOrder.forEach((sourceId) => {
            runtime.api.updateButton(view.sourceButtons[sourceId], Object.assign(
                pairSourceButtonOptions(runtime, state, sourceId),
                buttonSizing
            ));
        });
        state.targetOrder.forEach((targetId) => {
            runtime.api.updateButton(view.targetButtons[targetId], Object.assign(
                pairTargetButtonOptions(runtime, state, targetId),
                buttonSizing
            ));
        });
    }

    function sourceForTarget(state, targetId) {
        if (state.mode === "dragdrop") {
            return state.assignmentsByTarget[targetId] || "";
        }
        return Object.keys(state.matchesBySource).find((sourceId) => state.matchesBySource[sourceId] === targetId) || "";
    }

    function clearTarget(state, targetId) {
        if (state.mode === "dragdrop") {
            delete state.assignmentsByTarget[targetId];
            return;
        }
        Object.keys(state.matchesBySource).forEach((sourceId) => {
            if (state.matchesBySource[sourceId] === targetId) {
                delete state.matchesBySource[sourceId];
            }
        });
    }

    function assignPair(state, sourceId, targetId) {
        if (state.mode === "dragdrop") {
            Object.keys(state.assignmentsByTarget).forEach((existingTargetId) => {
                if (existingTargetId === targetId || state.assignmentsByTarget[existingTargetId] === sourceId) {
                    delete state.assignmentsByTarget[existingTargetId];
                }
            });
            state.assignmentsByTarget[targetId] = sourceId;
        } else {
            Object.keys(state.matchesBySource).forEach((existingSourceId) => {
                if (existingSourceId === sourceId || state.matchesBySource[existingSourceId] === targetId) {
                    delete state.matchesBySource[existingSourceId];
                }
            });
            state.matchesBySource[sourceId] = targetId;
        }
        state.selectedSourceId = "";
    }

    function finishPair(runtime) {
        const state = runtime.state;
        if (state.mode === "dragdrop") {
            const placements = namespace.buildPairPlacements(state);
            runtime.finish(
                { placements, variant: "drag-and-drop" },
                { isCorrect: namespace.gradeResponses(placements) }
            );
            return;
        }

        const matches = namespace.buildPairMatches(state);
        runtime.finish(
            { matches, variant: "matching" },
            { isCorrect: namespace.gradeResponses(matches) }
        );
    }

    function createGridRenderer() {
        return {
            createState: function (payload) {
                const entries = normalizeGridEntries(payload);
                const mode = namespace.isVocabularyBingo(payload) ? "bingo" : "wordsearch";
                if (mode === "bingo") {
                    return namespace.createBingoState(entries);
                }

                return {
                    mode,
                    entries,
                    puzzle: buildSimpleWordSearch(entries),
                    foundIds: new Set(),
                    selectionStart: null
                };
            },
            render: function (runtime) {
                if (!runtime.state.entries.length) {
                    renderUnsupported(runtime, "This grid assessment is empty.");
                    return;
                }
                if (runtime.state.mode === "bingo") {
                    renderBingo(runtime);
                } else {
                    renderWordSearch(runtime);
                }
            }
        };
    }

    function buildSimpleWordSearch(entries) {
        if (!entries.length) {
            return null;
        }
        const totalLetters = entries.reduce((total, entry) => total + entry.normalized.length, 0);
        const longest = entries.reduce((max, entry) => Math.max(max, entry.normalized.length), 0);
        const size = Math.max(8, longest, Math.ceil(Math.sqrt(totalLetters * 1.4)));
        const cells = Array.from({ length: size }, () => Array.from({ length: size }, () => ""));
        const placed = [];
        const directions = [
            { row: 0, col: 1 },
            { row: 1, col: 0 },
            { row: 1, col: 1 },
            { row: 1, col: -1 }
        ];

        const canPlace = function (word, row, col, direction) {
            for (let index = 0; index < word.length; index += 1) {
                const nextRow = row + direction.row * index;
                const nextCol = col + direction.col * index;
                if (nextRow < 0 || nextCol < 0 || nextRow >= size || nextCol >= size) {
                    return false;
                }
                if (cells[nextRow][nextCol] && cells[nextRow][nextCol] !== word[index]) {
                    return false;
                }
            }
            return true;
        };

        const placeWord = function (entry) {
            const word = normalizeWordSearchText(entry.normalized);
            for (const direction of directions) {
                for (let row = 0; row < size; row += 1) {
                    for (let col = 0; col < size; col += 1) {
                        if (!canPlace(word, row, col, direction)) {
                            continue;
                        }

                        const path = [];
                        for (let index = 0; index < word.length; index += 1) {
                            const nextRow = row + direction.row * index;
                            const nextCol = col + direction.col * index;
                            cells[nextRow][nextCol] = word[index];
                            path.push(nextRow + ":" + nextCol);
                        }
                        placed.push(Object.assign({}, entry, { path }));
                        return true;
                    }
                }
            }

            return false;
        };

        const orderedEntries = entries.slice().sort((left, right) => right.normalized.length - left.normalized.length);
        for (const entry of orderedEntries) {
            if (!placeWord(entry)) {
                return null;
            }
        }

        for (let row = 0; row < size; row += 1) {
            for (let col = 0; col < size; col += 1) {
                if (!cells[row][col]) {
                    cells[row][col] = String.fromCharCode(65 + ((row * size + col) % 26));
                }
            }
        }

        return { size, cells, entries: placed };
    }

    function getCellPath(startKey, endKey, size) {
        const start = startKey.split(":").map(Number);
        const end = endKey.split(":").map(Number);
        const rowDelta = end[0] - start[0];
        const colDelta = end[1] - start[1];
        const straight = rowDelta === 0 || colDelta === 0 || Math.abs(rowDelta) === Math.abs(colDelta);
        if (!straight) {
            return [startKey];
        }
        const rowStep = rowDelta === 0 ? 0 : rowDelta / Math.abs(rowDelta);
        const colStep = colDelta === 0 ? 0 : colDelta / Math.abs(colDelta);
        const length = Math.max(Math.abs(rowDelta), Math.abs(colDelta)) + 1;
        const path = [];
        for (let i = 0; i < length; i += 1) {
            const row = start[0] + rowStep * i;
            const col = start[1] + colStep * i;
            if (row < 0 || col < 0 || row >= size || col >= size) {
                return [startKey];
            }
            path.push(row + ":" + col);
        }
        return path;
    }

    function renderWordSearch(runtime) {
        const state = runtime.state;
        if (!state.puzzle) {
            renderUnsupported(runtime, "This word search could not be built.");
            return;
        }
        const frame = createFrame(runtime, "Found " + state.foundIds.size + " of " + state.puzzle.entries.length + " words", {
            label: "Finish",
            disabled: state.foundIds.size !== state.puzzle.entries.length,
            onClick: function () {
                const words = namespace.buildWordSearchAnswers(state);
                runtime.finish(
                    { words, variant: "word-search" },
                    { isCorrect: namespace.gradeResponses(words, "found") }
                );
            }
        });
        addInfo(runtime.api, frame, "Tap the first and last letter of a hidden word in a straight line.");

        runtime.api.text(frame.content, {
            text: state.puzzle.entries.map((entry) => (state.foundIds.has(entry.id) ? "[x] " : "[ ] ") + entry.text).join("  "),
            color: "#334155",
            fontSize: 20,
            lineHeight: "120%"
        });

        const size = state.puzzle.size;
        const cellSize = Math.max(34, Math.min(54, Math.floor(660 / Math.max(1, size))));
        const board = runtime.api.column(frame.content, {
            alignItems: "center",
            gapRow: 7,
            width: "100%"
        });
        const foundCells = new Set();
        state.puzzle.entries.forEach((entry) => {
            if (state.foundIds.has(entry.id)) {
                entry.path.forEach((key) => foundCells.add(key));
            }
        });

        state.puzzle.cells.forEach((row, rowIndex) => {
            const rowContainer = runtime.api.row(board, {
                justifyContent: "center",
                gapColumn: 7,
                width: "100%"
            });
            row.forEach((letter, colIndex) => {
                const key = rowIndex + ":" + colIndex;
                const selected = state.selectionStart === key;
                runtime.api.button(rowContainer, {
                    label: letter,
                    variant: foundCells.has(key) ? "positive" : (selected ? "primary" : "secondary"),
                    width: cellSize,
                    height: cellSize,
                    minWidth: cellSize,
                    minHeight: cellSize,
                    textSize: Math.max(16, Math.min(22, cellSize - 20)),
                    flexShrink: 0,
                    onClick: function () {
                        if (!state.selectionStart) {
                            state.selectionStart = key;
                            runtime.rerender();
                            return;
                        }

                        const path = getCellPath(state.selectionStart, key, size);
                        const matched = state.puzzle.entries.find((entry) =>
                            !state.foundIds.has(entry.id) &&
                            (arrayEquals(path, entry.path) || arrayEquals(path, entry.path.slice().reverse()))
                        );
                        if (matched) {
                            state.foundIds.add(matched.id);
                        }
                        state.selectionStart = null;
                        runtime.rerender();
                    }
                });
            });
        });
    }

    function renderBingo(runtime) {
        const api = runtime.api;
        const state = runtime.state;
        let progress = namespace.getBingoProgress(state);
        if (!progress.total) {
            renderUnsupported(runtime, "No correct answers configured. Mark at least one bingo word as correct in Immerse, then sync and compile again.");
            return;
        }

        const status = () => `Found ${progress.correct} of ${progress.total} correct answers · Accuracy ${progress.score}%`;
        const instruction = () => progress.complete ? "All correct words found. Select Finish to see your score." : "Select every correct word. Incorrect selections lower your accuracy.";
        const frame = createFrame(runtime, status(), {
            label: "Finish",
            disabled: !progress.complete,
            onClick: function () {
                if (!namespace.getBingoProgress(state).complete) return;
                const result = namespace.buildBingoResult(state);
                runtime.finish(result.response, result.extra);
            }
        }, { title: "Vocabulary Bingo", scrollGapY: 18 });

        const prompt = value(runtime.payload.title);
        if (prompt) {
            api.text(frame.content, {
                text: prompt,
                color: "#1e293b",
                fontSize: BINGO_INSTRUCTION_FONT_SIZE,
                lineHeight: "130%",
                whiteSpace: "pre-line",
                flexShrink: 0
            });
        }
        const instructionText = api.text(frame.content, {
            text: instruction(),
            color: progress.complete ? "#166534" : "#1d4ed8",
            fontSize: BINGO_INSTRUCTION_FONT_SIZE,
            fontWeight: 600,
            lineHeight: "125%",
            flexShrink: 0
        });

        const columns = namespace.getBingoColumnCount(state);
        const board = api.column(frame.content, {
            gapRow: 16,
            width: "100%",
            flexShrink: 0
        });
        const tiles = [];

        function tileState(entry) {
            const selected = state.selectedIds.has(entry.id);
            const color = selected ? (entry.isCorrect ? "#166534" : "#b91c1c") : "#0f172a";
            return {
                label: (selected ? (entry.isCorrect ? "✓ " : "✗ ") : "") + entry.text,
                backgroundColor: selected ? (entry.isCorrect ? "#dcfce7" : "#fee2e2") : "#f1f5f9",
                borderColor: selected ? color : "#a9bace",
                textColor: color,
                disabled: selected || progress.complete
            };
        }

        function selectWord(entry) {
            namespace.selectBingoWord(state, entry.id);
            progress = namespace.getBingoProgress(state);
            api.updateText(frame.statusText, { text: status() });
            api.updateButton(frame.primaryButton, { disabled: !progress.complete });
            if (progress.complete) api.updateText(instructionText, { text: instruction(), color: "#166534" });
            tiles.forEach((tile) => {
                if (progress.complete || tile.entry === entry) api.updateButton(tile.button, tileState(tile.entry));
            });
        }

        for (let start = 0; start < state.boardOrder.length; start += columns) {
            const row = api.row(board, { gapColumn: 16, flexShrink: 0, alignItems: "stretch" });
            for (const id of state.boardOrder.slice(start, start + columns)) {
                const entry = state.entriesById[id];
                const button = api.button(row, {
                    ...tileState(entry),
                    variant: "secondary",
                    hoverBackgroundColor: "#dbeafe",
                    hoverBorderColor: "#2563eb",
                    borderRadius: 16,
                    borderWidth: 2,
                    width: 240,
                    height: "auto",
                    minHeight: 90,
                    paddingX: 16,
                    paddingY: 12,
                    textSize: 28,
                    onClick: () => selectWord(entry)
                });
                tiles.push({ entry, button });
            }
        }
    }

    function createTextRenderer() {
        return {
            createState: function (payload) {
                const rawText = decodeDisplayText(payload && payload.content && payload.content.text ? payload.content.text : "");
                const typeKey = normalizeComparableText(payload && payload.type);
                const mode = typeKey === "highlight" ? "highlight" : "fill-gaps";
                if (mode === "highlight") {
                    return namespace.createHighlightState(rawText, payload && payload.content && payload.content.annotations);
                }
                const sourceText = normalizeAssessmentLineBreaks(rawText);
                const blanks = normalizeTextAnnotations(sourceText, payload && payload.content && payload.content.annotations, "blank");
                return {
                    mode,
                    sourceText,
                    annotations: blanks,
                    values: Object.fromEntries(blanks.map((annotation) => [annotation.id, ""])),
                    wordBank: shuffleFillGapWordBank(createFillGapWordBank(sourceText, blanks)),
                    assignmentsByBlank: {},
                    selectedWordId: ""
                };
            },
            render: function (runtime) {
                if (runtime.state.mode === "highlight") {
                    renderHighlight(runtime);
                } else {
                    renderFillGaps(runtime);
                }
            }
        };
    }

    function createFillGapWordBank(sourceText, annotations) {
        const annotationWords = toArray(annotations)
            .map((annotation, index) => {
                const text = decodeDisplayText(annotation.correctValue || annotation.annotationText || "").trim();
                return text ? { id: "fill-gap-word-" + index, text, annotationId: annotation.id || "" } : null;
            })
            .filter(Boolean);
        if (annotationWords.length) {
            return annotationWords;
        }
        return String(sourceText || "").split(/\n\s*\n/)[0].split(",").map((word, index) => ({
            id: "fill-gap-word-" + index,
            text: decodeDisplayText(word).replace(/correct\s+word\s*:/i, "").replace(/_+/g, "").trim()
        })).filter((word) => word.text);
    }

    function renderFillGaps(runtime) {
        const state = runtime.state;
        if (!state.annotations.length || !state.wordBank.length) {
            renderUnsupported(runtime, "This fill-in-the-gaps assessment is empty.");
            return;
        }
        const api = runtime.api;
        const wordButtons = [];
        const blankButtons = [];
        const frame = createFrame(runtime, "Filled 0 of " + state.annotations.length + " blanks", {
            label: "Submit",
            disabled: true,
            onClick: function () {
                if (state.annotations.some((annotation) => !normalizeFreeText(state.values[annotation.id] || ""))) return;
                const blanks = namespace.buildFillGapAnswers(state);
                runtime.finish({ blanks, variant: "fill-in-the-gaps" }, { isCorrect: namespace.gradeResponses(blanks) });
            }
        });
        api.text(frame.content, {
            text: "Choose a word, then tap a blank. Tap an answer to clear it.",
            fontSize: 26, flexShrink: 0
        });
        const bank = api.row(frame.content, {
            width: "100%", flexWrap: "wrap", gapColumn: 12, gapRow: 12, flexShrink: 0
        });
        state.wordBank.forEach((word) => wordButtons.push({ word, button: api.button(bank, {
            label: word.text, width: "31%", height: "auto", minHeight: 64, textSize: 28,
            variant: "secondary",
            onClick: function () {
                if (Object.values(state.assignmentsByBlank).includes(word.id)) return;
                state.selectedWordId = state.selectedWordId === word.id ? "" : word.id;
                updateView();
            }
        }) }));
        const passage = api.column(frame.content, {
            width: "100%", flexShrink: 0, gapRow: 4,
            backgroundColor: "#e0f2fe", borderRadius: 16, padding: 18
        });
        function newLine() {
            return api.row(passage, {
                width: "100%", minHeight: 42, flexShrink: 0,
                flexWrap: "wrap", alignItems: "center", gapRow: 4
            });
        }
        let line = newLine();
        function appendText(text) {
            text.split("\n").forEach((part, index) => {
                if (index > 0) line = newLine();
                // Separate words can wrap around the real, selectable blanks.
                (part.match(/\s*\S+\s*|\s+/g) || []).forEach((word) => api.text(line, {
                    text: word.replace(/\t/g, " "), fontSize: 30, lineHeight: "130%",
                    color: "#0c4a6e", flexShrink: 0, maxWidth: "100%", whiteSpace: "pre"
                }));
            });
        }
        let cursor = 0;
        state.annotations.forEach((annotation, index) => {
            appendText(state.sourceText.slice(cursor, annotation.start));
            blankButtons.push({ annotation, index, button: api.button(line, {
                label: "[" + (index + 1) + ": ____]", width: 180, height: "auto", minHeight: 48,
                textSize: 28, variant: "secondary",
                onClick: function () {
                    if (state.selectedWordId) {
                        const word = state.wordBank.find((entry) => entry.id === state.selectedWordId);
                        namespace.assignFillGapWord(state, word, annotation.id, true);
                    } else {
                        namespace.clearFillGapAnswer(state, annotation.id);
                    }
                    updateView();
                }
            }) });
            cursor = annotation.end;
        });
        appendText(state.sourceText.slice(cursor));

        // Keep the text, scroll position and controller targets mounted while answering.
        function updateView() {
            const filled = state.annotations.filter((annotation) => normalizeFreeText(state.values[annotation.id] || "")).length;
            api.updateText(frame.statusText, { text: "Filled " + filled + " of " + state.annotations.length + " blanks" });
            api.updateButton(frame.primaryButton, { disabled: filled !== state.annotations.length });
            const assignedWordIds = new Set(Object.values(state.assignmentsByBlank));
            wordButtons.forEach(({ word, button }) => api.updateButton(button, {
                variant: state.selectedWordId === word.id ? "primary" : "secondary",
                disabled: assignedWordIds.has(word.id)
            }));
            blankButtons.forEach(({ annotation, index, button }) => api.updateButton(button, {
                label: "[" + (index + 1) + ": " + (state.values[annotation.id] || "____") + "]",
                variant: state.values[annotation.id] ? "positive" : "secondary"
            }));
        }
        updateView();
    }

    function highlightSelectionStatus(state) {
        const count = state.selectedIds.size;
        return count + (count === 1 ? " verse selected" : " verses selected");
    }

    function renderHighlight(runtime) {
        const state = runtime.state;
        if (!state.verses.length || !state.annotations.length) {
            renderUnsupported(runtime, "This highlight assessment is empty.");
            return;
        }
        const api = runtime.api;
        const frame = createFrame(runtime, highlightSelectionStatus(state), {
            label: "Submit",
            disabled: !namespace.canSubmitHighlight(state),
            onClick: function () {
                if (!namespace.canSubmitHighlight(state)) return;
                const result = namespace.buildHighlightResult(state);
                runtime.finish(result.response, result.extra);
            }
        });
        api.text(frame.content, {
            text: "Select all verses you think are correct, then Submit.",
            fontSize: INFO_TEXT_FONT_SIZE, color: "#475569", lineHeight: "125%", flexShrink: 0
        });
        state.verses.forEach((verse, index) => {
            const card = api.selectionCard(frame.content, {
                label: verse.text,
                caption: "Verse " + (index + 1),
                selected: state.selectedIds.has(verse.id),
                onClick: function () {
                    if (state.selectedIds.has(verse.id)) {
                        state.selectedIds.delete(verse.id);
                    } else {
                        state.selectedIds.add(verse.id);
                    }
                    api.updateSelectionCard(card, { selected: state.selectedIds.has(verse.id) });
                    api.updateText(frame.statusText, { text: highlightSelectionStatus(state) });
                    api.updateButton(frame.primaryButton, { disabled: !namespace.canSubmitHighlight(state) });
                }
            });
        });
    }

    function renderUnsupported(runtime, message) {
        const frame = createFrame(runtime, runtime.payload && (runtime.payload.type || runtime.payload.group) || "Assessment", {
            visible: false
        });
        runtime.api.text(frame.content, {
            text: message || "This assessment type is not interactive in VRodos yet.",
            color: "#334155",
            fontSize: UNSUPPORTED_MESSAGE_FONT_SIZE,
            lineHeight: "125%"
        });
    }

    const VR_RENDERERS = {
        Question: createQuestionRenderer(),
        ImageQuiz: createQuestionRenderer(),
        Pair: createPairRenderer(),
        Grid: createGridRenderer(),
        Text: createTextRenderer()
    };

    function getVrOverlayRuntime() {
        if (window.__vrodosImmerseAssessmentVrRuntime) {
            return window.__vrodosImmerseAssessmentVrRuntime;
        }

        const runtime = makeRuntime();

        runtime.close = function () {
            const spatialUi = window.VRODOSSpatialUI || null;
            if (spatialUi && typeof spatialUi.closePanel === "function") {
                spatialUi.closePanel("assessment-close");
            } else {
                runtime.reset();
            }
        };

        runtime.reset = function () {
            runtime.payload = null;
            runtime.state = null;
            runtime.renderer = null;
            runtime.rendererKey = "";
            runtime.api = null;
            runtime.renderCount = 0;
            runtime.lastOpenDiagnostics = null;
            runtime.pendingPayload = null;
        };

        runtime.finish = function (response, extra) {
            if (!runtime.payload) {
                return;
            }
            const title = runtime.state?.mode === "bingo" ? "Vocabulary Bingo" : value(runtime.payload.title, "Assessment");
            runtime.lastResult = buildAssessmentResult(runtime.payload, response, extra);
            const summary = summarizeAssessmentResult(runtime.lastResult);
            runtime.payload.result = runtime.lastResult;
            window.__vrodosLastAssessmentResult = runtime.lastResult;
            if (typeof namespace.getAssessmentSessionRuntime === "function") {
                namespace.getAssessmentSessionRuntime().recordAssessmentResult(runtime.payload, runtime.lastResult);
            }
            const spatialUi = window.VRODOSSpatialUI || null;
            if (spatialUi && typeof spatialUi.openPanel === "function") {
                const progress = namespace.getAssessmentProgressRuntime();
                progress.setModalOpen(true);
                spatialUi.openPanel({
                    id: "vrodos-assessment-result",
                    width: 1.65,
                    height: 0.85,
                    distance: 2.15,
                    centerAtEyeLevel: true,
                    anchorRefreshFrames: 2,
                    lockInteraction: true,
                    trimControllerRays: true,
                    showRayHitDot: true,
                    blockSceneRaycasts: true,
                    cleanup: function () { progress.setModalOpen(false); },
                    render: function (api) {
                        const frame = api.frame({
                            title,
                            status: "Assessment complete",
                            onClose: function () { spatialUi.closePanel("result-close"); },
                            primary: {
                                label: "Close",
                                onClick: function () { spatialUi.closePanel("result-close"); }
                            }
                        });
                        api.text(frame.content, {
                            text: summary.correct + " correct · " + summary.incorrect + " incorrect" +
                                (summary.ungraded ? " · " + summary.ungraded + " ungraded" : "") +
                                (typeof runtime.lastResult.score === "number" ? " · Accuracy " + runtime.lastResult.score + "%" : ""),
                            fontSize: 36,
                            lineHeight: "130%",
                            color: "#1e293b"
                        });
                    }
                });
            } else {
                runtime.reset();
            }
        };

        runtime.refreshTargets = function () {
            const spatialUi = window.VRODOSSpatialUI || null;
            if (spatialUi && typeof spatialUi.refreshInteractionTargets === "function") {
                spatialUi.refreshInteractionTargets();
                return;
            }
            if (runtime.api && typeof runtime.api.refreshTargets === "function") {
                runtime.api.refreshTargets();
            }
        };

        runtime.rerender = function () {
            if (!runtime.renderer || typeof runtime.renderer.render !== "function") {
                recordVrDiagnostic("warn", "assessment VR renderer unavailable during render", runtime.lastOpenDiagnostics || {});
                renderUnsupported(runtime);
                runtime.refreshTargets();
                return;
            }
            runtime.renderCount += 1;
            recordVrDiagnostic("debug", "rendering assessment VR panel", {
                renderCount: runtime.renderCount,
                group: runtime.payload && runtime.payload.group || "",
                type: runtime.payload && runtime.payload.type || "",
                rendererKey: runtime.rendererKey || ""
            });
            runtime.renderer.render(runtime);
            runtime.refreshTargets();
        };

        runtime.open = function (payload) {
            const overlayApi = getOverlayApi();
            const shouldUseVrPanel = overlayApi && typeof overlayApi.shouldUseVrPanel === "function"
                ? overlayApi.shouldUseVrPanel()
                : false;
            if (!shouldUseVrPanel) {
                recordVrDiagnostic("debug", "assessment opened outside immersive XR; desktop DOM overlay remains active", {
                    hasOverlayApi: Boolean(overlayApi),
                    presentationMode: overlayApi && typeof overlayApi.getPresentationMode === "function"
                        ? overlayApi.getPresentationMode()
                        : "unknown"
                });
                return false;
            }

            const spatialUi = getSpatialUiApi();
            if (!spatialUi) {
                runtime.pendingPayload = payload;
                const loadSpatialUiRuntime = overlayApi && (
                    typeof overlayApi.prewarmSpatialUiRuntime === "function"
                        ? overlayApi.prewarmSpatialUiRuntime.bind(overlayApi)
                        : (typeof overlayApi.ensureSpatialUiRuntime === "function"
                            ? overlayApi.ensureSpatialUiRuntime.bind(overlayApi)
                            : null)
                );
                if (loadSpatialUiRuntime && !runtime.spatialUiLoadPending) {
                    runtime.spatialUiLoadPending = true;
                    recordVrDiagnostic("debug", "assessment VR panel is loading spatial UI runtime on demand", {
                        group: payload && payload.group || "",
                        type: payload && payload.type || ""
                    });
                    loadSpatialUiRuntime({ timeoutMs: 8000 }).then((available) => {
                        const pending = runtime.pendingPayload;
                        runtime.spatialUiLoadPending = false;
                        runtime.pendingPayload = null;
                        if (available && pending) {
                            runtime.open(pending);
                        } else if (!available) {
                            recordVrDiagnostic("error", "assessment VR panel could not load spatial UI runtime", {
                                hasSpatialUi: Boolean(window.VRODOSSpatialUI)
                            });
                        }
                    });
                }
                recordVrDiagnostic("warn", "assessment VR panel requested but pmndrs spatial UI is unavailable", {
                    group: payload && payload.group || "",
                    type: payload && payload.type || "",
                    supported: Boolean(payload && payload.supported)
                });
                return true;
            }

            if (typeof spatialUi.closePanel === "function") {
                spatialUi.closePanel("assessment-replace");
            }

            const initialRendererKey = resolveVrRendererKey(payload);
            runtime.payload = normalizeVrPayloadForRenderer(payload, initialRendererKey);
            runtime.rendererKey = resolveVrRendererKey(runtime.payload);
            runtime.renderer = runtime.payload && runtime.rendererKey ? VR_RENDERERS[runtime.rendererKey] : null;
            runtime.state = runtime.renderer && typeof runtime.renderer.createState === "function"
                ? runtime.renderer.createState(runtime.payload)
                : {};
            runtime.lastOpenDiagnostics = Object.assign(getVrAssessmentPayloadDiagnostics(runtime.payload, runtime.rendererKey, runtime.state), {
                usesSpatialUi: true
            });
            window.__vrodosLastAssessmentVrOpenDiagnostics = runtime.lastOpenDiagnostics;
            const payloadDiagnosticMessage = runtime.renderer
                ? (runtime.lastOpenDiagnostics.stateEmpty ? "assessment VR payload normalized as empty" : "assessment VR payload normalized")
                : "assessment VR renderer unavailable";
            recordVrDiagnostic(
                runtime.renderer && !runtime.lastOpenDiagnostics.stateEmpty ? "debug" : "warn",
                payloadDiagnosticMessage,
                runtime.lastOpenDiagnostics
            );

            const panelOptions = {
                id: "vrodos-immerse-assessment-vr-overlay",
                width: PANEL_WIDTH,
                height: runtime.rendererKey === "Text" && runtime.state.mode === "fill-gaps" ? 1.9 : PANEL_HEIGHT,
                distance: 2.15,
                verticalOffset: 0,
                centerAtEyeLevel: true,
                anchorRefreshFrames: 2,
                lockInteraction: true,
                trimControllerRays: true,
                showRayHitDot: true,
                blockSceneRaycasts: true,
                cleanup: function () {
                    runtime.reset();
                    namespace.getAssessmentProgressRuntime().setModalOpen(false);
                },
                render: function (api) {
                    runtime.api = api;
                    runtime.rerender();
                }
            };

            runtime.api = spatialUi.openPanel(panelOptions);
            if (runtime.api) namespace.getAssessmentProgressRuntime().setModalOpen(true);

            recordVrDiagnostic(runtime.api ? "debug" : "warn", "assessment VR panel open result", Object.assign({}, runtime.lastOpenDiagnostics, {
                opened: Boolean(runtime.api),
                panelApi: runtime.api && runtime.api.__spatialUi ? "spatial-ui" : "unavailable"
            }));

            if (!runtime.api) {
                runtime.reset();
            }
            return Boolean(runtime.api);
        };

        window.__vrodosImmerseAssessmentVrRuntime = runtime;
        return runtime;
    }

    namespace.getVrOverlayRuntime = getVrOverlayRuntime;
    namespace.isQuestionPayload = isQuestionPayload;
    namespace.resolveVrRendererKey = resolveVrRendererKey;
})();
