using AutoMapper;
using AutoMapper.QueryableExtensions;
using TravelAgency.Application;
using TravelAgency.Application.Features.Destinations;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Tests.Mapping;

/// <summary>Б-13: справочники отдают таджикский текст, а без перевода — русский.</summary>
public class DictionaryLanguageTests
{
    private static readonly MapperConfiguration Config = new(cfg => cfg.AddMaps(typeof(DependencyInjection).Assembly));

    private static DestinationDto Project(Destination d, bool en, bool tg) =>
        new[] { d }.AsQueryable().ProjectTo<DestinationDto>(Config, new { en, tg }).Single();

    private static Destination Iskanderkul(string? nameTg, string? countryTg) => new()
    {
        Name = "Искандеркуль", NameEn = "Iskanderkul", NameTg = nameTg,
        Description = "Озеро", DescriptionEn = "Lake", DescriptionTg = nameTg is null ? null : "Кӯл",
        Country = new Country { Name = "Таджикистан", NameEn = "Tajikistan", NameTg = countryTg }
    };

    [Fact]
    public void Tajik_request_gets_tajik_texts()
    {
        var dto = Project(Iskanderkul("Искандаркӯл", "Тоҷикистон"), en: false, tg: true);

        Assert.Equal("Искандаркӯл", dto.Name);
        Assert.Equal("Кӯл", dto.Description);
        Assert.Equal("Тоҷикистон", dto.CountryName);
    }

    [Fact]
    public void Missing_tajik_translation_falls_back_to_russian()
    {
        var dto = Project(Iskanderkul(null, null), en: false, tg: true);

        Assert.Equal("Искандеркуль", dto.Name);
        Assert.Equal("Озеро", dto.Description);
        Assert.Equal("Таджикистан", dto.CountryName);
    }

    [Fact]
    public void English_request_ignores_tajik_texts()
    {
        var dto = Project(Iskanderkul("Искандаркӯл", "Тоҷикистон"), en: true, tg: false);

        Assert.Equal("Iskanderkul", dto.Name);
        Assert.Equal("Tajikistan", dto.CountryName);
    }
}
