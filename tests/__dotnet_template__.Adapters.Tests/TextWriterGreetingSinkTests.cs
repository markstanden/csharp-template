using __dotnet_template__.Adapters;
using __dotnet_template__.Core;

namespace __dotnet_template__.Adapters.Tests;

public sealed class TextWriterGreetingSinkTests
{
    [Fact]
    public void Write_WithMessage_WritesMessageFollowedByWriterNewLine()
    {
        // Arrange
        StringWriter writer = new() { NewLine = "\n" };
        TextWriterGreetingSink sink = new(writer);

        // Act
        sink.Write("Hello, World!");

        // Assert
        writer.ToString().ShouldBe("Hello, World!\n");
    }

    [Fact]
    public void Write_WithExplicitLineEnding_WritesConfiguredLineEnding()
    {
        // Arrange
        StringWriter writer = new() { NewLine = "\n" };
        TextWriterGreetingSink sink = new(writer, lineEnding: "\r\n");

        // Act
        sink.Write("Hello, World!");

        // Assert
        writer.ToString().ShouldBe("Hello, World!\r\n");
    }

    // Why use multi-statement-act here: one sink instance must append two successive greetings in order.
    [Fact]
    public void Write_WithMultipleMessages_AppendsLinesInOrder()
    {
        // Arrange
        StringWriter writer = new() { NewLine = "\r\n" };
        TextWriterGreetingSink sink = new(writer);

        // Act
        sink.Write("Hello, World!");
        sink.Write("Welcome, Jane!");

        // Assert
        writer.ToString().ShouldBe("Hello, World!\r\nWelcome, Jane!\r\n");
    }

    [Fact]
    public void TextWriterGreetingSink_WithNullWriter_ThrowsArgumentNullException()
    {
        // Act & Assert
        Should.Throw<ArgumentNullException>(() => new TextWriterGreetingSink(null!))
            .ParamName.ShouldBe("writer");
    }

    [Fact]
    public void Write_WithNullMessage_ThrowsArgumentNullException()
    {
        // Arrange
        TextWriterGreetingSink sink = new(new StringWriter());

        // Act & Assert
        Should.Throw<ArgumentNullException>(() => sink.Write(null!))
            .ParamName.ShouldBe("message");
    }
}
