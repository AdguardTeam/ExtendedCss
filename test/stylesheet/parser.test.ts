/**
 * @vitest-environment jsdom
 */

import { parseStylesheet } from '../../src/stylesheet';
import { ExtCssDocument } from '../../src/selector';

import {
    REMOVE_ERROR_PREFIX,
    REMOVE_ATTR_ERROR_PREFIX,
    REMOVE_CLASS_ERROR_PREFIX,
    STYLE_ERROR_PREFIX,
} from '../../src/common/constants';

import { TestCssRuleData, expectSameParsedRules } from '../helpers/common';

type SingleRuleInput = {
    // css stylesheet to parse
    actual: string,
    // single rule data object
    expected: TestCssRuleData,
};

const expectSingleRuleParsed = (input: SingleRuleInput): void => {
    const { actual, expected } = input;
    const extCssDoc = new ExtCssDocument();
    const parsed = parseStylesheet(actual, extCssDoc);
    expect(parsed.length).toEqual(1);
    expect(parsed[0]?.selector).toEqual(expected.selector);
    expect(parsed[0]?.style).toEqual(expected.style);
    expect(parsed[0]?.actionStyles).toEqual(expected.actionStyles);
    expect(parsed[0]?.debug).toEqual(expected.debug);
};

type MultipleRulesInput = {
    // css stylesheet to parse
    actual: string,
    // array of rule data objects
    expected: TestCssRuleData[],
};

const expectMultipleRulesParsed = (input: MultipleRulesInput): void => {
    const { actual, expected } = input;
    const extCssDoc = new ExtCssDocument();
    const parsedRules = parseStylesheet(actual, extCssDoc);
    expectSameParsedRules(parsedRules, expected);
};

type ToThrowOnSelectorInput = {
    selector: string,   // selector for extCss querySelectorAll()
    error: string,      // error text to match
};

const expectToThrowOnSelector = (input: ToThrowOnSelectorInput): void => {
    const { selector, error } = input;
    expect(() => {
        const extCssDoc = new ExtCssDocument();
        parseStylesheet(selector, extCssDoc);
    }).toThrow(error);
};

type ToThrowOnStylesheetInput = {
    stylesheet: string,   // stylesheet to parse
    error: string,      // error text to match
};

const expectToThrowOnStylesheet = (input: ToThrowOnStylesheetInput): void => {
    const { stylesheet, error } = input;
    expect(() => {
        const extCssDoc = new ExtCssDocument();
        parseStylesheet(stylesheet, extCssDoc);
    }).toThrow(error);
};

describe('stylesheet parser', () => {
    describe('one rule', () => {
        describe('simple selector + one style declaration', () => {
            const testsInputs = [
                {
                    actual: 'body { display:none; }',
                    expected: {
                        selector: 'body',
                        style: { display: 'none' },
                    },
                },
                {
                    actual: '.banner { display: none !important; }',
                    expected: {
                        selector: '.banner',
                        style: { display: 'none !important' },
                    },
                },
                {
                    actual: '.banner { display: none!important; }',
                    expected: {
                        selector: '.banner',
                        style: { display: 'none!important' },
                    },
                },
                {
                    actual: '.banner {display:none!important;}',
                    expected: {
                        selector: '.banner',
                        style: { display: 'none!important' },
                    },
                },
                {
                    actual: '.banner img { margin-top: 0 !important; }',
                    expected: {
                        selector: '.banner img',
                        style: { 'margin-top': '0 !important' },
                    },
                },
                {
                    actual: '#modal form#email-sign-up-form:upward(#modal) {display: none!important; }',
                    expected: {
                        selector: '#modal form#email-sign-up-form:upward(#modal)',
                        style: { display: 'none!important' },
                    },
                },
                {
                    actual: '.pdp-psy > .gb_Lc.gb_g[data-ved]{display:none!important;}',
                    expected: {
                        selector: '.pdp-psy > .gb_Lc.gb_g[data-ved]',
                        style: { display: 'none!important' },
                    },
                },
                {
                    actual: 'div:has(:scope > a > img[id]) { display: none; }',
                    expected: {
                        selector: 'div:has(:scope > a > img[id])',
                        style: { display: 'none' },
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });

        describe('tricky selector + one style declaration', () => {
            const testsInputs = [
                // '{' in selector
                {
                    actual: 'head > style:contains(body{background: #410e13) { display: none !important; }',
                    expected: {
                        selector: 'head > style:contains(body{background: #410e13)',
                        style: { display: 'none !important' },
                    },
                },
                {
                    // eslint-disable-next-line max-len
                    actual: '[-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \'] { display :none !important; }',
                    expected: {
                        selector: '[-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \']',
                        style: { display: 'none !important' },
                    },
                },
                {
                    // The fallback decision uses the converted selector, so
                    // the old `[-ext-xpath="..."]` syntax keeps loading.
                    actual: '[-ext-xpath="//div[@a=\'x]"] { color: red }',
                    expected: {
                        selector: '[-ext-xpath="//div[@a=\'x]"]',
                        style: { color: 'red' },
                    },
                },
                {
                    // The converter unescapes quotation marks, so the
                    // converted selector may contain a plain double quote
                    // that never closes. The old syntax keeps loading.
                    actual: 'div[-ext-xpath="//div[@a=\\"x]"] { color: red }',
                    expected: {
                        selector: 'div[-ext-xpath="//div[@a=\\"x]"]',
                        style: { color: 'red' },
                    },
                },
                {
                    // eslint-disable-next-line max-len
                    actual: 'a[href][data-item^=\'{"sources":[\'][data-item*=\'Video Ad\'] { display: none !important; }',
                    expected: {
                        selector: 'a[href][data-item^=\'{"sources":[\'][data-item*=\'Video Ad\']',
                        style: { display: 'none !important' },
                    },
                },
                // style without ';' at the end
                {
                    actual: '#consent-modal { display: none !important }',
                    expected: {
                        selector: '#consent-modal',
                        style: { display: 'none !important' },
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });

        describe('multiple styles', () => {
            const testsInputs = [
                {
                    actual: '#inner { position: absolute!important; left: -3000px!important; }',
                    expected: {
                        selector: '#inner',
                        style: { position: 'absolute!important', left: '-3000px!important' },
                    },
                },
                {
                    actual: `#inner {
                        position: absolute!important;
                        left: -3000px!important;
                    }`,
                    expected: {
                        selector: '#inner',
                        style: { position: 'absolute!important', left: '-3000px!important' },
                    },
                },
                {
                    // eslint-disable-next-line max-len
                    actual: '.con > .related[data-desc] > li { margin-right: 0!important; margin-left: 20px!important; }',
                    expected: {
                        selector: '.con > .related[data-desc] > li',
                        style: { 'margin-right': '0!important', 'margin-left': '20px!important' },
                    },
                },
                {
                    actual: ':contains(/[\\w]{9,}/){display:none!important;visibility:hidden!important}',
                    expected: {
                        selector: ':contains(/[\\w]{9,}/)',
                        style: { display: 'none!important', visibility: 'hidden!important' },
                    },
                },
                {
                    /* eslint-disable max-len */
                    actual: ':matches-css(    background-image: /^url\\((.)[a-z]{4}:[a-z]{2}\\1nk\\)$/    ) + [-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \'][-ext-has=\'+:matches-css-after( content  :   /(\\d+\\s)*me/  ):contains(/^(?![\\s\\S])/)\'] {\
                        width: 500px;height: 500px;\
                        -webkit-border-radius: 30px;\
                        -moz-border-radius: 30px;\
                        \
                        -webkit-box-shadow: 1px -1px #b2492c, 2px -2px #b2492c, 3px -3px #b2492c, 4px -4px #b2492c, 5px -5px #b2492c, 6px -6px #b2492c, 7px -7px #b2492c, 8px -8px #b2492c, 9px -9px #b2492c, 10px -10px #b2492c;\
                        \
                    }',
                    expected: {
                        selector: ':matches-css(    background-image: /^url\\((.)[a-z]{4}:[a-z]{2}\\1nk\\)$/    ) + [-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \'][-ext-has=\'+:matches-css-after( content  :   /(\\d+\\s)*me/  ):contains(/^(?![\\s\\S])/)\']',
                        style: {
                            width: '500px',
                            height: '500px',
                            '-webkit-border-radius': '30px',
                            '-moz-border-radius': '30px',
                            '-webkit-box-shadow': '1px -1px #b2492c, 2px -2px #b2492c, 3px -3px #b2492c, 4px -4px #b2492c, 5px -5px #b2492c, 6px -6px #b2492c, 7px -7px #b2492c, 8px -8px #b2492c, 9px -9px #b2492c, 10px -10px #b2492c',
                        },
                    },
                    /* eslint-enable max-len */
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });
    });

    describe('multiple rules', () => {
        const testsInputs = [
            {
                actual: '.banner {display:none!important;}\n .header { margin: 0 !important; }',
                expected: [
                    {
                        selector: '.banner',
                        style: { display: 'none!important' },
                    },
                    {
                        selector: '.header',
                        style: { margin: '0 !important' },
                    },
                ],
            },
            // like previous but with no line break '\n'
            {
                actual: '.banner {display:none!important;} .header { margin: 0 !important; }',
                expected: [
                    {
                        selector: '.banner',
                        style: { display: 'none!important' },
                    },
                    {
                        selector: '.header',
                        style: { margin: '0 !important' },
                    },
                ],
            },
            {
                // eslint-disable-next-line max-len
                actual: 'body { background: none!important; } div.wrapper { display: block!important; position: absolute; top:-2000px; }',
                expected: [
                    {
                        selector: 'body',
                        style: { background: 'none!important' },
                    },
                    {
                        selector: 'div.wrapper',
                        style: {
                            display: 'block!important',
                            position: 'absolute',
                            top: '-2000px',
                        },
                    },
                ],
            },
            {
                // eslint-disable-next-line max-len
                actual: 'body { background: none!important; }\n div.wrapper { display: block!important; position: absolute; top:-2000px; }',
                expected: [
                    {
                        selector: 'body',
                        style: { background: 'none!important' },
                    },
                    {
                        selector: 'div.wrapper',
                        style: {
                            display: 'block!important',
                            position: 'absolute',
                            top: '-2000px',
                        },
                    },
                ],
            },
            {
                // eslint-disable-next-line max-len
                actual: 'div.wrapper>div[-ext-has=".banner"] { display:none!important; } div.wrapper>div[-ext-contains="some word"] { background:none!important; }',
                expected: [
                    {
                        selector: 'div.wrapper>div[-ext-has=".banner"]',
                        style: { display: 'none!important' },
                    },
                    {
                        selector: 'div.wrapper>div[-ext-contains="some word"]',
                        style: { background: 'none!important' },
                    },
                ],
            },
            {
                // the malformed legacy rule must not drop the rest of the
                // stylesheet
                actual: '[-ext-xpath="//div[@a=\'x]"]{color:red} p { color: blue }',
                expected: [
                    {
                        selector: '[-ext-xpath="//div[@a=\'x]"]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                // the converted escaped quote must not drop the rest of the
                // stylesheet
                actual: 'div[-ext-xpath="//div[@a=\\"x]"] { color: red } p { color: blue }',
                expected: [
                    {
                        selector: 'div[-ext-xpath="//div[@a=\\"x]"]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                // a malformed :xpath() literal must not hide the next rule
                actual: 'div:xpath(//div[@a="x\\""]) { color: red }\n'
                    + '.second:contains(He said "hello) { display: none }',
                expected: [
                    {
                        selector: 'div:xpath(//div[@a="x\\""])',
                        style: { color: 'red' },
                    },
                    {
                        selector: '.second:contains(He said "hello)',
                        style: { display: 'none' },
                    },
                ],
            },
            {
                // an unterminated :xpath() argument must not drop the rest
                // of the stylesheet
                actual: 'div:xpath(//div[contains(text(),"a)b")] { color: red }\np { color: blue }',
                expected: [
                    {
                        selector: 'div:xpath(//div[contains(text(),"a)b")]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                // a parenthesis in a later rule must not close a malformed
                // :xpath() argument
                actual: 'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains(/\\)/) {color:blue}',
                expected: [
                    {
                        selector: 'div:xpath(//div[contains(text(),"a)b")]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p:contains(/\\)/)',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                // a quoted parenthesis in a later rule must not close a
                // malformed :xpath() argument
                actual: 'div:xpath(//div[contains(text(),"a)b")] { color: red } p:contains("x)") {color:blue}',
                expected: [
                    {
                        selector: 'div:xpath(//div[contains(text(),"a)b")]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p:contains("x)")',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                // a regular pseudo-class argument in a later rule must not
                // close a malformed :xpath() argument
                actual: 'div:xpath(//div[contains(text(),"a)b")] { color: red } p:not(.a) {color:blue}',
                expected: [
                    {
                        selector: 'div:xpath(//div[contains(text(),"a)b")]',
                        style: { color: 'red' },
                    },
                    {
                        selector: 'p:not(.a)',
                        style: { color: 'blue' },
                    },
                ],
            },
            {
                /* eslint-disable max-len */
                actual: ':contains(/[\\w]{9,}/){display:none!important;visibility:hidden!important}\
                    :matches-css(    background-image: /^url\\((.)[a-z]{4}:[a-z]{2}\\1nk\\)$/    ) + [-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \'][-ext-has=\'+:matches-css-after( content  :   /(\\d+\\s)*me/  ):contains(/^(?![\\s\\S])/)\'] {\
                        width: 500px;height: 500px;\
                        -webkit-border-radius: 30px;\
                        -moz-border-radius: 30px;\
                        \
                        -webkit-box-shadow: 1px -1px #b2492c, 2px -2px #b2492c, 3px -3px #b2492c, 4px -4px #b2492c, 5px -5px #b2492c, 6px -6px #b2492c, 7px -7px #b2492c, 8px -8px #b2492c, 9px -9px #b2492c, 10px -10px #b2492c;\
                        \
                    }',
                expected: [
                    {
                        selector: ':contains(/[\\w]{9,}/)',
                        style: {
                            display: 'none!important',
                            visibility: 'hidden!important',
                        },
                    },
                    {
                        selector: ':matches-css(    background-image: /^url\\((.)[a-z]{4}:[a-z]{2}\\1nk\\)$/    ) + [-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \'][-ext-has=\'+:matches-css-after( content  :   /(\\d+\\s)*me/  ):contains(/^(?![\\s\\S])/)\']',
                        style: {
                            width: '500px',
                            height: '500px',
                            '-webkit-border-radius': '30px',
                            '-moz-border-radius': '30px',
                            '-webkit-box-shadow': '1px -1px #b2492c, 2px -2px #b2492c, 3px -3px #b2492c, 4px -4px #b2492c, 5px -5px #b2492c, 6px -6px #b2492c, 7px -7px #b2492c, 8px -8px #b2492c, 9px -9px #b2492c, 10px -10px #b2492c',
                        },
                    },
                ],
                /* eslint-enable max-len */
            },
        ];
        test.each(testsInputs)('%s', (input) => expectMultipleRulesParsed(input));
    });

    describe('do not fail on rule with invalid selector', () => {
        // querySelectorAll() will fail on invalid selector
        const testsInputs = [
            {
                actual: 'body > { display:none; }',
                expected: {
                    selector: 'body >',
                    style: { display: 'none' },
                },
            },
            {
                actual: 'div:invalid-pseudo(1), div { display: none !important; }',
                expected: {
                    selector: 'div:invalid-pseudo(1), div',
                    style: { display: 'none !important' },
                },
            },
            {
                actual: 'body:has(div:invalid-pseudo(1)), div { display: none }',
                expected: {
                    selector: 'body:has(div:invalid-pseudo(1)), div',
                    style: { display: 'none' },
                },
            },
        ];
        test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
    });

    describe('remove pseudos', () => {
        describe('remove pseudo-property', () => {
            const testsInputs = [
                {
                    actual: '.banner { remove: true; }',
                    expected: {
                        selector: '.banner',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: '.banner { remove:true; }',
                    expected: {
                        selector: '.banner',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'head > style:contains(body{background: #410e13) { remove: true; }',
                    expected: {
                        selector: 'head > style:contains(body{background: #410e13)',
                        style: { remove: 'true' },
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });

        describe('single rule with remove pseudo-class', () => {
            const testsInputs = [
                {
                    actual: 'div[class]:remove()',
                    expected: {
                        selector: 'div[class]',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: '.banner > *:remove()',
                    expected: {
                        selector: '.banner > *',
                        style: { remove: 'true' },
                    },
                },
                {
                    // no fail as selector will be validated later
                    actual: '.banner > :remove()',
                    expected: {
                        // trimmed selector before pseudo-class
                        selector: '.banner >',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'div[id][class][style]:remove()',
                    expected: {
                        selector: 'div[id][class][style]',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'body > div:not([id]):not([class]):not([style]):empty:remove()',
                    expected: {
                        selector: 'body > div:not([id]):not([class]):not([style]):empty',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'div#test-remove #test-remove-inner-id:remove()',
                    expected: {
                        selector: 'div#test-remove #test-remove-inner-id',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'div[id*="remove"]:has(> div > .test-remove-inner-class):remove()',
                    expected: {
                        selector: 'div[id*="remove"]:has(> div > .test-remove-inner-class)',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: 'div[class]:contains(remove):remove()',
                    expected: {
                        selector: 'div[class]:contains(remove)',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: '#test-remove-inner-for-upward:upward(div[id]):remove()',
                    expected: {
                        selector: '#test-remove-inner-for-upward:upward(div[id])',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: '#test-remove-inner-for-xpath-pseudo:xpath(../../..):remove()',
                    expected: {
                        selector: '#test-remove-inner-for-xpath-pseudo:xpath(../../..)',
                        style: { remove: 'true' },
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });

        describe('both remove pseudo-class and pseudo-property', () => {
            const testsInputs = [
                {
                    actual: '.banner:remove() { remove: true; }',
                    expected: {
                        selector: '.banner',
                        style: { remove: 'true' },
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });
    });

    describe('action pseudo-classes', () => {
        const testsInputs = [
            {
                actual: '#x:remove-attr(href)',
                expected: {
                    selector: '#x',
                    style: {},
                    actionStyles: [{ property: 'remove-attr', value: 'href' }],
                },
            },
            {
                actual: '#x:remove-class(ads)',
                expected: {
                    selector: '#x',
                    style: {},
                    actionStyles: [{ property: 'remove-class', value: 'ads' }],
                },
            },
            {
                // braces inside a regexp argument should not be treated as style block start
                actual: '#x:remove-attr(/^data-{1,2}ad$/)',
                expected: {
                    selector: '#x',
                    style: {},
                    actionStyles: [{ property: 'remove-attr', value: '/^data-{1,2}ad$/' }],
                },
            },
            {
                actual: '#x:remove-attr(/^data-{1,2}ad$/) { display: none }',
                expected: {
                    selector: '#x',
                    style: {},
                    actionStyles: [{ property: 'remove-attr', value: '/^data-{1,2}ad$/' }],
                },
            },
            {
                // braces inside a plain action argument should not be treated as style block start
                actual: '#x:remove-class(ad{foo)',
                expected: {
                    selector: '#x',
                    style: {},
                    actionStyles: [{ property: 'remove-class', value: 'ad{foo' }],
                },
            },
            {
                // parentheses inside a regexp argument of the target selector
                actual: 'div:contains(/[(]/):remove-class(ads)',
                expected: {
                    selector: 'div:contains(/[(]/)',
                    style: {},
                    actionStyles: [{ property: 'remove-class', value: 'ads' }],
                },
            },
            {
                // apostrophe inside a double-quoted attribute value
                actual: 'div[data-label="O\'Reilly"]:remove-attr(title)',
                expected: {
                    selector: 'div[data-label="O\'Reilly"]',
                    style: {},
                    actionStyles: [{ property: 'remove-attr', value: 'title' }],
                },
            },
            {
                // apostrophe in plain text of an extended pseudo-class arg
                actual: "#t:contains(Don't):remove()",
                expected: {
                    selector: "#t:contains(Don't)",
                    style: { remove: 'true' },
                },
            },
        ];
        test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
    });

    describe('quotes and slashes in selector args', () => {
        const testsInputs = [
            {
                actual: "#t:contains(Don't) { display: none }",
                expected: {
                    selector: "#t:contains(Don't)",
                    style: { display: 'none' },
                },
            },
            {
                // an apostrophe after a space in plain text should not break the rule
                actual: "#t:contains(the '90s) { display: none }",
                expected: {
                    selector: "#t:contains(the '90s)",
                    style: { display: 'none' },
                },
            },
            {
                actual: "#t:contains(the '90s):remove()",
                expected: {
                    selector: "#t:contains(the '90s)",
                    style: { remove: 'true' },
                },
            },
            {
                // a lone double quote in plain text should not break the rule
                actual: '#t:contains(say ") { display: none }',
                expected: {
                    selector: '#t:contains(say ")',
                    style: { display: 'none' },
                },
            },
            {
                // a quote after the opening bracket is plain text of :has-text()
                actual: '#t:has-text("Sale) { display: none }',
                expected: {
                    selector: '#t:has-text("Sale)',
                    style: { display: 'none' },
                },
            },
            {
                // a quoted :matches-css() value can contain braces
                actual: 'div:matches-css(content: "a)b{c") { display: none }',
                expected: {
                    selector: 'div:matches-css(content: "a)b{c")',
                    style: { display: 'none' },
                },
            },
            {
                actual: 'span:contains(1 / 2) { display: none }',
                expected: {
                    selector: 'span:contains(1 / 2)',
                    style: { display: 'none' },
                },
            },
            {
                actual: '#a:xpath(../..) { display: none }',
                expected: {
                    selector: '#a:xpath(../..)',
                    style: { display: 'none' },
                },
            },
            {
                // a parenthesis inside a single-quoted :xpath() literal
                // should not end the argument
                actual: "div:xpath(//div[contains(text(),')')]) { color: red }",
                expected: {
                    selector: "div:xpath(//div[contains(text(),')')])",
                    style: { color: 'red' },
                },
            },
            {
                // a parenthesis inside a double-quoted :xpath() literal
                // should not end the argument
                actual: 'div:xpath(//div[contains(text(),")")]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[contains(text(),")")])',
                    style: { color: 'red' },
                },
            },
            {
                // a quote of the other kind inside an :xpath() literal is plain text
                actual: 'div:xpath(//div[@a=\'x"y\']) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a=\'x"y\'])',
                    style: { color: 'red' },
                },
            },
            {
                // a slash inside a quoted :xpath() literal should not end the rule
                actual: "div:xpath(//a[starts-with(@href,'/')]) { color: red }",
                expected: {
                    selector: "div:xpath(//a[starts-with(@href,'/')])",
                    style: { color: 'red' },
                },
            },
            {
                // a backslash inside an :xpath() literal is not an escape
                actual: "div:xpath(//div[@a='\\']) { color: red }",
                expected: {
                    selector: "div:xpath(//div[@a='\\'])",
                    style: { color: 'red' },
                },
            },
            {
                // a quote of the other kind inside an :xpath() literal is plain text
                actual: 'div:xpath(//div[@a="x\'y"]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a="x\'y"])',
                    style: { color: 'red' },
                },
            },
            {
                // both quote kinds in one :xpath() argument
                actual: 'div:xpath(//div[contains(text(),\'x\') and @a="y"]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[contains(text(),\'x\') and @a="y"])',
                    style: { color: 'red' },
                },
            },
            {
                // a reverse solidus before the closing quote of a double-quoted
                // :xpath() literal is a plain character
                actual: 'div:xpath(//div[@a="C:\\"]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a="C:\\"])',
                    style: { color: 'red' },
                },
            },
            {
                // an escaped opening quote is paired with the closing quote
                actual: 'div:xpath(//div[@a=\\"x\\"]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a=\\"x\\"])',
                    style: { color: 'red' },
                },
            },
            {
                // an escaped reverse solidus does not escape a parenthesis
                actual: 'div:xpath(//a[contains(a\\\\)]) { color: red }',
                expected: {
                    selector: 'div:xpath(//a[contains(a\\\\)])',
                    style: { color: 'red' },
                },
            },
            {
                // a single escaped parenthesis does not change the balance
                actual: 'div:xpath(//a[contains(a\\))] { color: red }',
                expected: {
                    selector: 'div:xpath(//a[contains(a\\))]',
                    style: { color: 'red' },
                },
            },
            {
                // a malformed argument which loaded before keeps loading:
                // the escaped double quote is plain text for the previous rules
                actual: 'div:xpath(//div[@a="x\\""]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a="x\\""])',
                    style: { color: 'red' },
                },
            },
            {
                // a malformed argument which loaded before keeps loading:
                // the escaped apostrophe is plain text for the previous rules
                actual: 'div:xpath(//div[contains(text(),\\\')]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[contains(text(),\\\')])',
                    style: { color: 'red' },
                },
            },
            {
                // a malformed argument which loaded before keeps loading:
                // the escaped opening double quote never starts a literal
                // for the previous rules
                actual: 'div:xpath(//div[@a=\\"x]) { color: red }',
                expected: {
                    selector: 'div:xpath(//div[@a=\\"x])',
                    style: { color: 'red' },
                },
            },
            {
                // a parenthesis inside a quoted :matches-css() value
                actual: 'div:matches-css(content: "a)b") { color: red }',
                expected: {
                    selector: 'div:matches-css(content: "a)b")',
                    style: { color: 'red' },
                },
            },
        ];
        test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
    });

    describe('debug pseudo-property', () => {
        const testsInputs = [
            // 'true' value
            {
                actual: '.banner { debug: true; }',
                expected: {
                    selector: '.banner',
                    debug: 'true',
                },
            },
            {
                actual: '.banner { display: none; debug: true; }',
                expected: {
                    selector: '.banner',
                    debug: 'true',
                    style: { display: 'none' },
                },
            },
            // 'global' value
            {
                actual: '.banner { debug: global; }',
                expected: {
                    selector: '.banner',
                    debug: 'global',
                },
            },
            {
                actual: '.banner { display: none; debug: global; }',
                expected: {
                    selector: '.banner',
                    debug: 'global',
                    style: { display: 'none' },
                },
            },
            // invalid value
            {
                actual: '.banner { display: none; debug: false; }',
                expected: {
                    selector: '.banner',
                    style: { display: 'none' },
                },
            },
            {
                actual: '.banner { display: none; debug: "" }',
                expected: {
                    selector: '.banner',
                    style: { display: 'none' },
                },
            },
        ];
        test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
    });

    it('debug global for one rule in list', () => {
        const actual = `
            #case14:not(without-debug-before-global) { display:none; }
            #case14:not(with-global-debug) { display:none; debug: global }
            #case14:not(without-debug-after-global) { display:none; }
        `;
        const expected = [
            {
                selector: '#case14:not(without-debug-before-global)',
                style: { display: 'none' },
            },
            {
                selector: '#case14:not(with-global-debug)',
                style: { display: 'none' },
                debug: 'global',
            },
            {
                selector: '#case14:not(without-debug-after-global)',
                style: { display: 'none' },
            },
        ];
        expectMultipleRulesParsed({ actual, expected });
    });

    describe('invalid stylesheets', () => {
        describe('selector with no style declaration', () => {
            const error = STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION;
            const invalidSelectors = [
                '.banner',
                '.block > span:contains({background: #410e13})',
                '[-ext-matches-css-before=\'content:  /^[A-Z][a-z]{2}\\s/  \']',
            ];
            test.each(invalidSelectors)('%s', (selector) => expectToThrowOnSelector({ selector, error }));
        });

        describe('no selector for style declaration', () => {
            const error = 'Selector should be defined before style declaration in stylesheet';
            const invalidSelectors = [
                '{ display: none }',
                ' { display: none }',
            ];
            test.each(invalidSelectors)('%s', (selector) => expectToThrowOnSelector({ selector, error }));
        });

        describe('invalid remove pseudo-class', () => {
            const invalidSelectors = [
                { selector: ':remove()', error: REMOVE_ERROR_PREFIX.NO_TARGET_SELECTOR },
                { selector: '.block:remove() > .banner:remove()', error: REMOVE_ERROR_PREFIX.MULTIPLE_USAGE },
                { selector: '.block:remove():upward(2)', error: REMOVE_ERROR_PREFIX.INVALID_POSITION },
                { selector: 'div:remove():contains(/test-content/)', error: REMOVE_ERROR_PREFIX.INVALID_POSITION },
                // eslint-disable-next-line max-len
                { selector: '.banner:has(> div[class]):remove():upward()', error: REMOVE_ERROR_PREFIX.INVALID_POSITION },
                { selector: 'div:remove(0)', error: REMOVE_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:not([class]):remove(invalid)', error: REMOVE_ERROR_PREFIX.INVALID_ARG },
            ];
            test.each(invalidSelectors)('$selector', ({ selector, error }) => {
                expectToThrowOnSelector({ selector, error });
            });
        });

        describe('nested action pseudo-classes', () => {
            // the stylesheet parser skips the invalid selector part and then
            // fails on the leftover style block
            const invalidSelectors = [
                {
                    selector: 'div:has(:remove-attr(href)) { display: none; }',
                    error: STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION,
                },
                {
                    selector: 'div:not(:remove-class(ads)) { display: none; }',
                    error: STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION,
                },
                {
                    selector: 'div:has(:remove()) { display: none; }',
                    error: STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION,
                },
                {
                    selector: 'div:upward(:remove-attr(x)) { display: none; }',
                    error: STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION,
                },
                {
                    selector: 'div:upward(:has(:remove-attr(x))) { display: none; }',
                    error: STYLE_ERROR_PREFIX.NO_STYLE_OR_ACTION,
                },
            ];
            test.each(invalidSelectors)('$selector', ({ selector, error }) => {
                expectToThrowOnSelector({ selector, error });
            });
        });

        describe('invalid action pseudo-classes', () => {
            const invalidSelectors = [
                { selector: ':remove-attr(href)', error: REMOVE_ATTR_ERROR_PREFIX.NO_TARGET_SELECTOR },
                { selector: 'div:remove-attr(href) > a', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_POSITION },
                { selector: 'div:remove-attr(href):remove-class(ads)', error: REMOVE_ATTR_ERROR_PREFIX.MULTIPLE_USAGE },
                { selector: 'div:remove-attr()', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:remove-attr(href', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ACTION },
                { selector: 'div:remove-attr(/+/)', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:remove-attr(/[/)', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:remove-attr(/x/ii)', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:remove-attr(/foo', error: REMOVE_ATTR_ERROR_PREFIX.INVALID_ARG },
                { selector: ':remove-class(ads)', error: REMOVE_CLASS_ERROR_PREFIX.NO_TARGET_SELECTOR },
                { selector: 'div:remove-class(/foo', error: REMOVE_CLASS_ERROR_PREFIX.INVALID_ARG },
                { selector: 'div:remove-class(ads):upward(1)', error: REMOVE_CLASS_ERROR_PREFIX.INVALID_POSITION },
                { selector: 'div:remove-class(/+/)', error: REMOVE_CLASS_ERROR_PREFIX.INVALID_ARG },
            ];
            test.each(invalidSelectors)('$selector', ({ selector, error }) => {
                expectToThrowOnSelector({ selector, error });
            });
        });

        describe('invalid style declaration', () => {
            const toThrowInputs = [
                { selector: 'div { }', error: STYLE_ERROR_PREFIX.NO_STYLE },
                { selector: 'div { display', error: STYLE_ERROR_PREFIX.INVALID_STYLE },
                { selector: 'div { display:', error: STYLE_ERROR_PREFIX.UNCLOSED_STYLE },
                { selector: 'div { display: }', error: STYLE_ERROR_PREFIX.NO_VALUE },
                { selector: 'div { : none }', error: STYLE_ERROR_PREFIX.NO_PROPERTY },
                { selector: 'div { display: none; visible ', error: STYLE_ERROR_PREFIX.INVALID_STYLE },
                { selector: 'div { display: none; visible }', error: STYLE_ERROR_PREFIX.INVALID_STYLE },
                { selector: 'div { remove }', error: STYLE_ERROR_PREFIX.INVALID_STYLE },
            ];
            test.each(toThrowInputs)('%s', (input) => expectToThrowOnSelector(input));
        });

        it('fail on comments in stylesheet', () => {
            const stylesheet = `
                div:not(.header) { display: none; }
                /* div:not(.header) { padding: 0; } */
            `;
            const error = STYLE_ERROR_PREFIX.NO_COMMENT;
            expectToThrowOnStylesheet({ stylesheet, error });
        });

        it('fail on media query in stylesheet', () => {
            const error = 'At-rules are not supported';
            let stylesheet;

            stylesheet = '@media (max-width: 768px) { body { padding-top: 50px !important; } }';
            expectToThrowOnStylesheet({ stylesheet, error });

            stylesheet = `
                div:not(.header) { display: none; }
                @media (max-width: 768px) { body { padding-top: 50px !important; } }
            `;
            expectToThrowOnStylesheet({ stylesheet, error });
        });
    });

    describe('various combinations', () => {
        const testsInputs = [
            {
                actual: 'div:has(> div[class]):remove() { display: none !important; }',
                expected: {
                    selector: 'div:has(> div[class])',
                    style: { remove: 'true' },
                },
            },
            {
                actual: 'div[class]:contains(remove) { display: none !important; remove: true; }',
                expected: {
                    selector: 'div[class]:contains(remove)',
                    style: { remove: 'true' },
                },
            },
            {
                actual: 'div[class]:contains(remove) { display: none !important; remove: true; debug: true; }',
                expected: {
                    selector: 'div[class]:contains(remove)',
                    style: { remove: 'true' },
                    debug: 'true',
                },
            },
            {
                actual: "div:has(> .ad) { remove: true; content: 'testContentRuleText' !important }",
                expected: {
                    selector: 'div:has(> .ad)',
                    style: {
                        remove: 'true',
                        content: "'testContentRuleText' !important",
                    },
                },
            },
            {
                actual: 'div[class]:remove-attr(href) { display: none !important; }',
                expected: {
                    selector: 'div[class]',
                    style: {},
                    actionStyles: [{ property: 'remove-attr', value: 'href' }],
                },
            },
            {
                actual: 'div[class]:remove-class(ads) { display: none !important; }',
                expected: {
                    selector: 'div[class]',
                    style: {},
                    actionStyles: [{ property: 'remove-class', value: 'ads' }],
                },
            },
            {
                actual: "div[class]:remove-attr(href) { content: 'test' !important; }",
                expected: {
                    selector: 'div[class]',
                    style: { content: "'test' !important" },
                    actionStyles: [{ property: 'remove-attr', value: 'href' }],
                },
            },
            {
                actual: '#ad { color: red; } #ad:remove-attr(href) { display: none; }',
                expected: {
                    selector: '#ad',
                    style: { color: 'red' },
                    actionStyles: [{ property: 'remove-attr', value: 'href' }],
                },
            },
        ];
        test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
    });

    describe('merge styles for same selectors', () => {
        describe('single rule as result', () => {
            const testsInputs = [
                // selector duplicate
                {
                    actual: '#ad { top: 0 !important; } #ad { margin: 0; }',
                    expected: {
                        selector: '#ad',
                        style: { top: '0 !important', margin: '0' },
                    },
                },
                // style property duplicate
                {
                    actual: 'div { display: none; } div { top: 0 !important; } div { display: none }',
                    expected: {
                        selector: 'div',
                        style: { display: 'none', top: '0 !important' },
                    },
                },
                {
                    actual: 'div { display: none; } div { display: none }',
                    expected: {
                        selector: 'div',
                        style: { display: 'none' },
                    },
                },
                // the last value is final for property
                {
                    actual: 'div { display: none !important; } div { display: none }',
                    expected: {
                        selector: 'div',
                        style: { display: 'none' },
                    },
                },
                {
                    actual: 'div { display: none; } div { display: none !important; }',
                    expected: {
                        selector: 'div',
                        style: { display: 'none !important' },
                    },
                },
                {
                    actual: 'div { display: none !important }\n div { display: block !important; }',
                    expected: {
                        selector: 'div',
                        style: { display: 'block !important' },
                    },
                },
                // remove property
                {
                    actual: '.banner { top: 0 !important }\n .banner { remove: true; }',
                    expected: {
                        selector: '.banner',
                        style: { remove: 'true' },
                    },
                },
                {
                    actual: '.banner { remove: true; } .banner { top: 0 !important }',
                    expected: {
                        selector: '.banner',
                        style: { remove: 'true' },
                    },
                },
                // debug property
                {
                    actual: 'div[attr] { top: 0 !important } div[attr] { debug: true; }',
                    expected: {
                        selector: 'div[attr]',
                        style: { top: '0 !important' },
                        debug: 'true',
                    },
                },
                {
                    actual: 'div[attr] { top: 0 !important } div[attr] { debug: global; }',
                    expected: {
                        selector: 'div[attr]',
                        style: { top: '0 !important' },
                        debug: 'global',
                    },
                },
            ];
            test.each(testsInputs)('%s', (input) => expectSingleRuleParsed(input));
        });

        describe('multiple rules as result', () => {
            const testsInputs = [
                {
                    // the last value is final for 'display' property for 'div'
                    actual: 'div { display: none !important; } .class { top: 0 !important; } div { display: none }',
                    expected: [
                        {
                            selector: 'div',
                            style: { display: 'none' },
                        },
                        {
                            selector: '.class',
                            style: { top: '0 !important' },
                        },
                    ],
                },
            ];
            test.each(testsInputs)('%s', (input) => expectMultipleRulesParsed(input));
        });
    });
});
