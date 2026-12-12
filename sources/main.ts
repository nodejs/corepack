import {Builtins, Cli}                from 'clipanion';
import type {UsageError, BaseContext} from 'clipanion';

import pJSON                          from '../package.json' with {type: 'json'};

import type {PackageManagerRequest}   from './Engine.ts';
import {Engine}                       from './Engine.ts';
import {CacheCommand}                 from './commands/Cache.ts';
import {DisableCommand}               from './commands/Disable.ts';
import {EnableCommand}                from './commands/Enable.ts';
import {InstallGlobalCommand}         from './commands/InstallGlobal.ts';
import {InstallLocalCommand}          from './commands/InstallLocal.ts';
import {PackCommand}                  from './commands/Pack.ts';
import {UpCommand}                    from './commands/Up.ts';
import {UseCommand}                   from './commands/Use.ts';
import {HydrateCommand}               from './commands/deprecated/Hydrate.ts';
import {PrepareCommand}               from './commands/deprecated/Prepare.ts';

export type CustomContext = {cwd: string, engine: Engine};
export type Context = BaseContext & CustomContext;

const {version: corepackVersion} = pJSON;

class CorepackCli extends Cli<Context> {
  usage(...args: Parameters<Cli<Context>[`usage`]>) {
    const usage = super.usage(...args);
    if (args[0] != null)
      return usage;

    return `${usage}\nPackage manager commands\n\n` +
      `  corepack <binary>[@<version>] [...args]\n` +
      `    Run a package manager command without installing its shims.\n\n` +
      `    Available binaries: npm, npx, pnpm, pnpx, yarn, yarnpkg.\n` +
      `    For example: corepack pnpm install\n`;
  }
}

function getPackageManagerRequestFromCli(parameter: string | undefined, engine: Engine): PackageManagerRequest | null {
  if (!parameter)
    return null;

  const match = parameter.match(/^([^@]*)(?:@(.*))?$/);
  if (!match)
    return null;

  const [, binaryName, binaryVersion] = match;
  const packageManager = engine.getPackageManagerFor(binaryName)!;

  if (packageManager == null && binaryVersion == null) return null;

  return {
    packageManager,
    binaryName,
    binaryVersion: binaryVersion || null,
  };
}

function isUsageError(error: any): error is UsageError {
  return error?.name === `UsageError`;
}

export async function runMain(argv: Array<string>) {
  const engine = new Engine();

  const [firstArg, ...restArgs] = argv;
  const request = getPackageManagerRequestFromCli(firstArg, engine);

  if (!request) {
    // If the first argument doesn't match any supported package manager, we fallback to the standard Corepack CLI
    const cli = new CorepackCli({
      binaryLabel: `Corepack`,
      binaryName: `corepack`,
      binaryVersion: corepackVersion,
    });

    cli.register(Builtins.HelpCommand);
    cli.register(Builtins.VersionCommand);

    cli.register(CacheCommand);
    cli.register(DisableCommand);
    cli.register(EnableCommand);
    cli.register(InstallGlobalCommand);
    cli.register(InstallLocalCommand);
    cli.register(PackCommand);
    cli.register(UpCommand);
    cli.register(UseCommand);

    // Deprecated commands
    cli.register(HydrateCommand);
    cli.register(PrepareCommand);

    const context = {
      ...Cli.defaultContext,
      cwd: process.cwd(),
      engine,
    };

    const code = await cli.run(argv, context);

    if (code !== 0) {
      process.exitCode ??= code;
    }
  } else {
    try {
      await engine.executePackageManagerRequest(request, {
        cwd: process.cwd(),
        args: restArgs,
      });
    } catch (error) {
      if (isUsageError(error)) {
        console.error(error.message);
        process.exit(1);
      }
      throw error;
    }
  }
}
