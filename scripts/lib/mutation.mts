#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    entryArgs,
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { createCommandRunner } from "../adapters/subprocess.mts";
import { runMutationCli, type MutationEnvironment } from "../core/mutation.mts";
import { joinPath } from "../core/paths.mts";

function createEnvironment(metaUrl: string): MutationEnvironment {
    const root = repoRootFromModule(metaUrl);
    return {
        root,
        targets: [
            {
                name: "Core",
                testProjectDir: joinPath(
                    root,
                    "tests/__dotnet_template__.Core.Tests",
                ),
                configPath: joinPath(root, "tools/mutation/stryker-core.json"),
                outputDir: joinPath(root, ".mutation-testing/core"),
            },
            {
                name: "Adapters",
                testProjectDir: joinPath(
                    root,
                    "tests/__dotnet_template__.Adapters.Tests",
                ),
                configPath: joinPath(
                    root,
                    "tools/mutation/stryker-adapters.json",
                ),
                outputDir: joinPath(root, ".mutation-testing/adapters"),
            },
        ],
        env: processEnvironment(),
        runner: createCommandRunner(),
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    };
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(
        runMutationCli(createEnvironment(import.meta.url), entryArgs()),
    );
}
