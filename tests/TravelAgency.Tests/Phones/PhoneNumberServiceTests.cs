using Microsoft.Extensions.Options;
using TravelAgency.Application.Common;
using TravelAgency.Application.Options;

namespace TravelAgency.Tests.Phones;

/// <summary>ФТ-14.8: телефоны любой страны, нормализация в E.164, регион по умолчанию TJ.</summary>
public class PhoneNumberServiceTests
{
    private readonly PhoneNumberService _service =
        new(Options.Create(new LocalizationOptions { DefaultPhoneRegion = "TJ" }));

    [Fact]
    public void Formatted_and_compact_tajik_numbers_are_the_same_number()
    {
        var formatted = _service.Normalize("+992 90 123-45-67");
        var compact = _service.Normalize("+992901234567");

        Assert.True(formatted.IsValid);
        Assert.True(compact.IsValid);
        Assert.Equal("+992901234567", formatted.E164);
        Assert.Equal(formatted.E164, compact.E164);
    }

    [Fact]
    public void Number_without_country_code_is_tajik()
    {
        var result = _service.Normalize("901234567");

        Assert.True(result.IsValid);
        Assert.Equal("+992901234567", result.E164);
    }

    [Fact]
    public void Russian_number_is_accepted()
    {
        var result = _service.Normalize("+79161234567");

        Assert.True(result.IsValid);
        Assert.Equal("+79161234567", result.E164);
    }

    [Theory]
    [InlineData("+998 90 123 45 67", "+998901234567")]
    [InlineData("(90) 123-45-67", "+992901234567")]
    [InlineData("+49 1512 3456789", "+4915123456789")]
    public void Numbers_in_any_format_are_normalized(string input, string expected)
    {
        var result = _service.Normalize(input);

        Assert.True(result.IsValid, result.Error);
        Assert.Equal(expected, result.E164);
    }

    [Theory]
    [InlineData("+99290123456")]   // 8 цифр после +992
    [InlineData("12345")]
    [InlineData("телефон")]
    [InlineData("")]
    public void Invalid_numbers_are_rejected_with_message(string input)
    {
        var result = _service.Normalize(input);

        Assert.False(result.IsValid);
        Assert.False(string.IsNullOrWhiteSpace(result.Error));
    }

    [Fact]
    public void Short_tajik_number_explains_nine_digits()
    {
        var result = _service.Normalize("+99290123456");

        Assert.Equal("Проверьте номер: для Таджикистана нужно 9 цифр после +992", result.Error);
    }

    [Fact]
    public void Number_is_returned_in_readable_format()
    {
        Assert.Equal("+992 90 123 4567", _service.Format("+992901234567"));
    }
}
