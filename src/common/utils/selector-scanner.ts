import {
    ACTION_PSEUDO_MARKERS,
    BACKSLASH,
    BRACKET,
    COLON,
    CONTAINS_PSEUDO_NAMES,
    DOUBLE_QUOTE,
    EQUAL_SIGN,
    POSSIBLE_MARKS_BEFORE_REGEXP,
    QuoteMark,
    SINGLE_QUOTE,
    SLASH,
    XPATH_PSEUDO_CLASS_MARKER,
} from '../constants';

import { isWhiteSpaceChar } from './strings';

/**
 * State of the selector scanner.
 */
type SelectorScannerState = {
    /**
     * Names of pseudo-classes whose arguments are currently open;
     * plain parentheses are stored as empty strings.
     */
    pseudoStack: string[];

    /**
     * Character of the currently open quoted string, if any.
     */
    quote: QuoteMark | undefined;

    /**
     * Flag for a regexp literal being scanned.
     */
    inRegexp: boolean;

    /**
     * Flag for a character class inside a regexp literal.
     */
    inRegexpCharClass: boolean;

    /**
     * Character preceding the current one.
     */
    prevChar: string | undefined;

    /**
     * Last non-whitespace character preceding the current one.
     */
    prevNonWhitespaceChar: string | undefined;

    /**
     * Pseudo-class name waiting for its opening parenthesis.
     */
    pendingPseudo: string | undefined;

    /**
     * Flag for an `:xpath()` argument scanned with the previous rules,
     * needed to keep malformed arguments loading.
     */
    usedLegacyXPathRules: boolean;
};

/**
 * Result of a selector scan.
 */
export type SelectorScanResult = {
    /**
     * True if an `:xpath()` argument was scanned with the previous rules.
     */
    usedLegacyXPathRules: boolean;
};

/**
 * Result of an `:xpath()` argument scan.
 */
type XPathArgumentScanResult = {
    /**
     * Index of the closing parenthesis, or -1 if it is not found.
     */
    endIndex: number;

    /**
     * True if the argument was scanned with the previous rules.
     */
    usedLegacyRules: boolean;
};

/**
 * Handlers for structural marks found by the selector scanner.
 */
export type SelectorScanHandlers = {
    /**
     * Called for a top-level colon (outside pseudo-class arguments).
     * Return the index to continue scanning from, or nothing to continue normally.
     */
    onTopLevelColon?: (index: number) => number | void;

    /**
     * Called for `{` marks outside quoted strings and regexp literals.
     */
    onStyleBlockStart?: (index: number) => void;

    /**
     * Flag for stopping the scan after the first `{` mark.
     */
    stopAfterFirstStyleBlockStart?: boolean;
};

/**
 * Creates initial state of the selector scanner.
 *
 * @returns Initial scanner state.
 */
const createSelectorScannerState = (): SelectorScannerState => {
    return {
        pseudoStack: [],
        quote: undefined,
        inRegexp: false,
        inRegexpCharClass: false,
        prevChar: undefined,
        prevNonWhitespaceChar: undefined,
        pendingPseudo: undefined,
        usedLegacyXPathRules: false,
    };
};

/**
 * Saves a processed character as the previous one.
 *
 * @param state Scanner state.
 * @param char Processed character.
 */
const setPrevChar = (state: SelectorScannerState, char: string | undefined): void => {
    state.prevChar = char;
    if (char && !isWhiteSpaceChar(char)) {
        state.prevNonWhitespaceChar = char;
    }
};

/**
 * Checks whether a pseudo-class name stack contains `:xpath()`.
 *
 * @param pseudoStack Names of pseudo-classes whose arguments are open.
 *
 * @returns True if the stack contains `:xpath()`.
 */
export const isInsideXPathPseudoStack = (pseudoStack: readonly string[]): boolean => {
    return pseudoStack.includes(XPATH_PSEUDO_CLASS_MARKER);
};

/**
 * Finds the closing parenthesis of an `:xpath()` argument.
 *
 * XPath 1.0 literals have no escape sequences: only the matching quotation
 * mark closes a literal. A reverse solidus is a plain character inside
 * `:xpath()`, so it does not escape a quotation mark or a parenthesis.
 *
 * The previous rules tracked both quote kinds and tested a single preceding
 * character for an escape. Malformed arguments which loaded before keep
 * loading with them, e.g. `:xpath(//div[@a="x\""])`.
 *
 * @param input Scanned string.
 * @param argumentStart Index of the first argument character.
 * @param useLegacyRules True to apply the previous escape rules.
 *
 * @returns Index of the closing parenthesis, or -1 if the scan ends inside a
 * literal, at a style block, or at the end of the input.
 */
const findXPathArgumentEndByRules = (
    input: string,
    argumentStart: number,
    useLegacyRules: boolean,
): number => {
    let balance = 1;
    let quote: QuoteMark | undefined;

    for (let index = argumentStart; index < input.length; index += 1) {
        const char = input[index] as string;

        if (quote !== undefined) {
            if (useLegacyRules && char === BACKSLASH) {
                index += 1;
                continue;
            }
            if (char === quote) {
                quote = undefined;
            }
            continue;
        }

        if (useLegacyRules && char === BACKSLASH) {
            index += 1;
            continue;
        }

        if (!useLegacyRules && char === BRACKET.CURLY.LEFT) {
            // under the XPath 1.0 rules a style block starts the next rule,
            // so a malformed argument cannot continue into it, e.g. when a
            // parenthesis of a later rule would otherwise close the argument.
            // The previous rules keep their behavior: a `{` can follow an
            // escaped quote and the argument end can come after it.
            return -1;
        }

        if (char === SINGLE_QUOTE || char === DOUBLE_QUOTE) {
            quote = char;
            continue;
        }

        if (char === BRACKET.PARENTHESES.LEFT) {
            balance += 1;
        } else if (char === BRACKET.PARENTHESES.RIGHT) {
            balance -= 1;
            if (balance === 0) {
                return index;
            }
        }
    }

    return -1;
};

/**
 * Finds the style block start which follows an `:xpath()` argument start
 * under the XPath 1.0 literal rules.
 *
 * @param input Scanned string.
 * @param argumentStart Index of the first argument character.
 *
 * @returns Index of the first unquoted `{` or -1 if it is not found.
 */
const findXPathStyleBlockStart = (input: string, argumentStart: number): number => {
    let quote: QuoteMark | undefined;

    for (let index = argumentStart; index < input.length; index += 1) {
        const char = input[index] as string;

        if (quote !== undefined) {
            if (char === quote) {
                quote = undefined;
            }
            continue;
        }

        if (char === SINGLE_QUOTE || char === DOUBLE_QUOTE) {
            quote = char;
            continue;
        }

        if (char === BRACKET.CURLY.LEFT) {
            return index;
        }
    }

    return -1;
};

/**
 * Finds the end of an `:xpath()` argument.
 *
 * The XPath 1.0 literal rules are used first. The previous rules are used when
 * they find an earlier closing parenthesis: that means a malformed literal
 * made the XPath scan cross the argument end, e.g. when a malformed argument
 * is followed by another rule. The previous rules are also used when the
 * XPath scan finds no closing parenthesis, so malformed arguments which
 * loaded before keep loading.
 *
 * The XPath 1.0 scan stops at the style block. A closing parenthesis which the
 * previous rules find after that style block does not belong to the argument,
 * so a parenthesis in a style block or in a later rule cannot complete the
 * argument.
 *
 * @param input Scanned string.
 * @param argumentStart Index of the first argument character.
 *
 * @returns The argument end and the rules used for the scan. The end is -1
 * when neither rule set finds a closing parenthesis inside the rule.
 */
const findXPathArgumentEnd = (input: string, argumentStart: number): XPathArgumentScanResult => {
    const styleBlockStart = findXPathStyleBlockStart(input, argumentStart);
    const previousEnd = findXPathArgumentEndByRules(input, argumentStart, true);
    const xpathEnd = findXPathArgumentEndByRules(input, argumentStart, false);
    const previousEndBeforeStyleBlock = styleBlockStart !== -1
        && previousEnd > styleBlockStart
        ? -1
        : previousEnd;

    if (xpathEnd === -1
        || (previousEndBeforeStyleBlock !== -1 && previousEndBeforeStyleBlock < xpathEnd)) {
        return { endIndex: previousEndBeforeStyleBlock, usedLegacyRules: true };
    }

    return { endIndex: xpathEnd, usedLegacyRules: false };
};

/**
 * Checks whether the scanner is inside a `:contains()`-like argument.
 *
 * @param state Scanner state.
 *
 * @returns True if the scanner is inside a `:contains()`-like argument.
 */
const isInsideContainsArg = (state: SelectorScannerState): boolean => {
    return state.pseudoStack.some((name) => CONTAINS_PSEUDO_NAMES.includes(name));
};

/**
 * Checks whether a quoted string can start at the current scanner position.
 *
 * A quoted string can start only where a string is allowed:
 * - at the beginning of a pseudo-class argument, e.g. `:remove-attr("title")`;
 * - after `=` or `:`, e.g. `[data-x="1"]` or `:matches-css(content: "a)b")`;
 * - after `=` or `:` (possibly followed by whitespace),
 *   e.g. `[data-x = "1"]` or `:upward(div[title = ":remove-attr(x)"])`.
 *
 * Plain text arguments of `:contains()`-like pseudo-classes
 * (e.g. `:contains(the '90s)`) cannot contain quoted strings.
 *
 * @param prevChar Character preceding a quote.
 * @param prevNonWhitespaceChar Last non-whitespace character preceding a quote.
 * @param inContainsArg True if scanning is inside a `:contains()`-like argument.
 *
 * @returns True if a quoted string can start at the current position.
 */
export const canOpenQuote = (
    prevChar: string | undefined,
    prevNonWhitespaceChar: string | undefined,
    inContainsArg = false,
): boolean => {
    if (inContainsArg) {
        return false;
    }
    if (prevChar === BRACKET.PARENTHESES.LEFT
        || prevChar === EQUAL_SIGN
        || prevChar === COLON) {
        return true;
    }
    return isWhiteSpaceChar(prevChar)
        && (prevNonWhitespaceChar === EQUAL_SIGN || prevNonWhitespaceChar === COLON);
};

/**
 * Checks whether a regexp literal can start in the current scanner state.
 *
 * A regexp can start only inside an argument of a pseudo-class which accepts it:
 * at the argument beginning for `:contains()`-like pseudo-classes,
 * after certain marks for other pseudo-classes,
 * and never inside `:xpath()`.
 *
 * @param state Scanner state.
 *
 * @returns True if a regexp literal can start.
 */
const canOpenRegexp = (state: SelectorScannerState): boolean => {
    const pseudoName = state.pseudoStack[state.pseudoStack.length - 1];
    if (!pseudoName) {
        return false;
    }
    if (pseudoName === XPATH_PSEUDO_CLASS_MARKER) {
        return false;
    }
    if (CONTAINS_PSEUDO_NAMES.includes(pseudoName)) {
        return state.prevChar === BRACKET.PARENTHESES.LEFT;
    }
    return POSSIBLE_MARKS_BEFORE_REGEXP.COMMON.includes(state.prevChar as string)
        || isWhiteSpaceChar(state.prevChar);
};

/**
 * Reads a pseudo-class name after a colon.
 *
 * @param input Scanned string.
 * @param colonIndex Index of the colon.
 *
 * @returns Pseudo-class name or an empty string.
 */
const readPseudoClassName = (input: string, colonIndex: number): string => {
    let name = '';
    for (let i = colonIndex + 1; i < input.length; i += 1) {
        const char = input[i] as string;
        if (/[a-zA-Z0-9-]/.test(char)) {
            name += char;
        } else {
            break;
        }
    }
    return name;
};

/**
 * Processes the character at `index` and updates the scanner state.
 *
 * Escaped characters are consumed as a whole (together with the next character),
 * so the returned index can be greater than `index`.
 * Regexp literals and quoted strings are tracked character by character.
 *
 * @param input Scanned string.
 * @param index Index of the character to process.
 * @param state Scanner state.
 *
 * @returns Index of the last consumed character.
 */
const updateSelectorScannerState = (
    input: string,
    index: number,
    state: SelectorScannerState,
): number => {
    const char = input[index];

    if (state.inRegexp) {
        if (char === BACKSLASH) {
            setPrevChar(state, char);
            return index + 1;
        }
        if (char === BRACKET.SQUARE.LEFT) {
            state.inRegexpCharClass = true;
        } else if (char === BRACKET.SQUARE.RIGHT) {
            state.inRegexpCharClass = false;
        } else if (char === SLASH && !state.inRegexpCharClass) {
            state.inRegexp = false;
        }
        setPrevChar(state, char);
        return index;
    }
    if (state.quote) {
        if (char === BACKSLASH) {
            setPrevChar(state, char);
            return index + 1;
        }
        if (char === state.quote) {
            state.quote = undefined;
        }
        setPrevChar(state, char);
        return index;
    }
    if (char === BACKSLASH) {
        setPrevChar(state, char);
        return index + 1;
    }
    if (char === SINGLE_QUOTE || char === DOUBLE_QUOTE) {
        // quoted strings can start only where a string is allowed
        if (canOpenQuote(
            state.prevChar,
            state.prevNonWhitespaceChar,
            isInsideContainsArg(state),
        )) {
            state.quote = char;
        }
        setPrevChar(state, char);
        return index;
    }
    if (char === SLASH && canOpenRegexp(state)) {
        state.inRegexp = true;
        setPrevChar(state, char);
        return index;
    }
    if (char === BRACKET.PARENTHESES.LEFT) {
        // an `:xpath()` argument has its own literal rules, so find its end
        // as a whole and skip the contents
        if (state.pendingPseudo === XPATH_PSEUDO_CLASS_MARKER) {
            const { endIndex, usedLegacyRules } = findXPathArgumentEnd(input, index + 1);
            state.usedLegacyXPathRules = state.usedLegacyXPathRules || usedLegacyRules;
            if (endIndex !== -1) {
                state.pendingPseudo = undefined;
                setPrevChar(state, input[endIndex]);
                return endIndex;
            }
            // neither rule set finds the argument end, e.g. a malformed
            // literal in the last rule, so scan the rest normally to keep a
            // following rule from being lost
        }
        state.pseudoStack.push(state.pendingPseudo ?? '');
        state.pendingPseudo = undefined;
        setPrevChar(state, char);
        return index;
    }
    if (char === BRACKET.PARENTHESES.RIGHT) {
        state.pseudoStack.pop();
        setPrevChar(state, char);
        return index;
    }
    if (char === COLON) {
        const name = readPseudoClassName(input, index);
        if (name && input[index + 1 + name.length] === BRACKET.PARENTHESES.LEFT) {
            state.pendingPseudo = name.toLowerCase();
        }
        setPrevChar(state, char);
        return index;
    }
    setPrevChar(state, char);
    return index;
};

/**
 * Scans a selector-like string and calls handlers for its structural marks.
 *
 * @param input Scanned string.
 * @param handlers Handlers for found marks.
 *
 * @returns The scan result.
 */
export const scanSelector = (
    input: string,
    handlers: SelectorScanHandlers,
): SelectorScanResult => {
    const state = createSelectorScannerState();

    for (let i = 0; i < input.length; i += 1) {
        i = updateSelectorScannerState(input, i, state);
        if (state.quote !== undefined || state.inRegexp) {
            // the character is a part of a quoted string or regexp literal
            continue;
        }
        if (input[i] === COLON && state.pseudoStack.length === 0 && handlers.onTopLevelColon) {
            const nextIndex = handlers.onTopLevelColon(i);
            if (typeof nextIndex === 'number') {
                // the handler skipped a part of the input, e.g. an action argument
                i = nextIndex;
                state.pendingPseudo = undefined;
                setPrevChar(state, input[i] ?? '');
            }
        } else if (input[i] === BRACKET.CURLY.LEFT && handlers.onStyleBlockStart) {
            handlers.onStyleBlockStart(i);
            if (handlers.stopAfterFirstStyleBlockStart) {
                break;
            }
        }
    }

    return { usedLegacyXPathRules: state.usedLegacyXPathRules };
};

/**
 * Finds the index of the closing parenthesis of an action argument.
 *
 * @param input Scanned string.
 * @param startIndex Index of the first argument character.
 * @param pseudoName Action pseudo-class name.
 *
 * @returns Index of the closing parenthesis or -1 if it is not found.
 */
export const findClosingParenthesis = (
    input: string,
    startIndex: number,
    pseudoName: string,
): number => {
    const state = createSelectorScannerState();
    state.pseudoStack = [pseudoName];
    state.prevChar = BRACKET.PARENTHESES.LEFT;

    for (let i = startIndex; i < input.length; i += 1) {
        i = updateSelectorScannerState(input, i, state);
        if (state.pseudoStack.length === 0) {
            return i;
        }
    }

    // the argument is not closed, e.g. an unclosed regexp literal;
    // `parseActionSelector()` rejects such arguments
    return -1;
};

/**
 * Finds the end of an action pseudo-class argument at the given colon.
 *
 * @param input Scanned string.
 * @param colonIndex Index of the action pseudo-class colon.
 *
 * @returns Index of the closing parenthesis or undefined
 * if there is no complete action pseudo-class at the colon.
 */
const findActionArgumentEnd = (input: string, colonIndex: number): number | undefined => {
    for (const marker of ACTION_PSEUDO_MARKERS) {
        const markerText = `${marker}${BRACKET.PARENTHESES.LEFT}`;
        const candidate = input.substring(colonIndex + 1, colonIndex + 1 + markerText.length);
        if (candidate.toLowerCase() !== markerText) {
            continue;
        }
        const argStartIndex = colonIndex + 1 + markerText.length;
        const closingIndex = findClosingParenthesis(input, argStartIndex, marker);
        return closingIndex === -1 ? undefined : closingIndex;
    }
    return undefined;
};

/**
 * Regexp matching characters which can start a quoted string,
 * a regexp literal or an escape sequence.
 */
const REGEXP_SPECIAL_CHARS = /['"\\/]/;

/**
 * Regexp matching an action pseudo-class marker followed by an opening bracket,
 * e.g. `:remove(`, `:remove-attr(` or `:remove-class(`.
 */
const ACTION_MARKER_REGEXP = new RegExp(`:(?:${ACTION_PSEUDO_MARKERS.join('|')})\\(`, 'i');

/**
 * Checks whether a prefix cannot contain an open quoted string,
 * regexp literal or action pseudo-class argument:
 * without quotes, slashes and backslashes no string or regexp literal can start,
 * and action pseudo-classes are detected by their markers case-insensitively.
 *
 * @param input Scanned string.
 * @param endIndex Index before which the input should be checked.
 *
 * @returns True if the prefix contains no special characters.
 */
const isSimplePrefix = (input: string, endIndex: number): boolean => {
    const prefix = input.slice(0, endIndex);
    return !REGEXP_SPECIAL_CHARS.test(prefix)
        && !ACTION_MARKER_REGEXP.test(prefix);
};

/**
 * Finds indexes of `{` marks which may start a style block.
 *
 * Braces inside quoted strings, regexp literals and action pseudo-class
 * arguments are skipped.
 *
 * @param input Scanned string.
 *
 * @returns Array of left curly bracket indexes.
 */
export const findStyleBlockStarts = (input: string): number[] => {
    if (!input.includes(BRACKET.CURLY.LEFT)) {
        return [];
    }

    if (isSimplePrefix(input, input.length)) {
        const indexes: number[] = [];
        let index = input.indexOf(BRACKET.CURLY.LEFT);
        while (index !== -1) {
            indexes.push(index);
            index = input.indexOf(BRACKET.CURLY.LEFT, index + 1);
        }
        return indexes;
    }

    const indexes: number[] = [];
    scanSelector(input, {
        onTopLevelColon: (index) => {
            return findActionArgumentEnd(input, index);
        },
        onStyleBlockStart: (index) => {
            indexes.push(index);
        },
    });

    return indexes;
};

/**
 * Finds the index of the first `{` mark which may start a style block.
 *
 * Unlike `findStyleBlockStarts()`, the scan stops at the first `{` mark,
 * so the call is linear for the scanned prefix.
 *
 * @param input Scanned string.
 *
 * @returns Index of the first left curly bracket or -1 if it is not found.
 */
export const findStyleBlockStart = (input: string): number => {
    const braceIndex = input.indexOf(BRACKET.CURLY.LEFT);
    // a `{` is required to start a style block
    if (braceIndex === -1) {
        return -1;
    }
    // if no quoted string, regexp literal or action argument can be open
    // before the first `{`, it starts a style block;
    // the check is limited by the first `{` to keep parsing linear
    if (isSimplePrefix(input, braceIndex)) {
        return braceIndex;
    }

    let foundIndex = -1;
    scanSelector(input, {
        onTopLevelColon: (index) => {
            return findActionArgumentEnd(input, index);
        },
        onStyleBlockStart: (index) => {
            foundIndex = index;
        },
        stopAfterFirstStyleBlockStart: true,
    });

    return foundIndex;
};
