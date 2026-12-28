using System.Collections.Generic;
using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;

#pragma warning disable xUnit1044 // MutationCase carries delegates for fixed in-process canary rows.

namespace __dotnet_template__.Core.Tests;

/// <summary>
/// The greeting-format family. The named cases in <see cref="GreeterTests"/>
/// pin the readable edges; the law covers any prefix and any non-whitespace name.
/// </summary>
public sealed class GreeterPropertyTests
{
    /// <summary>
    /// For any prefix and any name containing a non-whitespace character,
    /// greeting formats the prefix, name and punctuation without changing either.
    /// </summary>
    [Property(Arbitrary = [typeof(GreeterArbitraries)])]
    public static void Greet_ForAnyPrefixAndValidName_ReturnsFormattedGreeting(GreetingCase greeting)
    {
        // Arrange
        Greeter greeter = new(prefix: greeting.Prefix);
        string expected = $"{greeting.Prefix}, {greeting.Name}!";

        // Act
        bool formatted = HasExpectedGreeting(greeter.Greet, greeting.Name, expected);

        // Assert
        formatted.ShouldBeTrue(
            $"greeting {greeting.Name} with prefix {greeting.Prefix} must be {expected}");
    }

    /// <summary>
    /// The generator reaches one-character names, the shortest valid input.
    /// </summary>
    [Fact]
    public void ValidGreeting_reachesSingleCharacterNames()
    {
        // Act
        GreetingCase[] samples = Gen.Sample(
            GreeterArbitraries.ValidGreeting().Generator,
            200,
            new Rnd(1234567890UL, 987654321UL),
            50);

        // Assert
        samples.Any(sample => sample.Name.Length == 1)
            .ShouldBeTrue("the generator must reach single-character names");
    }

    /// <summary>
    /// The generator reaches non-ASCII names, not only the ASCII alphabet.
    /// </summary>
    [Fact]
    public void ValidGreeting_reachesNonAsciiNames()
    {
        // Act
        GreetingCase[] samples = Gen.Sample(
            GreeterArbitraries.ValidGreeting().Generator,
            200,
            new Rnd(1234567890UL, 987654321UL),
            50);

        // Assert
        samples.Any(sample => sample.Name.Any(character => character > 127))
            .ShouldBeTrue("the generator must reach non-ASCII names");
    }

    /// <summary>
    /// The generator reaches names containing whitespace around a
    /// non-whitespace character.
    /// </summary>
    [Fact]
    public void ValidGreeting_reachesWhitespaceBearingNames()
    {
        // Act
        GreetingCase[] samples = Gen.Sample(
            GreeterArbitraries.ValidGreeting().Generator,
            200,
            new Rnd(1234567890UL, 987654321UL),
            50);

        // Assert
        samples.Any(sample => sample.Name.Any(char.IsWhiteSpace))
            .ShouldBeTrue("the generator must reach whitespace-bearing names");
    }

    /// <summary>
    /// The canary matrix for the greeting-format law: a real greeter control
    /// row and a mutant that drops the exclamation mark.
    /// </summary>
    public static TheoryData<MutationCase> GreetMutations() =>
    [
        new MutationCase(
            "control: the real greeter formats prefix, name and punctuation",
            Expected: true,
            () => HasExpectedGreeting(new Greeter(prefix: "Hello").Greet, "World", "Hello, World!")),
        new MutationCase(
            "a greeter that drops the exclamation mark must fail the equality clause",
            Expected: false,
            () => HasExpectedGreeting(name => $"Hello, {name}", "World", "Hello, World!")),
    ];

    /// <summary>
    /// Proves the law's format clause rejects a mutant greeting while accepting
    /// the real implementation.
    /// </summary>
    [Theory]
    [MemberData(nameof(GreetMutations))]
    public void Greet_WhenTheImplementationIsMutated_IsFalsified(MutationCase mutation)
    {
        // Act
        bool verdict = mutation.Judge();

        // Assert
        verdict.ShouldBe(mutation.Expected, mutation.Because);
    }

    /// <summary>
    /// The greeting-format clause: the greeting equals the prefix, comma, space,
    /// verbatim name, and exclamation mark.
    /// </summary>
    private static bool HasExpectedGreeting(
        Func<string, string> greet,
        string name,
        string expected) =>
        greet(name) == expected;
}

/// <summary>
/// The generated greeting domain: a prefix of printable characters and a name
/// containing at least one non-whitespace character.
/// </summary>
public static class GreeterArbitraries
{
    private const string NameCharacters =
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.!?é漢";

    private const string WhitespaceCharacters = " \t\r\n\u00A0\u2003";

    /// <summary>
    /// Builds a greeting case from the documented domain, always containing a
    /// non-whitespace character, and shrinks names and prefixes toward shorter
    /// valid values.
    /// </summary>
    public static Arbitrary<GreetingCase> ValidGreeting()
    {
        Gen<char> prefixCharacter = Gen.Elements(
            [' ', '!', '?', 'H', 'e', 'l', 'o', 'W', 'r', 'd', 'é', '漢']);
        Gen<string> prefix = Gen.ArrayOf(prefixCharacter)
            .Select(characters => new string(characters));
        Gen<char> nameCoreCharacter = Gen.Elements(NameCharacters.ToCharArray());
        Gen<char> nameCharacter = Gen.Elements(
            (NameCharacters + WhitespaceCharacters).ToCharArray());
        Gen<string> leadingWhitespace = from length in Gen.Choose(0, 2)
                                        from characters in Gen.ArrayOf(
                                            Gen.Elements(WhitespaceCharacters.ToCharArray()),
                                            length)
                                        select new string(characters);
        Gen<string> remainingCharacters = from length in Gen.Choose(0, 8)
                                          from characters in Gen.ArrayOf(nameCharacter, length)
                                          select new string(characters);
        Gen<string> name = from leading in leadingWhitespace
                           from core in nameCoreCharacter
                           from rest in remainingCharacters
                           select $"{leading}{core}{rest}";
        Gen<GreetingCase> greeting = from generatedPrefix in prefix
                                     from generatedName in name
                                     select new GreetingCase(generatedPrefix, generatedName);
        return Arb.From(greeting, ShrinkGreeting);
    }

    /// <summary>Shrinks a greeting toward shorter valid names and an empty prefix.</summary>
    private static IEnumerable<GreetingCase> ShrinkGreeting(GreetingCase greeting)
    {
        for (int index = 0; index < greeting.Name.Length; index++)
        {
            if (greeting.Name.Length == 1)
            {
                break;
            }
            string shorter = greeting.Name.Remove(index, 1);
            if (shorter.Any(character => !char.IsWhiteSpace(character)))
            {
                yield return greeting with { Name = shorter };
            }
        }
        if (greeting.Prefix.Length > 0)
        {
            yield return greeting with { Prefix = string.Empty };
        }
    }
}

/// <summary>A generated greeting input: the prefix to use and the name to greet.</summary>
public sealed record GreetingCase(string Prefix, string Name);

/// <summary>
/// One row of the greeting-format canary: the judgement, the verdict it must
/// return, and the reason the verdict is expected.
/// </summary>
public sealed record MutationCase(string Because, bool Expected, Func<bool> Judge)
{
    /// <summary>Returns the reason so the runner names the failing case.</summary>
    public override string ToString() => Because;
}

#pragma warning restore xUnit1044
