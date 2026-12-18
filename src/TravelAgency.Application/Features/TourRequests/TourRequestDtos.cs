namespace TravelAgency.Application.Features.TourRequests;

public class CreateTourRequestDto
{
    public string Name { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
    public string? Wishes { get; set; }
    public string Language { get; set; } = "ru";
}

public class TourRequestDto : CreateTourRequestDto
{
    public Guid Id { get; set; }
    public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class ChangeTourRequestStatusDto
{
    public string Status { get; set; } = string.Empty;
}
