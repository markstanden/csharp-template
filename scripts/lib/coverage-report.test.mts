import assert from "node:assert/strict";
import { test } from "node:test";

import { normaliseCoberturaPaths } from "./coverage-report.mts";

/**
 * One coverlet Cobertura report with a single class filename.
 *
 * @param source Root written in `<sources>`.
 * @param fileName Filename written on the class.
 * @returns A minimal Cobertura XML document.
 */
function reportWith(source: string, fileName: string): string {
    return (
        `<?xml version="1.0"?><coverage><sources><source>${source}</source></sources>` +
        `<packages><package name="P"><classes>` +
        `<class name="P.Greeter" filename="${fileName}"><lines><line number="1" hits="1"/></lines></class>` +
        `</classes></package></packages></coverage>`
    );
}

test("normaliseCoberturaPaths_RootRelativeCoverletPath_IsRebasedOnTheRepo", () => {
    // Arrange
    const xml = reportWith(
        "/",
        "home/mark/repos/csharp-template/src/Core/Greeter.cs",
    );

    // Act
    const normalised = normaliseCoberturaPaths(
        xml,
        "/home/mark/repos/csharp-template",
    );

    // Assert
    assert.match(normalised, /filename="src\/Core\/Greeter\.cs"/u);
});

test("normaliseCoberturaPaths_ContainerRepoPath_IsRebasedOnTheRepo", () => {
    // Arrange
    const xml = reportWith("/", "repo/src/Core/Greeter.cs");

    // Act
    const normalised = normaliseCoberturaPaths(xml, "/repo");

    // Assert
    assert.match(normalised, /filename="src\/Core\/Greeter\.cs"/u);
});

test("normaliseCoberturaPaths_AbsoluteFilePath_IsRebasedOnTheRepo", () => {
    // Arrange
    const xml = reportWith("/unused", "/repo/src/Core/Greeter.cs");

    // Act
    const normalised = normaliseCoberturaPaths(xml, "/repo");

    // Assert
    assert.match(normalised, /filename="src\/Core\/Greeter\.cs"/u);
});

test("normaliseCoberturaPaths_FileNameWithoutSourceRoot_IsRebasedOnTheRepo", () => {
    // Arrange
    const xml = reportWith("/repo", "src/Core/Greeter.cs");

    // Act
    const normalised = normaliseCoberturaPaths(xml, "/repo");

    // Assert
    assert.match(normalised, /filename="src\/Core\/Greeter\.cs"/u);
});

test("normaliseCoberturaPaths_XmlEscapedFileName_IsPreserved", () => {
    // Arrange
    const xml = reportWith("/repo", "src/A&amp;B/Core.cs");

    // Act
    const normalised = normaliseCoberturaPaths(xml, "/repo");

    // Assert
    assert.match(normalised, /filename="src\/A&amp;B\/Core\.cs"/u);
});
