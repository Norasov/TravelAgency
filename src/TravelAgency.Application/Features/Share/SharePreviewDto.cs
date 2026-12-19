namespace TravelAgency.Application.Features.Share;

/// <summary>Публичные данные для серверного превью ссылки.</summary>
public record SharePreviewDto(string Title, string? Description, string? ImageUrl, decimal? PriceFrom);
