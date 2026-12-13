import {npath, ppath, xfs}    from '@yarnpkg/fslib';
import {describe, expect, it} from 'vitest';

import {getInstallFolder}     from '../sources/folderUtils.ts';

import {runCli}               from './_runCli.ts';

describe.each([`clean`, `clear`])(`cache %s`, command => {
  it(`removes installed releases and saved defaults without deleting unrelated files`, async () => {
    await xfs.mktempPromise(async cwd => {
      const home = ppath.join(cwd, `cache`);
      process.env.COREPACK_HOME = npath.fromPortablePath(home);
      const installFolder = npath.toPortablePath(getInstallFolder());
      await xfs.mkdirPromise(ppath.join(installFolder, `yarn`, `1.22.4`), {recursive: true});
      await xfs.writeJsonPromise(ppath.join(home, `lastKnownGood.json`), {yarn: `1.22.4`});
      await xfs.writeFilePromise(ppath.join(home, `unrelated.txt`), `keep me`);

      await expect(runCli(cwd, [`cache`, command])).resolves.toEqual({
        exitCode: 0,
        stdout: ``,
        stderr: ``,
      });
      await expect(xfs.readdirPromise(home)).resolves.toEqual([`unrelated.txt`]);
      await expect(xfs.readFilePromise(ppath.join(home, `unrelated.txt`), `utf8`)).resolves.toBe(`keep me`);

      await expect(runCli(cwd, [`cache`, command])).resolves.toEqual({
        exitCode: 0,
        stdout: ``,
        stderr: ``,
      });
    });
  });

  it(`succeeds when the cache directory does not exist`, async () => {
    await xfs.mktempPromise(async cwd => {
      const home = ppath.join(cwd, `cache`);
      process.env.COREPACK_HOME = npath.fromPortablePath(home);

      await expect(runCli(cwd, [`cache`, command])).resolves.toEqual({
        exitCode: 0,
        stdout: ``,
        stderr: ``,
      });
      await expect(xfs.existsPromise(home)).resolves.toBe(false);
    });
  });
});
