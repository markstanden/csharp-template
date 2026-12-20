using System.Collections.Generic;
using __dotnet_template__.Core;

namespace __dotnet_template__.Core.Tests;

public sealed class GreeterStyleExamplesTests
{
    [Fact]
    public void Format_WithName_ReturnsPrefixedGreeting()
    {
        // Arrange
        GreeterStyleExamples formatter = new(prefix: "Hi");

        // Act
        string result = formatter.Format("Ada");

        // Assert
        result.ShouldBe("Hi, Ada!");
    }

    [Fact]
    public void Prefix_WithConfiguredPrefix_ReturnsPrefix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Welcome");

        // Act
        string prefix = examples.Prefix;

        // Assert
        prefix.ShouldBe("Welcome");
    }

    [Fact]
    public void Suffix_WhenSet_ReturnsConfiguredSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi") { Suffix = "." };

        // Act
        string suffix = examples.Suffix;

        // Assert
        suffix.ShouldBe(".");
    }

    [Fact]
    public void Suffix_WithNull_ThrowsArgumentNullException()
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
    public void Tag_WhenSet_ReturnsConfiguredTag()
    {
        // Arrange
        GreeterStyleExamples examples = new() { Tag = "studio" };

        // Act
        string tag = examples.Tag;

        // Assert
        tag.ShouldBe("studio");
    }

    [Fact]
    public void Indexer_WithPrefixIndex_ReturnsCharacter()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        char character = examples[1];

        // Assert
        character.ShouldBe('e');
    }

    [Fact]
    public void LocalGreeting_WithName_ReturnsLocalConstantGreeting()
    {
        // Act
        string result = GreeterStyleExamples.LocalGreeting("Ada");

        // Assert
        result.ShouldBe("Greetings, Ada!");
    }

    [Fact]
    public void CastToCount_WithBoxedInteger_ReturnsValue()
    {
        // Act
        int result = GreeterStyleExamples.CastToCount(42);

        // Assert
        result.ShouldBe(42);
    }

    [Fact]
    public void ChooseStyle_WithFormalTrue_SetsFullStopSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.ChooseStyle(formal: true);

        // Assert
        examples.Suffix.ShouldBe(".");
    }

    [Fact]
    public void ChooseStyle_WithFormalFalse_SetsCasualTag()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.ChooseStyle(formal: false);

        // Assert
        examples.Tag.ShouldBe("casual");
    }

    [Fact]
    public void IsWeightedMatch_WithZeroScores_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(0, 0);

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public void IsWeightedMatch_WithPositiveWeightedScore_ReturnsTrue()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(2, 0);

        // Assert
        result.ShouldBeTrue();
    }

    [Fact]
    public void IsWeightedMatch_WithNegativeWeightedScore_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsWeightedMatch(-5, 0);

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public void CreateOptions_WithPrefix_ReturnsInitialisedOptions()
    {
        // Act
        GreetingOptions options = GreeterStyleExamples.CreateOptions("Hi");

        // Assert
        options.ShouldBe(new GreetingOptions { Prefix = "Hi", Suffix = "!" });
    }

    [Fact]
    public void PrefixAliases_WithNoArguments_ReturnsStandardAliases()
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
    public void JoinTuple_WithPrefixAndName_ReturnsBothElements()
    {
        // Act
        string result = GreeterStyleExamples.JoinTuple("Hi", "Ada");

        // Assert
        result.ShouldBe("Hi Ada");
    }

    [Fact]
    public void AnonymousSummary_WithPrefixAndName_DescribesPair()
    {
        // Act
        string result = GreeterStyleExamples.AnonymousSummary("Hi", "Ada");

        // Assert
        result.ShouldBe("{ prefix = Hi, name = Ada }");
    }

    [Fact]
    public void CandidateLength_WithCandidate_ReturnsLength()
    {
        // Act
        int? result = GreeterStyleExamples.CandidateLength("Hi");

        // Assert
        result.ShouldBe(2);
    }

    [Fact]
    public void CandidateLength_WithNull_ReturnsNull()
    {
        // Act
        int? result = GreeterStyleExamples.CandidateLength(null);

        // Assert
        result.ShouldBeNull();
    }

    [Fact]
    public void IsMissing_WithNull_ReturnsTrue()
    {
        // Act
        bool result = GreeterStyleExamples.IsMissing(null);

        // Assert
        result.ShouldBeTrue();
    }

    [Fact]
    public void IsMissing_WithText_ReturnsFalse()
    {
        // Act
        bool result = GreeterStyleExamples.IsMissing("Hi");

        // Assert
        result.ShouldBeFalse();
    }

    [Fact]
    public void ResolvePrefix_WithCandidate_ReturnsCandidate()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        string result = examples.ResolvePrefix("Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public void ResolvePrefix_WithNull_ReturnsConfiguredPrefix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hello");

        // Act
        string result = examples.ResolvePrefix(null);

        // Assert
        result.ShouldBe("Hello");
    }

    [Fact]
    public void RequireText_WithText_ReturnsText()
    {
        // Act
        string result = GreeterStyleExamples.RequireText("Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public void RequireText_WithNull_ThrowsArgumentNullException()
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
    public void AssignLabel_WithFormalFlag_ReturnsSelectedLabel(bool formal, string expected)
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
    public void ReturnGreeting_WithFormalFlag_ReturnsSelectedGreeting(bool formal, string expected)
    {
        // Act
        string result = GreeterStyleExamples.ReturnGreeting(formal);

        // Assert
        result.ShouldBe(expected);
    }

    [Fact]
    public void TextLength_WithString_ReturnsLength()
    {
        // Act
        int result = GreeterStyleExamples.TextLength("Hello");

        // Assert
        result.ShouldBe(5);
    }

    [Fact]
    public void TextLength_WithNonString_ReturnsZero()
    {
        // Act
        int result = GreeterStyleExamples.TextLength(42);

        // Assert
        result.ShouldBe(0);
    }

    [Fact]
    public void ParseCount_WithNumber_ReturnsParsedCount()
    {
        // Act
        int result = GreeterStyleExamples.ParseCount("42");

        // Assert
        result.ShouldBe(42);
    }

    [Fact]
    public void ParseCount_WithNonNumber_ReturnsZero()
    {
        // Act
        int result = GreeterStyleExamples.ParseCount("not a number");

        // Assert
        result.ShouldBe(0);
    }

    [Fact]
    public void InvokeGreeting_WithFactory_ReturnsFactoryResult()
    {
        // Act
        string result = GreeterStyleExamples.InvokeGreeting(() => "Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public void InvokeGreeting_WithNull_ReturnsEmptyString()
    {
        // Act
        string result = GreeterStyleExamples.InvokeGreeting(null);

        // Assert
        result.ShouldBe(string.Empty);
    }

    [Fact]
    public void DecorateName_WithName_ReturnsDecoratedName()
    {
        // Act
        string result = GreeterStyleExamples.DecorateName("Ada");

        // Assert
        result.ShouldBe("Ada!");
    }

    [Fact]
    public void LocalFunctionGreeting_WithName_ReturnsGreeting()
    {
        // Act
        string result = GreeterStyleExamples.LocalFunctionGreeting("Ada");

        // Assert
        result.ShouldBe("Hello, Ada!");
    }

    [Fact]
    public void OperatorPlus_WithTwoExamples_CombinesPrefixes()
    {
        // Arrange
        GreeterStyleExamples left = new(prefix: "Hi");
        GreeterStyleExamples right = new(prefix: "Hello");

        // Act
        string prefix = (left + right).Prefix;

        // Assert
        prefix.ShouldBe("Hi Hello");
    }

    [Fact]
    public void LongNames_WithMixedNames_ReturnsOnlyLongNames()
    {
        // Arrange
        IReadOnlyList<string> names = ["Ada", "Grace", "Al"];

        // Act
        IReadOnlyList<string> result = GreeterStyleExamples.LongNames(names);

        // Assert
        string.Join("|", result).ShouldBe("Grace");
    }

    [Fact]
    public void DescribeCode_WithZero_SetsZeroSuffix()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.DescribeCode(0);

        // Assert
        examples.Suffix.ShouldBe("zero");
    }

    [Fact]
    public void DescribeCode_WithNonZero_SetsOtherTag()
    {
        // Arrange
        GreeterStyleExamples examples = new(prefix: "Hi");

        // Act
        examples.DescribeCode(7);

        // Assert
        examples.Tag.ShouldBe("other");
    }

    [Fact]
    public void SafeInvoke_WithWorkingFactory_ReturnsGreeting()
    {
        // Arrange
        GreeterStyleExamples examples = new();

        // Act
        string result = examples.SafeInvoke(() => "Hi");

        // Assert
        result.ShouldBe("Hi");
    }

    [Fact]
    public void SafeInvoke_WithThrowingFactory_ReturnsFallback()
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
    public void SafeInvoke_WithNullFactory_ThrowsArgumentNullException()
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
    public void GreeterStyleExamples_WithWhitespacePrefix_ThrowsArgumentException()
    {
        // Act
        Action act = () => _ = new GreeterStyleExamples(prefix: " ");

        // Assert
        act.ShouldThrow<ArgumentException>();
    }
}
