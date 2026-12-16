namespace TravelAgency.Application.Abstractions;

/// <summary>Результат проверки телефона: E.164 при успехе или понятное сообщение об ошибке.</summary>
public record PhoneCheckResult(bool IsValid, string? E164, string? Error)
{
    public static PhoneCheckResult Valid(string e164) => new(true, e164, null);
    public static PhoneCheckResult Invalid(string error) => new(false, null, error);
}

/// <summary>Проверка и нормализация телефонов любой страны (ФТ-14.8, пакет PhoneNumbers).</summary>
public interface IPhoneNumberService
{
    /// <summary>Номер в любом виде → E.164. Номер без кода страны считается номером региона по умолчанию.</summary>
    PhoneCheckResult Normalize(string? input);

    /// <summary>E.164 → читаемый международный вид (+992 90 123 4567).</summary>
    string Format(string e164);
}
