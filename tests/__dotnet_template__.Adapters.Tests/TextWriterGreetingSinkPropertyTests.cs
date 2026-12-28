using System.Collections.Generic;
using __dotnet_template__.Adapters;
using FsCheck;
using FsCheck.Fluent;
using FsCheck.Xunit;

#pragma warning disable xUnit1044 // MutationCase carries delegates for fixed in-process canary rows.

namespace __dotnet_template__.Adapters.Tests;

/// <summary>
/// The greeting-sink contract. The named cases in
/// <see cref="TextWriterGreetingSinkTests"/> pin the readable edges; the law
/// covers any non-null message.
/// </summary>
public sealed class TextWriterGreetingSinkPropertyTests
{
    /// <summary>
    /// For any non-null message, the sink writes the message followed by the
    /// writer's newline without changing it.
    /// </summary>
    [Property(Arbitrary = [typeof(MessageArbitraries)])]
    public void Write_ForAnyMessage_WritesMessageFollowedByNewLine(string message)
    {
        // Act
        bool written = IsWrittenAsLine(
            (writer, text) => new TextWriterGreetingSink(writer).Write(text),
            message);

        // Assert
        written.ShouldBeTrue($"message {message} must be written as a single line");
    }

    /// <summary>
    /// The generator reaches the empty message and newline-bearing messages.
    /// </summary>
    [Fact]
    public void MessageArbitrary_reachesEmptyAndMultilineMessages()
    {
        // Act
        IReadOnlyList<string> samples = Gen.Sample(
            MessageArbitraries.AnyMessage().Generator,
            200,
            new Rnd(1234567890UL, 987654321UL),
            50);

        // Assert
        samples.Contains(string.Empty)
            .ShouldBeTrue("the generator must reach the empty message");
        samples.Any(sample => sample.Any(character => character == '\n'))
            .ShouldBeTrue("the generator must reach a newline-bearing message");
    }

    /// <summary>
    /// The canary matrix for the greeting-sink law: a real sink control row and
    /// mutants that drop or alter the newline-terminated line.
    /// </summary>
    public static TheoryData<MutationCase> WriteMutations() =>
    [
        new MutationCase(
            "control: the real sink writes the message followed by the newline",
            Expected: true,
            () => IsWrittenAsLine(
                (writer, text) => new TextWriterGreetingSink(writer).Write(text),
                "Hello, World!")),
        new MutationCase(
            "a sink that drops the newline must fail the equality clause",
            Expected: false,
            () => IsWrittenAsLine(
                (writer, text) => writer.Write(text),
                "Hello, World!")),
        new MutationCase(
            "a sink that prefixes the message must fail the equality clause",
            Expected: false,
            () => IsWrittenAsLine(
                (writer, text) => writer.WriteLine($"!{text}"),
                "Hello, World!")),
    ];

    /// <summary>
    /// Proves the law's line clause rejects mutant sink behaviour while
    /// accepting the real implementation.
    /// </summary>
    [Theory]
    [MemberData(nameof(WriteMutations))]
    public void Write_WhenTheImplementationIsMutated_IsFalsified(MutationCase mutation)
    {
        // Act
        bool verdict = mutation.Judge();

        // Assert
        verdict.ShouldBe(mutation.Expected, mutation.Because);
    }

    /// <summary>
    /// The line clause: the writer receives the verbatim message and one
    /// newline, and nothing else.
    /// </summary>
    private static bool IsWrittenAsLine(
        Action<TextWriter, string> write,
        string message)
    {
        using StringWriter writer = new() { NewLine = "\n" };
        write(writer, message);
        return writer.ToString() == $"{message}\n";
    }
}

/// <summary>
/// The generated message domain: any non-null string drawn from printable
/// characters, whitespace and non-ASCII text.
/// </summary>
public static class MessageArbitraries
{
    private const string MessageCharacters =
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.!? \n\r\té漢";

    /// <summary>
    /// Builds any non-null message, including the empty message, and shrinks
    /// messages toward shorter values.
    /// </summary>
    public static Arbitrary<string> AnyMessage()
    {
        Gen<char> character = Gen.Elements(MessageCharacters.ToCharArray());
        Gen<string> message = from length in Gen.Choose(0, 16)
                              from characters in Gen.ArrayOf(character, length)
                              select new string(characters);
        return Arb.From(message, ShrinkMessage);
    }

    /// <summary>Shrinks a message toward shorter values.</summary>
    private static IEnumerable<string> ShrinkMessage(string message)
    {
        if (message.Length > 0)
        {
            yield return message[..^1];
        }
    }
}

/// <summary>
/// One row of the greeting-sink canary: the judgement, the verdict it must
/// return, and the reason the verdict is expected.
/// </summary>
public sealed record MutationCase(string Because, bool Expected, Func<bool> Judge)
{
    /// <summary>Returns the reason so the runner names the failing case.</summary>
    public override string ToString() => Because;
}

#pragma warning restore xUnit1044
