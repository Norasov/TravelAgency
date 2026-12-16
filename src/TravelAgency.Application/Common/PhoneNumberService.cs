using Microsoft.Extensions.Options;
using PhoneNumbers;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Options;

namespace TravelAgency.Application.Common;

public class PhoneNumberService(IOptions<LocalizationOptions> options) : IPhoneNumberService
{
    private static readonly PhoneNumberUtil Util = PhoneNumberUtil.GetInstance();
    private readonly string _defaultRegion = options.Value.DefaultPhoneRegion;

    public PhoneCheckResult Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return PhoneCheckResult.Invalid("Укажите номер телефона");
        }

        PhoneNumber number;
        try
        {
            number = Util.Parse(input.Trim(), _defaultRegion);
        }
        catch (NumberParseException)
        {
            return PhoneCheckResult.Invalid("Проверьте номер телефона: он должен содержать только цифры, пробелы, скобки, дефисы и «+» в начале");
        }

        if (Util.IsValidNumber(number))
        {
            return PhoneCheckResult.Valid(Util.Format(number, PhoneNumberFormat.E164));
        }

        var region = Util.GetRegionCodeForCountryCode(number.CountryCode);
        if (region == "ZZ")
        {
            return PhoneCheckResult.Invalid($"Проверьте номер: код страны +{number.CountryCode} не существует");
        }

        var example = Util.GetExampleNumberForType(region, PhoneNumberType.MOBILE)
                      ?? Util.GetExampleNumber(region);
        var expectedDigits = example is null ? (int?)null : example.NationalNumber.ToString().Length;
        var countryName = region == "TJ" ? "Таджикистана" : $"страны {region}";

        return expectedDigits is not null && number.NationalNumber.ToString().Length != expectedDigits
            ? PhoneCheckResult.Invalid($"Проверьте номер: для {countryName} нужно {expectedDigits} цифр после +{number.CountryCode}")
            : PhoneCheckResult.Invalid($"Проверьте номер: такого номера {(region == "TJ" ? "в Таджикистане" : $"в стране {region}")} не существует");
    }

    public string Format(string e164)
    {
        try
        {
            return Util.Format(Util.Parse(e164, _defaultRegion), PhoneNumberFormat.INTERNATIONAL);
        }
        catch (NumberParseException)
        {
            return e164;
        }
    }
}
