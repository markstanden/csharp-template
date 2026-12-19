import assert from "node:assert/strict";
import { test } from "node:test";

import { processEnvironment } from "./env.mts";

// Why use ambient-environment here: the adapter's contract is reading process.env; the test sets and restores one sentinel variable.
test("processEnvironment_SentinelVariable_IsIncludedInCopy", () => {
    // Arrange
    const previous = process.env.TEMPLATE_ENV_ADAPTER_TEST;
    process.env.TEMPLATE_ENV_ADAPTER_TEST = "sentinel";
    try {
        // Act
        const environment = processEnvironment();

        // Assert
        assert.deepEqual(
            {
                sentinel: environment.TEMPLATE_ENV_ADAPTER_TEST,
                distinctFromProcessEnv: environment !== process.env,
            },
            { sentinel: "sentinel", distinctFromProcessEnv: true },
        );
    } finally {
        if (previous === undefined) {
            delete process.env.TEMPLATE_ENV_ADAPTER_TEST;
        } else {
            process.env.TEMPLATE_ENV_ADAPTER_TEST = previous;
        }
    }
});
