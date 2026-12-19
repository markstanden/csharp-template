using __dotnet_template__.Core;

namespace __dotnet_template__.Adapters;

/// <summary>
/// Writes greeting lines to an injected <see cref="TextWriter"/>.
/// </summary>
public sealed class TextWriterGreetingSink : IGreetingSink
{
    private readonly TextWriter _writer;
    private readonly string? _lineEnding;

    /// <summary>
    /// Creates a sink that writes each greeting line to <paramref name="writer"/>.
    /// </summary>
    /// <param name="writer">The writer that receives the greeting lines.</param>
    /// <param name="lineEnding">
    /// The terminator written after each message; defaults to the writer's
    /// <see cref="TextWriter.NewLine"/> when omitted or null.
    /// </param>
    /// <exception cref="ArgumentNullException">
    /// Thrown when <paramref name="writer"/> is null.
    /// </exception>
    public TextWriterGreetingSink(TextWriter writer, string? lineEnding = null)
    {
        ArgumentNullException.ThrowIfNull(writer);
        _writer = writer;
        _lineEnding = lineEnding;
    }

    /// <inheritdoc />
    public void Write(string message)
    {
        ArgumentNullException.ThrowIfNull(message);
        _writer.Write(message);
        _writer.Write(_lineEnding ?? _writer.NewLine);
    }
}
