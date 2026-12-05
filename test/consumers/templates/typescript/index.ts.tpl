import {
    ExtendedCss,
    EXTENDED_CSS_VERSION,
} from '@adguard/extended-css';
import type {
    ExtCssConfiguration,
    IAffectedElement,
    SelectorValidationResult,
} from '@adguard/extended-css';
import { EXTENDED_CSS_VERSION as VERSION_FROM_SUBPATH } from '@adguard/extended-css/version';

/**
 * Resolves to `true` when `T` is `any`.
 */
type IsAny<T> = 0 extends (1 & T) ? true : false;

const extendedCssIsAny: IsAny<typeof ExtendedCss> = false;
const configurationIsAny: IsAny<ExtCssConfiguration> = false;
const affectedElementIsAny: IsAny<IAffectedElement> = false;
const validationIsAny: IsAny<SelectorValidationResult> = false;
const versionIsAny: IsAny<typeof EXTENDED_CSS_VERSION> = false;
const subpathVersionIsAny: IsAny<typeof VERSION_FROM_SUBPATH> = false;

const configuration: ExtCssConfiguration = {
    styleSheet: '#banner:contains(ads) { display: none !important; }',
    beforeStyleApplied: (element: IAffectedElement): IAffectedElement => element,
};

const extendedCss: ExtendedCss = new ExtendedCss(configuration);
const elements: HTMLElement[] = ExtendedCss.query('#banner');
const validation: SelectorValidationResult = ExtendedCss.validate('#banner:contains(ads)');
const version: string = EXTENDED_CSS_VERSION;
const subpathVersion: string = VERSION_FROM_SUBPATH;

/**
 * `true` only when the package module namespace has a `default` key.
 *
 * The package exports named values, not a default export. The assignment
 * below fails to compile when the namespace gains a `default` export.
 */
type ModuleHasDefaultExport = 'default' extends keyof typeof import('@adguard/extended-css')
    ? true
    : false;

const moduleHasDefaultExport: ModuleHasDefaultExport = false;

// @ts-expect-error `styleSheet` must be a string.
const invalidConfiguration: ExtCssConfiguration = { styleSheet: 1 };

export {
    affectedElementIsAny,
    configuration,
    configurationIsAny,
    elements,
    extendedCss,
    extendedCssIsAny,
    invalidConfiguration,
    moduleHasDefaultExport,
    subpathVersion,
    subpathVersionIsAny,
    validation,
    validationIsAny,
    version,
    versionIsAny,
};
