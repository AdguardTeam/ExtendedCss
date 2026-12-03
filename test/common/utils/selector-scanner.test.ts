/**
 * @vitest-environment jsdom
 */

import {
    findClosingParenthesis,
    findStyleBlockStart,
    findStyleBlockStarts,
    scanSelector,
} from '../../../src/common/utils/selector-scanner';

describe('selector-scanner', () => {
    // a brace inside a malformed `:xpath()` literal must not start a style block
    const malformedXPathInputs = [
        ':xpath(//div[@a="x{\\""]) { color: red }',
        "div:xpath(//div[contains(text(),\\'{)]) { color: red }",
        'div:xpath(//div[@a=\\"x{]) { color: red }',
    ];

    describe('findStyleBlockStarts', () => {
        it('finds style block starts in a plain selector', () => {
            const input = 'div { color: red; }';
            expect(findStyleBlockStarts(input)).toEqual([input.indexOf('{')]);
        });

        it('finds all style block starts in a multi-rule string', () => {
            const input = 'a { color: red } b { color: blue }';
            expect(findStyleBlockStarts(input)).toEqual([input.indexOf('{'), input.lastIndexOf('{')]);
        });

        it('skips braces inside quoted strings', () => {
            const input = 'div[data-x="a{b"] { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('skips braces inside regexp literals', () => {
            const input = 'div:remove-attr(/^a{1,2}$/) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('skips braces inside action arguments', () => {
            const input = '#d:remove-class(ad{foo) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('skips braces inside :xpath() arguments', () => {
            const input = ':xpath(//div[contains(., "{")]) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('skips braces after a backslash inside a quoted :xpath() literal', () => {
            const input = ":xpath(//div[@a='\\']) { color: red }";
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it.each(malformedXPathInputs)(
            'finds the style block when the XPath rules leave a malformed literal open: %s',
            (input) => {
                expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
            },
        );

        it('does not let a malformed :xpath() literal hide the next rule', () => {
            const input = 'div:xpath(//div[@a="x\\""]) { color: red }\n'
                + '.second:contains(He said "hello) { display: none }';
            expect(findStyleBlockStarts(input)).toEqual([
                input.indexOf('{'),
                input.lastIndexOf('{'),
            ]);
        });

        it.each([
            // a regexp literal in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains(/\\)/) {color:blue}',
            // a quoted argument in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains("x)") {color:blue}',
            // a regular pseudo-class argument in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:not(.a) {color:blue}',
            // a parenthesis in the style block of the malformed rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red; content: ) } p { color: blue }',
        ])('does not let a parenthesis outside the rule close a malformed :xpath() argument: %s', (input) => {
            expect(findStyleBlockStarts(input)).toEqual([
                input.indexOf('{'),
                input.lastIndexOf('{'),
            ]);
        });

        it('skips braces when a plain double quote never closes', () => {
            const input = 'div:xpath(//div[@a="x]) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([]);
        });

        it('treats a quote after an escaped backslash as a closing quote', () => {
            const input = 'div[data-x="a\\\\"] { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('does not treat an apostrophe after a space as a quoted string', () => {
            const input = "#t:contains(the '90s) { color: red }";
            expect(findStyleBlockStarts(input)).toEqual([input.indexOf('{')]);
        });

        it('does not treat a lone double quote in plain text as a quoted string', () => {
            const input = '#t:contains(say ") { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.indexOf('{')]);
        });

        it('does not treat a quote after the opening bracket of :contains() as a quoted string', () => {
            const input = '#t:has-text("Sale) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.indexOf('{')]);
        });

        it('skips braces inside quoted :matches-css() values', () => {
            const input = 'div:matches-css(content: "a)b{c") { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('detects action markers case-insensitively', () => {
            const input = '#d:REMOVE-CLASS(ad{foo) { color: red }';
            expect(findStyleBlockStarts(input)).toEqual([input.lastIndexOf('{')]);
        });

        it('returns an empty array when there is no style block', () => {
            expect(findStyleBlockStarts('div:remove-attr(href)')).toEqual([]);
        });
    });

    describe('findStyleBlockStart', () => {
        it('returns the index of the first style block start', () => {
            const input = 'a { color: red } b { color: blue }';
            expect(findStyleBlockStart(input)).toBe(input.indexOf('{'));
        });

        it('skips braces inside quoted strings', () => {
            const input = 'div[data-x="a{b"] { color: red }';
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it('skips braces inside action arguments', () => {
            const input = '#d:remove-class(ad{foo) { color: red }';
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it('skips braces inside :xpath() arguments', () => {
            const input = ':xpath(//div[contains(., "{")]) { color: red }';
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it('skips braces after a backslash inside a quoted :xpath() literal', () => {
            const input = ":xpath(//div[@a='\\']) { color: red }";
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it.each(malformedXPathInputs)(
            'finds the style block when the XPath rules leave a malformed literal open: %s',
            (input) => {
                expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
            },
        );

        it('does not let a malformed :xpath() literal hide the next rule', () => {
            const input = 'div:xpath(//div[@a="x\\""]) { color: red }\n'
                + '.second:contains(He said "hello) { display: none }';
            expect(findStyleBlockStart(input)).toBe(input.indexOf('{'));
        });

        it.each([
            // a regexp literal in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains(/\\)/) {color:blue}',
            // a quoted argument in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains("x)") {color:blue}',
            // a regular pseudo-class argument in the next rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red } p:not(.a) {color:blue}',
            // a parenthesis in the style block of the malformed rule
            'div:xpath(//div[contains(text(),"a)b")] { color: red; content: ) } p { color: blue }',
        ])('does not let a parenthesis outside the rule close a malformed :xpath() argument: %s', (input) => {
            expect(findStyleBlockStart(input)).toBe(input.indexOf('{'));
        });

        it('returns -1 when a plain double quote never closes', () => {
            const input = 'div:xpath(//div[@a="x]) { color: red }';
            expect(findStyleBlockStart(input)).toBe(-1);
        });

        it('skips braces inside quoted :matches-css() values', () => {
            const input = 'div:matches-css(content: "a)b{c") { color: red }';
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it('detects action markers case-insensitively', () => {
            const input = '#d:REMOVE-CLASS(ad{foo) { color: red }';
            expect(findStyleBlockStart(input)).toBe(input.lastIndexOf('{'));
        });

        it('returns -1 when there is no style block', () => {
            expect(findStyleBlockStart('div:remove-attr(href)')).toBe(-1);
        });
    });

    describe('findClosingParenthesis', () => {
        it('finds the closing parenthesis after a regexp argument', () => {
            const input = 'div:remove-attr(/^data-(x|y)$/)';
            const argStartIndex = 'div:remove-attr('.length;
            expect(findClosingParenthesis(input, argStartIndex, 'remove-attr')).toBe(input.length - 1);
        });

        it('skips closing parentheses inside quoted strings', () => {
            const input = 'div:remove-class("a)b")';
            const argStartIndex = 'div:remove-class('.length;
            expect(findClosingParenthesis(input, argStartIndex, 'remove-class')).toBe(input.length - 1);
        });

        it('returns -1 for an unclosed regexp argument', () => {
            const input = 'div:remove-attr(/foo';
            const argStartIndex = 'div:remove-attr('.length;
            expect(findClosingParenthesis(input, argStartIndex, 'remove-attr')).toBe(-1);
        });
    });

    describe('scanSelector', () => {
        it('reports only top-level colons', () => {
            const input = 'div:has(> a:contains(x)):remove()';
            const indexes: number[] = [];
            scanSelector(input, {
                onTopLevelColon: (index) => {
                    indexes.push(index);
                },
            });
            expect(indexes).toEqual([input.indexOf(':has'), input.indexOf(':remove')]);
        });

        it('does not report braces of action arguments', () => {
            const input = '#d:remove-class(ad{foo) { color: red }';
            const indexes: number[] = [];
            scanSelector(input, {
                onTopLevelColon: (index) => {
                    const closingIndex = input.indexOf(')', index);
                    return closingIndex === -1 ? undefined : closingIndex;
                },
                onStyleBlockStart: (index) => {
                    indexes.push(index);
                },
            });
            expect(indexes).toEqual([input.lastIndexOf('{')]);
        });
    });
});
