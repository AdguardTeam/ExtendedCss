'use strict';

const assert = require('node:assert/strict');

const { EXTENDED_CSS_VERSION } = require('@adguard/extended-css/version');

const expectedVersion = process.argv[2];

assert.equal(typeof expectedVersion, 'string', 'The harness must pass the expected version.');
assert.ok(expectedVersion.length > 0, 'The expected version must not be empty.');
assert.notEqual(
    EXTENDED_CSS_VERSION,
    '__EXTENDED_CSS_VERSION__',
    'The build must replace the version placeholder.',
);
assert.equal(
    EXTENDED_CSS_VERSION,
    expectedVersion,
    'The version subpath must return the build version.',
);

console.log(`[consumers] version CommonJS require passed: ${EXTENDED_CSS_VERSION}`);
