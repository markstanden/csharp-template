namespace __dotnet_template__.Core;

/// <summary>
/// Formats greeting messages with a fixed prefix.
/// </summary>
public sealed class Greeter
{
    private readonly string _prefix;

    /// <summary>
    /// Creates a greeter whose messages start with <paramref name="prefix"/>.
    /// </summary>
    /// <param name="prefix">The text placed before the comma; defaults to "Hello".</param>
    public Greeter(string prefix = "Hello")
    {
        _prefix = prefix;
    }

    /// <summary>
    /// Formats a greeting for a non-whitespace name.
    /// </summary>
    /// <param name="name">The name to address; must contain a non-whitespace character.</param>
    /// <returns>The prefix, a comma and space, the verbatim name, and an exclamation mark.</returns>
    /// <exception cref="ArgumentException">
    /// Thrown when <paramref name="name"/> is null, empty, or whitespace only.
    /// </exception>
    public string Greet(string name)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(name);

        return $"{_prefix}, {name}!";
    }
}
