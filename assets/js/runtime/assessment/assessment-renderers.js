(function () {
    "use strict";

    const namespace = window.VRodosImmerseAssessment = window.VRodosImmerseAssessment || {};
    const decodeDisplayText = namespace.decodeDisplayText;
    const escapeHtml = namespace.escapeHtml;
    const normalizeComparableText = namespace.normalizeComparableText;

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
    const resolveAssessmentRendererKey = namespace.resolveAssessmentRendererKey || function () {
        return "";
    };

    function renderEmptyState(runtime, title, description) {
        runtime.body.innerHTML = [
            '<div style="padding:18px;border-radius:18px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);box-shadow:0 12px 30px rgba(15,23,42,0.06);">',
            `<div style="font-size:18px;font-weight:800;margin-bottom:10px;color:#0f172a;">${escapeHtml(title)}</div>`,
            `<div style="font-size:14px;line-height:1.6;color:#64748b;">${escapeHtml(description)}</div>`,
            "</div>"
        ].join("");
        runtime.setStatus(runtime.payload && (runtime.payload.type || runtime.payload.group) || "Assessment");
        runtime.configurePrimaryAction({ visible: false });
    }

    function renderInfoCallout(message, options) {
        const isCompact = Boolean(options && options.compact);
        const containerStyle = isCompact
            ? "display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:14px;background:#f0f7ff;border:1px solid rgba(59,130,246,0.15);color:#1e40af;font-size:12px;line-height:1.35;"
            : "display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:16px;background:#f0f7ff;border:1px solid rgba(59,130,246,0.15);color:#1e40af;font-size:14px;line-height:1.5;";
        const iconStyle = isCompact
            ? "flex-shrink:0;color:#3b82f6;"
            : "flex-shrink:0;margin-top:1px;color:#3b82f6;";
        const iconSize = isCompact ? "16" : "18";

        return [
            `<div style="${containerStyle}">`,
            `<div style="${iconStyle}"><svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg></div>`,
            `<div>${escapeHtml(message)}</div>`,
            "</div>"
        ].join("");
    }

    function assessmentShell(layout, content, extraStyle) {
        return [
            `<div data-assessment-layout="${escapeHtml(layout)}" style="height:100%;min-height:0;overflow:hidden;${extraStyle || ""}">`,
            content,
            "</div>"
        ].join("");
    }

    function getQuestionPromptLabel(question, index) {
        return question.prompt || `Question ${index + 1}`;
    }

    function renderImageQuizChoices(question, index, selectedIndex) {
        const columns = namespace.imageQuizAnswerColumns(question.answers);
        return [
            `<style>
                [data-assessment-layout="image-quiz"] .image-quiz-stage{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start}
                [data-assessment-layout="image-quiz"] .image-quiz-photo{display:block;width:100%;max-height:340px;object-fit:contain;padding:8px;background:#f5f2ea;border:1px solid #d9d3c5;border-radius:16px}
                [data-assessment-layout="image-quiz"] .image-quiz-choices{display:grid;grid-template-columns:repeat(${columns},minmax(0,1fr));gap:10px}
                [data-assessment-layout="image-quiz"] .image-quiz-choice{display:flex;align-items:center;gap:10px;min-width:0;min-height:62px;padding:12px;border:2px solid #a6a296;border-radius:14px;background:#f5f2ea;color:#162b2e;text-align:left;font:inherit;font-weight:650;line-height:1.3;overflow-wrap:anywhere;cursor:pointer}
                [data-assessment-layout="image-quiz"] .image-quiz-choice::before{content:"";box-sizing:border-box;flex:0 0 20px;height:20px;border:2px solid #61716e;border-radius:50%;background:#fff}
                [data-assessment-layout="image-quiz"] .image-quiz-choice:hover{border-color:#0b5c55;background:#ede9dd}
                [data-assessment-layout="image-quiz"] .image-quiz-choice:focus-visible{outline:2px solid #0b5c55;outline-offset:2px}
                [data-assessment-layout="image-quiz"] .image-quiz-choice[aria-pressed="true"]{border-color:#0b5c55;background:#dcefeb}
                [data-assessment-layout="image-quiz"] .image-quiz-choice[aria-pressed="true"]::before{border-color:#0b5c55;background:#0b5c55;box-shadow:inset 0 0 0 4px #fff}
                @media(max-width:720px){[data-assessment-layout="image-quiz"] .image-quiz-stage{grid-template-columns:1fr;gap:12px}[data-assessment-layout="image-quiz"] .image-quiz-photo{max-height:220px}}
            </style>`,
            `<p style="margin:0;font-size:21px;font-weight:750;color:#162b2e;line-height:1.3;">${escapeHtml(getQuestionPromptLabel(question, index))}</p>`,
            '<div class="image-quiz-stage">',
            `<img class="image-quiz-photo" src="${escapeHtml(question.imageUrl)}" alt="Assessment image" />`,
            '<div class="image-quiz-choices" role="group" aria-label="Answer choices">',
            question.answers.map((answer, answerIndex) => `<button type="button" class="image-quiz-choice" data-answer-index="${answerIndex}" aria-pressed="${selectedIndex === answerIndex}"><span>${escapeHtml(answer || `Option ${answerIndex + 1}`)}</span></button>`).join(""),
            "</div></div>"
        ].join("");
    }

    function createQuestionRenderer() {
        return {
            createState(payload) {
                const typeKey = normalizeComparableText(payload && payload.type);
                return {
                    items: normalizeQuestionItems(payload),
                    isImageQuiz: resolveAssessmentRendererKey(payload, { ignoreSupported: true }) === "ImageQuiz",
                    isTrueFalse: typeKey === "true or false" || typeKey === "true/false",
                    activeIndex: 0,
                    selectedByIndex: []
                };
            },
            render(runtime) {
                const state = runtime.state;
                const items = state.items;
                const question = items[state.activeIndex];
                if (!question) {
                    renderEmptyState(runtime, "This assessment is empty.", "Add at least one question in Immerse to make it playable in VRodos.");
                    return;
                }

                if (!question.answers.length) {
                    renderEmptyState(runtime, "This question has no answers.", "Add answer options in Immerse to make this assessment playable in VRodos.");
                    return;
                }

                const selectedIndex = Number.isInteger(state.selectedByIndex[state.activeIndex])
                    ? state.selectedByIndex[state.activeIndex]
                    : null;
                const primaryLabel = state.activeIndex >= items.length - 1 ? "Finish" : "Next";
                const isImageQuiz = state.isImageQuiz || Boolean(question.imageUrl);
                const isTrueFalse = state.isTrueFalse && !isImageQuiz;
                const hasImageQuizMedia = isImageQuiz && Boolean(question.imageUrl);
                const answerGridStyle = isTrueFalse
                    ? "display:grid;gap:14px;"
                    : isImageQuiz && question.answers.length <= 4
                    ? "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;"
                    : "display:grid;gap:12px;";
                const shellRows = isTrueFalse
                    ? "grid-template-rows:auto auto;"
                    : "grid-template-rows:auto minmax(0,1fr);";
                const promptStyle = isTrueFalse
                    ? "font-size:23px;font-weight:800;line-height:1.3;color:#0f172a;"
                    : isImageQuiz
                    ? "font-size:22px;font-weight:800;line-height:1.25;color:#0f172a;"
                    : "font-size:22px;font-weight:800;line-height:1.3;margin-bottom:16px;color:#0f172a;";
                if (typeof runtime.configureDialogFrame === "function" && isTrueFalse) {
                    runtime.configureDialogFrame({
                        width: "min(760px, calc(100vw - 48px))",
                        height: "min(58vh, 520px)"
                    });
                }

                runtime.body.innerHTML = hasImageQuizMedia
                    ? assessmentShell("image-quiz", renderImageQuizChoices(question, state.activeIndex, selectedIndex), "display:grid;gap:14px;align-content:start;overflow-y:auto;")
                    : assessmentShell(isTrueFalse ? "true-false" : (isImageQuiz ? "image-quiz" : "question"), [
                    `<div style="${promptStyle}">${escapeHtml(getQuestionPromptLabel(question, state.activeIndex))}</div>`,
                    `<div style="${answerGridStyle}min-height:0;align-content:start;">`,
                    question.answers.map((answer, index) => {
                        const isSelected = selectedIndex === index;
                        const background = isSelected ? "rgba(92, 200, 135, 0.14)" : "#ffffff";
                        const border = isSelected ? "rgba(92, 200, 135, 0.9)" : "rgba(203, 213, 225, 0.95)";
                        const color = isSelected ? "#166534" : "#1e293b";

                        return [
                            `<button type="button" data-answer-index="${index}"`,
                            ' style="width:100%;min-height:' + (isTrueFalse ? "78px" : (isImageQuiz ? "64px" : "56px")) + ';text-align:' + (isTrueFalse ? "center" : "left") + ';border-radius:16px;padding:12px 16px;border:1px solid ' + border + ';',
                            ' background:' + background + ';color:' + color + ';cursor:pointer;font-size:' + (isTrueFalse ? "17px" : "15px") + ';line-height:1.25;font-weight:700;box-shadow:0 8px 18px rgba(15,23,42,0.04);overflow-wrap:anywhere;',
                            isTrueFalse ? 'display:flex;align-items:center;justify-content:center;' : '',
                            '">',
                            `${escapeHtml(answer || `Option ${index + 1}`)}`,
                            "</button>"
                        ].join("");
                    }).join(""),
                    "</div>"
                ].join(""), "display:grid;" + shellRows + "gap:" + (isTrueFalse ? "18px" : "14px") + ";align-content:start;");

                const buttons = runtime.body.querySelectorAll("[data-answer-index]");
                buttons.forEach((button) => {
                    button.addEventListener("click", () => {
                        state.selectedByIndex[state.activeIndex] = Number(button.getAttribute("data-answer-index"));
                        if (hasImageQuizMedia) {
                            buttons.forEach((option) => option.setAttribute("aria-pressed", String(option === button)));
                            runtime.configurePrimaryAction({ visible: true, label: primaryLabel, disabled: false });
                        } else {
                            runtime.rerender();
                        }
                    });
                });

                runtime.setStatus(`Question ${state.activeIndex + 1} of ${items.length}`);
                runtime.configurePrimaryAction({
                    visible: true,
                    label: primaryLabel,
                    disabled: selectedIndex === null
                });
            },
            onPrimaryAction(runtime) {
                const state = runtime.state;
                const items = state.items;
                const currentQuestion = items[state.activeIndex];
                if (!currentQuestion) {
                    return;
                }

                const selectedIndex = Number.isInteger(state.selectedByIndex[state.activeIndex])
                    ? state.selectedByIndex[state.activeIndex]
                    : null;
                if (selectedIndex === null) {
                    return;
                }

                if (state.activeIndex >= items.length - 1) {
                    const answers = namespace.buildQuestionAnswers(state);


                    runtime.finish(
                        { answers },
                        { isCorrect: namespace.gradeResponses(answers, "isCorrect", true) }
                    );
                    return;
                }

                state.activeIndex += 1;
                runtime.rerender();
            }
        };
    }

    function findSourceByAssignedTarget(matchesBySource, targetId) {
        return Object.keys(matchesBySource).find((sourceId) => matchesBySource[sourceId] === targetId) || "";
    }

    function assignMatchingPair(state, sourceId, targetId) {
        Object.keys(state.matchesBySource).forEach((existingSourceId) => {
            if (existingSourceId === sourceId || state.matchesBySource[existingSourceId] === targetId) {
                delete state.matchesBySource[existingSourceId];
            }
        });

        state.matchesBySource[sourceId] = targetId;
        state.selectedSourceId = "";
        state.selectedTargetId = "";
    }

    function assignDragDropPair(state, sourceId, targetId) {
        Object.keys(state.assignmentsByTarget).forEach((existingTargetId) => {
            if (existingTargetId === targetId || state.assignmentsByTarget[existingTargetId] === sourceId) {
                delete state.assignmentsByTarget[existingTargetId];
            }
        });

        state.assignmentsByTarget[targetId] = sourceId;
        state.selectedSourceId = "";
        state.dragSourceId = "";
    }

    function createPairRenderer() {
        return {
            createState(payload) {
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
                    selectedTargetId: "",
                    dragSourceId: ""
                };
            },
            render(runtime) {
                const state = runtime.state;
                if (!state.entries.length) {
                    renderEmptyState(runtime, "This assessment is empty.", "Add at least one pair in Immerse to make it playable in VRodos.");
                    return;
                }

                if (state.mode === "dragdrop") {
                    renderDragDropPair(runtime);
                    return;
                }

                renderMatchingPair(runtime);
            },
            onPrimaryAction(runtime) {
                const state = runtime.state;
                const entries = state.entries;
                if (state.mode === "dragdrop") {
                    if (Object.keys(state.assignmentsByTarget).length !== entries.length) {
                        return;
                    }

                    const placements = namespace.buildPairPlacements(state);

                    runtime.finish(
                        { placements, variant: "drag-and-drop" },
                        { isCorrect: namespace.gradeResponses(placements) }
                    );
                    return;
                }

                if (Object.keys(state.matchesBySource).length !== entries.length) {
                    return;
                }

                const matches = namespace.buildPairMatches(state);

                runtime.finish(
                    { matches, variant: "matching" },
                    { isCorrect: namespace.gradeResponses(matches) }
                );
            }
        };
    }

    function renderMatchingPair(runtime) {
        const state = runtime.state;
        const matchedCount = Object.keys(state.matchesBySource).length;
        const sourceLabelById = Object.fromEntries(state.sourceOrder.map((sourceId, index) => [sourceId, String(index + 1)]));
        const targetLabelById = Object.fromEntries(state.targetOrder.map((targetId, index) => [targetId, String.fromCharCode(97 + index)]));

        runtime.body.innerHTML = assessmentShell("pair-matching", [
            renderInfoCallout("Select one source and one target to lock a pair. You can clear any existing pair before finishing.", { compact: true }),
            '<div style="min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;">',
            '<div style="min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);padding:14px;border-radius:18px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);overflow:hidden;">',
            '<div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:12px;">Sources</div>',
            '<div style="min-height:0;display:grid;gap:8px;align-content:start;">',
            state.sourceOrder.map((sourceId) => {
                const entry = state.entriesById[sourceId];
                const matchedTargetId = state.matchesBySource[sourceId] || "";
                const matchedTarget = matchedTargetId ? state.entriesById[matchedTargetId] : null;
                const sourceLabel = sourceLabelById[sourceId] || "";
                const matchedTargetLabel = matchedTargetId ? targetLabelById[matchedTargetId] || "" : "";
                const pairLabel = sourceLabel && matchedTargetLabel ? `${sourceLabel}-${matchedTargetLabel}` : "";
                const isSelected = state.selectedSourceId === sourceId;
                const isMatched = Boolean(matchedTarget);
                const cardBorder = isMatched
                    ? "rgba(34,197,94,0.95)"
                    : isSelected ? "rgba(59,130,246,0.9)" : "rgba(203,213,225,0.95)";
                const cardBackground = isMatched
                    ? "linear-gradient(90deg, rgba(34,197,94,0.18) 0%, rgba(240,253,244,0.95) 48%, #ffffff 100%)"
                    : isSelected ? "rgba(59,130,246,0.10)" : "#ffffff";
                const cardShadow = isMatched
                    ? "inset 0 0 0 2px rgba(34,197,94,0.48), 0 10px 22px rgba(22,163,74,0.10)"
                    : "none";
                return [
                    `<div role="button" tabindex="0" data-match-source-id="${escapeHtml(sourceId)}" style="border-radius:14px;border:1px solid ${cardBorder};padding:10px;background:${cardBackground};box-shadow:${cardShadow};cursor:pointer;">`,
                    `<div style="display:flex;align-items:flex-start;gap:7px;font-size:14px;line-height:1.2;font-weight:700;color:#0f172a;overflow-wrap:anywhere;"><span style="flex:0 0 auto;color:#2563eb;font-weight:900;">${escapeHtml(sourceLabel)}.</span><span>${escapeHtml(entry.source || "Untitled source")}</span></div>`,
                    matchedTarget
                        ? `<div style="margin-top:8px;"><span style="display:inline-flex;align-items:center;gap:5px;min-width:0;max-width:100%;border-radius:999px;padding:4px 8px;background:#dcfce7;border:1px solid rgba(34,197,94,0.35);font-size:11px;color:#166534;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:0 0 auto;"><path d="M20 6 9 17l-5-5"></path></svg><span style="overflow:hidden;text-overflow:ellipsis;">Linked pair ${escapeHtml(pairLabel)}</span></span></div>`
                        : '<div style="margin-top:6px;font-size:11px;color:#94a3b8;">Not matched yet</div>',
                    "</div>"
                ].join("");
            }).join(""),
            "</div>",
            "</div>",
            '<div style="min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);padding:14px;border-radius:18px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);overflow:hidden;">',
            '<div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:12px;">Targets</div>',
            '<div style="min-height:0;display:grid;gap:8px;align-content:start;">',
            state.targetOrder.map((targetId) => {
                const entry = state.entriesById[targetId];
                const assignedSourceId = findSourceByAssignedTarget(state.matchesBySource, targetId);
                const assignedSource = assignedSourceId ? state.entriesById[assignedSourceId] : null;
                const targetLabel = targetLabelById[targetId] || "";
                const assignedSourceLabel = assignedSourceId ? sourceLabelById[assignedSourceId] || "" : "";
                const pairLabel = assignedSourceLabel && targetLabel ? `${assignedSourceLabel}-${targetLabel}` : "";
                const isSelected = state.selectedTargetId === targetId;
                const isAssigned = Boolean(assignedSource);
                const cardBorder = isAssigned
                    ? "rgba(34,197,94,0.95)"
                    : isSelected ? "rgba(59,130,246,0.9)" : "rgba(203,213,225,0.95)";
                const cardBackground = isAssigned
                    ? "linear-gradient(90deg, rgba(34,197,94,0.18) 0%, rgba(240,253,244,0.95) 48%, #ffffff 100%)"
                    : isSelected ? "rgba(59,130,246,0.10)" : "#ffffff";
                const cardShadow = isAssigned
                    ? "inset 0 0 0 2px rgba(34,197,94,0.48), 0 10px 22px rgba(22,163,74,0.10)"
                    : "none";
                return [
                    `<div role="button" tabindex="0" data-match-target-id="${escapeHtml(targetId)}" style="border-radius:14px;border:1px solid ${cardBorder};padding:10px;background:${cardBackground};box-shadow:${cardShadow};cursor:pointer;">`,
                    `<div style="display:flex;align-items:flex-start;gap:7px;font-size:14px;line-height:1.2;font-weight:700;color:#0f172a;overflow-wrap:anywhere;"><span style="flex:0 0 auto;color:#2563eb;font-weight:900;">${escapeHtml(targetLabel)}.</span><span>${escapeHtml(entry.target || "Untitled target")}</span></div>`,
                    assignedSource
                        ? `<div style="margin-top:8px;"><span style="display:inline-flex;align-items:center;gap:5px;max-width:100%;border-radius:999px;padding:4px 8px;background:#dcfce7;border:1px solid rgba(34,197,94,0.35);font-size:11px;color:#166534;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:0 0 auto;"><path d="M20 6 9 17l-5-5"></path></svg><span style="overflow:hidden;text-overflow:ellipsis;">Linked pair ${escapeHtml(pairLabel)}</span></span></div>`
                        : '<div style="margin-top:6px;font-size:11px;color:#94a3b8;">Waiting for a source</div>',
                    "</div>"
                ].join("");
            }).join(""),
            "</div>",
            "</div>",
            "</div>"
        ].join(""), "display:grid;grid-template-rows:auto minmax(0,1fr);gap:14px;");

        runtime.body.querySelectorAll("[data-match-source-id]").forEach((card) => {
            const selectSource = () => {
                const sourceId = card.getAttribute("data-match-source-id") || "";
                if (state.matchesBySource[sourceId]) {
                    delete state.matchesBySource[sourceId];
                    state.selectedSourceId = "";
                    state.selectedTargetId = "";
                    runtime.rerender();
                    return;
                }

                state.selectedSourceId = state.selectedSourceId === sourceId ? "" : sourceId;
                if (state.selectedSourceId && state.selectedTargetId) {
                    assignMatchingPair(state, state.selectedSourceId, state.selectedTargetId);
                }
                runtime.rerender();
            };
            card.addEventListener("click", selectSource);
            card.addEventListener("keydown", (event) => {
                if (event.key !== "Enter" && event.key !== " ") {
                    return;
                }
                event.preventDefault();
                selectSource();
            });
        });

        runtime.body.querySelectorAll("[data-match-target-id]").forEach((card) => {
            const selectTarget = () => {
                const targetId = card.getAttribute("data-match-target-id") || "";
                const assignedSourceId = findSourceByAssignedTarget(state.matchesBySource, targetId);
                if (assignedSourceId) {
                    delete state.matchesBySource[assignedSourceId];
                    state.selectedSourceId = "";
                    state.selectedTargetId = "";
                    runtime.rerender();
                    return;
                }

                state.selectedTargetId = state.selectedTargetId === targetId ? "" : targetId;
                if (state.selectedSourceId && state.selectedTargetId) {
                    assignMatchingPair(state, state.selectedSourceId, state.selectedTargetId);
                }
                runtime.rerender();
            };
            card.addEventListener("click", selectTarget);
            card.addEventListener("keydown", (event) => {
                if (event.key !== "Enter" && event.key !== " ") {
                    return;
                }
                event.preventDefault();
                selectTarget();
            });
        });

        runtime.setStatus(`Matched ${matchedCount} of ${state.entries.length} pairs`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Finish",
            disabled: matchedCount !== state.entries.length
        });
    }

    function renderDragDropPair(runtime) {
        const state = runtime.state;
        const assignedSourceIds = new Set(Object.values(state.assignmentsByTarget));
        const availableSourceIds = state.sourceOrder.filter((sourceId) => !assignedSourceIds.has(sourceId));
        const placedCount = Object.keys(state.assignmentsByTarget).length;

        runtime.body.innerHTML = assessmentShell("pair-dragdrop", [
            renderInfoCallout("Drag each source chip onto the correct target. You can also tap a source and then tap a target if drag and drop is unavailable."),
            '<div style="padding:14px;border-radius:18px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);">',
            '<div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:12px;">Source Bank</div>',
            '<div style="display:flex;flex-wrap:wrap;gap:10px;">',
            availableSourceIds.length
                ? availableSourceIds.map((sourceId) => {
                    const entry = state.entriesById[sourceId];
                    const isSelected = state.selectedSourceId === sourceId;
                    return `<button type="button" draggable="true" data-drag-source-id="${escapeHtml(sourceId)}" style="max-width:100%;white-space:normal;overflow-wrap:anywhere;border-radius:999px;padding:9px 12px;border:1px solid ${isSelected ? "rgba(92,200,135,0.9)" : "rgba(203,213,225,0.95)"};background:${isSelected ? "rgba(92,200,135,0.14)" : "#ffffff"};cursor:grab;font-size:13px;font-weight:700;color:#0f172a;">${escapeHtml(entry.source || "Source")}</button>`;
                }).join("")
                : '<div style="font-size:14px;color:#166534;font-weight:700;">All sources are placed.</div>',
            "</div>",
            "</div>",
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px;align-content:start;">',
            state.targetOrder.map((targetId) => {
                const entry = state.entriesById[targetId];
                const assignedSourceId = state.assignmentsByTarget[targetId] || "";
                const assignedSource = assignedSourceId ? state.entriesById[assignedSourceId] : null;
                return [
                    `<div data-drop-target-id="${escapeHtml(targetId)}" style="min-width:0;border-radius:16px;border:1px dashed ${assignedSource ? "rgba(92,200,135,0.9)" : "rgba(148,163,184,0.6)"};padding:12px 14px;background:${assignedSource ? "rgba(92,200,135,0.10)" : "rgba(248,250,252,0.95)"};">`,
                    `<div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin-bottom:8px;">Target</div>`,
                    `<div style="font-size:14px;line-height:1.2;font-weight:700;color:#0f172a;margin-bottom:10px;overflow-wrap:anywhere;">${escapeHtml(entry.target || "Target")}</div>`,
                    assignedSource
                        ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;"><span style="min-width:0;overflow-wrap:anywhere;display:inline-flex;align-items:center;border-radius:999px;padding:9px 12px;background:#ffffff;border:1px solid rgba(92,200,135,0.9);font-size:13px;font-weight:700;color:#166534;">${escapeHtml(assignedSource.source || "Source")}</span><button type="button" data-clear-target-id="${escapeHtml(targetId)}" style="flex-shrink:0;border:0;background:transparent;color:#dc2626;font-size:12px;font-weight:700;cursor:pointer;">Clear</button></div>`
                        : '<div style="font-size:13px;color:#94a3b8;">Drop a source here</div>',
                    "</div>"
                ].join("");
            }).join(""),
            "</div>"
        ].join(""), "display:grid;grid-template-rows:auto auto auto;align-content:start;gap:14px;overflow-y:auto;");

        runtime.body.querySelectorAll("[data-drag-source-id]").forEach((button) => {
            button.addEventListener("click", () => {
                const sourceId = button.getAttribute("data-drag-source-id") || "";
                state.selectedSourceId = state.selectedSourceId === sourceId ? "" : sourceId;
                runtime.rerender();
            });

            button.addEventListener("dragstart", (event) => {
                const sourceId = button.getAttribute("data-drag-source-id") || "";
                state.dragSourceId = sourceId;
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", sourceId);
                }
            });

            button.addEventListener("dragend", () => {
                state.dragSourceId = "";
            });
        });

        runtime.body.querySelectorAll("[data-drop-target-id]").forEach((panel) => {
            panel.addEventListener("dragover", (event) => {
                event.preventDefault();
            });

            panel.addEventListener("drop", (event) => {
                event.preventDefault();
                const targetId = panel.getAttribute("data-drop-target-id") || "";
                const sourceId = state.dragSourceId
                    || (event.dataTransfer ? event.dataTransfer.getData("text/plain") : "")
                    || state.selectedSourceId;
                if (!sourceId || !targetId) {
                    return;
                }
                assignDragDropPair(state, sourceId, targetId);
                runtime.rerender();
            });

            panel.addEventListener("click", () => {
                const targetId = panel.getAttribute("data-drop-target-id") || "";
                if (!state.selectedSourceId || !targetId) {
                    return;
                }
                assignDragDropPair(state, state.selectedSourceId, targetId);
                runtime.rerender();
            });
        });

        runtime.body.querySelectorAll("[data-clear-target-id]").forEach((button) => {
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                const targetId = button.getAttribute("data-clear-target-id") || "";
                delete state.assignmentsByTarget[targetId];
                runtime.rerender();
            });
        });

        runtime.setStatus(`Placed ${placedCount} of ${state.entries.length} items`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Finish",
            disabled: placedCount !== state.entries.length
        });
    }

    const WORD_SEARCH_DIRECTIONS = [
        { row: 0, col: 1 },
        { row: 1, col: 0 },
        { row: 1, col: 1 },
        { row: 1, col: -1 },
        { row: 0, col: -1 },
        { row: -1, col: 0 },
        { row: -1, col: -1 },
        { row: -1, col: 1 }
    ];

    function randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function getAxisRange(size, delta, length) {
        if (delta > 0) {
            return [0, size - length];
        }
        if (delta < 0) {
            return [length - 1, size - 1];
        }
        return [0, size - 1];
    }

    function createEmptyGrid(size) {
        return Array.from({ length: size }, () => Array.from({ length: size }, () => ""));
    }

    function buildWordSearchPuzzle(entries) {
        if (!entries.length) {
            return null;
        }

        const longestWord = entries.reduce((maxLength, entry) => Math.max(maxLength, entry.normalized.length), 0);
        const totalLetters = entries.reduce((count, entry) => count + entry.normalized.length, 0);
        const minSize = Math.max(8, longestWord, Math.ceil(Math.sqrt(totalLetters * 1.4)));
        const maxSize = Math.max(14, longestWord);
        const placementOrder = entries.slice().sort((left, right) => right.normalized.length - left.normalized.length);

        for (let size = minSize; size <= maxSize; size += 1) {
            for (let attempt = 0; attempt < 18; attempt += 1) {
                const cells = createEmptyGrid(size);
                const placements = {};
                let failed = false;

                for (const entry of placementOrder) {
                    const directions = shuffleArray(WORD_SEARCH_DIRECTIONS);
                    let placed = false;

                    for (const direction of directions) {
                        const [rowMin, rowMax] = getAxisRange(size, direction.row, entry.normalized.length);
                        const [colMin, colMax] = getAxisRange(size, direction.col, entry.normalized.length);

                        for (let tries = 0; tries < 80; tries += 1) {
                            const row = randomInt(rowMin, rowMax);
                            const col = randomInt(colMin, colMax);
                            let canPlace = true;

                            for (let letterIndex = 0; letterIndex < entry.normalized.length; letterIndex += 1) {
                                const cellRow = row + direction.row * letterIndex;
                                const cellCol = col + direction.col * letterIndex;
                                const existingLetter = cells[cellRow][cellCol];
                                const nextLetter = entry.normalized[letterIndex];
                                if (existingLetter && existingLetter !== nextLetter) {
                                    canPlace = false;
                                    break;
                                }
                            }

                            if (!canPlace) {
                                continue;
                            }

                            const path = [];
                            for (let letterIndex = 0; letterIndex < entry.normalized.length; letterIndex += 1) {
                                const cellRow = row + direction.row * letterIndex;
                                const cellCol = col + direction.col * letterIndex;
                                const nextLetter = entry.normalized[letterIndex];
                                cells[cellRow][cellCol] = nextLetter;
                                path.push(`${cellRow}:${cellCol}`);
                            }

                            placements[entry.id] = path;
                            placed = true;
                            break;
                        }

                        if (placed) {
                            break;
                        }
                    }

                    if (!placed) {
                        failed = true;
                        break;
                    }
                }

                if (failed) {
                    continue;
                }

                for (let row = 0; row < size; row += 1) {
                    for (let col = 0; col < size; col += 1) {
                        if (!cells[row][col]) {
                            cells[row][col] = String.fromCharCode(65 + Math.floor(Math.random() * 26));
                        }
                    }
                }

                return {
                    size,
                    cells,
                    entries: entries.map((entry) => ({
                        id: entry.id,
                        text: entry.text,
                        hint: entry.hint,
                        normalized: entry.normalized,
                        path: placements[entry.id] || []
                    }))
                };
            }
        }

        return null;
    }

    function getWordSearchPath(start, end, size) {
        const deltaRow = end.row - start.row;
        const deltaCol = end.col - start.col;
        const stepRow = deltaRow === 0 ? 0 : deltaRow / Math.abs(deltaRow);
        const stepCol = deltaCol === 0 ? 0 : deltaCol / Math.abs(deltaCol);
        const straightLine = deltaRow === 0 || deltaCol === 0 || Math.abs(deltaRow) === Math.abs(deltaCol);

        if (!straightLine) {
            return [`${start.row}:${start.col}`];
        }

        const length = Math.max(Math.abs(deltaRow), Math.abs(deltaCol)) + 1;
        const keys = [];
        for (let index = 0; index < length; index += 1) {
            const row = start.row + stepRow * index;
            const col = start.col + stepCol * index;
            if (row < 0 || row >= size || col < 0 || col >= size) {
                return [`${start.row}:${start.col}`];
            }
            keys.push(`${row}:${col}`);
        }

        return keys;
    }

    function collectFoundWordSearchCells(entries, foundIds) {
        const cells = new Set();
        entries.forEach((entry) => {
            if (!foundIds.has(entry.id)) {
                return;
            }
            entry.path.forEach((key) => cells.add(key));
        });
        return cells;
    }

    function paintWordSearchBoard(runtime) {
        const state = runtime.state;
        const foundCellKeys = collectFoundWordSearchCells(state.puzzle.entries, state.foundIds);
        const selectedKeys = new Set(state.selectionKeys);
        runtime.body.querySelectorAll("[data-wordsearch-cell]").forEach((button) => {
            const key = button.getAttribute("data-wordsearch-cell") || "";
            let background = "#ffffff";
            let borderColor = "rgba(203,213,225,0.95)";
            let color = "#0f172a";

            if (foundCellKeys.has(key)) {
                background = "rgba(92,200,135,0.18)";
                borderColor = "rgba(92,200,135,0.95)";
                color = "#166534";
            } else if (selectedKeys.has(key)) {
                background = "rgba(59,130,246,0.16)";
                borderColor = "rgba(59,130,246,0.85)";
                color = "#1d4ed8";
            }

            button.style.background = background;
            button.style.borderColor = borderColor;
            button.style.color = color;
        });
    }

    function finalizeWordSearchSelection(runtime) {
        const state = runtime.state;
        if (!state || state.mode !== "wordsearch" || !state.isSelecting) {
            return;
        }

        state.isSelecting = false;
        const selection = state.selectionKeys.slice();
        const matchedEntry = state.puzzle.entries.find((entry) =>
            !state.foundIds.has(entry.id)
            && (arrayEquals(selection, entry.path) || arrayEquals(selection, entry.path.slice().reverse()))
        );

        if (matchedEntry) {
            state.foundIds.add(matchedEntry.id);
        }

        state.selectionStart = null;
        state.selectionKeys = [];
        runtime.rerender();
    }

    function createGridRenderer() {
        return {
            createState(payload, runtime) {
                const entries = normalizeGridEntries(payload);
                const mode = namespace.isVocabularyBingo(payload) ? "bingo" : "wordsearch";

                if (mode === "bingo") {
                    return namespace.createBingoState(entries);
                }

                const puzzle = buildWordSearchPuzzle(entries);
                const state = {
                    mode,
                    entries,
                    puzzle,
                    foundIds: new Set(),
                    selectionStart: null,
                    selectionKeys: [],
                    isSelecting: false,
                    cleanup: null
                };

                const pointerUpHandler = () => finalizeWordSearchSelection(runtime);
                document.addEventListener("pointerup", pointerUpHandler);
                document.addEventListener("pointercancel", pointerUpHandler);
                state.cleanup = () => {
                    document.removeEventListener("pointerup", pointerUpHandler);
                    document.removeEventListener("pointercancel", pointerUpHandler);
                };

                return state;
            },
            render(runtime) {
                const state = runtime.state;
                if (!state.entries.length) {
                    renderEmptyState(runtime, "This assessment is empty.", "Add at least one word in Immerse to make it playable in VRodos.");
                    return;
                }

                if (state.mode === "bingo") {
                    renderVocabularyBingo(runtime);
                    return;
                }

                renderWordSearch(runtime);
            },
            onPrimaryAction(runtime) {
                const state = runtime.state;
                if (state.mode === "bingo") {
                    if (!namespace.getBingoProgress(state).complete) {
                        return;
                    }
                    const result = namespace.buildBingoResult(state);
                    runtime.finish(result.response, result.extra);
                    return;
                }

                if (!state.puzzle || state.foundIds.size !== state.puzzle.entries.length) {
                    return;
                }

                const words = namespace.buildWordSearchAnswers(state);

                runtime.finish(
                    { words, variant: "word-search" },
                    { isCorrect: namespace.gradeResponses(words, "found") }
                );
            }
        };
    }

    function renderWordSearch(runtime) {
        const state = runtime.state;
        const puzzle = state.puzzle;
        if (!puzzle) {
            renderEmptyState(runtime, "This word search could not be built.", "Try shorter words or remove punctuation-heavy items in Immerse, then compile again.");
            return;
        }

        runtime.body.innerHTML = assessmentShell("word-search", [
            renderInfoCallout("Drag across letters in a straight line to find each hidden word. Words can appear forwards, backwards, vertically, horizontally, or diagonally."),
            '<div style="display:flex;flex-wrap:wrap;gap:6px;">',
            puzzle.entries.map((entry) => {
                const found = state.foundIds.has(entry.id);
                return `<span style="display:inline-flex;align-items:center;border-radius:999px;padding:6px 10px;border:1px solid ${found ? "rgba(92,200,135,0.9)" : "rgba(203,213,225,0.95)"};background:${found ? "rgba(92,200,135,0.14)" : "#ffffff"};color:${found ? "#166534" : "#334155"};font-size:12px;font-weight:700;">${escapeHtml(entry.text)}</span>`;
            }).join(""),
            "</div>",
            '<div style="min-height:0;display:grid;place-items:center;">',
            `<div style="height:100%;max-height:100%;max-width:100%;aspect-ratio:1 / 1;display:grid;grid-template-columns:repeat(${puzzle.size}, minmax(0, 1fr));gap:5px;">`,
            puzzle.cells.map((row, rowIndex) =>
                row.map((letter, colIndex) =>
                    `<button type="button" data-wordsearch-cell="${rowIndex}:${colIndex}" style="aspect-ratio:1 / 1;border-radius:10px;border:1px solid rgba(203,213,225,0.95);background:#ffffff;font-size:14px;font-weight:800;color:#0f172a;cursor:pointer;user-select:none;">${escapeHtml(letter)}</button>`
                ).join("")
            ).join(""),
            "</div>",
            "</div>"
        ].join(""), "display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:12px;");

        runtime.body.querySelectorAll("[data-wordsearch-cell]").forEach((button) => {
            button.addEventListener("pointerdown", (event) => {
                event.preventDefault();
                const key = button.getAttribute("data-wordsearch-cell") || "";
                const [row, col] = key.split(":").map((value) => Number(value));
                state.isSelecting = true;
                state.selectionStart = { row, col };
                state.selectionKeys = [key];
                paintWordSearchBoard(runtime);
            });

            button.addEventListener("pointerenter", () => {
                if (!state.isSelecting || !state.selectionStart) {
                    return;
                }
                const key = button.getAttribute("data-wordsearch-cell") || "";
                const [row, col] = key.split(":").map((value) => Number(value));
                state.selectionKeys = getWordSearchPath(state.selectionStart, { row, col }, puzzle.size);
                paintWordSearchBoard(runtime);
            });
        });

        paintWordSearchBoard(runtime);
        runtime.setStatus(`Found ${state.foundIds.size} of ${puzzle.entries.length} words`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Finish",
            disabled: state.foundIds.size !== puzzle.entries.length
        });
    }

    function renderVocabularyBingo(runtime) {
        const state = runtime.state;
        const progress = namespace.getBingoProgress(state);
        if (!progress.total) {
            renderEmptyState(runtime, "No correct answers configured.", "Mark at least one bingo word as correct in Immerse, then sync and compile again.");
            return;
        }
        const columns = namespace.getBingoColumnCount(state);
        const prompt = decodeDisplayText(runtime.payload.title || "");
        const scrollTop = runtime.body.firstElementChild?.scrollTop || 0;

        runtime.body.innerHTML = assessmentShell("vocabulary-bingo", [
            prompt ? `<p style="margin:0;color:#0f172a;font-size:16px;line-height:1.55;white-space:pre-line;overflow-wrap:anywhere;">${escapeHtml(prompt)}</p>` : "",
            renderInfoCallout(progress.complete ? "All correct answers found. Finish to see your score." : "Select every correct word on the board. Incorrect selections lower your accuracy."),
            state.feedback
                ? `<div style="font-size:13px;font-weight:700;color:#dc2626;">${escapeHtml(state.feedback)}</div>`
                : "",
            `<div style="width:min(100%, ${columns * 176}px);margin-inline:auto;display:grid;grid-template-columns:repeat(${columns}, minmax(0, 1fr));gap:10px;">`,
            state.boardOrder.map((entryId) => {
                const entry = state.entriesById[entryId];
                const selected = state.selectedIds.has(entryId);
                const disabled = selected || progress.complete;
                const color = selected ? (entry.isCorrect ? "#166534" : "#b91c1c") : "#0f172a";
                const background = selected ? (entry.isCorrect ? "#dcfce7" : "#fee2e2") : "#ffffff";
                const label = selected ? (entry.isCorrect ? "Correct: " : "Incorrect: ") + entry.text : entry.text;
                return `<button type="button" data-bingo-word-id="${escapeHtml(entryId)}" aria-label="${escapeHtml(label)}" ${disabled ? "disabled" : ""} style="min-width:0;min-height:68px;border-radius:14px;border:1px solid ${selected ? color : "#cbd5e1"};background:${background};padding:12px 8px;font-size:15px;line-height:1.35;font-weight:700;color:${color};cursor:${disabled ? "default" : "pointer"};white-space:normal;overflow-wrap:anywhere;">${selected ? (entry.isCorrect ? "✓ " : "✗ ") : ""}${escapeHtml(entry.text)}</button>`;
            }).join(""),
            "</div>"
        ].join(""), "display:grid;align-content:start;gap:14px;overflow-y:auto;");
        if (scrollTop) runtime.body.firstElementChild.scrollTop = scrollTop;

        runtime.body.querySelectorAll("[data-bingo-word-id]").forEach((button) => {
            button.addEventListener("click", () => {
                const wordId = button.getAttribute("data-bingo-word-id") || "";
                namespace.selectBingoWord(state, wordId);
                runtime.rerender();
            });
        });

        runtime.setStatus(`Found ${progress.correct} of ${progress.total} correct answers (${progress.percentage}%) · Accuracy ${progress.score}%`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Finish",
            disabled: !progress.complete
        });
    }

    function buildTextSegments(text, annotations) {
        const sourceText = String(text || "");
        const segments = [];
        let cursor = 0;

        annotations.forEach((annotation) => {
            if (cursor < annotation.start) {
                segments.push({ type: "text", text: sourceText.slice(cursor, annotation.start) });
            }

            segments.push({
                type: annotation.type,
                id: annotation.id,
                text: sourceText.slice(annotation.start, annotation.end),
                correctValue: annotation.correctValue
            });
            cursor = annotation.end;
        });

        if (cursor < sourceText.length) {
            segments.push({ type: "text", text: sourceText.slice(cursor) });
        }

        return segments;
    }

    function formatFillGapTextSegment(value) {
        return escapeHtml(
            String(value || "")
                .replace(/(^|[\s.,;:!?])n(?=_)/g, "$1")
                .replace(/(^|[\s.,;:!?])n(?=[α-ωάέήίόύώϊϋΐΰΑ-ΩΆΈΉΊΌΎΏ])/g, "$1")
                .replace(/_+/g, "")
        ).replace(/\n/g, "<br />");
    }

    function extractFillGapWordBank(sourceText) {
        const text = String(sourceText || "");
        const firstBlock = text.split(/\n\s*\n/)[0] || "";
        const markerMatch = firstBlock.match(/correct\s+word\s*:/i);
        const wordListText = markerMatch ? firstBlock.slice(markerMatch.index + markerMatch[0].length) : firstBlock;

        return wordListText
            .split(",")
            .map((word) => decodeDisplayText(word).replace(/_+/g, "").trim())
            .filter(Boolean)
            .map((word, index) => ({
                id: `fill-gap-word-${index}`,
                text: word
            }));
    }

    function createFillGapWordBank(sourceText, annotations) {
        const annotationWords = toArray(annotations)
            .map((annotation, index) => {
                const text = decodeDisplayText(
                    annotation && annotation.correctValue
                        ? annotation.correctValue
                        : (annotation && annotation.annotationText ? annotation.annotationText : "")
                ).trim();

                return text
                    ? {
                        id: `fill-gap-word-${index}`,
                        text,
                        annotationId: annotation.id || ""
                    }
                    : null;
            })
            .filter(Boolean);

        return annotationWords.length ? annotationWords : extractFillGapWordBank(sourceText);
    }

    function stripFillGapWordBankIntro(value) {
        const text = String(value || "");
        const firstBlock = text.split(/\n\s*\n/)[0] || "";
        if (!/correct\s+word\s*:/i.test(firstBlock)) {
            return text;
        }

        return text.replace(/^[\s\S]*?\n\s*\n/, "");
    }

    function assignFillGapWord(state, wordId, blankId) {
        if (namespace.assignFillGapWord(state, state.wordsById[wordId], blankId, false)) {
            state.dragWordId = "";
        }
    }

    function createTextRenderer() {
        return {
            createState(payload) {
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
                    selectedWordId: "",
                    dragWordId: ""
                };
            },
            render(runtime) {
                if (runtime.state.mode === "highlight") {
                    renderHighlightText(runtime);
                    return;
                }
                renderFillGapsText(runtime);
            },
            onPrimaryAction(runtime) {
                const state = runtime.state;
                if (state.mode === "highlight") {
                    if (!namespace.canSubmitHighlight(state)) {
                        return;
                    }

                    const result = namespace.buildHighlightResult(state);
                    runtime.finish(result.response, result.extra);
                    return;
                }

                const blanks = namespace.buildFillGapAnswers(state);

                runtime.finish(
                    { blanks, variant: "fill-in-the-gaps" },
                    { isCorrect: namespace.gradeResponses(blanks) }
                );
            }
        };
    }

    function updateFillGapControls(runtime) {
        const state = runtime.state;
        const filledCount = state.annotations.filter((annotation) => normalizeFreeText(state.values[annotation.id] || "")).length;
        runtime.setStatus(`Filled ${filledCount} of ${state.annotations.length} blanks`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Submit",
            disabled: filledCount !== state.annotations.length
        });
    }

    function renderFillGapsText(runtime) {
        const state = runtime.state;
        if (!state.annotations.length || !state.sourceText) {
            renderEmptyState(runtime, "This assessment is empty.", "Add text and at least one blank annotation in Immerse to make it playable in VRodos.");
            return;
        }

        const segments = buildTextSegments(state.sourceText, state.annotations);
        const wordsById = Object.fromEntries((state.wordBank || []).map((word) => [word.id, word]));
        state.wordsById = wordsById;
        const assignedWordIds = new Set(Object.values(state.assignmentsByBlank || {}));
        const availableWords = (state.wordBank || []).filter((word) => !assignedWordIds.has(word.id));
        let textSegmentIndex = 0;

        runtime.body.innerHTML = assessmentShell("fill-gaps", [
            renderInfoCallout("Drag each word into a blank. You can also tap a word and then tap a blank."),
            '<div style="padding:14px;border-radius:18px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);box-shadow:0 1px 3px rgba(0,0,0,0.02);">',
            '<div style="font-size:12px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#94a3b8;margin-bottom:10px;">Word Bank</div>',
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">',
            availableWords.length
                ? availableWords.map((word) => {
                    const isSelected = state.selectedWordId === word.id;
                    return `<button type="button" draggable="true" data-fill-gap-word-id="${escapeHtml(word.id)}" style="border-radius:999px;padding:8px 12px;border:1px solid ${isSelected ? "rgba(59,130,246,0.8)" : "rgba(226,232,240,0.9)"};background:${isSelected ? "rgba(59,130,246,0.08)" : "#ffffff"};box-shadow:0 2px 5px rgba(15,23,42,0.04);cursor:grab;font-size:13px;font-weight:700;color:${isSelected ? "#1d4ed8" : "#334155"};transition:all 0.15s ease;">${escapeHtml(word.text)}</button>`;
                }).join("")
                : '<div style="font-size:14px;color:#10b981;font-weight:700;display:flex;align-items:center;gap:6px;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"></path></svg> All words are placed.</div>',
            "</div>",
            "</div>",
            '<div style="padding:18px;border-radius:20px;background:#ffffff;border:1px solid rgba(226,232,240,0.95);font-family:\'Outfit\', -apple-system, sans-serif;font-size:16px;line-height:1.85;color:#1e293b;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 4px 20px rgba(15,23,42,0.02);">',
            segments.map((segment) => {
                if (segment.type !== "blank") {
                    const displayText = textSegmentIndex === 0 ? stripFillGapWordBankIntro(segment.text) : segment.text;
                    textSegmentIndex += 1;
                    return formatFillGapTextSegment(displayText);
                }

                const assignedWordId = state.assignmentsByBlank[segment.id] || "";
                const assignedWord = assignedWordId ? wordsById[assignedWordId] : null;
                return [
                    `<span role="button" tabindex="0" data-fill-gap-blank-id="${escapeHtml(segment.id)}" style="display:inline-flex;align-items:center;justify-content:center;${assignedWord ? "min-width:12ch;" : "width:12ch;"}max-width:calc(100% - 8px);min-height:2em;margin:0 3px;padding:1px 8px;border-radius:10px;border:2px ${assignedWord ? "solid" : "dashed"} ${assignedWord ? "rgba(16,185,129,0.8)" : "rgba(203,213,225,1)"};background:${assignedWord ? "rgba(16,185,129,0.06)" : "#f1f5f9"};font:inherit;color:${assignedWord ? "#065f46" : "#64748b"};vertical-align:middle;cursor:pointer;box-sizing:border-box;transition:all 0.2s ease;box-shadow:${assignedWord ? "inset 0 2px 4px rgba(0,0,0,0.02)" : "none"};">`,
                    assignedWord ? `<span style="display:block;min-width:0;white-space:normal;text-align:center;line-height:1.2;font-weight:700;">${escapeHtml(assignedWord.text)}</span><button type="button" data-clear-blank-id="${escapeHtml(segment.id)}" aria-label="Clear answer" title="Clear answer" style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;margin-left:8px;flex:0 0 auto;border:0;border-radius:999px;background:rgba(244,63,94,0.1);color:#e11d48;cursor:pointer;transition:background 0.2s ease;"><svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button>` : "",
                    "</span>"
                ].join("");
            }).join(""),
            "</div>",
        ].join(""), "display:grid;grid-template-rows:auto auto auto;align-content:start;gap:12px;overflow-y:auto;");

        runtime.body.querySelectorAll("[data-fill-gap-word-id]").forEach((button) => {
            button.addEventListener("click", () => {
                const wordId = button.getAttribute("data-fill-gap-word-id") || "";
                state.selectedWordId = state.selectedWordId === wordId ? "" : wordId;
                runtime.rerender();
            });

            button.addEventListener("dragstart", (event) => {
                const wordId = button.getAttribute("data-fill-gap-word-id") || "";
                state.dragWordId = wordId;
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", wordId);
                }
            });

            button.addEventListener("dragend", () => {
                state.dragWordId = "";
            });
        });

        runtime.body.querySelectorAll("[data-fill-gap-blank-id]").forEach((slot) => {
            slot.addEventListener("dragover", (event) => {
                event.preventDefault();
            });

            slot.addEventListener("drop", (event) => {
                event.preventDefault();
                const blankId = slot.getAttribute("data-fill-gap-blank-id") || "";
                const wordId = state.dragWordId
                    || (event.dataTransfer ? event.dataTransfer.getData("text/plain") : "")
                    || state.selectedWordId;
                assignFillGapWord(state, wordId, blankId);
                runtime.rerender();
            });

            slot.addEventListener("click", () => {
                const blankId = slot.getAttribute("data-fill-gap-blank-id") || "";
                if (!state.selectedWordId) {
                    return;
                }
                assignFillGapWord(state, state.selectedWordId, blankId);
                runtime.rerender();
            });
        });

        runtime.body.querySelectorAll("[data-clear-blank-id]").forEach((button) => {
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                const blankId = button.getAttribute("data-clear-blank-id") || "";
                const wordId = state.assignmentsByBlank[blankId] || "";
                namespace.clearFillGapAnswer(state, blankId);
                if (state.selectedWordId === wordId) {
                    state.selectedWordId = "";
                }
                runtime.rerender();
            });
        });

        updateFillGapControls(runtime);
    }

    function renderHighlightText(runtime) {
        const state = runtime.state;
        if (!state.verses.length || !state.annotations.length) {
            renderEmptyState(runtime, "This assessment is empty.", "Add text and at least one highlight annotation in Immerse to make it playable in VRodos.");
            return;
        }

        runtime.body.innerHTML = assessmentShell("highlight-text", [
            renderInfoCallout("Select all verses you think are correct, then submit. An empty line separates verses."),
            '<div style="display:grid;gap:16px;">',
            state.verses.map((verse) => {
                const selected = state.selectedIds.has(verse.id);
                return `<button type="button" aria-pressed="${selected}" data-highlight-id="${escapeHtml(verse.id)}" style="display:block;width:100%;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Georgia,serif;font-size:16px;line-height:1.65;color:#0f172a;border-radius:12px;padding:12px 16px;background:${selected ? "#dbeafe" : "#ffffff"};border:2px solid ${selected ? "#3b82f6" : "#cbd5e1"};cursor:pointer;">${escapeHtml(verse.text)}</button>`;
            }).join(""),
            "</div>",
        ].join(""), "display:grid;grid-template-rows:auto auto;align-content:start;gap:12px;overflow-y:auto;");

        runtime.body.querySelectorAll("[data-highlight-id]").forEach((button) => {
            button.addEventListener("click", () => {
                const annotationId = button.getAttribute("data-highlight-id") || "";
                if (state.selectedIds.has(annotationId)) {
                    state.selectedIds.delete(annotationId);
                } else {
                    state.selectedIds.add(annotationId);
                }
                const selected = state.selectedIds.has(annotationId);
                button.setAttribute("aria-pressed", String(selected));
                button.style.background = selected ? "#dbeafe" : "#ffffff";
                button.style.borderColor = selected ? "#3b82f6" : "#cbd5e1";
                updateHighlightControls(runtime);
            });
        });

        updateHighlightControls(runtime);
    }

    function updateHighlightControls(runtime) {
        const state = runtime.state;
        runtime.setStatus(`Selected ${state.selectedIds.size} verses`);
        runtime.configurePrimaryAction({
            visible: true,
            label: "Submit",
            disabled: !namespace.canSubmitHighlight(state)
        });
    }

    const ASSESSMENT_RENDERERS = {
        Question: createQuestionRenderer(),
        ImageQuiz: createQuestionRenderer(),
        Pair: createPairRenderer(),
        Grid: createGridRenderer(),
        Text: createTextRenderer()
    };

    function resolveRenderer(payload) {
        const rendererKey = resolveAssessmentRendererKey(payload);
        return rendererKey ? ASSESSMENT_RENDERERS[rendererKey] || null : null;
    }



    namespace.renderEmptyState = renderEmptyState;
    namespace.resolveRenderer = resolveRenderer;
    namespace.ASSESSMENT_RENDERERS = ASSESSMENT_RENDERERS;
})();
