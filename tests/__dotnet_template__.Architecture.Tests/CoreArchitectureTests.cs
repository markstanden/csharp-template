using System.Reflection;
using __dotnet_template__.Adapters;
using __dotnet_template__.Core;
using NetArchTest.Rules;
using ArchitectureResult = NetArchTest.Rules.TestResult;

namespace __dotnet_template__.Architecture.Tests;

/// <summary>
/// Enforces the project-level direction and purity contract that the compiler
/// cannot express: Core owns decisions and ports, Adapters owns effects.
/// </summary>
public sealed class CoreArchitectureTests
{
    private static readonly Assembly _coreAssembly = typeof(Greeter).Assembly;
    private static readonly string _adaptersNamespace =
        typeof(TextWriterGreetingSink).Namespace
        ?? throw new InvalidOperationException("The adapters namespace is required.");

    // Why not use property here: the forbidden namespace list is a fixed policy
    // shape, not a law over generated inputs.
    [Theory]
    [InlineData("System.IO")]
    [InlineData("System.Net.Http")]
    [InlineData("System.Data")]
    [InlineData("System.Net.Sockets")]
    public void CoreTypes_InCoreAssembly_ReferenceNoForbiddenNamespace(string forbiddenNamespace)
    {
        // Act
        ArchitectureResult result = Types.InAssembly(_coreAssembly)
            .ShouldNot()
            .HaveDependencyOn(forbiddenNamespace)
            .GetResult();

        // Assert
        result.IsSuccessful.ShouldBeTrue(
            $"{forbiddenNamespace}: {string.Join(", ", result.FailingTypeNames ?? [])}");
    }

    [Fact]
    public void CoreTypes_InCoreAssembly_ReferenceNoAdapterTypes()
    {
        // Act
        ArchitectureResult result = Types.InAssembly(_coreAssembly)
            .ShouldNot()
            .HaveDependencyOn(_adaptersNamespace)
            .GetResult();

        // Assert
        result.IsSuccessful.ShouldBeTrue(
            string.Join(", ", result.FailingTypeNames ?? []));
    }
}
