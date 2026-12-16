using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Destinations;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Направления: страна + город или курорт. GET {id} — страница направления с отелями и активными турами.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/destinations")]
public class DestinationsController(IDestinationService service)
    : DictionaryControllerBase<DestinationListItemDto, DestinationDto, CreateDestinationDto, UpdateDestinationDto>(service);
