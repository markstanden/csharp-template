using System.Collections.Generic;
using __dotnet_template__.Core;

namespace __dotnet_template__.Core.Tests;

public sealed class GreeterStyleExamplesTests
{
    [Fact]
    public static void Format_Name_ReturnsPrefixedGreeting()
    {
        // Arrange
        GreeterStyleExamples formatter = new(prefix: "Hi");

        // Act
        string result = formatter.Format("Ada");

        // Assert
        result.ShouldBe("Hi, Ada!");
    }

    [Fact]
    public static void Prefix_ConfiguredPrefix_ReturnsPrefix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Welcome");

        // Act
        string prefix = examples.Prefix;

        // Assert
        prefix.ShouldBe("Welcome");
    }

    [Fact]
    public static void Suffix_WhenSet_ReturnsConfiguredSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi") { Suffix = "." };

        // Act
        string suffix = examples.Suffix;

        // Assert
        suffix.ShouldBe(".");
    }

    [Fact]
    public static void Suffix_Null_ThrowsArgumentNullException()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        Action act = () => examples.Suffix = null!;

        // Assert
        ArgumentNullException exception =
            act.ShouldThrow<ArgumentNullException>();
        exception.ParamName.ShouldBe("value");
    }

    [Fact]
    public static void Tag_WhenSet_ReturnsConfiguredTag()
    {
        // Arrange
        GreeterStyleExamples examples = new() { Tag = "studio" };

        // Act
        string tag = examples.Tag;

        // Assert
        tag.ShouldBe("studio");
    }

    [Fact]
    public static void Indexer_PrefixIndex_ReturnsCharacter()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        char character = examples[1];

        // Assert
        character.ShouldBe('e');
    }

    [Fact]
    public static void LocalGreeting_Name_ReturnsLocalConstantGreeting()
    {
        // Act
        string result = GreeterStyleExamples.LocalGreeting("Ada");

        // Assert
        result.ShouldBe("Greetings, Ada!");
    }

    [Fact]
    public static void CastToCount_BoxedInteger_ReturnsValue()
    {
        // Act
        int result = GreeterStyleExamples.CastToCount(42);

        // Assert
        result.ShouldBe(42);
    }

    [Fact]
    public static void ChooseStyle_FormalTrue_SetsFullStopSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.ChooseStyle(formal: true);

        // Assert
        examples.Suffix.ShouldBe(".");
    }

    [Fact]
    public static void ChooseStyle_FormalFalse_SetsCasualTag()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.ChooseStyle(formal: false);

        // Assert
        examples.Tag.ShouldBe("casual");
    }

    [Fact]
    public static void IsWeightedMatch_ZeroScores_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(0, 0);

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public static void IsWeightedMatch_PositiveWeightedScore_ReturnsTrue()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(2, 0);

        // Assert
        result.ShouldBeTrue();
    }

    [Fact]
    public static void IsWeightedMatch_NegativeWeightedScore_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(-5, 0);

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public static void CreateOptions_Prefix_ReturnsInitialisedOptions()
    {
        // Act
        GreetingOptions options = GreeterStyleExamples.CreateOptions("Hi");

        // Assert
        options.ShouldBe(new GreetingOptions { Prefix = "Hi", Suffix = "!" });
    }

    [Fact]
    public static void PrefixAliases_NoArguments_ReturnsStandardAliases()
    {
        // Act
        IReadOnlyDictionary<string, string> aliases =
            GreeterStyleExamples.PrefixAliases();

        // Assert
        aliases.ShouldBe(
            new Dictionary<string, string>
            {
                ["Hello"] = "Hi",
                ["Welcome"] = "Good day",
            });
    }

    [Fact]
    public static void JoinTuple_TwoElements_ReturnsBothElements()
    {
        // Act
        string result = GreeterStyleExamples.JoinTuple("Hi", "Ada");

        // Assert
        result.ShouldBe("Hi Ada");
    }

    [Fact]
    public static void AnonymousSummary_TwoFields_DescribesPair()
    {
        // Act
        string result = GreeterStyleExamples.AnonymousSummary("Hi", "Ada");

        // Assert
        result.ShouldBe("{ prefix = Hi, name = Ada }");
    }

    [Fact]
    public static void CandidateLength_Candidate_ReturnsLength()
    {
        // Act
        int? result = GreeterStyleExamples.CandidateLength("Hi");

        // Assert
        result.ShouldBe(2);
    }

    [Fact]
    public static void CandidateLength_Null_ReturnsNull()
    {
        // Act
        int? result = GreeterStyleExamples.CandidateLength(null);

        // Assert
        result.ShouldBeNull();
    }

    [Fact]
    public static void IsMissing_Null_ReturnsTrue()
    {
        // Act
        bool result = GreeterStyleExamples.IsMissing(null);

        // Assert
        result.ShouldBeTrue();
    }

    [Fact]
    public static void IsMissing_Text_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsMissing("Hi");

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public static void ResolvePrefix_Candidate_ReturnsCandidate()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        string result = examples.ResolvePrefix("Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public static void ResolvePrefix_Null_ReturnsConfiguredPrefix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        string result = examples.ResolvePrefix(null);

        // Assert
        result.ShouldBe("Hello");
    }

    [Fact]
    public static void RequireText_Text_ReturnsText()
    {
        // Act
        string result = GreeterStyleExamples.RequireText("Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public static void RequireText_Null_ThrowsArgumentNullException()
    {
        // Act
        Action act = () => GreeterStyleExamples.RequireText(null);

        // Assert
        ArgumentNullException exception =
            act.ShouldThrow<ArgumentNullException>();
        exception.ParamName.ShouldBe("text");
    }

    // Why not use property here: the contract fixes the two boolean branch outcomes.
    [Theory]
    [InlineData(true, "Dear")]
    [InlineData(false, "Hi")]
    public static void AssignLabel_FormalFlag_ReturnsSelectedLabel(bool formal, string expected)
    {
        // Act
        string result = GreeterStyleExamples.AssignLabel(formal);

        // Assert
        result.ShouldBe(expected);
    }

    // Why not use property here: the contract fixes the two boolean branch outcomes.
    [Theory]
    [InlineData(true, "Good day")]
    [InlineData(false, "Hello")]
    public static void ReturnGreeting_FormalFlag_ReturnsSelectedGreeting(bool formal, string expected)
    {
        // Act
        string result = GreeterStyleExamples.ReturnGreeting(formal);

        // Assert
        result.ShouldBe(expected);
    }

    [Fact]
    public static void TextLength_String_ReturnsLength()
    {
        // Act
        int result = GreeterStyleExamples.TextLength("Hello");

        // Assert
        result.ShouldBe(5);
    }

    [Fact]
    public static void TextLength_NonString_ReturnsZero()
    {
        // Act
        int result = GreeterStyleExamples.TextLength(42);

        // Assert
        result.ShouldBe(0);
    }

    [Fact]
    public static void ParseCount_Number_ReturnsParsedCount()
    {
        // Act
        int result = GreeterStyleExamples.ParseCount("42");

        // Assert
        result.ShouldBe(42);
    }

    [Fact]
    public static void ParseCount_NonNumber_ReturnsZero()
    {
        // Act
        int result = GreeterStyleExamples.ParseCount("not a number");

        // Assert
        result.ShouldBe(0);
    }

    [Fact]
    public static void InvokeGreeting_Factory_ReturnsFactoryResult()
    {
        // Act
        string result = GreeterStyleExamples.InvokeGreeting(() => "Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public static void InvokeGreeting_Null_ReturnsEmptyString()
    {
        // Act
        string result = GreeterStyleExamples.InvokeGreeting(null);

        // Assert
        result.ShouldBe(string.Empty);
    }

    [Fact]
    public static void DecorateName_Name_ReturnsDecoratedName()
    {
        // Act
        string result = GreeterStyleExamples.DecorateName("Ada");

        // Assert
        result.ShouldBe("Ada!");
    }

    [Fact]
    public static void LocalFunctionGreeting_Name_ReturnsGreeting()
    {
        // Act
        string result = GreeterStyleExamples.LocalFunctionGreeting("Ada");

        // Assert
        result.ShouldBe("Hello, Ada!");
    }

    [Fact]
    public static void OperatorAddition_TwoOptions_CombinesPrefixes()
    {
        // Arrange
        GreetingOptions left = new() { Prefix = "Hi" };
        GreetingOptions right = new() { Prefix = "Hello", Suffix = "." };

        // Act
        GreetingOptions combined = left + right;

        // Assert
        combined.ShouldBe(
            new GreetingOptions { Prefix = "Hi Hello", Suffix = "." });
    }

    [Fact]
    public static void LongNames_MixedNames_ReturnsOnlyLongNames()
    {
        // Arrange
        IReadOnlyList<string> names = ["Ada", "Grace", "Al"];

        // Act
        IReadOnlyList<string> result = GreeterStyleExamples.LongNames(names);

        // Assert
        string.Join("|", result).ShouldBe("Grace");
    }

    [Fact]
    public static void DescribeCode_Zero_SetsZeroSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.DescribeCode(0);

        // Assert
        examples.Suffix.ShouldBe("zero");
    }

    [Fact]
    public static void DescribeCode_NonZero_SetsOtherTag()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.DescribeCode(7);

        // Assert
        examples.Tag.ShouldBe("other");
    }

    [Fact]
    public static void SafeInvoke_WorkingFactory_ReturnsGreeting()
    {
        // Arrange
        GreeterStyleExamples examples = new();

        // Act
        string result = examples.SafeInvoke(() => "Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public static void SafeInvoke_ThrowingFactory_ReturnsFallback()
    {
        // Arrange
        GreeterStyleExamples examples = new();

        // Act
        string result = examples.SafeInvoke(
            () => throw new InvalidOperationException("boom"));

        // Assert
        result.ShouldBe("fallback");
    }

    [Fact]
    public static void SafeInvoke_NullFactory_ThrowsArgumentNullException()
    {
        // Arrange
        GreeterStyleExamples examples = new();

        // Act
        Action act = () => examples.SafeInvoke(null!);

        // Assert
        ArgumentNullException exception =
            act.ShouldThrow<ArgumentNullException>();
        exception.ParamName.ShouldBe("factory");
    }

    [Fact]
    public static void GreeterStyleExamples_WhitespacePrefix_ThrowsArgumentException()
    {
        // Act
        Action act = () => _ = new GreeterStyleExamples(prefix: " ");

        // Assert
        ArgumentException exception =
            act.ShouldThrow<ArgumentException>();
        exception.ParamName.ShouldBe("prefix");
    }
}
