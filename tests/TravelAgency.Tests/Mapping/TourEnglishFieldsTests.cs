using AutoMapper;
using AutoMapper.QueryableExtensions;
using TravelAgency.Application;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Tests.Mapping;

/// <summary>Б-14: тур отдаёт исходные английские тексты, а пустой перевод остаётся null, а не русским текстом.</summary>
public class TourEnglishFieldsTests
{
    private static readonly MapperConfiguration Config = new(cfg => cfg.AddMaps(typeof(DependencyInjection).Assembly));

    private static TourDto Project(Tour t) =>
        new[] { t }.AsQueryable().ProjectTo<TourDto>(Config, new { en = false, tg = false, home = "Таджикистан" }).Single();

    private static Tour Tour(string? titleEn) => new()
    {
        Title = "Искандеркуль", TitleEn = titleEn,
        Description = "Озеро", DescriptionEn = titleEn is null ? null : "Lake",
        Included = "Транспорт", IncludedEn = titleEn is null ? null : "Transport",
        Destination = new Destination { Name = "Искандеркуль", Country = new Country { Name = "Таджикистан" } }
    };

    [Fact]
    public void Russian_request_returns_raw_english_translation()
    {
        var dto = Project(Tour("Iskanderkul"));

        Assert.Equal("Искандеркуль", dto.Title);
        Assert.Equal("Iskanderkul", dto.TitleEn);
        Assert.Equal("Lake", dto.DescriptionEn);
        Assert.Equal("Transport", dto.IncludedEn);
    }

    [Fact]
    public void Missing_english_translation_stays_null()
    {
        var dto = Project(Tour(null));

        Assert.Null(dto.TitleEn);
        Assert.Null(dto.DescriptionEn);
        Assert.Null(dto.IncludedEn);
    }
}
