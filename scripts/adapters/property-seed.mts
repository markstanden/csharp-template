import fc from "fast-check";

import { resolveSeed } from "../core/property-seed.mts";
import { processEnvironment } from "./env.mts";
import { writeStderr } from "./process.mts";
import { randomUnit } from "./random.mts";

/**
 * This run's seed. Every property asserts with it; a failure is reproducible
 * by rerunning with `PROPERTY_SEED=<seed>`.
 */
export const PROPERTY_SEED = resolveSeed({
    env: processEnvironment(),
    random: randomUnit,
});

writeStderr(`property seed: ${PROPERTY_SEED}\n`);

// Backstop: a property that forgets its explicit seed still inherits the
// channel instead of flaking CI on a fresh seed.
fc.configureGlobal({ seed: PROPERTY_SEED });
