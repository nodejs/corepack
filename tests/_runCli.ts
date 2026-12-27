import type {PortablePath} from '@yarnpkg/fslib';
import {npath}             from '@yarnpkg/fslib';
import {spawn}             from 'child_process';
import * as path           from 'path';
import {pathToFileURL}     from 'url';

const yarnNodeWarning = /^warning You are using Node "[^"]+" which is not supported and may encounter bugs or unexpected behavior\. Yarn supports the following semver range: "[^"]+"\r?\n/m;

export async function runCli(cwd: PortablePath, argv: Array<string>, withCustomRegistry?: boolean, extraNodeArgs: Array<string> = []): Promise<{exitCode: number | null, stdout: string, stderr: string}> {
  const out: Array<Buffer> = [];
  const err: Array<Buffer> = [];

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [`--no-warnings`, ...extraNodeArgs, ...(withCustomRegistry ? [`--import`, pathToFileURL(path.join(__dirname, `_registryServer.mjs`)) as any as string] : [`-r`, require.resolve(`./recordRequests.js`)]), require.resolve(`../dist/corepack.js`), ...argv], {
      cwd: npath.fromPortablePath(cwd),
      env: process.env,
      stdio: `pipe`,
    });

    child.stdout.on(`data`, chunk => {
      out.push(chunk);
    });

    child.stderr.on(`data`, chunk => {
      err.push(chunk);
    });

    child.on(`error`, error => {
      reject(error);
    });

    child.on(`close`, exitCode => {
      resolve({
        exitCode,
        stdout: Buffer.concat(out).toString(),
        stderr: Buffer.concat(err).toString().replace(yarnNodeWarning, ``),
      });
    });
  });
}
