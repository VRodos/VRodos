(function () {
    "use strict";

    function ensureDomOverlayParent(root) {
        const host = window.VRODOSMasterUI && typeof window.VRODOSMasterUI.ensureOverlayHost === "function"
            ? window.VRODOSMasterUI.ensureOverlayHost()
            : document.body;
        if (host && root && root.parentNode !== host) {
            host.appendChild(root);
        }
        if (host && host.style) {
            host.style.pointerEvents = "auto";
        }
        return host;
    }


    const namespace = window.VRodosImmerseAssessment = window.VRodosImmerseAssessment || {};
    namespace.ensureDomOverlayParent = ensureDomOverlayParent;
    const CEFR_LEVELS = ["A1", "A2", "B1", "B2"];
    const CEFR_ALL_MARKERS = ["ALL", "ALL LEVELS"];
    const ASSESSMENT_RENDERER_KEYS = ["Question", "ImageQuiz", "Pair", "Grid", "Text"];
    const ASSESSMENT_FAMILY_ALIASES = {
        Question: ["question", "questions", "quiz", "multiple choice", "multiplechoice", "true or false", "true/false", "truefalse"],
        ImageQuiz: ["image quiz", "imagequiz", "image question", "imagequestion", "visual quiz", "visualquiz", "picture quiz", "picturequiz"],
        Pair: ["pair", "pairs", "matching", "match", "match pairs", "matchpairs", "drag and drop", "draganddrop", "drag drop", "dragdrop"],
        Grid: ["grid", "word search", "wordsearch", "vocabulary bingo", "vocabularybingo", "bingo"],
        Text: ["text", "fill in the gaps", "fillinthegaps", "fill gaps", "fillgaps", "fill in gaps", "fillingaps", "highlight", "highlight text", "highlighttext"]
    };
    const UNSUPPORTED_ASSESSMENT_ALIASES = ["prompt", "prompts"];

    function decodeDisplayText(value) {
        let text = typeof value === "string" ? value : "";
        if (!text) {
            return "";
        }

        if (/%[0-9a-fA-F]{2}/.test(text)) {
            try {
                text = decodeURIComponent(text);
            } catch (error) {
                // Keep original text if URL decoding fails.
            }
        }

        for (let i = 0; i < 3 && /(?:\\\\u|\\u|u)[0-9a-fA-F]{4}/.test(text); i += 1) {
            const decoded = text.replace(/(?:\\\\u|\\u|u)([0-9a-fA-F]{4})/g, (_, hex) =>
                String.fromCharCode(parseInt(hex, 16))
            );

            if (!decoded || decoded === text) {
                break;
            }

            text = decoded;
        }

        return text;
    }

    function normalizeAssessmentLineBreaks(value) {
        return String(value || "")
            .replace(/\r\n?/g, "\n")
            // Restore identifiable imported list separators one character for
            // one character so existing answer offsets remain valid.
            .replace(/(^|[\s.!?;:])n(?=\s*(?:[•*]t|\d+[.)]t)(?:\p{Lu}\p{Ll}|_))/gu, "$1\n")
            .replace(/(^|\n)(\s*(?:[•*]|\d+[.)]))t(?=\p{Lu}\p{Ll}|_)/gu, "$1$2\t")
            .replace(/([.!?;:])nn(?=\S)/g, "$1\n\n")
            .replace(/(:)n(?=\S)/g, "$1\n")
            .replace(/([.!?;:])n(?=\s*[Α-ΩΆΈΉΊΌΎΏ])/g, "$1\n")
            .replace(/([.!?;:])n(?=\s*(?:\d+\.|[A-ZΑ-ΩΆΈΉΊΌΎΏ]))/g, "$1\n")
            .replace(/([^A-Za-z])nn(?=\S)/g, "$1\n\n")
            .replace(/ntn(?=[Α-ΩΆΈΉΊΌΎΏ])/g, "\n\n")
            .replace(/([^\s])nn(?=[Α-ΩΆΈΉΊΌΎΏ])/g, "$1\n\n")
            .replace(/([^\s])n(?=\d+\.)/g, "$1\n");
    }

    function normalizeLevelToken(value) {
        if (value && typeof value === "object") {
            return "";
        }

        return decodeDisplayText(String(value || "")).trim().toUpperCase();
    }

    function isAllLevel(value) {
        return CEFR_ALL_MARKERS.includes(normalizeLevelToken(value));
    }

    function normalizeLevel(value) {
        const normalized = normalizeLevelToken(value);
        return CEFR_LEVELS.includes(normalized) ? normalized : "";
    }

    function normalizeLevels(values) {
        if (!Array.isArray(values)) {
            return [];
        }

        if (values.some((value) => isAllLevel(value))) {
            return CEFR_LEVELS.slice();
        }

        return Array.from(new Set(values.map((value) => normalizeLevel(value)).filter(Boolean)));
    }

    function decodeBase64Json(value, fallback) {
        if (!value) {
            return fallback;
        }

        try {
            const binary = window.atob(value);
            const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
            const json = new TextDecoder("utf-8").decode(bytes);
            const parsed = JSON.parse(json);
            return parsed ?? fallback;
        } catch (error) {
            console.warn("Could not decode assessment payload.", error);
            return fallback;
        }
    }

    function escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }


    function normalizeComparableText(value) {
        return decodeDisplayText(value)
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    function compactComparableText(value) {
        return normalizeComparableText(value).replace(/[^a-z0-9]+/g, "");
    }

    function normalizeWordSearchText(value) {
        return decodeDisplayText(value)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");
    }

    function normalizeFreeText(value) {
        return decodeDisplayText(value)
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    function isPlaceholderText(value) {
        return !normalizeFreeText(String(value || "").replace(/_+/g, ""));
    }

    function toArray(value) {
        return Array.isArray(value) ? value : [];
    }

    function uniqueId(prefix, index) {
        return `${prefix}-${index + 1}`;
    }

    function shuffleArray(values) {
        const copy = values.slice();
        for (let index = copy.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            const temp = copy[index];
            copy[index] = copy[swapIndex];
            copy[swapIndex] = temp;
        }
        return copy;
    }

    function shuffleFillGapWordBank(words) {
        const shuffled = shuffleArray(words);
        if (shuffled.every((word, index) => word.text === words[index].text)) {
            const differentIndex = shuffled.findIndex((word) => word.text !== shuffled[0].text);
            if (differentIndex > 0) {
                [shuffled[0], shuffled[differentIndex]] = [shuffled[differentIndex], shuffled[0]];
            }
        }
        return shuffled;
    }

    function arrayEquals(left, right) {
        if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
            return false;
        }

        for (let index = 0; index < left.length; index += 1) {
            if (left[index] !== right[index]) {
                return false;
            }
        }

        return true;
    }

    function getDecodedField(object, keys) {
        if (!object || typeof object !== "object") {
            return "";
        }

        for (const key of keys) {
            const value = object[key];
            if (value === undefined || value === null) {
                continue;
            }

            const text = decodeDisplayText(String(value)).trim();
            if (text) {
                return text;
            }
        }

        return "";
    }

    function assessmentFamilyFromValue(value) {
        const raw = decodeDisplayText(value).trim();
        if (!raw) {
            return "";
        }

        if (ASSESSMENT_RENDERER_KEYS.includes(raw)) {
            return raw;
        }

        const comparable = normalizeComparableText(raw);
        const compact = compactComparableText(raw);
        for (const rendererKey of ASSESSMENT_RENDERER_KEYS) {
            const aliases = ASSESSMENT_FAMILY_ALIASES[rendererKey] || [];
            if (aliases.includes(comparable) || aliases.includes(compact)) {
                return rendererKey;
            }
        }

        return "";
    }

    function isExplicitUnsupportedAssessmentFamily(value) {
        const comparable = normalizeComparableText(value);
        const compact = compactComparableText(value);
        return UNSUPPORTED_ASSESSMENT_ALIASES.includes(comparable) || UNSUPPORTED_ASSESSMENT_ALIASES.includes(compact);
    }

    function isSupportedPayloadFlag(value) {
        return value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true";
    }

    function inferAssessmentArrayRendererKey(items) {
        const entries = toArray(items).filter((item) => item !== null && item !== undefined);
        if (!entries.length) {
            return "";
        }

        const objects = entries.filter((item) => item && typeof item === "object");
        if (!objects.length) {
            return "Grid";
        }

        if (objects.some((item) => item.source !== undefined || item.target !== undefined || item.left !== undefined || item.right !== undefined)) {
            return "Pair";
        }

        if (objects.some((item) =>
            item.question !== undefined ||
            item.prompt !== undefined ||
            item.answers !== undefined ||
            item.options !== undefined ||
            item.imageUrl !== undefined ||
            item.image_url !== undefined ||
            item.image !== undefined
        )) {
            return objects.some((item) => item.imageUrl || item.image_url || item.image) ? "ImageQuiz" : "Question";
        }

        if (objects.some((item) => item.start !== undefined && item.end !== undefined)) {
            return "Text";
        }

        if (objects.some((item) => item.text !== undefined || item.word !== undefined || item.hint !== undefined)) {
            return "Grid";
        }

        return "Question";
    }

    function inferAssessmentRendererKeyFromContent(content) {
        if (!content || typeof content !== "object") {
            return "";
        }

        if (Array.isArray(content)) {
            return inferAssessmentArrayRendererKey(content);
        }

        const questions = Array.isArray(content.questions) ? content.questions : [];
        if (questions.length) {
            return questions.some((question) => question && (question.imageUrl || question.image_url || question.image))
                ? "ImageQuiz"
                : "Question";
        }

        if (Array.isArray(content.pairs) && content.pairs.length) {
            return "Pair";
        }

        if (Array.isArray(content.words) && content.words.length) {
            return "Grid";
        }

        if (Array.isArray(content.items) && content.items.length) {
            return inferAssessmentArrayRendererKey(content.items);
        }

        if (content.text || (Array.isArray(content.annotations) && content.annotations.length)) {
            return "Text";
        }

        if (content.question || content.prompt || Array.isArray(content.answers) || Array.isArray(content.options)) {
            return content.imageUrl || content.image_url || content.image ? "ImageQuiz" : "Question";
        }

        return "";
    }

    function resolveAssessmentRendererKey(payload, options) {
        const cfg = options || {};
        if (!payload || (!cfg.ignoreSupported && !isSupportedPayloadFlag(payload.supported))) {
            return "";
        }

        const explicitValues = [
            payload.group,
            payload.type,
            payload.assessment_group,
            payload.assessment_type
        ];
        const declaredValues = explicitValues.filter((item) => decodeDisplayText(item).trim());

        for (const value of explicitValues) {
            const rendererKey = assessmentFamilyFromValue(value);
            if (rendererKey) {
                return rendererKey;
            }
        }

        const contentRendererKey = inferAssessmentRendererKeyFromContent(payload.content);
        const isPureUnsupportedFamily = declaredValues.length > 0 &&
            declaredValues.every((item) => isExplicitUnsupportedAssessmentFamily(item));
        if (contentRendererKey && !isPureUnsupportedFamily) {
            return contentRendererKey;
        }

        return "";
    }

    function contentWithMappedItems(content, fieldName, normalizedFrom) {
        if (Array.isArray(content)) {
            return {
                content: { [fieldName]: content },
                normalizedFrom: "array:" + fieldName
            };
        }

        if (content && typeof content === "object" && Array.isArray(content[fieldName])) {
            return {
                content,
                normalizedFrom: normalizedFrom || ""
            };
        }

        if (content && typeof content === "object" && Array.isArray(content.items)) {
            return {
                content: Object.assign({}, content, { [fieldName]: content.items }),
                normalizedFrom: "items:" + fieldName
            };
        }

        return {
            content,
            normalizedFrom: normalizedFrom || ""
        };
    }

    function normalizeAssessmentPayloadForRenderer(payload, rendererKey) {
        const key = rendererKey || resolveAssessmentRendererKey(payload, { ignoreSupported: true });
        if (!payload || !key || !payload.content || typeof payload.content !== "object") {
            return payload;
        }

        const content = payload.content;
        let normalized = { content, normalizedFrom: "" };

        if (key === "Question" || key === "ImageQuiz") {
            normalized = contentWithMappedItems(content, "questions");
            if (normalized.content === content && !Array.isArray(content.questions) && (
                content.question ||
                content.prompt ||
                Array.isArray(content.answers) ||
                Array.isArray(content.options) ||
                content.imageUrl ||
                content.image_url ||
                content.image
            )) {
                normalized = {
                    content: Object.assign({}, content, { questions: [content] }),
                    normalizedFrom: "object:questions"
                };
            }
        } else if (key === "Pair") {
            normalized = contentWithMappedItems(content, "pairs");
        } else if (key === "Grid") {
            normalized = contentWithMappedItems(content, "words");
        } else if (key === "Text") {
            normalized = contentWithMappedItems(content, "annotations");
        }

        if (normalized.content === content) {
            return payload;
        }

        return Object.assign({}, payload, {
            content: normalized.content,
            assessmentContentNormalizedFrom: normalized.normalizedFrom,
            vrContentNormalizedFrom: normalized.normalizedFrom
        });
    }

    function getAnswerTexts(question) {
        if (!question || typeof question !== "object") {
            return [];
        }

        if (Array.isArray(question.answers)) {
            return question.answers.map((item) => decodeDisplayText(item && typeof item === "object" ? getDecodedField(item, ["text", "label", "value", "answer"]) : item));
        }

        if (Array.isArray(question.options)) {
            return question.options.map((item) => decodeDisplayText(item && typeof item === "object" ? getDecodedField(item, ["text", "label", "value", "answer"]) : item));
        }

        return [];
    }

    function getCorrectIndex(question) {
        const correctIndex = Number(question && question.correctIndex);
        if (Number.isInteger(correctIndex) && correctIndex >= 0) {
            return correctIndex;
        }

        const answers = question && Array.isArray(question.answers) ? question.answers : [];
        const optionItems = answers.length ? answers : (question && Array.isArray(question.options) ? question.options : []);
        const matchedIndex = optionItems.findIndex((item) => item && typeof item === "object" && (
            item.correct === true ||
            item.isCorrect === true ||
            item.is_correct === true
        ));
        return matchedIndex >= 0 ? matchedIndex : null;
    }

    function normalizeQuestionItems(payload) {
        return toArray(payload && payload.content && payload.content.questions)
            .map((question, index) => ({
                id: question && question.id ? String(question.id) : uniqueId("question", index),
                prompt: getDecodedField(question, ["question", "prompt", "title", "text"]),
                answers: getAnswerTexts(question),
                correctIndex: getCorrectIndex(question),
                imageUrl: question && (question.imageUrl || question.image_url || question.image)
                    ? String(question.imageUrl || question.image_url || question.image)
                    : ""
            }))
            .filter((question) => question.prompt || question.answers.length || question.imageUrl);
    }

    function normalizePairEntries(payload) {
        return toArray(payload && payload.content && payload.content.pairs)
            .map((pair, index) => ({
                id: pair && pair.id ? String(pair.id) : uniqueId("pair", index),
                source: getDecodedField(pair, ["source", "left", "prompt", "question"]),
                target: getDecodedField(pair, ["target", "right", "answer", "match"])
            }))
            .filter((pair) => pair.source || pair.target);
    }

    function isVocabularyBingo(payload) {
        return normalizeComparableText(payload && payload.type) === "vocabulary bingo";
    }
    namespace.isVocabularyBingo = isVocabularyBingo;

    namespace.imageQuizAnswerColumns = (answers) => answers.length >= 4 && answers.every((answer) => answer.length <= 20) ? 2 : 1;

    function normalizeGridEntries(payload) {
        const isBingo = isVocabularyBingo(payload);
        return toArray(payload && payload.content && payload.content.words)
            .map((word, index) => {
                const isStringWord = typeof word === "string";
                const text = isStringWord ? decodeDisplayText(word) : getDecodedField(word, ["text", "word", "label", "value"]);
                const hint = isStringWord ? "" : getDecodedField(word, ["hint", "clue", "description"]);
                return {
                    id: word && word.id ? String(word.id) : uniqueId("word", index),
                    text,
                    hint,
                    isCorrect: word?.isCorrect === true,
                    normalized: normalizeWordSearchText(text)
                };
            })
            .filter((word) => word.text && (isBingo || word.normalized));
    }

    function annotationTypeMatches(annotationType, requestedType) {
        const type = normalizeComparableText(annotationType);
        if (requestedType === "highlight") {
            return type === "highlight" || type === "highlight text" || type === "highlighttext";
        }
        if (requestedType === "blank") {
            return !type || type === "blank" || type === "gap" || type === "fill gap" || type === "fillgap" || type === "missing word" || type === "missingword";
        }
        return type === requestedType;
    }

    function normalizeTextAnnotations(text, annotations, type) {
        const textLength = String(text || "").length;
        const ordered = toArray(annotations)
            .map((annotation, index) => {
                const start = Number(annotation && annotation.start);
                const end = Number(annotation && annotation.end);
                const annotationText = decodeDisplayText(annotation && annotation.text ? annotation.text : "");
                const correctValue = decodeDisplayText(
                    annotation && annotation.correctValue
                        ? annotation.correctValue
                        : (annotation && annotation.value ? annotation.value : annotationText)
                );

                return {
                    id: annotation && annotation.id ? String(annotation.id) : uniqueId(type || "annotation", index),
                    start,
                    end,
                    type: annotation && annotation.type ? String(annotation.type) : "",
                    correctValue,
                    annotationText
                };
            })
            .filter((annotation) =>
                annotationTypeMatches(annotation.type, type)
                && Number.isFinite(annotation.start)
                && Number.isFinite(annotation.end)
                && annotation.start >= 0
                && annotation.end > annotation.start
                && annotation.end <= textLength
            )
            .sort((left, right) => left.start - right.start || left.end - right.end);

        const normalized = [];
        let cursor = -1;
        ordered.forEach((annotation) => {
            if (annotation.start < cursor) {
                return;
            }
            normalized.push(Object.assign({}, annotation, {
                correctValue: annotation.correctValue || String(text || "").slice(annotation.start, annotation.end)
            }));
            cursor = annotation.end;
        });

        return normalized;
    }

    function buildAssessmentResult(payload, response, extra) {
        return Object.assign({
            completedAt: new Date().toISOString(),
            title: payload && payload.title ? payload.title : "",
            type: payload && payload.type ? payload.type : "",
            group: payload && payload.group ? payload.group : "",
            levels: Array.isArray(payload && payload.levels) ? payload.levels.slice() : [],
            completionState: "completed",
            response: response || {}
        }, extra || {});
    }

    function summarizeAssessmentResult(result) {
        const response = result && result.response || {};
        const entries = response.answers || response.placements || response.matches ||
            response.prompts || response.words || response.selections || response.blanks || [];
        const summary = { correct: 0, incorrect: 0, ungraded: 0 };
        entries.forEach((entry) => {
            const grade = Object.prototype.hasOwnProperty.call(entry, "isCorrect") ? entry.isCorrect :
                (Object.prototype.hasOwnProperty.call(entry, "found") ? entry.found : entry.wasMarked);
            if (grade === true) summary.correct += 1;
            else if (grade === false) summary.incorrect += 1;
            else summary.ungraded += 1;
        });
        return summary;
    }
    namespace.summarizeAssessmentResult = summarizeAssessmentResult;


    // Shared response semantics; completion gating stays in each renderer.
    function buildQuestionAnswers(state) {
        return state.items.map((question, index) => {
            const responseIndex = Number.isInteger(state.selectedByIndex[index]) ? state.selectedByIndex[index] : null;
            const correctIndex = question.correctIndex;
            const isCorrect = correctIndex === null || responseIndex === null ? null : responseIndex === correctIndex;
            return {
                questionId: question.id,
                questionIndex: index,
                prompt: question.prompt,
                options: question.answers.slice(),
                selectedIndex: responseIndex,
                selectedAnswer: responseIndex !== null ? question.answers[responseIndex] || "" : "",
                correctIndex,
                correctAnswer: correctIndex !== null ? question.answers[correctIndex] || "" : "",
                isCorrect
            };
        });
    }
    namespace.buildQuestionAnswers = buildQuestionAnswers;

    function buildPairPlacements(state) {
        return state.entries.map((entry) => {
            const sourceId = state.assignmentsByTarget[entry.id] || "";
            const sourceEntry = state.entriesById[sourceId];
            return {
                targetId: entry.id,
                target: entry.target,
                selectedSourceId: sourceId,
                selectedSource: sourceEntry ? sourceEntry.source : "",
                expectedSourceId: entry.id,
                expectedSource: entry.source,
                isCorrect: sourceId === entry.id
            };
        });
    }
    namespace.buildPairPlacements = buildPairPlacements;

    function buildPairMatches(state) {
        return state.entries.map((entry) => {
            const selectedTargetId = state.matchesBySource[entry.id] || "";
            const selectedTarget = state.entriesById[selectedTargetId];
            return {
                sourceId: entry.id,
                source: entry.source,
                expectedTargetId: entry.id,
                expectedTarget: entry.target,
                selectedTargetId,
                selectedTarget: selectedTarget ? selectedTarget.target : "",
                isCorrect: selectedTargetId === entry.id
            };
        });
    }
    namespace.buildPairMatches = buildPairMatches;

    function createBingoState(entries) {
        return {
            mode: "bingo",
            entries,
            entriesById: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
            boardOrder: shuffleArray(entries.map((entry) => entry.id)),
            selectedIds: new Set(),
            feedback: ""
        };
    }

    function getBingoProgress(state) {
        const required = state.entries.filter((entry) => entry.isCorrect);
        const correct = required.filter((entry) => state.selectedIds.has(entry.id)).length;
        const incorrect = state.selectedIds.size - correct;
        return {
            correct,
            incorrect,
            total: required.length,
            complete: required.length > 0 && correct === required.length,
            percentage: required.length ? Math.round(100 * correct / required.length) : 0,
            score: state.selectedIds.size ? Math.round(100 * correct / state.selectedIds.size) : 0
        };
    }

    function selectBingoWord(state, entryId) {
        const entry = state.entriesById[entryId];
        if (!entry || state.selectedIds.has(entryId) || getBingoProgress(state).complete) {
            return;
        }
        state.selectedIds.add(entryId);
        state.feedback = entry.isCorrect ? "" : "That word is not a correct answer. Keep looking.";
    }

    function buildBingoResult(state) {
        const progress = getBingoProgress(state);
        const selections = state.entries
            .filter((entry) => entry.isCorrect || state.selectedIds.has(entry.id))
            .map((entry) => ({
                wordId: entry.id,
                text: entry.text,
                selected: state.selectedIds.has(entry.id),
                expectedSelected: entry.isCorrect,
                isCorrect: entry.isCorrect && state.selectedIds.has(entry.id)
            }));
        return {
            response: { selections, variant: "vocabulary-bingo" },
            extra: { isCorrect: progress.complete && progress.incorrect === 0, score: progress.score }
        };
    }
    namespace.createBingoState = createBingoState;
    namespace.getBingoColumnCount = (state) => Math.min(3, Math.ceil(Math.sqrt(state.boardOrder.length)));
    namespace.getBingoProgress = getBingoProgress;
    namespace.selectBingoWord = selectBingoWord;
    namespace.buildBingoResult = buildBingoResult;

    function buildWordSearchAnswers(state) {
        return state.puzzle.entries.map((entry) => ({
            wordId: entry.id,
            word: entry.text,
            hint: entry.hint,
            found: state.foundIds.has(entry.id)
        }));
    }
    namespace.buildWordSearchAnswers = buildWordSearchAnswers;

    function createHighlightState(sourceText, annotations) {
        const highlights = normalizeTextAnnotations(sourceText, annotations, "highlight");
        const verses = [];
        let cursor = 0;
        function addVerse(end) {
            const raw = sourceText.slice(cursor, end);
            const start = cursor + raw.length - raw.trimStart().length;
            const trimmedEnd = end - (raw.length - raw.trimEnd().length);
            if (start < trimmedEnd) {
                verses.push({
                    id: "verse-" + start,
                    start,
                    end: trimmedEnd,
                    text: sourceText.slice(start, trimmedEnd),
                    expectedSelected: highlights.some((annotation) => annotation.start < trimmedEnd && annotation.end > start)
                });
            }
        }
        // A verse may contain line breaks; only an empty line ends it.
        for (const separator of sourceText.matchAll(/\r?\n(?:[^\S\r\n]*\r?\n)+/g)) {
            addVerse(separator.index);
            cursor = separator.index + separator[0].length;
        }
        addVerse(sourceText.length);
        return { mode: "highlight", sourceText, annotations: highlights, verses, selectedIds: new Set() };
    }

    function canSubmitHighlight(state) {
        return state.selectedIds.size > 0 && state.verses.some((verse) => verse.expectedSelected);
    }

    function buildHighlightSelections(state) {
        return state.verses.map((verse) => {
            const selected = state.selectedIds.has(verse.id);
            return {
                annotationId: verse.id,
                text: verse.text,
                selected,
                expectedSelected: verse.expectedSelected,
                // Untouched distractors do not earn points in result summaries.
                isCorrect: selected || verse.expectedSelected ? selected === verse.expectedSelected : null
            };
        });
    }
    function buildHighlightResult(state) {
        const selections = buildHighlightSelections(state);
        const required = state.verses.filter((verse) => verse.expectedSelected).length;
        const correct = selections.filter((entry) => entry.selected && entry.expectedSelected).length;
        const wrong = selections.filter((entry) => entry.selected && !entry.expectedSelected).length;
        return {
            response: { selections, variant: "highlight" },
            extra: {
                isCorrect: required > 0 && correct === required && wrong === 0,
                score: required ? Math.round(100 * Math.max(0, correct - wrong) / required) : 0
            }
        };
    }
    namespace.createHighlightState = createHighlightState;
    namespace.canSubmitHighlight = canSubmitHighlight;
    namespace.buildHighlightResult = buildHighlightResult;
    namespace.buildHighlightSelections = buildHighlightSelections;

    function clearFillGapAnswer(state, blankId) {
        delete state.assignmentsByBlank[blankId];
        state.values[blankId] = "";
    }

    function assignFillGapWord(state, word, blankId, clearDisplacedValues) {
        if (!word || !blankId) {
            return false;
        }

        Object.keys(state.assignmentsByBlank).forEach((existingBlankId) => {
            if (existingBlankId === blankId || state.assignmentsByBlank[existingBlankId] === word.id) {
                delete state.assignmentsByBlank[existingBlankId];
                if (clearDisplacedValues) {
                    state.values[existingBlankId] = "";
                }
            }
        });
        state.assignmentsByBlank[blankId] = word.id;
        state.values[blankId] = word.text;
        state.selectedWordId = "";
        return true;
    }

    function buildFillGapAnswers(state) {
        return state.annotations.map((annotation, index) => {
            const enteredValue = state.values[annotation.id] || "";
            const wordBankAnswer = state.wordBank && state.wordBank[index] ? state.wordBank[index].text : "";
            const expectedValue = isPlaceholderText(annotation.correctValue)
                ? (wordBankAnswer || annotation.text)
                : annotation.correctValue;
            const isCorrect = normalizeFreeText(enteredValue) === normalizeFreeText(expectedValue);
            return {
                annotationId: annotation.id,
                expectedValue,
                enteredValue,
                isCorrect
            };
        });
    }
    namespace.clearFillGapAnswer = clearFillGapAnswer;
    namespace.assignFillGapWord = assignFillGapWord;
    namespace.buildFillGapAnswers = buildFillGapAnswers;

    namespace.gradeResponses = function (responses, key = "isCorrect", ignoreUngraded = false) {
        const graded = ignoreUngraded ? responses.filter((response) => response[key] !== null) : responses;
        return ignoreUngraded && !graded.length ? null : graded.every((response) => response[key] === true);
    };

    namespace.CEFR_LEVELS = CEFR_LEVELS;
    namespace.decodeDisplayText = decodeDisplayText;
    namespace.normalizeAssessmentLineBreaks = normalizeAssessmentLineBreaks;
    namespace.normalizeLevel = normalizeLevel;
    namespace.isAllLevel = isAllLevel;
    namespace.normalizeLevels = normalizeLevels;
    namespace.decodeBase64Json = decodeBase64Json;
    namespace.escapeHtml = escapeHtml;
    namespace.normalizeComparableText = normalizeComparableText;
    namespace.compactComparableText = compactComparableText;
    namespace.normalizeWordSearchText = normalizeWordSearchText;
    namespace.normalizeFreeText = normalizeFreeText;
    namespace.isPlaceholderText = isPlaceholderText;
    namespace.toArray = toArray;
    namespace.uniqueId = uniqueId;
    namespace.shuffleArray = shuffleArray;
    namespace.shuffleFillGapWordBank = shuffleFillGapWordBank;
    namespace.arrayEquals = arrayEquals;
    namespace.normalizeQuestionItems = normalizeQuestionItems;
    namespace.normalizePairEntries = normalizePairEntries;
    namespace.normalizeGridEntries = normalizeGridEntries;
    namespace.normalizeTextAnnotations = normalizeTextAnnotations;
    namespace.resolveAssessmentRendererKey = resolveAssessmentRendererKey;
    namespace.normalizeAssessmentPayloadForRenderer = normalizeAssessmentPayloadForRenderer;
    namespace.inferAssessmentRendererKeyFromContent = inferAssessmentRendererKeyFromContent;
    namespace.buildAssessmentResult = buildAssessmentResult;
})();
