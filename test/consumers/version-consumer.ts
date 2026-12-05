import { getBuildVersion } from '../../tools/build-version';
import {
    createFixture,
    packAndInstallPackage,
    removeFixture,
    runCommand,
} from './utils';

/**
 * Runs the runtime checks for the `/version` subpath.
 *
 * The fixture imports `@adguard/extended-css/version` from an ES module and
 * from a CommonJS module. This loads `version.esm.mjs` and `version.cjs.js`
 * through the `exports` map. Each check compares the loaded value with the
 * build version.
 */
export const runVersionConsumer = (): void => {
    const fixtureDir = createFixture('version');

    try {
        packAndInstallPackage(fixtureDir);

        const expectedVersion = getBuildVersion();
        runCommand(process.execPath, ['check-version.mjs', expectedVersion], fixtureDir);
        runCommand(process.execPath, ['check-version.cjs', expectedVersion], fixtureDir);

        console.log('[consumers] Version subpath loaded from ESM and CommonJS.');
    } finally {
        removeFixture(fixtureDir);
    }
};
