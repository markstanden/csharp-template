using System.Collections.Generic;
using System.Globalization;

namespace __dotnet_template__.Core;

/// <summary>
/// Formats a greeting for one name.
/// </summary>
/// <remarks>
/// Interface names begin with <c>I</c> (IDE1006), and interface members omit
/// accessibility modifiers (IDE0040 applies to non-interface members).
/// </remarks>
public interface IGreetingFormatter
{
    /// <summary>
    /// Formats a greeting for <paramref name="name"/>.
    /// </summary>
    /// <param name="name">The name to greet.</param>
    /// <returns>The formatted greeting line.</returns>
    string Format(string name);
}

/// <summary>
/// Greeting options supplied through an object initializer.
/// </summary>
/// <remarks>
/// Auto-properties (IDE0032) and init-only setters keep the options immutable
/// after construction; object initializers (IDE0017) put each member on its own
/// line.
/// </remarks>
public sealed record GreetingOptions
{
    /// <summary>
    /// The prefix placed before the name.
    /// </summary>
    public string Prefix { get; init; } = string.Empty;

    /// <summary>
    /// The suffix placed after the name.
    /// </summary>
    public string Suffix { get; init; } = "!";

    /// <summary>
    /// Combines two option sets by joining their prefixes.
    /// </summary>
    /// <remarks>
    /// A single-line operator is expression-bodied (IDE0024); <see cref="Add"/>
    /// is the named alternative CA2225 requires, and the record's generated
    /// equality members satisfy S4050.
    /// </remarks>
    /// <param name="left">The left options.</param>
    /// <param name="right">The right options.</param>
    /// <returns>Options with the combined prefix and the right suffix.</returns>
    public static GreetingOptions operator +(
        GreetingOptions left,
        GreetingOptions right) =>
        Add(left, right);

    /// <summary>
    /// Combines two option sets without operator syntax.
    /// </summary>
    /// <param name="left">The left options.</param>
    /// <param name="right">The right options.</param>
    /// <returns>Options with the combined prefix and the right suffix.</returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown when <paramref name="left"/> or <paramref name="right"/> is null.
    /// </exception>
    public static GreetingOptions Add(
        GreetingOptions left,
        GreetingOptions right)
    {
        ArgumentNullException.ThrowIfNull(left);
        ArgumentNullException.ThrowIfNull(right);
        return new()
        {
            Prefix = $"{left.Prefix} {right.Prefix}",
            Suffix = right.Suffix,
        };
    }
}

/// <summary>
/// A worked example of the enforced .editorconfig style choices in the
/// greeting domain.
/// </summary>
/// <remarks>
/// This fake code is part of the template's sample domain: it exists so a new
/// project can see the house style in context, with each member naming the rule
/// it illustrates. Formatting rules are shown by the layout itself: usings sort
/// with System directives first, braces and control-flow keywords start on a
/// new line, switch labels and contents are indented, casts have no following
/// space, binary operators have spaces, and single-line statements stay on one
/// line.
/// </remarks>
public sealed class GreeterStyleExamples : IGreetingFormatter
{
    /// <summary>
    /// Constant fields are PascalCase (IDE1006).
    /// </summary>
    private const string DefaultPrefix = "Hello";

    /// <summary>
    /// Private fields are underscore-camelCase (IDE1006) and readonly when
    /// only the constructor writes them (IDE0044).
    /// </summary>
    private readonly string _prefix;

    /// <summary>
    /// Mutable private state demonstrates the same underscore-camelCase field
    /// naming (IDE1006) without requiring readonly (IDE0044).
    /// </summary>
    private string _suffix = "!";

    /// <summary>
    /// Creates an example greeter whose messages start with
    /// <paramref name="prefix"/>.
    /// </summary>
    /// <remarks>
    /// Constructors stay block-bodied (IDE0021), declare explicit accessibility
    /// (IDE0040), assign a readonly field directly without a redundant
    /// <c>this.</c> qualifier (IDE0003), and use the default parameter value
    /// rather than repeating the constant.
    /// </remarks>
    /// <param name="prefix">
    /// The text placed before the comma; must contain a non-whitespace
    /// character.
    /// </param>
    /// <exception cref="ArgumentException">
    /// Thrown when <paramref name="prefix"/> is null, empty, or whitespace only.
    /// </exception>
    public GreeterStyleExamples(string prefix = DefaultPrefix)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(prefix);
        _prefix = prefix;
    }

    /// <summary>
    /// A changeable label used by the style examples.
    /// </summary>
    /// <remarks>
    /// A compiler-generated auto-property (IDE0032) with an explicit string
    /// type (IDE0008) and <c>string.Empty</c> keyword access (IDE0049).
    /// </remarks>
    public string Tag { get; set; } = string.Empty;

    /// <summary>
    /// The configured prefix.
    /// </summary>
    /// <remarks>
    /// An expression-bodied property (IDE0025) reading the private field
    /// without a <c>this.</c> qualifier (IDE0003); the call keeps it a real
    /// expression rather than an auto-property (IDE0032).
    /// </remarks>
    public string Prefix => _prefix.Trim();

    /// <summary>
    /// The configured suffix.
    /// </summary>
    /// <remarks>
    /// Expression-bodied accessors (IDE0027); trimming the assigned value
    /// keeps the accessor logic explicit rather than an auto-property
    /// (IDE0032).
    /// </remarks>
    /// <exception cref="ArgumentNullException">
    /// Thrown when the assigned value is null.
    /// </exception>
    public string Suffix
    {
        get => _suffix;
        set => _suffix = (value ?? throw new ArgumentNullException(nameof(value))).Trim();
    }

    /// <summary>
    /// Reads one character from the prefix.
    /// </summary>
    /// <remarks>
    /// An expression-bodied indexer (IDE0026) and a predefined <c>char</c>
    /// type (IDE0049).
    /// </remarks>
    /// <param name="index">The zero-based character position in the prefix.</param>
    /// <returns>The character at <paramref name="index"/>.</returns>
    public char this[int index] => _prefix[index];

    /// <summary>
    /// Formats a greeting for <paramref name="name"/>.
    /// </summary>
    /// <remarks>
    /// A single-line method is expression-bodied (IDE0022) with an explicit
    /// return type (IDE0008).
    /// </remarks>
    /// <param name="name">The name to greet.</param>
    /// <returns>The prefix, comma, space, verbatim name, and current suffix.</returns>
    public string Format(string name) => $"{_prefix}, {name}{_suffix}";

    /// <summary>
    /// Builds a greeting from a local constant.
    /// </summary>
    /// <remarks>
    /// Local constants are camelCase (IDE1006), while local variables use
    /// explicit types instead of <c>var</c> (IDE0008).
    /// </remarks>
    /// <param name="name">The name to greet.</param>
    /// <returns>The greeting line built with the local constant.</returns>
    public static string LocalGreeting(string name)
    {
        const string salutation = "Greetings";
        string greeting = $"{salutation}, {name}!";
        return greeting;
    }

    /// <summary>
    /// Unboxes a numeric value.
    /// </summary>
    /// <remarks>
    /// A cast has no following space (<c>csharp_space_after_cast</c>).
    /// </remarks>
    /// <param name="value">The boxed integer.</param>
    /// <returns>The unboxed integer.</returns>
    public static int CastToCount(object value) => (int)value;

    /// <summary>
    /// Chooses the formal or casual style.
    /// </summary>
    /// <remarks>
    /// Control-flow blocks always use braces (IDE0011), and <c>else</c> starts
    /// on its own line (<c>csharp_new_line_before_else</c>).
    /// </remarks>
    /// <param name="formal">Whether to select the formal style.</param>
    public void ChooseStyle(bool formal)
    {
        if (formal)
        {
            _suffix = ".";
        }
        else
        {
            Tag = "casual";
        }
    }

    /// <summary>
    /// Compares two weighted scores.
    /// </summary>
    /// <remarks>
    /// Arithmetic, relational, and other binary operators carry the explicit
    /// parentheses that <c>always_for_clarity</c> asks for (IDE0048), while
    /// plain member access has no unnecessary parentheses (IDE0047).
    /// </remarks>
    /// <param name="left">The left score.</param>
    /// <param name="right">The right score.</param>
    /// <returns>True when the weighted scores match the clarity rule.</returns>
    public static bool IsWeightedMatch(int left, int right)
    {
        int weighted = left + (right * 2);
        bool matched = (left == right) || (weighted > 0);
        return matched && (weighted > 0);
    }

    /// <summary>
    /// Creates greeting options with an object initializer.
    /// </summary>
    /// <remarks>
    /// Object initializers (IDE0017) place each member on a new line
    /// (<c>csharp_new_line_before_members_in_object_initializers</c>).
    /// </remarks>
    /// <param name="prefix">The prefix to configure.</param>
    /// <returns>The configured options.</returns>
    public static GreetingOptions CreateOptions(string prefix) =>
        new()
        {
            Prefix = prefix,
            Suffix = "!",
        };

    /// <summary>
    /// Lists the sample prefix aliases.
    /// </summary>
    /// <remarks>
    /// A dictionary collection initializer (IDE0028) with an explicit generic
    /// type argument and predefined <c>string</c> type (IDE0049).
    /// </remarks>
    /// <returns>The sample prefix aliases.</returns>
    public static IReadOnlyDictionary<string, string> PrefixAliases() =>
        new Dictionary<string, string>
        {
            ["Hello"] = "Hi",
            ["Welcome"] = "Good day",
        };

    /// <summary>
    /// Joins the elements of a named tuple.
    /// </summary>
    /// <remarks>
    /// The tuple element names are explicit on the declaration (IDE0033) and
    /// inferred from the local variable names on the construction (IDE0037)
    /// instead of repeating <c>Prefix: prefix</c>.
    /// </remarks>
    /// <param name="prefix">The greeting prefix.</param>
    /// <param name="name">The greeting name.</param>
    /// <returns>The tuple's prefix and name separated by a space.</returns>
    public static string JoinTuple(string prefix, string name)
    {
        (string Prefix, string Name) pair = (prefix, name);
        return $"{pair.Prefix} {pair.Name}";
    }

    /// <summary>
    /// Describes a prefix and name through an anonymous type.
    /// </summary>
    /// <remarks>
    /// Anonymous type member names are inferred from the local variables
    /// (IDE0037).
    /// </remarks>
    /// <param name="prefix">The greeting prefix.</param>
    /// <param name="name">The greeting name.</param>
    /// <returns>The anonymous type's description.</returns>
    public static string AnonymousSummary(string prefix, string name)
    {
        object pair = new { prefix, name };
        return pair.ToString()!;
    }

    /// <summary>
    /// Reads the candidate length when a candidate is supplied.
    /// </summary>
    /// <remarks>
    /// Null propagation uses the null-conditional operator (IDE0031).
    /// </remarks>
    /// <param name="candidate">An optional prefix.</param>
    /// <returns>The candidate length, or null when it is absent.</returns>
    public static int? CandidateLength(string? candidate) => candidate?.Length;

    /// <summary>
    /// Reports whether a value is null.
    /// </summary>
    /// <remarks>
    /// Use the <c>is null</c> pattern instead of <c>ReferenceEquals</c>
    /// (IDE0041).
    /// </remarks>
    /// <param name="value">The value to inspect.</param>
    /// <returns>True when <paramref name="value"/> is null.</returns>
    public static bool IsMissing(string? value) => value is null;

    /// <summary>
    /// Resolves an optional candidate against the configured prefix.
    /// </summary>
    /// <remarks>
    /// The null-coalescing operator supplies the fallback (IDE0029).
    /// </remarks>
    /// <param name="candidate">An optional prefix.</param>
    /// <returns>The candidate, or the configured prefix when it is null.</returns>
    public string ResolvePrefix(string? candidate) => candidate ?? _prefix;

    /// <summary>
    /// Requires a non-null text value.
    /// </summary>
    /// <remarks>
    /// A throw expression keeps the null check compact (IDE0016).
    /// </remarks>
    /// <param name="text">The required text.</param>
    /// <returns>The supplied text.</returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown when <paramref name="text"/> is null.
    /// </exception>
    public static string RequireText(string? text) =>
        text ?? throw new ArgumentNullException(nameof(text));

    /// <summary>
    /// Assigns a label from two choices.
    /// </summary>
    /// <remarks>
    /// A conditional expression replaces an if/else assignment (IDE0045).
    /// </remarks>
    /// <param name="formal">Whether to select the formal label.</param>
    /// <returns>The selected label.</returns>
    public static string AssignLabel(bool formal)
    {
        string label = formal ? "Dear" : "Hi";
        return label;
    }

    /// <summary>
    /// Returns a greeting from two choices.
    /// </summary>
    /// <remarks>
    /// A conditional expression replaces an if/else return (IDE0046).
    /// </remarks>
    /// <param name="formal">Whether to select the formal greeting.</param>
    /// <returns>The selected greeting.</returns>
    public static string ReturnGreeting(bool formal) =>
        formal ? "Good day" : "Hello";

    /// <summary>
    /// Reads the text length when a value is a string.
    /// </summary>
    /// <remarks>
    /// Pattern matching replaces an is/cast pair (IDE0020) and an as/null
    /// check (IDE0019).
    /// </remarks>
    /// <param name="value">The value to classify.</param>
    /// <returns>The text length for a string, otherwise zero.</returns>
    public static int TextLength(object? value)
    {
        if (value is string text)
        {
            return text.Length;
        }
        return 0;
    }

    /// <summary>
    /// Parses an integer count.
    /// </summary>
    /// <remarks>
    /// The out variable is declared inline (IDE0018), and the culture is
    /// explicit (CA1305) with predefined types (IDE0049).
    /// </remarks>
    /// <param name="text">The text to parse.</param>
    /// <returns>The parsed count, or zero when parsing fails.</returns>
    public static int ParseCount(string text) =>
        int.TryParse(
            text,
            NumberStyles.Integer,
            CultureInfo.InvariantCulture,
            out int count)
            ? count
            : 0;

    /// <summary>
    /// Invokes an optional greeting factory.
    /// </summary>
    /// <remarks>
    /// Delegate invocation uses the null-conditional operator (IDE1005) and a
    /// null-coalescing fallback (IDE0029).
    /// </remarks>
    /// <param name="greeting">The optional greeting factory.</param>
    /// <returns>The greeting it produces, or an empty string.</returns>
    public static string InvokeGreeting(Func<string>? greeting) =>
        greeting?.Invoke() ?? string.Empty;

    /// <summary>
    /// Decorates a name with an exclamation mark.
    /// </summary>
    /// <remarks>
    /// Lambdas are expression-bodied (IDE0053).
    /// </remarks>
    /// <param name="name">The name to decorate.</param>
    /// <returns>The decorated name.</returns>
    public static string DecorateName(string name) =>
        InvokeGreeting(() => $"{name}!");

    /// <summary>
    /// Builds a greeting inside a local function.
    /// </summary>
    /// <remarks>
    /// Local functions stay block-bodied (IDE0061).
    /// </remarks>
    /// <param name="name">The name to greet.</param>
    /// <returns>The greeting produced by the local function.</returns>
    public static string LocalFunctionGreeting(string name)
    {
        string build()
        {
            return $"Hello, {name}!";
        }

        return build();
    }

    /// <summary>
    /// Filters names to those longer than three characters.
    /// </summary>
    /// <remarks>
    /// Each query clause starts on a new line
    /// (<c>csharp_new_line_between_query_expression_clauses</c>).
    /// </remarks>
    /// <param name="names">The names to filter.</param>
    /// <returns>The names longer than three characters.</returns>
    public static IReadOnlyList<string> LongNames(IReadOnlyList<string> names)
    {
        IEnumerable<string> longNames =
            from name in names
            where name.Length > 3
            select name;
        return [.. longNames];
    }

    /// <summary>
    /// Describes a numeric code by updating the example state.
    /// </summary>
    /// <remarks>
    /// Switch labels and their contents use the configured indentation
    /// (<c>csharp_indent_switch_labels</c>,
    /// <c>csharp_indent_case_contents</c>); the side effects keep it a switch
    /// statement rather than a switch expression (IDE0066).
    /// </remarks>
    /// <param name="code">The code to describe.</param>
    public void DescribeCode(int code)
    {
        switch (code)
        {
            case 0:
                _suffix = "zero";
                break;
            default:
                Tag = "other";
                break;
        }
    }

    /// <summary>
    /// Invokes a greeting factory with a fallback on failure.
    /// </summary>
    /// <remarks>
    /// <c>catch</c> and <c>finally</c> start on new lines
    /// (<c>csharp_new_line_before_catch</c>,
    /// <c>csharp_new_line_before_finally</c>).
    /// </remarks>
    /// <param name="factory">The greeting factory.</param>
    /// <returns>The produced greeting, or the fallback.</returns>
    /// <exception cref="ArgumentNullException">
    /// Thrown when <paramref name="factory"/> is null.
    /// </exception>
    public string SafeInvoke(Func<string> factory)
    {
        ArgumentNullException.ThrowIfNull(factory);
        string result = string.Empty;
        try
        {
            result = factory();
        }
        catch (InvalidOperationException)
        {
            result = "fallback";
        }
        finally
        {
            Tag = result;
        }
        return result;
    }
}
